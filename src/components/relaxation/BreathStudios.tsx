import {useEffect, useRef, useState} from 'react';
import {
  Bell,
  BellOff,
  CheckCircle2,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import {ambientAudio} from '../../lib/audioEngine';
import {triggerHaptic} from '../../lib/eitaaSdk';
import {toPersianDigits} from '../../lib/storage';

interface StudioProps {
  defaultChimeEnabled: boolean;
  onComplete: (durationSec: number) => void;
}

function formatClock(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${toPersianDigits(String(m).padStart(2, '0'))}:${toPersianDigits(String(s).padStart(2, '0'))}`;
}

function easeInOutSine(t: number): number {
  const clamped = Math.min(1, Math.max(0, t));
  return 0.5 - 0.5 * Math.cos(Math.PI * clamped);
}

/**
 * 1. Diaphragmatic / Belly Breathing (حدود ۵ دقیقه)
 * 4s inhale (belly rises) -> 6s slow exhale
 */
export function BellyBreathingStudio({defaultChimeEnabled, onComplete}: StudioProps) {
  const [targetMinutes, setTargetMinutes] = useState<2 | 3 | 5>(5);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const [chimeOn, setChimeOn] = useState(defaultChimeEnabled);
  const [phase, setPhase] = useState<'inhale' | 'exhale'>('inhale');
  const [phaseElapsed, setPhaseElapsed] = useState(0);
  const [totalElapsed, setTotalElapsed] = useState(0);

  const totalTargetSec = targetMinutes * 60;
  const totalCycles = Math.round(totalTargetSec / 10);
  const currentCycle = Math.min(totalCycles, Math.floor(totalElapsed / 10) + 1);
  const phaseDuration = phase === 'inhale' ? 4 : 6;
  const phaseSecLeft = Math.max(1, Math.ceil(phaseDuration - phaseElapsed));
  const progress01 = Math.min(1, totalElapsed / totalTargetSec);

  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);
  const prevPhaseRef = useRef<'inhale' | 'exhale'>('inhale');

  useEffect(() => {
    if (!running || finished) {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      return;
    }

    lastTimeRef.current = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.12, (now - lastTimeRef.current) / 1000);
      lastTimeRef.current = now;

      setTotalElapsed((prev) => {
        const next = prev + dt;
        if (next >= totalTargetSec) {
          setRunning(false);
          setFinished(true);
          if (chimeOn) ambientAudio.playGentleChime(528);
          triggerHaptic('success');
          onComplete(totalTargetSec);
          return totalTargetSec;
        }
        const cyclePos = next % 10;
        const nextPhase: 'inhale' | 'exhale' = cyclePos < 4 ? 'inhale' : 'exhale';
        setPhase(nextPhase);
        setPhaseElapsed(nextPhase === 'inhale' ? cyclePos : cyclePos - 4);
        if (nextPhase !== prevPhaseRef.current) {
          prevPhaseRef.current = nextPhase;
          if (chimeOn) ambientAudio.playGentleChime(nextPhase === 'inhale' ? 440 : 352);
          triggerHaptic('light');
        }
        return next;
      });

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [running, finished, totalTargetSec, chimeOn, onComplete]);

  const inhaleProgress =
    phase === 'inhale'
      ? easeInOutSine(phaseElapsed / 4)
      : 1 - easeInOutSine(phaseElapsed / 6);
  const smoothBellyScale = running ? 0.78 + inhaleProgress * 0.44 : 0.9;
  const ringRadius = 92;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc * (1 - progress01);

  const handleReset = () => {
    setRunning(false);
    setFinished(false);
    setTotalElapsed(0);
    setPhaseElapsed(0);
    setPhase('inhale');
    prevPhaseRef.current = 'inhale';
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EDE6DA] dark:border-[#243430]">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F2EBE0] dark:bg-[#1C2825]">
          {([2, 3, 5] as const).map((m) => (
            <button
              key={m}
              type="button"
              disabled={running}
              onClick={() => {
                setTargetMinutes(m);
                handleReset();
              }}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-bold tabular-nums cursor-pointer disabled:opacity-50 ${
                targetMinutes === m
                  ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                  : 'text-[#5C5347] dark:text-[#A4B3AE]'
              }`}
            >
              {toPersianDigits(m)} دقیقه
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setChimeOn((v) => !v)}
          aria-label={chimeOn ? 'خاموش کردن زنگ آرام' : 'روشن کردن زنگ آرام'}
          className={`flex h-10 w-10 items-center justify-center rounded-xl cursor-pointer ${
            chimeOn
              ? 'bg-[#FBF2E1] dark:bg-[#2B2316] text-[#9E6A1C] dark:text-[#E3BE7A]'
              : 'bg-[#F2EBE0] dark:bg-[#202D2A] text-[#7A6F61] dark:text-[#8B9992]'
          }`}
        >
          {chimeOn ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
        </button>
      </div>

      {/* Animated Diaphragm / Belly Visualizer */}
      <div className="flex flex-col items-center text-center py-2">
        <div className="relative h-56 w-56 sm:h-64 sm:w-64 flex items-center justify-center">
          <svg viewBox="0 0 220 220" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden="true">
            <circle
              cx="110"
              cy="110"
              r={ringRadius}
              fill="none"
              stroke="currentColor"
              strokeWidth="5"
              className="text-[#EAE2D6] dark:text-[#23322E]"
            />
            <circle
              cx="110"
              cy="110"
              r={ringRadius}
              fill="none"
              stroke="currentColor"
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray={ringCirc}
              strokeDashoffset={ringOffset}
              className="text-[#14635C] dark:text-[#78C6B7]"
            />
          </svg>

          {/* Soft Outer Breath Wave */}
          <div
            aria-hidden="true"
            className={`absolute h-44 w-44 rounded-full bg-[#14635C]/10 dark:bg-[#78C6B7]/12 blur-md ${
              !running && !finished ? 'animate-breath-ring' : ''
            }`}
            style={{
              transform: `scale(${smoothBellyScale * 1.18})`,
              opacity: running ? 0.55 + inhaleProgress * 0.4 : 0.5,
              transition: running ? 'none' : 'transform 650ms var(--ease-breath), opacity 650ms var(--ease-breath)',
            }}
          />
          <div
            aria-hidden="true"
            className="absolute h-40 w-40 rounded-full border border-[#14635C]/20 dark:border-[#78C6B7]/22"
            style={{
              transform: `scale(${smoothBellyScale * 1.1})`,
              opacity: running ? 0.35 + inhaleProgress * 0.45 : 0.3,
              transition: running ? 'none' : 'transform 650ms var(--ease-breath), opacity 650ms var(--ease-breath)',
            }}
          />

          {/* Belly Rise Dome */}
          <div
            className={`relative h-32 w-32 rounded-full bg-[#E2F1EE] dark:bg-[#1B332E] border border-[#14635C]/25 dark:border-[#78C6B7]/30 flex flex-col items-center justify-center ${
              !running && !finished ? 'animate-breath-idle' : ''
            }`}
            style={{
              transform: `scale(${smoothBellyScale})`,
              boxShadow: running
                ? `0 14px 36px -14px rgba(20, 99, 92, ${(0.2 + inhaleProgress * 0.25).toFixed(2)})`
                : '0 10px 26px -16px rgba(20, 99, 92, 0.22)',
              transition: running ? 'none' : 'transform 650ms var(--ease-breath), box-shadow 650ms var(--ease-breath)',
            }}
          >
            {finished ? (
              <div className="animate-breath-phase flex flex-col items-center">
                <CheckCircle2 className="h-9 w-9 text-[#14635C] dark:text-[#78C6B7]" />
                <span className="text-xs font-bold text-[#221F1A] dark:text-[#F4EFE6] mt-1">
                  تمام شد
                </span>
              </div>
            ) : (
              <>
                <span className="text-4xl font-bold tabular-nums text-[#14635C] dark:text-[#78C6B7] leading-none">
                  {toPersianDigits(running ? phaseSecLeft : 4)}
                </span>
                <span
                  key={phase}
                  className="animate-breath-phase text-xs font-bold text-[#221F1A] dark:text-[#F4EFE6] mt-1.5"
                >
                  {phase === 'inhale' ? 'دم از بینی' : 'بازدم آرام'}
                </span>
              </>
            )}
          </div>
        </div>

        <p className="text-xs text-[#7A6F61] dark:text-[#8B9992] tabular-nums">
          دور {toPersianDigits(currentCycle)} از {toPersianDigits(totalCycles)} · باقی‌مانده{' '}
          {formatClock(totalTargetSec - totalElapsed)}
        </p>

        <p
          key={finished ? 'belly-done' : phase}
          className="animate-breath-phase text-sm font-semibold text-[#221F1A] dark:text-[#F4EFE6] mt-2.5 max-w-sm leading-relaxed"
        >
          {finished
            ? 'آفرین، تنفس شکمی تمام شد. یک لحظه سبکی شکم و شانه‌ها را حس کن.'
            : phase === 'inhale'
              ? 'یک دست روی شکم بگذار؛ ۴ ثانیه آرام از بینی دم بگیر تا شکم بالا بیاید.'
              : '۶ ثانیه آهسته و نرم از دهان بازدم کن و بگذار شکم آرام پایین برود.'}
        </p>

        <div className="mt-4 flex items-center gap-2 rounded-2xl bg-[#FBF2E1]/80 dark:bg-[#2A2216] px-3.5 py-2.5 text-[11px] sm:text-xs text-[#7D581F] dark:text-[#E3BE7A] max-w-md text-right">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>اگر دچار سرگیجه یا ناراحتی شدید، توقف کنید و به تنفس عادی برگردید.</span>
        </div>

        <div className="flex items-center gap-2.5 mt-4 w-full max-w-xs">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              if (finished) {
                handleReset();
                setRunning(true);
                if (chimeOn) ambientAudio.playGentleChime(440);
                return;
              }
              if (!running && totalElapsed === 0 && chimeOn) {
                ambientAudio.playGentleChime(440);
              }
              setRunning((r) => !r);
            }}
            className="flex-1 min-h-[48px] px-5 rounded-2xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            <span>{running ? 'توقف' : finished ? 'تکرار' : 'شروع تنفس شکمی'}</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            aria-label="بازنشانی"
            className="flex h-[48px] w-[48px] shrink-0 items-center justify-center rounded-2xl bg-[#F2EBE0] dark:bg-[#202D2A] text-[#5C5347] dark:text-[#B6C2BC] cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * 2. Double Inhale / Physiological Sigh (آه دوتایی)
 * Deep nasal inhale (3s) -> short top-up inhale (1.5s) -> long slow mouth exhale (6.5s)
 */
