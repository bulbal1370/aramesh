import {useState} from 'react';
import {Bell, BellRing, CheckCircle2, Eye} from 'lucide-react';
import {
  canUseBrowserNotification,
  hasLoggedGratitudeToday,
  requestBrowserNotificationPermission,
} from '../lib/gratitudeReminder';
import {toPersianDigits} from '../lib/storage';
import type {AppSettings, GoodThingEntry} from '../types';

interface GratitudeReminderCardProps {
  settings: AppSettings;
  gratitudeEntries: GoodThingEntry[];
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onTestInAppBanner: () => void;
  compact?: boolean;
}

export function GratitudeReminderCard({
  settings,
  gratitudeEntries,
  onUpdateSettings,
  onTestInAppBanner,
  compact = false,
}: GratitudeReminderCardProps) {
  const [notifyFeedback, setNotifyFeedback] = useState('');
  const loggedToday = hasLoggedGratitudeToday(gratitudeEntries);
  const browserSupported = canUseBrowserNotification();

  const handleToggleEnabled = () => {
    const next = !settings.gratitudeReminderEnabled;
    onUpdateSettings({
      gratitudeReminderEnabled: next,
      ...(next ? {gratitudeReminderSnoozeUntil: 0} : {}),
    });
  };

  const handleToggleBrowserNotify = async () => {
    if (settings.gratitudeBrowserNotify) {
      onUpdateSettings({gratitudeBrowserNotify: false});
      setNotifyFeedback('اعلان مرورگر غیرفعال شد؛ اعلان درون‌برنامه‌ای همچنان فعال می‌ماند.');
      return;
    }
    const perm = await requestBrowserNotificationPermission();
    if (perm === 'granted') {
      onUpdateSettings({gratitudeBrowserNotify: true});
      setNotifyFeedback('اجازه اعلان مرورگر ثبت شد.');
    } else if (perm === 'unsupported') {
      onUpdateSettings({gratitudeBrowserNotify: false});
      setNotifyFeedback('این مرورگر از اعلان بیرونی پشتیبانی نمی‌کند؛ اعلان درون‌برنامه‌ای فعال است.');
    } else {
      onUpdateSettings({gratitudeBrowserNotify: false});
      setNotifyFeedback('اجازه اعلان مرورگر داده نشد؛ یادآور به صورت درون‌برنامه‌ای نمایش داده می‌شود.');
    }
  };

  return (
    <div
      className={`sanctuary-surface rounded-3xl ${compact ? 'p-4 sm:p-5' : 'p-6'} space-y-4`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FBF2E1] dark:bg-[#2B2316] text-[#9E6A1C] dark:text-[#E3BE7A]">
            <BellRing className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-sm sm:text-base font-bold text-[#17211F] dark:text-[#EEF2F0]">
              یادآور هوشمند شکرگزاری
            </h3>
            <p className="text-xs text-[#6E7D79] dark:text-[#849690] mt-0.5 leading-relaxed">
              اگر امروز شکرگزاری ثبت کرده باشی، یادآور به‌صورت خودکار رد می‌شود تا مزاحمت نشود.
            </p>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={settings.gratitudeReminderEnabled}
          aria-label="فعال‌سازی یادآور هوشمند شکرگزاری"
          onClick={handleToggleEnabled}
          className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
            settings.gratitudeReminderEnabled
              ? 'bg-[#9E6A1C] dark:bg-[#E3BE7A]'
              : 'bg-[#D3DDD7] dark:bg-[#2B3D38]'
          }`}
        >
          <span
            className={`inline-block h-5 w-5 rounded-full bg-white dark:bg-[#0C1311] shadow-sm transition-transform ${
              settings.gratitudeReminderEnabled ? '-translate-x-1' : '-translate-x-6'
            }`}
          />
        </button>
      </div>

      {/* Smart status readout */}
      <div
        className={`flex items-center gap-2 rounded-2xl px-3.5 py-2.5 text-xs ${
          loggedToday
            ? 'bg-[#E3F4F0] dark:bg-[#19302B] text-[#0F6B5C] dark:text-[#75C2B2]'
            : 'bg-[#FAF6F0] dark:bg-[#1B2925] text-[#5C5347] dark:text-[#A4B3AE]'
        }`}
      >
        {loggedToday ? (
          <CheckCircle2 className="h-4 w-4 shrink-0" />
        ) : (
          <Bell className="h-4 w-4 shrink-0 text-[#9E6A1C] dark:text-[#E3BE7A]" />
        )}
        <span className="tabular-nums">
          {loggedToday
            ? 'شکرگزاری امروز ثبت شده است؛ یادآور امروز با هوشمندی اجرا نمی‌شود.'
            : settings.gratitudeReminderEnabled
              ? `یادآور فعال است · ساعت ${toPersianDigits(settings.gratitudeReminderTime || '21:00')} به‌صورت درون‌برنامه‌ای یادآوری می‌شود.`
              : 'یادآور روزانه خاموش است؛ برای ساخت عادت آرامش‌بخش آن را روشن کن.'}
        </span>
      </div>

      {/* Dedicated controls (time + notification channel + instant preview) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
        <div className="flex items-center justify-between gap-2 rounded-2xl bg-[#F4F6F4] dark:bg-[#1B2925] px-3.5 py-2.5">
          <label
            htmlFor={compact ? 'gratitude-time-compact' : 'gratitude-time-manage'}
            className="text-xs font-semibold text-[#17211F] dark:text-[#EEF2F0] whitespace-nowrap"
          >
            ساعت یادآوری
          </label>
          <input
            id={compact ? 'gratitude-time-compact' : 'gratitude-time-manage'}
            type="time"
            value={settings.gratitudeReminderTime || '21:00'}
            onChange={(e) =>
              onUpdateSettings({
                gratitudeReminderTime: e.target.value,
                gratitudeReminderLastDate: '',
                gratitudeReminderSnoozeUntil: 0,
              })
            }
            className="min-h-[38px] rounded-xl border border-[#DFE6E1] dark:border-[#2A3B37] bg-white dark:bg-[#0C1311] px-2.5 text-sm tabular-nums text-[#17211F] dark:text-[#EEF2F0]"
          />
        </div>

        <button
          type="button"
          onClick={onTestInAppBanner}
          className="min-h-[48px] px-4 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#FBF2E1] dark:bg-[#2B2316] text-[#9E6A1C] dark:text-[#E3BE7A] text-xs font-bold cursor-pointer hover:opacity-90 whitespace-nowrap"
        >
          <Eye className="h-4 w-4" />
          <span>پیش‌نمایش اعلان درون‌برنامه‌ای</span>
        </button>
      </div>

      {browserSupported && !compact && (
        <button
          type="button"
          role="switch"
          aria-checked={settings.gratitudeBrowserNotify}
          onClick={handleToggleBrowserNotify}
          className="w-full pt-3 border-t border-[#DFE6E1] dark:border-[#23332F] flex items-center justify-between gap-4 text-right cursor-pointer"
        >
          <div>
            <p className="text-xs sm:text-sm font-medium text-[#17211F] dark:text-[#EEF2F0]">
              اعلان مرورگر (اختیاری)
            </p>
            <p className="text-[11px] text-[#6E7D79] dark:text-[#849690] mt-0.5">
              علاوه بر اعلان درون‌برنامه‌ای، اعلان سیستم هم در صورت مجاز بودن ارسال شود.
            </p>
          </div>
          <span
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
              settings.gratitudeBrowserNotify
                ? 'bg-[#14534A] dark:bg-[#75C2B2]'
                : 'bg-[#D3DDD7] dark:bg-[#2B3D38]'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 rounded-full bg-white dark:bg-[#0C1311] shadow-sm transition-transform ${
                settings.gratitudeBrowserNotify ? '-translate-x-1' : '-translate-x-6'
              }`}
            />
          </span>
        </button>
      )}

      {notifyFeedback && (
        <p className="text-[11px] text-[#6E7D79] dark:text-[#9EB0AA]">{notifyFeedback}</p>
      )}
    </div>
  );
}
