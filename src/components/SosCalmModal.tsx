import {useEffect, useState} from 'react';
import {PhoneCall, Wind, X} from 'lucide-react';
import {CRISIS_HOTLINES, GROUNDING_STEPS} from '../data/content';
import {ambientAudio} from '../lib/audioEngine';
import {toPersianDigits} from '../lib/storage';

interface SosCalmModalProps {
  open: boolean;
  initialView: 'sos' | 'winddown';
  chimeEnabled: boolean;
  onClose: () => void;
  onCompleteSession: () => void;
}

const WIND_DOWN_STEPS = [
  'روشنایی گوشی را پایین بیاور و شانه‌هایت را کاملاً رها کن.',
  'سه بازدم بلندتر از دم بکش تا ضربان قلب پایین بیاید.',
  'فک، زبان و پیشانی را آگاهانه شل کن.',
  'تمام کارهای ناتمام امروز را به فردا بسپار؛ امشب فقط استراحت است.',
];

export function SosCalmModal({
  open,
  initialView,
  chimeEnabled,
  onClose,
  onCompleteSession,
}: SosCalmModalProps) {
  const [view, setView] = useState<'sos' | 'winddown'>(initialView);
  const [secondsLeft, setSecondsLeft] = useState(90);
  const [running, setRunning] = useState(false);
  const [checkedGround, setCheckedGround] = useState<number[]>([]);
  const [checkedWind, setCheckedWind] = useState<number[]>([]);

  useEffect(() => {
    if (open) {
      setView(initialView);
      setSecondsLeft(90);
      setRunning(initialView === 'sos');
      setCheckedGround([]);
      setCheckedWind([]);
    }
  }, [open, initialView]);

  useEffect(() => {
    if (!open || !running) return;
    if (secondsLeft <= 0) {
      setRunning(false);
      if (chimeEnabled) ambientAudio.playGentleChime(432);
      onCompleteSession();
      return;
    }
    const timer = window.setTimeout(() => {
      setSecondsLeft((s) => s - 1);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [open, running, secondsLeft, chimeEnabled, onCompleteSession]);

  if (!open) return null;

  const cyclePos = (90 - secondsLeft) % 10;
  const isInhale = cyclePos < 4;
  const phaseSec = isInhale ? 4 - cyclePos : 10 - cyclePos;

  const toggleGround = (idx: number) => {
    setCheckedGround((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx],
    );
  };

  const toggleWind = (idx: number) => {
    setCheckedWind((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx],
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="آرامش فوری"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#141F1C] border border-[#DFE6E1] dark:border-[#23332F] max-h-[90vh] flex flex-col overflow-hidden animate-enter">
        {/* Grab handle on mobile */}
        <div className="sm:hidden pt-3 flex justify-center">
          <div className="h-1.5 w-10 rounded-full bg-[#D0D9D4] dark:bg-[#2B3D38]" />
        </div>

        <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-[#DFE6E1] dark:border-[#23332F]">
          <h2 className="text-base font-bold text-[#17211F] dark:text-[#EEF2F0]">
            {view === 'sos' ? 'آرامش فوری · ۹۰ ثانیه' : 'آمادگی برای خواب'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[#52605C] dark:text-[#9EB0AA] hover:bg-[#EBF0EC] dark:hover:bg-[#1B2925] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode switch */}
        <div className="px-5 pt-4">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#EBF0EC] dark:bg-[#1B2925]">
            <button
              type="button"
              onClick={() => setView('sos')}
              className={`min-h-[40px] rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                view === 'sos'
                  ? 'bg-white dark:bg-[#141F1C] text-[#14534A] dark:text-[#75C2B2] shadow-sm'
                  : 'text-[#52605C] dark:text-[#9EB0AA]'
              }`}
            >
              آرامش فوری
            </button>
            <button
              type="button"
              onClick={() => {
                setView('winddown');
                setRunning(false);
              }}
              className={`min-h-[40px] rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                view === 'winddown'
                  ? 'bg-white dark:bg-[#141F1C] text-[#14534A] dark:text-[#75C2B2] shadow-sm'
                  : 'text-[#52605C] dark:text-[#9EB0AA]'
              }`}
            >
              استراحت شبانه
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
          {view === 'sos' ? (
            <>
              <div className="flex flex-col items-center text-center">
                <div className="relative flex h-40 w-40 items-center justify-center">
                  <div
                    aria-hidden="true"
                    className={`breath-glow-halo absolute inset-3 rounded-full bg-[#14534A]/14 dark:bg-[#75C2B2]/16 blur-xl pointer-events-none ${
                      !running && secondsLeft > 0 ? 'animate-breath-ring' : ''
                    }`}
                    style={{
                      transform: running ? (isInhale ? 'scale(1.28)' : 'scale(0.84)') : 'scale(1)',
                      opacity: running ? (isInhale ? 0.9 : 0.35) : 0.5,
                      transitionDuration: running ? (isInhale ? '4000ms' : '6000ms') : '600ms',
                    }}
                  />
                  <div
                    className={`breath-orb relative h-28 w-28 rounded-full bg-[#E3EFEB] dark:bg-[#1A302B] border border-[#14534A]/20 dark:border-[#75C2B2]/25 flex items-center justify-center ${
                      !running && secondsLeft > 0 ? 'animate-breath-idle' : ''
                    }`}
                    style={{
                      transform: running ? (isInhale ? 'scale(1.22)' : 'scale(0.86)') : 'scale(1)',
                      boxShadow: running && isInhale
                        ? '0 12px 32px -10px rgba(20, 83, 74, 0.35)'
                        : '0 6px 20px -12px rgba(20, 83, 74, 0.16)',
                      transitionDuration: running ? (isInhale ? '4000ms' : '6000ms') : '600ms',
                    }}
                  >
                    <div className="flex flex-col items-center">
                      <Wind className="h-5 w-5 text-[#14534A] dark:text-[#75C2B2] mb-1" />
                      <span className="text-xl font-bold text-[#14534A] dark:text-[#75C2B2] tabular-nums">
                        {secondsLeft === 0 ? 'تمام' : toPersianDigits(phaseSec)}
                      </span>
                    </div>
                  </div>
                </div>
                <p
                  key={secondsLeft === 0 ? 'sos-done' : running ? (isInhale ? 'sos-in' : 'sos-out') : 'sos-idle'}
                  className="animate-breath-phase text-sm font-semibold text-[#17211F] dark:text-[#EEF2F0] mt-2"
                >
                  {secondsLeft === 0
                    ? 'این نود ثانیه مالِ خودت بود؛ هر وقت خواستی دوباره ادامه بده'
                    : running
                      ? isInhale
                        ? 'آرام نفس بکش (۴ ثانیه)'
                        : 'آهسته بیرون بده (۶ ثانیه)'
                      : 'هر وقت آماده بودی، با هم شروع می‌کنیم'}
                </p>
                <p className="text-xs text-[#6E7D79] dark:text-[#849690] mt-1 tabular-nums">
                  باقی‌مانده: {toPersianDigits(secondsLeft)} ثانیه
                </p>
                <div className="flex items-center gap-2 mt-4">
                  <button
                    type="button"
                    onClick={() => {
                      if (secondsLeft === 0) setSecondsLeft(90);
                      setRunning((r) => !r);
                    }}
                    className="min-h-[44px] px-6 rounded-xl bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1311] text-sm font-semibold cursor-pointer hover:bg-[#0E3C35] dark:hover:bg-[#8FD2C4]"
                  >
                    {running ? 'توقف موقت' : secondsLeft === 0 ? 'شروع دوباره' : 'ادامه'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRunning(false);
                      setSecondsLeft(90);
                    }}
                    className="min-h-[44px] px-4 rounded-xl border border-[#DFE6E1] dark:border-[#23332F] text-sm text-[#52605C] dark:text-[#9EB0AA] cursor-pointer"
                  >
                    ریست
                  </button>
                </div>
              </div>

              <div className="border-t border-[#DFE6E1] dark:border-[#23332F] pt-4 space-y-2.5">
                <p className="text-xs font-semibold text-[#52605C] dark:text-[#9EB0AA]">
                  تمرکز روی همین لحظه (۵-۴-۳-۲-۱)
                </p>
                {GROUNDING_STEPS.map((st, idx) => {
                  const done = checkedGround.includes(idx);
                  return (
                    <button
                      key={st.count}
                      type="button"
                      onClick={() => toggleGround(idx)}
                      className={`w-full text-right flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                        done
                          ? 'bg-[#E3EFEB] dark:bg-[#19302B] border-[#14534A]/30 dark:border-[#75C2B2]/30'
                          : 'bg-[#F4F6F4] dark:bg-[#1B2925] border-transparent'
                      }`}
                    >
                      <span className="text-sm font-bold text-[#14534A] dark:text-[#75C2B2] tabular-nums shrink-0 mt-0.5">
                        {toPersianDigits(st.count)}
                      </span>
                      <span className={`text-xs leading-relaxed ${done ? 'line-through opacity-70' : 'text-[#17211F] dark:text-[#EEF2F0]'}`}>
                        <strong>{st.sense}:</strong> {st.prompt}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="rounded-2xl bg-[#F6E8E5] dark:bg-[#311F1C] p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-[#8C3C33] dark:text-[#E7A299]">
                  <PhoneCall className="h-4 w-4 shrink-0" />
                  <span>اگر شرایط بسیار سخت یا فوری است، با یک لمس تماس بگیر:</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {CRISIS_HOTLINES.map((h) => {
                    const asciiTel = h.number.replace(/[۰-۹]/g, (d) =>
                      String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)),
                    );
                    return (
                      <a
                        key={h.number}
                        href={`tel:${asciiTel}`}
                        className="flex items-center justify-between sm:flex-col sm:items-center sm:text-center gap-1 min-h-[48px] px-3 py-2.5 rounded-xl bg-white dark:bg-[#231412] border border-[#E7C2BC] dark:border-[#532F2A] text-[#8C3C33] dark:text-[#F4C2BC] hover:bg-[#FDECE9] dark:hover:bg-[#3C221E] transition-colors"
                      >
                        <span className="text-base font-extrabold tabular-nums">
                          {h.number}
                        </span>
                        <span className="text-[11px] font-medium leading-tight opacity-90">
                          {h.label}
                        </span>
                      </a>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-[#52605C] dark:text-[#9EB0AA] leading-relaxed">
                هر قدمی را که انجام دادی لمس کن تا آماده یک خواب آرام و سبک شوی.
              </p>
              {WIND_DOWN_STEPS.map((step, idx) => {
                const done = checkedWind.includes(idx);
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => toggleWind(idx)}
                    className={`w-full text-right flex items-center gap-3 p-4 rounded-2xl border cursor-pointer transition-colors ${
                      done
                        ? 'bg-[#E3EFEB] dark:bg-[#19302B] border-[#14534A]/30 dark:border-[#75C2B2]/30'
                        : 'bg-[#F4F6F4] dark:bg-[#1B2925] border-[#DFE6E1] dark:border-[#23332F]'
                    }`}
                  >
                    <span className="text-sm font-bold text-[#14534A] dark:text-[#75C2B2] tabular-nums shrink-0">
                      {toPersianDigits(idx + 1)}.
                    </span>
                    <span className={`text-sm leading-relaxed ${done ? 'line-through opacity-70' : 'text-[#17211F] dark:text-[#EEF2F0]'}`}>
                      {step}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
