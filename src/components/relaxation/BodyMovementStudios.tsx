import {useEffect, useState} from 'react';
import {
  CheckCircle2,
  Footprints,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  SkipForward,
} from 'lucide-react';
import {
  BODY_SCAN_ZONES,
  GENTLE_STRETCH_STEPS,
  MINDFUL_WALK_CUES,
  PMR_MUSCLE_GROUPS,
  type StretchStep,
} from '../../data/relaxationCatalog';
import {ambientAudio} from '../../lib/audioEngine';
import {triggerHaptic} from '../../lib/eitaaSdk';
import {toPersianDigits} from '../../lib/storage';

interface BodyStudioProps {
  defaultChimeEnabled: boolean;
  onComplete: (durationSec: number) => void;
}

function formatClock(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${toPersianDigits(String(m).padStart(2, '0'))}:${toPersianDigits(String(s).padStart(2, '0'))}`;
}

/**
 * Shared clean minimal SVG human figure used by PMR & Body Scan
 */
function BodySilhouette({
  highlightY,
  highlightHeight,
  highlightWidth,
  highlightTone,
  pulseMode,
}: {
  highlightY: number;
  highlightHeight: number;
  highlightWidth: number;
  highlightTone: 'tense' | 'release' | 'scan';
  pulseMode: boolean;
}) {
  const fill =
    highlightTone === 'tense'
      ? '#C96F32'
      : highlightTone === 'scan'
        ? '#78C6B7'
        : '#14635C';

  return (
    <svg viewBox="0 0 160 245" className="h-52 sm:h-60 w-auto select-none" aria-hidden="true">
      {/* Glow highlight band */}
      <rect
        x={80 - highlightWidth / 2}
        y={highlightY}
        width={highlightWidth}
        height={highlightHeight}
        rx={highlightHeight / 2}
        fill={fill}
        opacity={pulseMode ? 0.34 : 0.22}
        className="transition-all duration-700"
      />
      {/* Head */}
      <circle
        cx="80"
        cy="34"
        r="17"
        className="fill-[#E7DED0] dark:fill-[#243632] stroke-[#14635C]/25 dark:stroke-[#78C6B7]/30"
        strokeWidth="1.5"
      />
      {/* Neck & Torso */}
      <path
        d="M68 56 Q80 51 92 56 L108 66 L124 128 Q125 135 119 137 Q113 138 110 132 L98 84 L96 122 L103 206 Q103 220 94 222 Q86 223 84 212 L80 156 L76 212 Q74 223 66 222 Q57 220 57 206 L64 122 L62 84 L50 132 Q47 138 41 137 Q35 135 36 128 L52 66 Z"
        className="fill-[#E7DED0] dark:fill-[#243632] stroke-[#14635C]/25 dark:stroke-[#78C6B7]/30"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {/* Active pinpoint line */}
      <line
        x1={80 - highlightWidth / 2 + 8}
        x2={80 + highlightWidth / 2 - 8}
        y1={highlightY + highlightHeight / 2}
        y2={highlightY + highlightHeight / 2}
        stroke={fill}
        strokeWidth="3"
        strokeLinecap="round"
        opacity="0.88"
        className="transition-all duration-700"
      />
    </svg>
  );
}

/**
 * 3. Progressive Muscle Relaxation (PMR - ۱۰ دقیقه)
 * Feet to Face: 5s tense -> 10s release, with skip-injured-area control
 */
export function ProgressiveMuscleStudio({defaultChimeEnabled, onComplete}: BodyStudioProps) {
  const [groupIdx, setGroupIdx] = useState(0);
  const [phase, setPhase] = useState<'tense' | 'release'>('tense');
  const [secLeft, setSecLeft] = useState(5);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const [skippedIds, setSkippedIds] = useState<string[]>([]);

  const group = PMR_MUSCLE_GROUPS[groupIdx];
  const totalSec = phase === 'tense' ? 5 : 10;

  useEffect(() => {
    if (!running || finished) return;
    const t = window.setTimeout(() => {
      if (secLeft > 1) {
        setSecLeft((s) => s - 1);
        return;
      }
      if (phase === 'tense') {
        setPhase('release');
        setSecLeft(10);
        if (defaultChimeEnabled) ambientAudio.playGentleChime(352);
        triggerHaptic('soft');
      } else if (groupIdx < PMR_MUSCLE_GROUPS.length - 1) {
        setGroupIdx((i) => i + 1);
        setPhase('tense');
        setSecLeft(5);
        if (defaultChimeEnabled) ambientAudio.playGentleChime(440);
        triggerHaptic('light');
      } else {
        setRunning(false);
        setFinished(true);
        if (defaultChimeEnabled) ambientAudio.playGentleChime(528);
        triggerHaptic('success');
        onComplete(PMR_MUSCLE_GROUPS.length * 15);
      }
    }, 1000);
    return () => window.clearTimeout(t);
  }, [running, finished, secLeft, phase, groupIdx, defaultChimeEnabled, onComplete]);

  const handleSkipGroup = () => {
    triggerHaptic('light');
    setSkippedIds((prev) => (prev.includes(group.id) ? prev : [...prev, group.id]));
    if (groupIdx < PMR_MUSCLE_GROUPS.length - 1) {
      setGroupIdx((i) => i + 1);
      setPhase('tense');
      setSecLeft(5);
    } else {
      setRunning(false);
      setFinished(true);
      onComplete((PMR_MUSCLE_GROUPS.length - skippedIds.length) * 15);
    }
  };

  const reset = () => {
    setRunning(false);
    setFinished(false);
    setGroupIdx(0);
    setPhase('tense');
    setSecLeft(5);
    setSkippedIds([]);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2 rounded-2xl bg-[#FBF2E1]/80 dark:bg-[#2A2216] px-3.5 py-2.5 text-[11px] sm:text-xs text-[#7D581F] dark:text-[#E3BE7A]">
        <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
        <span>
          نواحی آسیب‌دیده یا دردناک را منقبض نکنید؛ در صورت نیاز دکمه‌ی «رد کردن این ناحیه» را بزنید.
        </span>
      </div>

      {finished ? (
        <div className="py-8 text-center space-y-4 animate-enter">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-[#E2F1EE] dark:bg-[#1B332E] text-[#14635C] dark:text-[#78C6B7]">
            <CheckCircle2 className="h-9 w-9" />
          </span>
          <h3 className="text-lg font-bold text-[#221F1A] dark:text-[#F4EFE6]">
            تمام عضلات بدن رها شدند
          </h3>
          <p className="text-xs sm:text-sm text-[#5C5347] dark:text-[#B6C2BC] max-w-sm mx-auto leading-relaxed">
            چند ثانیه سنگینی آرام بدن را حس کن و تفاوت بین انقباض و رهایی را به خاطر بسپار.
          </p>
          <button
            type="button"
            onClick={reset}
            className="min-h-[46px] px-6 rounded-2xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-sm font-bold cursor-pointer"
          >
            اجرای دوباره
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-4 items-center">
          <div className="flex flex-col items-center justify-center rounded-3xl bg-[#FAF6F0] dark:bg-[#131C1A] border border-[#E4DACA] dark:border-[#2A3B37] py-3">
            <BodySilhouette
              highlightY={group.zoneY}
              highlightHeight={group.zoneHeight}
              highlightWidth={group.zoneWidth}
              highlightTone={phase}
              pulseMode={running}
            />
          </div>

          <div className="space-y-3.5 text-center sm:text-right">
            <div className="flex flex-wrap items-center justify-center sm:justify-between gap-2 text-xs text-[#7A6F61] dark:text-[#8B9992] tabular-nums">
              <span>
                ناحیه {toPersianDigits(groupIdx + 1)} از {toPersianDigits(PMR_MUSCLE_GROUPS.length)}
              </span>
              <span
                className={`font-bold ${
                  phase === 'tense'
                    ? 'text-[#B45D1E] dark:text-[#E9B17C]'
                    : 'text-[#14635C] dark:text-[#78C6B7]'
                }`}
              >
                {phase === 'tense' ? 'انقباض ملایم (۵ ثانیه)' : 'رهاسازی عمیق (۱۰ ثانیه)'}
              </span>
            </div>

            <h3 className="text-xl font-extrabold text-[#221F1A] dark:text-[#F4EFE6]">
              {group.label}
            </h3>

            <p className="text-sm text-[#5C5347] dark:text-[#B6C2BC] leading-relaxed">
              {phase === 'tense' ? group.tenseCue : group.releaseCue}
            </p>

            {/* Countdown bar */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs tabular-nums">
                <span className="font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                  {toPersianDigits(secLeft)} ثانیه باقی‌مانده
                </span>
                <span className="text-[#7A6F61] dark:text-[#8B9992]">
                  {phase === 'tense' ? 'آرام نگه دار' : 'کاملاً شل کن'}
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-[#F2EBE0] dark:bg-[#202D2A] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-700 ${
                    phase === 'tense' ? 'bg-[#C96F32]' : 'bg-[#14635C] dark:bg-[#78C6B7]'
                  }`}
                  style={{width: `${((totalSec - secLeft) / totalSec) * 100}%`}}
                />
              </div>
            </div>

            {/* Step dots */}
            <div className="flex items-center justify-center sm:justify-start gap-1.5 flex-wrap pt-1">
              {PMR_MUSCLE_GROUPS.map((g, idx) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => {
                    setGroupIdx(idx);
                    setPhase('tense');
                    setSecLeft(5);
                  }}
                  aria-label={g.label}
                  className={`h-2.5 rounded-full transition-all cursor-pointer ${
                    idx === groupIdx
                      ? 'w-7 bg-[#14635C] dark:bg-[#78C6B7]'
                      : skippedIds.includes(g.id)
                        ? 'w-2.5 bg-[#D1A27A]/60'
                        : idx < groupIdx
                          ? 'w-2.5 bg-[#14635C]/45 dark:bg-[#78C6B7]/45'
                          : 'w-2.5 bg-[#DDD3C3] dark:bg-[#2A3B37]'
                  }`}
                />
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setRunning((r) => !r);
                }}
                className="flex-1 min-w-[140px] min-h-[46px] px-4 rounded-2xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                <span>{running ? 'توقف' : 'شروع / ادامه'}</span>
              </button>
              <button
                type="button"
                onClick={handleSkipGroup}
                className="min-h-[46px] px-3.5 rounded-2xl bg-[#F2EBE0] dark:bg-[#202D2A] text-xs font-bold text-[#5C5347] dark:text-[#B6C2BC] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <SkipForward className="h-4 w-4" />
                <span>رد کردن ناحیه</span>
              </button>
              <button
                type="button"
                onClick={reset}
                aria-label="بازنشانی"
                className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-2xl bg-[#F2EBE0] dark:bg-[#202D2A] text-[#5C5347] dark:text-[#B6C2BC] cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * 3 (Part 2). Body Scan Studio (اسکن بدن - مناسب قبل از خواب)
 */
export function BodyScanStudio({defaultChimeEnabled, onComplete}: BodyStudioProps) {
  const [minutes, setMinutes] = useState<5 | 10 | 15>(10);
  const [zoneIdx, setZoneIdx] = useState(0);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  const totalSec = minutes * 60;
  const secPerZone = totalSec / BODY_SCAN_ZONES.length;
  const activeZone = BODY_SCAN_ZONES[zoneIdx];

  useEffect(() => {
    if (!running || finished) return;
    const t = window.setTimeout(() => {
      setElapsed((prev) => {
        const next = prev + 1;
        if (next >= totalSec) {
          setRunning(false);
          setFinished(true);
          if (defaultChimeEnabled) ambientAudio.playGentleChime(432);
          triggerHaptic('success');
          onComplete(totalSec);
          return totalSec;
        }
        const nextIdx = Math.min(BODY_SCAN_ZONES.length - 1, Math.floor(next / secPerZone));
        if (nextIdx !== zoneIdx) {
          setZoneIdx(nextIdx);
          if (defaultChimeEnabled) ambientAudio.playGentleChime(396);
        }
        return next;
      });
    }, 1000);
    return () => window.clearTimeout(t);
  }, [running, finished, elapsed, totalSec, secPerZone, zoneIdx, defaultChimeEnabled, onComplete]);

  const reset = () => {
    setRunning(false);
    setFinished(false);
    setElapsed(0);
    setZoneIdx(0);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EDE6DA] dark:border-[#243430]">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F2EBE0] dark:bg-[#1C2825]">
          {([5, 10, 15] as const).map((m) => (
            <button
              key={m}
              type="button"
              disabled={running}
              onClick={() => {
                setMinutes(m);
                reset();
              }}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-bold tabular-nums cursor-pointer disabled:opacity-50 ${
                minutes === m
                  ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                  : 'text-[#5C5347] dark:text-[#A4B3AE]'
              }`}
            >
              {toPersianDigits(m)} دقیقه
            </button>
          ))}
        </div>
        <span className="text-sm font-bold tabular-nums text-[#14635C] dark:text-[#78C6B7]">
          {formatClock(totalSec - elapsed)}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-4 items-center">
        <div className="flex flex-col items-center justify-center rounded-3xl bg-[#101E1C] dark:bg-[#0D1615] border border-[#243A36] py-3">
          <BodySilhouette
            highlightY={(activeZone.yPercent / 100) * 215}
            highlightHeight={28}
            highlightWidth={98}
            highlightTone="scan"
            pulseMode={running}
          />
        </div>

        <div className="space-y-3 text-center sm:text-right">
          <p className="text-xs font-semibold text-[#14635C] dark:text-[#78C6B7] tabular-nums">
            بخش {toPersianDigits(zoneIdx + 1)} از {toPersianDigits(BODY_SCAN_ZONES.length)} · از نوک پا تا سر
          </p>
          <h3 className="text-xl font-extrabold text-[#221F1A] dark:text-[#F4EFE6]">
            {finished ? 'اسکن بدن تمام شد' : activeZone.label}
          </h3>
          <p className="text-sm text-[#5C5347] dark:text-[#B6C2BC] leading-relaxed">
            {finished
              ? 'اکنون بدون هیچ تلاشی در همین آرامش بمان. اگر شب است، می‌توانی چشم‌ها را ببندی و بخوابی.'
              : activeZone.prompt}
          </p>
          <p className="text-xs text-[#7A6F61] dark:text-[#8B9992]">
            دراز بکش و فقط حس هر قسمت را ببین؛ لازم نیست چیزی را تغییر دهی.
          </p>

          <div className="flex items-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                if (finished) {
                  reset();
                  setRunning(true);
                  return;
                }
                setRunning((r) => !r);
              }}
              className="flex-1 min-h-[46px] px-5 rounded-2xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              <span>{running ? 'توقف' : finished ? 'تکرار' : 'شروع اسکن بدن'}</span>
            </button>
            <button
              type="button"
              onClick={() => setZoneIdx((i) => (i + 1) % BODY_SCAN_ZONES.length)}
              aria-label="بخش بعدی"
              className="min-h-[46px] px-3.5 rounded-2xl bg-[#F2EBE0] dark:bg-[#202D2A] text-xs font-bold text-[#5C5347] dark:text-[#B6C2BC] cursor-pointer"
            >
              بعدی
            </button>
            <button
              type="button"
              onClick={reset}
              aria-label="بازنشانی"
              className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-2xl bg-[#F2EBE0] dark:bg-[#202D2A] text-[#5C5347] dark:text-[#B6C2BC] cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * 5. Mindful Walking Studio (پیاده‌روی آگاهانه - ۱۰ دقیقه)
 */
export function MindfulWalkStudio({defaultChimeEnabled, onComplete}: BodyStudioProps) {
  const [minutes, setMinutes] = useState<5 | 10 | 15>(10);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const [secLeft, setSecLeft] = useState(600);
  const [cueIdx, setCueIdx] = useState(0);

  const totalSec = minutes * 60;
  const elapsed = totalSec - secLeft;

  useEffect(() => {
    if (!running || finished) return;
    if (secLeft <= 0) {
      setRunning(false);
      setFinished(true);
      if (defaultChimeEnabled) ambientAudio.playGentleChime(528);
      triggerHaptic('success');
      onComplete(totalSec);
      return;
    }
    const t = window.setTimeout(() => {
      setSecLeft((s) => s - 1);
      if ((elapsed + 1) % 35 === 0) {
        setCueIdx((i) => (i + 1) % MINDFUL_WALK_CUES.length);
        if (defaultChimeEnabled) ambientAudio.playGentleChime(432);
      }
    }, 1000);
    return () => window.clearTimeout(t);
  }, [running, finished, secLeft, elapsed, totalSec, defaultChimeEnabled, onComplete]);

  const cue = MINDFUL_WALK_CUES[cueIdx];

  const reset = () => {
    setRunning(false);
    setFinished(false);
    setSecLeft(minutes * 60);
    setCueIdx(0);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EDE6DA] dark:border-[#243430]">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F2EBE0] dark:bg-[#1C2825]">
          {([5, 10, 15] as const).map((m) => (
            <button
              key={m}
              type="button"
              disabled={running}
              onClick={() => {
                setMinutes(m);
                setSecLeft(m * 60);
                setFinished(false);
              }}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-bold tabular-nums cursor-pointer disabled:opacity-50 ${
                minutes === m
                  ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                  : 'text-[#5C5347] dark:text-[#A4B3AE]'
              }`}
            >
              {toPersianDigits(m)} دقیقه
            </button>
          ))}
        </div>
        <span className="text-sm font-bold tabular-nums text-[#14635C] dark:text-[#78C6B7]">
          {formatClock(secLeft)}
        </span>
      </div>

      {/* Animated Footsteps Pacing Stage */}
      <div className="rounded-3xl bg-[#FAF6F0] dark:bg-[#131C1A] border border-[#E4DACA] dark:border-[#2A3B37] p-6 text-center space-y-4">
        <div className="flex items-center justify-center gap-10 py-3">
          <div
            className={`flex h-16 w-16 items-center justify-center rounded-2xl bg-[#E2F1EE] dark:bg-[#1B332E] text-[#14635C] dark:text-[#78C6B7] ${
              running ? 'animate-relax-step-left' : ''
            }`}
          >
            <Footprints className="h-8 w-8 -scale-x-100" />
          </div>
          <div
            className={`flex h-16 w-16 items-center justify-center rounded-2xl bg-[#E2F1EE] dark:bg-[#1B332E] text-[#14635C] dark:text-[#78C6B7] ${
              running ? 'animate-relax-step-right' : ''
            }`}
          >
            <Footprints className="h-8 w-8" />
          </div>
        </div>

        <div className="space-y-1.5 max-w-sm mx-auto">
          <p className="text-xs font-semibold text-[#14635C] dark:text-[#78C6B7]">
            {finished ? 'پایان پیاده‌روی' : `توجه فعلی: ${cue.title}`}
          </p>
          <p className="text-sm sm:text-base font-medium text-[#221F1A] dark:text-[#F4EFE6] leading-relaxed">
            {finished
              ? 'آفرین! چند لحظه بایست و آرامش در پاها و تنفست را حس کن.'
              : cue.body}
          </p>
        </div>

        <div className="flex items-center justify-center gap-1.5 pt-1">
          {MINDFUL_WALK_CUES.map((c, idx) => (
            <button
              key={c.title}
              type="button"
              onClick={() => setCueIdx(idx)}
              aria-label={c.title}
              className={`h-2 rounded-full transition-all cursor-pointer ${
                idx === cueIdx
                  ? 'w-7 bg-[#14635C] dark:bg-[#78C6B7]'
                  : 'w-2 bg-[#DDD3C3] dark:bg-[#2A3B37]'
              }`}
            />
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => {
            triggerHaptic('light');
            if (finished) {
              reset();
              setRunning(true);
              return;
            }
            setRunning((r) => !r);
          }}
          className="flex-1 min-h-[48px] rounded-2xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          <span>{running ? 'توقف' : finished ? 'تکرار' : 'شروع پیاده‌روی آگاهانه'}</span>
        </button>
        <button
          type="button"
          onClick={reset}
          aria-label="بازنشانی"
          className="flex h-[48px] w-[48px] shrink-0 items-center justify-center rounded-2xl bg-[#F2EBE0] dark:bg-[#202D2A] text-[#5C5347] dark:text-[#B6C2BC] cursor-pointer"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

/**
 * 7. Gentle Stretching Studio (کشش ملایم)
 */
function StretchPoseSvg({pose, running}: {pose: StretchStep['pose']; running: boolean}) {
  const headTransform =
    pose === 'neck-right'
      ? 'rotate(16deg)'
      : pose === 'neck-left'
        ? 'rotate(-16deg)'
        : 'rotate(0deg)';
  const torsoTransform = pose === 'side-stretch' ? (running ? 'rotate(7deg)' : 'rotate(4deg)') : 'rotate(0deg)';

  return (
    <svg viewBox="0 0 180 180" className="h-44 w-44" aria-hidden="true">
      <g
        style={{transform: torsoTransform, transformOrigin: '90px 145px'}}
        className={`transition-transform duration-1000 ${running && pose === 'shoulders' ? 'animate-relax-sway' : ''}`}
      >
        {/* Head */}
        <g style={{transform: headTransform, transformOrigin: '90px 68px'}} className="transition-transform duration-700">
          <circle
            cx="90"
            cy="46"
            r="16"
            className="fill-[#E2F1EE] dark:fill-[#1B332E] stroke-[#14635C] dark:stroke-[#78C6B7]"
            strokeWidth="2.5"
          />
        </g>

        {/* Torso */}
        <path
          d="M66 76 Q90 70 114 76 L108 148 L72 148 Z"
          className="fill-[#E2F1EE] dark:fill-[#1B332E] stroke-[#14635C] dark:stroke-[#78C6B7]"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />

        {/* Arms based on pose */}
        {pose === 'arms-up' || pose === 'side-stretch' ? (
          <>
            <path
              d="M68 78 Q56 46 80 18"
              fill="none"
              className="stroke-[#14635C] dark:stroke-[#78C6B7]"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            <path
              d="M112 78 Q124 46 100 18"
              fill="none"
              className="stroke-[#14635C] dark:stroke-[#78C6B7]"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
          </>
        ) : (
          <>
            <path
              d="M66 78 Q50 100 56 128"
              fill="none"
              className="stroke-[#14635C] dark:stroke-[#78C6B7]"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            <path
              d="M114 78 Q130 100 124 128"
              fill="none"
              className="stroke-[#14635C] dark:stroke-[#78C6B7]"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
          </>
        )}

        {/* Shoulder roll indicator arcs */}
        {pose === 'shoulders' && (
          <>
            <circle
              cx="63"
              cy="76"
              r="11"
              fill="none"
              stroke="#9E6A1C"
              strokeWidth="2"
              strokeDasharray="6 4"
            />
            <circle
              cx="117"
              cy="76"
              r="11"
              fill="none"
              stroke="#9E6A1C"
              strokeWidth="2"
              strokeDasharray="6 4"
            />
          </>
        )}
      </g>
    </svg>
  );
}

export function GentleStretchStudio({defaultChimeEnabled, onComplete}: BodyStudioProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [secLeft, setSecLeft] = useState(GENTLE_STRETCH_STEPS[0].seconds);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);

  const step = GENTLE_STRETCH_STEPS[stepIdx];

  useEffect(() => {
    if (!running || finished) return;
    if (secLeft <= 0) {
      if (stepIdx < GENTLE_STRETCH_STEPS.length - 1) {
        const nextIdx = stepIdx + 1;
        setStepIdx(nextIdx);
        setSecLeft(GENTLE_STRETCH_STEPS[nextIdx].seconds);
        if (defaultChimeEnabled) ambientAudio.playGentleChime(440);
        triggerHaptic('light');
      } else {
        setRunning(false);
        setFinished(true);
        if (defaultChimeEnabled) ambientAudio.playGentleChime(528);
        triggerHaptic('success');
        onComplete(GENTLE_STRETCH_STEPS.reduce((s, x) => s + x.seconds, 0));
      }
      return;
    }
    const t = window.setTimeout(() => setSecLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [running, finished, secLeft, stepIdx, defaultChimeEnabled, onComplete]);

  const skipMove = () => {
    triggerHaptic('light');
    if (stepIdx < GENTLE_STRETCH_STEPS.length - 1) {
      const nextIdx = stepIdx + 1;
      setStepIdx(nextIdx);
      setSecLeft(GENTLE_STRETCH_STEPS[nextIdx].seconds);
    } else {
      setRunning(false);
      setFinished(true);
      onComplete(90);
    }
  };

  const reset = () => {
    setRunning(false);
    setFinished(false);
    setStepIdx(0);
    setSecLeft(GENTLE_STRETCH_STEPS[0].seconds);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2 rounded-2xl bg-[#FBF2E1]/80 dark:bg-[#2A2216] px-3.5 py-2.5 text-[11px] sm:text-xs text-[#7D581F] dark:text-[#E3BE7A]">
        <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
        <span>
          تمام حرکت‌ها باید کاملاً نرم و بی‌فشار باشند. اگر در هر لحظه‌ای درد داشتید، ادامه ندهید.
        </span>
      </div>

      {finished ? (
        <div className="py-8 text-center space-y-4 animate-enter">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-[#E2F1EE] dark:bg-[#1B332E] text-[#14635C] dark:text-[#78C6B7]">
            <CheckCircle2 className="h-9 w-9" />
          </span>
          <h3 className="text-lg font-bold text-[#221F1A] dark:text-[#F4EFE6]">
            کشش ملایم تمام شد
          </h3>
          <p className="text-xs sm:text-sm text-[#5C5347] dark:text-[#B6C2BC] max-w-sm mx-auto">
            شانه‌ها و گردنت کمی آزادتر شده‌اند. یک جرعه آب خنک بنوش.
          </p>
          <button
            type="button"
            onClick={reset}
            className="min-h-[46px] px-6 rounded-2xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-sm font-bold cursor-pointer"
          >
            اجرای دوباره
          </button>
        </div>
      ) : (
        <div className="rounded-3xl bg-[#FAF6F0] dark:bg-[#131C1A] border border-[#E4DACA] dark:border-[#2A3B37] p-5 text-center space-y-3">
          <div className="flex items-center justify-between text-xs text-[#7A6F61] dark:text-[#8B9992] tabular-nums">
            <span>
              حرکت {toPersianDigits(stepIdx + 1)} از {toPersianDigits(GENTLE_STRETCH_STEPS.length)}
            </span>
            <span className="font-bold text-[#14635C] dark:text-[#78C6B7]">
              {toPersianDigits(secLeft)} ثانیه
            </span>
          </div>

          <div className="flex justify-center">
            <StretchPoseSvg pose={step.pose} running={running} />
          </div>

          <h3 className="text-lg font-extrabold text-[#221F1A] dark:text-[#F4EFE6]">
            {step.title}
          </h3>
          <p className="text-sm text-[#5C5347] dark:text-[#B6C2BC] max-w-sm mx-auto leading-relaxed">
            {step.instruction}
          </p>
          <p className="text-[11px] text-[#7A6F61] dark:text-[#8B9992]">{step.tip}</p>

          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setRunning((r) => !r);
              }}
              className="flex-1 min-w-[140px] min-h-[46px] px-5 rounded-2xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              <span>{running ? 'توقف' : 'شروع حرکت'}</span>
            </button>
            <button
              type="button"
              onClick={skipMove}
              className="min-h-[46px] px-3.5 rounded-2xl bg-[#F6E8E5] dark:bg-[#311F1C] text-[#9E473C] dark:text-[#E1988E] text-xs font-bold cursor-pointer"
            >
              درد دارم · رد کردن
            </button>
            <button
              type="button"
              onClick={reset}
              aria-label="بازنشانی"
              className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-2xl bg-[#F2EBE0] dark:bg-[#202D2A] text-[#5C5347] dark:text-[#B6C2BC] cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
