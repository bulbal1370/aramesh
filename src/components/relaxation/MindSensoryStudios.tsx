import {useEffect, useState} from 'react';
import {
  Check,
  CheckCircle2,
  Cloud,
  Eye,
  Hand,
  Heart,
  Pause,
  Play,
  RotateCcw,
  Save,
  Volume2,
  Wind,
} from 'lucide-react';
import {
  GROUNDING_STEPS_DETAILED,
  SAFE_PLACE_SCENES,
} from '../../data/relaxationCatalog';
import {ambientAudio} from '../../lib/audioEngine';
import {triggerHaptic} from '../../lib/eitaaSdk';
import {loadCustomSafePlace, saveCustomSafePlace, type CustomSafePlace} from '../../lib/relaxationStore';
import {createId, toPersianDigits} from '../../lib/storage';
import type {SoundTrackId} from '../../types';

function formatClock(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${toPersianDigits(String(m).padStart(2, '0'))}:${toPersianDigits(String(s).padStart(2, '0'))}`;
}

/**
 * 2. Enhanced 5-4-3-2-1 Sensory Grounding Studio
 */
export function Grounding54321Studio({
  defaultChimeEnabled,
  onComplete,
}: {
  defaultChimeEnabled: boolean;
  onComplete: (durationSec: number) => void;
}) {
  const [stepIdx, setStepIdx] = useState(0);
  const [counts, setCounts] = useState<number[]>([0, 0, 0, 0, 0]);
  const [notes, setNotes] = useState<string[]>(['', '', '', '', '']);
  const [finished, setFinished] = useState(false);
  const [startedAt] = useState(() => Date.now());

  const step = GROUNDING_STEPS_DETAILED[stepIdx];
  const currentChecked = counts[stepIdx];
  const totalSlots = GROUNDING_STEPS_DETAILED.reduce((s, x) => s + x.count, 0);
  const totalChecked = counts.reduce((s, x) => s + x, 0);
  const overallProgress = totalChecked / totalSlots;

  const handleTapSlot = (slotNumber: number) => {
    triggerHaptic('light');
    setCounts((prev) => {
      const next = [...prev];
      const nextVal = slotNumber === next[stepIdx] ? slotNumber - 1 : slotNumber;
      next[stepIdx] = nextVal;

      if (nextVal === step.count) {
        if (defaultChimeEnabled) ambientAudio.playGentleChime(440 + stepIdx * 28);
        if (stepIdx < GROUNDING_STEPS_DETAILED.length - 1) {
          window.setTimeout(() => setStepIdx((i) => Math.min(4, i + 1)), 380);
        } else {
          setFinished(true);
          triggerHaptic('success');
          if (defaultChimeEnabled) ambientAudio.playGentleChime(528);
          onComplete(Math.max(30, Math.round((Date.now() - startedAt) / 1000)));
        }
      }
      return next;
    });
  };

  const resetAll = () => {
    setStepIdx(0);
    setCounts([0, 0, 0, 0, 0]);
    setNotes(['', '', '', '', '']);
    setFinished(false);
  };

  if (finished) {
    return (
      <div className="py-6 text-center space-y-4 animate-enter">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-[#E2F1EE] dark:bg-[#1B332E] text-[#14635C] dark:text-[#78C6B7]">
          <CheckCircle2 className="h-9 w-9" />
        </span>
        <div className="space-y-1.5">
          <h3 className="text-lg font-bold text-[#221F1A] dark:text-[#F4EFE6]">
            برگشتی به همین لحظه
          </h3>
          <p className="text-xs sm:text-sm text-[#5C5347] dark:text-[#B6C2BC] max-w-sm mx-auto leading-relaxed">
            پنج حست را بیدار کردی. یک نفس آرام بکش و امنیت این لحظه را با خودت نگه دار.
          </p>
        </div>

        <div className="text-right space-y-1.5 max-w-sm mx-auto pt-2">
          {GROUNDING_STEPS_DETAILED.map((s, idx) =>
            notes[idx].trim() ? (
              <div
                key={s.key}
                className="flex items-start gap-2 rounded-xl bg-[#F2EBE0]/65 dark:bg-[#1C2825] px-3 py-2 text-xs"
              >
                <span className="font-bold text-[#14635C] dark:text-[#78C6B7] shrink-0">
                  {s.sense}:
                </span>
                <span className="text-[#221F1A] dark:text-[#F4EFE6]">{notes[idx]}</span>
              </div>
            ) : null,
          )}
        </div>

        <button
          type="button"
          onClick={resetAll}
          className="min-h-[46px] px-6 rounded-2xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
        >
          <RotateCcw className="h-4 w-4" />
          <span>انجام دوباره</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* 5-step interactive progress strip */}
      <div className="space-y-2">
        <div className="grid grid-cols-5 gap-1.5">
          {GROUNDING_STEPS_DETAILED.map((s, idx) => {
            const done = counts[idx] >= s.count;
            const active = idx === stepIdx;
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => setStepIdx(idx)}
                className={`min-h-[44px] rounded-xl flex flex-col items-center justify-center transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                    : done
                      ? 'bg-[#E2F1EE] dark:bg-[#1B332E] text-[#14635C] dark:text-[#78C6B7]'
                      : 'bg-[#F2EBE0] dark:bg-[#202D2A] text-[#7A6F61] dark:text-[#8B9992]'
                }`}
              >
                <span className="text-sm font-bold tabular-nums leading-none">
                  {done ? <Check className="h-4 w-4" /> : toPersianDigits(s.count)}
                </span>
                <span className="text-[10px] font-semibold mt-0.5">{s.sense}</span>
              </button>
            );
          })}
        </div>
        <div className="h-1.5 rounded-full bg-[#F2EBE0] dark:bg-[#202D2A] overflow-hidden">
          <div
            className="h-full rounded-full bg-[#14635C] dark:bg-[#78C6B7] transition-all duration-300"
            style={{width: `${overallProgress * 100}%`}}
          />
        </div>
      </div>

      {/* Active sensory stage */}
      <div key={step.key} className="rounded-3xl bg-[#FAF6F0] dark:bg-[#131C1A] border border-[#E4DACA] dark:border-[#2A3B37] p-5 space-y-4 animate-enter text-center">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[#14635C] dark:text-[#78C6B7] tabular-nums">
            {toPersianDigits(step.count)} مورد · {step.sense}
          </p>
          <h3 className="text-lg font-extrabold text-[#221F1A] dark:text-[#F4EFE6]">
            {step.title}
          </h3>
          <p className="text-xs sm:text-sm text-[#5C5347] dark:text-[#B6C2BC] max-w-sm mx-auto leading-relaxed">
            {step.hint}
          </p>
        </div>

        {/* Tactile tap-to-count buttons */}
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
          {Array.from({length: step.count}, (_, i) => i + 1).map((n) => {
            const checked = currentChecked >= n;
            return (
              <button
                key={n}
                type="button"
                onClick={() => handleTapSlot(n)}
                className={`h-14 w-14 rounded-2xl border-2 text-base font-bold tabular-nums flex items-center justify-center cursor-pointer transition-transform active:scale-95 ${
                  checked
                    ? 'bg-[#14635C] dark:bg-[#78C6B7] border-transparent text-white dark:text-[#101716]'
                    : 'bg-white dark:bg-[#182220] border-[#D8CBB6] dark:border-[#2E423D] text-[#14635C] dark:text-[#78C6B7]'
                }`}
              >
                {checked ? <Check className="h-6 w-6" /> : toPersianDigits(n)}
              </button>
            );
          })}
        </div>
        <p className="text-[11px] text-[#7A6F61] dark:text-[#8B9992]">
          هر موردی را که پیدا کردی لمس کن تا به مرحله‌ی بعد بروی
        </p>

        <input
          type="text"
          value={notes[stepIdx]}
          onChange={(e) => {
            const v = e.target.value;
            setNotes((prev) => {
              const next = [...prev];
              next[stepIdx] = v;
              return next;
            });
          }}
          placeholder={`${step.placeholder} (اختیاری)`}
          className="w-full min-h-[44px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-white dark:bg-[#101716] px-3.5 text-xs sm:text-sm text-[#221F1A] dark:text-[#F4EFE6]"
        />
      </div>

      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          disabled={stepIdx === 0}
          onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
          className="min-h-[44px] px-4 rounded-xl bg-[#F2EBE0] dark:bg-[#202D2A] text-xs font-bold text-[#5C5347] dark:text-[#B6C2BC] cursor-pointer disabled:opacity-40"
        >
          مرحله قبل
        </button>
        <button
          type="button"
          onClick={resetAll}
          className="text-xs font-semibold text-[#7A6F61] dark:text-[#8B9992] cursor-pointer"
        >
          شروع از اول
        </button>
        <button
          type="button"
          onClick={() => {
            if (stepIdx < 4) setStepIdx((i) => i + 1);
            else {
              setFinished(true);
              triggerHaptic('success');
              onComplete(Math.max(30, Math.round((Date.now() - startedAt) / 1000)));
            }
          }}
          className="min-h-[44px] px-5 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-xs font-bold cursor-pointer"
        >
          {stepIdx < 4 ? 'مرحله بعد' : 'پایان تمرین'}
        </button>
      </div>
    </div>
  );
}

/**
 * 4. Observing Thoughts Like Passing Clouds (مشاهده‌ی افکار - ۵ دقیقه)
 */
interface ReleasedCloud {
  id: string;
  label: string;
  topPct: number;
}

export function ThoughtCloudsStudio({
  defaultChimeEnabled,
  onComplete,
}: {
  defaultChimeEnabled: boolean;
  onComplete: (durationSec: number) => void;
}) {
  const [minutes, setMinutes] = useState<3 | 5 | 8>(5);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const [secLeft, setSecLeft] = useState(300);
  const [thoughtDraft, setThoughtDraft] = useState('');
  const [releasedClouds, setReleasedClouds] = useState<ReleasedCloud[]>([]);
  const [thoughtCount, setThoughtCount] = useState(0);

  const totalSec = minutes * 60;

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
    const t = window.setTimeout(() => setSecLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [running, finished, secLeft, defaultChimeEnabled, totalSec, onComplete]);

  const releaseThought = () => {
    triggerHaptic('soft');
    const id = createId('cld');
    const label = thoughtDraft.trim() || 'یک فکر گذرا';
    const topPct = 18 + Math.random() * 44;
    setReleasedClouds((prev) => [...prev, {id, label, topPct}]);
    setThoughtCount((c) => c + 1);
    setThoughtDraft('');
    if (!running && !finished) setRunning(true);
    window.setTimeout(() => {
      setReleasedClouds((prev) => prev.filter((c) => c.id !== id));
    }, 7600);
  };

  const reset = () => {
    setRunning(false);
    setFinished(false);
    setSecLeft(minutes * 60);
    setThoughtCount(0);
    setReleasedClouds([]);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EDE6DA] dark:border-[#243430]">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F2EBE0] dark:bg-[#1C2825]">
          {([3, 5, 8] as const).map((m) => (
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

      {/* Animated drifting sky canvas */}
      <div className="relative h-56 sm:h-64 rounded-3xl overflow-hidden bg-gradient-to-b from-[#DCECEF] via-[#ECF3F0] to-[#F7F3EB] dark:from-[#12252A] dark:via-[#172B2B] dark:to-[#131C1A] border border-[#CFE0DF] dark:border-[#253B39] flex flex-col items-center justify-center p-4 text-center">
        {/* Ambient drifting background clouds */}
        <Cloud
          aria-hidden="true"
          className="absolute top-6 right-8 h-10 w-10 text-white/60 dark:text-white/10 animate-relax-cloud"
        />
        <Cloud
          aria-hidden="true"
          className="absolute bottom-8 left-10 h-14 w-14 text-white/50 dark:text-white/10 animate-relax-sway"
        />

        {/* User-released drifting thought clouds */}
        {releasedClouds.map((cloud) => (
          <div
            key={cloud.id}
            style={{top: `${cloud.topPct}%`}}
            className="pointer-events-none absolute right-6 max-w-[180px] rounded-full bg-white/90 dark:bg-[#233834]/90 text-[#14534A] dark:text-[#A8DFD4] px-4 py-2 text-xs font-semibold shadow-sm backdrop-blur-xs flex items-center gap-1.5 animate-relax-float-away"
          >
            <Cloud className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{cloud.label}</span>
          </div>
        ))}

        {/* Steady Breath Anchor in center */}
        <div
          className={`relative z-10 h-28 w-28 rounded-full bg-[#14635C]/12 dark:bg-[#78C6B7]/14 border border-[#14635C]/25 dark:border-[#78C6B7]/30 flex flex-col items-center justify-center ${
            running ? 'animate-relax-wave' : ''
          }`}
        >
          {finished ? (
            <CheckCircle2 className="h-8 w-8 text-[#14635C] dark:text-[#78C6B7]" />
          ) : (
            <Wind className="h-7 w-7 text-[#14635C] dark:text-[#78C6B7]" />
          )}
          <span className="text-[11px] font-bold text-[#14534A] dark:text-[#A8DFD4] mt-1.5">
            {finished ? 'آفرین' : 'برگرد به نفس'}
          </span>
        </div>

        <p className="relative z-10 text-xs text-[#3C504D] dark:text-[#BDD0CC] mt-3 max-w-xs leading-relaxed">
          {finished
            ? `تمرین تمام شد. ${toPersianDigits(thoughtCount)} فکر را مثل ابر رها کردی — پرت شدن حواس کاملاً طبیعی است.`
            : 'چشم‌ها را آرام ببند؛ هر فکری آمد، آن را مثل ابری در حال عبور ببین و دوباره به نفس برگرد.'}
        </p>
      </div>

      {/* Tap to release thought input */}
      <div className="flex gap-2">
        <input
          type="text"
          value={thoughtDraft}
          onChange={(e) => setThoughtDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              releaseThought();
            }
          }}
          placeholder="نام کوتاه فکر (اختیاری)..."
          maxLength={40}
          className="flex-1 min-h-[46px] rounded-2xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#101716] px-3.5 text-sm text-[#221F1A] dark:text-[#F4EFE6]"
        />
        <button
          type="button"
          onClick={releaseThought}
          className="min-h-[46px] px-4 rounded-2xl bg-[#E2F1EE] dark:bg-[#1B332E] text-[#14635C] dark:text-[#78C6B7] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
        >
          <Cloud className="h-4 w-4" />
          <span>رهایش کن</span>
        </button>
      </div>

      <div className="flex items-center justify-between text-xs text-[#7A6F61] dark:text-[#8B9992] tabular-nums">
        <span>افکار رهاشده در این نشست: {toPersianDigits(thoughtCount)}</span>
        <span>پرت شدن حواس طبیعی است</span>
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
          <span>{running ? 'توقف' : finished ? 'تکرار' : 'شروع مشاهده افکار'}</span>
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
 * 4. Safe Place Visualization Studio (تصویرسازی مکان امن)
 */
export function SafePlaceStudio({
  onApplyMix,
  onComplete,
}: {
  onApplyMix: (volumes: Partial<Record<SoundTrackId, number>>) => void;
  onComplete: (durationSec: number) => void;
}) {
  const [sceneId, setSceneId] = useState(SAFE_PLACE_SCENES[0].id);
  const [customMode, setCustomMode] = useState(false);
  const [custom, setCustom] = useState<CustomSafePlace>(loadCustomSafePlace);
  const [savedNotice, setSavedNotice] = useState(false);
  const [activeSense, setActiveSense] = useState<'sight' | 'sound' | 'smell' | 'temp'>('sight');
  const [startedAt] = useState(() => Date.now());

  const scene = SAFE_PLACE_SCENES.find((s) => s.id === sceneId) || SAFE_PLACE_SCENES[0];
  const senseTabs: Array<{id: 'sight' | 'sound' | 'smell' | 'temp'; label: string; icon: typeof Eye}> = [
    {id: 'sight', label: 'رنگ‌ها و تصویر', icon: Eye},
    {id: 'sound', label: 'صداها', icon: Volume2},
    {id: 'smell', label: 'بوها', icon: Wind},
    {id: 'temp', label: 'دما و لمس', icon: Hand},
  ];

  const handleSaveCustom = () => {
    saveCustomSafePlace(custom);
    setSavedNotice(true);
    triggerHaptic('success');
    window.setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <div className="space-y-4">
      {/* Scene selector row */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {SAFE_PLACE_SCENES.map((sc) => {
          const active = !customMode && sc.id === sceneId;
          return (
            <button
              key={sc.id}
              type="button"
              onClick={() => {
                setCustomMode(false);
                setSceneId(sc.id);
              }}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                active
                  ? 'bg-[#14635C] dark:bg-[#78C6B7] border-transparent text-white dark:text-[#101716]'
                  : 'bg-[#FFFDF9] dark:bg-[#182220] border-[#E4DACA] dark:border-[#2A3B37] text-[#5C5347] dark:text-[#B6C2BC]'
              }`}
            >
              {sc.title}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setCustomMode(true)}
          className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
            customMode
              ? 'bg-[#14635C] dark:bg-[#78C6B7] border-transparent text-white dark:text-[#101716]'
              : 'bg-[#FFFDF9] dark:bg-[#182220] border-[#E4DACA] dark:border-[#2A3B37] text-[#5C5347] dark:text-[#B6C2BC]'
          }`}
        >
          مکان امن شخصی من
        </button>
      </div>

      {customMode ? (
        <div className="rounded-3xl bg-[#FAF6F0] dark:bg-[#131C1A] border border-[#E4DACA] dark:border-[#2A3B37] p-4 sm:p-5 space-y-3">
          <p className="text-xs font-bold text-[#14635C] dark:text-[#78C6B7]">
            مکان امن خودت را با جزئیات بنویس و ذخیره کن
          </p>
          <input
            type="text"
            value={custom.title}
            onChange={(e) => setCustom({...custom, title: e.target.value})}
            placeholder="نام این مکان (مثلاً: ایوان خانه‌ی مادربزرگ)"
            className="w-full min-h-[44px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-white dark:bg-[#101716] px-3.5 text-sm"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              value={custom.sight}
              onChange={(e) => setCustom({...custom, sight: e.target.value})}
              placeholder="رنگ‌ها و چیزهایی که می‌بینی..."
              className="w-full min-h-[42px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-white dark:bg-[#101716] px-3 text-xs sm:text-sm"
            />
            <input
              type="text"
              value={custom.sound}
              onChange={(e) => setCustom({...custom, sound: e.target.value})}
              placeholder="صداهای آرام آنجا..."
              className="w-full min-h-[42px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-white dark:bg-[#101716] px-3 text-xs sm:text-sm"
            />
            <input
              type="text"
              value={custom.smell}
              onChange={(e) => setCustom({...custom, smell: e.target.value})}
              placeholder="بو و عطر آشنای آنجا..."
              className="w-full min-h-[42px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-white dark:bg-[#101716] px-3 text-xs sm:text-sm"
            />
            <input
              type="text"
              value={custom.temp}
              onChange={(e) => setCustom({...custom, temp: e.target.value})}
              placeholder="دما و حس هوا روی پوستت..."
              className="w-full min-h-[42px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-white dark:bg-[#101716] px-3 text-xs sm:text-sm"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={handleSaveCustom}
              className="min-h-[44px] px-5 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="h-4 w-4" />
              <span>{savedNotice ? 'ذخیره شد!' : 'ذخیره مکان امن من'}</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Animated Scenic Sanctuary Card */}
          <div
            className={`relative rounded-3xl overflow-hidden bg-gradient-to-br ${scene.gradientClass} text-white p-5 sm:p-6 min-h-[210px] flex flex-col justify-between`}
          >
            <div
              aria-hidden="true"
              className="absolute -bottom-10 -left-10 h-44 w-44 rounded-full bg-white/10 blur-2xl animate-relax-wave"
            />
            <div
              aria-hidden="true"
              className="absolute -top-8 -right-8 h-36 w-36 rounded-full bg-white/10 blur-xl animate-relax-sway"
            />

            <div className="relative z-10 flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg sm:text-xl font-extrabold">{scene.title}</h3>
                <p className="text-xs sm:text-sm text-white/85 mt-0.5">{scene.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  onApplyMix(scene.soundMix);
                }}
                className="min-h-[40px] px-3.5 rounded-xl bg-white/18 hover:bg-white/28 backdrop-blur-sm text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Volume2 className="h-4 w-4" />
                <span>{scene.soundLabel}</span>
              </button>
            </div>

            <div className="relative z-10 mt-5 space-y-2.5">
              <div className="flex flex-wrap gap-1.5">
                {senseTabs.map((st) => {
                  const Icon = st.icon;
                  const active = activeSense === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setActiveSense(st.id)}
                      className={`min-h-[36px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                        active ? 'bg-white text-[#144B45]' : 'bg-white/14 text-white/90 hover:bg-white/22'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{st.label}</span>
                    </button>
                  );
                })}
              </div>
              <p className="text-sm sm:text-base font-medium leading-relaxed text-white/95 bg-black/20 backdrop-blur-xs rounded-2xl p-3.5">
                {scene.senses[activeSense]}
              </p>
            </div>
          </div>
        </>
      )}

      <div className="flex items-center justify-between gap-2 pt-1">
        <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA] leading-relaxed">
          چشم‌ها را آرام ببند و با سه نفس عمیق، خودت را درون این تصویر حس کن.
        </p>
        <button
          type="button"
          onClick={() => {
            triggerHaptic('success');
            onComplete(Math.max(45, Math.round((Date.now() - startedAt) / 1000)));
          }}
          className="min-h-[44px] px-4 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Heart className="h-4 w-4" />
          <span>ثبت انجام تمرین</span>
        </button>
      </div>
    </div>
  );
}
