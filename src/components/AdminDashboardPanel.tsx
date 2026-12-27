import {useEffect, useMemo, useState} from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  BarChart3,
  Bell,
  CheckCircle2,
  CreditCard,
  Download,
  Edit3,
  KeyRound,
  LayoutGrid,
  LogOut,
  MessageCircleHeart,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  Users,
  Video,
  X,
} from 'lucide-react';
import {
  addCompanionCredits,
  buildDefaultPackages,
  cancelCompanionSubscription,
  clearNotificationLogs,
  clearSandboxTransactions,
  computeDiscountedFee,
  formatToman,
  formatTomanLabel,
  getCompanionQuotaStatus,
  loadAdminPsychologists,
  loadCompanionBillingConfig,
  loadNotificationLogs,
  loadSandboxTransactions,
  resetCompanionBillingConfig,
  resetCompanionUsageToday,
  resetPsychologistsToDefault,
  resolveAmountToman,
  saveAdminPsychologists,
  saveCompanionBillingConfig,
  subscribeAdminStore,
  type CompanionBillingConfig,
  type CompanionQuotaStatus,
  type NotificationDispatchLog,
} from '../lib/adminStore';
import {
  createId,
  downloadJsonFile,
  formatPersianDate,
  toPersianDigits,
} from '../lib/storage';
import {getMoodColorHex, getMoodLabel} from '../lib/moodStore';
import {changeOwnAdminPassword} from '../lib/adminAuthClient';
import {AdminUsersPanel} from './AdminUsersPanel';
import {AdminVideoClipsPanel} from './AdminVideoClipsPanel';
import {useAdminAuth} from './AdminAuthContext';
import type {
  AppState,
  BookingRequest,
  PsychologistProfile,
  SandboxTransaction,
} from '../types';

interface AdminDashboardPanelProps {
  state: AppState;
  onUpdateBookingStatus: (
    id: string,
    status: BookingRequest['status'],
    paymentStatus?: BookingRequest['paymentStatus'],
  ) => void;
  onShowToast: (msg: string) => void;
}

type AdminSection = 'users' | 'clips' | 'overview' | 'consultants' | 'companion' | 'bookings' | 'health';

interface ConsultantDraft {
  id: string | null;
  name: string;
  title: string;
  specialty: string;
  licenseCode: string;
  city: string;
  experienceYears: string;
  sessionMinutes: string;
  feeToman: string;
  responseTime: string;
  bio: string;
  focusTagsText: string;
  slotsText: string;
  active: boolean;
}

const EMPTY_DRAFT: ConsultantDraft = {
  id: null,
  name: '',
  title: 'روان‌شناس بالینی',
  specialty: '',
  licenseCode: 'نظام روان‌شناسی ',
  city: 'تهران (آنلاین)',
  experienceYears: '5',
  sessionMinutes: '50',
  feeToman: '750000',
  responseTime: 'پاسخ‌گویی کمتر از ۲ ساعت',
  bio: '',
  focusTagsText: 'اضطراب, خواب, CBT',
  slotsText: 'شنبه ۱۷:۰۰, دوشنبه ۱۸:۳۰, چهارشنبه ۱۹:۰۰',
  active: true,
};

function getDraftFromPsy(psy: PsychologistProfile): ConsultantDraft {
  return {
    id: psy.id,
    name: psy.name,
    title: psy.title,
    specialty: psy.specialty,
    licenseCode: psy.licenseCode,
    city: psy.city || 'آنلاین',
    experienceYears: String(psy.experienceYears || 1),
    sessionMinutes: String(psy.sessionMinutes || 50),
    feeToman: String(resolveAmountToman(psy.feeLabel, psy.feeValue)),
    responseTime: psy.responseTime || 'پاسخ‌گویی کمتر از ۳ ساعت',
    bio: psy.bio,
    focusTagsText: (psy.focusTags || []).join('، '),
    slotsText: (psy.availableSlots || []).join('، '),
    active: psy.active !== false,
  };
}

