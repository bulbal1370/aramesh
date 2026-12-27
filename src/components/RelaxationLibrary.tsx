import {useMemo, useState} from 'react';
import {
  Activity,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Cloud,
  Compass,
  Eye,
  Footprints,
  Heart,
  Layers,
  Moon,
  PenLine,
  ShieldAlert,
  Sparkles,
  Sun,
  Wind,
  X,
} from 'lucide-react';
import {
  RELAXATION_CATEGORIES,
  RELAXATION_EXERCISES,
  type RelaxationCategory,
  type RelaxationExerciseId,
  type RelaxationExerciseMeta,
} from '../data/relaxationCatalog';
import {triggerHaptic} from '../lib/eitaaSdk';
import {
  getTodayCompletedIds,
  loadRelaxationLogs,
  recordRelaxationSession,
  type RelaxationLogEntry,
} from '../lib/relaxationStore';
import {formatPersianDateTime, toPersianDigits} from '../lib/storage';
import type {SoundTrackId} from '../types';
import {BoxBreathingGuide} from './BoxBreathingGuide';
import {
  BodyScanStudio,
  GentleStretchStudio,
  MindfulWalkStudio,
  ProgressiveMuscleStudio,
} from './relaxation/BodyMovementStudios';
import {BellyBreathingStudio, DoubleSighStudio} from './relaxation/BreathStudios';
import {
  Grounding54321Studio,
  SafePlaceStudio,
  ThoughtCloudsStudio,
} from './relaxation/MindSensoryStudios';
import {
  ThreeGoodThingsStudio,
  WorryTimeStudio,
  WorryWriteStudio,
} from './relaxation/WritingNightStudios';

const EXERCISE_ICONS: Record<RelaxationExerciseId, typeof Wind> = {
  'belly-breath': Wind,
  'double-sigh': Sparkles,
  'box-breath': Layers,
  'grounding-54321': Eye,
  'thought-clouds': Cloud,
  'safe-place': Compass,
  pmr: Activity,
  'body-scan': Moon,
  'mindful-walk': Footprints,
  'gentle-stretch': Heart,
  'worry-write': PenLine,
  'worry-time': BookOpen,
  'three-good-things': Sun,
};

interface RelaxationLibraryProps {
  defaultChimeEnabled: boolean;
  onApplyMix: (volumes: Partial<Record<SoundTrackId, number>>) => void;
  onCompleteSession: () => void;
  onOpenQuickMethods?: () => void;
}

