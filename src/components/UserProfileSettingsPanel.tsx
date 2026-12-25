import {useEffect, useRef, useState} from 'react';
import {
  Bell,
  Check,
  Cloud,
  Copy,
  Database,
  Download,
  HardDrive,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  MessageCircleHeart,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Upload,
  UserRound,
} from 'lucide-react';
import {
  DEFAULT_COMPANION_PREFS,
  DEFAULT_USER_PROFILE,
  createSyncCode,
  formatPersianDateTime,
  toPersianDigits,
} from '../lib/storage';
import {
  checkServerVaultStatus,
  deleteServerVault,
  loadStateFromServerVault,
  saveStateToServerVault,
} from '../lib/vaultSync';
import {useAuth} from './AuthContext';
import {GratitudeReminderCard} from './GratitudeReminderCard';
import {PWAInstallButton} from './OfflineBannerAndInstall';
import type {
  AppSettings,
  AppState,
  CompanionPersona,
  ModuleVisibility,
  UserProfile,
} from '../types';

interface UserProfileSettingsPanelProps {
  state: AppState;
  syncStatus: 'idle' | 'saving' | 'saved' | 'error';
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onToggleModule: (key: keyof ModuleVisibility) => void;
  onImportState: (imported: AppState) => void;
  onExportJson: () => void;
  onClearSection: (section: 'chat' | 'moods' | 'diary' | 'all') => void;
  onLockNow: () => void;
  onPreviewGratitudeReminder: () => void;
  onShowToast: (msg: string) => void;
  onSyncStatusChange: (status: 'idle' | 'saving' | 'saved' | 'error') => void;
  onOpenAdminDashboard?: () => void;
}

const AVATAR_TONES: Array<{id: UserProfile['avatarColor']; label: string; cls: string}> = [
  {id: 'pine', label: 'کاج', cls: 'bg-[#14635C] text-white'},
  {id: 'amber', label: 'کهربا', cls: 'bg-[#9A6B26] text-white'},
  {id: 'rose', label: 'گلبرگ', cls: 'bg-[#8E445A] text-white'},
  {id: 'blue', label: 'آبی آرام', cls: 'bg-[#2E5C8A] text-white'},
  {id: 'slate', label: 'سنگی', cls: 'bg-[#4E5A56] text-white'},
];

