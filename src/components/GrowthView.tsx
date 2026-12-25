import {useEffect, useState} from 'react';
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  CalendarCheck,
  Check,
  Compass,
  Feather,
  Flower2,
  GraduationCap,
  Heart,
  MessageCircleHeart,
  Moon,
  ShieldCheck,
  Stethoscope,
  Trash2,
  Users,
  Wind,
} from 'lucide-react';
import {
  COMMUNITY_QA,
  GAD7_QUESTIONS,
  GUIDED_COURSES,
  MOOD_OPTIONS,
  PHQ9_QUESTIONS,
  RELATIONSHIP_GUIDES,
  SCREENER_OPTIONS,
  SELF_DISCOVERY_QUIZZES,
  SEVEN_DAY_PLANS,
} from '../data/content';
import {triggerHaptic} from '../lib/eitaaSdk';
import {buildLocalCbtReframe} from '../lib/localCompanion';
import {
  calculateSleepHours,
  createId,
  formatPersianDate,
  getTodayKey,
  toPersianDigits,
} from '../lib/storage';
import type {
  AppState,
  BookingRequest,
  CbtEntry,
  DiaryEntry,
  FutureLetter,
  GoodThingEntry,
  MoodId,
  NavTab,
  ScreeningRecord,
  SelfDiscoveryResult,
  SleepEntry,
  WellnessPlanKind,
  WorryItem,
} from '../types';
import {LifeStressTools} from './LifeStressTools';
import {MonthlyMoodSleepChart} from './MonthlyMoodSleepChart';
import {MoodTrendChart} from './MoodTrendChart';
import {PeaceGardenAndLetters} from './PeaceGardenAndLetters';
import {PsychologistsSection} from './PsychologistsSection';
import {SkillsClub} from './SkillsClub';

interface GrowthViewProps {
  state: AppState;
  initialSubTab?: string;
  onDeleteMood: (id: string) => void;
  onAddSleep: (entry: SleepEntry) => void;
  onDeleteSleep: (id: string) => void;
  onAddDiary: (entry: DiaryEntry) => void;
  onDeleteDiary: (id: string) => void;
  onAddGratitude: (entry: GoodThingEntry) => void;
  onDeleteGratitude: (id: string) => void;
  onAddWorry: (item: WorryItem) => void;
  onToggleWorryResolved: (id: string) => void;
  onDeleteWorry: (id: string) => void;
  onChangeWorryTime: (time: string) => void;
  onToggleSkill: (skillId: string) => void;
  onToggleGriefStep: (step: number) => void;
  onAddLetter: (letter: FutureLetter) => void;
  onOpenLetter: (id: string) => void;
  onDeleteLetter: (id: string) => void;
  onAddCbt: (entry: CbtEntry) => void;
  onAddScreening: (record: ScreeningRecord) => void;
  onAddDiscovery: (result: SelfDiscoveryResult) => void;
  onStartPlan: (kind: WellnessPlanKind, sourceLabel: string) => void;
  onTogglePlanDay: (day: number) => void;
  onToggleCourseDay: (courseId: string, day: number) => void;
  onAddBooking: (booking: BookingRequest) => void;
  onCancelBooking: (id: string) => void;
  onJump: (tab: NavTab, subTab?: string) => void;
}

type PillarId = 'mood' | 'journal' | 'worry' | 'learn' | 'experts';

const GOOD_FEELING_TAGS = [
  'آرامش',
  'انرژی خوب',
  'قدردانی از یک نفر',
  'یک لحظه ساده',
  'گام کوچک',
  'سلامتی',
];

function getSeverity(type: 'GAD-7' | 'PHQ-9', score: number): string {
  if (type === 'GAD-7') {
    if (score <= 4) return 'سطح آرام و پایین';
    if (score <= 9) return 'اضطراب خفیف';
    if (score <= 14) return 'اضطراب متوسط — خوب است بیشتر مراقب خودت باشی';
    return 'اضطراب بالا — گفت‌وگو با یک متخصص کمکت می‌کند';
  }
  if (score <= 4) return 'حال متعادل و آرام';
  if (score <= 9) return 'بی‌حوصلگی خفیف';
  if (score <= 14) return 'نیاز به مراقبت و توجه بیشتر';
  return 'خوب است با یک متخصص صحبت کنی';
}

const PILLAR_INTRO: Record<PillarId, {title: string; subtitle: string}> = {
  mood: {
    title: 'حال و خواب',
    subtitle: 'فقط وضعیت روزانه و خواب شبانه‌ات را ثبت کن و ارتباط میان این دو را آرام و روشن ببین.',
  },
  journal: {
    title: 'نوشتن شخصی',
    subtitle: 'جایی خصوصی برای یادداشت روزانه، قدردانی از لحظه‌های ساده و نامه‌هایی که فقط برای خودت می‌نویسی.',
  },
  worry: {
    title: 'ذهن و نگرانی‌ها',
    subtitle: 'دغدغه‌های مالی، فکری و روزمره را روی کاغذ بیاور تا معلوم شود چه چیزی دست توست و چه چیزی را می‌توان به وقتش سپرد.',
  },
  learn: {
    title: 'مسیر و شناخت',
    subtitle: 'ارزیابی ساده حال روحی، برنامه‌های هفت‌روزه، مهارت‌های زندگی و باغچه‌ای که با حوصله رشد می‌کند.',
  },
  experts: {
    title: 'مشاوران و روابط',
    subtitle: 'در کنار مراقبت‌های روزانه، کمک گرفتن از یک متخصص مطمئن نشانه‌ی احترام به خودت است.',
  },
};

