import {useEffect, useRef, useState} from 'react';
import {
  BarChart3,
  Bell,
  Cpu,
  Database,
  Download,
  FolderHeart,
  Lock,
  Plus,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Trash2,
  Upload,
  UserRound,
} from 'lucide-react';
import {downloadJsonFile, toPersianDigits} from '../lib/storage';
import {AdminAuthGate} from './AdminAuthGate';
import {AdminDashboardPanel} from './AdminDashboardPanel';
import {EitaaHubPanel} from './EitaaHubPanel';
import {GratitudeReminderCard} from './GratitudeReminderCard';
import {PWAInstallButton} from './OfflineBannerAndInstall';
import {RelatedSectionsBar} from './RelatedSectionsBar';
import {UserProfileSettingsPanel} from './UserProfileSettingsPanel';
import type {
  AppSettings,
  AppState,
  BookingRequest,
  CompanionPersona,
  ModuleVisibility,
  NavTab,
} from '../types';

interface ManageViewProps {
  state: AppState;
  initialSubTab?: string;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onToggleModule: (key: keyof ModuleVisibility) => void;
  onAddFamilyMember: (name: string, role: string) => void;
  onDeleteFamilyMember: (id: string) => void;
  onDeleteCopingCard: (id: string) => void;
  onDeleteCustomAffirmation: (id: string) => void;
  onCancelBooking: (id: string) => void;
  onUpdateBookingStatus: (
    id: string,
    status: BookingRequest['status'],
    paymentStatus?: BookingRequest['paymentStatus'],
  ) => void;
  onClearSection: (section: 'chat' | 'moods' | 'diary' | 'all') => void;
  onImportState: (imported: AppState) => void;
  onLockNow: () => void;
  onPreviewGratitudeReminder: () => void;
  onJump: (tab: NavTab, subTab?: string, preset?: string) => void;
  syncStatus?: 'idle' | 'saving' | 'saved' | 'error';
  onSyncStatusChange?: (status: 'idle' | 'saving' | 'saved' | 'error') => void;
}