function SwitchRow({
  title,
  description,
  checked,
  onChange,
}: {
  title: string;
  description?: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onChange}
      role="switch"
      aria-checked={checked}
      className="w-full py-3 flex items-center justify-between gap-4 text-right cursor-pointer"
    >
      <div className="min-w-0">
        <p className="text-sm font-medium text-[#221F1A] dark:text-[#F4EFE6]">{title}</p>
        {description && (
          <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA] mt-0.5 leading-relaxed">
            {description}
          </p>
        )}
      </div>
      <span
        className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
          checked ? 'bg-[#14635C] dark:bg-[#78C6B7]' : 'bg-[#D6CFC2] dark:bg-[#2B3D38]'
        }`}
      >
        <span
          className={`inline-block h-5 w-5 rounded-full bg-white dark:bg-[#0E1715] shadow-sm transition-transform ${
            checked ? '-translate-x-1' : '-translate-x-6'
          }`}
        />
      </span>
    </button>
  );
}

export function UserProfileSettingsPanel({
  state,
  syncStatus,
  onUpdateSettings,
  onToggleModule,
  onImportState,
  onExportJson,
  onClearSection,
  onLockNow,
  onPreviewGratitudeReminder,
  onShowToast,
  onSyncStatusChange,
  onOpenAdminDashboard,
}: UserProfileSettingsPanelProps) {
  const {
    user: authUser,
    profile: cloudProfile,
    signingIn,
    isAdmin,
    isBootstrapAdmin,
    isSuspended,
    authError,
    signInWithGoogle,
    signOutUser,
    updateStoragePref,
  } = useAuth();
  const profile: UserProfile = {
    ...DEFAULT_USER_PROFILE,
    ...(state.settings.profile || {}),
  };
  const companionPrefs = {
    ...DEFAULT_COMPANION_PREFS,
    ...(state.settings.companionPrefs || {}),
  };

  const [restoreCode, setRestoreCode] = useState(profile.storageKey || '');
  const [vaultBusy, setVaultBusy] = useState(false);
  const [vaultExists, setVaultExists] = useState<boolean | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [confirmDeleteVault, setConfirmDeleteVault] = useState(false);
  const [pinDraft, setPinDraft] = useState('');
  const [confirmClear, setConfirmClear] = useState<'chat' | 'moods' | 'diary' | 'all' | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (profile.storageKey) {
      setRestoreCode(profile.storageKey);
      let active = true;
      void checkServerVaultStatus(profile.storageKey).then((res) => {
        if (active && res.ok) setVaultExists(res.exists);
      });
      return () => {
        active = false;
      };
    }
    setVaultExists(null);
  }, [profile.storageKey]);

  const patchProfile = (patch: Partial<UserProfile>) => {
    onUpdateSettings({
      profile: {
        ...profile,
        ...patch,
      },
    });
  };

  const patchCompanionPrefs = (patch: Partial<typeof companionPrefs>) => {
    onUpdateSettings({
      companionPrefs: {
        ...companionPrefs,
        ...patch,
      },
    });
  };

  const handleSelectStorageMode = async (mode: 'local' | 'server') => {
    if (authUser) {
      void updateStoragePref(mode);
    }
    if (mode === 'local') {
      patchProfile({storageMode: 'local'});
      onSyncStatusChange('idle');
      onShowToast('ذخیره‌سازی روی سیستم شخصی (مرورگر) فعال شد.');
      return;
    }

    const activeKey = profile.storageKey.trim() || createSyncCode();
    const updatedProfile: UserProfile = {
      ...profile,
      storageMode: 'server',
      storageKey: activeKey,
    };
    onUpdateSettings({profile: updatedProfile});
    setRestoreCode(activeKey);
    setVaultBusy(true);
    onSyncStatusChange('saving');

    const res = await saveStateToServerVault(activeKey, {
      ...state,
      settings: {...state.settings, profile: updatedProfile},
    });
    setVaultBusy(false);

    if (res.ok) {
      setVaultExists(true);
      onUpdateSettings({
        profile: {
          ...updatedProfile,
          lastSyncedAt: res.updatedAt || new Date().toISOString(),
        },
      });
      onSyncStatusChange('saved');
      onShowToast('ذخیره در سامانه فعال شد و نسخه فعلی با موفقیت ذخیره گردید.');
    } else {
      onSyncStatusChange('error');
      onShowToast(res.error || 'خطا در اتصال به سامانه.');
    }
  };

  const handleManualPush = async () => {
    const key = profile.storageKey.trim() || createSyncCode();
    setVaultBusy(true);
    onSyncStatusChange('saving');
    const updatedProfile: UserProfile = {...profile, storageKey: key, storageMode: 'server'};
    const res = await saveStateToServerVault(key, {
      ...state,
      settings: {...state.settings, profile: updatedProfile},
    });
    setVaultBusy(false);
    if (res.ok) {
      setVaultExists(true);
      patchProfile({
        storageKey: key,
        storageMode: 'server',
        lastSyncedAt: res.updatedAt || new Date().toISOString(),
      });
      onSyncStatusChange('saved');
      onShowToast('اطلاعات شما با موفقیت در سامانه ذخیره شد.');
    } else {
      onSyncStatusChange('error');
      onShowToast(res.error || 'ذخیره در سامانه انجام نشد.');
    }
  };

  const handleRestoreFromServer = async () => {
    const key = restoreCode.trim();
    if (!key) {
      onShowToast('لطفاً کد همگام‌سازی خود را وارد کنید.');
      return;
    }
    setVaultBusy(true);
    const res = await loadStateFromServerVault(key);
    setVaultBusy(false);
    if (res.ok && res.state) {
      const nextState: AppState = {
        ...res.state,
        settings: {
          ...res.state.settings,
          profile: {
            ...DEFAULT_USER_PROFILE,
            ...(res.state.settings?.profile || {}),
            storageKey: key,
            storageMode: 'server',
            lastSyncedAt: res.updatedAt || new Date().toISOString(),
          },
        },
      };
      onImportState(nextState);
      setVaultExists(true);
      onSyncStatusChange('saved');
      onShowToast('اطلاعات از سامانه بازیابی شد.');
    } else {
      onShowToast(res.error || 'نسخه‌ای با این کد در سامانه پیدا نشد.');
    }
  };

  const handleDeleteVault = async () => {
    if (!profile.storageKey) return;
    setVaultBusy(true);
    const res = await deleteServerVault(profile.storageKey);
    setVaultBusy(false);
    setConfirmDeleteVault(false);
    if (res.ok) {
      setVaultExists(false);
      patchProfile({storageMode: 'local', lastSyncedAt: ''});
      onSyncStatusChange('idle');
      onShowToast('نسخه ذخیره‌شده در سامانه حذف شد؛ اطلاعات روی مرورگر محفوظ است.');
    } else {
      onShowToast(res.error || 'حذف انجام نشد.');
    }
  };

  const handleCopyCode = async () => {
    if (!profile.storageKey) return;
    try {
      await navigator.clipboard.writeText(profile.storageKey);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
      onShowToast('کد همگام‌سازی کپی شد.');
    } catch {
      onShowToast('کپی انجام نشد؛ کد را دستی انتخاب کنید.');
    }
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AppState;
        if (!parsed || typeof parsed !== 'object' || !parsed.settings) {
          throw new Error('invalid');
        }
        onImportState(parsed);
        onShowToast('اطلاعات با موفقیت بازیابی شد.');
      } catch {
        onShowToast('خطا: فایل پشتیبان معتبر نبود.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const avatarMeta =
    AVATAR_TONES.find((t) => t.id === profile.avatarColor) || AVATAR_TONES[0];
  const initialChar =
    (profile.displayName.trim() || companionPrefs.userNickname.trim() || 'آ')[0];

  const moduleList: Array<{key: keyof ModuleVisibility; title: string; desc: string}> = [
    {key: 'culture', title: 'بخش نوای دل', desc: 'استخاره، فال حافظ، جملات مثبت و خاطرات صوتی'},
    {key: 'stories', title: 'داستان‌های شب', desc: 'نمایش در بخش آرامش'},
    {key: 'experts', title: 'بخش مشاوره و روابط', desc: 'نمایش در بخش خودشناسی'},
    {key: 'family', title: 'حال اعضای خانواده', desc: 'پیگیری آرام حال نزدیکان'},
    {key: 'konkoor', title: 'برنامه ویژه کنکور و والدین', desc: 'نمایش مسیر امتحان و نکات والدین'},
    {key: 'medicationReminder', title: 'یادآور دارو / عادت', desc: 'ردیف روزانه در بخش حالِ من'},
  ];

  return (
    <div className="space-y-5">
      {/* 0. Cloud Account & Role Card (Login / Role / Admin Jump) */}
      <section className="sanctuary-surface rounded-3xl p-4 sm:p-6 border border-[#E4DACA] dark:border-[#2A3B37] space-y-4">
        {!authUser ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2">
                <LogIn className="h-4 w-4 text-[#14635C] dark:text-[#78C6B7]" />
                <h2 className="text-base font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                  ورود به حساب کاربری
                </h2>
              </div>
              <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA] leading-relaxed">
                با ورود از طریق حساب گوگل، حساب شما در سامانه ثبت می‌شود و اگر نقش ادمین داشته باشید می‌توانید وارد داشبورد ادمین شوید.
              </p>
            </div>
            <button
              type="button"
              disabled={signingIn}
              onClick={() => void signInWithGoogle(profile.storageMode)}
              className="min-h-[44px] px-5 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer shrink-0 disabled:opacity-60"
            >
              {signingIn ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
              <span>{signingIn ? 'در حال ورود...' : 'ورود با حساب گوگل'}</span>
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                {authUser.photoURL ? (
                  <img
                    src={authUser.photoURL}
                    alt={cloudProfile?.displayName || authUser.displayName || 'کاربر'}
                    referrerPolicy="no-referrer"
                    className="h-12 w-12 rounded-2xl object-cover shrink-0 border border-[#E4DACA] dark:border-[#2A3B37]"
                  />
                ) : (
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#14635C] text-white font-bold">
                    {(cloudProfile?.displayName || authUser.email || 'ک')[0]}
                  </span>
                )}
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-bold text-[#221F1A] dark:text-[#F4EFE6] truncate">
                      {cloudProfile?.displayName || authUser.displayName || 'کاربر آرامش'}
                    </p>
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-lg ${
                        isAdmin
                          ? 'bg-[#F5EBD7] dark:bg-[#312617] text-[#9A6B26] dark:text-[#E3BE7A]'
                          : 'bg-[#E8F1FA] dark:bg-[#1A2838] text-[#2E5C8A] dark:text-[#82B4E5]'
                      }`}
                    >
                      {isBootstrapAdmin ? 'ادمین اصلی' : isAdmin ? 'ادمین' : 'کاربر'}
                    </span>
                  </div>
                  <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA] truncate">
                    {authUser.email}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {isAdmin && onOpenAdminDashboard && (
                  <button
                    type="button"
                    onClick={onOpenAdminDashboard}
                    className="min-h-[42px] px-4 rounded-xl bg-[#9A6B26] dark:bg-[#E3BE7A] text-white dark:text-[#101716] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    <span>ورود به داشبورد ادمین</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  className="min-h-[42px] px-3.5 rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] text-[#9E473C] dark:text-[#E1988E] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="h-4 w-4" />
                  <span>خروج از حساب</span>
                </button>
              </div>
            </div>

            {isSuspended && (
              <div className="rounded-2xl bg-[#F6E8E5] dark:bg-[#311F1C] text-[#9E473C] dark:text-[#E1988E] px-4 py-3 text-xs font-medium flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 shrink-0" />
                <span>حساب شما توسط مدیر موقتاً تعلیق شده است.</span>
              </div>
            )}
          </div>
        )}
        {authError && (
          <div className="rounded-2xl bg-[#F6E8E5] dark:bg-[#311F1C] text-[#9E473C] dark:text-[#E1988E] px-4 py-2.5 text-xs font-medium">
            {authError}
          </div>
        )}
      </section>

      {/* 1. Identity Profile Card */}
      <section className="sanctuary-surface rounded-3xl p-4 sm:p-6 border border-[#E4DACA] dark:border-[#2A3B37] space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div
            className={`h-16 w-16 rounded-2xl flex items-center justify-center text-2xl font-bold shrink-0 ${avatarMeta.cls}`}
          >
            {initialChar}
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <h2 className="text-base sm:text-lg font-bold text-[#221F1A] dark:text-[#F4EFE6]">
              {profile.displayName.trim() || 'پروفایل کاربری من'}
            </h2>
            <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA] leading-relaxed">
              همه‌ی تنظیمات شخصی، محل ذخیره اطلاعات، ظاهر، حریم خصوصی و یادآورها همین‌جا در دسترس است.
            </p>
          </div>
          <div className="shrink-0">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold ${
                profile.storageMode === 'server'
                  ? 'bg-[#E8F3F0] dark:bg-[#162925] text-[#14635C] dark:text-[#78C6B7]'
                  : 'bg-[#F2EBE0] dark:bg-[#1F2B28] text-[#5C5347] dark:text-[#C5CFCB]'
              }`}
            >
              {profile.storageMode === 'server' ? (
                <>
                  <Cloud className="h-3.5 w-3.5" />
                  <span>ذخیره در سامانه</span>
                </>
              ) : (
                <>
                  <HardDrive className="h-3.5 w-3.5" />
                  <span>ذخیره در مرورگر</span>
                </>
              )}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#5C5347] dark:text-[#A4B3AE] flex items-center gap-1.5">
              <UserRound className="h-3.5 w-3.5" />
              <span>نام نمایشی</span>
            </label>
            <input
              type="text"
              value={profile.displayName}
              onChange={(e) => patchProfile({displayName: e.target.value})}
              placeholder="نام دلخواه شما"
              className="w-full min-h-[42px] rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#101716] px-3.5 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#5C5347] dark:text-[#A4B3AE]">
              ایمیل (اختیاری)
            </label>
            <input
              type="email"
              value={profile.email}
              onChange={(e) => patchProfile({email: e.target.value})}
              placeholder="name@example.com"
              className="w-full min-h-[42px] rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#101716] px-3.5 text-sm text-left"
              dir="ltr"
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <label className="text-xs font-semibold text-[#5C5347] dark:text-[#A4B3AE]">
              جمله یا معرفی کوتاه درباره خودت
            </label>
            <input
              type="text"
              value={profile.bio}
              onChange={(e) => patchProfile({bio: e.target.value})}
              placeholder="مثلاً: در مسیر آرامش و مراقبت از خودم..."
              className="w-full min-h-[42px] rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#101716] px-3.5 text-sm"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[#6E675C] dark:text-[#9EB0AA] ml-1">
            رنگ آواتار:
          </span>
          {AVATAR_TONES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => patchProfile({avatarColor: t.id})}
              className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border transition-colors ${
                profile.avatarColor === t.id
                  ? 'border-[#14635C] dark:border-[#78C6B7] bg-[#E8F3F0] dark:bg-[#162925]'
                  : 'border-transparent bg-[#F2EBE0] dark:bg-[#1C2825]'
              }`}
            >
              <span className={`h-3 w-3 rounded-full ${t.cls}`} />
              <span>{t.label}</span>
            </button>
          ))}
        </div>
      </section>

      {/* 2. Storage Mode Selector (Browser vs System Server) */}
      <section className="sanctuary-surface rounded-3xl p-4 sm:p-6 border border-[#E4DACA] dark:border-[#2A3B37] space-y-4">
        <div>
          <h2 className="text-base font-bold text-[#221F1A] dark:text-[#F4EFE6]">
            محل نگهداری اطلاعات من
          </h2>
          <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA] mt-0.5 leading-relaxed">
            خودت انتخاب کن تمام یادداشت‌ها، حال‌وهوا، تاریخچه استخاره و فال‌ها و تنظیماتت کجا ذخیره شوند.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => void handleSelectStorageMode('local')}
            className={`text-right p-4 rounded-2xl border-2 transition-colors cursor-pointer space-y-1.5 ${
              profile.storageMode === 'local'
                ? 'border-[#14635C] dark:border-[#78C6B7] bg-[#EDF5F3] dark:bg-[#142521]'
                : 'border-[#E4DACA] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#111917]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-sm font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                <HardDrive className="h-4 w-4 text-[#14635C] dark:text-[#78C6B7]" />
                <span>سیستم شخصی (مرورگر)</span>
              </span>
              {profile.storageMode === 'local' && (
                <Check className="h-4 w-4 text-[#14635C] dark:text-[#78C6B7]" />
              )}
            </div>
            <p className="text-xs text-[#5C5347] dark:text-[#A4B3AE] leading-relaxed">
              کاملاً آفلاین و محلی روی همین گوشی یا رایانه ذخیره می‌شود و به سامانه ارسال نمی‌گردد.
            </p>
          </button>

          <button
            type="button"
            onClick={() => void handleSelectStorageMode('server')}
            className={`text-right p-4 rounded-2xl border-2 transition-colors cursor-pointer space-y-1.5 ${
              profile.storageMode === 'server'
                ? 'border-[#14635C] dark:border-[#78C6B7] bg-[#EDF5F3] dark:bg-[#142521]'
                : 'border-[#E4DACA] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#111917]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-sm font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                <Cloud className="h-4 w-4 text-[#14635C] dark:text-[#78C6B7]" />
                <span>ذخیره در سامانه (سرور آرامش)</span>
              </span>
              {profile.storageMode === 'server' && (
                <Check className="h-4 w-4 text-[#14635C] dark:text-[#78C6B7]" />
              )}
            </div>
            <p className="text-xs text-[#5C5347] dark:text-[#A4B3AE] leading-relaxed">
              تغییرات شما به‌صورت خودکار با کد اختصاصی در سامانه ذخیره می‌شود تا در دستگاه دیگر هم قابل بازیابی باشد.
            </p>
          </button>
        </div>

        {/* Sync Code & Actions */}
        <div className="rounded-2xl bg-[#FAF6F0] dark:bg-[#111917] border border-[#E4DACA] dark:border-[#2A3B37] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-[#221F1A] dark:text-[#F4EFE6]">
              کد اختصاصی همگام‌سازی سامانه
            </span>
            <span className="text-[#6E675C] dark:text-[#9EB0AA] tabular-nums">
              {syncStatus === 'saving'
                ? 'در حال ذخیره در سامانه...'
                : syncStatus === 'error'
                  ? 'خطا در همگام‌سازی اخیر'
                  : profile.lastSyncedAt
                    ? `آخرین ذخیره: ${formatPersianDateTime(profile.lastSyncedAt)}`
                    : vaultExists === false
                      ? 'هنوز در سامانه ذخیره نشده'
                      : 'آماده همگام‌سازی'}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              dir="ltr"
              value={restoreCode}
              onChange={(e) => {
                const v = e.target.value;
                setRestoreCode(v);
              }}
              placeholder="کد همگام‌سازی (مثلاً arm-ab12-cd34-ef56)"
              className="flex-1 min-h-[42px] rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-white dark:bg-[#16201D] px-3 text-xs font-mono text-left"
            />
            <button
              type="button"
              onClick={() => void handleCopyCode()}
              disabled={!profile.storageKey}
              className="min-h-[42px] px-3.5 rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-white dark:bg-[#16201D] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45"
            >
              {copiedCode ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedCode ? 'کپی شد' : 'کپی کد'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const next = createSyncCode();
                setRestoreCode(next);
                patchProfile({storageKey: next, lastSyncedAt: ''});
                onShowToast('کد اختصاصی جدید ساخته شد.');
              }}
              className="min-h-[42px] px-3.5 rounded-xl bg-[#F2EBE0] dark:bg-[#1F2B28] text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              تولید کد جدید
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={vaultBusy}
              onClick={() => void handleManualPush()}
              className="min-h-[40px] px-4 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${vaultBusy ? 'animate-spin' : ''}`} />
              <span>ذخیره اکنون در سامانه</span>
            </button>
            <button
              type="button"
              disabled={vaultBusy || !restoreCode.trim()}
              onClick={() => void handleRestoreFromServer()}
              className="min-h-[40px] px-4 rounded-xl border border-[#14635C]/40 dark:border-[#78C6B7]/40 text-[#14635C] dark:text-[#78C6B7] text-xs font-bold cursor-pointer disabled:opacity-45"
            >
              بازیابی با این کد
            </button>
            {vaultExists && !confirmDeleteVault && (
              <button
                type="button"
                disabled={vaultBusy}
                onClick={() => setConfirmDeleteVault(true)}
                className="min-h-[40px] px-3 rounded-xl text-[#9E473C] dark:text-[#E1988E] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer hover:bg-[#F9ECE9] dark:hover:bg-[#311F1C]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>حذف نسخه سامانه</span>
              </button>
            )}
            {confirmDeleteVault && (
              <div className="flex items-center gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => void handleDeleteVault()}
                  className="min-h-[36px] px-3 rounded-lg bg-[#B84237] text-white font-bold cursor-pointer"
                >
                  تأیید حذف
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteVault(false)}
                  className="min-h-[36px] px-3 rounded-lg bg-[#EFE8DC] dark:bg-[#22302C] font-semibold cursor-pointer"
                >
                  انصراف
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 3. Appearance, Accessibility, Privacy & PIN */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        <section className="sanctuary-surface rounded-3xl p-4 sm:p-6 border border-[#E4DACA] dark:border-[#2A3B37] divide-y divide-[#EFE8DC] dark:divide-[#23322E]">
          <div className="pb-3 flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-[#14635C] dark:text-[#78C6B7]" />
            <h2 className="text-base font-bold">ظاهر، خوانایی و حریم خصوصی</h2>
          </div>
          <SwitchRow
            title="حالت تاریک (مناسب شب)"
            description="پس‌زمینه آرام تیره برای کاهش خستگی چشم"
            checked={state.settings.theme === 'dark'}
            onChange={() =>
              onUpdateSettings({theme: state.settings.theme === 'dark' ? 'light' : 'dark'})
            }
          />
          <SwitchRow
            title="حالت خوانایی آسان و متن درشت (سالمندان)"
            description="اندازه نوشته‌های کل اپلیکیشن را بزرگ‌تر و خواناتر می‌کند"
            checked={state.settings.largeText}
            onChange={() => onUpdateSettings({largeText: !state.settings.largeText})}
          />
          <SwitchRow
            title="پنهان کردن یادداشت‌های خصوصی"
            description="محتوای دفترچه و یادداشت‌های حال را در لیست‌ها می‌پوشاند"
            checked={state.settings.hidePrivateNotes}
            onChange={() =>
              onUpdateSettings({hidePrivateNotes: !state.settings.hidePrivateNotes})
            }
          />
          <SwitchRow
            title="صدای زنگ ملایم تنفس"
            description="اعلام تغییر مرحله دم و بازدم در تمرین تنفس"
            checked={state.settings.breathChime}
            onChange={() => onUpdateSettings({breathChime: !state.settings.breathChime})}
          />
          <SwitchRow
            title="حالت کاملاً محلی هوش مصنوعی"
            description="هیچ پیامی به سرویس هوش مصنوعی ارسال نمی‌شود"
            checked={state.settings.localOnlyMode}
            onChange={() =>
              onUpdateSettings({localOnlyMode: !state.settings.localOnlyMode})
            }
          />
          <SwitchRow
            title="به خاطر سپردن حال‌های اخیر در همراه"
            description="همراه با یادآوری چند حال اخیر پاسخ‌های همدلانه‌تری می‌دهد"
            checked={state.settings.shareMoodMemory}
            onChange={() =>
              onUpdateSettings({shareMoodMemory: !state.settings.shareMoodMemory})
            }
          />
        </section>

        {/* Companion Personalization + PIN */}
        <div className="space-y-5">
          <section className="sanctuary-surface rounded-3xl p-4 sm:p-6 border border-[#E4DACA] dark:border-[#2A3B37] space-y-3.5">
            <div className="flex items-center gap-2">
              <MessageCircleHeart className="h-4 w-4 text-[#14635C] dark:text-[#78C6B7]" />
              <h2 className="text-base font-bold">تنظیمات شخصی همراه</h2>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-[#6E675C]">نام هم‌صحبت</label>
                <input
                  type="text"
                  value={companionPrefs.companionName}
                  onChange={(e) => patchCompanionPrefs({companionName: e.target.value})}
                  className="w-full min-h-[40px] rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#101716] px-3 text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-[#6E675C]">نام صدا زدن شما</label>
                <input
                  type="text"
                  value={companionPrefs.userNickname}
                  onChange={(e) => patchCompanionPrefs({userNickname: e.target.value})}
                  placeholder="مثلاً: دوست من"
                  className="w-full min-h-[40px] rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#101716] px-3 text-xs"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold text-[#6E675C]">لحن پیش‌فرض</p>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    {id: 'kind-friend', label: 'دوست مهربان'},
                    {id: 'calm-counselor', label: 'مشاور آرام'},
                    {id: 'wise-elder', label: 'آدم باتجربه'},
                  ] as Array<{id: CompanionPersona; label: string}>
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onUpdateSettings({defaultPersona: p.id})}
                    className={`min-h-[38px] rounded-xl text-xs font-semibold cursor-pointer ${
                      state.settings.defaultPersona === p.id
                        ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                        : 'bg-[#F2EBE0] dark:bg-[#1C2825] text-[#5C5347] dark:text-[#A4B3AE]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
            <SwitchRow
              title="خواندن صوتی خودکار پاسخ‌های همراه"
              checked={companionPrefs.autoReadReplies}
              onChange={() =>
                patchCompanionPrefs({autoReadReplies: !companionPrefs.autoReadReplies})
              }
            />
          </section>

          <section className="sanctuary-surface rounded-3xl p-4 sm:p-6 border border-[#E4DACA] dark:border-[#2A3B37] space-y-3">
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-[#14635C] dark:text-[#78C6B7]" />
              <h2 className="text-base font-bold">قفل ۴ رقمی برنامه</h2>
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={pinDraft}
                onChange={(e) => setPinDraft(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="رمز ۴ رقمی جدید"
                className="flex-1 min-w-[140px] min-h-[42px] rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#101716] px-3 text-sm tabular-nums text-center tracking-[0.4em]"
              />
              <button
                type="button"
                disabled={pinDraft.length !== 4}
                onClick={() => {
                  onUpdateSettings({appLockPin: pinDraft});
                  setPinDraft('');
                  onShowToast('قفل ۴ رقمی فعال شد.');
                }}
                className="min-h-[42px] px-4 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-xs font-bold cursor-pointer disabled:opacity-45"
              >
                {state.settings.appLockPin.length === 4 ? 'تغییر رمز' : 'فعال کردن'}
              </button>
            </div>
            {state.settings.appLockPin.length === 4 && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={onLockNow}
                  className="min-h-[38px] px-3.5 rounded-xl bg-[#E8F3F0] dark:bg-[#162925] text-[#14635C] dark:text-[#78C6B7] text-xs font-bold cursor-pointer"
                >
                  قفل کردن همین الان
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateSettings({appLockPin: ''});
                    onShowToast('قفل برنامه برداشته شد.');
                  }}
                  className="min-h-[38px] px-3.5 rounded-xl bg-[#F9ECE9] dark:bg-[#2B1A18] text-[#9E473C] dark:text-[#E1988E] text-xs font-semibold cursor-pointer"
                >
                  حذف قفل
                </button>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* 4. All Reminders */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        <GratitudeReminderCard
          settings={state.settings}
          gratitudeEntries={state.gratitude}
          onUpdateSettings={onUpdateSettings}
          onTestInAppBanner={onPreviewGratitudeReminder}
        />

        <section className="sanctuary-surface rounded-3xl p-4 sm:p-6 border border-[#E4DACA] dark:border-[#2A3B37] space-y-4">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-[#9A6B26] dark:text-[#DDB976]" />
            <h2 className="text-base font-bold">سایر یادآورهای روزانه</h2>
          </div>

          <div className="space-y-2 pb-3 border-b border-[#EFE8DC] dark:border-[#23322E]">
            <SwitchRow
              title="یادآور ثبت حال صبحگاهی"
              checked={state.settings.morningReminderEnabled}
              onChange={() =>
                onUpdateSettings({
                  morningReminderEnabled: !state.settings.morningReminderEnabled,
                })
              }
            />
            <input
              type="time"
              value={state.settings.morningReminderTime}
              onChange={(e) => onUpdateSettings({morningReminderTime: e.target.value})}
              className="min-h-[40px] rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#101716] px-3 text-sm tabular-nums"
            />
          </div>

          <div className="space-y-2 pb-3 border-b border-[#EFE8DC] dark:border-[#23322E]">
            <p className="text-xs font-semibold text-[#5C5347] dark:text-[#A4B3AE]">
              برچسب و ساعت دارو / عادت روزانه
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={state.settings.medicationLabel}
                onChange={(e) => onUpdateSettings({medicationLabel: e.target.value})}
                className="flex-1 min-h-[40px] rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#101716] px-3 text-sm"
              />
              <input
                type="time"
                value={state.settings.medicationTime}
                onChange={(e) => onUpdateSettings({medicationTime: e.target.value})}
                className="min-h-[40px] rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#101716] px-3 text-sm tabular-nums"
              />
            </div>
          </div>

          <SwitchRow
            title="یادآور تنفس کوتاه در طول روز"
            description={`هر ${toPersianDigits(state.settings.breathIntervalHours)} ساعت`}
            checked={state.settings.breathReminderEnabled}
            onChange={() =>
              onUpdateSettings({
                breathReminderEnabled: !state.settings.breathReminderEnabled,
              })
            }
          />
        </section>
      </div>

      {/* 5. Active Modules + Backup/Restore */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        <section className="sanctuary-surface rounded-3xl p-4 sm:p-6 border border-[#E4DACA] dark:border-[#2A3B37] divide-y divide-[#EFE8DC] dark:divide-[#23322E]">
          <div className="pb-3 flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#14635C] dark:text-[#78C6B7]" />
            <h2 className="text-base font-bold">بخش‌های فعال برنامه</h2>
          </div>
          {moduleList.map((m) => (
            <SwitchRow
              key={m.key}
              title={m.title}
              description={m.desc}
              checked={state.settings.modules[m.key]}
              onChange={() => onToggleModule(m.key)}
            />
          ))}
        </section>

        <section className="sanctuary-surface rounded-3xl p-4 sm:p-6 border border-[#E4DACA] dark:border-[#2A3B37] space-y-4">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-[#14635C] dark:text-[#78C6B7]" />
            <h2 className="text-base font-bold">پشتیبان‌گیری، نصب و پاک‌سازی</h2>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              onClick={onExportJson}
              className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-xs font-bold cursor-pointer"
            >
              <Download className="h-4 w-4" />
              <span>دانلود پشتیبان JSON</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] text-xs font-semibold cursor-pointer"
            >
              <Upload className="h-4 w-4" />
              <span>بازیابی از فایل</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={handleImportFile}
              className="hidden"
            />
          </div>

          <PWAInstallButton />

          <div className="pt-2 border-t border-[#EFE8DC] dark:border-[#23322E] space-y-2">
            <p className="text-xs font-bold text-[#9E473C] dark:text-[#E1988E]">
              پاک‌سازی انتخابی داده‌ها
            </p>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  {id: 'chat', label: 'پاک کردن گفتگوها'},
                  {id: 'moods', label: 'پاک کردن حال‌ها'},
                  {id: 'diary', label: 'پاک کردن دفترچه'},
                  {id: 'all', label: 'بازنشانی کامل'},
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setConfirmClear(item.id)}
                  className={`min-h-[38px] px-3 rounded-xl text-[11px] font-semibold cursor-pointer ${
                    item.id === 'all'
                      ? 'bg-[#F9ECE9] dark:bg-[#2B1A18] text-[#9E473C] dark:text-[#E1988E]'
                      : 'bg-[#FAF6F0] dark:bg-[#141D1B] text-[#221F1A] dark:text-[#EEF2F0]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>

      {confirmClear && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-sm rounded-3xl bg-[#FFFDF9] dark:bg-[#141F1C] border border-[#E4DACA] dark:border-[#23332F] p-6 space-y-4">
            <h3 className="text-base font-bold text-[#221F1A] dark:text-[#EEF2F0]">
              تأیید پاک‌سازی
            </h3>
            <p className="text-sm text-[#5C5347] dark:text-[#9EB0AA] leading-relaxed">
              {confirmClear === 'all'
                ? 'آیا مطمئن هستید که تمام اطلاعات و تنظیمات به حالت اولیه برگردد؟'
                : 'این بخش پاک می‌شود و قابل برگشت نخواهد بود. ادامه می‌دهید؟'}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  onClearSection(confirmClear);
                  setConfirmClear(null);
                  onShowToast('پاک‌سازی انجام شد.');
                }}
                className="flex-1 min-h-[42px] rounded-xl bg-[#9E473C] text-white text-sm font-semibold cursor-pointer"
              >
                بله، پاک شود
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(null)}
                className="flex-1 min-h-[42px] rounded-xl bg-[#F2EBE0] dark:bg-[#1B2925] text-sm font-semibold cursor-pointer"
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