const SIGH_CYCLE_SEC = 11;

export function DoubleSighStudio({defaultChimeEnabled, onComplete}: StudioProps) {
  const [rounds, setRounds] = useState<2 | 3 | 5>(3);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const [chimeOn, setChimeOn] = useState(defaultChimeEnabled);
  const [elapsed, setElapsed] = useState(0);

  const totalSec = rounds * SIGH_CYCLE_SEC;
  const currentRound = Math.min(rounds, Math.floor(elapsed / SIGH_CYCLE_SEC) + 1);
  const pos = elapsed % SIGH_CYCLE_SEC;

  const phaseKey: 'in1' | 'in2' | 'exhale' =
    pos < 3 ? 'in1' : pos < 4.5 ? 'in2' : 'exhale';

  const rafRef = useRef<number | null>(null);
  const lastRef = useRef<number>(0);
  const prevPhaseRef = useRef<string>('in1');

  useEffect(() => {
    if (!running || finished) {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      return;
    }

    lastRef.current = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.12, (now - lastRef.current) / 1000);
      lastRef.current = now;

      setElapsed((prev) => {
        const next = prev + dt;
        if (next >= totalSec) {
          setRunning(false);
          setFinished(true);
          if (chimeOn) ambientAudio.playGentleChime(528);
          triggerHaptic('success');
          onComplete(totalSec);
          return totalSec;
        }
        const p = next % SIGH_CYCLE_SEC;
        const pk = p < 3 ? 'in1' : p < 4.5 ? 'in2' : 'exhale';
        if (pk !== prevPhaseRef.current) {
          prevPhaseRef.current = pk;
          if (chimeOn) {
            ambientAudio.playGentleChime(pk === 'in1' ? 420 : pk === 'in2' ? 520 : 340);
          }
          triggerHaptic('light');
        }
        return next;
      });

      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [running, finished, totalSec, chimeOn, onComplete]);

  let fillLevel = 0.25;
  if (running) {
    if (pos < 3) fillLevel = 0.25 + easeInOutSine(pos / 3) * 0.55; // organic rise to 0.8
    else if (pos < 4.5) fillLevel = 0.8 + easeInOutSine((pos - 3) / 1.5) * 0.28; // soft top-up crest to 1.08
    else fillLevel = 1.08 - easeInOutSine((pos - 4.5) / 6.5) * 0.83; // long silky exhale release
  }

  const label = finished
    ? 'تمام شد'
    : phaseKey === 'in1'
      ? 'دم اول از بینی'
      : phaseKey === 'in2'
        ? 'یک دم کوتاه اضافه!'
        : 'بازدم طولانی و نرم';

  const cue = finished
    ? 'دو سه بار آه دوتایی فشار سیستم عصبی را فوراً پایین می‌آورد.'
    : phaseKey === 'in1'
      ? 'از بینی آرام و عمیق ریه‌ها را پر کن.'
      : phaseKey === 'in2'
        ? 'در اوج دم، یک نفس کوتاه دیگر از بینی روی آن اضافه کن.'
        : 'حالا آهسته و بسیار طولانی از دهان بیرون بده و شانه‌ها را بینداز.';

  const reset = () => {
    setRunning(false);
    setFinished(false);
    setElapsed(0);
    prevPhaseRef.current = 'in1';
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EDE6DA] dark:border-[#243430]">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F2EBE0] dark:bg-[#1C2825]">
          {([2, 3, 5] as const).map((r) => (
            <button
              key={r}
              type="button"
              disabled={running}
              onClick={() => {
                setRounds(r);
                reset();
              }}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-bold tabular-nums cursor-pointer disabled:opacity-50 ${
                rounds === r
                  ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                  : 'text-[#5C5347] dark:text-[#A4B3AE]'
              }`}
            >
              {toPersianDigits(r)} دور
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setChimeOn((v) => !v)}
          aria-label="زنگ راهنما"
          className={`flex h-10 w-10 items-center justify-center rounded-xl cursor-pointer ${
            chimeOn
              ? 'bg-[#FBF2E1] dark:bg-[#2B2316] text-[#9E6A1C] dark:text-[#E3BE7A]'
              : 'bg-[#F2EBE0] dark:bg-[#202D2A] text-[#7A6F61] dark:text-[#8B9992]'
          }`}
        >
          {chimeOn ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
        </button>
      </div>

      {/* Double-wave animated orb */}
      <div className="flex flex-col items-center text-center py-2">
        <div className="relative h-56 w-56 flex items-center justify-center">
          {/* Outer double-crest soft glow & halo */}
          <div
            aria-hidden="true"
            className={`absolute h-44 w-44 rounded-full blur-xl transition-colors duration-700 ${
              phaseKey === 'in2' && running
                ? 'bg-[#9E6A1C]/20 dark:bg-[#E3BE7A]/22'
                : 'bg-[#14635C]/15 dark:bg-[#78C6B7]/16'
            } ${!running && !finished ? 'animate-breath-ring' : ''}`}
            style={{
              transform: `scale(${0.78 + fillLevel * 0.46})`,
              opacity: running ? (phaseKey === 'in2' ? 0.95 : 0.65) : 0.45,
              transition: running ? 'background-color 700ms ease, opacity 500ms ease' : 'transform 650ms var(--ease-breath), opacity 650ms ease',
            }}
          />
          <div
            aria-hidden="true"
            className={`absolute h-44 w-44 rounded-full border-2 transition-colors duration-700 ${
              phaseKey === 'in2' && running
                ? 'border-[#9E6A1C]/35 dark:border-[#E3BE7A]/40'
                : 'border-[#14635C]/25 dark:border-[#78C6B7]/25'
            }`}
            style={{
              transform: `scale(${0.75 + fillLevel * 0.42})`,
              opacity: phaseKey === 'in2' && running ? 0.95 : 0.45,
              transition: running ? 'border-color 700ms ease, opacity 500ms ease' : 'transform 650ms var(--ease-breath), opacity 650ms ease',
            }}
          />
          <div
            className={`relative h-36 w-36 rounded-full flex flex-col items-center justify-center border transition-[background-color,border-color,box-shadow] duration-700 ${
              phaseKey === 'in2' && running
                ? 'bg-[#FBF2E1] dark:bg-[#2E2416] border-[#9E6A1C]/40 dark:border-[#E3BE7A]/40'
                : 'bg-[#E2F1EE] dark:bg-[#1B332E] border-[#14635C]/25 dark:border-[#78C6B7]/30'
            } ${!running && !finished ? 'animate-breath-idle' : ''}`}
            style={{
              transform: `scale(${0.76 + fillLevel * 0.36})`,
              boxShadow: running
                ? phaseKey === 'in2'
                  ? '0 14px 38px -12px rgba(158, 106, 28, 0.34)'
                  : `0 12px 34px -14px rgba(20, 99, 92, ${(0.18 + fillLevel * 0.2).toFixed(2)})`
                : '0 10px 26px -16px rgba(20, 99, 92, 0.2)',
              transition: running ? 'background-color 700ms ease, border-color 700ms ease, box-shadow 500ms ease' : 'transform 650ms var(--ease-breath)',
            }}
          >
            {finished ? (
              <CheckCircle2 className="animate-breath-phase h-9 w-9 text-[#14635C] dark:text-[#78C6B7]" />
            ) : (
              <div key={phaseKey} className="animate-breath-phase flex flex-col items-center">
                <span className="text-xs font-bold text-[#7A6F61] dark:text-[#8B9992] tabular-nums">
                  {phaseKey === 'in1' ? 'گام ۱' : phaseKey === 'in2' ? 'گام ۲' : 'بازدم'}
                </span>
                <span className="text-base font-extrabold text-[#221F1A] dark:text-[#F4EFE6] mt-1 px-2 leading-tight">
                  {phaseKey === 'in1' ? 'دم عمیق' : phaseKey === 'in2' ? '+ دم کوتاه' : 'رها کن…'}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* 3-phase visual bar */}
        <div className="grid grid-cols-3 gap-1.5 w-full max-w-xs mt-1">
          {[
            {id: 'in1', label: 'دم اول (۳ ثانیه)'},
            {id: 'in2', label: 'دم اضافه (۱.۵ ث)'},
            {id: 'exhale', label: 'بازدم بلند (۶.۵ ث)'},
          ].map((seg) => (
            <div
              key={seg.id}
              className={`rounded-xl py-2 px-1 text-[11px] font-bold transition-all duration-500 ${
                running && phaseKey === seg.id
                  ? seg.id === 'in2'
                    ? 'bg-[#9E6A1C] dark:bg-[#E3BE7A] text-white dark:text-[#1D160B] scale-[1.03]'
                    : 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] scale-[1.03]'
                  : 'bg-[#F2EBE0] dark:bg-[#202D2A] text-[#7A6F61] dark:text-[#8B9992] opacity-80'
              }`}
            >
              {seg.label}
            </div>
          ))}
        </div>

        <p className="text-xs text-[#7A6F61] dark:text-[#8B9992] tabular-nums mt-3">
          دور {toPersianDigits(currentRound)} از {toPersianDigits(rounds)} · {label}
        </p>
        <p
          key={finished ? 'sigh-done' : phaseKey}
          className="animate-breath-phase text-sm font-semibold text-[#221F1A] dark:text-[#F4EFE6] mt-1.5 max-w-sm leading-relaxed"
        >
          {cue}
        </p>

        <div className="flex items-center gap-2.5 mt-4 w-full max-w-xs">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              if (finished) {
                reset();
                setRunning(true);
                if (chimeOn) ambientAudio.playGentleChime(420);
                return;
              }
              if (!running && elapsed === 0 && chimeOn) {
                ambientAudio.playGentleChime(420);
              }
              setRunning((r) => !r);
            }}
            className="flex-1 min-h-[48px] px-5 rounded-2xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            <span>{running ? 'توقف' : finished ? 'تکرار' : 'شروع آه دوتایی'}</span>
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
    </div>
  );
}
