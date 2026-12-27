import {useState} from 'react';
import {
  ArrowLeft,
  CalendarHeart,
  Check,
  Pill,
  RefreshCw,
  SunMedium,
} from 'lucide-react';
import {
  DAILY_CALM_CARDS,
  SEVEN_DAY_PLANS,
} from '../data/content';
import {getTodayKey, toPersianDigits} from '../lib/storage';
import type {AppState, BrainDumpEntry, LifePathId, MoodEntry, MoodId, MoodLogDetails, NavTab, TriggerTag} from '../types';
import {AppDirectoryGrid} from './AppDirectoryGrid';
import {AppFeatureSlider} from './AppFeatureSlider';
import {DailyRoutines} from './DailyRoutines';
import {DailyWellbeingStrip} from './DailyWellbeingStrip';
import {MoodCheckinCard} from './MoodCheckinCard';
import {PathwayPanel} from './PathwayPanel';
import {RelatedSectionsBar} from './RelatedSectionsBar';
import {SeasonalChallengeCard} from './SeasonalChallengeCard';

interface TodayViewProps {
  state: AppState;
  onLogMood: (mood: MoodId, trigger?: TriggerTag, note?: string, details?: MoodLogDetails) => void;
  onUpdateMood: (id: string, patch: Partial<Omit<MoodEntry, 'id'>>) => void;
  onDeleteMood: (id: string) => void;
  onOpenSos: (view: 'sos' | 'winddown') => void;
  rainActive: boolean;
  onToggleRainSound: () => void;
  onTogglePlanDay: (day: number) => void;
  onJump: (tab: NavTab, subTab?: string, preset?: string) => void;
  onToggleMedication: () => void;
  onSelectPath: (path: LifePathId) => void;
  onToggleLargeText: () => void;
  onUpdateSeniorCall: (name: string, time: string) => void;
  onCompleteMicroStep: () => void;
  onToggleNewsDiet: () => void;
  onChangeNewsDietTime: (time: string) => void;
  onSaveBrainDump: (entry: BrainDumpEntry) => void;
  onStartBreath: (presetId: string) => void;
  onToggleSleepTimer30: () => void;
  sleepTimerActive: boolean;
}


