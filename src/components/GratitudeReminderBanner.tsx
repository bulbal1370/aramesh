import {Bell, Clock, Heart, X} from 'lucide-react';
import {toPersianDigits} from '../lib/storage';

interface GratitudeReminderBannerProps {
  reminderTime: string;
  isPreview?: boolean;
  onLogNow: () => void;
  onSnooze: () => void;
  onDismiss: () => void;
}

export function GratitudeReminderBanner({
  reminderTime,
  isPreview = false,
  onLogNow,
  onSnooze,
  onDismiss,
}: GratitudeReminderBannerProps) {
  return (
    <div
      role="alert"
      aria-live="polite"
      className="fixed top-3 left-3 right-3 z-[85] mx-auto max-w-lg rounded-3xl border border-[#C8A15A]/45 bg-[#FFFBF2] dark:bg-[#231E14] text-[#221F1A] dark:text-[#F4EFE6] shadow-xl p-4 sm:p-5 animate-enter no-print"
    >
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#F4E6C8] dark:bg-[#3A301D] text-[#9E6A1C] dark:text-[#E3BE7A]">
          <Bell className="h-5 w-5" />
        </span>

        <div className="flex-1 min-w-0 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                {isPreview ? 'پیش‌نمایش اعلان شکرگزاری' : 'وقت یک مکث کوتاه و شکرگزاری است'}
              </p>
              <p className="text-xs text-[#6B5B45] dark:text-[#C5B79E] mt-0.5 leading-relaxed tabular-nums">
                یادآور ساعت {toPersianDigits(reminderTime)} · هنوز شکرگزاری امروز ثبت نشده. حتی نوشتن یک لحظه‌ی کوچک حال دلت را بهتر می‌کند.
              </p>
            </div>
            <button
              type="button"
              onClick={onDismiss}
              aria-label="بستن اعلان"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#7A6F61] dark:text-[#B5A892] hover:bg-[#F0E5D1] dark:hover:bg-[#332A19] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <button
              type="button"
              onClick={onLogNow}
              className="min-h-[40px] px-4 inline-flex items-center gap-1.5 rounded-xl bg-[#9E6A1C] dark:bg-[#E3BE7A] text-white dark:text-[#1D160B] text-xs font-bold cursor-pointer hover:opacity-95 whitespace-nowrap"
            >
              <Heart className="h-3.5 w-3.5" />
              <span>ثبت شکرگزاری الان</span>
            </button>
            <button
              type="button"
              onClick={onSnooze}
              className="min-h-[40px] px-3.5 inline-flex items-center gap-1.5 rounded-xl bg-[#F2E6D2] dark:bg-[#342B1A] text-[#6B532C] dark:text-[#E8CFA0] text-xs font-semibold cursor-pointer hover:opacity-90 whitespace-nowrap"
            >
              <Clock className="h-3.5 w-3.5" />
              <span>۱۵ دقیقه بعد</span>
            </button>
            <button
              type="button"
              onClick={onDismiss}
              className="min-h-[40px] px-3 rounded-xl text-xs font-semibold text-[#7A6F61] dark:text-[#B5A892] cursor-pointer hover:bg-[#F0E5D1]/70 dark:hover:bg-[#332A19] whitespace-nowrap"
            >
              بستن
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