export function GrowthView({
  state,
  initialSubTab,
  onDeleteMood,
  onAddSleep,
  onDeleteSleep,
  onAddDiary,
  onDeleteDiary,
  onAddGratitude,
  onDeleteGratitude,
  onAddWorry,
  onToggleWorryResolved,
  onDeleteWorry,
  onChangeWorryTime,
  onToggleSkill,
  onToggleGriefStep,
  onAddLetter,
  onOpenLetter,
  onDeleteLetter,
  onAddCbt,
  onAddScreening,
  onAddDiscovery,
  onStartPlan,
  onTogglePlanDay,
  onToggleCourseDay,
  onAddBooking,
  onCancelBooking,
  onJump,
}: GrowthViewProps) {
  const [pillar, setPillar] = useState<PillarId>('mood');
  const [moodPane, setMoodPane] = useState<'overview' | 'sleep'>('overview');
  const [chartRange, setChartRange] = useState<'month' | 'week'>('month');
  const [journalPane, setJournalPane] = useState<'diary' | 'gratitude' | 'letters'>('diary');
  const [worryPane, setWorryPane] = useState<'box' | 'cbt'>('box');
  const [learnPane, setLearnPane] = useState<'tests' | 'plans' | 'skills' | 'garden'>('tests');
  const [expertsPane, setExpertsPane] = useState<'specialists' | 'guides'>('specialists');

  // Sleep form
  const [bedtime, setBedtime] = useState('23:30');
  const [wakeTime, setWakeTime] = useState('07:15');
  const [quality, setQuality] = useState<1 | 2 | 3 | 4 | 5>(4);
  const [sleepNote, setSleepNote] = useState('');
  const [sleepSaved, setSleepSaved] = useState(false);

  // Gratitude state
  const [g1, setG1] = useState('');
  const [g2, setG2] = useState('');
  const [g3, setG3] = useState('');
  const [gTag, setGTag] = useState<string>(GOOD_FEELING_TAGS[0]);
  const [gNote, setGNote] = useState('');
  const [gSearch, setGSearch] = useState('');
  const [gSaved, setGSaved] = useState(false);

  // Diary state
  const [diaryTitle, setDiaryTitle] = useState('');
  const [diaryBody, setDiaryBody] = useState('');
  const [diaryMood, setDiaryMood] = useState<MoodId>('calm');
  const [diarySearch, setDiarySearch] = useState('');
  const [diarySaved, setDiarySaved] = useState(false);

  // CBT state
  const [cbtContext, setCbtContext] = useState('');
  const [cbtThought, setCbtThought] = useState('');
  const [cbtLoading, setCbtLoading] = useState(false);
  const [cbtError, setCbtError] = useState<string | null>(null);

  // Assessments
  const [activeAssessment, setActiveAssessment] = useState<'gad7' | 'phq9' | string>('gad7');
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [lastAssessSummary, setLastAssessSummary] = useState<string | null>(null);

  useEffect(() => {
    if (!initialSubTab) return;
    if (initialSubTab === 'mood') {
      setPillar('mood');
      setMoodPane('overview');
    } else if (initialSubTab === 'sleep') {
      setPillar('mood');
      setMoodPane('sleep');
    } else if (initialSubTab === 'journal') {
      setPillar('journal');
      setJournalPane('diary');
    } else if (initialSubTab === 'gratitude') {
      setPillar('journal');
      setJournalPane('gratitude');
    } else if (initialSubTab === 'letters') {
      setPillar('journal');
      setJournalPane('letters');
    } else if (initialSubTab === 'worry') {
      setPillar('worry');
      setWorryPane('box');
    } else if (initialSubTab === 'cbt') {
      setPillar('worry');
      setWorryPane('cbt');
    } else if (initialSubTab === 'tests') {
      setPillar('learn');
      setLearnPane('tests');
    } else if (initialSubTab === 'plans') {
      setPillar('learn');
      setLearnPane('plans');
    } else if (initialSubTab === 'skills') {
      setPillar('learn');
      setLearnPane('skills');
    } else if (initialSubTab === 'garden') {
      setPillar('learn');
      setLearnPane('garden');
    } else if (initialSubTab === 'experts') {
      if (state.settings.modules.experts) {
        setPillar('experts');
        setExpertsPane('specialists');
      } else {
        setPillar('experts');
        setExpertsPane('guides');
      }
    }
  }, [initialSubTab, state.settings.modules.experts]);

  const handleSaveSleep = () => {
    const durationHours = calculateSleepHours(bedtime, wakeTime);
    onAddSleep({
      id: createId('slp'),
      date: getTodayKey(),
      bedtime,
      wakeTime,
      durationHours,
      quality,
      note: sleepNote.trim() || undefined,
      createdAt: new Date().toISOString(),
    });
    setSleepNote('');
    setSleepSaved(true);
    window.setTimeout(() => setSleepSaved(false), 2400);
  };

  const handleSaveDiary = () => {
    if (!diaryBody.trim()) return;
    onAddDiary({
      id: createId('dry'),
      title: diaryTitle.trim() || 'یادداشت امروز',
      body: diaryBody.trim(),
      mood: diaryMood,
      createdAt: new Date().toISOString(),
    });
    setDiaryTitle('');
    setDiaryBody('');
    setDiarySaved(true);
    window.setTimeout(() => setDiarySaved(false), 2400);
  };

  const handleSaveGratitude = () => {
    const items = [g1, g2, g3].map((x) => x.trim()).filter(Boolean);
    if (items.length === 0 && !gNote.trim()) return;
    onAddGratitude({
      id: createId('grt'),
      items: items.length > 0 ? items : [gNote.trim()],
      feelingTag: gTag,
      note: items.length > 0 ? gNote.trim() || undefined : undefined,
      createdAt: new Date().toISOString(),
    });
    setG1('');
    setG2('');
    setG3('');
    setGNote('');
    setGSaved(true);
    window.setTimeout(() => setGSaved(false), 2400);
  };

  const handleCbtAnalyze = async () => {
    if (!cbtThought.trim() || cbtLoading) return;
    setCbtError(null);
    setCbtLoading(true);
    const saveLocal = () => {
      const local = buildLocalCbtReframe(cbtContext, cbtThought);
      onAddCbt({
        id: createId('cbt'),
        context: cbtContext.trim() || 'موقعیت روزمره',
        thought: cbtThought.trim(),
        pattern: local.pattern,
        evidenceCheck: local.evidenceCheck,
        balancedThought: local.balancedThought,
        controlStep: local.controlStep,
        createdAt: new Date().toISOString(),
      });
      setCbtContext('');
      setCbtThought('');
    };

    if (state.settings.localOnlyMode || !navigator.onLine) {
      saveLocal();
      setCbtLoading(false);
      return;
    }

    try {
      const res = await fetch('/api/cbt-reframe', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({context: cbtContext, thought: cbtThought}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'خطا');
      onAddCbt({
        id: createId('cbt'),
        context: cbtContext.trim() || 'موقعیت روزمره',
        thought: cbtThought.trim(),
        pattern: data.pattern,
        evidenceCheck: data.evidenceCheck,
        balancedThought: data.balancedThought,
        controlStep: data.controlStep,
        createdAt: new Date().toISOString(),
      });
      setCbtContext('');
      setCbtThought('');
    } catch {
      saveLocal();
    } finally {
      setCbtLoading(false);
    }
  };

  const handleSubmitAssessment = () => {
    if (activeAssessment === 'gad7' || activeAssessment === 'phq9') {
      const qs = activeAssessment === 'gad7' ? GAD7_QUESTIONS : PHQ9_QUESTIONS;
      const type = activeAssessment === 'gad7' ? 'GAD-7' : 'PHQ-9';
      const score = qs.reduce((sum, _, idx) => sum + (answers[idx] ?? 0), 0);
      const severity = getSeverity(type, score);
      onAddScreening({
        id: createId('scr'),
        type,
        score,
        maxScore: qs.length * 3,
        severity,
        createdAt: new Date().toISOString(),
      });
      setLastAssessSummary(
        `${type}: ${toPersianDigits(score)} از ${toPersianDigits(qs.length * 3)} · ${severity}`,
      );
      setAnswers({});
    } else {
      const quiz = SELF_DISCOVERY_QUIZZES.find((q) => q.id === activeAssessment);
      if (!quiz) return;
      const score = quiz.questions.reduce((sum, _, idx) => sum + (answers[idx] ?? 0), 0);
      const res =
        quiz.results.find((r) => score <= r.maxScore) || quiz.results[quiz.results.length - 1];
      onAddDiscovery({
        id: createId('dis'),
        quizId: quiz.id,
        quizTitle: quiz.title,
        score,
        maxScore: quiz.questions.length * 3,
        label: res.label,
        summary: res.summary,
        nextStep: res.nextStep,
        createdAt: new Date().toISOString(),
      });
      setLastAssessSummary(`${quiz.title}: ${res.label} — ${res.summary}`);
      setAnswers({});
    }
  };

  const moodCounts = MOOD_OPTIONS.map((m) => ({
    ...m,
    count: state.moods.filter((e) => e.mood === m.id).length,
  }));
  const maxMoodCount = Math.max(1, ...moodCounts.map((m) => m.count));

  const filteredDiary = state.diary.filter(
    (d) =>
      !diarySearch.trim() ||
      d.title.includes(diarySearch) ||
      d.body.includes(diarySearch),
  );

  const weekAgoMs = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const weeklyGratitudeCount = state.gratitude.filter(
    (entry) => new Date(entry.createdAt).getTime() >= weekAgoMs,
  ).length;
  const totalGoodItems = state.gratitude.reduce((sum, e) => sum + e.items.length, 0);

  const filteredGratitude = state.gratitude.filter((entry) => {
    if (!gSearch.trim()) return true;
    const q = gSearch.trim();
    return (
      entry.items.some((i) => i.includes(q)) ||
      (entry.feelingTag && entry.feelingTag.includes(q)) ||
      (entry.note && entry.note.includes(q))
    );
  });

  const pillars: Array<{
    id: PillarId;
    label: string;
    shortDesc: string;
    icon: typeof BarChart3;
  }> = [
    {id: 'mood', label: 'حال و خواب', shortDesc: 'نمودار و الگوی روزها', icon: BarChart3},
    {id: 'journal', label: 'نوشتن', shortDesc: 'دفترچه، شکرگزاری، نامه', icon: BookOpen},
    {id: 'worry', label: 'ذهن و نگرانی', shortDesc: 'صندوقچه، مالی و فکرسنج', icon: Compass},
    {id: 'learn', label: 'مسیر و شناخت', shortDesc: 'ارزیابی، برنامه و باغچه', icon: GraduationCap},
    ...(state.settings.modules.experts
      ? [{id: 'experts' as PillarId, label: 'مشاوران', shortDesc: 'متخصص و راهنمای روابط', icon: Stethoscope}]
      : [{id: 'experts' as PillarId, label: 'روابط', shortDesc: 'راهنما و پرسش‌های رایج', icon: Users}]),
  ];

  const selectPillar = (id: PillarId) => {
    if (id !== pillar) triggerHaptic('select');
    setPillar(id);
  };

  return (
    <div className="space-y-6 animate-enter">
      {/* Calm editorial header — single quiet purpose */}
      <section className="rounded-3xl bg-[#FBF6EE] dark:bg-[#1B221F] border border-[#E7DAC6] dark:border-[#2B3934] px-6 py-6 sm:px-8 sm:py-7">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-medium text-[#7A6B58] dark:text-[#A3B3AD]">
            رشد و مراقبت روزانه · همه‌ی یادداشت‌ها فقط روی دستگاه خودت می‌ماند
          </p>
          <h1 className="font-companion-literary text-2xl sm:text-[2rem] font-semibold text-[#2C251C] dark:text-[#F4EFE6] leading-snug">
            {PILLAR_INTRO[pillar].title}
          </h1>
          <p className="font-companion-soft text-[17px] text-[#5B5043] dark:text-[#C2CEC9] leading-[1.85]">
            {PILLAR_INTRO[pillar].subtitle}
          </p>
        </div>
      </section>

      {/* 5 Crystal-Clear Top Pillars — zero mixed concepts */}
      <nav
        aria-label="بخش‌های رشد و آگاهی"
        className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5"
      >
        {pillars.map((item) => {
          const Icon = item.icon;
          const active = pillar === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => selectPillar(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`min-h-[66px] text-right px-4 py-3 rounded-2xl border transition-colors cursor-pointer flex items-center gap-3 ${
                active
                  ? 'bg-[#14534A] dark:bg-[#75C2B2] border-transparent text-white dark:text-[#0C1412]'
                  : 'sanctuary-surface text-[#221F1A] dark:text-[#F4EFE6] hover:border-[#14534A]/40 dark:hover:border-[#75C2B2]/40'
              }`}
            >
              <Icon className="h-[19px] w-[19px] shrink-0" />
              <span className="min-w-0">
                <span className="block text-[13px] font-bold leading-tight truncate">
                  {item.label}
                </span>
                <span
                  className={`block text-[11px] mt-0.5 truncate ${
                    active ? 'text-white/80 dark:text-[#0C1412]/75' : 'text-[#7A6F61] dark:text-[#8E9F99]'
                  }`}
                >
                  {item.shortDesc}
                </span>
              </span>
            </button>
          );
        })}
      </nav>

      {/* PILLAR 1: MOOD & SLEEP ONLY */}
      {pillar === 'mood' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4DACA] dark:border-[#2A3B37] pb-3">
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F0E9DE] dark:bg-[#1B2623]">
              <button
                type="button"
                onClick={() => setMoodPane('overview')}
                className={`min-h-[38px] px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  moodPane === 'overview'
                    ? 'bg-white dark:bg-[#273631] text-[#14534A] dark:text-[#8FD2C4] shadow-sm'
                    : 'text-[#5C5347] dark:text-[#A4B3AE]'
                }`}
              >
                <BarChart3 className="h-3.5 w-3.5" />
                <span>نمودار و روند</span>
              </button>
              <button
                type="button"
                onClick={() => setMoodPane('sleep')}
                className={`min-h-[38px] px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  moodPane === 'sleep'
                    ? 'bg-white dark:bg-[#273631] text-[#14534A] dark:text-[#8FD2C4] shadow-sm'
                    : 'text-[#5C5347] dark:text-[#A4B3AE]'
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
                <span>ثبت و سابقه‌ی خواب</span>
              </button>
            </div>

            {moodPane === 'overview' && (
              <div className="inline-flex items-center gap-1 text-xs">
                <button
                  type="button"
                  onClick={() => setChartRange('month')}
                  className={`min-h-[36px] px-3 rounded-lg cursor-pointer transition-colors ${
                    chartRange === 'month'
                      ? 'bg-[#14534A]/10 dark:bg-[#75C2B2]/15 text-[#14534A] dark:text-[#8FD2C4] font-semibold'
                      : 'text-[#6E7D79] dark:text-[#8E9F99]'
                  }`}
                >
                  مقایسه ماهانه
                </button>
                <button
                  type="button"
                  onClick={() => setChartRange('week')}
                  className={`min-h-[36px] px-3 rounded-lg cursor-pointer transition-colors ${
                    chartRange === 'week'
                      ? 'bg-[#14534A]/10 dark:bg-[#75C2B2]/15 text-[#14534A] dark:text-[#8FD2C4] font-semibold'
                      : 'text-[#6E7D79] dark:text-[#8E9F99]'
                  }`}
                >
                  ۷ روز اخیر
                </button>
              </div>
            )}
          </div>

          {moodPane === 'overview' && (
            <div className="space-y-5">
              {chartRange === 'month' ? (
                <MonthlyMoodSleepChart
                  moods={state.moods}
                  sleep={state.sleep}
                  isDark={state.settings.theme === 'dark'}
                />
              ) : (
                <MoodTrendChart moods={state.moods} isDark={state.settings.theme === 'dark'} />
              )}

              {state.moods.length > 0 && (() => {
                const triggerCounts = new Map<string, number>();
                const weekdayCounts = new Map<string, number>();
                const dayFmt = new Intl.DateTimeFormat('fa-IR', {weekday: 'long'});
                state.moods.forEach((m) => {
                  if (m.trigger) triggerCounts.set(m.trigger, (triggerCounts.get(m.trigger) || 0) + 1);
                  const wd = dayFmt.format(new Date(m.createdAt));
                  weekdayCounts.set(wd, (weekdayCounts.get(wd) || 0) + 1);
                });
                const topTrigger = [...triggerCounts.entries()].sort((a, b) => b[1] - a[1])[0];
                const topDay = [...weekdayCounts.entries()].sort((a, b) => b[1] - a[1])[0];
                const avgSleep = state.sleep.length
                  ? (state.sleep.reduce((s, x) => s + x.durationHours, 0) / state.sleep.length).toFixed(1)
                  : null;
                return (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 py-2 border-y border-[#E4DACA] dark:border-[#2A3B37]">
                    <div className="space-y-0.5 py-2">
                      <p className="text-xs text-[#7A6F61] dark:text-[#8E9F99]">تکرارشونده‌ترین موضوع</p>
                      <p className="text-sm font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                        {topTrigger ? `${topTrigger[0]} · ${toPersianDigits(topTrigger[1])} بار` : 'هنوز مشخص نشده'}
                      </p>
                    </div>
                    <div className="space-y-0.5 py-2">
                      <p className="text-xs text-[#7A6F61] dark:text-[#8E9F99]">پرحضورترین روز هفته</p>
                      <p className="text-sm font-bold text-[#14534A] dark:text-[#75C2B2]">
                        {topDay ? `${topDay[0]} · ${toPersianDigits(topDay[1])} بار` : '—'}
                      </p>
                    </div>
                    <div className="space-y-0.5 py-2">
                      <p className="text-xs text-[#7A6F61] dark:text-[#8E9F99]">میانگین خواب شبانه</p>
                      <p className="text-sm font-bold text-[#2E5C8A] dark:text-[#8EC0EE] tabular-nums">
                        {avgSleep ? `${toPersianDigits(avgSleep)} ساعت` : 'پس از ثبت خواب دیده می‌شود'}
                      </p>
                    </div>
                  </div>
                );
              })()}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <div className="lg:col-span-6 sanctuary-surface rounded-3xl p-6 space-y-4">
                  <h2 className="text-base font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                    پراکندگی حال‌ها ({toPersianDigits(state.moods.length)})
                  </h2>
                  <div className="space-y-3">
                    {moodCounts.map((m) => (
                      <div key={m.id} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-medium text-[#221F1A] dark:text-[#F4EFE6]">
                            {m.label}
                          </span>
                          <span className="text-[#7A6F61] dark:text-[#8E9F99] tabular-nums">
                            {toPersianDigits(m.count)} بار
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-[#EFE9DF] dark:bg-[#1E2B27] overflow-hidden">
                          <div
                            className={`h-full rounded-full ${m.barClass} transition-all duration-300`}
                            style={{width: `${(m.count / maxMoodCount) * 100}%`}}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-6 sanctuary-surface rounded-3xl p-6 space-y-3">
                  <h2 className="text-base font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                    حال‌های ثبت‌شده‌ی اخیر
                  </h2>
                  <div className="divide-y divide-[#ECE3D5] dark:divide-[#263530] max-h-72 overflow-y-auto">
                    {state.moods.length === 0 ? (
                      <p className="font-companion-soft text-[16px] text-[#7A6F61] dark:text-[#96A8A2] py-8 text-center">
                        هر وقت خواستی از صفحه‌ی «امروز» حالت را انتخاب کن تا کم‌کم الگوی روزهایت روشن شود.
                      </p>
                    ) : (
                      state.moods.slice(0, 15).map((entry) => {
                        const meta = MOOD_OPTIONS.find((x) => x.id === entry.mood);
                        return (
                          <div
                            key={entry.id}
                            className="flex items-start justify-between gap-3 py-3"
                          >
                            <div>
                              <p className="text-sm font-semibold text-[#221F1A] dark:text-[#F4EFE6]">
                                {meta?.label}
                                {entry.trigger ? (
                                  <span className="font-normal text-[#7A6F61] dark:text-[#96A8A2]">
                                    {' '}· {entry.trigger}
                                  </span>
                                ) : null}
                              </p>
                              {entry.note && !state.settings.hidePrivateNotes && (
                                <p className="text-xs text-[#5C5347] dark:text-[#B6C2BC] mt-0.5 leading-relaxed">
                                  {entry.note}
                                </p>
                              )}
                              <p className="text-[11px] text-[#857867] dark:text-[#849690] mt-0.5">
                                {formatPersianDate(entry.createdAt)}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => onDeleteMood(entry.id)}
                              aria-label="حذف"
                              className="p-2 text-[#9E473C] hover:bg-[#F6E8E5] dark:hover:bg-[#311F1C] rounded-lg cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {moodPane === 'sleep' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-5 sanctuary-surface rounded-3xl p-6 space-y-4">
                <h2 className="text-base font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                  ثبت خواب دیشب
                </h2>
                <div className="grid grid-cols-2 gap-3">
                  <label className="text-xs text-[#5C5347] dark:text-[#A4B3AE] space-y-1.5">
                    <span>ساعت خواب</span>
                    <input
                      type="time"
                      value={bedtime}
                      onChange={(e) => setBedtime(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#0E1514] px-3 text-sm tabular-nums"
                    />
                  </label>
                  <label className="text-xs text-[#5C5347] dark:text-[#A4B3AE] space-y-1.5">
                    <span>ساعت بیداری</span>
                    <input
                      type="time"
                      value={wakeTime}
                      onChange={(e) => setWakeTime(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#0E1514] px-3 text-sm tabular-nums"
                    />
                  </label>
                </div>

                <div className="space-y-2">
                  <p className="text-xs text-[#5C5347] dark:text-[#A4B3AE]">
                    کیفیت استراحت · مدت خواب:{' '}
                    <strong className="text-[#14534A] dark:text-[#75C2B2] tabular-nums">
                      {toPersianDigits(calculateSleepHours(bedtime, wakeTime))} ساعت
                    </strong>
                  </p>
                  <div className="grid grid-cols-5 gap-2">
                    {([1, 2, 3, 4, 5] as const).map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => setQuality(q)}
                        className={`min-h-[42px] rounded-xl text-sm font-bold tabular-nums cursor-pointer ${
                          quality === q
                            ? 'bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1412]'
                            : 'bg-[#F0E9DE] dark:bg-[#1E2B27] text-[#5C5347] dark:text-[#A4B3AE]'
                        }`}
                      >
                        {toPersianDigits(q)}
                      </button>
                    ))}
                  </div>
                </div>

                <input
                  type="text"
                  value={sleepNote}
                  onChange={(e) => setSleepNote(e.target.value)}
                  placeholder="نکته‌ای درباره خواب دیشب (اختیاری)"
                  className="w-full min-h-[44px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#0E1514] px-3.5 text-sm"
                />

                <button
                  type="button"
                  onClick={handleSaveSleep}
                  className="w-full min-h-[48px] rounded-xl bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1412] text-sm font-semibold cursor-pointer"
                >
                  ذخیره خواب دیشب
                </button>

                {sleepSaved && (
                  <p className="text-xs font-medium text-[#14534A] dark:text-[#75C2B2] text-center">
                    ثبت شد؛ خواب تو روی نمودار ماهانه نیز افزوده شد.
                  </p>
                )}
              </div>

              <div className="lg:col-span-7 sanctuary-surface rounded-3xl p-6 space-y-3">
                <h2 className="text-base font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                  سابقه‌ی خواب ({toPersianDigits(state.sleep.length)})
                </h2>
                {state.sleep.length === 0 ? (
                  <p className="font-companion-soft text-[16px] text-[#7A6F61] dark:text-[#96A8A2] py-10 text-center">
                    با ثبت چند شب خواب، ارتباطش با حال روزهایت در نمودار ماهانه روشن‌تر می‌شود.
                  </p>
                ) : (
                  <div className="divide-y divide-[#ECE3D5] dark:divide-[#263530] max-h-96 overflow-y-auto">
                    {state.sleep.map((s) => (
                      <div key={s.id} className="flex items-center justify-between gap-3 py-3.5">
                        <div className="text-sm">
                          <p className="font-semibold text-[#221F1A] dark:text-[#F4EFE6] tabular-nums">
                            {toPersianDigits(s.durationHours)} ساعت · کیفیت {toPersianDigits(s.quality)} از ۵
                          </p>
                          <p className="text-xs text-[#7A6F61] dark:text-[#8E9F99] tabular-nums mt-0.5">
                            {toPersianDigits(s.bedtime)} تا {toPersianDigits(s.wakeTime)} ·{' '}
                            {formatPersianDate(s.createdAt)}
                          </p>
                          {s.note && (
                            <p className="text-xs text-[#5C5347] dark:text-[#B6C2BC] mt-1">{s.note}</p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => onDeleteSleep(s.id)}
                          aria-label="حذف"
                          className="p-2 text-[#9E473C] hover:bg-[#F6E8E5] dark:hover:bg-[#311F1C] rounded-lg cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* PILLAR 2: PERSONAL WRITING ONLY (Diary · Gratitude · Letters) */}
      {pillar === 'journal' && (
        <div className="space-y-5">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#F0E9DE] dark:bg-[#1B2623]">
            {(
              [
                {id: 'diary', label: 'یادداشت روزانه', icon: BookOpen},
                {id: 'gratitude', label: 'شکرگزاری', icon: Heart},
                {id: 'letters', label: 'نامه‌ها (رهایی و آینده)', icon: Feather},
              ] as const
            ).map((j) => {
              const Icon = j.icon;
              return (
                <button
                  key={j.id}
                  type="button"
                  onClick={() => setJournalPane(j.id)}
                  className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    journalPane === j.id
                      ? 'bg-white dark:bg-[#273631] text-[#14534A] dark:text-[#8FD2C4] shadow-sm'
                      : 'text-[#5C5347] dark:text-[#A4B3AE]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{j.label}</span>
                </button>
              );
            })}
          </div>

          {journalPane === 'diary' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-5 sanctuary-surface rounded-3xl p-6 space-y-4">
                <div>
                  <h2 className="text-base font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                    صفحه‌ی امروز
                  </h2>
                  <p className="text-xs text-[#7A6F61] dark:text-[#96A8A2] mt-0.5">
                    هر چه می‌خواهی فقط برای خودت بماند، همین‌جا بنویس.
                  </p>
                </div>
                <input
                  type="text"
                  value={diaryTitle}
                  onChange={(e) => setDiaryTitle(e.target.value)}
                  placeholder="عنوان کوتاه (اختیاری)"
                  className="w-full min-h-[44px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#0E1514] px-3.5 text-sm"
                />
                <div className="flex flex-wrap gap-1.5">
                  {MOOD_OPTIONS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setDiaryMood(m.id)}
                      className={`min-h-[34px] px-3 rounded-lg text-xs cursor-pointer ${
                        diaryMood === m.id
                          ? `${m.softClass} ${m.textClass} font-semibold`
                          : 'bg-[#F0E9DE] dark:bg-[#1E2B27] text-[#5C5347] dark:text-[#A4B3AE]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
                <textarea
                  rows={5}
                  value={diaryBody}
                  onChange={(e) => setDiaryBody(e.target.value)}
                  placeholder="با خیال راحت و به زبان خودت بنویس…"
                  className="w-full rounded-2xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#0E1514] p-4 font-companion-soft text-[16px]"
                />
                <button
                  type="button"
                  onClick={handleSaveDiary}
                  disabled={!diaryBody.trim()}
                  className="w-full min-h-[48px] rounded-xl bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1412] text-sm font-semibold cursor-pointer disabled:opacity-45"
                >
                  نگهداری یادداشت
                </button>
                {diarySaved && (
                  <p className="text-xs font-medium text-[#14534A] dark:text-[#75C2B2] text-center">
                    در دفترچه‌ی خصوصی همین دستگاه ذخیره شد.
                  </p>
                )}
              </div>

              <div className="lg:col-span-7 space-y-3">
                <input
                  type="search"
                  value={diarySearch}
                  onChange={(e) => setDiarySearch(e.target.value)}
                  placeholder="جستجو در یادداشت‌هایت…"
                  className="w-full min-h-[44px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-white dark:bg-[#141F1C] px-4 text-sm"
                />
                {filteredDiary.length === 0 ? (
                  <div className="sanctuary-surface rounded-3xl p-8 text-center font-companion-soft text-[16px] text-[#7A6F61] dark:text-[#96A8A2]">
                    دفترچه‌ات آماده است؛ هر وقت خواستي اولین یادداشتت را همین‌جا بگذار.
                  </div>
                ) : (
                  filteredDiary.map((d) => (
                    <article key={d.id} className="sanctuary-surface rounded-2xl p-5 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                            {d.title}
                          </h3>
                          <p className="text-[11px] text-[#7A6F61] dark:text-[#8E9F99]">
                            {formatPersianDate(d.createdAt)} ·{' '}
                            {MOOD_OPTIONS.find((x) => x.id === d.mood)?.label}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onDeleteDiary(d.id)}
                          aria-label="حذف یادداشت"
                          className="p-1.5 text-[#9E473C] hover:bg-[#F6E8E5] dark:hover:bg-[#311F1C] rounded-lg cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p className="font-companion-soft text-[16px] text-[#4C443A] dark:text-[#C5D1CC] leading-[1.9] whitespace-pre-line">
                        {state.settings.hidePrivateNotes ? '••• محتوای خصوصی پنهان شده است •••' : d.body}
                      </p>
                    </article>
                  ))
                )}
              </div>
            </div>
          )}

          {journalPane === 'gratitude' && (
            <div className="space-y-5">
              <div className="grid grid-cols-3 gap-4 py-2 border-b border-[#E4DACA] dark:border-[#2A3B37]">
                <div>
                  <p className="text-xs text-[#7A6F61] dark:text-[#8E9F99]">این هفته</p>
                  <p className="text-2xl font-bold text-[#14534A] dark:text-[#75C2B2] tabular-nums mt-0.5">
                    {toPersianDigits(weeklyGratitudeCount)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#7A6F61] dark:text-[#8E9F99]">کل یادداشت‌ها</p>
                  <p className="text-2xl font-bold text-[#221F1A] dark:text-[#F4EFE6] tabular-nums mt-0.5">
                    {toPersianDigits(state.gratitude.length)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#7A6F61] dark:text-[#8E9F99]">لحظه‌های خوب</p>
                  <p className="text-2xl font-bold text-[#9A6B26] dark:text-[#DDB976] tabular-nums mt-0.5">
                    {toPersianDigits(totalGoodItems)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <div className="lg:col-span-5 sanctuary-surface rounded-3xl p-6 space-y-4">
                  <div>
                    <h2 className="text-base font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                      شکرگزاری امروز
                    </h2>
                    <p className="text-xs text-[#7A6F61] dark:text-[#96A8A2] mt-0.5">
                      حتی یک چیز خیلی کوچک که امروز برایت آرامش داشت.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {GOOD_FEELING_TAGS.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => setGTag(tag)}
                        className={`min-h-[34px] px-3 rounded-lg text-xs font-medium cursor-pointer ${
                          gTag === tag
                            ? 'bg-[#F4ECDC] dark:bg-[#2B2316] text-[#8C5F20] dark:text-[#DDB976]'
                            : 'bg-[#F0E9DE] dark:bg-[#1E2B27] text-[#5C5347] dark:text-[#A4B3AE]'
                        }`}
                      >
                        {tag}
                      </button>
                    ))}
                  </div>

                  <div className="space-y-2.5">
                    {[
                      {val: g1, set: setG1, p: '۱. مثلاً: چای صبح را با حوصله نوشیدم'},
                      {val: g2, set: setG2, p: '۲. مثلاً: یک نفر حالم را پرسید'},
                      {val: g3, set: setG3, p: '۳. یک لحظه‌ی خوب دیگر (اختیاری)'},
                    ].map((f, i) => (
                      <input
                        key={i}
                        type="text"
                        value={f.val}
                        onChange={(e) => f.set(e.target.value)}
                        placeholder={f.p}
                        className="w-full min-h-[44px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#0E1514] px-3.5 text-sm"
                      />
                    ))}
                  </div>

                  <textarea
                    rows={3}
                    value={gNote}
                    onChange={(e) => setGNote(e.target.value)}
                    placeholder="اگر دوست داشتی چند کلمه بیشتر بنویس (اختیاری)"
                    className="w-full rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#0E1514] p-3 text-sm"
                  />

                  <button
                    type="button"
                    onClick={handleSaveGratitude}
                    disabled={!g1.trim() && !g2.trim() && !g3.trim() && !gNote.trim()}
                    className="w-full min-h-[46px] rounded-xl bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1412] text-sm font-semibold cursor-pointer disabled:opacity-45"
                  >
                    ذخیره قدردانی امروز
                  </button>

                  {gSaved && (
                    <p className="text-xs font-medium text-[#14534A] dark:text-[#75C2B2] text-center">
                      نگهداری شد تا روزهای سخت‌تر دوباره ببینی.
                    </p>
                  )}
                </div>

                <div className="lg:col-span-7 space-y-3">
                  <input
                    type="search"
                    value={gSearch}
                    onChange={(e) => setGSearch(e.target.value)}
                    placeholder="جستجو در لحظه‌های خوب…"
                    className="w-full min-h-[44px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-white dark:bg-[#141F1C] px-4 text-sm"
                  />
                  {filteredGratitude.length === 0 ? (
                    <div className="sanctuary-surface rounded-3xl p-8 text-center font-companion-soft text-[16px] text-[#7A6F61] dark:text-[#96A8A2]">
                      هر روز یک لحظه‌ی ساده را نگه دار؛ مرور همین‌ها در روزهای خستگی دلگرم‌کننده است.
                    </div>
                  ) : (
                    filteredGratitude.map((entry) => (
                      <div key={entry.id} className="sanctuary-surface rounded-2xl p-5 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="text-xs text-[#7A6F61] dark:text-[#8E9F99]">
                            <span>{formatPersianDate(entry.createdAt)}</span>
                            {entry.feelingTag && (
                              <>
                                <span className="mx-1.5">·</span>
                                <span className="font-semibold text-[#8C5F20] dark:text-[#DDB976]">
                                  {entry.feelingTag}
                                </span>
                              </>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => onDeleteGratitude(entry.id)}
                            aria-label="حذف"
                            className="p-1.5 text-[#9E473C] hover:bg-[#F6E8E5] dark:hover:bg-[#311F1C] rounded-lg cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <div className="space-y-1">
                          {entry.items.map((it, idx) => (
                            <p key={idx} className="font-companion-soft text-[16px] text-[#221F1A] dark:text-[#F4EFE6]">
                              <span className="text-[#14534A] dark:text-[#75C2B2] font-semibold tabular-nums ml-1.5">
                                {toPersianDigits(idx + 1)}.
                              </span>
                              {state.settings.hidePrivateNotes ? '••• یادداشت خصوصی •••' : it}
                            </p>
                          ))}
                        </div>
                        {entry.note && !state.settings.hidePrivateNotes && (
                          <p className="text-xs text-[#5C5347] dark:text-[#A4B3AE] pt-2 border-t border-[#ECE3D5] dark:border-[#263530] leading-relaxed">
                            {entry.note}
                          </p>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {journalPane === 'letters' && (
            <PeaceGardenAndLetters
              mode="letters"
              points={state.pet.points}
              letters={state.futureLetters}
              hidePrivateNotes={state.settings.hidePrivateNotes}
              onAddLetter={onAddLetter}
              onOpenLetter={onOpenLetter}
              onDeleteLetter={onDeleteLetter}
            />
          )}
        </div>
      )}

      {/* PILLAR 3: WORRY & HEAVY THOUGHTS ONLY */}
      {pillar === 'worry' && (
        <div className="space-y-5">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#F0E9DE] dark:bg-[#1B2623]">
            <button
              type="button"
              onClick={() => setWorryPane('box')}
              className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                worryPane === 'box'
                  ? 'bg-white dark:bg-[#273631] text-[#14534A] dark:text-[#8FD2C4] shadow-sm'
                  : 'text-[#5C5347] dark:text-[#A4B3AE]'
              }`}
            >
              صندوقچه‌ی نگرانی و فشار مالی
            </button>
            <button
              type="button"
              onClick={() => setWorryPane('cbt')}
              className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                worryPane === 'cbt'
                  ? 'bg-white dark:bg-[#273631] text-[#14534A] dark:text-[#8FD2C4] shadow-sm'
                  : 'text-[#5C5347] dark:text-[#A4B3AE]'
              }`}
            >
              بررسی فکرهای سنگین (فکرسنج)
            </button>
          </div>

          {worryPane === 'box' ? (
            <LifeStressTools
              worryItems={state.worryItems}
              worryTime={state.settings.worryTime}
              hidePrivateNotes={state.settings.hidePrivateNotes}
              onAddWorry={onAddWorry}
              onToggleWorryResolved={onToggleWorryResolved}
              onDeleteWorry={onDeleteWorry}
              onChangeWorryTime={onChangeWorryTime}
              onJump={onJump}
            />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-5 sanctuary-surface rounded-3xl p-6 space-y-4">
                <div>
                  <h2 className="text-base font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                    بررسی فکرهای سنگین
                  </h2>
                  <p className="text-xs text-[#7A6F61] dark:text-[#96A8A2] mt-1 leading-relaxed">
                    فکری که آزارت می‌دهد را بنویس تا با تکیه بر واقعیت، نگاه متعادل‌تر و آرام‌تری پیدا کنیم.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {['هیچ‌چیز درست نمی‌شود', 'همه از دست من ناراحتند', 'من از پسش برنمی‌آیم'].map((ex) => (
                    <button
                      key={ex}
                      type="button"
                      onClick={() => setCbtThought(ex)}
                      className="text-[11px] px-3 py-1.5 rounded-lg bg-[#F0E9DE] dark:bg-[#1E2B27] text-[#5C5347] dark:text-[#B6C2BC] cursor-pointer"
                    >
                      {ex}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={cbtContext}
                  onChange={(e) => setCbtContext(e.target.value)}
                  placeholder="در چه موقعیتی این فکر آمد؟ (اختیاری)"
                  className="w-full min-h-[44px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#0E1514] px-3.5 text-sm"
                />
                <textarea
                  rows={4}
                  value={cbtThought}
                  onChange={(e) => setCbtThought(e.target.value)}
                  placeholder="فکر نگران‌کننده را همان‌طور که هست بنویس…"
                  className="w-full rounded-2xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#0E1514] p-3.5 font-companion-soft text-[16px]"
                />
                <button
                  type="button"
                  onClick={() => void handleCbtAnalyze()}
                  disabled={!cbtThought.trim() || cbtLoading}
                  className="w-full min-h-[48px] rounded-xl bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1412] text-sm font-semibold cursor-pointer disabled:opacity-45"
                >
                  {cbtLoading ? 'در حال بررسی…' : 'بررسی با نگاه واقع‌بینانه'}
                </button>
                {cbtError && <p className="text-xs text-[#9E473C]">{cbtError}</p>}
              </div>

              <div className="lg:col-span-7 space-y-3">
                {state.cbt.length === 0 ? (
                  <div className="sanctuary-surface rounded-3xl p-8 text-center font-companion-soft text-[16px] text-[#7A6F61] dark:text-[#96A8A2]">
                    فکرهایی که بررسی می‌کنی این‌جا می‌مانند تا ببینی ذهن چطور با آرامش به تعادل می‌رسد.
                  </div>
                ) : (
                  state.cbt.map((item) => (
                    <div key={item.id} className="sanctuary-surface rounded-2xl p-5 space-y-2">
                      <p className="text-xs text-[#7A6F61] dark:text-[#8E9F99]">
                        {item.context} · الگوی فکری: <strong className="text-[#221F1A] dark:text-[#F4EFE6]">{item.pattern}</strong>
                      </p>
                      <p className="text-sm text-[#9E473C] dark:text-[#E1988E]">
                        «{item.thought}»
                      </p>
                      <p className="font-companion-soft text-[16px] text-[#14534A] dark:text-[#75C2B2] font-medium">
                        نگاه متعادل‌تر: {item.balancedThought}
                      </p>
                      <p className="text-xs text-[#5C5347] dark:text-[#A4B3AE]">
                        گامی که دست توست: {item.controlStep}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* PILLAR 4: LEARN & SELF-DISCOVERY (Tests · 7-Day Plans · Skills · Garden) */}
      {pillar === 'learn' && (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[#F0E9DE] dark:bg-[#1B2623] w-fit">
            {(
              [
                {id: 'tests', label: 'ارزیابی حال روحی'},
                {id: 'plans', label: 'برنامه‌ها و دوره‌ها'},
                {id: 'skills', label: 'مهارت‌ها و سوگ'},
                {id: 'garden', label: 'باغچه‌ی آرامش'},
              ] as const
            ).map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => setLearnPane(sub.id)}
                className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  learnPane === sub.id
                    ? 'bg-white dark:bg-[#273631] text-[#14534A] dark:text-[#8FD2C4] shadow-sm'
                    : 'text-[#5C5347] dark:text-[#A4B3AE]'
                }`}
              >
                {sub.label}
              </button>
            ))}
          </div>

          {learnPane === 'tests' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-4 space-y-2">
                {[
                  {id: 'gad7', title: 'بررسی اضطراب (GAD-7)', sub: '۷ پرسش کوتاه · بدون نمره‌ی قضاوتی'},
                  {id: 'phq9', title: 'بررسی خلق و خو (PHQ-9)', sub: '۹ پرسش کوتاه برای شناخت حال این روزها'},
                  ...SELF_DISCOVERY_QUIZZES.map((q) => ({id: q.id, title: q.title, sub: q.subtitle})),
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveAssessment(item.id);
                      setAnswers({});
                      setLastAssessSummary(null);
                    }}
                    className={`w-full text-right p-4 rounded-2xl border cursor-pointer transition-colors ${
                      activeAssessment === item.id
                        ? 'bg-[#E7F1EE] dark:bg-[#19302B] border-[#14534A]/40'
                        : 'sanctuary-surface'
                    }`}
                  >
                    <p className="text-sm font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                      {item.title}
                    </p>
                    <p className="text-xs text-[#7A6F61] dark:text-[#8E9F99] mt-0.5">{item.sub}</p>
                  </button>
                ))}
              </div>

              <div className="lg:col-span-8 sanctuary-surface rounded-3xl p-6 space-y-5">
                {lastAssessSummary && (
                  <div className="rounded-2xl bg-[#E7F1EE] dark:bg-[#19302B] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="text-sm font-semibold text-[#14534A] dark:text-[#75C2B2]">
                      {lastAssessSummary}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        onStartPlan(
                          activeAssessment === 'gad7'
                            ? 'anxiety'
                            : activeAssessment === 'phq9'
                              ? 'mood'
                              : 'balance',
                          activeAssessment.toUpperCase(),
                        )
                      }
                      className="min-h-[38px] px-4 rounded-xl bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1412] text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      شروع مسیر ۷ روزه
                    </button>
                  </div>
                )}

                {(() => {
                  const qs =
                    activeAssessment === 'gad7'
                      ? GAD7_QUESTIONS
                      : activeAssessment === 'phq9'
                        ? PHQ9_QUESTIONS
                        : SELF_DISCOVERY_QUIZZES.find((q) => q.id === activeAssessment)?.questions || [];
                  return (
                    <div className="space-y-4">
                      <p className="text-xs text-[#7A6F61] dark:text-[#96A8A2] flex items-center gap-1.5">
                        <ShieldCheck className="h-4 w-4 text-[#14534A] dark:text-[#75C2B2]" />
                        <span>این پرسشنامه تشخیص پزشکی نیست؛ فقط برای شناخت آرام‌تر حال این روزهاست.</span>
                      </p>
                      {qs.map((q, idx) => (
                        <div
                          key={idx}
                          className="pb-4 border-b border-[#ECE3D5] dark:border-[#263530] space-y-2.5"
                        >
                          <p className="font-companion-soft text-[16px] font-medium text-[#221F1A] dark:text-[#F4EFE6]">
                            {toPersianDigits(idx + 1)}. {q}
                          </p>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {SCREENER_OPTIONS.map((opt) => (
                              <button
                                key={opt.value}
                                type="button"
                                onClick={() => setAnswers((prev) => ({...prev, [idx]: opt.value}))}
                                className={`min-h-[40px] rounded-xl text-xs cursor-pointer ${
                                  answers[idx] === opt.value
                                    ? 'bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1412] font-semibold'
                                    : 'bg-[#F2ECE3] dark:bg-[#1E2B27] text-[#5C5347] dark:text-[#A4B3AE]'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={handleSubmitAssessment}
                        className="w-full min-h-[48px] rounded-xl bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1412] text-sm font-semibold cursor-pointer"
                      >
                        مشاهده و نگهداری نتیجه
                      </button>
                    </div>
                  );
                })()}
              </div>
            </div>
          )}

          {learnPane === 'plans' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {(['anxiety', 'mood', 'balance'] as WellnessPlanKind[]).map((kind) => {
                  const p = SEVEN_DAY_PLANS[kind];
                  const isActive = state.wellnessPlan?.kind === kind;
                  return (
                    <div
                      key={kind}
                      className="sanctuary-surface rounded-2xl p-5 flex flex-col justify-between gap-4"
                    >
                      <div>
                        <h3 className="text-sm font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                          {p.title}
                        </h3>
                        <p className="text-xs text-[#7A6F61] dark:text-[#96A8A2] mt-1 leading-relaxed">
                          {p.subtitle}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onStartPlan(kind, p.title)}
                        className={`min-h-[42px] rounded-xl text-xs font-semibold cursor-pointer ${
                          isActive
                            ? 'bg-[#E7F1EE] dark:bg-[#19302B] text-[#14534A] dark:text-[#75C2B2]'
                            : 'bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1412]'
                        }`}
                      >
                        {isActive ? 'مسیر فعال تو' : 'انتخاب این مسیر'}
                      </button>
                    </div>
                  );
                })}
              </div>

              {state.wellnessPlan && (
                <div className="sanctuary-surface rounded-3xl p-6 space-y-3">
                  <h2 className="text-base font-bold flex items-center gap-2">
                    <CalendarCheck className="h-4 w-4 text-[#14534A] dark:text-[#75C2B2]" />
                    <span>مراحل {SEVEN_DAY_PLANS[state.wellnessPlan.kind].title}</span>
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {SEVEN_DAY_PLANS[state.wellnessPlan.kind].days.map((d) => {
                      const done = state.wellnessPlan!.completedDays.includes(d.day);
                      return (
                        <button
                          key={d.day}
                          type="button"
                          onClick={() => onTogglePlanDay(d.day)}
                          className={`text-right flex items-center justify-between gap-3 p-3.5 rounded-xl border cursor-pointer ${
                            done
                              ? 'bg-[#E7F1EE] dark:bg-[#19302B] border-[#14534A]/35'
                              : 'bg-[#FAF6F0] dark:bg-[#1B2623] border-transparent'
                          }`}
                        >
                          <div>
                            <p className="text-xs font-bold text-[#14534A] dark:text-[#75C2B2]">
                              روز {toPersianDigits(d.day)} · {d.title}
                            </p>
                            <p className="text-xs text-[#5C5347] dark:text-[#B6C2BC] mt-0.5">{d.task}</p>
                          </div>
                          <Check className={`h-4 w-4 shrink-0 ${done ? 'text-[#14534A]' : 'opacity-20'}`} />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {GUIDED_COURSES.map((course) => {
                  const doneDays = state.courseProgress[course.id] || [];
                  return (
                    <div key={course.id} className="sanctuary-surface rounded-3xl p-6 space-y-3">
                      <div>
                        <p className="text-xs text-[#7A6F61] dark:text-[#8E9F99]">{course.durationLabel}</p>
                        <h3 className="text-base font-bold mt-0.5">{course.title}</h3>
                        <p className="text-xs text-[#5C5347] dark:text-[#A4B3AE] mt-1">{course.subtitle}</p>
                      </div>
                      <div className="space-y-2">
                        {course.days.map((d) => {
                          const done = doneDays.includes(d.day);
                          return (
                            <button
                              key={d.day}
                              type="button"
                              onClick={() => onToggleCourseDay(course.id, d.day)}
                              className={`w-full text-right flex items-center justify-between gap-2 p-3 rounded-xl cursor-pointer ${
                                done
                                  ? 'bg-[#E7F1EE] dark:bg-[#19302B]'
                                  : 'bg-[#FAF6F0] dark:bg-[#1B2623]'
                              }`}
                            >
                              <div className="text-xs">
                                <p className="font-semibold">
                                  روز {toPersianDigits(d.day)}: {d.title}
                                </p>
                                <p className="text-[#7A6F61] dark:text-[#8E9F99] mt-0.5">{d.practice}</p>
                              </div>
                              <Check className={`h-4 w-4 shrink-0 ${done ? 'text-[#14534A]' : 'opacity-20'}`} />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {learnPane === 'skills' && (
            <SkillsClub
              completedSkillIds={state.completedSkillIds}
              griefStepsDone={state.griefStepsDone}
              onToggleSkill={onToggleSkill}
              onToggleGriefStep={onToggleGriefStep}
              onOpenThoughtChecker={() => {
                setPillar('worry');
                setWorryPane('cbt');
              }}
            />
          )}

          {learnPane === 'garden' && (
            <PeaceGardenAndLetters
              mode="garden"
              points={state.pet.points}
              letters={state.futureLetters}
              hidePrivateNotes={state.settings.hidePrivateNotes}
              onAddLetter={onAddLetter}
              onOpenLetter={onOpenLetter}
              onDeleteLetter={onDeleteLetter}
            />
          )}
        </div>
      )}

      {/* PILLAR 5: SPECIALISTS & HEALTHY RELATIONSHIPS ONLY */}
      {pillar === 'experts' && (
        <div className="space-y-5">
          {state.settings.modules.experts && (
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F0E9DE] dark:bg-[#1B2623]">
              <button
                type="button"
                onClick={() => setExpertsPane('specialists')}
                className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  expertsPane === 'specialists'
                    ? 'bg-white dark:bg-[#273631] text-[#14534A] dark:text-[#8FD2C4] shadow-sm'
                    : 'text-[#5C5347] dark:text-[#A4B3AE]'
                }`}
              >
                روان‌شناسان و رزرو جلسه
              </button>
              <button
                type="button"
                onClick={() => setExpertsPane('guides')}
                className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  expertsPane === 'guides'
                    ? 'bg-white dark:bg-[#273631] text-[#14534A] dark:text-[#8FD2C4] shadow-sm'
                    : 'text-[#5C5347] dark:text-[#A4B3AE]'
                }`}
              >
                راهنمای روابط و پرسش‌ها
              </button>
            </div>
          )}

          {state.settings.modules.experts && expertsPane === 'specialists' ? (
            <PsychologistsSection
              bookings={state.bookings}
              onAddBooking={onAddBooking}
              onCancelBooking={onCancelBooking}
            />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="sanctuary-surface rounded-3xl p-6 space-y-4">
                <h2 className="text-base font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                  نکات آرام برای روابط سالم
                </h2>
                <div className="divide-y divide-[#ECE3D5] dark:divide-[#263530]">
                  {RELATIONSHIP_GUIDES.map((g) => (
                    <div key={g.id} className="py-3.5 first:pt-0 last:pb-0">
                      <p className="text-xs font-bold text-[#14534A] dark:text-[#75C2B2]">{g.title}</p>
                      <p className="text-xs text-[#5C5347] dark:text-[#A4B3AE] mt-1 leading-relaxed">
                        {g.summary}
                      </p>
                      <p className="text-xs text-[#221F1A] dark:text-[#F4EFE6] mt-1.5">{g.practice}</p>
                    </div>
                  ))}
                </div>
              </div>
              <div className="sanctuary-surface rounded-3xl p-6 space-y-4">
                <h2 className="text-base font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                  پرسش‌های رایج
                </h2>
                <div className="divide-y divide-[#ECE3D5] dark:divide-[#263530]">
                  {COMMUNITY_QA.map((qa) => (
                    <div key={qa.id} className="py-3.5 first:pt-0 last:pb-0">
                      <p className="text-xs font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                        «{qa.question}»
                      </p>
                      <p className="text-xs text-[#5C5347] dark:text-[#A4B3AE] mt-1.5 leading-relaxed">
                        {qa.answer}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Quiet supportive bridge */}
      <div className="pt-4 border-t border-[#E4DACA] dark:border-[#2A3B37] flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[#7A6F61] dark:text-[#8E9F99]">
          هر وقت خواستی استراحت کنی یا حرف بزنی:
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onJump('calm', 'breath')}
            className="min-h-[38px] px-4 inline-flex items-center gap-1.5 rounded-xl bg-[#E7F1EE] dark:bg-[#132924] text-xs font-semibold text-[#14534A] dark:text-[#75C2B2] cursor-pointer"
          >
            <Wind className="h-3.5 w-3.5" />
            <span>تنفس و صدای طبیعت</span>
            <ArrowLeft className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => onJump('companion', 'chat')}
            className="min-h-[38px] px-4 inline-flex items-center gap-1.5 rounded-xl bg-[#EDF2F7] dark:bg-[#1A2838] text-xs font-semibold text-[#2B5884] dark:text-[#8EC0EE] cursor-pointer"
          >
            <MessageCircleHeart className="h-3.5 w-3.5" />
            <span>درددل با همراه</span>
            <ArrowLeft className="h-3 w-3" />
          </button>
        </div>
      </div>
    </div>
  );
}
