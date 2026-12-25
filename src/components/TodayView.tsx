import {useState} from 'react';
import {
  ArrowLeft,
  CalendarHeart,
  Check,
  LifeBuoy,
  Moon,
  Pill,
  RefreshCw,
  SunMedium,
} from 'lucide-react';
import {
  DAILY_CALM_CARDS,
  MOOD_OPTIONS,
  SEVEN_DAY_PLANS,
  TRIGGER_TAGS,
} from '../data/content';
import {getTodayKey, toPersianDigits} from '../lib/storage';
import type {AppState, BrainDumpEntry, LifePathId, MoodId, NavTab, TriggerTag} from '../types';
import {AppDirectoryGrid} from './AppDirectoryGrid';
import {AppFeatureSlider} from './AppFeatureSlider';
import {DailyRoutines} from './DailyRoutines';
import {DailyWellbeingStrip} from './DailyWellbeingStrip';
import {PathwayPanel} from './PathwayPanel';
import {SeasonalChallengeCard} from './SeasonalChallengeCard';

interface TodayViewProps {
  state: AppState;
  onLogMood: (mood: MoodId, trigger?: TriggerTag, note?: string) => void;
  onOpenSos: (view: 'sos' | 'winddown') => void;
  onStartNightMode: () => void;
  onTogglePlanDay: (day: number) => void;
  onJump: (tab: NavTab, subTab?: string) => void;
  onToggleMedication: () => void;
  onSelectPath: (path: LifePathId) => void;
  onToggleLargeText: () => void;
  onUpdateSeniorCall: (name: string, time: string) => void;
  onCompleteMicroStep: () => void;
  onToggleNewsDiet: () => void;
  onChangeNewsDietTime: (time: string) => void;
  onSaveBrainDumpAndPlay: (entry: BrainDumpEntry) => void;
  onStartBreath: (presetId: string) => void;
  onStartRainNight: () => void;
}

function getGreeting(): string {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return 'صبح بخیر';
  if (h >= 12 && h < 17) return 'ظهر و عصر بخیر';
  if (h >= 17 && h < 22) return 'غروب بخیر';
  return 'شب بخیر';
}