function splitList(raw: string): string[] {
  return raw
    .split(/[,،]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function AdminDashboardPanel({
  state,
  onUpdateBookingStatus,
  onShowToast,
}: AdminDashboardPanelProps) {
  const {currentAdmin, logout} = useAdminAuth();
  const [section, setSection] = useState<AdminSection>('users');
  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [pwCurrent, setPwCurrent] = useState('');
  const [pwNext, setPwNext] = useState('');
  const [pwConfirm, setPwConfirm] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [psychologists, setPsychologists] = useState<PsychologistProfile[]>(() =>
    loadAdminPsychologists(),
  );
  const [transactions, setTransactions] = useState<SandboxTransaction[]>(() =>
    loadSandboxTransactions(),
  );

  // Consultant search & CRUD state
  const [psyQuery, setPsyQuery] = useState('');
  const [editorOpen, setEditorOpen] = useState(false);
  const [draft, setDraft] = useState<ConsultantDraft>(EMPTY_DRAFT);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [confirmDeletePsyId, setConfirmDeletePsyId] = useState<string | null>(null);
  const [confirmResetPsy, setConfirmResetPsy] = useState(false);

  // Bookings, transactions, notifications & Companion quota state
  const [bookingFilter, setBookingFilter] = useState<'all' | BookingRequest['status']>('all');
  const [confirmClearTx, setConfirmClearTx] = useState(false);
  const [billingDraft, setBillingDraft] = useState<CompanionBillingConfig>(() =>
    loadCompanionBillingConfig(),
  );
  const [quotaStatus, setQuotaStatus] = useState<CompanionQuotaStatus>(() =>
    getCompanionQuotaStatus(),
  );
  const [notifLogs, setNotifLogs] = useState<NotificationDispatchLog[]>(() =>
    loadNotificationLogs(),
  );
  const [gatewayHealth, setGatewayHealth] = useState<{
    loaded: boolean;
    zarinpalSandboxConfigured: boolean;
    eitaaTokenConfigured: boolean;
    smsConfigured: boolean;
  }>({
    loaded: false,
    zarinpalSandboxConfigured: false,
    eitaaTokenConfigured: false,
    smsConfigured: false,
  });

  const isDark = state.settings.theme === 'dark';

  useEffect(() => {
    const sync = () => {
      setPsychologists(loadAdminPsychologists());
      setTransactions(loadSandboxTransactions());
      setBillingDraft(loadCompanionBillingConfig());
      setQuotaStatus(getCompanionQuotaStatus());
      setNotifLogs(loadNotificationLogs());
    };
    return subscribeAdminStore(sync);
  }, []);

  useEffect(() => {
    let alive = true;
    fetch('/api/payments/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!alive || !data) return;
        setGatewayHealth({
          loaded: true,
          zarinpalSandboxConfigured: Boolean(data.zarinpalSandboxConfigured),
          eitaaTokenConfigured: Boolean(data.eitaaTokenConfigured),
          smsConfigured: Boolean(data.smsConfigured),
        });
      })
      .catch(() => {
        if (alive) setGatewayHealth((prev) => ({...prev, loaded: true}));
      });
    return () => {
      alive = false;
    };
  }, []);

  const gridStroke = isDark ? '#253531' : '#DFE6E1';
  const axisTickColor = isDark ? '#A4B5B0' : '#52605C';
  const tooltipStyle = {
    backgroundColor: isDark ? '#15201D' : '#FFFFFF',
    borderColor: isDark ? '#2B3D38' : '#D4DFD8',
    borderRadius: '14px',
    fontSize: '12px',
    color: isDark ? '#EEF2F0' : '#17211F',
  };

  // Aggregated Analytics
  const stats = useMemo(() => {
    const successTx = transactions.filter((t) => t.status === 'success');
    const failedTx = transactions.filter((t) => t.status === 'failed');
    const cancelledTx = transactions.filter((t) => t.status === 'cancelled');
    const txRevenue = successTx.reduce((s, t) => s + (t.amountToman || 0), 0);
    const companionRevenue = successTx
      .filter((t) => t.psychologistId === 'companion_credits')
      .reduce((s, t) => s + (t.amountToman || 0), 0);

    const activePsy = psychologists.filter((p) => p.active !== false).length;
    const approvedBookings = state.bookings.filter((b) => b.status === 'تأیید شده').length;
    const pendingBookings = state.bookings.filter((b) => b.status === 'در انتظار تأیید').length;
    const cancelledBookings = state.bookings.filter((b) => b.status === 'لغو شده').length;
    const approvalRate =
      state.bookings.length > 0
        ? Math.round((approvedBookings / state.bookings.length) * 100)
        : 0;

    const totalActivities =
      state.moods.length +
      state.sleep.length +
      state.diary.length +
      state.gratitude.length +
      state.cbt.length +
      state.worryItems.length +
      state.screenings.length +
      state.discoveryResults.length +
      state.futureLetters.length +
      state.chat.filter((m) => m.role === 'user').length +
      state.breathingSessions;

    return {
      successTxCount: successTx.length,
      failedTxCount: failedTx.length,
      cancelledTxCount: cancelledTx.length,
      txRevenue,
      companionRevenue,
      activePsy,
      totalPsy: psychologists.length,
      approvedBookings,
      pendingBookings,
      cancelledBookings,
      approvalRate,
      totalActivities,
    };
  }, [psychologists, transactions, state]);

  const activityChartData = useMemo(
    () => [
      {name: 'حال', count: state.moods.length},
      {name: 'خواب', count: state.sleep.length},
      {name: 'دفترچه', count: state.diary.length},
      {name: 'شکرگزاری', count: state.gratitude.length},
      {name: 'فکرسنج', count: state.cbt.length},
      {name: 'نگرانی', count: state.worryItems.length},
      {name: 'آزمون', count: state.screenings.length + state.discoveryResults.length},
      {name: 'گفتگو', count: state.chat.filter((m) => m.role === 'user').length},
      {name: 'نامه‌ها', count: state.futureLetters.length},
      {name: 'تنفس', count: state.breathingSessions},
    ],
    [state],
  );

  const moodPieData = useMemo(() => {
    const counts = new Map<string, number>();
    state.moods.forEach((m) => {
      counts.set(m.mood, (counts.get(m.mood) || 0) + 1);
    });
    return [...counts.entries()]
      .map(([id, value]) => ({
        name: getMoodLabel(id),
        value,
        color: getMoodColorHex(id),
      }))
      .filter((d) => d.value > 0);
  }, [state.moods]);

  const consultantFeeChartData = useMemo(
    () =>
      psychologists.slice(0, 8).map((p) => ({
        name: p.name.replace(/^دکتر\s+/, '').split(' ').slice(0, 2).join(' '),
        feeThousand: Math.round(resolveAmountToman(p.feeLabel, p.feeValue) / 1000),
        rating: p.rating || 4.8,
      })),
    [psychologists],
  );

  const bookingGatewayChartData = useMemo(
    () => [
      {name: 'تأیید شده', count: stats.approvedBookings, fill: '#14635C'},
      {name: 'در انتظار', count: stats.pendingBookings, fill: '#B88422'},
      {name: 'لغو رزرو', count: stats.cancelledBookings, fill: '#8B9A95'},
      {name: 'تراکنش موفق', count: stats.successTxCount, fill: '#3A8B7A'},
      {name: 'تراکنش ناموفق', count: stats.failedTxCount + stats.cancelledTxCount, fill: '#C25E4C'},
    ],
    [stats],
  );

  const filteredPsychologists = useMemo(() => {
    const q = psyQuery.trim();
    if (!q) return psychologists;
    return psychologists.filter(
      (p) =>
        p.name.includes(q) ||
        p.specialty.includes(q) ||
        p.title.includes(q) ||
        (p.city || '').includes(q),
    );
  }, [psychologists, psyQuery]);

  const filteredBookings = useMemo(() => {
    if (bookingFilter === 'all') return state.bookings;
    return state.bookings.filter((b) => b.status === bookingFilter);
  }, [state.bookings, bookingFilter]);

  // Consultant CRUD Handlers
  const openCreateConsultant = () => {
    setDraft(EMPTY_DRAFT);
    setDraftError(null);
    setEditorOpen(true);
  };

  const openEditConsultant = (psy: PsychologistProfile) => {
    setDraft(getDraftFromPsy(psy));
    setDraftError(null);
    setEditorOpen(true);
  };

  const handleSaveConsultant = () => {
    const name = draft.name.trim();
    const specialty = draft.specialty.trim();
    const bio = draft.bio.trim();
    const feeToman = Number(draft.feeToman.replace(/\D/g, ''));
    const exp = Math.max(1, Number(draft.experienceYears) || 1);
    const mins = Math.max(20, Number(draft.sessionMinutes) || 50);

    if (!name || !specialty) {
      setDraftError('نام مشاور و حوزه تخصصی را وارد کن.');
      return;
    }
    if (!feeToman || feeToman < 50000) {
      setDraftError('تعرفه معتبر به تومان وارد کن (حداقل ۵۰٬۰۰۰ تومان).');
      return;
    }

    const focusTags = splitList(draft.focusTagsText);
    const availableSlots = splitList(draft.slotsText);
    const feeLabel = formatTomanLabel(feeToman);
    const feeValue = Math.round(feeToman / 1000);

    if (draft.id) {
      const next = psychologists.map((p) => {
        if (p.id !== draft.id) return p;
        return {
          ...p,
          name,
          title: draft.title.trim() || 'روان‌شناس',
          specialty,
          licenseCode: draft.licenseCode.trim() || p.licenseCode,
          city: draft.city.trim() || 'آنلاین',
          experienceYears: exp,
          sessionMinutes: mins,
          feeLabel,
          feeValue,
          responseTime: draft.responseTime.trim() || 'پاسخ‌گویی کمتر از ۳ ساعت',
          bio: bio || p.bio,
          focusTags: focusTags.length > 0 ? focusTags : p.focusTags,
          availableSlots: availableSlots.length > 0 ? availableSlots : p.availableSlots,
          active: draft.active,
          packages: buildDefaultPackages(feeToman, mins),
        };
      });
      saveAdminPsychologists(next);
      onShowToast(`اطلاعات «${name}» به‌روزرسانی شد.`);
    } else {
      const newPsy: PsychologistProfile = {
        id: createId('psy'),
        name,
        title: draft.title.trim() || 'روان‌شناس',
        specialty,
        licenseCode: draft.licenseCode.trim() || 'نظام روان‌شناسی ثبت‌شده',
        city: draft.city.trim() || 'آنلاین',
        experienceYears: exp,
        sessionMinutes: mins,
        feeLabel,
        feeValue,
        rating: 4.9,
        reviewCount: 0,
        completedSessions: 0,
        responseTime: draft.responseTime.trim() || 'پاسخ‌گویی کمتر از ۳ ساعت',
        bio: bio || 'همراهی تخصصی، محرمانه و بدون قضاوت برای آرامش و رشد فردی.',
        focusTags: focusTags.length > 0 ? focusTags : ['اضطراب'],
        availableSlots:
          availableSlots.length > 0 ? availableSlots : ['شنبه ۱۷:۰۰', 'دوشنبه ۱۹:۰۰'],
        languages: ['فارسی'],
        education: ['کارشناس رسمی ثبت‌شده از پنل مدیریت'],
        workHistory: [`${toPersianDigits(exp)} سال سابقه مشاوره`],
        approaches: ['مشاوره فردی و کاربردی'],
        active: draft.active,
        packages: buildDefaultPackages(feeToman, mins),
        initialReviews: [],
      };
      saveAdminPsychologists([newPsy, ...psychologists]);
      onShowToast(`مشاور جدید «${name}» اضافه شد.`);
    }

    setEditorOpen(false);
    setDraftError(null);
  };

  const handleTogglePsyActive = (id: string) => {
    const next = psychologists.map((p) =>
      p.id === id ? {...p, active: p.active === false ? true : false} : p,
    );
    saveAdminPsychologists(next);
    onShowToast('وضعیت نمایش مشاور تغییر کرد.');
  };

  const handleDeletePsy = (id: string) => {
    const next = psychologists.filter((p) => p.id !== id);
    saveAdminPsychologists(next);
    setConfirmDeletePsyId(null);
    onShowToast('مشاور از فهرست حذف شد.');
  };

  const handleResetPsychologists = () => {
    resetPsychologistsToDefault();
    setConfirmResetPsy(false);
    onShowToast('فهرست پیش‌فرض مشاوران بازیابی شد.');
  };

  const handleExportAdminSnapshot = () => {
    downloadJsonFile(`aramesh-admin-report-${new Date().toISOString().slice(0, 10)}.json`, {
      exportedAt: new Date().toISOString(),
      psychologists,
      sandboxTransactions: transactions,
      bookings: state.bookings,
      summary: stats,
    });
    onShowToast('گزارش کامل ادمین دانلود شد.');
  };

  const handleSaveCompanionBilling = () => {
    saveCompanionBillingConfig(billingDraft);
    setQuotaStatus(getCompanionQuotaStatus());
    onShowToast('تنظیمات سهمیه روزانه و تعرفه بخش همراه ذخیره شد.');
  };

  const handleResetCompanionBilling = () => {
    const def = resetCompanionBillingConfig();
    setBillingDraft(def);
    setQuotaStatus(getCompanionQuotaStatus());
    onShowToast('تنظیمات بخش همراه به حالت پیش‌فرض (۳ درخواست رایگان) بازگشت.');
  };

  const subTabs: Array<{id: AdminSection; label: string; icon: typeof BarChart3}> = [
    {id: 'users', label: 'کاربران و نقش‌ها', icon: ShieldCheck},
    {id: 'clips', label: 'کلیپ‌های آموزشی', icon: Video},
    {id: 'overview', label: 'نمای کلی و نمودارها', icon: BarChart3},
    {id: 'consultants', label: 'مدیریت مشاوران', icon: Users},
    {id: 'companion', label: 'تعرفه و سهمیه همراه', icon: MessageCircleHeart},
    {id: 'bookings', label: 'رزرو، تراکنش و اعلان', icon: CreditCard},
    {id: 'health', label: 'وضعیت کل برنامه', icon: Activity},
  ];

  const moduleEntries = Object.entries(state.settings.modules) as Array<[string, boolean]>;
  const activeModulesCount = moduleEntries.filter(([, enabled]) => enabled).length;

  return (
    <div className="space-y-5">
      {/* Verified admin session banner */}
      <div className="sanctuary-surface rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border border-[#E4DACA] dark:border-[#2A3B37]">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F5EBD7] dark:bg-[#312617] text-[#9A6B26] dark:text-[#E3BE7A]">
            <ShieldCheck className="h-4.5 w-4.5" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="text-xs font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                {currentAdmin?.displayName || 'مدیر'}
              </p>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-lg bg-[#F5EBD7] dark:bg-[#312617] text-[#9A6B26] dark:text-[#E3BE7A]">
                {currentAdmin?.role === 'super_admin' ? 'ادمین اصلی' : 'ادمین'}
              </span>
            </div>
            <p className="text-[11px] text-[#6E675C] dark:text-[#9EB0AA] truncate" dir="ltr">
              @{currentAdmin?.username || ''}
              {currentAdmin?.email ? ` · ${currentAdmin.email}` : ''}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {currentAdmin && !currentAdmin.isEnvAdmin && (
            <button
              type="button"
              onClick={() => {
                setPwCurrent('');
                setPwNext('');
                setPwConfirm('');
                setPwError(null);
                setPwModalOpen(true);
              }}
              className="min-h-[38px] px-3 rounded-xl border border-[var(--border)] text-xs font-semibold text-[var(--ink)] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>تغییر رمز من</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleExportAdminSnapshot}
            className="min-h-[38px] px-3 rounded-xl border border-[var(--border)] text-xs font-semibold text-[var(--ink)] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>خروجی گزارش</span>
          </button>
          <button
            type="button"
            onClick={() => void logout()}
            className="min-h-[38px] px-3 rounded-xl bg-[#F6E8E5] dark:bg-[#311F1C] text-[#9E473C] dark:text-[#E1988E] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>خروج ادمین</span>
          </button>
        </div>
      </div>

      {/* Sub-Navigation Pills */}
      <div className="flex flex-wrap gap-2">
        {subTabs.map((t) => {
          const Icon = t.icon;
          const active = section === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSection(t.id)}
              className={`min-h-[42px] px-3.5 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors ${
                active
                  ? 'bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1311]'
                  : 'sanctuary-surface text-[var(--ink)] hover:border-[#14534A]/40'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* SECTION 0: Users & RBAC Management */}
      {section === 'users' && <AdminUsersPanel onShowToast={onShowToast} />}
      {section === 'clips' && <AdminVideoClipsPanel onShowToast={onShowToast} />}

      {/* SECTION 1: Overview & Charts */}
      {section === 'overview' && (
        <div className="space-y-5">
          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="sanctuary-surface rounded-3xl p-4 sm:p-5 space-y-1.5">
              <p className="text-xs text-[var(--ink-muted)]">درآمد آزمایشی کل</p>
              <p className="text-lg sm:text-xl font-bold text-[#14635C] dark:text-[#78C6B7] tabular-nums">
                {formatToman(stats.txRevenue)}
              </p>
              <p className="text-[11px] text-[var(--ink-muted)] tabular-nums">
                {toPersianDigits(stats.successTxCount)} تراکنش موفق · همراه: {formatToman(stats.companionRevenue)}
              </p>
            </div>
            <div className="sanctuary-surface rounded-3xl p-4 sm:p-5 space-y-1.5">
              <p className="text-xs text-[var(--ink-muted)]">مشاوران فعال / کل</p>
              <p className="text-lg sm:text-xl font-bold text-[var(--ink)] tabular-nums">
                {toPersianDigits(stats.activePsy)} از {toPersianDigits(stats.totalPsy)}
              </p>
              <p className="text-[11px] text-[var(--ink-muted)]">
                قابل ویرایش و مدیریت زنده
              </p>
            </div>
            <div className="sanctuary-surface rounded-3xl p-4 sm:p-5 space-y-1.5">
              <p className="text-xs text-[var(--ink-muted)]">رزروها و نرخ تأیید</p>
              <p className="text-lg sm:text-xl font-bold text-[var(--ink)] tabular-nums">
                {toPersianDigits(state.bookings.length)} · {toPersianDigits(stats.approvalRate)}٪
              </p>
              <p className="text-[11px] text-[var(--ink-muted)] tabular-nums">
                {toPersianDigits(stats.pendingBookings)} رزرو در انتظار بررسی
              </p>
            </div>
            <div className="sanctuary-surface rounded-3xl p-4 sm:p-5 space-y-1.5">
              <p className="text-xs text-[var(--ink-muted)]">کل فعالیت‌های ثبت‌شده</p>
              <p className="text-lg sm:text-xl font-bold text-[var(--ink)] tabular-nums">
                {toPersianDigits(stats.totalActivities)}
              </p>
              <p className="text-[11px] text-[var(--ink-muted)] tabular-nums">
                امتیاز: {toPersianDigits(state.pet.points)} · تداوم: {toPersianDigits(state.pet.streakDays)} روز
              </p>
            </div>
          </div>

          {/* Charts Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* BarChart: Feature Usage */}
            <div className="lg:col-span-7 sanctuary-surface rounded-3xl p-5 space-y-3">
              <div>
                <h3 className="text-sm font-bold text-[var(--ink)]">فعالیت بخش‌های مختلف برنامه</h3>
                <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                  آمار واقعی داده‌های ثبت‌شده توسط کاربر در این دستگاه
                </p>
              </div>
              <div className="h-[260px] w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={activityChartData} margin={{top: 10, right: 8, left: -18, bottom: 0}}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{fill: axisTickColor, fontSize: 11}}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{fill: axisTickColor, fontSize: 11}}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(val: unknown) => [toPersianDigits(Number(val || 0)), 'تعداد']}
                    />
                    <Bar
                      dataKey="count"
                      fill={isDark ? '#75C2B2' : '#14534A'}
                      radius={[8, 8, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* PieChart: Mood Breakdown */}
            <div className="lg:col-span-5 sanctuary-surface rounded-3xl p-5 space-y-3">
              <div>
                <h3 className="text-sm font-bold text-[var(--ink)]">توزیع حالت‌های روحی ثبت‌شده</h3>
                <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                  مجموع: {toPersianDigits(state.moods.length)} ثبت حال
                </p>
              </div>
              {moodPieData.length > 0 ? (
                <div className="h-[210px] w-full" dir="ltr">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={moodPieData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={48}
                        outerRadius={78}
                        paddingAngle={3}
                      >
                        {moodPieData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={tooltipStyle}
                        formatter={(val: unknown) => [toPersianDigits(Number(val || 0)), 'ثبت']}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-[210px] flex items-center justify-center rounded-2xl bg-[#FAF6F0] dark:bg-[#141D1B] text-xs text-[var(--ink-muted)] px-4 text-center">
                  هنوز حالتی ثبت نشده است. با اولین ثبت حال، نمودار دایره‌ای به‌صورت خودکار نمایش داده می‌شود.
                </div>
              )}
              {moodPieData.length > 0 && (
                <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
                  {moodPieData.map((d) => (
                    <span key={d.name} className="inline-flex items-center gap-1.5 text-[var(--ink-muted)] tabular-nums">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{backgroundColor: d.color}}
                      />
                      <span>
                        {d.name}: {toPersianDigits(d.value)}
                      </span>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* BarChart: Consultant Fees Comparison */}
            <div className="lg:col-span-6 sanctuary-surface rounded-3xl p-5 space-y-3">
              <div>
                <h3 className="text-sm font-bold text-[var(--ink)]">مقایسه تعرفه یک جلسه مشاوران</h3>
                <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                  واحد نمودار: هزار تومان (به‌روزرسانی زنده از بخش مدیریت مشاوران)
                </p>
              </div>
              <div className="h-[240px] w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={consultantFeeChartData} margin={{top: 10, right: 8, left: -10, bottom: 0}}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{fill: axisTickColor, fontSize: 11}}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{fill: axisTickColor, fontSize: 11}}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(val: unknown) => [
                        `${toPersianDigits(Number(val || 0))} هزار تومان`,
                        'تعرفه',
                      ]}
                    />
                    <Bar dataKey="feeThousand" fill="#B88422" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* BarChart: Bookings & Sandbox Gateway */}
            <div className="lg:col-span-6 sanctuary-surface rounded-3xl p-5 space-y-3">
              <div>
                <h3 className="text-sm font-bold text-[var(--ink)]">وضعیت رزروها و تراکنش‌های درگاه آزمایشی</h3>
                <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                  مرور یکجا برای بررسی موفق یا ناموفق بودن پرداخت‌های تستی
                </p>
              </div>
              <div className="h-[240px] w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={bookingGatewayChartData} margin={{top: 10, right: 8, left: -18, bottom: 0}}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{fill: axisTickColor, fontSize: 11}}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{fill: axisTickColor, fontSize: 11}}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(val: unknown) => [toPersianDigits(Number(val || 0)), 'مورد']}
                    />
                    <Bar dataKey="count" radius={[8, 8, 0, 0]}>
                      {bookingGatewayChartData.map((entry) => (
                        <Cell key={entry.name} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: Manage Consultants (Full CRUD) */}
      {section === 'consultants' && (
        <div className="space-y-4">
          <div className="sanctuary-surface rounded-3xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="h-4 w-4 text-[var(--ink-muted)] absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={psyQuery}
                onChange={(e) => setPsyQuery(e.target.value)}
                placeholder="جستجو در نام، تخصص یا شهر مشاور..."
                className="w-full min-h-[44px] rounded-xl border border-[var(--border)] bg-[#FAF6F0] dark:bg-[#101716] pr-10 pl-3.5 text-sm"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {!confirmResetPsy ? (
                <button
                  type="button"
                  onClick={() => setConfirmResetPsy(true)}
                  className="min-h-[44px] px-3.5 rounded-xl border border-[var(--border)] text-xs font-semibold text-[var(--ink-muted)] flex items-center gap-1.5 cursor-pointer hover:text-[var(--ink)]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>بازگردانی پیش‌فرض</span>
                </button>
              ) : (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleResetPsychologists}
                    className="min-h-[44px] px-3 rounded-xl bg-[#B84237] text-white text-xs font-bold cursor-pointer"
                  >
                    تأیید بازگردانی
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmResetPsy(false)}
                    className="min-h-[44px] px-3 rounded-xl border border-[var(--border)] text-xs cursor-pointer"
                  >
                    انصراف
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={openCreateConsultant}
                className="min-h-[44px] px-4 rounded-xl bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1311] text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                <span>افزودن مشاور جدید</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredPsychologists.map((psy) => {
              const isActive = psy.active !== false;
              const feeToman = resolveAmountToman(psy.feeLabel, psy.feeValue);
              return (
                <article
                  key={psy.id}
                  className={`sanctuary-surface rounded-3xl p-5 space-y-3.5 transition-opacity ${
                    isActive ? '' : 'opacity-65'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <h3 className="text-base font-bold text-[var(--ink)]">{psy.name}</h3>
                      <p className="text-xs text-[#14635C] dark:text-[#78C6B7] font-semibold">
                        {psy.title} · {psy.city || 'آنلاین'}
                      </p>
                      <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
                        {psy.specialty}
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={isActive}
                      onClick={() => handleTogglePsyActive(psy.id)}
                      className={`shrink-0 px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                        isActive
                          ? 'bg-[#E3EFEB] dark:bg-[#19302B] text-[#14534A] dark:text-[#75C2B2]'
                          : 'bg-[#EDEAE4] dark:bg-[#222B29] text-[var(--ink-muted)]'
                      }`}
                    >
                      {isActive ? 'فعال' : 'غیرفعال'}
                    </button>
                  </div>

                  <p className="text-xs text-[var(--ink-muted)] tabular-nums">
                    تعرفه: {formatToman(feeToman)} · سابقه: {toPersianDigits(psy.experienceYears)} سال · امتیاز: {toPersianDigits(psy.rating || 4.8)}
                  </p>
                  <p className="text-[11px] text-[var(--ink-muted)] truncate">
                    نوبت‌ها: {(psy.availableSlots || []).join(' · ') || 'ثبت نشده'}
                  </p>

                  <div className="pt-2 border-t border-[var(--border)] flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => openEditConsultant(psy)}
                      className="min-h-[40px] px-3.5 rounded-xl bg-[#EBF0EC] dark:bg-[#1B2925] text-[#14534A] dark:text-[#75C2B2] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>ویرایش</span>
                    </button>

                    {confirmDeletePsyId === psy.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleDeletePsy(psy.id)}
                          className="min-h-[40px] px-3 rounded-xl bg-[#B84237] text-white text-xs font-bold cursor-pointer"
                        >
                          حذف قطعی
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeletePsyId(null)}
                          className="min-h-[40px] px-2.5 rounded-xl border border-[var(--border)] text-xs cursor-pointer"
                        >
                          لغو
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeletePsyId(psy.id)}
                        className="min-h-[40px] px-3 rounded-xl text-[#B84237] dark:text-[#E8A095] text-xs font-semibold flex items-center gap-1 cursor-pointer hover:bg-[#FCECE9] dark:hover:bg-[#311F1C]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>حذف</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {filteredPsychologists.length === 0 && (
            <div className="sanctuary-surface rounded-3xl p-8 text-center text-sm text-[var(--ink-muted)]">
              مشاوری با این عبارت پیدا نشد.
            </div>
          )}
        </div>
      )}

      {/* SECTION 3: Bookings & Iranian Sandbox Gateway Transactions */}
      {section === 'bookings' && (
        <div className="space-y-5">
          {/* Bookings Admin List */}
          <div className="sanctuary-surface rounded-3xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[var(--ink)]">
                  مدیریت رزروهای مشاوره ({toPersianDigits(filteredBookings.length)})
                </h3>
                <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                  تأیید، بازگردانی به انتظار یا لغو نوبت‌های ثبت‌شده
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(['all', 'در انتظار تأیید', 'تأیید شده', 'لغو شده'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setBookingFilter(f)}
                    className={`min-h-[36px] px-3 rounded-xl text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                      bookingFilter === f
                        ? 'bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1311]'
                        : 'bg-[#F2EBE0]/65 dark:bg-[#1B2925] text-[var(--ink-muted)]'
                    }`}
                  >
                    {f === 'all' ? 'همه' : f}
                  </button>
                ))}
              </div>
            </div>

            {filteredBookings.length === 0 ? (
              <p className="text-xs text-[var(--ink-muted)] py-6 text-center">
                هنوز رزروی در این فیلتر ثبت نشده است.
              </p>
            ) : (
              <div className="space-y-2.5">
                {filteredBookings.map((b) => (
                  <div
                    key={b.id}
                    className="rounded-2xl bg-[#FAF6F0] dark:bg-[#141D1B] border border-[var(--border)] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                  >
                    <div className="text-xs space-y-1">
                      <p className="font-bold text-[var(--ink)]">
                        {b.psychologistName} · {b.packageTitle || 'یک جلسه کامل'} · {b.mode}
                      </p>
                      <p className="text-[var(--ink-muted)] tabular-nums">
                        نوبت: {b.slot}
                        {b.feeLabel ? ` · مبلغ: ${b.feeLabel}` : ''}
                        {b.gatewayLabel ? ` · ${b.gatewayLabel}` : ''}
                      </p>
                      <p className="text-[11px] text-[var(--ink-muted)] tabular-nums">
                        وضعیت پرداخت: {b.paymentStatus || 'نامشخص'}
                        {b.trackingCode ? ` · کد پیگیری: ${toPersianDigits(b.trackingCode)}` : ''}
                      </p>
                      <p className="font-bold text-[#14635C] dark:text-[#78C6B7]">
                        وضعیت رزرو: {b.status}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {b.status !== 'تأیید شده' && (
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateBookingStatus(b.id, 'تأیید شده');
                            onShowToast('جلسه مشاوره تأیید شد.');
                          }}
                          className="min-h-[38px] px-3 rounded-xl bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1311] text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>تأیید جلسه</span>
                        </button>
                      )}
                      {b.status !== 'در انتظار تأیید' && (
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateBookingStatus(b.id, 'در انتظار تأیید');
                            onShowToast('وضعیت به «در انتظار تأیید» تغییر کرد.');
                          }}
                          className="min-h-[38px] px-3 rounded-xl border border-[var(--border)] text-xs font-semibold text-[var(--ink)] cursor-pointer"
                        >
                          در انتظار
                        </button>
                      )}
                      {b.status !== 'لغو شده' && (
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateBookingStatus(b.id, 'لغو شده');
                            onShowToast('رزرو لغو شد.');
                          }}
                          className="min-h-[38px] px-3 rounded-xl text-[#B84237] dark:text-[#E8A095] text-xs font-semibold hover:bg-[#FCECE9] dark:hover:bg-[#311F1C] cursor-pointer"
                        >
                          لغو
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Sandbox Gateway Ledger */}
          <div className="sanctuary-surface rounded-3xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[var(--ink)]">
                  دفتر تراکنش‌های درگاه آزمایشی ایرانی ({toPersianDigits(transactions.length)})
                </h3>
                <p className="text-xs text-[var(--ink-muted)] mt-0.5 tabular-nums">
                  موفق: {toPersianDigits(stats.successTxCount)} · ناموفق: {toPersianDigits(stats.failedTxCount)} · لغو شده: {toPersianDigits(stats.cancelledTxCount)}
                </p>
              </div>
              {transactions.length > 0 &&
                (!confirmClearTx ? (
                  <button
                    type="button"
                    onClick={() => setConfirmClearTx(true)}
                    className="min-h-[38px] px-3 rounded-xl text-xs font-semibold text-[#B84237] dark:text-[#E8A095] border border-[#D8B4AD] dark:border-[#523430] cursor-pointer"
                  >
                    پاک‌سازی تاریخچه
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        clearSandboxTransactions();
                        setConfirmClearTx(false);
                        onShowToast('تاریخچه تراکنش‌های آزمایشی پاک شد.');
                      }}
                      className="min-h-[38px] px-3 rounded-xl bg-[#B84237] text-white text-xs font-bold cursor-pointer"
                    >
                      تأیید حذف
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearTx(false)}
                      className="min-h-[38px] px-3 rounded-xl border border-[var(--border)] text-xs cursor-pointer"
                    >
                      انصراف
                    </button>
                  </div>
                ))}
            </div>

            {transactions.length === 0 ? (
              <p className="text-xs text-[var(--ink-muted)] py-6 text-center">
                هنوز تراکنشی در درگاه آزمایشی ثبت نشده است. با تست رزرو یک مشاور، رسید آن در اینجا ثبت می‌شود.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs min-w-[600px]">
                  <thead>
                    <tr className="border-b border-[var(--border)] text-[var(--ink-muted)]">
                      <th className="py-2.5 px-2 font-semibold">کد پیگیری</th>
                      <th className="py-2.5 px-2 font-semibold">مشاور / بسته</th>
                      <th className="py-2.5 px-2 font-semibold">درگاه</th>
                      <th className="py-2.5 px-2 font-semibold">مبلغ</th>
                      <th className="py-2.5 px-2 font-semibold">وضعیت</th>
                      <th className="py-2.5 px-2 font-semibold">تاریخ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)] tabular-nums">
                    {transactions.map((tx) => (
                      <tr key={tx.id}>
                        <td className="py-3 px-2 font-bold text-[var(--ink)]">
                          {toPersianDigits(tx.trackingCode)}
                        </td>
                        <td className="py-3 px-2 text-[var(--ink)]">
                          {tx.psychologistName} · {tx.packageTitle}
                        </td>
                        <td className="py-3 px-2 text-[var(--ink-muted)]">{tx.gatewayLabel}</td>
                        <td className="py-3 px-2 font-semibold text-[var(--ink)]">
                          {formatToman(tx.amountToman)}
                        </td>
                        <td className="py-3 px-2 font-bold">
                          <span
                            className={
                              tx.status === 'success'
                                ? 'text-[#14635C] dark:text-[#78C6B7]'
                                : 'text-[#B84237] dark:text-[#E8A095]'
                            }
                          >
                            {tx.status === 'success'
                              ? 'موفق (آزمایشی)'
                              : tx.status === 'failed'
                              ? 'ناموفق'
                              : 'لغو شده'}
                          </span>
                        </td>
                        <td className="py-3 px-2 text-[var(--ink-muted)]">
                          {formatPersianDate(tx.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Notification Channels & Gateway Connectivity */}
          <div className="sanctuary-surface rounded-3xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-[#14635C] dark:text-[#78C6B7]">
                <Bell className="h-5 w-5" />
                <div>
                  <h3 className="text-base font-bold text-[var(--ink)]">
                    وضعیت اتصال درگاه، ایتا، پیامک و گزارش اعلان‌ها ({toPersianDigits(notifLogs.length)})
                  </h3>
                  <p className="text-xs text-[var(--ink-muted)]">
                    وضعیت کلیدهای سمت سرور بدون نمایش مقدار حساس
                  </p>
                </div>
              </div>
              {notifLogs.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    clearNotificationLogs();
                    onShowToast('تاریخچه اعلان‌ها پاک شد.');
                  }}
                  className="min-h-[36px] px-3 rounded-xl border border-[var(--border)] text-xs font-semibold text-[var(--ink-muted)] cursor-pointer"
                >
                  پاک‌سازی گزارش اعلان‌ها
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="rounded-2xl bg-[#FAF6F0] dark:bg-[#141D1B] border border-[var(--border)] p-3.5 flex items-center justify-between gap-2">
                <span className="font-semibold text-[var(--ink)]">زرین‌پال سندباکس</span>
                <span className={gatewayHealth.zarinpalSandboxConfigured ? 'font-bold text-[#14635C] dark:text-[#78C6B7]' : 'text-[#9E6A1C] dark:text-[#E3BE7A]'}>
                  {gatewayHealth.zarinpalSandboxConfigured ? 'متصل' : 'سرور آزمایشی داخلی'}
                </span>
              </div>
              <div className="rounded-2xl bg-[#FAF6F0] dark:bg-[#141D1B] border border-[var(--border)] p-3.5 flex items-center justify-between gap-2">
                <span className="font-semibold text-[var(--ink)]">ربات ایتا</span>
                <span className={gatewayHealth.eitaaTokenConfigured ? 'font-bold text-[#14635C] dark:text-[#78C6B7]' : 'text-[#9E6A1C] dark:text-[#E3BE7A]'}>
                  {gatewayHealth.eitaaTokenConfigured ? 'متصل' : 'آماده اشتراک دستی'}
                </span>
              </div>
              <div className="rounded-2xl bg-[#FAF6F0] dark:bg-[#141D1B] border border-[var(--border)] p-3.5 flex items-center justify-between gap-2">
                <span className="font-semibold text-[var(--ink)]">سامانه پیامک</span>
                <span className={gatewayHealth.smsConfigured ? 'font-bold text-[#14635C] dark:text-[#78C6B7]' : 'text-[#9E6A1C] dark:text-[#E3BE7A]'}>
                  {gatewayHealth.smsConfigured ? 'متصل' : 'حالت آزمایشی'}
                </span>
              </div>
            </div>

            {notifLogs.length === 0 ? (
              <p className="text-xs text-[var(--ink-muted)] py-4 text-center">
                هنوز اعلانی ثبت نشده است. پس از تکمیل یک پرداخت آزمایشی، وضعیت ارسال در ایتا، پیامک و آلرت اینجا ثبت می‌شود.
              </p>
            ) : (
              <div className="space-y-2">
                {notifLogs.slice(0, 15).map((log) => (
                  <div
                    key={log.id}
                    className="rounded-2xl bg-[#FAF6F0] dark:bg-[#141D1B] border border-[var(--border)] p-3.5 text-xs space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-[var(--ink)]">
                        {log.title} · کد پیگیری: {toPersianDigits(log.trackingCode)}
                      </span>
                      <span className="text-[11px] text-[var(--ink-muted)] tabular-nums">
                        {formatPersianDate(log.createdAt)}
                        {log.mobileMasked ? ` · ${log.mobileMasked}` : ''}
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--ink-muted)]">
                      آلرت: ارسال شد · ایتا: {log.channels.eitaa === 'sent' ? 'ارسال شد' : log.channels.eitaa === 'skipped' ? 'غیرفعال' : log.channels.eitaa === 'failed' ? 'خطا' : 'آماده/تستی'} · پیامک: {log.channels.sms === 'sent' ? 'ارسال شد' : log.channels.sms === 'skipped' ? 'غیرفعال' : log.channels.sms === 'invalid_mobile' ? 'شماره ناقص' : log.channels.sms === 'failed' ? 'خطا' : 'تستی'} · مرورگر: {log.channels.browser === 'sent' ? 'ارسال شد' : 'غیرفعال/بدون مجوز'}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION: Companion Daily Free Quota & Pricing Settings */}
      {section === 'companion' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 sanctuary-surface rounded-3xl p-5 sm:p-6 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[var(--ink)]">
                  مدیریت سهمیه روزانه و تعرفه همدل هوشمند
                </h3>
                <p className="text-xs text-[var(--ink-muted)] mt-1 leading-relaxed">
                  هر تغییری که اینجا ذخیره کنی، بلافاصله در بخش «همدل هوشمند» (گفت‌وگو، راهنمای فوری و مهارت ارتباطی) اعمال می‌شود.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={billingDraft.enabled}
                onClick={() =>
                  setBillingDraft((prev) => ({...prev, enabled: !prev.enabled}))
                }
                className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap ${
                  billingDraft.enabled
                    ? 'bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1311]'
                    : 'bg-[#EDEAE4] dark:bg-[#222B29] text-[var(--ink-muted)]'
                }`}
              >
                {billingDraft.enabled ? 'محدودیت فعال' : 'کاملاً رایگان'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--ink)]">
                  تعداد درخواست رایگان در روز
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={billingDraft.freeDailyLimit}
                  onChange={(e) =>
                    setBillingDraft((prev) => ({
                      ...prev,
                      freeDailyLimit: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                    }))
                  }
                  className="w-full min-h-[44px] rounded-xl border border-[var(--border)] bg-[#FAF6F0] dark:bg-[#101716] px-3.5 text-sm font-bold tabular-nums"
                />
                <p className="text-[11px] text-[var(--ink-muted)]">پیش‌فرض: ۳ درخواست رایگان در روز</p>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--ink)]">
                  هزینه هر درخواست اضافه (تومان)
                </label>
                <input
                  type="number"
                  min={1000}
                  step={1000}
                  value={billingDraft.extraMessageFeeToman}
                  onChange={(e) =>
                    setBillingDraft((prev) => ({
                      ...prev,
                      extraMessageFeeToman: Math.max(1000, Number(e.target.value) || 1000),
                    }))
                  }
                  className="w-full min-h-[44px] rounded-xl border border-[var(--border)] bg-[#FAF6F0] dark:bg-[#101716] px-3.5 text-sm font-bold tabular-nums"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--ink)]">
                  تعداد درخواست در بسته اقتصادی
                </label>
                <input
                  type="number"
                  min={2}
                  max={500}
                  value={billingDraft.packCredits}
                  onChange={(e) =>
                    setBillingDraft((prev) => ({
                      ...prev,
                      packCredits: Math.max(2, Math.min(500, Number(e.target.value) || 2)),
                    }))
                  }
                  className="w-full min-h-[44px] rounded-xl border border-[var(--border)] bg-[#FAF6F0] dark:bg-[#101716] px-3.5 text-sm font-bold tabular-nums"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--ink)]">
                  قیمت بسته اقتصادی (تومان)
                </label>
                <input
                  type="number"
                  min={5000}
                  step={5000}
                  value={billingDraft.packFeeToman}
                  onChange={(e) =>
                    setBillingDraft((prev) => ({
                      ...prev,
                      packFeeToman: Math.max(5000, Number(e.target.value) || 5000),
                    }))
                  }
                  className="w-full min-h-[44px] rounded-xl border border-[var(--border)] bg-[#FAF6F0] dark:bg-[#101716] px-3.5 text-sm font-bold tabular-nums"
                />
              </div>
            </div>

            {/* Monthly Subscription Plan Pricing */}
            <div className="rounded-2xl border border-[var(--border)] bg-[#FAF6F0] dark:bg-[#101716] p-4 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-[var(--ink)]">بسته اشتراک ماهانه (۳۰ روزه)</h4>
                  <p className="text-[11px] text-[var(--ink-muted)] tabular-nums mt-0.5">
                    قیمت نهایی با تخفیف:{' '}
                    <strong className="text-[#14635C] dark:text-[#78C6B7]">
                      {formatToman(
                        computeDiscountedFee(
                          billingDraft.monthlyFeeToman,
                          billingDraft.monthlyDiscountPercent,
                        ).finalFee,
                      )}
                    </strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setBillingDraft((prev) => ({...prev, monthlyEnabled: !prev.monthlyEnabled}))
                  }
                  className={`min-h-[34px] px-3 rounded-xl text-[11px] font-bold cursor-pointer ${
                    billingDraft.monthlyEnabled
                      ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                      : 'bg-[#EDEAE4] dark:bg-[#222B29] text-[var(--ink-muted)]'
                  }`}
                >
                  {billingDraft.monthlyEnabled ? 'فعال' : 'غیرفعال'}
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1 sm:col-span-2">
                  <label className="text-[11px] font-semibold text-[var(--ink-muted)]">عنوان بسته ماهانه</label>
                  <input
                    type="text"
                    value={billingDraft.monthlyTitle}
                    onChange={(e) =>
                      setBillingDraft((prev) => ({...prev, monthlyTitle: e.target.value}))
                    }
                    className="w-full min-h-[40px] rounded-xl border border-[var(--border)] bg-white dark:bg-[#16201D] px-3 text-xs font-semibold"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-[var(--ink-muted)]">قیمت پایه (تومان)</label>
                  <input
                    type="number"
                    min={5000}
                    step={5000}
                    value={billingDraft.monthlyFeeToman}
                    onChange={(e) =>
                      setBillingDraft((prev) => ({
                        ...prev,
                        monthlyFeeToman: Math.max(5000, Number(e.target.value) || 5000),
                      }))
                    }
                    className="w-full min-h-[40px] rounded-xl border border-[var(--border)] bg-white dark:bg-[#16201D] px-3 text-xs font-bold tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-[var(--ink-muted)]">درصد تخفیف (۰ تا ۹۰٪)</label>
                  <input
                    type="number"
                    min={0}
                    max={90}
                    value={billingDraft.monthlyDiscountPercent}
                    onChange={(e) =>
                      setBillingDraft((prev) => ({
                        ...prev,
                        monthlyDiscountPercent: Math.max(0, Math.min(90, Number(e.target.value) || 0)),
                      }))
                    }
                    className="w-full min-h-[40px] rounded-xl border border-[var(--border)] bg-white dark:bg-[#16201D] px-3 text-xs font-bold tabular-nums"
                  />
                </div>
                <div className="flex items-center gap-2 sm:col-span-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() =>
                      setBillingDraft((prev) => ({...prev, monthlyUnlimited: !prev.monthlyUnlimited}))
                    }
                    className={`min-h-[34px] px-3 rounded-lg text-[11px] font-semibold cursor-pointer ${
                      billingDraft.monthlyUnlimited
                        ? 'bg-[#E9F2EE] dark:bg-[#1B332E] text-[#14635C] dark:text-[#78C6B7]'
                        : 'bg-[#EDEAE4] dark:bg-[#222B29] text-[var(--ink-muted)]'
                    }`}
                  >
                    {billingDraft.monthlyUnlimited ? 'گفت‌وگوی نامحدود فعال است' : 'محدود به تعداد اعتبار'}
                  </button>
                  {!billingDraft.monthlyUnlimited && (
                    <input
                      type="number"
                      min={10}
                      max={10000}
                      value={billingDraft.monthlyCredits}
                      onChange={(e) =>
                        setBillingDraft((prev) => ({
                          ...prev,
                          monthlyCredits: Math.max(10, Math.min(10000, Number(e.target.value) || 10)),
                        }))
                      }
                      aria-label="تعداد درخواست بسته ماهانه"
                      className="w-28 min-h-[34px] rounded-lg border border-[var(--border)] bg-white dark:bg-[#16201D] px-2.5 text-xs font-bold tabular-nums"
                    />
                  )}
                </div>
              </div>
            </div>

            {/* Yearly Subscription Plan Pricing */}
            <div className="rounded-2xl border border-[#14635C]/30 dark:border-[#78C6B7]/30 bg-[#EDF5F3]/75 dark:bg-[#13221F] p-4 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-[var(--ink)]">بسته اشتراک سالیانه (۳۶۵ روزه)</h4>
                  <p className="text-[11px] text-[var(--ink-muted)] tabular-nums mt-0.5">
                    قیمت نهایی با تخفیف:{' '}
                    <strong className="text-[#14635C] dark:text-[#78C6B7]">
                      {formatToman(
                        computeDiscountedFee(
                          billingDraft.yearlyFeeToman,
                          billingDraft.yearlyDiscountPercent,
                        ).finalFee,
                      )}
                    </strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setBillingDraft((prev) => ({...prev, yearlyEnabled: !prev.yearlyEnabled}))
                  }
                  className={`min-h-[34px] px-3 rounded-xl text-[11px] font-bold cursor-pointer ${
                    billingDraft.yearlyEnabled
                      ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                      : 'bg-[#EDEAE4] dark:bg-[#222B29] text-[var(--ink-muted)]'
                  }`}
                >
                  {billingDraft.yearlyEnabled ? 'فعال' : 'غیرفعال'}
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1 sm:col-span-2">
                  <label className="text-[11px] font-semibold text-[var(--ink-muted)]">عنوان بسته سالیانه</label>
                  <input
                    type="text"
                    value={billingDraft.yearlyTitle}
                    onChange={(e) =>
                      setBillingDraft((prev) => ({...prev, yearlyTitle: e.target.value}))
                    }
                    className="w-full min-h-[40px] rounded-xl border border-[var(--border)] bg-white dark:bg-[#16201D] px-3 text-xs font-semibold"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-[var(--ink-muted)]">قیمت پایه (تومان)</label>
                  <input
                    type="number"
                    min={10000}
                    step={10000}
                    value={billingDraft.yearlyFeeToman}
                    onChange={(e) =>
                      setBillingDraft((prev) => ({
                        ...prev,
                        yearlyFeeToman: Math.max(10000, Number(e.target.value) || 10000),
                      }))
                    }
                    className="w-full min-h-[40px] rounded-xl border border-[var(--border)] bg-white dark:bg-[#16201D] px-3 text-xs font-bold tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-[var(--ink-muted)]">درصد تخفیف (۰ تا ۹۰٪)</label>
                  <input
                    type="number"
                    min={0}
                    max={90}
                    value={billingDraft.yearlyDiscountPercent}
                    onChange={(e) =>
                      setBillingDraft((prev) => ({
                        ...prev,
                        yearlyDiscountPercent: Math.max(0, Math.min(90, Number(e.target.value) || 0)),
                      }))
                    }
                    className="w-full min-h-[40px] rounded-xl border border-[var(--border)] bg-white dark:bg-[#16201D] px-3 text-xs font-bold tabular-nums"
                  />
                </div>
                <div className="flex items-center gap-2 sm:col-span-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() =>
                      setBillingDraft((prev) => ({...prev, yearlyUnlimited: !prev.yearlyUnlimited}))
                    }
                    className={`min-h-[34px] px-3 rounded-lg text-[11px] font-semibold cursor-pointer ${
                      billingDraft.yearlyUnlimited
                        ? 'bg-[#E9F2EE] dark:bg-[#1B332E] text-[#14635C] dark:text-[#78C6B7]'
                        : 'bg-[#EDEAE4] dark:bg-[#222B29] text-[var(--ink-muted)]'
                    }`}
                  >
                    {billingDraft.yearlyUnlimited ? 'گفت‌وگوی نامحدود فعال است' : 'محدود به تعداد اعتبار'}
                  </button>
                  {!billingDraft.yearlyUnlimited && (
                    <input
                      type="number"
                      min={50}
                      max={50000}
                      value={billingDraft.yearlyCredits}
                      onChange={(e) =>
                        setBillingDraft((prev) => ({
                          ...prev,
                          yearlyCredits: Math.max(50, Math.min(50000, Number(e.target.value) || 50)),
                        }))
                      }
                      aria-label="تعداد درخواست بسته سالیانه"
                      className="w-28 min-h-[34px] rounded-lg border border-[var(--border)] bg-white dark:bg-[#16201D] px-2.5 text-xs font-bold tabular-nums"
                    />
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleSaveCompanionBilling}
                className="min-h-[46px] px-5 rounded-xl bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1311] text-sm font-bold cursor-pointer"
              >
                ذخیره تمام قیمت‌ها و اشتراک‌ها
              </button>
              <button
                type="button"
                onClick={handleResetCompanionBilling}
                className="min-h-[46px] px-4 rounded-xl border border-[var(--border)] text-xs font-semibold text-[var(--ink-muted)] cursor-pointer"
              >
                بازگردانی پیش‌فرض
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 sanctuary-surface rounded-3xl p-5 sm:p-6 space-y-4">
            <h3 className="text-base font-bold text-[var(--ink)]">وضعیت زنده مصرف و اشتراک</h3>
            <div className="space-y-2.5 text-xs tabular-nums">
              <div className="flex justify-between py-2 border-b border-[var(--border)]">
                <span className="text-[var(--ink-muted)]">اشتراک فعال کاربر</span>
                <span className="font-bold text-[#14635C] dark:text-[#78C6B7]">
                  {quotaStatus.activePlan !== 'none' && quotaStatus.planExpiresAt
                    ? `${quotaStatus.planTitle || (quotaStatus.activePlan === 'yearly' ? 'سالیانه' : 'ماهانه')} (تا ${formatPersianDate(quotaStatus.planExpiresAt)})`
                    : 'ندارد'}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-[var(--border)]">
                <span className="text-[var(--ink-muted)]">درخواست‌های امروز</span>
                <span className="font-bold text-[var(--ink)]">
                  {toPersianDigits(quotaStatus.usedToday)} از {toPersianDigits(quotaStatus.freeLimit)} رایگان
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-[var(--border)]">
                <span className="text-[var(--ink-muted)]">باقی‌مانده رایگان امروز</span>
                <span className="font-bold text-[#14635C] dark:text-[#78C6B7]">
                  {toPersianDigits(quotaStatus.freeRemaining)}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-[var(--border)]">
                <span className="text-[var(--ink-muted)]">اعتبار اضافه موجود</span>
                <span className="font-bold text-[var(--ink)]">
                  {toPersianDigits(quotaStatus.extraCredits)} درخواست
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-[var(--border)]">
                <span className="text-[var(--ink-muted)]">کل درخواست‌های اعتباری مصرف‌شده</span>
                <span className="font-bold text-[var(--ink)]">
                  {toPersianDigits(quotaStatus.totalPaidRequests)}
                </span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-[var(--ink-muted)]">درآمد آزمایشی از بخش همراه</span>
                <span className="font-bold text-[#14635C] dark:text-[#78C6B7]">
                  {formatToman(stats.companionRevenue)}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  resetCompanionUsageToday();
                  onShowToast('مصرف رایگان امروز بازنشانی شد.');
                }}
                className="min-h-[42px] px-3 rounded-xl border border-[var(--border)] text-xs font-semibold text-[var(--ink)] cursor-pointer"
              >
                بازنشانی مصرف امروز
              </button>
              <button
                type="button"
                onClick={() => {
                  addCompanionCredits(5);
                  onShowToast('۵ درخواست اعتبار هدیه اضافه شد.');
                }}
                className="min-h-[42px] px-3 rounded-xl bg-[#E9F2EE] dark:bg-[#1B2C29] text-[#14635C] dark:text-[#78C6B7] text-xs font-bold cursor-pointer"
              >
                +۵ اعتبار هدیه (تست)
              </button>
              {quotaStatus.activePlan !== 'none' && (
                <button
                  type="button"
                  onClick={() => {
                    cancelCompanionSubscription();
                    onShowToast('اشتراک فعال آزمایشی لغو شد.');
                  }}
                  className="sm:col-span-2 min-h-[40px] px-3 rounded-xl bg-[#F9ECE9] dark:bg-[#2B1A18] text-[#9E473C] dark:text-[#E1988E] text-xs font-semibold cursor-pointer"
                >
                  لغو اشتراک فعال (تست)
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 4: App Health & Modules Summary */}
      {section === 'health' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="sanctuary-surface rounded-3xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-[#14635C] dark:text-[#78C6B7]">
              <LayoutGrid className="h-5 w-5" />
              <h3 className="text-base font-bold text-[var(--ink)]">وضعیت ماژول‌ها و محتوا</h3>
            </div>
            <div className="space-y-2.5 text-xs tabular-nums">
              <div className="flex justify-between py-2 border-b border-[var(--border)]">
                <span className="text-[var(--ink-muted)]">ماژول‌های فعال برنامه</span>
                <span className="font-bold text-[var(--ink)]">
                  {toPersianDigits(activeModulesCount)} از {toPersianDigits(moduleEntries.length)}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-[var(--border)]">
                <span className="text-[var(--ink-muted)]">کارت‌های آرامش شخصی</span>
                <span className="font-bold text-[var(--ink)]">{toPersianDigits(state.customCopingCards.length)}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-[var(--border)]">
                <span className="text-[var(--ink-muted)]">جملات مثبت شخصی و منتخب</span>
                <span className="font-bold text-[var(--ink)]">
                  {toPersianDigits(state.customAffirmations.length + state.favoriteAffirmationIds.length)}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-[var(--border)]">
                <span className="text-[var(--ink-muted)]">نکات ذخیره‌شده و تاریخچه استخاره</span>
                <span className="font-bold text-[var(--ink)]">
                  {toPersianDigits(state.savedTipIds.length)} · {toPersianDigits(state.estekharehHistory.length)}
                </span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-[var(--ink-muted)]">اعضای خانواده و حالت آفلاین</span>
                <span className="font-bold text-[var(--ink)]">
                  {toPersianDigits(state.familyMembers.length)} نفر · {state.settings.localOnlyMode ? 'آفلاین فعال' : 'ترکیبی'}
                </span>
              </div>
            </div>
          </div>

          <div className="sanctuary-surface rounded-3xl p-5 space-y-3">
            <h3 className="text-base font-bold text-[var(--ink)]">آمار بخش بازی‌های آرام‌بخش</h3>
            <div className="space-y-2.5 text-xs tabular-nums">
              <div className="flex justify-between py-2 border-b border-[var(--border)]">
                <span className="text-[var(--ink-muted)]">نوازش گنجشک</span>
                <span className="font-bold text-[var(--ink)]">{toPersianDigits(state.cozyGames.sparrowPets)} بار</span>
              </div>
              <div className="flex justify-between py-2 border-b border-[var(--border)]">
                <span className="text-[var(--ink-muted)]">مرحله گلدان و آبیاری</span>
                <span className="font-bold text-[var(--ink)]">
                  مرحله {toPersianDigits(state.cozyGames.plantStage)} · {toPersianDigits(state.cozyGames.plantWaterCount)} بار
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-[var(--border)]">
                <span className="text-[var(--ink-muted)]">تخم‌مرغ جمع‌آوری‌شده</span>
                <span className="font-bold text-[var(--ink)]">{toPersianDigits(state.cozyGames.eggsCollected)}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-[var(--border)]">
                <span className="text-[var(--ink-muted)]">صبحانه‌های آماده‌شده</span>
                <span className="font-bold text-[var(--ink)]">{toPersianDigits(state.cozyGames.breakfastsMade)}</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-[var(--ink-muted)]">غذا دادن به حوض و گلبرگ‌ها</span>
                <span className="font-bold text-[var(--ink)]">
                  {toPersianDigits(state.cozyGames.pondFeeds || 0)} · {toPersianDigits(state.cozyGames.petalsDropped || 0)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Consultant Create / Edit Modal */}
      {editorOpen && (
        <div
          className="fixed inset-0 z-[70] bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setEditorOpen(false)}
        >
          <div
            className="w-full sm:max-w-xl max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[var(--surface)] border border-[var(--border)] p-5 sm:p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--border)]">
              <h3 className="text-base font-bold text-[var(--ink)]">
                {draft.id ? 'ویرایش اطلاعات مشاور' : 'افزودن مشاور جدید'}
              </h3>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="h-9 w-9 rounded-xl bg-[#F2EBE0]/80 dark:bg-[#1B2925] flex items-center justify-center cursor-pointer"
                aria-label="بستن"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--ink)]">نام و نام خانوادگی *</label>
                <input
                  type="text"
                  value={draft.name}
                  onChange={(e) => setDraft((d) => ({...d, name: e.target.value}))}
                  placeholder="مثلاً: دکتر نیلوفر راد"
                  className="w-full min-h-[44px] rounded-xl border border-[var(--border)] bg-[#FAF6F0] dark:bg-[#101716] px-3 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--ink)]">عنوان شغلی</label>
                <input
                  type="text"
                  value={draft.title}
                  onChange={(e) => setDraft((d) => ({...d, title: e.target.value}))}
                  className="w-full min-h-[44px] rounded-xl border border-[var(--border)] bg-[#FAF6F0] dark:bg-[#101716] px-3 text-sm"
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <label className="text-xs font-semibold text-[var(--ink)]">تخصص اصلی *</label>
                <input
                  type="text"
                  value={draft.specialty}
                  onChange={(e) => setDraft((d) => ({...d, specialty: e.target.value}))}
                  placeholder="مثلاً: اضطراب، وسواس فکری و روابط زوجین"
                  className="w-full min-h-[44px] rounded-xl border border-[var(--border)] bg-[#FAF6F0] dark:bg-[#101716] px-3 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--ink)]">کد نظام روان‌شناسی</label>
                <input
                  type="text"
                  value={draft.licenseCode}
                  onChange={(e) => setDraft((d) => ({...d, licenseCode: e.target.value}))}
                  className="w-full min-h-[44px] rounded-xl border border-[var(--border)] bg-[#FAF6F0] dark:bg-[#101716] px-3 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--ink)]">شهر / نحوه برگزاری</label>
                <input
                  type="text"
                  value={draft.city}
                  onChange={(e) => setDraft((d) => ({...d, city: e.target.value}))}
                  className="w-full min-h-[44px] rounded-xl border border-[var(--border)] bg-[#FAF6F0] dark:bg-[#101716] px-3 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--ink)]">تعرفه یک جلسه (تومان) *</label>
                <input
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  value={draft.feeToman}
                  onChange={(e) =>
                    setDraft((d) => ({...d, feeToman: e.target.value.replace(/\D/g, '')}))
                  }
                  placeholder="750000"
                  className="w-full min-h-[44px] rounded-xl border border-[var(--border)] bg-[#FAF6F0] dark:bg-[#101716] px-3 text-sm tabular-nums"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--ink)]">سابقه (سال)</label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={draft.experienceYears}
                    onChange={(e) => setDraft((d) => ({...d, experienceYears: e.target.value}))}
                    className="w-full min-h-[44px] rounded-xl border border-[var(--border)] bg-[#FAF6F0] dark:bg-[#101716] px-3 text-sm tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--ink)]">دقیقه جلسه</label>
                  <input
                    type="number"
                    min={20}
                    max={120}
                    value={draft.sessionMinutes}
                    onChange={(e) => setDraft((d) => ({...d, sessionMinutes: e.target.value}))}
                    className="w-full min-h-[44px] rounded-xl border border-[var(--border)] bg-[#FAF6F0] dark:bg-[#101716] px-3 text-sm tabular-nums"
                  />
                </div>
              </div>
              <div className="space-y-1 sm:col-span-2">
                <label className="text-xs font-semibold text-[var(--ink)]">زمان‌های خالی (با ویرگول جدا کن)</label>
                <input
                  type="text"
                  value={draft.slotsText}
                  onChange={(e) => setDraft((d) => ({...d, slotsText: e.target.value}))}
                  placeholder="شنبه ۱۷:۰۰، دوشنبه ۱۹:۰۰"
                  className="w-full min-h-[44px] rounded-xl border border-[var(--border)] bg-[#FAF6F0] dark:bg-[#101716] px-3 text-sm"
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <label className="text-xs font-semibold text-[var(--ink)]">برچسب‌های تخصص (با ویرگول)</label>
                <input
                  type="text"
                  value={draft.focusTagsText}
                  onChange={(e) => setDraft((d) => ({...d, focusTagsText: e.target.value}))}
                  placeholder="اضطراب، خواب، CBT"
                  className="w-full min-h-[44px] rounded-xl border border-[var(--border)] bg-[#FAF6F0] dark:bg-[#101716] px-3 text-sm"
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <label className="text-xs font-semibold text-[var(--ink)]">معرفی کوتاه</label>
                <textarea
                  rows={3}
                  value={draft.bio}
                  onChange={(e) => setDraft((d) => ({...d, bio: e.target.value}))}
                  placeholder="شرح کوتاه درباره سبک همراهی و تجربه مشاور..."
                  className="w-full rounded-xl border border-[var(--border)] bg-[#FAF6F0] dark:bg-[#101716] p-3 text-sm leading-relaxed"
                />
              </div>
            </div>

            <label className="flex items-center gap-2.5 text-xs font-semibold text-[var(--ink)] cursor-pointer">
              <input
                type="checkbox"
                checked={draft.active}
                onChange={(e) => setDraft((d) => ({...d, active: e.target.checked}))}
                className="h-4 w-4 accent-[#14534A]"
              />
              <span>این مشاور در فهرست عمومی کاربران نمایش داده شود</span>
            </label>

            {draftError && (
              <p className="text-xs font-semibold text-[#B84237] dark:text-[#E8A095]">
                {draftError}
              </p>
            )}

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={handleSaveConsultant}
                className="flex-1 min-h-[46px] rounded-xl bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1311] text-sm font-bold cursor-pointer"
              >
                {draft.id ? 'ذخیره تغییرات' : 'افزودن به فهرست مشاوران'}
              </button>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="min-h-[46px] px-4 rounded-xl border border-[var(--border)] text-xs font-semibold cursor-pointer"
              >
                انصراف
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Self change-password modal */}
      {pwModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setPwError(null);
              if (pwNext.length < 8) {
                setPwError('کلمه عبور جدید باید حداقل ۸ کاراکتر باشد.');
                return;
              }
              if (pwNext !== pwConfirm) {
                setPwError('تکرار کلمه عبور با کلمه عبور جدید یکسان نیست.');
                return;
              }
              setPwBusy(true);
              void changeOwnAdminPassword(pwCurrent, pwNext)
                .then((res) => {
                  if (!res.ok) {
                    setPwError(res.error || 'تغییر رمز عبور انجام نشد.');
                    return;
                  }
                  setPwModalOpen(false);
                  onShowToast('کلمه عبور حساب شما با موفقیت تغییر کرد.');
                })
                .catch(() => setPwError('اتصال به سرور برقرار نشد.'))
                .finally(() => setPwBusy(false));
            }}
            className="w-full max-w-sm rounded-3xl bg-[#FFFDF9] dark:bg-[#182220] border border-[#E4DACA] dark:border-[#2A3B37] p-6 space-y-4"
          >
            <h3 className="text-base font-bold text-[#221F1A] dark:text-[#F4EFE6]">
              تغییر کلمه عبور ادمین
            </h3>
            <div className="space-y-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#5C5347] dark:text-[#C2CFCB]">
                  کلمه عبور فعلی
                </span>
                <input
                  type="password"
                  dir="ltr"
                  value={pwCurrent}
                  onChange={(e) => setPwCurrent(e.target.value)}
                  autoComplete="current-password"
                  className="w-full min-h-[44px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#101716] px-3 text-sm text-[#221F1A] dark:text-[#F4EFE6] text-left"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#5C5347] dark:text-[#C2CFCB]">
                  کلمه عبور جدید (حداقل ۸ کاراکتر)
                </span>
                <input
                  type="password"
                  dir="ltr"
                  value={pwNext}
                  onChange={(e) => setPwNext(e.target.value)}
                  autoComplete="new-password"
                  className="w-full min-h-[44px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#101716] px-3 text-sm text-[#221F1A] dark:text-[#F4EFE6] text-left"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#5C5347] dark:text-[#C2CFCB]">
                  تکرار کلمه عبور جدید
                </span>
                <input
                  type="password"
                  dir="ltr"
                  value={pwConfirm}
                  onChange={(e) => setPwConfirm(e.target.value)}
                  autoComplete="new-password"
                  className="w-full min-h-[44px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#101716] px-3 text-sm text-[#221F1A] dark:text-[#F4EFE6] text-left"
                />
              </label>
            </div>
            {pwError && (
              <p className="text-xs font-semibold text-[#9E473C] dark:text-[#E1988E]">
                {pwError}
              </p>
            )}
            <div className="flex gap-2 pt-1">
              <button
                type="submit"
                disabled={pwBusy}
                className="flex-1 min-h-[44px] rounded-xl bg-[#14635C] text-white text-sm font-bold cursor-pointer disabled:opacity-60"
              >
                {pwBusy ? 'در حال ذخیره...' : 'ذخیره رمز جدید'}
              </button>
              <button
                type="button"
                onClick={() => setPwModalOpen(false)}
                className="flex-1 min-h-[44px] rounded-xl bg-[#EFE8DC] dark:bg-[#22302D] text-[#221F1A] dark:text-[#F4EFE6] text-sm font-semibold cursor-pointer"
              >
                انصراف
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