export function TodayView({
  state,
  onLogMood,
  onUpdateMood,
  onDeleteMood,
  onOpenSos,
  rainActive,
  onToggleRainSound,
  onTogglePlanDay,
  onJump,
  onToggleMedication,
  onSelectPath,
  onToggleLargeText,
  onUpdateSeniorCall,
  onCompleteMicroStep,
  onToggleNewsDiet,
  onChangeNewsDietTime,
  onSaveBrainDump,
  onStartBreath,
  onToggleSleepTimer30,
  sleepTimerActive,
}: TodayViewProps) {
  const [dailyPane, setDailyPane] = useState<'routines' | 'path' | 'night'>('routines');
  const [cardIndex, setCardIndex] = useState(() => new Date().getDate() % DAILY_CALM_CARDS.length);

  const todayKey = getTodayKey();
  const currentCard = DAILY_CALM_CARDS[cardIndex % DAILY_CALM_CARDS.length];
  const medTakenToday = state.settings.medicationTakenDate === todayKey;

  return (
    <div className="space-y-5 sm:space-y-7 animate-enter">
      {/* 1. Photorealistic Iranian Sanctuary Hero Slider */}
      <AppFeatureSlider onJump={onJump} />

      {/* Quiet privacy & complement notice */}
      <p className="text-[11px] sm:text-xs text-[var(--ink-muted)] text-center sm:text-right px-1">
        خصوصی و محفوظ روی دستگاه تو
        <span aria-hidden="true" className="mx-2 opacity-45">·</span>
        مکمل آرامش روزانه، نه جایگزین درمان
        <span aria-hidden="true" className="mx-2 opacity-45">·</span>
        اورژانس و کمک فوری: ۱۱۵ · ۱۲۳ · ۱۴۸۰
      </p>

      {/* 2. Progressive 3-Step Mood Check-in + Exact Timestamp Log */}
      <MoodCheckinCard
        moods={state.moods}
        hidePrivateNotes={state.settings.hidePrivateNotes}
        onLogMood={onLogMood}
        onUpdateMood={onUpdateMood}
        onDeleteMood={onDeleteMood}
        onJump={onJump}
      />

      {/* 3. Complete 6-Category Photorealistic App Showcase */}
      <AppDirectoryGrid
        showCulture={state.settings.modules.culture}
        showExperts={state.settings.modules.experts}
        showStories={state.settings.modules.stories}
        onJump={onJump}
      />

      {/* 4. Compact Tabbed Daily Companion Tools (Routines | Pathway & Season | Night & News) */}
      <section className="space-y-4 pt-2 border-t border-[var(--border)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-[var(--ink)] flex items-center gap-2">
            <CalendarHeart className="h-5 w-5 text-[#14635C] dark:text-[#78C6B7]" />
            <span>برنامه‌ی روزانه‌ی من</span>
          </h2>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F2EBE0] dark:bg-[#202D2A] overflow-x-auto no-scrollbar w-full sm:w-auto">
            {(
              [
                {id: 'routines', label: 'روتین روزانه'},
                {id: 'path', label: 'مسیر زندگی'},
                {id: 'night', label: 'آرام‌سازی ذهن'},
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setDailyPane(t.id)}
                className={`min-h-[38px] px-3.5 rounded-lg text-xs font-bold cursor-pointer transition-colors whitespace-nowrap shrink-0 flex-1 sm:flex-initial ${
                  dailyPane === t.id
                    ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                    : 'text-[var(--ink-secondary)]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {dailyPane === 'routines' && (
          <div className="space-y-5 animate-enter">
            <DailyRoutines
              rainActive={rainActive}
              sleepTimerActive={sleepTimerActive}
              onStartBreath={onStartBreath}
              onToggleRainSound={onToggleRainSound}
              onToggleSleepTimer30={onToggleSleepTimer30}
              onJump={onJump}
            />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Active 7-day plan OR quick summary */}
              <div className="lg:col-span-7 sanctuary-surface rounded-3xl p-5 space-y-3">
                {state.wellnessPlan ? (
                  (() => {
                    const plan = SEVEN_DAY_PLANS[state.wellnessPlan.kind];
                    const nextDay =
                      plan.days.find((d) => !state.wellnessPlan!.completedDays.includes(d.day)) ||
                      plan.days[plan.days.length - 1];
                    const done = state.wellnessPlan.completedDays.includes(nextDay.day);
                    return (
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-xs font-semibold text-[#14635C] dark:text-[#78C6B7]">
                              برنامه فعال · {toPersianDigits(state.wellnessPlan.completedDays.length)} از ۷ روز
                            </p>
                            <h3 className="text-base font-bold mt-0.5">{plan.title}</h3>
                          </div>
                          <button
                            type="button"
                            onClick={() => onJump('growth', 'plans')}
                            className="text-xs font-semibold text-[#14635C] dark:text-[#78C6B7] cursor-pointer whitespace-nowrap"
                          >
                            همه روزها ←
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => onTogglePlanDay(nextDay.day)}
                          className="w-full text-right flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#FAF6F0] dark:bg-[#202D2A] cursor-pointer"
                        >
                          <div>
                            <p className="text-xs font-bold text-[#14635C] dark:text-[#78C6B7]">
                              قدم امروز (روز {toPersianDigits(nextDay.day)}): {nextDay.title}
                            </p>
                            <p className="text-xs sm:text-sm text-[var(--ink)] mt-0.5">{nextDay.task}</p>
                          </div>
                          <span
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${
                              done
                                ? 'bg-[#14635C] dark:bg-[#78C6B7] border-transparent text-white dark:text-[#101716]'
                                : 'border-[#C8BFB0] dark:border-[#3A4D48] text-transparent'
                            }`}
                          >
                            <Check className="h-4 w-4" />
                          </span>
                        </button>
                      </div>
                    );
                  })()
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="text-base font-bold">آمار کوتاه تو تا الان</h3>
                      <p className="text-xs text-[var(--ink-muted)] mt-1 tabular-nums">
                        {toPersianDigits(state.moods.length)} ثبت حال ·{' '}
                        {toPersianDigits(state.breathingSessions)} تنفس ·{' '}
                        {toPersianDigits(state.gratitude.length)} شکرگزاری
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onJump('growth', 'plans')}
                      className="min-h-[42px] px-5 rounded-xl bg-[#9E6A1C] dark:bg-[#E3BE7A] text-white dark:text-[#1D160B] text-xs font-bold cursor-pointer whitespace-nowrap"
                    >
                      شروع برنامه ۷ روزه
                    </button>
                  </div>
                )}

                <div className="pt-3 border-t border-[var(--border)] flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenSos('winddown')}
                    className="min-h-[38px] px-3.5 inline-flex items-center gap-1.5 rounded-xl bg-[#FBF2E1] dark:bg-[#2B2316] text-xs font-semibold text-[#9E6A1C] dark:text-[#E3BE7A] cursor-pointer"
                  >
                    <SunMedium className="h-4 w-4" />
                    <span>آمادگی برای خواب راحت</span>
                  </button>
                  {state.settings.modules.medicationReminder && (
                    <button
                      type="button"
                      onClick={onToggleMedication}
                      className="min-h-[38px] px-3.5 inline-flex items-center gap-1.5 rounded-xl bg-[#E2F1EE] dark:bg-[#1B332E] text-xs font-semibold text-[#14635C] dark:text-[#78C6B7] cursor-pointer"
                    >
                      <Pill className="h-4 w-4" />
                      <span>
                        {state.settings.medicationLabel} · {medTakenToday ? 'انجام شد' : 'ثبت کن'}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {/* Daily Calm Card */}
              <div className="lg:col-span-5 sanctuary-surface rounded-3xl p-5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-[#9E6A1C] dark:text-[#E3BE7A]">
                    پیام خوب امروز · {currentCard.tag}
                  </p>
                  <button
                    type="button"
                    onClick={() => setCardIndex((i) => i + 1)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#14635C] dark:text-[#78C6B7] cursor-pointer px-2 py-1 rounded-lg"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>بعدی</span>
                  </button>
                </div>
                <h3 className="text-base font-bold">{currentCard.title}</h3>
                <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">
                  {currentCard.line}
                </p>
              </div>
            </div>
            <RelatedSectionsBar
              sectionKey="today:routines"
              title="بعد از مرور روتین روزانه"
              onJump={onJump}
              showCulture={state.settings.modules.culture}
              showExperts={state.settings.modules.experts}
              showStories={state.settings.modules.stories}
            />
          </div>
        )}

        {dailyPane === 'path' && (
          <div className="space-y-5 animate-enter">
            <SeasonalChallengeCard state={state} onJump={onJump} />
            <PathwayPanel
              activePath={state.settings.activePath}
              largeText={state.settings.largeText}
              seniorCallName={state.settings.seniorCallName}
              seniorCallTime={state.settings.seniorCallTime}
              onSelectPath={onSelectPath}
              onToggleLargeText={onToggleLargeText}
              onUpdateSeniorCall={onUpdateSeniorCall}
              onJump={onJump}
            />
            <RelatedSectionsBar
              sectionKey="today:path"
              title="بخش‌های مرتبط با مسیر زندگی تو"
              onJump={onJump}
              showCulture={state.settings.modules.culture}
              showExperts={state.settings.modules.experts}
              showStories={state.settings.modules.stories}
            />
          </div>
        )}

        {dailyPane === 'night' && (
          <div className="space-y-4 animate-enter">
            <DailyWellbeingStrip
              microStepDoneToday={state.settings.microStepDoneDate === todayKey}
              newsDietEnabled={state.settings.newsDietEnabled}
              newsDietNightTime={state.settings.newsDietNightTime}
              brainDumpsCount={state.brainDumps.length}
              onCompleteMicroStep={onCompleteMicroStep}
              onToggleNewsDiet={onToggleNewsDiet}
              onChangeNewsDietTime={onChangeNewsDietTime}
              onSaveBrainDump={onSaveBrainDump}
            />
            <RelatedSectionsBar
              sectionKey="today:tools"
              title="بخش‌های مرتبط با آرام‌سازی ذهن"
              onJump={onJump}
              showCulture={state.settings.modules.culture}
              showExperts={state.settings.modules.experts}
              showStories={state.settings.modules.stories}
            />
          </div>
        )}
      </section>
    </div>
  );
}
