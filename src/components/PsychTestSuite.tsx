import {useMemo, useState} from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BookOpenCheck,
  Check,
  ChevronRight,
  Clock,
  Copy,
  History,
  ListChecks,
  PhoneCall,
  RotateCcw,
  Search,
  ShieldCheck,
  Stethoscope,
  Trash2,
  Wind,
} from 'lucide-react';
import {
  PSYCH_TEST_CATEGORIES,
  PSYCH_TESTS,
  scorePsychTest,
  type PsychTestCategoryId,
  type PsychTestDefinition,
  type PsychTestResultRecord,
} from '../data/psychTests';
import {TEST_EVIDENCE_META} from '../data/psychTestsExtra';
import {
  ClinicalSpecialistCards,
  RavenVisualChallenge,
  StarterBundleCard,
} from './PsychExtraPanels';
import {loadPsychResults, savePsychResults} from '../lib/psychTestStore';
import {formatPersianDate, toPersianDigits} from '../lib/storage';
import {triggerHaptic} from '../lib/eitaaSdk';
import type {
  NavTab,
  ScreeningRecord,
  SelfDiscoveryResult,
  WellnessPlanKind,
} from '../types';

interface PsychTestSuiteProps {
  screenings: ScreeningRecord[];
  discoveryResults: SelfDiscoveryResult[];
  isDark: boolean;
  onAddScreening: (record: ScreeningRecord) => void;
  onAddDiscovery: (result: SelfDiscoveryResult) => void;
  onStartPlan: (kind: WellnessPlanKind, sourceLabel: string) => void;
  onOpenExperts: () => void;
  onJump: (tab: NavTab, subTab?: string) => void;
}

type SuiteTab = 'catalog' | 'analytics' | 'history';
type RunnerMode = 'step' | 'all';

function getToneClasses(tone: PsychTestResultRecord['bandTone']): {
  bg: string;
  text: string;
  bar: string;
} {
  switch (tone) {
    case 'calm':
      return {
        bg: 'bg-[#E7F1EE] dark:bg-[#19302B]',
        text: 'text-[#14534A] dark:text-[#75C2B2]',
        bar: '#14534A',
      };
    case 'mild':
      return {
        bg: 'bg-[#EEF3F7] dark:bg-[#192833]',
        text: 'text-[#2E5C8A] dark:text-[#8EC0EE]',
        bar: '#2E5C8A',
      };
    case 'moderate':
      return {
        bg: 'bg-[#F8F1E4] dark:bg-[#2B2316]',
        text: 'text-[#8C5F20] dark:text-[#DDB976]',
        bar: '#9A6B26',
      };
    case 'attention':
      return {
        bg: 'bg-[#F7EAE7] dark:bg-[#311F1C]',
        text: 'text-[#9E473C] dark:text-[#E1988E]',
        bar: '#9E473C',
      };
  }
}

