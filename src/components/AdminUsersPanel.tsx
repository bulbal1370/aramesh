import {useCallback, useEffect, useMemo, useState, type FormEvent} from 'react';
import {
  Ban,
  Check,
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  History,
  KeyRound,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  ShieldOff,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  createManagedUser,
  deleteManagedUser,
  fetchManagedUsers,
  updateManagedUser,
  type ManagedUserAccount,
  type ServerAuditAction,
  type ServerAuditEntry,
} from '../lib/adminAuthClient';
import {formatPersianDateTime, toPersianDigits} from '../lib/storage';
import {useAdminAuth} from './AdminAuthContext';

type UserFilter = 'all' | 'admin' | 'user' | 'suspended';

const AUDIT_LABELS: Record<ServerAuditAction, string> = {
  setup_super_admin: 'راه‌اندازی ادمین اصلی',
  create_user: 'ایجاد حساب جدید',
  promote_admin: 'ارتقا به ادمین',
  demote_admin: 'لغو دسترسی ادمین',
  suspend_user: 'تعلیق حساب',
  activate_user: 'فعال‌سازی حساب',
  reset_password: 'بازنشانی کلمه عبور',
  change_own_password: 'تغییر رمز عبور شخصی',
  update_profile: 'ویرایش مشخصات',
  delete_user: 'حذف حساب',
};

interface AdminUsersPanelProps {
  onShowToast: (msg: string) => void;
}