export function RelaxationLibrary({
  defaultChimeEnabled,
  onApplyMix,
  onCompleteSession,
  onOpenQuickMethods,
}: RelaxationLibraryProps) {
  const [category, setCategory] = useState<RelaxationCategory>('all');
  const [activeId, setActiveId] = useState<RelaxationExerciseId | null>(null);
  const [logs, setLogs] = useState<RelaxationLogEntry[]>(loadRelaxationLogs);
  const [showHistory, setShowHistory] = useState(false);

  const todayDone = useMemo(() => getTodayCompletedIds(logs), [logs]);

  const filtered = useMemo(
    () =>
      category === 'all'
        ? RELAXATION_EXERCISES
        : RELAXATION_EXERCISES.filter((e) => e.category === category),
    [category],
  );

  const activeMeta: RelaxationExerciseMeta | null = useMemo(
    () => (activeId ? RELAXATION_EXERCISES.find((e) => e.id === activeId) || null : null),
    [activeId],
  );

  const handleFinish = (meta: RelaxationExerciseMeta, durationSec: number) => {
    const next = recordRelaxationSession(meta.id, meta.title, durationSec);
    setLogs(next);
    onCompleteSession();
  };

  if (activeMeta) {
    const ActiveIcon = EXERCISE_ICONS[activeMeta.id];
    return (
      <div className="sanctuary-surface rounded-3xl p-4 sm:p-6 space-y-4 animate-enter">
        {/* Focused Studio Header */}
        <div className="flex items-start justify-between gap-3 pb-3.5 border-b border-[#EDE6DA] dark:border-[#243430]">
          <div className="flex items-start gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('select');
                setActiveId(null);
              }}
              aria-label="بازگشت به فهرست تمرین‌ها"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F2EBE0] dark:bg-[#202D2A] text-[#221F1A] dark:text-[#F4EFE6] cursor-pointer"
            >
              <ArrowRight className="h-4.5 w-4.5" />
            </button>
            <div className="min-w-0">
              <p className="text-xs text-[#7A6F61] dark:text-[#8B9992] flex items-center gap-1.5">
                <ActiveIcon className="h-3.5 w-3.5 text-[#14635C] dark:text-[#78C6B7]" />
                <span>{activeMeta.categoryLabel}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{activeMeta.durationLabel}</span>
              </p>
              <h2 className="text-base sm:text-lg font-extrabold text-[#221F1A] dark:text-[#F4EFE6] truncate">
                {activeMeta.title}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveId(null)}
            aria-label="بستن"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F2EBE0] dark:bg-[#202D2A] text-[#5C5347] dark:text-[#B6C2BC] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Studio Body */}
        {activeMeta.id === 'belly-breath' && (
          <BellyBreathingStudio
            defaultChimeEnabled={defaultChimeEnabled}
            onComplete={(sec) => handleFinish(activeMeta, sec)}
          />
        )}
        {activeMeta.id === 'double-sigh' && (
          <DoubleSighStudio
            defaultChimeEnabled={defaultChimeEnabled}
            onComplete={(sec) => handleFinish(activeMeta, sec)}
          />
        )}
        {activeMeta.id === 'box-breath' && (
          <BoxBreathingGuide
            defaultChimeEnabled={defaultChimeEnabled}
            onCompleteBreath={() => handleFinish(activeMeta, 180)}
          />
        )}
        {activeMeta.id === 'grounding-54321' && (
          <Grounding54321Studio
            defaultChimeEnabled={defaultChimeEnabled}
            onComplete={(sec) => handleFinish(activeMeta, sec)}
          />
        )}
        {activeMeta.id === 'thought-clouds' && (
          <ThoughtCloudsStudio
            defaultChimeEnabled={defaultChimeEnabled}
            onComplete={(sec) => handleFinish(activeMeta, sec)}
          />
        )}
        {activeMeta.id === 'safe-place' && (
          <SafePlaceStudio
            onApplyMix={onApplyMix}
            onComplete={(sec) => handleFinish(activeMeta, sec)}
          />
        )}
        {activeMeta.id === 'pmr' && (
          <ProgressiveMuscleStudio
            defaultChimeEnabled={defaultChimeEnabled}
            onComplete={(sec) => handleFinish(activeMeta, sec)}
          />
        )}
        {activeMeta.id === 'body-scan' && (
          <BodyScanStudio
            defaultChimeEnabled={defaultChimeEnabled}
            onComplete={(sec) => handleFinish(activeMeta, sec)}
          />
        )}
        {activeMeta.id === 'mindful-walk' && (
          <MindfulWalkStudio
            defaultChimeEnabled={defaultChimeEnabled}
            onComplete={(sec) => handleFinish(activeMeta, sec)}
          />
        )}
        {activeMeta.id === 'gentle-stretch' && (
          <GentleStretchStudio
            defaultChimeEnabled={defaultChimeEnabled}
            onComplete={(sec) => handleFinish(activeMeta, sec)}
          />
        )}
        {activeMeta.id === 'worry-write' && (
          <WorryWriteStudio onComplete={(sec) => handleFinish(activeMeta, sec)} />
        )}
        {activeMeta.id === 'worry-time' && (
          <WorryTimeStudio
            defaultChimeEnabled={defaultChimeEnabled}
            onComplete={(sec) => handleFinish(activeMeta, sec)}
          />
        )}
        {activeMeta.id === 'three-good-things' && (
          <ThreeGoodThingsStudio onComplete={(sec) => handleFinish(activeMeta, sec)} />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Clean Header & Unboxed Metadata */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-[#221F1A] dark:text-[#F4EFE6]">
            تمرین‌های تخصصی آرام‌سازی
          </h2>
          <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA] mt-0.5 tabular-nums">
            {toPersianDigits(RELAXATION_EXERCISES.length)} تمرین راهنمای‌دار
            <span aria-hidden="true"> · </span>
            امروز {toPersianDigits(todayDone.size)} مورد انجام شده
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {logs.length > 0 && (
            <button
              type="button"
              onClick={() => setShowHistory((v) => !v)}
              className="min-h-[38px] px-3 rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] text-xs font-semibold text-[#5C5347] dark:text-[#C2CFCB] cursor-pointer whitespace-nowrap"
            >
              {showHistory ? 'بستن سابقه' : `سابقه (${toPersianDigits(logs.length)})`}
            </button>
          )}
          {onOpenQuickMethods && (
            <button
              type="button"
              onClick={onOpenQuickMethods}
              className="min-h-[38px] px-3 rounded-xl bg-[#E2F1EE] dark:bg-[#1B332E] text-xs font-bold text-[#14635C] dark:text-[#78C6B7] cursor-pointer whitespace-nowrap"
            >
              روش‌های سریع و شخصی
            </button>
          )}
        </div>
      </div>

      {/* Category Filter Segmented Strip */}
      <div className="flex items-center gap-1 p-1 rounded-2xl bg-[#F2EBE0] dark:bg-[#1C2825] overflow-x-auto no-scrollbar">
        {RELAXATION_CATEGORIES.map((cat) => {
          const active = category === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                triggerHaptic('select');
                setCategory(cat.id);
              }}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 flex-1 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                  : 'text-[#5C5347] dark:text-[#A4B3AE] hover:text-[#221F1A] dark:hover:text-[#F4EFE6]'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* Optional Session History Panel */}
      {showHistory && logs.length > 0 && (
        <div className="sanctuary-surface rounded-2xl p-4 space-y-2 animate-enter">
          <p className="text-xs font-bold text-[#221F1A] dark:text-[#F4EFE6]">
            آخرین تمرین‌های انجام‌شده
          </p>
          <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
            {logs.slice(0, 12).map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between gap-2 text-xs py-1.5 border-b border-[#EDE6DA] dark:border-[#243430] last:border-0"
              >
                <span className="font-semibold text-[#221F1A] dark:text-[#F4EFE6]">
                  {entry.title}
                </span>
                <span className="text-[11px] text-[#7A6F61] dark:text-[#8B9992] tabular-nums whitespace-nowrap">
                  {formatPersianDateTime(entry.createdAt)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Clean Exercise Library Grid (Zero Pill Clutter) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {filtered.map((item) => {
          const Icon = EXERCISE_ICONS[item.id];
          const doneToday = todayDone.has(item.id);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setActiveId(item.id);
              }}
              className="sanctuary-surface rounded-2xl p-4 text-right flex flex-col justify-between gap-3 cursor-pointer hover:border-[#14635C]/45 dark:hover:border-[#78C6B7]/45 transition-colors active:scale-[0.99]"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E2F1EE] dark:bg-[#1B332E] text-[#14635C] dark:text-[#78C6B7]">
                    <Icon className="h-5 w-5" />
                  </span>
                  {doneToday && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#14635C] dark:text-[#78C6B7]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      انجام شد
                    </span>
                  )}
                </div>

                <div>
                  <p className="text-[11px] text-[#7A6F61] dark:text-[#8B9992] tabular-nums">
                    {item.categoryLabel} · {item.durationLabel}
                  </p>
                  <h3 className="text-sm sm:text-[15px] font-extrabold text-[#221F1A] dark:text-[#F4EFE6] mt-0.5">
                    {item.title}
                  </h3>
                  <p className="text-xs text-[#5C5347] dark:text-[#B6C2BC] leading-relaxed mt-1 line-clamp-2">
                    {item.shortDesc}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[#EDE6DA] dark:border-[#243430] text-[11px]">
                <span className="text-[#7A6F61] dark:text-[#8B9992] truncate">
                  {item.bestFor}
                </span>
                <span className="font-bold text-[#14635C] dark:text-[#78C6B7] inline-flex items-center gap-1 whitespace-nowrap shrink-0">
                  {item.safetyNote && <ShieldAlert className="h-3 w-3 opacity-80" />}
                  شروع
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
