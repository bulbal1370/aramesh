import {useMemo, useState} from 'react';
import {
  Bell,
  CalendarDays,
  Check,
  Clock,
  Droplets,
  Edit3,
  Eye,
  Moon,
  Plus,
  Sun,
  Trash2,
  Volume2,
  VolumeX,
  Wind,
  X,
} from 'lucide-react';
import {
  CHIME_OPTIONS,
  PERSIAN_WEEKDAYS_FULL,
  PERSIAN_WEEKDAYS_SHORT,
  TONE_OPTIONS,
  canUseBrowserAlerts,
  getBrowserAlertPermission,
  getGentleNotificationCopy,
  isWithinQuietHours,
  playGentleChime,
  type CalmingNotificationKind,
} from '../lib/calmChime';
import {requestBrowserNotificationPermission} from '../lib/gratitudeReminder';
import {DEFAULT_REMINDER_PREFS, createId, toPersianDigits} from '../lib/storage';
import {GratitudeReminderCard} from './GratitudeReminderCard';
import type {
  AppSettings,
  CustomReminder,
  GoodThingEntry,
  ReminderChannel,
  ReminderPreferences,
} from '../types';

interface AdvancedRemindersPanelProps {
  settings: AppSettings;
  gratitudeEntries: GoodThingEntry[];
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onPreviewGratitudeReminder: () => void;
  onPreviewCalmNotification: (kind: CalmingNotificationKind, customLabel?: string) => void;
  onShowToast: (msg: string) => void;
}

function MiniSwitch({
  label,
  description,
  checked,
  onChange,
  accentClass = 'bg-[#14635C] dark:bg-[#78C6B7]',
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: () => void;
  accentClass?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onChange}
      className="w-full flex items-center justify-between gap-3 text-right cursor-pointer"
    >
      <div className="min-w-0">
        <p className="text-sm font-semibold text-[#221F1A] dark:text-[#F4EFE6]">{label}</p>
        {description && (
          <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA] mt-0.5 leading-relaxed">
            {description}
          </p>
        )}
      </div>
      <span
        className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
          checked ? accentClass : 'bg-[#D6CFC2] dark:bg-[#2B3D38]'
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