export function AdminUsersPanel({onShowToast}: AdminUsersPanelProps) {
  const {currentAdmin} = useAdminAuth();
  const [users, setUsers] = useState<ManagedUserAccount[]>([]);
  const [auditLogs, setAuditLogs] = useState<ServerAuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<UserFilter>('all');

  // Create new user / admin form
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<'user' | 'admin'>('user');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Inline edit name & email
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editNameDraft, setEditNameDraft] = useState('');
  const [editEmailDraft, setEditEmailDraft] = useState('');

  // Inline reset password modal
  const [resetTarget, setResetTarget] = useState<ManagedUserAccount | null>(null);
  const [resetPasswordDraft, setResetPasswordDraft] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);

  // Inline confirm dialog (no window.confirm)
  const [confirmAction, setConfirmAction] = useState<{
    type: 'promote' | 'demote' | 'suspend' | 'activate' | 'delete';
    target: ManagedUserAccount;
  } | null>(null);

  const loadDirectory = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetchManagedUsers();
      if (!res.ok) {
        setLoadError(res.error || 'بارگذاری فهرست کاربران با خطا مواجه شد.');
        return;
      }
      setUsers(res.users);
      setAuditLogs(res.auditLogs);
    } catch {
      setLoadError('اتصال به سرور برقرار نشد. دوباره تلاش کنید.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDirectory();
  }, [loadDirectory]);

  const stats = useMemo(() => {
    const total = users.length;
    const admins = users.filter((u) => u.role === 'admin' || u.role === 'super_admin').length;
    const suspended = users.filter((u) => u.status === 'suspended').length;
    const regular = total - admins;
    return {total, admins, regular, suspended};
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (filter === 'admin' && u.role !== 'admin' && u.role !== 'super_admin') return false;
      if (filter === 'user' && u.role !== 'user') return false;
      if (filter === 'suspended' && u.status !== 'suspended') return false;
      if (!q) return true;
      return (
        u.username.toLowerCase().includes(q) ||
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q)
      );
    });
  }, [users, searchQuery, filter]);

  const handleCreateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setCreateError(null);

    const username = newUsername.trim();
    const displayName = newDisplayName.trim();
    const email = newEmail.trim();

    if (!/^[a-zA-Z0-9._-]{3,32}$/.test(username)) {
      setCreateError('نام کاربری باید بین ۳ تا ۳۲ حرف انگلیسی، عدد یا . _ - باشد.');
      return;
    }
    if (displayName.length < 2) {
      setCreateError('لطفاً نام نمایشی را وارد کنید.');
      return;
    }
    if (newPassword.length < 8) {
      setCreateError('کلمه عبور باید حداقل ۸ کاراکتر باشد.');
      return;
    }

    setCreating(true);
    try {
      const res = await createManagedUser({
        username,
        displayName,
        email: email || undefined,
        password: newPassword,
        role: newRole,
      });
      if (!res.ok) {
        setCreateError(res.error || 'ایجاد حساب جدید انجام نشد.');
        return;
      }
      setNewUsername('');
      setNewDisplayName('');
      setNewEmail('');
      setNewPassword('');
      setNewRole('user');
      setCreateOpen(false);
      onShowToast(
        newRole === 'admin'
          ? `ادمین جدید «${displayName}» اضافه شد.`
          : `کاربر جدید «${displayName}» اضافه شد.`,
      );
      await loadDirectory();
    } catch {
      setCreateError('اتصال به سرور برقرار نشد.');
    } finally {
      setCreating(false);
    }
  };

  const executeConfirmAction = async () => {
    if (!confirmAction) return;
    const {type, target} = confirmAction;
    setConfirmAction(null);
    setBusyId(target.id);
    try {
      if (type === 'promote') {
        const res = await updateManagedUser(target.id, {role: 'admin'});
        if (!res.ok) {
          onShowToast(res.error || 'ارتقا به ادمین انجام نشد.');
          return;
        }
        onShowToast(`${target.displayName} به نقش ادمین ارتقا یافت.`);
      } else if (type === 'demote') {
        const res = await updateManagedUser(target.id, {role: 'user'});
        if (!res.ok) {
          onShowToast(res.error || 'لغو دسترسی ادمین انجام نشد.');
          return;
        }
        onShowToast(`دسترسی ادمین از ${target.displayName} برداشته شد.`);
      } else if (type === 'suspend') {
        const res = await updateManagedUser(target.id, {status: 'suspended'});
        if (!res.ok) {
          onShowToast(res.error || 'تعلیق حساب انجام نشد.');
          return;
        }
        onShowToast(`حساب ${target.displayName} تعلیق شد.`);
      } else if (type === 'activate') {
        const res = await updateManagedUser(target.id, {status: 'active'});
        if (!res.ok) {
          onShowToast(res.error || 'فعال‌سازی حساب انجام نشد.');
          return;
        }
        onShowToast(`حساب ${target.displayName} دوباره فعال شد.`);
      } else if (type === 'delete') {
        const res = await deleteManagedUser(target.id);
        if (!res.ok) {
          onShowToast(res.error || 'حذف حساب انجام نشد.');
          return;
        }
        onShowToast(`حساب ${target.displayName} حذف شد.`);
      }
      await loadDirectory();
    } catch {
      onShowToast('انجام عملیات با خطا مواجه شد.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveProfile = async (target: ManagedUserAccount) => {
    const trimmedName = editNameDraft.trim();
    const trimmedEmail = editEmailDraft.trim();
    if (trimmedName.length < 2) {
      onShowToast('نام نمایشی باید حداقل ۲ کاراکتر باشد.');
      return;
    }
    setBusyId(target.id);
    try {
      const res = await updateManagedUser(target.id, {
        displayName: trimmedName,
        email: trimmedEmail,
      });
      if (!res.ok) {
        onShowToast(res.error || 'ذخیره تغییرات انجام نشد.');
        return;
      }
      setEditingId(null);
      onShowToast('مشخصات حساب به‌روز شد.');
      await loadDirectory();
    } catch {
      onShowToast('ذخیره تغییرات انجام نشد.');
    } finally {
      setBusyId(null);
    }
  };

  const handleResetPasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setResetError(null);
    if (resetPasswordDraft.length < 8) {
      setResetError('کلمه عبور جدید باید حداقل ۸ کاراکتر باشد.');
      return;
    }
    setBusyId(resetTarget.id);
    try {
      const res = await updateManagedUser(resetTarget.id, {
        newPassword: resetPasswordDraft,
      });
      if (!res.ok) {
        setResetError(res.error || 'بازنشانی کلمه عبور انجام نشد.');
        return;
      }
      onShowToast(`کلمه عبور «${resetTarget.displayName}» تغییر کرد.`);
      setResetTarget(null);
      setResetPasswordDraft('');
      await loadDirectory();
    } catch {
      setResetError('اتصال به سرور برقرار نشد.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* KPI row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {label: 'کل حساب‌ها', val: stats.total, tone: 'text-[#14635C] dark:text-[#78C6B7]'},
          {label: 'مدیران', val: stats.admins, tone: 'text-[#9A6B26] dark:text-[#E3BE7A]'},
          {label: 'کاربران عادی', val: stats.regular, tone: 'text-[#2E5C8A] dark:text-[#82B4E5]'},
          {label: 'تعلیق‌شده', val: stats.suspended, tone: 'text-[#9E473C] dark:text-[#E1988E]'},
        ].map((kpi) => (
          <div key={kpi.label} className="sanctuary-surface rounded-2xl p-4 space-y-1">
            <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA]">{kpi.label}</p>
            <p className={`text-2xl font-bold tabular-nums ${kpi.tone}`}>
              {toPersianDigits(kpi.val)}
            </p>
          </div>
        ))}
      </div>

      {/* Add User / Admin panel */}
      <div className="sanctuary-surface rounded-3xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Users className="h-5 w-5 text-[#14635C] dark:text-[#78C6B7]" />
            <div>
              <h2 className="text-base font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                مدیریت کاربران و ادمین‌ها
              </h2>
              <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA]">
                کاربر یا ادمین جدید تعریف کنید، نقش‌ها را تغییر دهید و کلمه عبور حساب‌ها را بازنشانی کنید.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setCreateError(null);
                setCreateOpen((v) => !v);
              }}
              className="min-h-[42px] px-4 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] inline-flex items-center justify-center gap-2 text-xs font-bold cursor-pointer"
            >
              {createOpen ? <X className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
              <span>{createOpen ? 'بستن فرم' : 'افزودن کاربر / ادمین'}</span>
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => void loadDirectory()}
              className="min-h-[42px] px-3.5 rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] inline-flex items-center justify-center gap-1.5 text-xs font-bold text-[#221F1A] dark:text-[#F4EFE6] cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              <span>بروزرسانی</span>
            </button>
          </div>
        </div>

        {createOpen && (
          <form
            onSubmit={(e) => void handleCreateSubmit(e)}
            autoComplete="off"
            className="rounded-2xl border border-[#CFE4DF] dark:border-[#26413B] bg-[#F3FAF8]/70 dark:bg-[#14221F] p-4 space-y-3.5"
          >
            <div className="flex items-center gap-2">
              <Plus className="h-4 w-4 text-[#14635C] dark:text-[#78C6B7]" />
              <h3 className="text-sm font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                تعریف حساب جدید
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#5C5347] dark:text-[#C2CFCB]">
                  نام کاربری (انگلیسی) *
                </span>
                <input
                  type="text"
                  dir="ltr"
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  placeholder="sara_m"
                  className="w-full min-h-[44px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-white dark:bg-[#101716] px-3 text-sm text-[#221F1A] dark:text-[#F4EFE6] text-left"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#5C5347] dark:text-[#C2CFCB]">
                  نام نمایشی *
                </span>
                <input
                  type="text"
                  value={newDisplayName}
                  onChange={(e) => setNewDisplayName(e.target.value)}
                  placeholder="مثلاً سارا محمدی"
                  className="w-full min-h-[44px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-white dark:bg-[#101716] px-3 text-sm text-[#221F1A] dark:text-[#F4EFE6]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#5C5347] dark:text-[#C2CFCB]">
                  ایمیل (اختیاری)
                </span>
                <input
                  type="email"
                  dir="ltr"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="sara@example.com"
                  className="w-full min-h-[44px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-white dark:bg-[#101716] px-3 text-sm text-[#221F1A] dark:text-[#F4EFE6] text-left"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#5C5347] dark:text-[#C2CFCB]">
                  کلمه عبور اولیه (حداقل ۸ کاراکتر) *
                </span>
                <div className="relative">
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    dir="ltr"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    autoComplete="new-password"
                    placeholder="••••••••"
                    className="w-full min-h-[44px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-white dark:bg-[#101716] pl-10 pr-3 text-sm text-[#221F1A] dark:text-[#F4EFE6] text-left"
                  />
                  <button
                    type="button"
                    aria-label={showNewPassword ? 'مخفی کردن کلمه عبور' : 'نمایش کلمه عبور'}
                    onClick={() => setShowNewPassword((v) => !v)}
                    className="absolute left-1.5 top-1/2 -translate-y-1/2 h-8 w-8 rounded-lg flex items-center justify-center text-[#7A6F61] cursor-pointer"
                  >
                    {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#5C5347] dark:text-[#C2CFCB]">
                  نقش حساب
                </span>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as 'user' | 'admin')}
                  className="w-full min-h-[44px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-white dark:bg-[#101716] px-3 text-sm font-semibold text-[#221F1A] dark:text-[#F4EFE6]"
                >
                  <option value="user">کاربر عادی</option>
                  <option value="admin">ادمین (دسترسی به پنل مدیریت)</option>
                </select>
              </label>

              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={creating}
                  className="w-full min-h-[44px] rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                  <span>{creating ? 'در حال ثبت...' : 'ثبت حساب'}</span>
                </button>
              </div>
            </div>

            {createError && (
              <p className="text-xs font-semibold text-[#9E473C] dark:text-[#E1988E]">
                {createError}
              </p>
            )}
          </form>
        )}

        {/* Search & Filter */}
        <div className="flex flex-col md:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-[#7A6F61] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="جستجو با نام کاربری، نام نمایشی یا ایمیل..."
              className="w-full min-h-[44px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#101716] pr-10 pl-3 text-sm text-[#221F1A] dark:text-[#F4EFE6]"
            />
          </div>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F2EBE0] dark:bg-[#1C2825] overflow-x-auto no-scrollbar">
            {(
              [
                {id: 'all', label: 'همه'},
                {id: 'admin', label: 'ادمین‌ها'},
                {id: 'user', label: 'کاربران'},
                {id: 'suspended', label: 'تعلیق‌شده'},
              ] as Array<{id: UserFilter; label: string}>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer ${
                  filter === tab.id
                    ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                    : 'text-[#5C5347] dark:text-[#A4B3AE]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {loadError && (
          <div className="rounded-2xl bg-[#F6E8E5] dark:bg-[#311F1C] text-[#9E473C] dark:text-[#E1988E] px-4 py-3 text-xs font-medium">
            {loadError}
          </div>
        )}

        {loading ? (
          <div className="py-10 flex items-center justify-center gap-2 text-sm text-[#6E675C] dark:text-[#9EB0AA]">
            <Loader2 className="h-5 w-5 animate-spin text-[#14635C] dark:text-[#78C6B7]" />
            <span>در حال دریافت فهرست حساب‌ها...</span>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="py-10 text-center space-y-1 text-sm text-[#6E675C] dark:text-[#9EB0AA]">
            <p className="font-semibold">حسابی با این فیلتر پیدا نشد.</p>
            <p className="text-xs">از دکمه «افزودن کاربر / ادمین» برای تعریف حساب جدید استفاده کنید.</p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredUsers.map((item) => {
              const isSelf = item.id === currentAdmin?.id;
              const isRootAdmin = item.role === 'super_admin';
              const isProtected = isSelf || isRootAdmin;
              const isBusy = busyId === item.id;
              const isEditing = editingId === item.id;

              return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FAF6F0]/70 dark:bg-[#141E1C] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <span
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl font-bold text-sm ${
                        isRootAdmin
                          ? 'bg-[#9A6B26] text-white'
                          : item.role === 'admin'
                            ? 'bg-[#14635C] text-white'
                            : 'bg-[#2E5C8A] text-white'
                      }`}
                    >
                      {item.displayName.slice(0, 1)}
                    </span>

                    <div className="min-w-0 flex-1 space-y-1">
                      {isEditing ? (
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            value={editNameDraft}
                            onChange={(e) => setEditNameDraft(e.target.value)}
                            maxLength={80}
                            placeholder="نام نمایشی"
                            className="min-h-[38px] px-3 rounded-lg border border-[#14635C] bg-white dark:bg-[#101716] text-xs font-semibold text-[#221F1A] dark:text-[#F4EFE6]"
                          />
                          <input
                            type="email"
                            dir="ltr"
                            value={editEmailDraft}
                            onChange={(e) => setEditEmailDraft(e.target.value)}
                            maxLength={120}
                            placeholder="ایمیل (اختیاری)"
                            className="min-h-[38px] px-3 rounded-lg border border-[#E4DACA] dark:border-[#2A3B37] bg-white dark:bg-[#101716] text-xs text-[#221F1A] dark:text-[#F4EFE6] text-left"
                          />
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleSaveProfile(item)}
                              className="min-h-[38px] px-3 rounded-lg bg-[#14635C] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Check className="h-3.5 w-3.5" />
                              <span>ذخیره</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              aria-label="انصراف"
                              className="min-h-[38px] w-9 rounded-lg bg-[#E4DACA] dark:bg-[#2A3B37] text-[#221F1A] dark:text-[#F4EFE6] inline-flex items-center justify-center cursor-pointer"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-bold text-[#221F1A] dark:text-[#F4EFE6] truncate">
                            {item.displayName}
                          </p>
                          <span
                            dir="ltr"
                            className="text-xs font-mono text-[#6E675C] dark:text-[#9EB0AA]"
                          >
                            @{item.username}
                          </span>
                          {isSelf && (
                            <span className="text-[11px] font-semibold text-[#14635C] dark:text-[#78C6B7]">
                              (شما)
                            </span>
                          )}
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-lg ${
                              item.role === 'user'
                                ? 'bg-[#E8F1FA] dark:bg-[#1A2838] text-[#2E5C8A] dark:text-[#82B4E5]'
                                : 'bg-[#F5EBD7] dark:bg-[#312617] text-[#9A6B26] dark:text-[#E3BE7A]'
                            }`}
                          >
                            {isRootAdmin
                              ? 'ادمین اصلی'
                              : item.role === 'admin'
                                ? 'ادمین'
                                : 'کاربر'}
                          </span>
                          {item.status === 'suspended' && (
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-lg bg-[#F6E8E5] dark:bg-[#311F1C] text-[#9E473C] dark:text-[#E1988E]">
                              تعلیق‌شده
                            </span>
                          )}
                        </div>
                      )}

                      <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA] break-all">
                        {item.email || 'ایمیلی ثبت نشده است'}
                      </p>
                      <p className="text-[11px] text-[#7A6F61] dark:text-[#8B9992] tabular-nums">
                        {item.lastLoginAt
                          ? `آخرین ورود: ${formatPersianDateTime(item.lastLoginAt)}`
                          : 'هنوز وارد نشده'}
                        {' · '}
                        ذخیره‌سازی: {item.storagePreference === 'server' ? 'سامانه' : 'مرورگر شخصی'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setEditingId(item.id);
                        setEditNameDraft(item.displayName);
                        setEditEmailDraft(item.email);
                      }}
                      className="min-h-[40px] px-3 rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] text-xs font-semibold text-[#221F1A] dark:text-[#F4EFE6] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>ویرایش</span>
                    </button>

                    {!isRootAdmin && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setResetTarget(item);
                          setResetPasswordDraft('');
                          setResetError(null);
                          setShowResetPassword(false);
                        }}
                        className="min-h-[40px] px-3 rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] text-xs font-semibold text-[#221F1A] dark:text-[#F4EFE6] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                        <span>تغییر رمز</span>
                      </button>
                    )}

                    {!isProtected && item.role === 'user' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmAction({type: 'promote', target: item})}
                        className="min-h-[40px] px-3 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        <span>ادمین کردن</span>
                      </button>
                    )}

                    {!isProtected && item.role === 'admin' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmAction({type: 'demote', target: item})}
                        className="min-h-[40px] px-3 rounded-xl bg-[#F5EBD7] dark:bg-[#312617] text-[#9A6B26] dark:text-[#E3BE7A] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
                      >
                        <ShieldOff className="h-3.5 w-3.5" />
                        <span>لغو ادمین</span>
                      </button>
                    )}

                    {!isProtected && item.status === 'active' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmAction({type: 'suspend', target: item})}
                        className="min-h-[40px] px-3 rounded-xl bg-[#F6E8E5] dark:bg-[#311F1C] text-[#9E473C] dark:text-[#E1988E] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
                      >
                        <Ban className="h-3.5 w-3.5" />
                        <span>تعلیق</span>
                      </button>
                    )}

                    {!isProtected && item.status === 'suspended' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmAction({type: 'activate', target: item})}
                        className="min-h-[40px] px-3 rounded-xl bg-[#E3F4F0] dark:bg-[#19302B] text-[#0F6B5C] dark:text-[#75C2B2] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
                      >
                        <UserCheck className="h-3.5 w-3.5" />
                        <span>فعال‌سازی</span>
                      </button>
                    )}

                    {!isProtected && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmAction({type: 'delete', target: item})}
                        aria-label="حذف حساب"
                        className="min-h-[40px] min-w-[40px] rounded-xl bg-[#F6E8E5] dark:bg-[#311F1C] text-[#9E473C] dark:text-[#E1988E] inline-flex items-center justify-center cursor-pointer disabled:opacity-45"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Audit log */}
      <div className="sanctuary-surface rounded-3xl p-5 space-y-3">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-[#14635C] dark:text-[#78C6B7]" />
          <h3 className="text-sm font-bold text-[#221F1A] dark:text-[#F4EFE6]">
            تاریخچه تغییرات حساب‌ها و دسترسی‌ها
          </h3>
        </div>
        {auditLogs.length === 0 ? (
          <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA]">
            هنوز تغییری در حساب‌ها ثبت نشده است.
          </p>
        ) : (
          <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1">
            {auditLogs.map((log) => (
              <div
                key={log.id}
                className="rounded-xl bg-[#F2EBE0]/65 dark:bg-[#1A2523] px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#14635C] dark:text-[#78C6B7] shrink-0" />
                  <span className="font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                    {AUDIT_LABELS[log.action] || log.action}
                  </span>
                  <span className="text-[#6E675C] dark:text-[#9EB0AA]">
                    برای <strong dir="ltr">@{log.targetUsername}</strong> توسط{' '}
                    <span dir="ltr">@{log.actorUsername}</span>
                  </span>
                </div>
                <span className="text-[11px] text-[#7A6F61] dark:text-[#8B9992] tabular-nums whitespace-nowrap">
                  {formatPersianDateTime(log.createdAt)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Inline reset password modal */}
      {resetTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
        >
          <form
            onSubmit={(e) => void handleResetPasswordSubmit(e)}
            className="w-full max-w-sm rounded-3xl bg-[#FFFDF9] dark:bg-[#182220] border border-[#E4DACA] dark:border-[#2A3B37] p-6 space-y-4"
          >
            <div className="space-y-1">
              <h3 className="text-base font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                بازنشانی کلمه عبور
              </h3>
              <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA]">
                کلمه عبور جدید برای «{resetTarget.displayName}» (@{resetTarget.username})
              </p>
            </div>
            <div className="relative">
              <input
                type={showResetPassword ? 'text' : 'password'}
                dir="ltr"
                value={resetPasswordDraft}
                onChange={(e) => {
                  setResetPasswordDraft(e.target.value);
                  setResetError(null);
                }}
                autoComplete="new-password"
                placeholder="حداقل ۸ کاراکتر"
                className="w-full min-h-[46px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#101716] pl-11 pr-3.5 text-sm text-[#221F1A] dark:text-[#F4EFE6] text-left"
              />
              <button
                type="button"
                aria-label={showResetPassword ? 'مخفی کردن کلمه عبور' : 'نمایش کلمه عبور'}
                onClick={() => setShowResetPassword((v) => !v)}
                className="absolute left-2 top-1/2 -translate-y-1/2 h-9 w-9 rounded-lg flex items-center justify-center text-[#7A6F61] cursor-pointer"
              >
                {showResetPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {resetError && (
              <p className="text-xs font-semibold text-[#9E473C] dark:text-[#E1988E]">
                {resetError}
              </p>
            )}
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={busyId === resetTarget.id}
                className="flex-1 min-h-[44px] rounded-xl bg-[#14635C] text-white text-sm font-bold cursor-pointer disabled:opacity-60"
              >
                ذخیره رمز جدید
              </button>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="flex-1 min-h-[44px] rounded-xl bg-[#EFE8DC] dark:bg-[#22302D] text-[#221F1A] dark:text-[#F4EFE6] text-sm font-semibold cursor-pointer"
              >
                انصراف
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Inline confirm dialog (no window.confirm) */}
      {confirmAction && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-sm rounded-3xl bg-[#FFFDF9] dark:bg-[#182220] border border-[#E4DACA] dark:border-[#2A3B37] p-6 space-y-4">
            <h3 className="text-base font-bold text-[#221F1A] dark:text-[#F4EFE6]">
              تأیید عملیات مدیریت حساب
            </h3>
            <p className="text-sm text-[#5C5347] dark:text-[#9EB0AA] leading-relaxed">
              {confirmAction.type === 'promote'
                ? `آیا می‌خواهید «${confirmAction.target.displayName}» به نقش ادمین ارتقا پیدا کند؟`
                : confirmAction.type === 'demote'
                  ? `آیا دسترسی ادمین از «${confirmAction.target.displayName}» برداشته شود؟`
                  : confirmAction.type === 'suspend'
                    ? `آیا حساب «${confirmAction.target.displayName}» موقتاً تعلیق شود؟`
                    : confirmAction.type === 'activate'
                      ? `آیا حساب «${confirmAction.target.displayName}» دوباره فعال شود؟`
                      : `آیا حساب «${confirmAction.target.displayName}» برای همیشه حذف شود؟`}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void executeConfirmAction()}
                className={`flex-1 min-h-[44px] rounded-xl text-white text-sm font-bold cursor-pointer ${
                  confirmAction.type === 'delete' || confirmAction.type === 'suspend'
                    ? 'bg-[#9E473C]'
                    : 'bg-[#14635C]'
                }`}
              >
                بله، تأیید
              </button>
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="flex-1 min-h-[44px] rounded-xl bg-[#EFE8DC] dark:bg-[#22302D] text-[#221F1A] dark:text-[#F4EFE6] text-sm font-semibold cursor-pointer"
              >
                انصراف
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
