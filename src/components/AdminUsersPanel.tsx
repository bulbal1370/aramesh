import {useCallback, useEffect, useMemo, useState} from 'react';
import {
  Ban,
  Check,
  CheckCircle2,
  Edit3,
  History,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  ShieldOff,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {BOOTSTRAP_ADMIN_EMAIL} from '../lib/firebase';
import {formatPersianDateTime, toPersianDigits} from '../lib/storage';
import {
  adminUpdateUserDisplayName,
  deleteCloudUserRecord,
  demoteUserFromAdmin,
  listAdminAuditLogs,
  listAllCloudUsers,
  promoteUserToAdmin,
  setCloudUserStatus,
  type AdminAuditAction,
  type AdminAuditRecord,
  type CloudUserRecord,
} from '../lib/userDirectory';
import {useAuth} from './AuthContext';

type UserFilter = 'all' | 'admin' | 'user' | 'suspended';

const AUDIT_LABELS: Record<AdminAuditAction, string> = {
  promote_admin: 'ارتقا به ادمین',
  demote_admin: 'لغو دسترسی ادمین',
  suspend_user: 'تعلیق حساب',
  activate_user: 'فعال‌سازی حساب',
  delete_user: 'حذف حساب',
};

interface AdminUsersPanelProps {
  onShowToast: (msg: string) => void;
}

export function AdminUsersPanel({onShowToast}: AdminUsersPanelProps) {
  const {user, refreshProfile} = useAuth();
  const [users, setUsers] = useState<CloudUserRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<UserFilter>('all');

  const [editingUid, setEditingUid] = useState<string | null>(null);
  const [editNameDraft, setEditNameDraft] = useState('');
  const [confirmAction, setConfirmAction] = useState<{
    type: 'promote' | 'demote' | 'suspend' | 'activate' | 'delete';
    target: CloudUserRecord;
  } | null>(null);

  const actor = useMemo(
    () => ({
      uid: user?.uid || '',
      email: user?.email || '',
    }),
    [user],
  );

  const loadDirectory = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setLoadError(null);
    try {
      const [userList, logs] = await Promise.all([
        listAllCloudUsers(),
        listAdminAuditLogs(),
      ]);
      setUsers(userList);
      setAuditLogs(logs);
    } catch (err) {
      console.error('Failed to load admin user directory:', err);
      setLoadError('بارگذاری فهرست کاربران با خطا مواجه شد. دوباره تلاش کنید.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadDirectory();
  }, [loadDirectory]);

  const stats = useMemo(() => {
    const total = users.length;
    const admins = users.filter((u) => u.role === 'admin').length;
    const suspended = users.filter((u) => u.status === 'suspended').length;
    const regular = total - admins;
    return {total, admins, regular, suspended};
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (filter === 'admin' && u.role !== 'admin') return false;
      if (filter === 'user' && u.role !== 'user') return false;
      if (filter === 'suspended' && u.status !== 'suspended') return false;
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q)
      );
    });
  }, [users, searchQuery, filter]);

  const executeConfirmAction = async () => {
    if (!confirmAction || !actor.uid || !actor.email) return;
    const {type, target} = confirmAction;
    setConfirmAction(null);
    setBusyUid(target.uid);
    try {
      if (type === 'promote') {
        await promoteUserToAdmin(target, actor);
        onShowToast(`${target.displayName} به نقش ادمین ارتقا یافت.`);
      } else if (type === 'demote') {
        await demoteUserFromAdmin(target, actor);
        onShowToast(`دسترسی ادمین از ${target.displayName} برداشته شد.`);
      } else if (type === 'suspend') {
        await setCloudUserStatus(target, 'suspended', actor);
        onShowToast(`حساب ${target.displayName} تعلیق شد.`);
      } else if (type === 'activate') {
        await setCloudUserStatus(target, 'active', actor);
        onShowToast(`حساب ${target.displayName} دوباره فعال شد.`);
      } else if (type === 'delete') {
        await deleteCloudUserRecord(target, actor);
        onShowToast(`رکورد کاربری ${target.displayName} حذف شد.`);
      }
      await Promise.all([loadDirectory(), refreshProfile()]);
    } catch (err) {
      console.error('Admin user action failed:', err);
      onShowToast('انجام عملیات مجاز نبود یا با خطا مواجه شد.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleSaveName = async (target: CloudUserRecord) => {
    const trimmed = editNameDraft.trim();
    if (!trimmed) {
      setEditingUid(null);
      return;
    }
    setBusyUid(target.uid);
    try {
      await adminUpdateUserDisplayName(target.uid, trimmed);
      setUsers((prev) =>
        prev.map((u) => (u.uid === target.uid ? {...u, displayName: trimmed} : u)),
      );
      setEditingUid(null);
      onShowToast('نام نمایشی کاربر به‌روز شد.');
    } catch {
      onShowToast('ذخیره نام جدید انجام نشد.');
    } finally {
      setBusyUid(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* KPI row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {label: 'کل کاربران', val: stats.total, tone: 'text-[#14635C] dark:text-[#78C6B7]'},
          {label: 'مدیران (ادمین)', val: stats.admins, tone: 'text-[#9A6B26] dark:text-[#E3BE7A]'},
          {label: 'کاربران عادی', val: stats.regular, tone: 'text-[#2E5C8A] dark:text-[#82B4E5]'},
          {label: 'تعلیق‌شده', val: stats.suspended, tone: 'text-[#9E473C] dark:text-[#E1988E]'},
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="sanctuary-surface rounded-2xl p-4 space-y-1"
          >
            <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA]">{kpi.label}</p>
            <p className={`text-2xl font-bold tabular-nums ${kpi.tone}`}>
              {toPersianDigits(kpi.val)}
            </p>
          </div>
        ))}
      </div>

      {/* Controls: search, filter, refresh */}
      <div className="sanctuary-surface rounded-3xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-[#14635C] dark:text-[#78C6B7]" />
            <div>
              <h2 className="text-base font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                فهرست کاربران و مدیریت نقش‌ها
              </h2>
              <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA]">
                هر کاربری که با گوگل وارد شود اینجا دیده می‌شود و می‌توانید او را ادمین یا تعلیق کنید.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadDirectory()}
            className="min-h-[42px] px-4 rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] inline-flex items-center justify-center gap-2 text-xs font-bold text-[#221F1A] dark:text-[#F4EFE6] cursor-pointer disabled:opacity-50 shrink-0"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            <span>بروزرسانی لیست</span>
          </button>
        </div>

        <div className="flex flex-col md:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-[#7A6F61] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="جستجو با نام یا ایمیل..."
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
            <span>در حال دریافت کاربران...</span>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="py-10 text-center space-y-1 text-sm text-[#6E675C] dark:text-[#9EB0AA]">
            <p className="font-semibold">کاربری با این فیلتر پیدا نشد.</p>
            <p className="text-xs">با ورود کاربران از بخش «پروفایل و تنظیمات»، حساب آن‌ها اینجا نمایش داده می‌شود.</p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredUsers.map((item) => {
              const isSelf = item.uid === user?.uid;
              const isRootAdmin = item.email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL;
              const isProtected = isSelf || isRootAdmin;
              const isBusy = busyUid === item.uid;
              const isEditing = editingUid === item.uid;

              return (
                <div
                  key={item.uid}
                  className="rounded-2xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FAF6F0]/70 dark:bg-[#141E1C] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    {item.photoURL ? (
                      <img
                        src={item.photoURL}
                        alt={item.displayName}
                        referrerPolicy="no-referrer"
                        className="h-11 w-11 rounded-2xl object-cover shrink-0 border border-[#E4DACA] dark:border-[#2A3B37]"
                      />
                    ) : (
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#14635C] text-white font-bold text-sm">
                        {item.displayName.slice(0, 1)}
                      </span>
                    )}
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {isEditing ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={editNameDraft}
                              onChange={(e) => setEditNameDraft(e.target.value)}
                              maxLength={80}
                              className="min-h-[34px] px-2.5 rounded-lg border border-[#14635C] bg-white dark:bg-[#101716] text-xs font-semibold text-[#221F1A] dark:text-[#F4EFE6]"
                            />
                            <button
                              type="button"
                              onClick={() => void handleSaveName(item)}
                              aria-label="ذخیره نام"
                              className="h-8 w-8 rounded-lg bg-[#14635C] text-white inline-flex items-center justify-center cursor-pointer"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingUid(null)}
                              aria-label="انصراف"
                              className="h-8 w-8 rounded-lg bg-[#E4DACA] dark:bg-[#2A3B37] text-[#221F1A] dark:text-[#F4EFE6] inline-flex items-center justify-center cursor-pointer"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <p className="text-sm font-bold text-[#221F1A] dark:text-[#F4EFE6] truncate">
                              {item.displayName}
                            </p>
                            {isSelf && (
                              <span className="text-[11px] font-semibold text-[#14635C] dark:text-[#78C6B7]">
                                (شما)
                              </span>
                            )}
                          </>
                        )}

                        <span
                          className={`text-[11px] font-bold px-2 py-0.5 rounded-lg ${
                            item.role === 'admin'
                              ? 'bg-[#F5EBD7] dark:bg-[#312617] text-[#9A6B26] dark:text-[#E3BE7A]'
                              : 'bg-[#E8F1FA] dark:bg-[#1A2838] text-[#2E5C8A] dark:text-[#82B4E5]'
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

                      <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA] break-all">
                        {item.email}
                      </p>
                      <p className="text-[11px] text-[#7A6F61] dark:text-[#8B9992] tabular-nums">
                        آخرین ورود: {formatPersianDateTime(item.lastLoginAt)} · محل ذخیره:{' '}
                        {item.storagePreference === 'server' ? 'سامانه' : 'مرورگر شخصی'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setEditingUid(item.uid);
                        setEditNameDraft(item.displayName);
                      }}
                      className="min-h-[40px] px-3 rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] text-xs font-semibold text-[#221F1A] dark:text-[#F4EFE6] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>ویرایش نام</span>
                    </button>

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
            تاریخچه تغییرات نقش و دسترسی‌ها
          </h3>
        </div>
        {auditLogs.length === 0 ? (
          <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA]">
            هنوز تغییری در نقش یا وضعیت کاربران ثبت نشده است.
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
                    برای <strong>{log.targetEmail}</strong> توسط {log.actorEmail}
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

      {/* Inline confirm dialog (no window.confirm) */}
      {confirmAction && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-sm rounded-3xl bg-[#FFFDF9] dark:bg-[#182220] border border-[#E4DACA] dark:border-[#2A3B37] p-6 space-y-4">
            <h3 className="text-base font-bold text-[#221F1A] dark:text-[#F4EFE6]">
              تأیید عملیات مدیریت کاربر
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
                      : `آیا رکورد کاربری «${confirmAction.target.displayName}» حذف شود؟`}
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