export function AdvancedRemindersPanel({
  settings,
  gratitudeEntries,
  onUpdateSettings,
  onPreviewGratitudeReminder,
  onPreviewCalmNotification,
  onShowToast,
}: AdvancedRemindersPanelProps) {
  const prefs: ReminderPreferences = {
    ...DEFAULT_REMINDER_PREFS,
    ...(settings.reminderPrefs || {}),
    activeDays: Array.isArray(settings.reminderPrefs?.activeDays)
      ? settings.reminderPrefs!.activeDays
      : DEFAULT_REMINDER_PREFS.activeDays,
    customReminders: Array.isArray(settings.reminderPrefs?.customReminders)
      ? settings.reminderPrefs!.customReminders
      : [],
  };

  const [browserPerm, setBrowserPerm] = useState<NotificationPermission | 'unsupported'>(() =>
    getBrowserAlertPermission(),
  );
  const [newTitle, setNewTitle] = useState('');
  const [newTime, setNewTime] = useState('16:00');
  const [newNote, setNewNote] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{label: string; time: string; note: string}>({
    label: '',
    time: '16:00',
    note: '',
  });
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const patchPrefs = (patch: Partial<ReminderPreferences>) => {
    onUpdateSettings({
      reminderPrefs: {
        ...prefs,
        ...patch,
      },
    });
  };

  const quietNow = isWithinQuietHours(
    new Date(),
    prefs.quietHoursEnabled,
    prefs.quietHoursStart,
    prefs.quietHoursEnd,
  );

  const sampleCopy = useMemo(
    () => getGentleNotificationCopy('breath', prefs.gentleTone),
    [prefs.gentleTone],
  );

  // Build sorted timeline summary of all active timed reminders
  const scheduleSummary = useMemo(() => {
    const items: Array<{id: string; time: string; label: string; kind: CalmingNotificationKind}> = [];
    if (settings.morningReminderEnabled) {
      items.push({
        id: 'morning',
        time: settings.morningReminderTime || '08:30',
        label: 'ثبت حال صبحگاهی',
        kind: 'morning',
      });
    }
    if (settings.medicationLabel && settings.medicationTime && settings.modules.medicationReminder) {
      items.push({
        id: 'med',
        time: settings.medicationTime,
        label: settings.medicationLabel,
        kind: 'medication',
      });
    }
    if (settings.gratitudeReminderEnabled) {
      items.push({
        id: 'grat',
        time: settings.gratitudeReminderTime || '21:00',
        label: 'یادآور هوشمند شکرگزاری',
        kind: 'gratitude',
      });
    }
    if (prefs.sleepPrepEnabled) {
      items.push({
        id: 'sleep',
        time: prefs.sleepPrepTime || '22:00',
        label: 'آماده‌سازی خواب و داستان شب',
        kind: 'sleep',
      });
    }
    for (const c of prefs.customReminders) {
      if (c.enabled) {
        items.push({id: c.id, time: c.time, label: c.label, kind: 'custom'});
      }
    }
    return items.sort((a, b) => a.time.localeCompare(b.time));
  }, [settings, prefs]);

  const activeTotalCount =
    scheduleSummary.length +
    (settings.breathReminderEnabled ? 1 : 0) +
    (prefs.waterPauseEnabled ? 1 : 0);

  const handleToggleDay = (dayIdx: number) => {
    const exists = prefs.activeDays.includes(dayIdx);
    const next = exists
      ? prefs.activeDays.filter((d) => d !== dayIdx)
      : [...prefs.activeDays, dayIdx].sort((a, b) => a - b);
    if (next.length === 0) {
      onShowToast('حداقل یک روز هفته باید فعال بماند.');
      return;
    }
    patchPrefs({activeDays: next});
  };

  const handleSelectChannel = async (channel: ReminderChannel) => {
    patchPrefs({deliveryChannel: channel});
    if ((channel === 'browser' || channel === 'both') && canUseBrowserAlerts()) {
      const perm = await requestBrowserNotificationPermission();
      setBrowserPerm(perm);
      if (perm === 'granted') {
        onShowToast('اعلان مرورگر فعال شد.');
      } else if (perm === 'denied') {
        onShowToast('اجازه اعلان مرورگر داده نشد؛ اعلان درون‌برنامه‌ای همچنان کار می‌کند.');
      }
    }
  };

  const handleAddCustomReminder = () => {
    const clean = newTitle.trim();
    if (!clean) {
      onShowToast('لطفاً عنوان یادآور شخصی را وارد کنید.');
      return;
    }
    const item: CustomReminder = {
      id: createId('rem'),
      label: clean.slice(0, 60),
      time: newTime || '16:00',
      note: newNote.trim().slice(0, 120) || undefined,
      enabled: true,
    };
    patchPrefs({customReminders: [...prefs.customReminders, item]});
    setNewTitle('');
    setNewNote('');
    onShowToast('یادآور شخصی اضافه شد.');
  };

  const handleSaveCustomEdit = (id: string) => {
    const clean = editDraft.label.trim();
    if (!clean) {
      setEditingId(null);
      return;
    }
    patchPrefs({
      customReminders: prefs.customReminders.map((r) =>
        r.id === id
          ? {
              ...r,
              label: clean.slice(0, 60),
              time: editDraft.time || r.time,
              note: editDraft.note.trim().slice(0, 120) || undefined,
            }
          : r,
      ),
    });
    setEditingId(null);
    onShowToast('یادآور ویرایش شد.');
  };

  const handleDeleteCustom = (id: string) => {
    patchPrefs({customReminders: prefs.customReminders.filter((r) => r.id !== id)});
    setConfirmDeleteId(null);
    onShowToast('یادآور شخصی حذف شد.');
  };

  const handleToggleCustom = (id: string) => {
    patchPrefs({
      customReminders: prefs.customReminders.map((r) =>
        r.id === id ? {...r, enabled: !r.enabled} : r,
      ),
    });
  };

  const handleTestNotification = (kind: CalmingNotificationKind = 'breath', label?: string) => {
    playGentleChime(prefs.chimeSound);
    onPreviewCalmNotification(kind, label);
  };

  return (
    <div className="space-y-5">
      {/* Calm Overview & Daily Timeline */}
      <section className="sanctuary-surface rounded-3xl p-4 sm:p-6 border border-[#E4DACA] dark:border-[#2A3B37] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#E8F3F0] dark:bg-[#162925] text-[#14635C] dark:text-[#78C6B7]">
              <Bell className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                یادآورهای روزانه و اعلان‌های آرامش‌بخش
              </h2>
              <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA] mt-0.5 tabular-nums leading-relaxed">
                {toPersianDigits(activeTotalCount)} یادآور فعال ·{' '}
                {quietNow
                  ? `هم‌اکنون در ساعات سکوت (${toPersianDigits(prefs.quietHoursStart)} تا ${toPersianDigits(prefs.quietHoursEnd)})`
                  : prefs.quietHoursEnabled
                    ? `ساعات سکوت: ${toPersianDigits(prefs.quietHoursStart)} تا ${toPersianDigits(prefs.quietHoursEnd)}`
                    : 'ساعات سکوت خاموش است'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleTestNotification('breath')}
            className="min-h-[42px] px-4 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          >
            <Eye className="h-4 w-4" />
            <span>پیش‌نمایش اعلان زنده</span>
          </button>
        </div>

        {/* Visual compact schedule */}
        {(scheduleSummary.length > 0 || settings.breathReminderEnabled || prefs.waterPauseEnabled) && (
          <div className="rounded-2xl bg-[#FAF6F0] dark:bg-[#141E1C] border border-[#EFE8DC] dark:border-[#23322E] p-3.5 space-y-2">
            <p className="text-[11px] font-bold text-[#6E675C] dark:text-[#9EB0AA] flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              <span>برنامه آرام روزانه شما</span>
            </p>
            <div className="flex flex-wrap gap-2">
              {scheduleSummary.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleTestNotification(item.kind, item.label)}
                  className="inline-flex items-center gap-2 rounded-xl bg-white dark:bg-[#1B2825] border border-[#E4DACA] dark:border-[#2A3B37] px-3 py-1.5 text-xs cursor-pointer"
                >
                  <span className="font-bold text-[#14635C] dark:text-[#78C6B7] tabular-nums">
                    {toPersianDigits(item.time)}
                  </span>
                  <span className="text-[#221F1A] dark:text-[#F4EFE6]">{item.label}</span>
                </button>
              ))}
              {settings.breathReminderEnabled && (
                <button
                  type="button"
                  onClick={() => handleTestNotification('breath')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#E8F3F0] dark:bg-[#162925] px-3 py-1.5 text-xs text-[#14635C] dark:text-[#78C6B7] font-semibold cursor-pointer tabular-nums"
                >
                  <Wind className="h-3.5 w-3.5" />
                  <span>تنفس هر {toPersianDigits(settings.breathIntervalHours)} ساعت</span>
                </button>
              )}
              {prefs.waterPauseEnabled && (
                <button
                  type="button"
                  onClick={() => handleTestNotification('water')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#E8F1FA] dark:bg-[#1A2838] px-3 py-1.5 text-xs text-[#2E5C8A] dark:text-[#82B4E5] font-semibold cursor-pointer tabular-nums"
                >
                  <Droplets className="h-3.5 w-3.5" />
                  <span>آب هر {toPersianDigits(prefs.waterPauseIntervalHours)} ساعت</span>
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Main 2-column grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        {/* Column 1: Core Daily Routines + Smart Gratitude */}
        <div className="space-y-5">
          <GratitudeReminderCard
            settings={settings}
            gratitudeEntries={gratitudeEntries}
            onUpdateSettings={onUpdateSettings}
            onTestInAppBanner={() => {
              playGentleChime(prefs.chimeSound);
              onPreviewGratitudeReminder();
            }}
          />

          <section className="sanctuary-surface rounded-3xl p-4 sm:p-6 border border-[#E4DACA] dark:border-[#2A3B37] space-y-4">
            <h3 className="text-base font-bold text-[#221F1A] dark:text-[#F4EFE6]">
              روتین‌های آرام روزانه
            </h3>

            {/* Morning Mood Check-in */}
            <div className="space-y-2.5 pb-4 border-b border-[#EFE8DC] dark:border-[#23322E]">
              <MiniSwitch
                label="ثبت حال صبحگاهی"
                description="شروع روز با یک مکث کوتاه در بخش حالِ من"
                checked={settings.morningReminderEnabled}
                onChange={() =>
                  onUpdateSettings({morningReminderEnabled: !settings.morningReminderEnabled})
                }
              />
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 text-xs text-[#6E675C] dark:text-[#9EB0AA]">
                  <Sun className="h-3.5 w-3.5 text-[#9A6B26] dark:text-[#DDB976]" />
                  <span>ساعت:</span>
                </span>
                <input
                  type="time"
                  value={settings.morningReminderTime}
                  onChange={(e) => onUpdateSettings({morningReminderTime: e.target.value})}
                  className="min-h-[40px] rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#101716] px-3 text-sm tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => handleTestNotification('morning')}
                  className="min-h-[40px] px-3 rounded-xl bg-[#F2EBE0] dark:bg-[#1C2825] text-xs font-semibold text-[#5C5347] dark:text-[#C5CFCB] cursor-pointer"
                >
                  نمونه
                </button>
              </div>
            </div>

            {/* Breathing Pause Interval */}
            <div className="space-y-2.5 pb-4 border-b border-[#EFE8DC] dark:border-[#23322E]">
              <MiniSwitch
                label="تنفس کوتاه در طول روز"
                description={`هر ${toPersianDigits(settings.breathIntervalHours)} ساعت یک مکث آرام`}
                checked={settings.breathReminderEnabled}
                onChange={() =>
                  onUpdateSettings({breathReminderEnabled: !settings.breathReminderEnabled})
                }
              />
              <div className="flex flex-wrap items-center gap-1.5">
                {[1, 2, 3, 4, 6].map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => onUpdateSettings({breathIntervalHours: h})}
                    className={`min-h-[36px] px-3 rounded-xl text-xs font-bold tabular-nums cursor-pointer ${
                      settings.breathIntervalHours === h
                        ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                        : 'bg-[#F2EBE0] dark:bg-[#1C2825] text-[#5C5347] dark:text-[#A4B3AE]'
                    }`}
                  >
                    هر {toPersianDigits(h)} س
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => handleTestNotification('breath')}
                  className="min-h-[36px] px-3 rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] text-xs font-semibold cursor-pointer mr-auto"
                >
                  نمونه
                </button>
              </div>
            </div>

            {/* Water & Eye Rest */}
            <div className="space-y-2.5 pb-4 border-b border-[#EFE8DC] dark:border-[#23322E]">
              <MiniSwitch
                label="نوشیدن آب و استراحت چشم"
                description={`هر ${toPersianDigits(prefs.waterPauseIntervalHours)} ساعت یادآوری لطیف`}
                checked={prefs.waterPauseEnabled}
                onChange={() => patchPrefs({waterPauseEnabled: !prefs.waterPauseEnabled})}
                accentClass="bg-[#2E5C8A] dark:bg-[#82B4E5]"
              />
              <div className="flex flex-wrap items-center gap-1.5">
                {([1, 2, 3, 4] as const).map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => patchPrefs({waterPauseIntervalHours: h})}
                    className={`min-h-[36px] px-3 rounded-xl text-xs font-bold tabular-nums cursor-pointer ${
                      prefs.waterPauseIntervalHours === h
                        ? 'bg-[#2E5C8A] dark:bg-[#82B4E5] text-white dark:text-[#101716]'
                        : 'bg-[#F2EBE0] dark:bg-[#1C2825] text-[#5C5347] dark:text-[#A4B3AE]'
                    }`}
                  >
                    هر {toPersianDigits(h)} س
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => handleTestNotification('water')}
                  className="min-h-[36px] px-3 rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] text-xs font-semibold cursor-pointer mr-auto"
                >
                  نمونه
                </button>
              </div>
            </div>

            {/* Medication / Habit */}
            <div className="space-y-2 pb-4 border-b border-[#EFE8DC] dark:border-[#23322E]">
              <p className="text-sm font-semibold text-[#221F1A] dark:text-[#F4EFE6]">
                دارو یا عادت روزانه
              </p>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={settings.medicationLabel}
                  onChange={(e) => onUpdateSettings({medicationLabel: e.target.value})}
                  placeholder="مثلاً: ویتامین D یا پیاده‌روی"
                  className="flex-1 min-h-[42px] rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#101716] px-3 text-sm"
                />
                <div className="flex items-center gap-2">
                  <input
                    type="time"
                    value={settings.medicationTime}
                    onChange={(e) => onUpdateSettings({medicationTime: e.target.value})}
                    className="min-h-[42px] rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#101716] px-3 text-sm tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => handleTestNotification('medication', settings.medicationLabel)}
                    className="min-h-[42px] px-3 rounded-xl bg-[#F2EBE0] dark:bg-[#1C2825] text-xs font-semibold cursor-pointer"
                  >
                    نمونه
                  </button>
                </div>
              </div>
            </div>

            {/* Sleep Prep & Night Story */}
            <div className="space-y-2.5">
              <MiniSwitch
                label="آماده‌سازی خواب و داستان شب"
                description="یادآوری آرام برای کاهش نور صفحه و استراحت شبانه"
                checked={prefs.sleepPrepEnabled}
                onChange={() => patchPrefs({sleepPrepEnabled: !prefs.sleepPrepEnabled})}
                accentClass="bg-[#6B5B95] dark:bg-[#B8A7DC]"
              />
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 text-xs text-[#6E675C] dark:text-[#9EB0AA]">
                  <Moon className="h-3.5 w-3.5 text-[#6B5B95] dark:text-[#B8A7DC]" />
                  <span>ساعت:</span>
                </span>
                <input
                  type="time"
                  value={prefs.sleepPrepTime}
                  onChange={(e) => patchPrefs({sleepPrepTime: e.target.value})}
                  className="min-h-[40px] rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#101716] px-3 text-sm tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => handleTestNotification('sleep')}
                  className="min-h-[40px] px-3 rounded-xl bg-[#F2EBE0] dark:bg-[#1C2825] text-xs font-semibold cursor-pointer"
                >
                  نمونه
                </button>
              </div>
            </div>
          </section>
        </div>

        {/* Column 2: Quiet Hours, Active Days, Calming Tone, Chime, Snooze & Delivery */}
        <div className="space-y-5">
          {/* Quiet Hours & Active Days */}
          <section className="sanctuary-surface rounded-3xl p-4 sm:p-6 border border-[#E4DACA] dark:border-[#2A3B37] space-y-5">
            <div className="space-y-3 pb-4 border-b border-[#EFE8DC] dark:border-[#23322E]">
              <MiniSwitch
                label="ساعات سکوت شبانه"
                description="در این بازه هیچ اعلان یا صدایی پخش نمی‌شود تا خوابت به هم نخورد."
                checked={prefs.quietHoursEnabled}
                onChange={() => patchPrefs({quietHoursEnabled: !prefs.quietHoursEnabled})}
              />
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-[#6E675C] dark:text-[#9EB0AA]">
                    شروع سکوت
                  </label>
                  <input
                    type="time"
                    value={prefs.quietHoursStart}
                    onChange={(e) => patchPrefs({quietHoursStart: e.target.value})}
                    className="w-full min-h-[42px] rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#101716] px-3 text-sm tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-[#6E675C] dark:text-[#9EB0AA]">
                    پایان سکوت
                  </label>
                  <input
                    type="time"
                    value={prefs.quietHoursEnd}
                    onChange={(e) => patchPrefs({quietHoursEnd: e.target.value})}
                    className="w-full min-h-[42px] rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#101716] px-3 text-sm tabular-nums"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-[#221F1A] dark:text-[#F4EFE6] flex items-center gap-1.5">
                  <CalendarDays className="h-4 w-4 text-[#14635C] dark:text-[#78C6B7]" />
                  <span>روزهای فعال هفته</span>
                </p>
                <div className="flex items-center gap-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => patchPrefs({activeDays: [0, 1, 2, 3, 4, 5, 6]})}
                    className="px-2 py-1 rounded-lg bg-[#F2EBE0] dark:bg-[#1C2825] font-semibold cursor-pointer"
                  >
                    همه
                  </button>
                  <button
                    type="button"
                    onClick={() => patchPrefs({activeDays: [0, 1, 2, 3, 4]})}
                    className="px-2 py-1 rounded-lg bg-[#F2EBE0] dark:bg-[#1C2825] font-semibold cursor-pointer"
                  >
                    کاری
                  </button>
                  <button
                    type="button"
                    onClick={() => patchPrefs({activeDays: [5, 6]})}
                    className="px-2 py-1 rounded-lg bg-[#F2EBE0] dark:bg-[#1C2825] font-semibold cursor-pointer"
                  >
                    آخر هفته
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-1.5">
                {PERSIAN_WEEKDAYS_SHORT.map((letter, idx) => {
                  const active = prefs.activeDays.includes(idx);
                  return (
                    <button
                      key={PERSIAN_WEEKDAYS_FULL[idx]}
                      type="button"
                      aria-label={PERSIAN_WEEKDAYS_FULL[idx]}
                      aria-pressed={active}
                      onClick={() => handleToggleDay(idx)}
                      className={`min-h-[44px] rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                          : 'bg-[#F2EBE0] dark:bg-[#1C2825] text-[#6E675C] dark:text-[#8B9992]'
                      }`}
                    >
                      {letter}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Calming Tone, Chime Sound, Delivery Channel & Snooze */}
          <section className="sanctuary-surface rounded-3xl p-4 sm:p-6 border border-[#E4DACA] dark:border-[#2A3B37] space-y-5">
            {/* Tone */}
            <div className="space-y-2.5">
              <p className="text-sm font-semibold text-[#221F1A] dark:text-[#F4EFE6]">
                لحن پیام‌های یادآور
              </p>
              <div className="grid grid-cols-3 gap-2">
                {TONE_OPTIONS.map((t) => {
                  const active = prefs.gentleTone === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => patchPrefs({gentleTone: t.id})}
                      className={`min-h-[44px] px-2 py-2 rounded-xl text-center cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                          : 'bg-[#F2EBE0] dark:bg-[#1C2825] text-[#5C5347] dark:text-[#A4B3AE]'
                      }`}
                    >
                      <span className="block text-xs font-bold">{t.label}</span>
                    </button>
                  );
                })}
              </div>
              {/* Live preview copy */}
              <div className="rounded-2xl bg-[#FAF6F0] dark:bg-[#141E1C] border border-[#EFE8DC] dark:border-[#23322E] px-3.5 py-2.5 space-y-0.5">
                <p className="text-xs font-bold text-[#14635C] dark:text-[#78C6B7]">
                  {sampleCopy.title}
                </p>
                <p className="text-xs text-[#5C5347] dark:text-[#C5CFCB] leading-relaxed">
                  {sampleCopy.body}
                </p>
              </div>
            </div>

            {/* Soothing Chime Sound */}
            <div className="space-y-2.5 pt-3 border-t border-[#EFE8DC] dark:border-[#23322E]">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-[#221F1A] dark:text-[#F4EFE6] flex items-center gap-1.5">
                  {prefs.chimeSound === 'none' ? (
                    <VolumeX className="h-4 w-4 text-[#7A6F61]" />
                  ) : (
                    <Volume2 className="h-4 w-4 text-[#14635C] dark:text-[#78C6B7]" />
                  )}
                  <span>صدای آرامش‌بخش اعلان</span>
                </p>
                {prefs.chimeSound !== 'none' && (
                  <button
                    type="button"
                    onClick={() => playGentleChime(prefs.chimeSound)}
                    className="min-h-[34px] px-3 rounded-lg bg-[#E8F3F0] dark:bg-[#162925] text-[#14635C] dark:text-[#78C6B7] text-[11px] font-bold cursor-pointer"
                  >
                    شنیدن نمونه
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {CHIME_OPTIONS.map((ch) => {
                  const active = prefs.chimeSound === ch.id;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => {
                        patchPrefs({chimeSound: ch.id});
                        if (ch.id !== 'none') playGentleChime(ch.id);
                      }}
                      className={`min-h-[48px] px-3 py-2 rounded-xl text-right cursor-pointer border transition-colors ${
                        active
                          ? 'bg-[#E8F3F0] dark:bg-[#162925] border-[#14635C] dark:border-[#78C6B7] text-[#14635C] dark:text-[#78C6B7]'
                          : 'bg-[#FAF6F0] dark:bg-[#141E1C] border-transparent text-[#221F1A] dark:text-[#F4EFE6]'
                      }`}
                    >
                      <span className="block text-xs font-bold">{ch.label}</span>
                      <span className="block text-[10.5px] opacity-75">{ch.desc}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Delivery Channel + Snooze */}
            <div className="space-y-3 pt-3 border-t border-[#EFE8DC] dark:border-[#23322E]">
              <div className="space-y-2">
                <p className="text-sm font-semibold text-[#221F1A] dark:text-[#F4EFE6]">
                  روش نمایش اعلان
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      {id: 'in-app', label: 'درون‌برنامه‌ای'},
                      {id: 'browser', label: 'مرورگر'},
                      {id: 'both', label: 'هر دو'},
                    ] as Array<{id: ReminderChannel; label: string}>
                  ).map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => void handleSelectChannel(ch.id)}
                      className={`min-h-[40px] rounded-xl text-xs font-bold cursor-pointer ${
                        prefs.deliveryChannel === ch.id
                          ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                          : 'bg-[#F2EBE0] dark:bg-[#1C2825] text-[#5C5347] dark:text-[#A4B3AE]'
                      }`}
                    >
                      {ch.label}
                    </button>
                  ))}
                </div>
                {canUseBrowserAlerts() && prefs.deliveryChannel !== 'in-app' && (
                  <p className="text-[11px] text-[#6E675C] dark:text-[#9EB0AA]">
                    وضعیت اجازه مرورگر:{' '}
                    {browserPerm === 'granted'
                      ? 'مجاز است'
                      : browserPerm === 'denied'
                        ? 'رد شده (اعلان درون‌برنامه‌ای فعال است)'
                        : 'هنوز درخواست نشده'}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <p className="text-sm font-semibold text-[#221F1A] dark:text-[#F4EFE6]">
                  مدت تعویق (یادآوری مجدد)
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {([10, 15, 30, 60] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => patchPrefs({snoozeMinutes: m})}
                      className={`min-h-[40px] rounded-xl text-xs font-bold tabular-nums cursor-pointer ${
                        prefs.snoozeMinutes === m
                          ? 'bg-[#9A6B26] dark:bg-[#E3BE7A] text-white dark:text-[#101716]'
                          : 'bg-[#F2EBE0] dark:bg-[#1C2825] text-[#5C5347] dark:text-[#A4B3AE]'
                      }`}
                    >
                      {toPersianDigits(m)} دقیقه
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Custom Personal Reminders (Full CRUD) */}
      <section className="sanctuary-surface rounded-3xl p-4 sm:p-6 border border-[#E4DACA] dark:border-[#2A3B37] space-y-4">
        <div className="space-y-1">
          <h3 className="text-base font-bold text-[#221F1A] dark:text-[#F4EFE6]">
            یادآورهای شخصی من ({toPersianDigits(prefs.customReminders.length)})
          </h3>
          <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA]">
            هر یادآور دلخواه مثل «تماس با مادر»، «پیاده‌روی عصر» یا «نرمش گردن» را با ساعت اختصاصی اضافه و مدیریت کن.
          </p>
        </div>

        {/* Add form */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            maxLength={60}
            placeholder="عنوان یادآور (مثلاً: پیاده‌روی عصر)"
            className="sm:col-span-5 min-h-[44px] rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#101716] px-3 text-sm"
          />
          <input
            type="text"
            value={newNote}
            onChange={(e) => setNewNote(e.target.value)}
            maxLength={120}
            placeholder="توضیح کوتاه (اختیاری)"
            className="sm:col-span-3 min-h-[44px] rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#101716] px-3 text-sm"
          />
          <input
            type="time"
            value={newTime}
            onChange={(e) => setNewTime(e.target.value)}
            className="sm:col-span-2 min-h-[44px] rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#101716] px-2.5 text-sm tabular-nums"
          />
          <button
            type="button"
            onClick={handleAddCustomReminder}
            className="sm:col-span-2 min-h-[44px] rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>افزودن</span>
          </button>
        </div>

        {/* List */}
        {prefs.customReminders.length > 0 && (
          <div className="space-y-2 pt-1">
            {prefs.customReminders.map((rem) => {
              const isEditing = editingId === rem.id;
              return (
                <div
                  key={rem.id}
                  className="rounded-2xl bg-[#FAF6F0] dark:bg-[#141E1C] border border-[#EFE8DC] dark:border-[#23322E] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  {isEditing ? (
                    <div className="flex-1 grid grid-cols-1 sm:grid-cols-12 gap-2">
                      <input
                        type="text"
                        value={editDraft.label}
                        onChange={(e) => setEditDraft((d) => ({...d, label: e.target.value}))}
                        maxLength={60}
                        className="sm:col-span-5 min-h-[40px] rounded-xl border border-[#14635C] bg-white dark:bg-[#101716] px-3 text-xs font-semibold"
                      />
                      <input
                        type="text"
                        value={editDraft.note}
                        onChange={(e) => setEditDraft((d) => ({...d, note: e.target.value}))}
                        maxLength={120}
                        placeholder="توضیح کوتاه"
                        className="sm:col-span-4 min-h-[40px] rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-white dark:bg-[#101716] px-3 text-xs"
                      />
                      <input
                        type="time"
                        value={editDraft.time}
                        onChange={(e) => setEditDraft((d) => ({...d, time: e.target.value}))}
                        className="sm:col-span-3 min-h-[40px] rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-white dark:bg-[#101716] px-2.5 text-xs tabular-nums"
                      />
                    </div>
                  ) : (
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={rem.enabled}
                        aria-label={`تغییر وضعیت ${rem.label}`}
                        onClick={() => handleToggleCustom(rem.id)}
                        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                          rem.enabled
                            ? 'bg-[#14635C] dark:bg-[#78C6B7]'
                            : 'bg-[#D6CFC2] dark:bg-[#2B3D38]'
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 rounded-full bg-white dark:bg-[#0E1715] shadow-sm transition-transform ${
                            rem.enabled ? '-translate-x-1' : '-translate-x-6'
                          }`}
                        />
                      </button>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#221F1A] dark:text-[#F4EFE6] truncate">
                          {rem.label}
                          <span className="mr-2 text-xs font-semibold text-[#14635C] dark:text-[#78C6B7] tabular-nums">
                            {toPersianDigits(rem.time)}
                          </span>
                        </p>
                        {rem.note && (
                          <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA] truncate">
                            {rem.note}
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="flex items-center gap-1.5 shrink-0">
                    {isEditing ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleSaveCustomEdit(rem.id)}
                          aria-label="ذخیره"
                          className="h-9 px-3 rounded-xl bg-[#14635C] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>ذخیره</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          aria-label="انصراف"
                          className="h-9 w-9 rounded-xl bg-[#EFE8DC] dark:bg-[#22302D] inline-flex items-center justify-center cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </>
                    ) : confirmDeleteId === rem.id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleDeleteCustom(rem.id)}
                          className="h-9 px-3 rounded-xl bg-[#9E473C] text-white text-xs font-bold cursor-pointer"
                        >
                          حذف
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="h-9 px-3 rounded-xl bg-[#EFE8DC] dark:bg-[#22302D] text-xs font-semibold cursor-pointer"
                        >
                          لغو
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => handleTestNotification('custom', rem.label)}
                          aria-label="پیش‌نمایش"
                          className="h-9 w-9 rounded-xl bg-[#E8F3F0] dark:bg-[#162925] text-[#14635C] dark:text-[#78C6B7] inline-flex items-center justify-center cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(rem.id);
                            setEditDraft({
                              label: rem.label,
                              time: rem.time,
                              note: rem.note || '',
                            });
                          }}
                          aria-label="ویرایش"
                          className="h-9 w-9 rounded-xl bg-[#F2EBE0] dark:bg-[#1C2825] text-[#5C5347] dark:text-[#C5CFCB] inline-flex items-center justify-center cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(rem.id)}
                          aria-label="حذف یادآور"
                          className="h-9 w-9 rounded-xl bg-[#F6E8E5] dark:bg-[#311F1C] text-[#9E473C] dark:text-[#E1988E] inline-flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
