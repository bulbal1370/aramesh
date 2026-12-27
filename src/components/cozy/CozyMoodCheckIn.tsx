import {useEffect, useState} from 'react';
import {Check, PhoneCall, ShieldCheck, Sparkles} from 'lucide-react';
import {toPersianDigits} from '../../lib/storage';
import {triggerHaptic} from '../../lib/eitaaSdk';

interface MoodCheckRecord {
  gameId: string;
  before: number;
  after: number;
  at: string;
}

const CHECKIN_STORAGE_KEY = 'aramesh_cozy_mood_checkins_v1';

const MOOD_SCALE = [
  {v: 1, label: 'سنگین'},
  {v: 2, label: 'کمی بی‌قرار'},
  {v: 3, label: 'معمولی'},
  {v: 4, label: 'آرام‌تر'},
  {v: 5, label: 'خیلی آرام'},
] as const;

function saveCheckRecord(rec: MoodCheckRecord) {
  try {
    const raw = window.localStorage.getItem(CHECKIN_STORAGE_KEY);
    const list: MoodCheckRecord[] = raw ? JSON.parse(raw) : [];
    const next = [rec, ...(Array.isArray(list) ? list : [])].slice(0, 60);
    window.localStorage.setItem(CHECKIN_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

interface CozyMoodCheckInProps {
  gameId: string;
  gameTitle: string;
  goalLabel: string;
  sessionEnded: boolean;
  onRestartSession?: () => void;
}

export function CozyMoodCheckIn({
  gameId,
  gameTitle,
  goalLabel,
  sessionEnded,
  onRestartSession,
}: CozyMoodCheckInProps) {
  const [before, setBefore] = useState<number | null>(null);
  const [after, setAfter] = useState<number | null>(null);
  const [saved, setSaved] = useState(false);

  // Reset per game switch gently
  useEffect(() => {
    setBefore(null);
    setAfter(null);
    setSaved(false);
  }, [gameId]);

  const handleSelectAfter = (val: number) => {
    setAfter(val);
    if (before !== null) {
      saveCheckRecord({gameId, before, after: val, at: new Date().toISOString()});
      setSaved(true);
    }
    triggerHaptic('success');
  };

  return (
    <div className="space-y-3">
      {/* Before check-in strip */}
      {!sessionEnded && (
        <div className="sanctuary-surface rounded-2xl p-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="space-y-0.5">
            <p className="text-xs font-bold text-[#14635C] dark:text-[#78C6B7]">
              هدف این بازی: {goalLabel}
            </p>
            <p className="text-[11px] text-[var(--ink-secondary)]">
              پیش از شروع، حالت الان تو از ۱ تا ۵ چطور است؟ (اختیاری)
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {MOOD_SCALE.map((m) => {
              const active = before === m.v;
              return (
                <button
                  key={m.v}
                  type="button"
                  onClick={() => {
                    setBefore(m.v);
                    triggerHaptic('light');
                  }}
                  title={m.label}
                  aria-label={`حال قبل: ${toPersianDigits(m.v)} (${m.label})`}
                  className={`h-9 min-w-[38px] px-2 rounded-xl text-xs font-bold tabular-nums cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                      : 'bg-[#F2EBE0] dark:bg-[#202D2A] text-[var(--ink-secondary)]'
                  }`}
                >
                  {toPersianDigits(m.v)}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Calm ending & After check-in */}
      {sessionEnded && (
        <div className="rounded-2xl border border-[#14635C]/25 dark:border-[#78C6B7]/25 bg-[#E7F1EE] dark:bg-[#19302B] p-4 sm:p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="space-y-0.5">
              <p className="text-xs font-bold text-[#14635C] dark:text-[#78C6B7] inline-flex items-center gap-1.5">
                <Sparkles className="h-4 w-4" />
                <span>پایان آرام «{gameTitle}»</span>
              </p>
              <p className="text-xs text-[#22423C] dark:text-[#C5E3DC] leading-relaxed">
                این دور کامل شد. الان بعد از این مکث، حالت از ۱ تا ۵ چطور است؟
              </p>
            </div>
            {onRestartSession && (
              <button
                type="button"
                onClick={() => {
                  setBefore(null);
                  setAfter(null);
                  setSaved(false);
                  onRestartSession();
                }}
                className="min-h-[38px] px-3.5 rounded-xl bg-white/85 dark:bg-[#10201C] text-xs font-semibold text-[#14635C] dark:text-[#78C6B7] cursor-pointer self-start sm:self-auto"
              >
                یک دور دیگر
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {MOOD_SCALE.map((m) => {
              const active = after === m.v;
              return (
                <button
                  key={m.v}
                  type="button"
                  onClick={() => handleSelectAfter(m.v)}
                  className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold tabular-nums cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                      : 'bg-white/80 dark:bg-[#12221E] text-[#22423C] dark:text-[#C5E3DC]'
                  }`}
                >
                  {toPersianDigits(m.v)} · {m.label}
                </button>
              );
            })}
          </div>

          {after !== null && (
            <p className="text-xs font-semibold text-[#14635C] dark:text-[#8CD4C5] inline-flex items-center gap-1.5 tabular-nums">
              <Check className="h-4 w-4" />
              <span>
                {before !== null
                  ? `حال تو: از ${toPersianDigits(before)} به ${toPersianDigits(after)}${
                      after > before
                        ? ' — کمی آرام‌تر شدی.'
                        : ' — همین که برای خودت وقت گذاشتی ارزشمند است.'
                    }`
                  : `ثبت شد (${toPersianDigits(after)} از ۵). ممنون که این لحظه را به خودت هدیه دادی.`}
                {saved ? ' (فقط روی دستگاه خودت)' : ''}
              </span>
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export function CozyGentleFooter({onOpenEmergency}: {onOpenEmergency?: () => void}) {
  return (
    <div className="pt-4 border-t border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)]">
      <p className="inline-flex items-center gap-1.5 leading-relaxed">
        <ShieldCheck className="h-3.5 w-3.5 text-[#14635C] dark:text-[#78C6B7] shrink-0" />
        <span>
          این بازی‌ها مکمل مراقبت از خود هستند، نه جایگزین درمان تخصصی. همه‌ی نوشته‌ها خصوصی و فقط روی دستگاه خودت می‌مانند.
        </span>
      </p>
      <div className="flex items-center gap-2 shrink-0">
        {onOpenEmergency ? (
          <button
            type="button"
            onClick={onOpenEmergency}
            className="min-h-[34px] px-3 rounded-lg bg-[#F7EAE7] dark:bg-[#311F1C] text-[#9E473C] dark:text-[#E1988E] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <PhoneCall className="h-3.5 w-3.5" />
            <span>کمک فوری (۱۲۳ / ۱۴۸۰)</span>
          </button>
        ) : (
          <span className="inline-flex items-center gap-1 text-[#9E473C] dark:text-[#E1988E] font-semibold whitespace-nowrap">
            <PhoneCall className="h-3.5 w-3.5" />
            کمک فوری: ۱۲۳ · ۱۴۸۰
          </span>
        )}
      </div>
    </div>
  );
}
