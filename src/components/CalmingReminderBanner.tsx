import {BellRing, Check, Clock, Moon, Sparkles, X} from 'lucide-react';
import type {CalmingNotificationKind} from '../lib/calmChime';
import {toPersianDigits} from '../lib/storage';

interface CalmingReminderBannerProps {
  visible: boolean;
  kind: CalmingNotificationKind;
  title: string;
  body: string;
  snoozeMinutes: number;
  isPreview?: boolean;
  onDismiss: () => void;
  onSnooze: () => void;
  onOpenTarget: () => void;
}

export function CalmingReminderBanner({
  visible,
  kind,
  title,
  body,
  snoozeMinutes,
  isPreview = false,
  onDismiss,
  onSnooze,
  onOpenTarget,
}: CalmingReminderBannerProps) {
  if (!visible) return null;

  const Icon =
    kind === 'sleep' ? Moon : kind === 'gratitude' ? Sparkles : BellRing;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-16 md:top-20 inset-x-0 z-50 px-3 sm:px-6 pointer-events-none"
    >
      <div className="pointer-events-auto mx-auto max-w-lg rounded-3xl border border-[#D9CFC0] dark:border-[#2E423D] bg-[#FFFDF9]/98 dark:bg-[#14201D]/98 backdrop-blur-md shadow-xl p-4 sm:p-5 space-y-3 animate-enter">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#E8F3F0] dark:bg-[#19302B] text-[#14635C] dark:text-[#78C6B7]">
            <Icon className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="text-sm font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                {title}
              </p>
              {isPreview && (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-[#FBF2E1] dark:bg-[#2B2316] text-[#9A6B26] dark:text-[#E3BE7A]">
                  پیش‌نمایش
                </span>
              )}
            </div>
            <p className="text-xs text-[#5C5347] dark:text-[#A4B3AE] mt-1 leading-relaxed">
              {body}
            </p>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="بستن اعلان"
            className="h-8 w-8 shrink-0 rounded-xl text-[#7A6F61] hover:bg-[#F2EBE0] dark:hover:bg-[#1E2E2A] inline-flex items-center justify-center cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenTarget}
            className="min-h-[38px] px-3.5 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Check className="h-3.5 w-3.5" />
            <span>انجام / رفتن به بخش</span>
          </button>
          <button
            type="button"
            onClick={onSnooze}
            className="min-h-[38px] px-3 rounded-xl bg-[#F2EBE0] dark:bg-[#1C2825] text-[#5C5347] dark:text-[#C5CFCB] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer tabular-nums"
          >
            <Clock className="h-3.5 w-3.5" />
            <span>{toPersianDigits(snoozeMinutes)} دقیقه بعد</span>
          </button>
        </div>
      </div>
    </div>
  );
}
