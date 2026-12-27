import {useEffect, useMemo, useRef, useState} from 'react';
import {
  Bell,
  BellOff,
  CheckCircle2,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {ambientAudio} from '../lib/audioEngine';
import {triggerHaptic} from '../lib/eitaaSdk';
import {toPersianDigits} from '../lib/storage';

interface BoxBreathingGuideProps {
  defaultChimeEnabled: boolean;
  onCompleteBreath: () => void;
}

interface BoxPhase {
  key: 'inhale' | 'holdFull' | 'exhale' | 'holdEmpty';
  label: string;
  shortLabel: string;
  instruction: string;
  motivationalCues: string[];
  chimeFreq: number;
  orbScale: number;
  accentHex: string;
}

const BOX_PHASES: BoxPhase[] = [
  {
    key: 'inhale',
    label: 'دم آرام',
    shortLabel: 'دم',
    instruction: 'به‌آرامی از بینی نفس بکش و قفسه‌ی سینه را باز کن',
    motivationalCues: [
      'آرام دم بکش… امن و رها…',
      'نفسی تازه و روشن بگیر…',
      'با آرامش هوا را به درون دعوت کن…',
    ],
    chimeFreq: 396,
    orbScale: 1.15,
    accentHex: '#14635C',
  },
  {
    key: 'holdFull',
    label: 'نگه دار',
    shortLabel: 'مکث پر',
    instruction: 'نفس را بی‌فشار نگه دار؛ شانه‌ها و فک را رها کن',
    motivationalCues: [
      'عالی، آرام نگه دار… همین لحظه کافی است…',
      'در این مکث امن و آرام بمان…',
      'ذهنت آرام‌تر می‌شود، بی‌شتاب نگه دار…',
    ],
    chimeFreq: 528,
    orbScale: 1.15,
    accentHex: '#2E5C8A',
  },
  {
    key: 'exhale',
    label: 'بازدم نرم',
    shortLabel: 'بازدم',
    instruction: 'آرام از دهان بیرون بده و خستگی را رها کن',
    motivationalCues: [
      'آرام بیرون بده… تنش را رها کن…',
      'بسیار خوب، همه‌ی سنگینی را با بازدم بفرست بیرون…',
      'نرم و کامل تخلیه کن… تو در کنترلی…',
    ],
    chimeFreq: 432,
    orbScale: 0.9,
    accentHex: '#9E6A1C',
  },
  {
    key: 'holdEmpty',
    label: 'سکون کوتاه',
    shortLabel: 'مکث خالی',
    instruction: 'یک لحظه در سکون بمان و آماده دم بعدی شو',
    motivationalCues: [
      'در سکون بمان… ذهن صاف و آرام است…',
      'لحظه‌ای آرامش خالص… آفرین…',
      'آماده شو برای یک نفس آرام دیگر…',
    ],
    chimeFreq: 352,
    orbScale: 0.9,
    accentHex: '#6F5888',
  },
];

const RECT_SIZE = 200;
const RECT_OFFSET = 30;
const RECT_RADIUS = 28;
const STRAIGHT = RECT_SIZE - RECT_RADIUS * 2;
const QUARTER_ARC = (Math.PI * RECT_RADIUS) / 2;
const TOTAL_PERIMETER = 4 * STRAIGHT + 4 * QUARTER_ARC;

function getPointOnRoundedSquare(progress01: number): {x: number; y: number} {
  const clamped = ((progress01 % 1) + 1) % 1;
  const sideIdx = Math.min(3, Math.floor(clamped * 4));
  const localT = clamped * 4 - sideIdx;
  const min = RECT_OFFSET;
  const max = RECT_OFFSET + RECT_SIZE;
  const span = RECT_SIZE;

  if (sideIdx === 0) return {x: min + span * localT, y: min};
  if (sideIdx === 1) return {x: max, y: min + span * localT};
  if (sideIdx === 2) return {x: max - span * localT, y: max};
  return {x: min, y: max - span * localT};
}

export function BoxBreathingGuide({
  defaultChimeEnabled,
  onCompleteBreath,
}: BoxBreathingGuideProps) {
  const [secondsPerSide, setSecondsPerSide] = useState(4);
  const [totalCycles, setTotalCycles] = useState(4);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const [currentCycle, setCurrentCycle] = useState(1);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [elapsedMsInPhase, setElapsedMsInPhase] = useState(0);

  // Skip holds toggle for users uncomfortable holding breath
  const [skipHolds, setSkipHolds] = useState(false);

  // Settings panel hidden by default for a calm, distraction-free stage
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Strictly separated audio toggles
  const [voiceGuideEnabled, setVoiceGuideEnabled] = useState(true);
  const [chimeGuideEnabled, setChimeGuideEnabled] = useState(defaultChimeEnabled);
  const [voiceNotice, setVoiceNotice] = useState('');

  const lastSpokenKeyRef = useRef<string>('');
  const phaseStartRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);
  const accumulatedMsRef = useRef<number>(0);

  const activePhases = useMemo(
    () => (skipHolds ? [BOX_PHASES[0], BOX_PHASES[2]] : BOX_PHASES),
    [skipHolds],
  );
  const safePhaseIdx = phaseIdx % activePhases.length;
  const phaseDurationMs = secondsPerSide * 1000;
  const currentPhase = activePhases[safePhaseIdx];
  const secondsLeftInPhase = Math.max(
    1,
    Math.ceil((phaseDurationMs - elapsedMsInPhase) / 1000),
  );

  const overallSideProgress = Math.min(1, elapsedMsInPhase / phaseDurationMs);
  const perimeterProgress = (safePhaseIdx + overallSideProgress) / activePhases.length;
  const dashOffset = TOTAL_PERIMETER * (1 - perimeterProgress);
  const orbPos = useMemo(
    () => getPointOnRoundedSquare(perimeterProgress),
    [perimeterProgress],
  );

  const totalExerciseSeconds = secondsPerSide * activePhases.length * totalCycles;
  const elapsedExerciseSeconds =
    (currentCycle - 1) * secondsPerSide * activePhases.length +
    safePhaseIdx * secondsPerSide +
    Math.floor(elapsedMsInPhase / 1000);
  const remainingTotalSeconds = finished
    ? 0
    : Math.max(0, totalExerciseSeconds - elapsedExerciseSeconds);

  useEffect(() => {
    if (!running || finished) return;
    const transitionKey = `${currentCycle}-${phaseIdx}`;
    if (lastSpokenKeyRef.current === transitionKey) return;
    lastSpokenKeyRef.current = transitionKey;

    if (chimeGuideEnabled) {
      ambientAudio.playGentleChime(currentPhase.chimeFreq);
    }
    if (voiceGuideEnabled) {
      const cue =
        currentPhase.motivationalCues[
          (currentCycle - 1) % currentPhase.motivationalCues.length
        ];
      ambientAudio.speakGuide(cue);
      if (!ambientAudio.hasPersianVoice()) {
        setVoiceNotice(
          'این دستگاه صدای فارسی ندارد؛ می‌توانی از زنگ آرام تغییر مرحله استفاده کنی.',
        );
      } else {
        setVoiceNotice('');
      }
    }
  }, [running, finished, currentCycle, phaseIdx, chimeGuideEnabled, voiceGuideEnabled, currentPhase]);

  useEffect(() => {
    if (!running || finished) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    phaseStartRef.current = performance.now() - accumulatedMsRef.current;

    const tick = (now: number) => {
      const elapsed = now - phaseStartRef.current;
      if (elapsed >= phaseDurationMs) {
        accumulatedMsRef.current = 0;
        setElapsedMsInPhase(0);
        triggerHaptic('light');
        if (safePhaseIdx < activePhases.length - 1) {
          setPhaseIdx(safePhaseIdx + 1);
        } else if (currentCycle < totalCycles) {
          setPhaseIdx(0);
          setCurrentCycle((c) => c + 1);
        } else {
          setRunning(false);
          setFinished(true);
          onCompleteBreath();
          if (chimeGuideEnabled) {
            ambientAudio.playGentleChime(528);
          }
          if (voiceGuideEnabled) {
            ambientAudio.speakGuide('آفرین، تمرین تنفس باکس تمام شد.');
          }
        }
        return;
      }
      accumulatedMsRef.current = elapsed;
      setElapsedMsInPhase(elapsed);
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [
    running,
    finished,
    safePhaseIdx,
    activePhases.length,
    currentCycle,
    totalCycles,
    phaseDurationMs,
    chimeGuideEnabled,
    voiceGuideEnabled,
    onCompleteBreath,
  ]);

  useEffect(() => {
    return () => {
      ambientAudio.stopVoice();
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const handleStartPause = () => {
    triggerHaptic('light');
    if (finished) {
      lastSpokenKeyRef.current = '';
      accumulatedMsRef.current = 0;
      setFinished(false);
      setCurrentCycle(1);
      setPhaseIdx(0);
      setElapsedMsInPhase(0);
      setRunning(true);
      return;
    }
    if (running) {
      setRunning(false);
      ambientAudio.stopVoice();
    } else {
      setRunning(true);
    }
  };

  const handleReset = () => {
    ambientAudio.stopVoice();
    lastSpokenKeyRef.current = '';
    accumulatedMsRef.current = 0;
    setRunning(false);
    setFinished(false);
    setCurrentCycle(1);
    setPhaseIdx(0);
    setElapsedMsInPhase(0);
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${toPersianDigits(String(m).padStart(2, '0'))}:${toPersianDigits(String(s).padStart(2, '0'))}`;
  };

  return (
    <div className="sanctuary-surface rounded-3xl p-4 sm:p-6 flex flex-col items-center">
      {/* Slim Top Utility Row: Progress + Independent Audio Toggles + Collapsible Settings */}
      <div className="w-full flex items-center justify-between gap-2 pb-3 border-b border-[#EDE6DA] dark:border-[#243430]">
        <div className="flex items-center gap-2 text-xs text-[#7A6F61] dark:text-[#8B9992] tabular-nums min-w-0">
          <span className="font-bold text-[#14635C] dark:text-[#78C6B7] whitespace-nowrap">
            دور {toPersianDigits(currentCycle)}/{toPersianDigits(totalCycles)}
          </span>
          <span aria-hidden="true">·</span>
          <span className="whitespace-nowrap">{formatTimer(remainingTotalSeconds)}</span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              const next = !voiceGuideEnabled;
              setVoiceGuideEnabled(next);
              if (!next) ambientAudio.stopVoice();
            }}
            aria-label={voiceGuideEnabled ? 'خاموش کردن صوت راهنما' : 'روشن کردن صوت راهنما'}
            aria-pressed={voiceGuideEnabled}
            className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors cursor-pointer ${
              voiceGuideEnabled
                ? 'bg-[#E2F1EE] dark:bg-[#1B332E] text-[#14635C] dark:text-[#78C6B7]'
                : 'bg-[#F2EBE0] dark:bg-[#202D2A] text-[#7A6F61] dark:text-[#8B9992]'
            }`}
          >
            {voiceGuideEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => setChimeGuideEnabled((v) => !v)}
            aria-label={chimeGuideEnabled ? 'خاموش کردن زنگ تغییر مرحله' : 'روشن کردن زنگ تغییر مرحله'}
            aria-pressed={chimeGuideEnabled}
            className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors cursor-pointer ${
              chimeGuideEnabled
                ? 'bg-[#FBF2E1] dark:bg-[#2B2316] text-[#9E6A1C] dark:text-[#E3BE7A]'
                : 'bg-[#F2EBE0] dark:bg-[#202D2A] text-[#7A6F61] dark:text-[#8B9992]'
            }`}
          >
            {chimeGuideEnabled ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen((v) => !v)}
            aria-label="تنظیمات ریتم و دور"
            aria-expanded={settingsOpen}
            className={`min-h-[36px] px-2.5 sm:px-3 inline-flex items-center gap-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              settingsOpen
                ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                : 'bg-[#F2EBE0] dark:bg-[#202D2A] text-[#5C5347] dark:text-[#B6C2BC]'
            }`}
          >
            {settingsOpen ? <X className="h-3.5 w-3.5" /> : <SlidersHorizontal className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">تنظیمات</span>
            <span className="sm:hidden tabular-nums">{toPersianDigits(secondsPerSide)}×۴</span>
          </button>
        </div>
      </div>

      {/* Collapsible Rhythm & Cycle Settings Drawer (hidden by default to reduce clutter) */}
      {settingsOpen && (
        <div className="w-full mt-3 rounded-2xl bg-[#F2EBE0]/80 dark:bg-[#202D2A] p-3.5 sm:p-4 space-y-3 animate-enter">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <span className="text-xs font-bold text-[#221F1A] dark:text-[#F4EFE6]">
              مدت هر ضلع (ثانیه)
            </span>
            <div className="grid grid-cols-4 gap-1.5">
              {[3, 4, 5, 6].map((sec) => {
                const active = secondsPerSide === sec;
                return (
                  <button
                    key={sec}
                    type="button"
                    disabled={running}
                    onClick={() => {
                      setSecondsPerSide(sec);
                      handleReset();
                    }}
                    className={`min-h-[38px] px-3 rounded-xl text-xs font-bold tabular-nums cursor-pointer disabled:opacity-45 transition-colors ${
                      active
                        ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                        : 'bg-[#FFFDF9] dark:bg-[#182220] text-[#5C5347] dark:text-[#B6C2BC]'
                    }`}
                  >
                    {toPersianDigits(sec)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-2.5 border-t border-[#E4DACA] dark:border-[#2A3B37]">
            <div>
              <p className="text-xs font-bold text-[#221F1A] dark:text-[#F4EFE6]">تعداد دور</p>
              <p className="text-[11px] text-[#7A6F61] dark:text-[#8B9992] tabular-nums">
                زمان کل: {formatTimer(totalExerciseSeconds)}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={running || totalCycles <= 2}
                onClick={() => setTotalCycles((c) => Math.max(2, c - 1))}
                aria-label="کم کردن تعداد دور"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFFDF9] dark:bg-[#182220] text-[#221F1A] dark:text-[#F4EFE6] disabled:opacity-40 cursor-pointer"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-8 text-center text-sm font-bold tabular-nums text-[#14635C] dark:text-[#78C6B7]">
                {toPersianDigits(totalCycles)}
              </span>
              <button
                type="button"
                disabled={running || totalCycles >= 12}
                onClick={() => setTotalCycles((c) => Math.min(12, c + 1))}
                aria-label="زیاد کردن تعداد دور"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFFDF9] dark:bg-[#182220] text-[#221F1A] dark:text-[#F4EFE6] disabled:opacity-40 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-2.5 border-t border-[#E4DACA] dark:border-[#2A3B37]">
            <div>
              <p className="text-xs font-bold text-[#221F1A] dark:text-[#F4EFE6]">حذف مکث‌ها</p>
              <p className="text-[11px] text-[#7A6F61] dark:text-[#8B9992]">
                اگر نگه‌داشتن نفس اذیتت می‌کند، فقط دم و بازدم انجام بده
              </p>
            </div>
            <button
              type="button"
              disabled={running}
              onClick={() => {
                setSkipHolds((v) => !v);
                handleReset();
              }}
              aria-pressed={skipHolds}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer disabled:opacity-45 ${
                skipHolds
                  ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                  : 'bg-[#FFFDF9] dark:bg-[#182220] text-[#5C5347] dark:text-[#B6C2BC]'
              }`}
            >
              {skipHolds ? 'مکث‌ها حذف شد' : 'فعال (با مکث)'}
            </button>
          </div>

          <p className="text-[11px] text-[#7A6F61] dark:text-[#8B9992]">
            صوت راهنما: {voiceGuideEnabled ? 'روشن' : 'خاموش'} · زنگ تغییر مرحله:{' '}
            {chimeGuideEnabled ? 'روشن' : 'خاموش'}
          </p>
        </div>
      )}

      {/* Focused Centerpiece Breathing Stage */}
      <div className="relative w-[224px] h-[224px] sm:w-[258px] sm:h-[258px] flex items-center justify-center my-4 sm:my-5">
        <div
          aria-hidden="true"
          className={`breath-glow-halo absolute inset-3 rounded-full blur-2xl pointer-events-none ${
            !running && !finished ? 'animate-breath-ring' : ''
          }`}
          style={{
            backgroundColor: currentPhase.accentHex,
            opacity: running ? (currentPhase.key === 'inhale' || currentPhase.key === 'holdFull' ? 0.28 : 0.14) : 0.16,
            transform: running ? `scale(${currentPhase.orbScale * 1.12})` : 'scale(0.94)',
            transitionDuration: running ? `${secondsPerSide * 1000}ms` : '650ms',
          }}
        />
        <div
          aria-hidden="true"
          className={`breath-glow-halo absolute inset-7 rounded-full border pointer-events-none ${
            running && (currentPhase.key === 'holdFull' || currentPhase.key === 'holdEmpty')
              ? 'animate-breath-hold'
              : !running && !finished
                ? 'animate-breath-idle'
                : ''
          }`}
          style={{
            borderColor: `${currentPhase.accentHex}38`,
            transform: running ? `scale(${currentPhase.orbScale * 1.06})` : 'scale(0.96)',
            transitionDuration: running ? `${secondsPerSide * 1000}ms` : '650ms',
          }}
        />

        <svg
          viewBox="0 0 260 260"
          className="w-full h-full overflow-visible relative"
          aria-hidden="true"
        >
          <rect
            x={RECT_OFFSET}
            y={RECT_OFFSET}
            width={RECT_SIZE}
            height={RECT_SIZE}
            rx={RECT_RADIUS}
            ry={RECT_RADIUS}
            fill="none"
            stroke="currentColor"
            strokeWidth={7}
            className="text-[#EAE2D6] dark:text-[#23322E]"
          />

          <rect
            x={RECT_OFFSET}
            y={RECT_OFFSET}
            width={RECT_SIZE}
            height={RECT_SIZE}
            rx={RECT_RADIUS}
            ry={RECT_RADIUS}
            fill="none"
            stroke={currentPhase.accentHex}
            strokeWidth={7}
            strokeLinecap="round"
            strokeDasharray={TOTAL_PERIMETER}
            strokeDashoffset={dashOffset}
            className="transition-[stroke] duration-500"
          />

          <circle
            cx={orbPos.x}
            cy={orbPos.y}
            r={running ? 14 : 9}
            fill={currentPhase.accentHex}
            opacity={running ? 0.24 : 0.16}
            className="transition-[r,fill,opacity] duration-500"
          />
          <circle
            cx={orbPos.x}
            cy={orbPos.y}
            r={running ? 7.5 : 6}
            fill={currentPhase.accentHex}
            stroke="#FFFDF9"
            strokeWidth={2.5}
            className="transition-[r,fill] duration-500"
          />
        </svg>

        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div
            className={`breath-orb flex h-32 w-32 sm:h-36 sm:w-36 flex-col items-center justify-center rounded-[28px] bg-[#FAF6F0] dark:bg-[#131C1A] border text-center px-2 ${
              !running && !finished ? 'animate-breath-idle' : ''
            }`}
            style={{
              borderColor: running ? `${currentPhase.accentHex}55` : undefined,
              boxShadow: running
                ? `0 12px 34px -14px ${currentPhase.accentHex}55`
                : '0 8px 24px -18px rgba(20, 99, 92, 0.25)',
              transform: running ? `scale(${currentPhase.orbScale})` : 'scale(1)',
              transitionDuration: running ? `${secondsPerSide * 1000}ms` : '650ms',
            }}
          >
            {finished ? (
              <div className="animate-breath-phase flex flex-col items-center">
                <CheckCircle2 className="h-9 w-9 text-[#14635C] dark:text-[#78C6B7]" />
                <span className="text-sm font-bold text-[#221F1A] dark:text-[#F4EFE6] mt-1.5">
                  تمام شد
                </span>
              </div>
            ) : (
              <div className="flex flex-col items-center">
                <span
                  className="text-4xl font-bold tabular-nums leading-none transition-colors duration-500"
                  style={{color: currentPhase.accentHex}}
                >
                  {toPersianDigits(running ? secondsLeftInPhase : secondsPerSide)}
                </span>
                <span
                  key={currentPhase.key}
                  className="animate-breath-phase text-xs sm:text-sm font-bold text-[#221F1A] dark:text-[#F4EFE6] mt-2"
                >
                  {currentPhase.label}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Compact Phase Progress Indicator */}
      <div className={`grid ${skipHolds ? 'grid-cols-2' : 'grid-cols-4'} gap-1.5 w-full max-w-xs sm:max-w-sm`}>
        {activePhases.map((phase, idx) => {
          const active = running && !finished && safePhaseIdx === idx;
          return (
            <div
              key={phase.key}
              className={`rounded-xl py-1.5 px-1 text-center text-[11px] font-bold transition-all duration-500 whitespace-nowrap ${
                active
                  ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] scale-[1.03]'
                  : 'bg-[#F2EBE0] dark:bg-[#202D2A] text-[#7A6F61] dark:text-[#8B9992] opacity-80'
              }`}
            >
              {phase.shortLabel}
            </div>
          );
        })}
      </div>

      {/* Quick one-tap Skip Holds pill-free toggle */}
      <button
        type="button"
        disabled={running}
        onClick={() => {
          setSkipHolds((v) => !v);
          handleReset();
        }}
        className="mt-2.5 text-[11px] font-semibold text-[#14635C] dark:text-[#78C6B7] underline-offset-4 hover:underline cursor-pointer disabled:opacity-45"
      >
        {skipHolds ? 'بازگشت به ریتم کامل با مکث (۴-۴-۴-۴)' : 'نگه‌داشتن نفس اذیتت می‌کند؟ حذف مکث‌ها'}
      </button>

      {/* One-line serene instruction */}
      <p
        key={finished ? 'done' : currentPhase.key}
        className="animate-breath-phase text-xs sm:text-sm text-[#5C5347] dark:text-[#B6C2BC] text-center max-w-sm mt-3 leading-relaxed"
      >
        {finished
          ? 'آفرین، تمام دورها انجام شد و در سابقه امروز ثبت گردید.'
          : currentPhase.instruction}
      </p>

      {voiceNotice && (
        <p className="text-[11px] text-[#9E6A1C] dark:text-[#E3BE7A] mt-2 text-center">
          {voiceNotice}
        </p>
      )}

      {/* Primary Action Controls */}
      <div className="flex items-center justify-center gap-2.5 mt-4 w-full max-w-xs">
        <button
          type="button"
          onClick={handleStartPause}
          className="flex-1 min-h-[48px] px-6 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-sm font-bold cursor-pointer hover:bg-[#0E4C46] dark:hover:bg-[#94D7CA] transition-colors"
        >
          {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          <span>{running ? 'توقف' : finished ? 'تکرار' : 'شروع تنفس'}</span>
        </button>

        <button
          type="button"
          onClick={handleReset}
          aria-label="شروع از ابتدا"
          className="flex h-[48px] w-[48px] shrink-0 items-center justify-center rounded-2xl bg-[#F2EBE0] dark:bg-[#202D2A] text-[#5C5347] dark:text-[#B6C2BC] cursor-pointer hover:opacity-85 transition-opacity"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