export function PsychTestSuite({
  screenings,
  discoveryResults,
  isDark,
  onAddScreening,
  onAddDiscovery,
  onStartPlan,
  onOpenExperts,
  onJump,
}: PsychTestSuiteProps) {
  const [results, setResults] = useState<PsychTestResultRecord[]>(() => loadPsychResults());
  const [suiteTab, setSuiteTab] = useState<SuiteTab>('catalog');
  const [selectedCategory, setSelectedCategory] = useState<'all' | PsychTestCategoryId>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Runner state
  const [activeTestId, setActiveTestId] = useState<string | null>(null);
  const [runnerMode, setRunnerMode] = useState<RunnerMode>('step');
  const [stepIndex, setStepIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [validationWarning, setValidationWarning] = useState<string | null>(null);

  // Report state
  const [activeReport, setActiveReport] = useState<PsychTestResultRecord | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Analytics & history filters
  const [trendTestId, setTrendTestId] = useState<string>('gad7');
  const [historyFilter, setHistoryFilter] = useState<'all' | PsychTestCategoryId>('all');

  const activeTest: PsychTestDefinition | undefined = useMemo(
    () => PSYCH_TESTS.find((t) => t.id === activeTestId),
    [activeTestId],
  );

  // Merge legacy screenings (GAD-7 / PHQ-9) that don't already exist in the rich store
  const mergedTrendHistory = useMemo(() => {
    const byKey = new Map<
      string,
      Array<{date: string; score: number; maxScore: number; label: string; createdAt: string}>
    >();

    const push = (
      testId: string,
      entry: {date: string; score: number; maxScore: number; label: string; createdAt: string},
    ) => {
      const list = byKey.get(testId) || [];
      list.push(entry);
      byKey.set(testId, list);
    };

    results.forEach((r) => {
      push(r.testId, {
        date: formatPersianDate(r.createdAt),
        score: r.totalScore,
        maxScore: r.maxScore,
        label: r.bandLabel,
        createdAt: r.createdAt,
      });
    });

    screenings.forEach((s) => {
      const tid = s.type === 'GAD-7' ? 'gad7' : 'phq9';
      const duplicate = (byKey.get(tid) || []).some(
        (x) => Math.abs(new Date(x.createdAt).getTime() - new Date(s.createdAt).getTime()) < 5000,
      );
      if (!duplicate) {
        push(tid, {
          date: formatPersianDate(s.createdAt),
          score: s.score,
          maxScore: s.maxScore,
          label: s.severity,
          createdAt: s.createdAt,
        });
      }
    });

    byKey.forEach((list, k) => {
      list.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
      byKey.set(k, list);
    });

    return byKey;
  }, [results, screenings]);

  const latestByTest = useMemo(() => {
    const map = new Map<string, PsychTestResultRecord>();
    results.forEach((r) => {
      const existing = map.get(r.testId);
      if (!existing || new Date(r.createdAt).getTime() > new Date(existing.createdAt).getTime()) {
        map.set(r.testId, r);
      }
    });
    return map;
  }, [results]);

  const completedTestIds = useMemo(() => new Set(latestByTest.keys()), [latestByTest]);

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return PSYCH_TESTS.filter((t) => {
      const catOk = selectedCategory === 'all' || t.category === selectedCategory;
      const searchOk =
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.subtitle.toLowerCase().includes(q) ||
        t.code.toLowerCase().includes(q);
      return catOk && searchOk;
    });
  }, [selectedCategory, searchQuery]);

  const filteredHistory = useMemo(
    () =>
      results.filter((r) => historyFilter === 'all' || r.category === historyFilter),
    [results, historyFilter],
  );

  // Integrated multi-domain radar (higher = calmer / healthier balance, 0–100)
  const wellnessRadarData = useMemo(() => {
    const defs: Array<{testId: string; label: string; invert: boolean}> = [
      {testId: 'gad7', label: 'آرامش ذهن', invert: true},
      {testId: 'phq9', label: 'نشاط و خلق', invert: true},
      {testId: 'pss10', label: 'مدیریت استرس', invert: true},
      {testId: 'isi7', label: 'کیفیت خواب', invert: true},
      {testId: 'burnout_pro', label: 'انرژی و توان', invert: true},
      {testId: 'boundaries', label: 'حد و مرز سالم', invert: true},
      {testId: 'rosenberg', label: 'عزت‌نفس', invert: false},
      {testId: 'resilience', label: 'تاب‌آوری', invert: false},
    ];
    return defs
      .map((d) => {
        const rec = latestByTest.get(d.testId);
        if (!rec) return null;
        return {
          domain: d.label,
          score: d.invert ? 100 - rec.percent : rec.percent,
        };
      })
      .filter((x): x is {domain: string; score: number} => x !== null);
  }, [latestByTest]);

  const latestBig5 = latestByTest.get('big5');
  const latestAttachment = latestByTest.get('attachment');

  const availableTrendTests = useMemo(() => {
    const list = PSYCH_TESTS.filter((t) => (mergedTrendHistory.get(t.id) || []).length > 0);
    return list.length > 0 ? list : PSYCH_TESTS.slice(0, 3);
  }, [mergedTrendHistory]);

  const effectiveTrendTestId = availableTrendTests.some((t) => t.id === trendTestId)
    ? trendTestId
    : availableTrendTests[0]?.id || 'gad7';

  const trendTestMeta = PSYCH_TESTS.find((t) => t.id === effectiveTrendTestId);
  const trendSeries = mergedTrendHistory.get(effectiveTrendTestId) || [];

  const completedTestCount = latestByTest.size;
  const latestAnyResult = results[0] || null;

  const gridColor = isDark ? '#23332F' : '#E3E9E5';
  const axisColor = isDark ? '#98ABA5' : '#5C6B66';
  const primaryColor = isDark ? '#75C2B2' : '#14534A';
  const secondaryColor = isDark ? '#8EC0EE' : '#2E5C8A';

  const startTest = (testId: string) => {
    triggerHaptic('select');
    setActiveTestId(testId);
    setAnswers({});
    setStepIndex(0);
    setValidationWarning(null);
    setActiveReport(null);
  };

  const exitRunner = () => {
    setActiveTestId(null);
    setAnswers({});
    setStepIndex(0);
    setValidationWarning(null);
  };

  const handleSelectOption = (qIdx: number, val: number) => {
    setAnswers((prev) => ({...prev, [qIdx]: val}));
    setValidationWarning(null);
    if (runnerMode === 'step' && activeTest && qIdx < activeTest.questions.length - 1) {
      window.setTimeout(() => {
        setStepIndex((curr) => (curr === qIdx ? qIdx + 1 : curr));
      }, 170);
    }
  };

  const handleSubmitTest = () => {
    if (!activeTest) return;
    const missingIdx = activeTest.questions.findIndex((_, i) => answers[i] === undefined);
    if (missingIdx !== -1) {
      setValidationWarning(
        `لطفاً پیش از دیدن تحلیل، به پرسش ${toPersianDigits(missingIdx + 1)} نیز پاسخ بده.`,
      );
      if (runnerMode === 'step') setStepIndex(missingIdx);
      return;
    }

    const answerList = activeTest.questions.map((_, i) => answers[i] ?? 0);
    const record = scorePsychTest(activeTest, answerList);

    const nextResults = [record, ...results];
    setResults(nextResults);
    savePsychResults(nextResults);

    // Sync back to core app state so Admin dashboard, Pathways, and backups stay accurate
    if (activeTest.id === 'gad7' || activeTest.id === 'phq9') {
      onAddScreening({
        id: record.id,
        type: activeTest.id === 'gad7' ? 'GAD-7' : 'PHQ-9',
        score: record.totalScore,
        maxScore: record.maxScore,
        severity: record.bandLabel,
        createdAt: record.createdAt,
      });
    } else {
      onAddDiscovery({
        id: record.id,
        quizId: activeTest.id,
        quizTitle: activeTest.title,
        score: record.totalScore,
        maxScore: record.maxScore,
        label: record.bandLabel,
        summary: record.summary,
        nextStep: record.steps[0] || '',
        createdAt: record.createdAt,
      });
    }

    triggerHaptic('success');
    setTrendTestId(activeTest.id);
    setActiveTestId(null);
    setActiveReport(record);
    setValidationWarning(null);
  };

  const handleDeleteResult = (id: string) => {
    const next = results.filter((r) => r.id !== id);
    setResults(next);
    savePsychResults(next);
    if (activeReport?.id === id) setActiveReport(null);
  };

  const handleCopyReport = async (rec: PsychTestResultRecord) => {
    const lines = [
      `گزارش ارزیابی: ${rec.testTitle} (${rec.testCode})`,
      `تاریخ: ${formatPersianDate(rec.createdAt)}`,
      `نتیجه: ${rec.resultCode ? `${rec.resultCode} · ` : ''}${rec.scoringKind === 'sum' ? `${rec.totalScore} از ${rec.maxScore} · ` : ''}${rec.bandLabel}`,
      `خلاصه: ${rec.summary}`,
      `قدم‌های پیشنهادی: ${rec.steps.join(' | ')}`,
      '(یادآوری: این ارزیابی برای خودشناسی است و جایگزین تشخیص پزشکی نیست.)',
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedId(rec.id);
      window.setTimeout(() => setCopiedId(null), 2200);
    } catch {
      // ignore clipboard errors in restricted iframes
    }
  };

  const findPreviousAttempt = (rec: PsychTestResultRecord): PsychTestResultRecord | undefined => {
    const sameTest = results
      .filter((r) => r.testId === rec.testId && r.id !== rec.id)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return sameTest.find(
      (r) => new Date(r.createdAt).getTime() < new Date(rec.createdAt).getTime(),
    );
  };

  // ---------- ACTIVE REPORT VIEW ----------
  if (activeReport) {
    const testMeta = PSYCH_TESTS.find((t) => t.id === activeReport.testId);
    const evidenceMeta = TEST_EVIDENCE_META[activeReport.testId];
    const tone = getToneClasses(activeReport.bandTone);
    const prevAttempt = findPreviousAttempt(activeReport);
    const delta = prevAttempt ? activeReport.totalScore - prevAttempt.totalScore : null;
    const isImprovement =
      delta !== null &&
      delta !== 0 &&
      (testMeta?.higherIsBetter ? delta > 0 : delta < 0);
    const showRadar =
      activeReport.scoringKind === 'big5' ||
      activeReport.scoringKind === 'riasec' ||
      activeReport.scoringKind === 'values';

    return (
      <div className="space-y-5 animate-enter">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setActiveReport(null)}
            className="min-h-[40px] px-3.5 inline-flex items-center gap-1.5 rounded-xl bg-[#F0E9DE] dark:bg-[#1B2623] text-xs font-semibold text-[#4C443A] dark:text-[#C5D1CC] cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
            <span>بازگشت به تست‌ها</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyReport(activeReport)}
              className="min-h-[40px] px-3.5 inline-flex items-center gap-1.5 rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] text-xs font-medium text-[#4C443A] dark:text-[#C5D1CC] cursor-pointer"
            >
              {copiedId === activeReport.id ? (
                <Check className="h-3.5 w-3.5 text-[#14534A] dark:text-[#75C2B2]" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copiedId === activeReport.id ? 'کپی شد' : 'کپی خلاصه'}</span>
            </button>
            <button
              type="button"
              onClick={() => startTest(activeReport.testId)}
              className="min-h-[40px] px-3.5 inline-flex items-center gap-1.5 rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] text-xs font-medium text-[#4C443A] dark:text-[#C5D1CC] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>انجام دوباره</span>
            </button>
          </div>
        </div>

        {/* Report Header */}
        <section className="sanctuary-surface rounded-3xl p-6 sm:p-7 space-y-5">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-5">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs text-[#7A6F61] dark:text-[#8E9F99]">
                {activeReport.testCode} · {formatPersianDate(activeReport.createdAt)}
                {evidenceMeta ? ` · ${evidenceMeta.label}` : ''}
                {testMeta ? ` · ${testMeta.reference}` : ''}
              </p>
              <h2 className="font-companion-literary text-2xl font-semibold text-[#221F1A] dark:text-[#F4EFE6]">
                {activeReport.testTitle}
              </h2>
              <p className={`inline-block text-sm font-bold ${tone.text}`}>
                {activeReport.bandLabel}
              </p>
              <p className="font-companion-soft text-[16px] text-[#4C443A] dark:text-[#C5D1CC] leading-[1.9]">
                {activeReport.summary}
              </p>
              {evidenceMeta?.note && (
                <p className="text-[11px] text-[#8C5F20] dark:text-[#DDB976] leading-relaxed pt-1">
                  یادداشت علمی: {evidenceMeta.note}
                </p>
              )}
            </div>

            {activeReport.resultCode ? (
              <div className="shrink-0 rounded-2xl bg-[#FAF6F0] dark:bg-[#1B2623] border border-[#E4DACA] dark:border-[#2A3B37] px-6 py-4 text-center min-w-[168px]">
                <p className="text-xs text-[#7A6F61] dark:text-[#8E9F99]">
                  {activeReport.scoringKind === 'riasec'
                    ? 'کد سه‌حرفی هالند'
                    : activeReport.scoringKind === 'mbti'
                      ? 'کد ترجیح شخصیتی'
                      : 'الگوی غالب'}
                </p>
                <p
                  dir={activeReport.scoringKind === 'enneagram' ? 'rtl' : 'ltr'}
                  className="text-3xl font-bold tracking-wider text-[#14534A] dark:text-[#75C2B2] mt-1"
                >
                  {activeReport.resultCode}
                </p>
                <p className="text-[11px] text-[#7A6F61] dark:text-[#8E9F99] mt-2">
                  توصیف گرایش، نه برچسب قطعی
                </p>
              </div>
            ) : activeReport.scoringKind === 'sum' ? (
              <div className="shrink-0 rounded-2xl bg-[#FAF6F0] dark:bg-[#1B2623] border border-[#E4DACA] dark:border-[#2A3B37] px-6 py-4 text-center min-w-[168px]">
                <p className="text-xs text-[#7A6F61] dark:text-[#8E9F99]">امتیاز نهایی</p>
                <p className="text-3xl font-bold text-[#221F1A] dark:text-[#F4EFE6] tabular-nums mt-1">
                  {toPersianDigits(activeReport.totalScore)}
                  <span className="text-sm font-normal text-[#7A6F61] dark:text-[#8E9F99]">
                    {' '}از {toPersianDigits(activeReport.maxScore)}
                  </span>
                </p>
                <div className="h-2 rounded-full bg-[#E8DFD1] dark:bg-[#2A3B37] overflow-hidden mt-3">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{width: `${activeReport.percent}%`, backgroundColor: tone.bar}}
                  />
                </div>
                {delta !== null && prevAttempt && (
                  <p
                    className={`text-[11px] font-semibold tabular-nums mt-2 ${
                      delta === 0
                        ? 'text-[#7A6F61] dark:text-[#8E9F99]'
                        : isImprovement
                          ? 'text-[#14534A] dark:text-[#75C2B2]'
                          : 'text-[#8C5F20] dark:text-[#DDB976]'
                    }`}
                  >
                    {delta === 0
                      ? 'بدون تغییر نسبت به دفعه قبل'
                      : `${delta > 0 ? '+' : ''}${toPersianDigits(delta)} نسبت به ${formatPersianDate(prevAttempt.createdAt)}`}
                  </p>
                )}
              </div>
            ) : null}
          </div>

          {activeReport.safetyTriggered && (
            <div className="rounded-2xl bg-[#F7EAE7] dark:bg-[#311F1C] border border-[#9E473C]/30 p-5 space-y-2.5">
              <div className="flex items-start gap-2.5">
                <PhoneCall className="h-5 w-5 text-[#9E473C] dark:text-[#E1988E] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-sm font-bold text-[#9E473C] dark:text-[#E1988E]">
                    تو تنها نیستی — همین حالا هم همراهی امن در دسترس است
                  </p>
                  <p className="text-xs text-[#5C342E] dark:text-[#EBC2BC] leading-relaxed">
                    چون در یکی از پرسش‌ها از فکرهای سنگین گفتی، لطفاً این احساس را فقط پیش خودت نگه ندار. با یک فرد نزدیک یا خطوط رایگان و محرمانه <strong>۱۲۳</strong> (اورژانس اجتماعی) و <strong>۱۴۸۰</strong> (صدای مشاور بهزیستی) تماس بگیر.
                  </p>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Chart Analysis Section */}
        <section className="sanctuary-surface rounded-3xl p-6 space-y-4">
          <div>
            <h3 className="text-base font-bold text-[#221F1A] dark:text-[#F4EFE6]">
              {activeReport.scoringKind === 'big5'
                ? 'نمودار رادار نیمرخ شخصیت'
                : activeReport.scoringKind === 'riasec'
                  ? 'نمودار رادار علایق شغلی (RIASEC)'
                  : activeReport.scoringKind === 'values'
                    ? 'نمودار رادار ارزش‌ها و نقاط قوت'
                    : activeReport.scoringKind === 'attachment'
                      ? 'نقشه دو‌بعدی سبک دلبستگی'
                      : activeReport.scoringKind === 'mbti'
                        ? 'شدت چهار بعد ترجیح شخصیتی (MBTI)'
                        : activeReport.scoringKind === 'enneagram'
                          ? 'مقایسه‌ی ۹ تیپ انیاگرام'
                          : 'تحلیل زیربخش‌های تست'}
            </h3>
            <p className="text-xs text-[#7A6F61] dark:text-[#8E9F99] mt-0.5">
              {activeReport.scoringKind === 'attachment'
                ? 'محور افقی اضطراب دلبستگی و محور عمودی اجتناب دلبستگی است (نقطه تو در ربع پایین-چپ = سبک ایمن).'
                : activeReport.scoringKind === 'mbti'
                  ? 'درصد بالاتر گرایش به حرف اول هر جفت (E، S، T، J) و درصد پایین‌تر گرایش به حرف دوم (I، N، F، P) است.'
                  : 'نمایش دقیق سهم هر مؤلفه روی مقیاس ۰ تا ۱۰۰ درصد'}
            </p>
          </div>

          {showRadar ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
              <div className="lg:col-span-6 h-72" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart
                    data={activeReport.subscales.map((s) => ({
                      subject: s.label,
                      value: s.percent,
                    }))}
                  >
                    <PolarGrid stroke={gridColor} />
                    <PolarAngleAxis
                      dataKey="subject"
                      tick={{fill: axisColor, fontSize: 12, fontFamily: 'Vazirmatn'}}
                    />
                    <PolarRadiusAxis
                      angle={30}
                      domain={[0, 100]}
                      tickFormatter={(v) => toPersianDigits(v)}
                      tick={{fill: axisColor, fontSize: 10, fontFamily: 'Vazirmatn'}}
                    />
                    <Radar
                      name="نیمرخ شخصیت"
                      dataKey="value"
                      stroke={primaryColor}
                      fill={primaryColor}
                      fillOpacity={0.28}
                      strokeWidth={2}
                    />
                    <Tooltip
                      content={({active, payload}) => {
                        if (!active || !payload?.length) return null;
                        const item = payload[0].payload as {subject: string; value: number};
                        return (
                          <div
                            dir="rtl"
                            className="rounded-xl border border-[#DFE6E1] dark:border-[#23332F] bg-white dark:bg-[#141F1C] px-3 py-2 shadow-md text-xs"
                          >
                            <p className="font-bold">{item.subject}</p>
                            <p className="text-[#14534A] dark:text-[#75C2B2] tabular-nums">
                              {toPersianDigits(item.value)}٪
                            </p>
                          </div>
                        );
                      }}
                    />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
              <div className="lg:col-span-6 space-y-3">
                {activeReport.subscales.map((s) => (
                  <div key={s.id} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-[#221F1A] dark:text-[#F4EFE6]">
                        {s.label}
                      </span>
                      <span className="tabular-nums text-[#7A6F61] dark:text-[#8E9F99]">
                        {toPersianDigits(s.percent)}٪
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#EFE9DF] dark:bg-[#1E2B27] overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${s.percent}%`,
                          backgroundColor: isDark ? s.darkColor : s.color,
                        }}
                      />
                    </div>
                    <p className="text-[11px] text-[#7A6F61] dark:text-[#8E9F99]">
                      {s.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ) : activeReport.scoringKind === 'attachment' && activeReport.attachmentQuadrant ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
              <div className="lg:col-span-7 h-72" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{top: 16, right: 20, bottom: 20, left: 0}}>
                    <CartesianGrid strokeDasharray="4 4" stroke={gridColor} />
                    <XAxis
                      type="number"
                      dataKey="x"
                      name="اضطراب"
                      domain={[0, 100]}
                      unit="٪"
                      tickFormatter={(v) => toPersianDigits(v)}
                      tick={{fill: axisColor, fontSize: 11, fontFamily: 'Vazirmatn'}}
                      label={{
                        value: 'اضطراب دلبستگی ←',
                        position: 'insideBottom',
                        offset: -10,
                        style: {fill: axisColor, fontSize: 11, fontFamily: 'Vazirmatn'},
                      }}
                    />
                    <YAxis
                      type="number"
                      dataKey="y"
                      name="اجتناب"
                      domain={[0, 100]}
                      unit="٪"
                      tickFormatter={(v) => toPersianDigits(v)}
                      tick={{fill: axisColor, fontSize: 11, fontFamily: 'Vazirmatn'}}
                      label={{
                        value: 'اجتناب',
                        angle: -90,
                        position: 'insideLeft',
                        style: {fill: axisColor, fontSize: 11, fontFamily: 'Vazirmatn'},
                      }}
                    />
                    <ReferenceLine x={50} stroke={axisColor} strokeDasharray="4 4" />
                    <ReferenceLine y={50} stroke={axisColor} strokeDasharray="4 4" />
                    <Tooltip
                      content={({active, payload}) => {
                        if (!active || !payload?.length) return null;
                        const pt = payload[0].payload as {x: number; y: number};
                        return (
                          <div
                            dir="rtl"
                            className="rounded-xl border border-[#DFE6E1] dark:border-[#23332F] bg-white dark:bg-[#141F1C] px-3 py-2 shadow-md text-xs space-y-0.5 tabular-nums"
                          >
                            <p className="font-bold">موقعیت تو</p>
                            <p>اضطراب دلبستگی: {toPersianDigits(pt.x)}٪</p>
                            <p>اجتناب دلبستگی: {toPersianDigits(pt.y)}٪</p>
                          </div>
                        );
                      }}
                    />
                    <Scatter
                      data={[
                        {
                          x: activeReport.attachmentQuadrant.anxietyPercent,
                          y: activeReport.attachmentQuadrant.avoidancePercent,
                        },
                      ]}
                      fill={primaryColor}
                    />
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
              <div className="lg:col-span-5 grid grid-cols-2 gap-2.5 text-xs">
                {[
                  {id: 'secure', title: 'ایمن', desc: 'اضطراب کم · اجتناب کم'},
                  {id: 'anxious', title: 'مضطرب', desc: 'اضطراب بالا · اجتناب کم'},
                  {id: 'avoidant', title: 'اجتنابی', desc: 'اضطراب کم · اجتناب بالا'},
                  {id: 'fearful', title: 'مضطرب-اجتنابی', desc: 'هر دو محور بالا'},
                ].map((q) => {
                  const isCurrent = activeReport.attachmentQuadrant?.style === q.id;
                  return (
                    <div
                      key={q.id}
                      className={`p-3.5 rounded-2xl border ${
                        isCurrent
                          ? 'bg-[#E7F1EE] dark:bg-[#19302B] border-[#14534A]/45'
                          : 'bg-[#FAF6F0] dark:bg-[#1B2623] border-transparent'
                      }`}
                    >
                      <p className="font-bold text-[#221F1A] dark:text-[#F4EFE6]">{q.title}</p>
                      <p className="text-[11px] text-[#7A6F61] dark:text-[#8E9F99] mt-0.5">
                        {q.desc}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
              <div className="lg:col-span-7 h-56" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={activeReport.subscales.map((s) => ({
                      name: s.label,
                      percent: s.percent,
                      fill: isDark ? s.darkColor : s.color,
                    }))}
                    layout="vertical"
                    margin={{top: 8, right: 20, left: 10, bottom: 8}}
                  >
                    <CartesianGrid strokeDasharray="4 4" stroke={gridColor} horizontal={false} />
                    <XAxis
                      type="number"
                      domain={[0, 100]}
                      tickFormatter={(v) => `${toPersianDigits(v)}٪`}
                      tick={{fill: axisColor, fontSize: 11, fontFamily: 'Vazirmatn'}}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={120}
                      tick={{fill: axisColor, fontSize: 11, fontFamily: 'Vazirmatn'}}
                    />
                    <Tooltip
                      content={({active, payload}) => {
                        if (!active || !payload?.length) return null;
                        const item = payload[0].payload as {name: string; percent: number};
                        return (
                          <div
                            dir="rtl"
                            className="rounded-xl border border-[#DFE6E1] dark:border-[#23332F] bg-white dark:bg-[#141F1C] px-3 py-2 shadow-md text-xs"
                          >
                            <p className="font-bold">{item.name}</p>
                            <p className="tabular-nums text-[#14534A] dark:text-[#75C2B2]">
                              {toPersianDigits(item.percent)}٪ از حداکثر امتیاز
                            </p>
                          </div>
                        );
                      }}
                    />
                    <Bar dataKey="percent" radius={[0, 8, 8, 0]} maxBarSize={28}>
                      {activeReport.subscales.map((s) => (
                        <Cell key={s.id} fill={isDark ? s.darkColor : s.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="lg:col-span-5 space-y-3">
                {activeReport.subscales.map((s) => (
                  <div key={s.id} className="py-2 border-b border-[#ECE3D5] dark:border-[#263530] last:border-b-0">
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="text-[#221F1A] dark:text-[#F4EFE6]">{s.label}</span>
                      <span className="tabular-nums text-[#7A6F61] dark:text-[#8E9F99]">
                        {toPersianDigits(s.raw)} از {toPersianDigits(s.max)} ({toPersianDigits(s.percent)}٪)
                      </span>
                    </div>
                    <p className="text-[11px] text-[#7A6F61] dark:text-[#8E9F99] mt-0.5 leading-relaxed">
                      {s.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Qualitative Insights */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="sanctuary-surface rounded-2xl p-5 space-y-2.5">
            <h4 className="text-sm font-bold text-[#14534A] dark:text-[#75C2B2]">
              نقاط قوت تو
            </h4>
            <ul className="space-y-1.5 text-xs text-[#4C443A] dark:text-[#C5D1CC] leading-relaxed">
              {activeReport.strengths.map((st, idx) => (
                <li key={idx}>• {st}</li>
              ))}
            </ul>
          </div>
          <div className="sanctuary-surface rounded-2xl p-5 space-y-2.5">
            <h4 className="text-sm font-bold text-[#8C5F20] dark:text-[#DDB976]">
              نکات قابل توجه
            </h4>
            <ul className="space-y-1.5 text-xs text-[#4C443A] dark:text-[#C5D1CC] leading-relaxed">
              {activeReport.watchPoints.map((wp, idx) => (
                <li key={idx}>• {wp}</li>
              ))}
            </ul>
          </div>
          <div className="sanctuary-surface rounded-2xl p-5 space-y-2.5">
            <h4 className="text-sm font-bold text-[#2E5C8A] dark:text-[#8EC0EE]">
              قدم‌های پیشنهادی این هفته
            </h4>
            <ul className="space-y-1.5 text-xs text-[#4C443A] dark:text-[#C5D1CC] leading-relaxed">
              {activeReport.steps.map((step, idx) => (
                <li key={idx}>
                  {toPersianDigits(idx + 1)}. {step}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Action Bridge */}
        <div className="sanctuary-surface rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-[#6E7D79] dark:text-[#8E9F99]">
            این نتیجه فقط برای خودشناسی و مراقبت شخصی است و جایگزین تشخیص پزشک یا روان‌شناس نیست.
          </p>
          <div className="flex flex-wrap gap-2">
            {testMeta && (
              <button
                type="button"
                onClick={() => onStartPlan(testMeta.recommendedPlan, testMeta.code)}
                className="min-h-[42px] px-4 rounded-xl bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1412] text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                شروع مسیر ۷ روزه پیشنهادی
              </button>
            )}
            <button
              type="button"
              onClick={onOpenExperts}
              className="min-h-[42px] px-4 inline-flex items-center gap-1.5 rounded-xl bg-[#F0E9DE] dark:bg-[#1B2623] text-xs font-semibold text-[#221F1A] dark:text-[#F4EFE6] cursor-pointer whitespace-nowrap"
            >
              <Stethoscope className="h-3.5 w-3.5" />
              <span>گفت‌وگو با مشاور</span>
            </button>
            <button
              type="button"
              onClick={() => onJump('calm', 'breath')}
              className="min-h-[42px] px-4 inline-flex items-center gap-1.5 rounded-xl bg-[#E7F1EE] dark:bg-[#19302B] text-xs font-semibold text-[#14534A] dark:text-[#75C2B2] cursor-pointer whitespace-nowrap"
            >
              <Wind className="h-3.5 w-3.5" />
              <span>تنفس و آرامش</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveReport(null);
                setSuiteTab('analytics');
              }}
              className="min-h-[42px] px-4 inline-flex items-center gap-1.5 rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] text-xs font-semibold text-[#4C443A] dark:text-[#C5D1CC] cursor-pointer whitespace-nowrap"
            >
              <BarChart3 className="h-3.5 w-3.5" />
              <span>تحلیل و نمودارها</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ---------- ACTIVE TEST RUNNER VIEW ----------
  if (activeTest) {
    const totalQ = activeTest.questions.length;
    const answeredCount = activeTest.questions.filter((_, i) => answers[i] !== undefined).length;
    const progressPct = Math.round((answeredCount / totalQ) * 100);
    const currentQ = activeTest.questions[stepIndex];
    const catTitle =
      PSYCH_TEST_CATEGORIES.find((c) => c.id === activeTest.category)?.shortTitle || '';

    return (
      <div className="space-y-5 animate-enter">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={exitRunner}
            className="min-h-[40px] px-3.5 inline-flex items-center gap-1.5 rounded-xl bg-[#F0E9DE] dark:bg-[#1B2623] text-xs font-semibold text-[#4C443A] dark:text-[#C5D1CC] cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
            <span>انصراف و بازگشت</span>
          </button>

          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F0E9DE] dark:bg-[#1B2623]">
            <button
              type="button"
              onClick={() => setRunnerMode('step')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                runnerMode === 'step'
                  ? 'bg-white dark:bg-[#273631] text-[#14534A] dark:text-[#8FD2C4] shadow-sm'
                  : 'text-[#5C5347] dark:text-[#A4B3AE]'
              }`}
            >
              گام‌به‌گام
            </button>
            <button
              type="button"
              onClick={() => setRunnerMode('all')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                runnerMode === 'all'
                  ? 'bg-white dark:bg-[#273631] text-[#14534A] dark:text-[#8FD2C4] shadow-sm'
                  : 'text-[#5C5347] dark:text-[#A4B3AE]'
              }`}
            >
              همه پرسش‌ها
            </button>
          </div>
        </div>

        <section className="sanctuary-surface rounded-3xl p-6 sm:p-7 space-y-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#7A6F61] dark:text-[#8E9F99]">
              <span>
                {catTitle} · {activeTest.code} · {toPersianDigits(totalQ)} پرسش
              </span>
              <span className="tabular-nums font-semibold text-[#14534A] dark:text-[#75C2B2]">
                {toPersianDigits(answeredCount)} از {toPersianDigits(totalQ)} پاسخ داده شد ({toPersianDigits(progressPct)}٪)
              </span>
            </div>
            <div className="h-2 rounded-full bg-[#EFE9DF] dark:bg-[#1E2B27] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#14534A] dark:bg-[#75C2B2] transition-all duration-300"
                style={{width: `${progressPct}%`}}
              />
            </div>
            <h2 className="font-companion-literary text-xl sm:text-2xl font-semibold text-[#221F1A] dark:text-[#F4EFE6] pt-1">
              {activeTest.title}
            </h2>
            <p className="text-xs text-[#6E7D79] dark:text-[#8E9F99] flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-[#14534A] dark:text-[#75C2B2] shrink-0" />
              <span>{activeTest.timeframeHint} پاسخ‌ها فقط روی دستگاه خودت ذخیره می‌شوند.</span>
            </p>
            {TEST_EVIDENCE_META[activeTest.id]?.note && (
              <p className="text-[11px] text-[#8C5F20] dark:text-[#DDB976] leading-relaxed">
                {TEST_EVIDENCE_META[activeTest.id].note}
              </p>
            )}
          </div>

          {runnerMode === 'step' && currentQ ? (
            <div className="space-y-5 pt-2">
              <div className="rounded-2xl bg-[#FAF6F0] dark:bg-[#1B2623] border border-[#E4DACA] dark:border-[#2A3B37] p-6 space-y-5">
                <p className="text-xs font-semibold text-[#7A6F61] dark:text-[#8E9F99] tabular-nums">
                  پرسش {toPersianDigits(stepIndex + 1)} از {toPersianDigits(totalQ)}
                </p>
                <p className="font-companion-soft text-lg sm:text-[1.25rem] font-medium text-[#221F1A] dark:text-[#F4EFE6] leading-[1.85]">
                  {currentQ.text}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                  {activeTest.options.map((opt) => {
                    const chosen = answers[stepIndex] === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => handleSelectOption(stepIndex, opt.value)}
                        className={`min-h-[48px] px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-medium border transition-colors cursor-pointer ${
                          chosen
                            ? 'bg-[#14534A] dark:bg-[#75C2B2] border-transparent text-white dark:text-[#0C1412] font-semibold'
                            : 'bg-white dark:bg-[#141F1C] border-[#E4DACA] dark:border-[#2A3B37] text-[#3F3A32] dark:text-[#C5D1CC] hover:border-[#14534A]/50'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {validationWarning && (
                <p className="text-xs font-medium text-[#9E473C] dark:text-[#E1988E]">
                  {validationWarning}
                </p>
              )}

              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={stepIndex === 0}
                  onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                  className="min-h-[44px] px-4 inline-flex items-center gap-1.5 rounded-xl bg-[#F0E9DE] dark:bg-[#1B2623] text-xs font-semibold text-[#4C443A] dark:text-[#C5D1CC] cursor-pointer disabled:opacity-40"
                >
                  <ArrowRight className="h-4 w-4" />
                  <span>پرسش قبلی</span>
                </button>

                {stepIndex < totalQ - 1 ? (
                  <button
                    type="button"
                    onClick={() => setStepIndex((i) => Math.min(totalQ - 1, i + 1))}
                    className="min-h-[44px] px-5 inline-flex items-center gap-1.5 rounded-xl bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1412] text-xs font-semibold cursor-pointer"
                  >
                    <span>پرسش بعدی</span>
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleSubmitTest}
                    className="min-h-[48px] px-6 rounded-xl bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1412] text-sm font-semibold cursor-pointer"
                  >
                    محاسبه و دیدن تحلیل کامل
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {activeTest.questions.map((q, idx) => (
                <div
                  key={idx}
                  className="pb-4 border-b border-[#ECE3D5] dark:border-[#263530] space-y-2.5"
                >
                  <p className="font-companion-soft text-[16px] font-medium text-[#221F1A] dark:text-[#F4EFE6]">
                    <span className="tabular-nums text-[#14534A] dark:text-[#75C2B2] ml-1.5">
                      {toPersianDigits(idx + 1)}.
                    </span>
                    {q.text}
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-2">
                    {activeTest.options.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => {
                          setAnswers((prev) => ({...prev, [idx]: opt.value}));
                          setValidationWarning(null);
                        }}
                        className={`min-h-[42px] px-2.5 rounded-xl text-xs cursor-pointer transition-colors ${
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

              {validationWarning && (
                <p className="text-xs font-medium text-[#9E473C] dark:text-[#E1988E]">
                  {validationWarning}
                </p>
              )}

              <button
                type="button"
                onClick={handleSubmitTest}
                className="w-full min-h-[48px] rounded-xl bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1412] text-sm font-semibold cursor-pointer"
              >
                محاسبه و دیدن تحلیل کامل
              </button>
            </div>
          )}
        </section>
      </div>
    );
  }

  // ---------- MAIN SUITE: CATALOG / ANALYTICS / HISTORY ----------
  return (
    <div className="space-y-5">
      {/* Clean top segmented switch */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4DACA] dark:border-[#2A3B37] pb-3">
        <div
          role="tablist"
          aria-label="بخش‌های مرکز تست و تحلیل روان‌شناسی"
          className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#F0E9DE] dark:bg-[#1B2623]"
        >
          {(
            [
              {id: 'catalog', label: 'کاتالوگ تست‌ها', icon: ListChecks},
              {id: 'analytics', label: 'تحلیل و نمودارها', icon: BarChart3},
              {id: 'history', label: `تاریخچه (${toPersianDigits(results.length)})`, icon: History},
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = suiteTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSuiteTab(tab.id)}
                className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'bg-white dark:bg-[#273631] text-[#14534A] dark:text-[#8FD2C4] shadow-sm'
                    : 'text-[#5C5347] dark:text-[#A4B3AE]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <p className="text-xs text-[#7A6F61] dark:text-[#8E9F99] flex items-center gap-1.5">
          <ShieldCheck className="h-4 w-4 text-[#14534A] dark:text-[#75C2B2] shrink-0" />
          <span>استاندارد و محرمانه · فقط روی دستگاه خودت</span>
        </p>
      </div>

      {/* Quiet unboxed summary strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 py-1">
        <div>
          <p className="text-xs text-[#7A6F61] dark:text-[#8E9F99]">تست‌های تخصصی موجود</p>
          <p className="text-xl font-bold text-[#221F1A] dark:text-[#F4EFE6] tabular-nums mt-0.5">
            {toPersianDigits(PSYCH_TESTS.length)} تست · {toPersianDigits(PSYCH_TEST_CATEGORIES.length)} دسته‌بندی
          </p>
        </div>
        <div>
          <p className="text-xs text-[#7A6F61] dark:text-[#8E9F99]">تست‌های انجام‌شده</p>
          <p className="text-xl font-bold text-[#14534A] dark:text-[#75C2B2] tabular-nums mt-0.5">
            {toPersianDigits(completedTestCount)} از {toPersianDigits(PSYCH_TESTS.length)} مورد
          </p>
        </div>
        <div>
          <p className="text-xs text-[#7A6F61] dark:text-[#8E9F99]">آخرین ارزیابی ثبت‌شده</p>
          <p className="text-sm font-bold text-[#221F1A] dark:text-[#F4EFE6] mt-1 truncate">
            {latestAnyResult
              ? `${latestAnyResult.testTitle} · ${formatPersianDate(latestAnyResult.createdAt)}`
              : 'هنوز تستی انجام نشده'}
          </p>
        </div>
      </div>

      {/* TAB 1: CATALOG */}
      {suiteTab === 'catalog' && (
        <div className="space-y-6">
          <StarterBundleCard completedIds={completedTestIds} onStartTest={startTest} />
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                  selectedCategory === 'all'
                    ? 'bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1412]'
                    : 'bg-[#F0E9DE] dark:bg-[#1B2623] text-[#5C5347] dark:text-[#A4B3AE]'
                }`}
              >
                همه دسته‌ها
              </button>
              {PSYCH_TEST_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                    selectedCategory === cat.id
                      ? 'bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1412]'
                      : 'bg-[#F0E9DE] dark:bg-[#1B2623] text-[#5C5347] dark:text-[#A4B3AE]'
                  }`}
                >
                  {cat.shortTitle}
                </button>
              ))}
            </div>

            <div className="relative w-full lg:w-64">
              <Search className="h-4 w-4 text-[#7A6F61] dark:text-[#8E9F99] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="جستجوی تست یا کد (مثلاً GAD)…"
                className="w-full min-h-[42px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-white dark:bg-[#141F1C] pr-9 pl-3 text-xs"
              />
            </div>
          </div>

          {filteredCatalog.length === 0 ? (
            <div className="sanctuary-surface rounded-3xl p-8 text-center text-sm text-[#7A6F61] dark:text-[#8E9F99]">
              تستی با این عبارت پیدا نشد. فیلتر را پاک کن تا همه‌ی تست‌ها دوباره نمایش داده شوند.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredCatalog.map((test) => {
                const cat = PSYCH_TEST_CATEGORIES.find((c) => c.id === test.category);
                const evidence = TEST_EVIDENCE_META[test.id];
                const last = latestByTest.get(test.id);
                const tone = last ? getToneClasses(last.bandTone) : null;
                return (
                  <article
                    key={test.id}
                    className="sanctuary-surface rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <p className="text-[11px] text-[#7A6F61] dark:text-[#8E9F99]">
                        {cat?.title} · {test.code} · {toPersianDigits(test.questions.length)} پرسش ·{' '}
                        <span className="inline-flex items-center gap-0.5 tabular-nums">
                          <Clock className="h-3 w-3 inline" />
                          {toPersianDigits(test.durationMin)} دقیقه
                        </span>
                      </p>
                      <h3 className="text-base font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                        {test.title}
                      </h3>
                      <p className="text-xs text-[#5C5347] dark:text-[#A4B3AE] leading-relaxed">
                        {test.subtitle}
                      </p>
                      <p className="text-[11px] text-[#857867] dark:text-[#7E928C]">
                        {evidence ? `${evidence.label} · ` : ''}مرجع: {test.reference}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-[#ECE3D5] dark:border-[#263530] flex flex-wrap items-center justify-between gap-2.5">
                      {last && tone ? (
                        <button
                          type="button"
                          onClick={() => setActiveReport(last)}
                          className="text-right cursor-pointer min-w-0"
                        >
                          <p className={`text-xs font-bold truncate ${tone.text}`}>
                            {last.bandLabel}
                          </p>
                          <p className="text-[11px] text-[#7A6F61] dark:text-[#8E9F99] tabular-nums">
                            آخرین نتیجه: {formatPersianDate(last.createdAt)} · دیدن گزارش
                          </p>
                        </button>
                      ) : (
                        <span className="text-[11px] text-[#7A6F61] dark:text-[#8E9F99]">
                          {test.scoringKind === 'big5'
                            ? 'خروجی: نمودار رادار نیمرخ'
                            : test.scoringKind === 'attachment'
                              ? 'خروجی: نقشه دو‌بعدی دلبستگی'
                              : test.scoringKind === 'mbti'
                                ? 'خروجی: کد ۴ حرفی + تحلیل ابعاد'
                                : test.scoringKind === 'enneagram'
                                  ? 'خروجی: تیپ غالب + گرایش نزدیک'
                                  : test.scoringKind === 'riasec'
                                    ? 'خروجی: کد هالند + رادار و شغل‌ها'
                                    : test.scoringKind === 'values'
                                      ? 'خروجی: رادار ارزش‌ها و برترین‌ها'
                                      : `خروجی: تحلیل ${toPersianDigits(test.subscales.length)} زیربخش`}
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => startTest(test.id)}
                        className={`min-h-[42px] px-4 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                          last
                            ? 'bg-[#F0E9DE] dark:bg-[#1B2623] text-[#14534A] dark:text-[#75C2B2]'
                            : 'bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1412]'
                        }`}
                      >
                        {last ? 'انجام دوباره' : 'شروع ارزیابی'}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          <RavenVisualChallenge />
          <ClinicalSpecialistCards onOpenExperts={onOpenExperts} />
        </div>
      )}

      {/* TAB 2: ANALYTICS & CHARTS */}
      {suiteTab === 'analytics' && (
        <div className="space-y-5">
          {results.length === 0 && screenings.length === 0 ? (
            <div className="sanctuary-surface rounded-3xl p-10 text-center space-y-4">
              <BookOpenCheck className="h-8 w-8 text-[#14534A] dark:text-[#75C2B2] mx-auto" />
              <div className="space-y-1 max-w-md mx-auto">
                <h3 className="text-base font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                  هنوز داده‌ای برای ترسیم نمودار ثبت نشده است
                </h3>
                <p className="text-xs text-[#6E7D79] dark:text-[#8E9F99] leading-relaxed">
                  با انجام حتی یک تست ۲ دقیقه‌ای، نمودارهای تحلیل زیربخش‌ها، روند تغییرات و نیمرخ روان‌شناختی‌ات همین‌جا ساخته می‌شوند.
                </p>
              </div>
              <button
                type="button"
                onClick={() => startTest('gad7')}
                className="min-h-[44px] px-5 rounded-xl bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1412] text-xs font-semibold cursor-pointer"
              >
                شروع سریع با سنجش اضطراب (GAD-7)
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Multi-Domain Wellness Radar */}
                <section className="lg:col-span-6 sanctuary-surface rounded-3xl p-6 space-y-4">
                  <div>
                    <h3 className="text-base font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                      نیمرخ یکپارچه سلامت و تعادل
                    </h3>
                    <p className="text-xs text-[#7A6F61] dark:text-[#8E9F99] mt-0.5">
                      هرچه عدد به ۱۰۰٪ نزدیک‌تر باشد، وضعیت آن حوزه آرام‌تر و متعادل‌تر است.
                    </p>
                  </div>
                  {wellnessRadarData.length >= 3 ? (
                    <div className="h-72" dir="ltr">
                      <ResponsiveContainer width="100%" height="100%">
                        <RadarChart data={wellnessRadarData}>
                          <PolarGrid stroke={gridColor} />
                          <PolarAngleAxis
                            dataKey="domain"
                            tick={{fill: axisColor, fontSize: 11, fontFamily: 'Vazirmatn'}}
                          />
                          <PolarRadiusAxis
                            domain={[0, 100]}
                            tickFormatter={(v) => toPersianDigits(v)}
                            tick={{fill: axisColor, fontSize: 10, fontFamily: 'Vazirmatn'}}
                          />
                          <Radar
                            dataKey="score"
                            stroke={primaryColor}
                            fill={primaryColor}
                            fillOpacity={0.28}
                            strokeWidth={2}
                          />
                          <Tooltip
                            content={({active, payload}) => {
                              if (!active || !payload?.length) return null;
                              const row = payload[0].payload as {domain: string; score: number};
                              return (
                                <div
                                  dir="rtl"
                                  className="rounded-xl border border-[#DFE6E1] dark:border-[#23332F] bg-white dark:bg-[#141F1C] px-3 py-2 shadow-md text-xs"
                                >
                                  <p className="font-bold">{row.domain}</p>
                                  <p className="tabular-nums text-[#14534A] dark:text-[#75C2B2]">
                                    شاخص تعادل: {toPersianDigits(row.score)}٪
                                  </p>
                                </div>
                              );
                            }}
                          />
                        </RadarChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <div className="h-60 rounded-2xl bg-[#FAF6F0] dark:bg-[#1B2623] flex flex-col items-center justify-center text-center px-5 gap-3">
                      <p className="text-xs text-[#6E7D79] dark:text-[#8E9F99] leading-relaxed">
                        برای ترسیم نمودار رادار یکپارچه، دست‌کم ۳ تست از حوزه‌های اضطراب، خلق، استرس، خواب، مرزها یا عزت‌نفس را کامل کن (تاکنون {toPersianDigits(wellnessRadarData.length)} مورد).
                      </p>
                      <button
                        type="button"
                        onClick={() => setSuiteTab('catalog')}
                        className="min-h-[40px] px-4 rounded-xl bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1412] text-xs font-semibold cursor-pointer"
                      >
                        انتخاب تست بعدی
                      </button>
                    </div>
                  )}
                </section>

                {/* Trend over time */}
                <section className="lg:col-span-6 sanctuary-surface rounded-3xl p-6 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                        روند تغییرات در طول زمان
                      </h3>
                      <p className="text-xs text-[#7A6F61] dark:text-[#8E9F99] mt-0.5">
                        با تکرار هر تست، مسیر تغییرت را با آرامش ببین.
                      </p>
                    </div>
                    <select
                      value={effectiveTrendTestId}
                      onChange={(e) => setTrendTestId(e.target.value)}
                      className="min-h-[38px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#1B2623] px-3 text-xs font-medium"
                    >
                      {availableTrendTests.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.title} ({t.code})
                        </option>
                      ))}
                    </select>
                  </div>

                  {trendSeries.length > 0 ? (
                    <div className="h-72" dir="ltr">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={trendSeries} margin={{top: 12, right: 12, left: -10, bottom: 4}}>
                          <defs>
                            <linearGradient id="psychTrendGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor={secondaryColor} stopOpacity={0.3} />
                              <stop offset="95%" stopColor={secondaryColor} stopOpacity={0.02} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="4 4" stroke={gridColor} vertical={false} />
                          <XAxis
                            dataKey="date"
                            tick={{fill: axisColor, fontSize: 11, fontFamily: 'Vazirmatn'}}
                            axisLine={{stroke: gridColor}}
                            tickLine={false}
                          />
                          <YAxis
                            domain={[0, trendTestMeta?.questions.length ? trendSeries[0].maxScore : 30]}
                            tickFormatter={(v) => toPersianDigits(v)}
                            tick={{fill: axisColor, fontSize: 11, fontFamily: 'Vazirmatn'}}
                            axisLine={false}
                            tickLine={false}
                          />
                          <Tooltip
                            content={({active, payload}) => {
                              if (!active || !payload?.length) return null;
                              const row = payload[0].payload as {
                                date: string;
                                score: number;
                                maxScore: number;
                                label: string;
                              };
                              return (
                                <div
                                  dir="rtl"
                                  className="rounded-xl border border-[#DFE6E1] dark:border-[#23332F] bg-white dark:bg-[#141F1C] px-3 py-2 shadow-md text-xs space-y-0.5"
                                >
                                  <p className="font-bold">{row.date}</p>
                                  <p className="tabular-nums text-[#2E5C8A] dark:text-[#8EC0EE]">
                                    امتیاز: {toPersianDigits(row.score)} از {toPersianDigits(row.maxScore)}
                                  </p>
                                  <p className="text-[#7A6F61] dark:text-[#8E9F99]">{row.label}</p>
                                </div>
                              );
                            }}
                          />
                          <Area
                            type="monotone"
                            dataKey="score"
                            stroke={secondaryColor}
                            strokeWidth={2.5}
                            fill="url(#psychTrendGrad)"
                            dot={{r: 4, fill: secondaryColor}}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <div className="h-60 rounded-2xl bg-[#FAF6F0] dark:bg-[#1B2623] flex items-center justify-center text-xs text-[#6E7D79] dark:text-[#8E9F99]">
                      داده‌ای برای این تست هنوز ثبت نشده است.
                    </div>
                  )}
                </section>
              </div>

              {/* Latest Results Comparison Bar Chart */}
              {results.length > 0 && (
                <section className="sanctuary-surface rounded-3xl p-6 space-y-4">
                  <div>
                    <h3 className="text-base font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                      مقایسه آخرین نتیجه تست‌های انجام‌شده (درصد از حداکثر)
                    </h3>
                    <p className="text-xs text-[#7A6F61] dark:text-[#8E9F99] mt-0.5">
                      روی هر تست در تاریخچه کلیک کن تا گزارش و تحلیل دقیق آن را ببینی.
                    </p>
                  </div>
                  <div className="h-64" dir="ltr">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={[...latestByTest.values()].map((r) => ({
                          name: r.testCode,
                          title: r.testTitle,
                          percent: r.percent,
                          band: r.bandLabel,
                          fill: getToneClasses(r.bandTone).bar,
                        }))}
                        margin={{top: 10, right: 12, left: -12, bottom: 4}}
                      >
                        <CartesianGrid strokeDasharray="4 4" stroke={gridColor} vertical={false} />
                        <XAxis
                          dataKey="name"
                          tick={{fill: axisColor, fontSize: 11, fontFamily: 'Vazirmatn'}}
                        />
                        <YAxis
                          domain={[0, 100]}
                          tickFormatter={(v) => `${toPersianDigits(v)}٪`}
                          tick={{fill: axisColor, fontSize: 11, fontFamily: 'Vazirmatn'}}
                        />
                        <Tooltip
                          content={({active, payload}) => {
                            if (!active || !payload?.length) return null;
                            const row = payload[0].payload as {
                              title: string;
                              percent: number;
                              band: string;
                            };
                            return (
                              <div
                                dir="rtl"
                                className="rounded-xl border border-[#DFE6E1] dark:border-[#23332F] bg-white dark:bg-[#141F1C] px-3 py-2 shadow-md text-xs space-y-0.5"
                              >
                                <p className="font-bold">{row.title}</p>
                                <p className="tabular-nums text-[#14534A] dark:text-[#75C2B2]">
                                  {toPersianDigits(row.percent)}٪ · {row.band}
                                </p>
                              </div>
                            );
                          }}
                        />
                        <Bar dataKey="percent" radius={[8, 8, 0, 0]} maxBarSize={36}>
                          {[...latestByTest.values()].map((r) => (
                            <Cell key={r.testId} fill={getToneClasses(r.bandTone).bar} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </section>
              )}

              {/* Big Five & Attachment quick cards */}
              {(latestBig5 || latestAttachment) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {latestBig5 && (
                    <div className="sanctuary-surface rounded-2xl p-5 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs text-[#7A6F61] dark:text-[#8E9F99]">
                          نیمرخ شخصیت ۵ عاملی (OCEAN)
                        </p>
                        <p className="text-sm font-bold text-[#221F1A] dark:text-[#F4EFE6] mt-0.5">
                          {latestBig5.bandLabel}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveReport(latestBig5)}
                        className="min-h-[40px] px-3.5 rounded-xl bg-[#E7F1EE] dark:bg-[#19302B] text-xs font-semibold text-[#14534A] dark:text-[#75C2B2] cursor-pointer whitespace-nowrap"
                      >
                        دیدن رادار
                      </button>
                    </div>
                  )}
                  {latestAttachment && (
                    <div className="sanctuary-surface rounded-2xl p-5 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs text-[#7A6F61] dark:text-[#8E9F99]">
                          نقشه دلبستگی در روابط
                        </p>
                        <p className="text-sm font-bold text-[#221F1A] dark:text-[#F4EFE6] mt-0.5">
                          {latestAttachment.bandLabel}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveReport(latestAttachment)}
                        className="min-h-[40px] px-3.5 rounded-xl bg-[#EEF3F7] dark:bg-[#192833] text-xs font-semibold text-[#2E5C8A] dark:text-[#8EC0EE] cursor-pointer whitespace-nowrap"
                      >
                        دیدن نقشه
                      </button>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* TAB 3: HISTORY & COMPARISON */}
      {suiteTab === 'history' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setHistoryFilter('all')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                historyFilter === 'all'
                  ? 'bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1412]'
                  : 'bg-[#F0E9DE] dark:bg-[#1B2623] text-[#5C5347] dark:text-[#A4B3AE]'
              }`}
            >
              همه نتایج
            </button>
            {PSYCH_TEST_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setHistoryFilter(cat.id)}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                  historyFilter === cat.id
                    ? 'bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1412]'
                    : 'bg-[#F0E9DE] dark:bg-[#1B2623] text-[#5C5347] dark:text-[#A4B3AE]'
                }`}
              >
                {cat.shortTitle}
              </button>
            ))}
          </div>

          {filteredHistory.length === 0 ? (
            <div className="sanctuary-surface rounded-3xl p-8 text-center space-y-3">
              <p className="text-sm text-[#6E7D79] dark:text-[#8E9F99]">
                هنوز نتیجه‌ای در این بخش ثبت نشده است.
              </p>
              {discoveryResults.length > 0 && historyFilter === 'all' && (
                <p className="text-xs text-[#7A6F61] dark:text-[#8E9F99]">
                  {toPersianDigits(discoveryResults.length)} نتیجه قدیمی‌تر نیز در سوابق حساب ذخیره است.
                </p>
              )}
              <button
                type="button"
                onClick={() => setSuiteTab('catalog')}
                className="min-h-[42px] px-4 rounded-xl bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1412] text-xs font-semibold cursor-pointer"
              >
                رفتن به کاتالوگ تست‌ها
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredHistory.map((rec) => {
                const tone = getToneClasses(rec.bandTone);
                const prev = findPreviousAttempt(rec);
                const delta = prev ? rec.totalScore - prev.totalScore : null;
                return (
                  <article
                    key={rec.id}
                    className="sanctuary-surface rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0">
                      <p className="text-[11px] text-[#7A6F61] dark:text-[#8E9F99]">
                        {rec.testCode} · {formatPersianDate(rec.createdAt)}
                        {rec.resultCode ? ` · ${rec.resultCode}` : ''}
                        {rec.scoringKind === 'sum' && (
                          <span className="tabular-nums">
                            {' '}· امتیاز {toPersianDigits(rec.totalScore)} از {toPersianDigits(rec.maxScore)}
                          </span>
                        )}
                        {delta !== null && delta !== 0 && (
                          <span className="tabular-nums">
                            {' '}· تغییر {delta > 0 ? '+' : ''}
                            {toPersianDigits(delta)}
                          </span>
                        )}
                      </p>
                      <h4 className="text-sm font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                        {rec.testTitle}
                      </h4>
                      <p className={`text-xs font-semibold ${tone.text}`}>{rec.bandLabel}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setActiveReport(rec)}
                        className="min-h-[40px] px-4 rounded-xl bg-[#E7F1EE] dark:bg-[#19302B] text-xs font-semibold text-[#14534A] dark:text-[#75C2B2] cursor-pointer whitespace-nowrap"
                      >
                        مشاهده تحلیل
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteResult(rec.id)}
                        aria-label="حذف نتیجه"
                        className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-[#9E473C] hover:bg-[#F6E8E5] dark:hover:bg-[#311F1C] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