function ToggleRow({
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
      className="w-full py-3.5 flex items-center justify-between gap-4 text-right cursor-pointer"
    >
      <div>
        <p className="text-sm font-medium text-[#17211F] dark:text-[#EEF2F0]">{title}</p>
        {description && (
          <p className="text-xs text-[#6E7D79] dark:text-[#849690] mt-0.5">{description}</p>
        )}
      </div>
      <span
        className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
          checked ? 'bg-[#14534A] dark:bg-[#75C2B2]' : 'bg-[#D3DDD7] dark:bg-[#2B3D38]'
        }`}
      >
        <span
          className={`inline-block h-5 w-5 rounded-full bg-white dark:bg-[#0C1311] shadow-sm transition-transform ${
            checked ? '-translate-x-1' : '-translate-x-6'
          }`}
        />
      </span>
    </button>
  );
}

export function ManageView({
  state,
  initialSubTab,
  onUpdateSettings,
  onToggleModule,
  onAddFamilyMember,
  onDeleteFamilyMember,
  onDeleteCopingCard,
  onDeleteCustomAffirmation,
  onCancelBooking,
  onUpdateBookingStatus,
  onClearSection,
  onImportState,
  onLockNow,
  onPreviewGratitudeReminder,
  onJump,
  syncStatus = 'idle',
  onSyncStatusChange = () => {},
}: ManageViewProps) {
  const validTabs = ['profile', 'admin', 'reminders', 'modules', 'ai', 'eitaa', 'content', 'data'] as const;
  type TabId = (typeof validTabs)[number];
  const [subTab, setSubTab] = useState<TabId>(
    validTabs.includes(initialSubTab as TabId) ? (initialSubTab as TabId) : 'profile',
  );

  const [newFamName, setNewFamName] = useState('');
  const [newFamRole, setNewFamRole] = useState('');
  const [confirmClear, setConfirmClear] = useState<'chat' | 'moods' | 'diary' | 'all' | null>(null);
  const [pinDraft, setPinDraft] = useState('');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [aiHealth, setAiHealth] = useState<{
    loaded: boolean;
    aiConfigured: boolean;
    model: string;
    customBaseUrlEnabled: boolean;
  }>({loaded: false, aiConfigured: false, model: 'gemini-helium', customBaseUrlEnabled: false});
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (validTabs.includes(initialSubTab as TabId)) {
      setSubTab(initialSubTab as TabId);
    }
  }, [initialSubTab]);

  useEffect(() => {
    let active = true;
    fetch('/api/health')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setAiHealth({
          loaded: true,
          aiConfigured: Boolean(data.aiConfigured),
          model: String(data.model || 'gemini-helium'),
          customBaseUrlEnabled: Boolean(data.customBaseUrlEnabled),
        });
      })
      .catch(() => {
        if (active) setAiHealth((prev) => ({...prev, loaded: true}));
      });
    return () => {
      active = false;
    };
  }, []);

  const showToast = (msg: string) => {
    setStatusNotice(msg);
    window.setTimeout(() => setStatusNotice(null), 2600);
  };

  const handleExport = () => {
    downloadJsonFile(`sokoon-backup-${new Date().toISOString().slice(0, 10)}.json`, state);
    showToast('فایل پشتیبان با موفقیت دانلود شد.');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AppState;
        if (!parsed || typeof parsed !== 'object' || !parsed.settings) {
          throw new Error('ساختار فایل نامعتبر است.');
        }
        onImportState(parsed);
        showToast('اطلاعات با موفقیت بازیابی شد.');
      } catch {
        showToast('خطا: فایل پشتیبان معتبر نبود.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const moduleList: Array<{key: keyof ModuleVisibility; title: string; desc: string}> = [
    {key: 'culture', title: 'بخش نوای دل', desc: 'استخاره، فال حافظ، جملات مثبت و خاطرات صوتی'},
    {key: 'stories', title: 'داستان‌های شب', desc: 'نمایش در بخش آرامش'},
    {key: 'experts', title: 'بخش مشاوره و روابط', desc: 'نمایش در بخش خودشناسی'},
    {key: 'family', title: 'حال اعضای خانواده', desc: 'پیگیری آرام حال نزدیکان'},
    {key: 'konkoor', title: 'برنامه ویژه کنکور و والدین', desc: 'نمایش مسیر امتحان و نکات والدین'},
    {key: 'medicationReminder', title: 'یادآور دارو / عادت', desc: 'ردیف روزانه در بخش حالِ من'},
  ];

  const userTabs: Array<{id: TabId; label: string; desc: string; icon: typeof Settings}> = [
    {id: 'profile', label: 'پروفایل و تنظیمات', desc: 'حساب، محل ذخیره و تنظیمات', icon: UserRound},
    {id: 'reminders', label: 'یادآورها', desc: 'شکرگزاری، صبح، دارو', icon: Bell},
    {id: 'modules', label: 'ظاهر و امنیت', desc: 'قفل، متن و بخش‌ها', icon: SlidersHorizontal},
    {id: 'ai', label: 'هوش مصنوعی', desc: 'اتصال و حافظه همراه', icon: Cpu},
    {id: 'eitaa', label: 'ایتا و دستگاه', desc: 'سنسور و اثر انگشت', icon: Smartphone},
    {id: 'content', label: 'محتوای شخصی', desc: 'خانواده و رزروها', icon: FolderHeart},
    {id: 'data', label: 'داده‌ها و بکاپ', desc: 'دانلود و پاک‌سازی', icon: Database},
  ];
  const isAdminDashboard = subTab === 'admin';

  return (
    <div className="space-y-5 animate-enter">
      {/* Dual Dashboard Switcher: User Dashboard vs Admin Dashboard */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1">
        <div>
          <h1 className="text-lg sm:text-2xl font-bold text-[#221F1A] dark:text-[#F4EFE6]">
            {isAdminDashboard
              ? 'داشبورد ادمین'
              : subTab === 'profile'
                ? 'داشبورد کاربر · پروفایل و تنظیمات'
                : subTab === 'reminders'
                  ? 'داشبورد کاربر · یادآورها'
                  : subTab === 'modules'
                    ? 'داشبورد کاربر · ظاهر و امنیت'
                    : subTab === 'ai'
                      ? 'داشبورد کاربر · هوش مصنوعی'
                      : subTab === 'eitaa'
                        ? 'داشبورد کاربر · ایتا و دستگاه'
                        : subTab === 'content'
                          ? 'داشبورد کاربر · محتوای شخصی'
                          : 'داشبورد کاربر · داده‌ها و پشتیبان‌گیری'}
          </h1>
          <p className="hidden sm:block text-xs text-[#7A6F61] dark:text-[#8B9992] mt-1 leading-relaxed">
            {isAdminDashboard
              ? 'ورود امن مدیر، مدیریت کاربران و تعیین نقش ادمین، مشاوران و تعرفه‌ها.'
              : 'مشخصات حساب، محل ذخیره اطلاعات (مرورگر یا سامانه)، قفل امنیتی، یادآورها و همه‌ی تنظیمات شخصی.'}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="انتخاب داشبورد"
          className="inline-flex items-center gap-1 p-1 rounded-2xl bg-[#EFE8DC] dark:bg-[#1B2624] shrink-0 self-start sm:self-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={!isAdminDashboard}
            onClick={() => setSubTab('profile')}
            className={`min-h-[42px] px-3.5 sm:px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              !isAdminDashboard
                ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                : 'text-[#5C5347] dark:text-[#A4B3AE]'
            }`}
          >
            <UserRound className="h-4 w-4" />
            <span>داشبورد کاربر</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isAdminDashboard}
            onClick={() => setSubTab('admin')}
            className={`min-h-[42px] px-3.5 sm:px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              isAdminDashboard
                ? 'bg-[#9A6B26] dark:bg-[#E3BE7A] text-white dark:text-[#101716]'
                : 'text-[#5C5347] dark:text-[#A4B3AE]'
            }`}
          >
            <ShieldCheck className="h-4 w-4" />
            <span>داشبورد ادمین</span>
          </button>
        </div>
      </div>

      {/* User Dashboard sub-navigation (hidden inside Admin Dashboard) */}
      {!isAdminDashboard && (
        <nav
          aria-label="بخش‌های داشبورد کاربر"
          className="flex items-center gap-1 p-1 rounded-2xl bg-[#F2EBE0] dark:bg-[#1C2825] overflow-x-auto no-scrollbar"
        >
          {userTabs.map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                aria-current={active ? 'page' : undefined}
                className={`min-h-[42px] px-3 sm:px-3.5 rounded-xl text-xs sm:text-[13px] font-bold transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 flex-1 ${
                  active
                    ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                    : 'text-[#5C5347] dark:text-[#A4B3AE] hover:text-[#221F1A] dark:hover:text-[#F4EFE6]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </nav>
      )}

      {statusNotice && (
        <div className="rounded-2xl bg-[#E3EFEB] dark:bg-[#19302B] text-[#14534A] dark:text-[#75C2B2] px-4 py-3 text-sm font-medium">
          {statusNotice}
        </div>
      )}

      {subTab === 'profile' && (
        <UserProfileSettingsPanel
          state={state}
          syncStatus={syncStatus}
          onUpdateSettings={onUpdateSettings}
          onToggleModule={onToggleModule}
          onImportState={onImportState}
          onExportJson={handleExport}
          onClearSection={onClearSection}
          onLockNow={onLockNow}
          onPreviewGratitudeReminder={onPreviewGratitudeReminder}
          onShowToast={showToast}
          onSyncStatusChange={onSyncStatusChange}
          onOpenAdminDashboard={() => setSubTab('admin')}
        />
      )}

      {subTab === 'admin' && (
        <AdminAuthGate onBackToProfile={() => setSubTab('profile')}>
          <AdminDashboardPanel
            state={state}
            onUpdateBookingStatus={onUpdateBookingStatus}
            onShowToast={showToast}
          />
        </AdminAuthGate>
      )}

      {subTab === 'eitaa' && (
        <EitaaHubPanel isDark={state.settings.theme === 'dark'} onShowToast={showToast} />
      )}

      {subTab === 'modules' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-6 sanctuary-surface rounded-3xl p-5 sm:p-6 divide-y divide-[#DFE6E1] dark:divide-[#23332F]">
            <h2 className="text-base font-bold pb-3">تنظیمات عمومی و حریم خصوصی</h2>
            <ToggleRow
              title="حالت تاریک (مناسب شب)"
              description="پس‌زمینه آرام تیره برای کاهش خستگی چشم"
              checked={state.settings.theme === 'dark'}
              onChange={() =>
                onUpdateSettings({theme: state.settings.theme === 'dark' ? 'light' : 'dark'})
              }
            />
            <ToggleRow
              title="حالت خوانایی آسان و متن درشت (سالمندان)"
              description="اندازه نوشته‌های کل اپلیکیشن را بزرگ‌تر و خواناتر می‌کند تا چشم کمتر خسته شود"
              checked={state.settings.largeText}
              onChange={() => onUpdateSettings({largeText: !state.settings.largeText})}
            />
            <ToggleRow
              title="پنهان کردن یادداشت‌های خصوصی"
              description="محتوای دفترچه و یادداشت‌های حال را در لیست‌ها می‌پوشاند"
              checked={state.settings.hidePrivateNotes}
              onChange={() => onUpdateSettings({hidePrivateNotes: !state.settings.hidePrivateNotes})}
            />
            <ToggleRow
              title="صدای زنگ ملایم تنفس"
              description="اعلام تغییر مرحله دم و بازدم در تمرین تنفس"
              checked={state.settings.breathChime}
              onChange={() => onUpdateSettings({breathChime: !state.settings.breathChime})}
            />
          </div>

          <div className="lg:col-span-6 space-y-5">
            <div className="sanctuary-surface rounded-3xl p-5 sm:p-6 divide-y divide-[#DFE6E1] dark:divide-[#23332F]">
              <h2 className="text-base font-bold pb-3">مدیریت ماژول‌ها و بخش‌های فعال</h2>
              {moduleList.map((m) => (
                <ToggleRow
                  key={m.key}
                  title={m.title}
                  description={m.desc}
                  checked={state.settings.modules[m.key]}
                  onChange={() => onToggleModule(m.key)}
                />
              ))}
            </div>

            {/* 4-digit local PIN app lock */}
            <div className="sanctuary-surface rounded-3xl p-5 sm:p-6 space-y-3">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-[#14534A] dark:text-[#75C2B2]" />
                <h2 className="text-base font-bold">قفل ۴ رقمی برنامه (بدون شماره‌تلفن)</h2>
              </div>
              <p className="text-xs text-[#6E7D79] leading-relaxed">
                یک رمز ۴ رقمی فقط روی همین گوشی تنظیم کن تا کسی نتواند یادداشت‌ها و حال‌وهوایت را ببیند.
              </p>
              <div className="flex flex-wrap gap-2">
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={pinDraft}
                  onChange={(e) => setPinDraft(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="رمز ۴ رقمی جدید"
                  className="flex-1 min-w-[140px] min-h-[42px] rounded-xl border border-[#DFE6E1] dark:border-[#23332F] bg-[#F4F6F4] dark:bg-[#0C1311] px-3 text-sm tabular-nums text-center tracking-[0.4em]"
                />
                <button
                  type="button"
                  disabled={pinDraft.length !== 4}
                  onClick={() => {
                    onUpdateSettings({appLockPin: pinDraft});
                    setPinDraft('');
                    showToast('قفل ۴ رقمی فعال شد.');
                  }}
                  className="min-h-[42px] px-4 rounded-xl bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1311] text-xs font-bold cursor-pointer disabled:opacity-45"
                >
                  {state.settings.appLockPin.length === 4 ? 'تغییر رمز' : 'فعال کردن قفل'}
                </button>
              </div>
              {state.settings.appLockPin.length === 4 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={onLockNow}
                    className="min-h-[40px] px-4 rounded-xl bg-[#E3F4F0] dark:bg-[#19302B] text-[#0F6B5C] dark:text-[#75C2B2] text-xs font-bold cursor-pointer"
                  >
                    قفل کردن همین الان
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateSettings({appLockPin: ''});
                      showToast('قفل برنامه برداشته شد.');
                    }}
                    className="min-h-[40px] px-4 rounded-xl bg-[#F6E8E5] dark:bg-[#311F1C] text-[#9E473C] dark:text-[#E1988E] text-xs font-semibold cursor-pointer"
                  >
                    حذف قفل
                  </button>
                </div>
              )}
            </div>

            {/* Offline Install Card */}
            <div className="sanctuary-surface rounded-3xl p-5 sm:p-6 space-y-3">
              <h2 className="text-base font-bold">نصب روی گوشی و حالت بدون اینترنت</h2>
              <p className="text-xs text-[#6E7D79] leading-relaxed">
                تمرین‌های تنفس، صداهای طبیعت، دفترچه روزانه، صندوقچه نگرانی و باغچه آرامش بدون اینترنت هم کار می‌کنند.
              </p>
              <PWAInstallButton />
            </div>
          </div>
        </div>
      )}

      {subTab === 'content' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          {/* Family members management */}
          <div className="sanctuary-surface rounded-3xl p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-bold">اعضای حلقه خانواده</h2>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={newFamName}
                onChange={(e) => setNewFamName(e.target.value)}
                placeholder="نام (مثلاً: سارا)"
                className="flex-1 min-h-[42px] rounded-xl border border-[#DFE6E1] dark:border-[#23332F] bg-[#F4F6F4] dark:bg-[#0C1311] px-3 text-sm"
              />
              <input
                type="text"
                value={newFamRole}
                onChange={(e) => setNewFamRole(e.target.value)}
                placeholder="نسبت (مثلاً: خواهر)"
                className="flex-1 min-h-[42px] rounded-xl border border-[#DFE6E1] dark:border-[#23332F] bg-[#F4F6F4] dark:bg-[#0C1311] px-3 text-sm"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newFamName.trim()) return;
                  onAddFamilyMember(newFamName.trim(), newFamRole.trim() || 'عضو خانواده');
                  setNewFamName('');
                  setNewFamRole('');
                }}
                className="min-h-[42px] px-4 rounded-xl bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1311] cursor-pointer"
              >
                <Plus className="h-4 w-4 mx-auto" />
              </button>
            </div>
            <div className="space-y-2">
              {state.familyMembers.map((mem) => (
                <div
                  key={mem.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-[#F4F6F4] dark:bg-[#1B2925]"
                >
                  <p className="text-sm font-medium">
                    {mem.name} · <span className="text-xs text-[#6E7D79]">{mem.role}</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => onDeleteFamilyMember(mem.id)}
                    aria-label="حذف عضو"
                    className="p-1.5 text-[#9E473C] cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Custom cards, affirmations & bookings summary */}
          <div className="space-y-5">
            <div className="sanctuary-surface rounded-3xl p-5 space-y-3">
              <h2 className="text-base font-bold">
                کارت‌های مقابله شخصی ({toPersianDigits(state.customCopingCards.length)})
              </h2>
              {state.customCopingCards.length === 0 ? (
                <p className="text-xs text-[#6E7D79]">از بخش «آرامش ← روش‌های آرام شدن» کارت بسازید.</p>
              ) : (
                state.customCopingCards.map((c) => (
                  <div key={c.id} className="flex items-center justify-between p-3 rounded-xl bg-[#F4F6F4] dark:bg-[#1B2925] text-xs">
                    <span className="font-semibold">{c.title}</span>
                    <button
                      type="button"
                      onClick={() => onDeleteCopingCard(c.id)}
                      className="text-[#9E473C] cursor-pointer p-1"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="sanctuary-surface rounded-3xl p-5 space-y-3">
              <h2 className="text-base font-bold">
                جملات مثبت شخصی ({toPersianDigits(state.customAffirmations.length)})
              </h2>
              {state.customAffirmations.length === 0 ? (
                <p className="text-xs text-[#6E7D79]">از بخش «الهام ← جملات و نکات» جمله اضافه کنید.</p>
              ) : (
                state.customAffirmations.map((a) => (
                  <div key={a.id} className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#F4F6F4] dark:bg-[#1B2925] text-xs">
                    <span>{a.text}</span>
                    <button
                      type="button"
                      onClick={() => onDeleteCustomAffirmation(a.id)}
                      className="text-[#9E473C] cursor-pointer p-1 shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>

            {state.bookings.length > 0 && (
              <div className="sanctuary-surface rounded-3xl p-5 space-y-3">
                <h2 className="text-base font-bold">رزروهای مشاوره</h2>
                {state.bookings.map((b) => (
                  <div key={b.id} className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#F4F6F4] dark:bg-[#1B2925] text-xs">
                    <div>
                      <p className="font-bold">{b.psychologistName}</p>
                      <p className="text-[#6E7D79]">{b.slot} · {b.status}</p>
                    </div>
                    {b.status !== 'لغو شده' && (
                      <button
                        type="button"
                        onClick={() => onCancelBooking(b.id)}
                        className="text-[#9E473C] cursor-pointer"
                      >
                        لغو
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === 'ai' && (
        <div className="grid grid-cols-1 gap-5 items-start max-w-2xl">
          {/* Server-side AI Endpoint Configuration Status (no API key UI in browser) */}
          <div className="sanctuary-surface rounded-3xl p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#E8F1FA] dark:bg-[#1A2838] text-[#2E5C8A] dark:text-[#82B4E5]">
                <Cpu className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-base font-bold">پیکربندی هوش مصنوعی (سمت سرور)</h2>
                <p className="text-xs text-[#6E7D79]">
                  {aiHealth.loaded
                    ? aiHealth.aiConfigured
                      ? 'اتصال سرور فعال است'
                      : 'کلید روی سرور تنظیم نشده است'
                    : 'در حال بررسی وضعیت...'}
                </p>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="p-3 rounded-xl bg-[#F4F6F4] dark:bg-[#1B2925] flex items-center justify-between gap-2">
                <span className="text-[#52605C] dark:text-[#9EB0AA]">مدل فعال سرور:</span>
                <strong className="font-mono text-[#17211F] dark:text-[#EEF2F0]">{aiHealth.model}</strong>
              </div>
              <div className="p-3 rounded-xl bg-[#F4F6F4] dark:bg-[#1B2925] flex items-center justify-between gap-2">
                <span className="text-[#52605C] dark:text-[#9EB0AA]">آدرس اختصاصی سرور (Base URL):</span>
                <strong className="text-[#0F6B5C] dark:text-[#75C2B2]">
                  {aiHealth.customBaseUrlEnabled ? 'سفارشی (فعال)' : 'پیش‌فرض'}
                </strong>
              </div>
            </div>

            <div className="rounded-2xl bg-[#E3F4F0] dark:bg-[#132924] p-4 space-y-2 text-xs text-[#0F6B5C] dark:text-[#75C2B2] leading-relaxed">
              <p className="font-bold inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                چرا کلید API داخل مرورگر وارد نمی‌شود؟
              </p>
              <p>
                برای حفظ امنیت و جلوگیری از افشای کلید، <strong>API Key</strong>، آدرس اختصاصی سرویس و نام مدل فقط روی سرور تنظیم می‌شوند (در پنل <strong>Secrets</strong> یا فایل <span className="font-mono">.env</span> با متغیرهای <span className="font-mono">GEMINI_API_KEY</span>، <span className="font-mono">AI_BASE_URL</span> و <span className="font-mono">AI_MODEL</span>).
              </p>
            </div>

            <div className="pt-2 border-t border-[#DFE6E1] dark:border-[#23332F] space-y-2">
              <ToggleRow
                title="حالت کاملاً محلی (آفلاین / بدون هوش مصنوعی)"
                description="هیچ پیامی به سرور هوش مصنوعی ارسال نمی‌شود"
                checked={state.settings.localOnlyMode}
                onChange={() => onUpdateSettings({localOnlyMode: !state.settings.localOnlyMode})}
              />
              <ToggleRow
                title="به خاطر سپردن حال‌های قبلی در گفتگو"
                description="همراه با یادآوری چند حال اخیر، پاسخ‌های شخصی‌تر می‌دهد"
                checked={state.settings.shareMoodMemory}
                onChange={() => onUpdateSettings({shareMoodMemory: !state.settings.shareMoodMemory})}
              />
            </div>

            <div className="space-y-2 pt-1">
              <p className="text-xs font-semibold text-[#52605C] dark:text-[#9EB0AA]">
                لحن پیش‌فرض همراه
              </p>
              <div className="grid grid-cols-3 gap-2">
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
                    className={`min-h-[40px] rounded-xl text-xs font-medium cursor-pointer ${
                      state.settings.defaultPersona === p.id
                        ? 'bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1311]'
                        : 'bg-[#EBF0EC] dark:bg-[#1B2925]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DEDICATED REMINDERS TAB (strictly separated from AI settings) */}
      {subTab === 'reminders' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Smart Daily Gratitude Reminder */}
          <div className="lg:col-span-6">
            <GratitudeReminderCard
              settings={state.settings}
              gratitudeEntries={state.gratitude}
              onUpdateSettings={onUpdateSettings}
              onTestInAppBanner={onPreviewGratitudeReminder}
            />
          </div>

          {/* Other Independent Daily Reminders */}
          <div className="lg:col-span-6 sanctuary-surface rounded-3xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#9E6A1C] dark:text-[#E3BE7A]" />
              <h2 className="text-base font-bold">سایر یادآورهای روزانه</h2>
            </div>

            <div className="space-y-2 pb-3 border-b border-[#DFE6E1] dark:border-[#23332F]">
              <ToggleRow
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
                className="min-h-[40px] rounded-xl border border-[#DFE6E1] dark:border-[#23332F] bg-[#F4F6F4] dark:bg-[#0C1311] px-3 text-sm tabular-nums"
              />
            </div>

            <div className="space-y-2 pb-3 border-b border-[#DFE6E1] dark:border-[#23332F]">
              <p className="text-xs font-semibold text-[#52605C]">برچسب و ساعت دارو / عادت روزانه</p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={state.settings.medicationLabel}
                  onChange={(e) => onUpdateSettings({medicationLabel: e.target.value})}
                  className="flex-1 min-h-[42px] rounded-xl border border-[#DFE6E1] dark:border-[#23332F] bg-[#F4F6F4] dark:bg-[#0C1311] px-3 text-sm"
                />
                <input
                  type="time"
                  value={state.settings.medicationTime}
                  onChange={(e) => onUpdateSettings({medicationTime: e.target.value})}
                  className="min-h-[42px] rounded-xl border border-[#DFE6E1] dark:border-[#23332F] bg-[#F4F6F4] dark:bg-[#0C1311] px-3 text-sm tabular-nums"
                />
              </div>
            </div>

            <ToggleRow
              title="یادآور تنفس کوتاه در طول روز"
              description={`هر ${toPersianDigits(state.settings.breathIntervalHours)} ساعت`}
              checked={state.settings.breathReminderEnabled}
              onChange={() =>
                onUpdateSettings({
                  breathReminderEnabled: !state.settings.breathReminderEnabled,
                })
              }
            />
          </div>
        </div>
      )}

      {subTab === 'data' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-6 sanctuary-surface rounded-3xl p-6 space-y-4">
            <h2 className="text-base font-bold">پشتیبان‌گیری و بازیابی</h2>
            <p className="text-xs text-[#6E7D79] leading-relaxed">
              تمام اطلاعات شما محلی روی همین دستگاه ذخیره می‌شود. می‌توانید فایل JSON آن را دانلود کنید و هر زمان خواستید بازیابی نمایید.
            </p>
            <div className="grid grid-cols-2 gap-3 text-xs tabular-nums">
              {[
                {label: 'ثبت حال', val: state.moods.length},
                {label: 'خواب', val: state.sleep.length},
                {label: 'یادداشت آزاد', val: state.diary.length},
                {label: 'قدردانی', val: state.gratitude.length},
                {label: 'فکرسنج (CBT)', val: state.cbt.length},
                {label: 'پیام گفتگو', val: state.chat.length},
                {label: 'سنجش و آزمون', val: state.screenings.length + state.discoveryResults.length},
                {label: 'نگرانی و نامه', val: state.worryItems.length + state.futureLetters.length},
              ].map((stat) => (
                <div key={stat.label} className="p-3 rounded-xl bg-[#F4F6F4] dark:bg-[#1B2925] flex justify-between">
                  <span className="text-[#52605C] dark:text-[#9EB0AA]">{stat.label}</span>
                  <strong>{toPersianDigits(stat.val)}</strong>
                </div>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              <button
                type="button"
                onClick={handleExport}
                className="flex-1 min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1311] text-sm font-semibold cursor-pointer"
              >
                <Download className="h-4 w-4" />
                <span>دانلود فایل پشتیبان</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex-1 min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#DFE6E1] dark:border-[#23332F] text-sm font-semibold cursor-pointer"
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
          </div>

          <div className="lg:col-span-6 sanctuary-surface rounded-3xl p-6 space-y-3">
            <h2 className="text-base font-bold text-[#9E473C] dark:text-[#E1988E]">
              پاک‌سازی انتخابی داده‌ها
            </h2>
            <p className="text-xs text-[#6E7D79]">
              با هر دکمه ابتدا تأیید گرفته می‌شود تا چیزی اشتباهی حذف نشود.
            </p>
            <div className="space-y-2 pt-1">
              {(
                [
                  {id: 'chat', label: 'پاک کردن تاریخچه گفتگو با همراه'},
                  {id: 'moods', label: 'پاک کردن تمام ثبت‌های حال'},
                  {id: 'diary', label: 'پاک کردن دفترچه آزاد'},
                  {id: 'all', label: 'بازنشانی کامل اپلیکیشن به حالت اولیه'},
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setConfirmClear(item.id)}
                  className={`w-full min-h-[44px] px-4 rounded-xl text-right text-xs font-semibold cursor-pointer border transition-colors ${
                    item.id === 'all'
                      ? 'bg-[#F6E8E5] dark:bg-[#311F1C] text-[#9E473C] dark:text-[#E1988E] border-[#9E473C]/30'
                      : 'bg-[#F4F6F4] dark:bg-[#1B2925] text-[#17211F] dark:text-[#EEF2F0] border-transparent hover:border-[#9E473C]/35'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-12 sanctuary-surface rounded-3xl p-5 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="space-y-1.5">
              <h3 className="text-sm font-bold text-[#0F6B5C] dark:text-[#75C2B2]">
                شفافیت داده‌ها و حریم خصوصی
              </h3>
              <p className="text-xs text-[#52605C] dark:text-[#9EB0AA] leading-relaxed">
                بدون نیاز به شماره‌تلفن یا ثبت‌نام. تمام یادداشت‌ها، حال‌وهوا، نامه‌ها و رمز قفل روی مرورگر خودت ذخیره می‌شوند و هر زمان می‌توانی آن‌ها را دانلود یا پاک کنی.
              </p>
            </div>
            <div className="space-y-1.5">
              <h3 className="text-sm font-bold text-[#9E6A1C] dark:text-[#E3BE7A]">
                امکانات همیشه رایگان و آینده برنامه
              </h3>
              <p className="text-xs text-[#52605C] dark:text-[#9EB0AA] leading-relaxed">
                امکانات پایه و همه‌ی بخش‌های ایمنی و بحران همیشه رایگان و بدون تبلیغات می‌مانند. در آینده، پایداری برنامه می‌تواند از طریق دوره‌های تخصصی، رزرو مشاوره آنلاین، اشتراک سازمانی شرکت‌ها/مدارس و همراه هوش مصنوعی پیشرفته تأمین شود.
              </p>
            </div>
            <div className="space-y-1.5">
              <h3 className="text-sm font-bold text-[#B84237] dark:text-[#E7A299]">
                شماره‌های کمک فوری
              </h3>
              <p className="text-xs text-[#52605C] dark:text-[#9EB0AA] leading-relaxed">
                این ابزار جایگزین پزشک یا مشاور نیست. در لحظات سخت یا بحران با <strong>۱۲۳</strong> (اورژانس اجتماعی)، <strong>۱۴۸۰</strong> (صدای مشاور) یا <strong>۱۱۵</strong> تماس بگیر.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* In-app delete confirmation modal (no window.confirm) */}
      {confirmClear && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#141F1C] border border-[#DFE6E1] dark:border-[#23332F] p-6 space-y-4">
            <h3 className="text-base font-bold text-[#17211F] dark:text-[#EEF2F0]">
              تأیید پاک‌سازی
            </h3>
            <p className="text-sm text-[#52605C] dark:text-[#9EB0AA] leading-relaxed">
              {confirmClear === 'all'
                ? 'آیا مطمئن هستید که می‌خواهید تمام اطلاعات و تنظیمات آرامش به حالت اولیه برگردد؟'
                : 'این بخش پاک می‌شود و قابل برگشت نخواهد بود. ادامه می‌دهید؟'}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  onClearSection(confirmClear);
                  setConfirmClear(null);
                  showToast('پاک‌سازی انجام شد.');
                }}
                className="flex-1 min-h-[44px] rounded-xl bg-[#9E473C] text-white text-sm font-semibold cursor-pointer"
              >
                بله، پاک شود
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(null)}
                className="flex-1 min-h-[44px] rounded-xl bg-[#EBF0EC] dark:bg-[#1B2925] text-sm font-semibold cursor-pointer"
              >
                انصراف
              </button>
            </div>
          </div>
        </div>
      )}
      <RelatedSectionsBar
        sectionKey={
          subTab === 'profile'
            ? 'manage:modules'
            : subTab === 'admin'
              ? 'manage:admin'
              : subTab === 'reminders'
                ? 'manage:reminders'
                : subTab === 'modules'
                  ? 'manage:modules'
                  : subTab === 'ai'
                    ? 'manage:ai'
                    : subTab === 'eitaa'
                      ? 'manage:eitaa'
                      : subTab === 'content'
                        ? 'manage:content'
                        : 'manage:data'
        }
        onJump={onJump}
        showCulture={state.settings.modules.culture}
        showExperts={state.settings.modules.experts}
        showStories={state.settings.modules.stories}
      />
    </div>
  );
}