export function TodayView({
  state,
  onLogMood,
  onOpenSos,
  onStartNightMode,
  onTogglePlanDay,
  onJump,
  onToggleMedication,
  onSelectPath,
  onToggleLargeText,
  onUpdateSeniorCall,
  onCompleteMicroStep,
  onToggleNewsDiet,
  onChangeNewsDietTime,
  onSaveBrainDumpAndPlay,
  onStartBreath,
  onStartRainNight,
}: TodayViewProps) {
  const [selectedMood, setSelectedMood] = useState<MoodId | null>(null);
  const [selectedTrigger, setSelectedTrigger] = useState<TriggerTag | undefined>(undefined);
  const [moodNote, setMoodNote] = useState('');
  const [loggedFeedback, setLoggedFeedback] = useState(false);
  const [dailyPane, setDailyPane] = useState<'routines' | 'path' | 'night'>('routines');
  const [cardIndex, setCardIndex] = useState(() => new Date().getDate() % DAILY_CALM_CARDS.length);

  const greeting = getGreeting();
  const todayKey = getTodayKey();
  const latestMood = state.moods[0];
  const latestMoodMeta = latestMood
    ? MOOD_OPTIONS.find((m) => m.id === latestMood.mood)
    : undefined;
  const currentCard = DAILY_CALM_CARDS[cardIndex % DAILY_CALM_CARDS.length];
  const medTakenToday = state.settings.medicationTakenDate === todayKey;

  const handleSaveMood = () => {
    if (!selectedMood) return;
    onLogMood(selectedMood, selectedTrigger, moodNote.trim() || undefined);
    setLoggedFeedback(true);
    setSelectedMood(null);
    setSelectedTrigger(undefined);
    setMoodNote('');
    window.setTimeout(() => setLoggedFeedback(false), 3200);
  };

  // Gentle personalized 1-line next-step suggestion based on latest mood
  const rec =
    latestMood?.mood === 'anxious'
      ? {label: 'پیشنهاد الان برای رفع نگرانی: تنفس ۴-۶ (۲ دقیقه)', btn: 'شروع تنفس', tab: 'calm' as NavTab, sub: 'breath'}
      : latestMood?.mood === 'tired'
        ? {label: 'پیشنهاد الان برای خستگی: بازی آرام یا صدای باران', btn: 'ورود به آرامش', tab: 'calm' as NavTab, sub: 'focus'}
        : latestMood?.mood === 'numb'
          ? {label: 'پیشنهاد الان برای سبک‌تر شدن: درددل کوتاه با همراه', btn: 'شروع گفتگو', tab: 'companion' as NavTab, sub: 'chat'}
          : latestMood?.mood === 'grateful'
            ? {label: 'پیشنهاد الان: این حس خوب را در شکرگزاری نگه دار', btn: 'ثبت شکرگزاری', tab: 'growth' as NavTab, sub: 'gratitude'}
            : {label: 'پیشنهاد امروز: یک قدم کوتاه در بازی‌های آرامش یا تنفس', btn: 'باز کردن بازی‌ها', tab: 'calm' as NavTab, sub: 'focus'};

  return (
    <div className="space-y-8 animate-enter">
      {/* 1. Full-Capability Soothing Hero Slider with Catchy Practical Slogans */}
      <AppFeatureSlider onJump={onJump} />

      {/* 2. Fast Calm Mood Check-in + Quick Emergency / Night Bar */}
      <section className="sanctuary-surface rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#14635C] dark:text-[#78C6B7]">
              {greeting} ·{' '}
              {new Intl.DateTimeFormat('fa-IR', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
              }).format(new Date())}
            </p>
            <h2 className="text-lg sm:text-xl font-bold text-[var(--ink)] mt-0.5">
              الان حالت چطور است؟
            </h2>
          </div>

          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onOpenSos('sos')}
              className="min-h-[40px] px-4 inline-flex items-center gap-1.5 rounded-xl bg-[#B84237] text-white text-xs font-bold cursor-pointer hover:bg-[#9E352B]"
            >
              <LifeBuoy className="h-4 w-4" />
              <span>کمک فوری (۹۰ ثانیه)</span>
            </button>
            <button
              type="button"
              onClick={onStartNightMode}
              className="min-h-[40px] px-4 inline-flex items-center gap-1.5 rounded-xl bg-[#221F1A] dark:bg-[#2A3B37] text-white text-xs font-semibold cursor-pointer hover:opacity-90"
            >
              <Moon className="h-4 w-4" />
              <span>حالت شب و باران</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {MOOD_OPTIONS.map((m) => {
            const active = selectedMood === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedMood(active ? null : m.id)}
                className={`min-h-[46px] px-2.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border whitespace-nowrap ${
                  active
                    ? `${m.softClass} ${m.textClass} border-current shadow-sm`
                    : 'bg-[#FAF6F0] dark:bg-[#202D2A] text-[#5C5347] dark:text-[#B6C2BC] border-transparent hover:border-[#C8BFB0]'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>

        {selectedMood && (
          <div className="space-y-3 pt-2 animate-enter">
            <p className="text-xs text-[var(--ink-muted)]">علتش بیشتر چی بوده؟ (اختیاری)</p>
            <div className="flex flex-wrap gap-1.5">
              {TRIGGER_TAGS.map((tag) => {
                const active = selectedTrigger === tag;
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setSelectedTrigger(active ? undefined : tag)}
                    className={`min-h-[34px] px-3 rounded-lg text-xs cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] font-semibold'
                        : 'bg-[#F2EBE0] dark:bg-[#202D2A] text-[var(--ink-secondary)]'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={moodNote}
                onChange={(e) => setMoodNote(e.target.value)}
                placeholder="یک توضیح کوتاه اگر دوست داری..."
                className="flex-1 min-h-[44px] rounded-xl border border-[var(--border)] bg-[#FAF6F0] dark:bg-[#101716] px-3.5 text-sm"
              />
              <button
                type="button"
                onClick={handleSaveMood}
                className="min-h-[44px] px-6 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-sm font-bold cursor-pointer whitespace-nowrap"
              >
                ذخیره حال امروز
              </button>
            </div>
          </div>
        )}

        <div className="pt-3 border-t border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <p className="text-[var(--ink-secondary)]">
            {loggedFeedback ? (
              <span className="font-bold text-[#14635C] dark:text-[#78C6B7]">
                حالت با موفقیت ثبت شد!
              </span>
            ) : latestMoodMeta ? (
              <>
                آخرین ثبت: <strong>{latestMoodMeta.label}</strong> · {rec.label}
              </>
            ) : (
              rec.label
            )}
          </p>
          <button
            type="button"
            onClick={() => onJump(loggedFeedback ? 'growth' : rec.tab, loggedFeedback ? 'mood' : rec.sub)}
            className="inline-flex items-center gap-1 font-bold text-[#14635C] dark:text-[#78C6B7] cursor-pointer whitespace-nowrap self-start sm:self-auto"
          >
            <span>{loggedFeedback ? 'دیدن در نمودار رشد' : rec.btn}</span>
            <ArrowLeft className="h-3.5 w-3.5" />
          </button>
        </div>
      </section>

      {/* 3. Clean 6-Category Complete App Directory (EVERY feature organized & 1-tap reachable!) */}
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

          <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[#F2EBE0] dark:bg-[#202D2A] self-start sm:self-auto">
            {(
              [
                {id: 'routines', label: 'روتین و قدم‌های امروز'},
                {id: 'path', label: 'مسیر زندگی و چالش فصل'},
                {id: 'night', label: 'ابزار شب و رژیم اخبار'},
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setDailyPane(t.id)}
                className={`min-h-[38px] px-3.5 rounded-lg text-xs font-bold cursor-pointer transition-colors whitespace-nowrap ${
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
              onStartBreath={onStartBreath}
              onStartRainNight={onStartRainNight}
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
          </div>
        )}

        {dailyPane === 'night' && (
          <div className="animate-enter">
            <DailyWellbeingStrip
              microStepDoneToday={state.settings.microStepDoneDate === todayKey}
              newsDietEnabled={state.settings.newsDietEnabled}
              newsDietNightTime={state.settings.newsDietNightTime}
              brainDumpsCount={state.brainDumps.length}
              onCompleteMicroStep={onCompleteMicroStep}
              onToggleNewsDiet={onToggleNewsDiet}
              onChangeNewsDietTime={onChangeNewsDietTime}
              onSaveBrainDumpAndPlay={onSaveBrainDumpAndPlay}
            />
          </div>
        )}
      </section>
    </div>
  );
}
