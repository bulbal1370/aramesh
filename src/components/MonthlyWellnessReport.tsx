import {useEffect, useMemo, useRef, useState} from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {toPng} from 'html-to-image';
import {jsPDF} from 'jspdf';
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileDown,
  FileText,
  Layers,
  Loader2,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import {MOOD_OPTIONS} from '../data/content';
import {loadPsychResults} from '../lib/psychTestStore';
import {formatPersianDate, toPersianDigits} from '../lib/storage';
import {getMoodScore} from '../lib/moodStore';
import type {AppState} from '../types';

interface MonthlyWellnessReportProps {
  state: AppState;
}

type ReportRangeDays = 7 | 30 | 90;
type ComparisonWindow = 3 | 6 | 12;
type WeeklyWindow = 4 | 6;
type PreviewMode = 'flip' | 'all';

interface MonthlyBucket {
  key: string;
  label: string;
  shortLabel: string;
  moodCount: number;
  avgMood: number | null;
  sleepCount: number;
  avgSleep: number | null;
  avgQuality: number | null;
  gad7Latest: number | null;
  phq9Latest: number | null;
  pss10Latest: number | null;
  isi7Latest: number | null;
  otherTestCount: number;
  activeDays: number;
  totalEntries: number;
}

interface WeeklyBucket {
  key: string;
  label: string;
  rangeText: string;
  avgMood: number | null;
  avgQuality: number | null;
  avgSleep: number | null;
  moodCount: number;
  sleepCount: number;
}

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getPersianMonthParts(date: Date): {key: string; label: string; shortLabel: string} {
  try {
    const yearNum = new Intl.DateTimeFormat('en-US-u-ca-persian', {year: 'numeric'}).format(date);
    const monthNum = new Intl.DateTimeFormat('en-US-u-ca-persian', {month: '2-digit'}).format(date);
    const cleanYear = yearNum.replace(/\D/g, '');
    const cleanMonth = monthNum.replace(/\D/g, '').padStart(2, '0');
    const monthName = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {month: 'long'}).format(date);
    const yearFa = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {year: 'numeric'}).format(date);
    return {
      key: `${cleanYear}-${cleanMonth}`,
      label: `${monthName} ${yearFa}`,
      shortLabel: monthName,
    };
  } catch {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const label = new Intl.DateTimeFormat('fa-IR', {month: 'long', year: 'numeric'}).format(date);
    return {key: `${y}-${m}`, label, shortLabel: label};
  }
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function formatDeltaText(
  curr: number | null,
  prev: number | null,
  higherIsBetter: boolean,
): {text: string; cls: string} | null {
  if (curr === null || prev === null) return null;
  const diff = round1(curr - prev);
  if (diff === 0) return {text: 'ثابت', cls: 'text-[#6B6155]'};
  const improved = higherIsBetter ? diff > 0 : diff < 0;
  const arrow = diff > 0 ? '▲' : '▼';
  const sign = diff > 0 ? '+' : '';
  return {
    text: `${arrow} ${sign}${toPersianDigits(diff)}`,
    cls: improved ? 'text-[#14534A] font-semibold' : 'text-[#9E473C] font-semibold',
  };
}

function getMoodStatusLabel(avg: number | null): string {
  if (avg === null) return '—';
  if (avg >= 4) return 'آرام و مطلوب';
  if (avg >= 3) return 'متعادل';
  if (avg >= 2.2) return 'کمی خسته / متغیر';
  return 'پرفشار';
}

export function MonthlyWellnessReport({state}: MonthlyWellnessReportProps) {
  const pageRefs = useRef<Record<string, HTMLElement | null>>({});

  const [rangeDays, setRangeDays] = useState<ReportRangeDays>(30);
  const [compareMonths, setCompareMonths] = useState<ComparisonWindow>(6);
  const [weeklyWindow, setWeeklyWindow] = useState<WeeklyWindow>(4);
  const [clientName, setClientName] = useState('');
  const [counselorName, setCounselorName] = useState('');

  // Preview & pagination state
  const [previewMode, setPreviewMode] = useState<PreviewMode>('flip');
  const [activePageIndex, setActivePageIndex] = useState(0);
  const [exportRenderAll, setExportRenderAll] = useState(false);

  useEffect(() => {
    const onBeforePrint = () => setExportRenderAll(true);
    const onAfterPrint = () => setExportRenderAll(false);
    window.addEventListener('beforeprint', onBeforePrint);
    window.addEventListener('afterprint', onAfterPrint);
    return () => {
      window.removeEventListener('beforeprint', onBeforePrint);
      window.removeEventListener('afterprint', onAfterPrint);
    };
  }, []);

  // Section visibility controls
  const [includeChart, setIncludeChart] = useState(true);
  const [includeWeeklyBar, setIncludeWeeklyBar] = useState(true);
  const [includeMonthTable, setIncludeMonthTable] = useState(true);
  const [includeTriggers, setIncludeTriggers] = useState(true);
  const [includeTests, setIncludeTests] = useState(true);
  const [includeCbt, setIncludeCbt] = useState(false);
  const [includePrivateJournal, setIncludePrivateJournal] = useState(false);

  const [exportingPdf, setExportingPdf] = useState(false);
  const [pdfNotice, setPdfNotice] = useState<{kind: 'ok' | 'error'; text: string} | null>(null);
  const [copied, setCopied] = useState(false);

  const psychResults = useMemo(() => loadPsychResults(), []);

  // Build weekly grouped bar comparison (last 4 or 6 rolling 7-day weeks)
  const weeklyComparison = useMemo<WeeklyBucket[]>(() => {
    const now = new Date();
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    const fmt = new Intl.DateTimeFormat('fa-IR', {day: 'numeric', month: 'short'});
    const list: WeeklyBucket[] = [];

    for (let w = weeklyWindow - 1; w >= 0; w--) {
      const wEnd = new Date(endOfToday);
      wEnd.setDate(endOfToday.getDate() - w * 7);
      const wStart = new Date(wEnd);
      wStart.setDate(wEnd.getDate() - 6);
      wStart.setHours(0, 0, 0, 0);

      const sMs = wStart.getTime();
      const eMs = wEnd.getTime();

      const wMoods = state.moods.filter((m) => {
        const t = new Date(m.createdAt).getTime();
        return t >= sMs && t <= eMs;
      });
      const wSleep = state.sleep.filter((s) => {
        const t = new Date(s.createdAt).getTime();
        return t >= sMs && t <= eMs;
      });

      list.push({
        key: `w_${w}`,
        label: w === 0 ? 'این هفته' : `${toPersianDigits(w + 1)} هفته پیش`.replace('۲ هفته پیش', 'هفته قبل'),
        rangeText: `${fmt.format(wStart)} تا ${fmt.format(wEnd)}`,
        avgMood: wMoods.length
          ? round1(wMoods.reduce((sum, x) => sum + getMoodScore(x.mood), 0) / wMoods.length)
          : null,
        avgQuality: wSleep.length
          ? round1(wSleep.reduce((sum, x) => sum + x.quality, 0) / wSleep.length)
          : null,
        avgSleep: wSleep.length
          ? round1(wSleep.reduce((sum, x) => sum + x.durationHours, 0) / wSleep.length)
          : null,
        moodCount: wMoods.length,
        sleepCount: wSleep.length,
      });
    }
    return list;
  }, [state.moods, state.sleep, weeklyWindow]);

  // Build Month-over-Month Comparative Buckets (Persian solar calendar)
  const monthlyComparison = useMemo(() => {
    const bucketMap = new Map<
      string,
      {
        label: string;
        shortLabel: string;
        moodScores: number[];
        sleepHours: number[];
        sleepQualities: number[];
        gad7: Array<{score: number; t: number}>;
        phq9: Array<{score: number; t: number}>;
        pss10: Array<{score: number; t: number}>;
        isi7: Array<{score: number; t: number}>;
        otherTests: number;
        dayKeys: Set<string>;
        totalEntries: number;
      }
    >();

    const ensure = (iso: string) => {
      const dt = new Date(iso);
      if (Number.isNaN(dt.getTime())) return null;
      const parts = getPersianMonthParts(dt);
      let b = bucketMap.get(parts.key);
      if (!b) {
        b = {
          label: parts.label,
          shortLabel: parts.shortLabel,
          moodScores: [],
          sleepHours: [],
          sleepQualities: [],
          gad7: [],
          phq9: [],
          pss10: [],
          isi7: [],
          otherTests: 0,
          dayKeys: new Set<string>(),
          totalEntries: 0,
        };
        bucketMap.set(parts.key, b);
      }
      return {b, dt};
    };

    state.moods.forEach((m) => {
      const res = ensure(m.createdAt);
      if (!res) return;
      res.b.moodScores.push(getMoodScore(m.mood));
      res.b.dayKeys.add(toLocalDateKey(res.dt));
      res.b.totalEntries += 1;
    });

    state.sleep.forEach((s) => {
      const res = ensure(s.createdAt);
      if (!res) return;
      res.b.sleepHours.push(s.durationHours);
      res.b.sleepQualities.push(s.quality);
      res.b.dayKeys.add(s.date || toLocalDateKey(res.dt));
      res.b.totalEntries += 1;
    });

    state.diary.forEach((d) => {
      const res = ensure(d.createdAt);
      if (!res) return;
      res.b.dayKeys.add(toLocalDateKey(res.dt));
      res.b.totalEntries += 1;
    });

    state.gratitude.forEach((g) => {
      const res = ensure(g.createdAt);
      if (!res) return;
      res.b.dayKeys.add(toLocalDateKey(res.dt));
      res.b.totalEntries += 1;
    });

    const seenTestTimestamps = new Set<string>();

    psychResults.forEach((r) => {
      const res = ensure(r.createdAt);
      if (!res) return;
      const ts = res.dt.getTime();
      seenTestTimestamps.add(`${r.testId}_${Math.floor(ts / 5000)}`);
      if (r.testId === 'gad7') res.b.gad7.push({score: r.totalScore, t: ts});
      else if (r.testId === 'phq9') res.b.phq9.push({score: r.totalScore, t: ts});
      else if (r.testId === 'pss10') res.b.pss10.push({score: r.totalScore, t: ts});
      else if (r.testId === 'isi7') res.b.isi7.push({score: r.totalScore, t: ts});
      else res.b.otherTests += 1;
      res.b.dayKeys.add(toLocalDateKey(res.dt));
      res.b.totalEntries += 1;
    });

    state.screenings.forEach((s) => {
      const res = ensure(s.createdAt);
      if (!res) return;
      const tid = s.type === 'GAD-7' ? 'gad7' : 'phq9';
      const ts = res.dt.getTime();
      if (seenTestTimestamps.has(`${tid}_${Math.floor(ts / 5000)}`)) return;
      if (tid === 'gad7') res.b.gad7.push({score: s.score, t: ts});
      else res.b.phq9.push({score: s.score, t: ts});
      res.b.dayKeys.add(toLocalDateKey(res.dt));
      res.b.totalEntries += 1;
    });

    const now = new Date();
    for (let i = compareMonths - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 15);
      const parts = getPersianMonthParts(d);
      if (!bucketMap.has(parts.key)) {
        bucketMap.set(parts.key, {
          label: parts.label,
          shortLabel: parts.shortLabel,
          moodScores: [],
          sleepHours: [],
          sleepQualities: [],
          gad7: [],
          phq9: [],
          pss10: [],
          isi7: [],
          otherTests: 0,
          dayKeys: new Set<string>(),
          totalEntries: 0,
        });
      }
    }

    const sortedKeys = [...new Set([...bucketMap.keys()])].sort().slice(-compareMonths);
    const pickLatest = (arr: Array<{score: number; t: number}>): number | null =>
      arr.length ? [...arr].sort((a, b) => b.t - a.t)[0].score : null;

    const rows: MonthlyBucket[] = sortedKeys.map((key) => {
      const b = bucketMap.get(key)!;
      return {
        key,
        label: b.label,
        shortLabel: b.shortLabel,
        moodCount: b.moodScores.length,
        avgMood: b.moodScores.length
          ? round1(b.moodScores.reduce((x, y) => x + y, 0) / b.moodScores.length)
          : null,
        sleepCount: b.sleepHours.length,
        avgSleep: b.sleepHours.length
          ? round1(b.sleepHours.reduce((x, y) => x + y, 0) / b.sleepHours.length)
          : null,
        avgQuality: b.sleepQualities.length
          ? round1(b.sleepQualities.reduce((x, y) => x + y, 0) / b.sleepQualities.length)
          : null,
        gad7Latest: pickLatest(b.gad7),
        phq9Latest: pickLatest(b.phq9),
        pss10Latest: pickLatest(b.pss10),
        isi7Latest: pickLatest(b.isi7),
        otherTestCount: b.otherTests,
        activeDays: b.dayKeys.size,
        totalEntries: b.totalEntries,
      };
    });

    const activeRows = rows.filter((r) => r.totalEntries > 0);
    const avgAcross = (getter: (r: MonthlyBucket) => number | null): number | null => {
      const vals = activeRows.map(getter).filter((v): v is number => v !== null);
      if (!vals.length) return null;
      return round1(vals.reduce((a, b) => a + b, 0) / vals.length);
    };

    return {
      rows,
      activeMonthCount: activeRows.length,
      overallAvgMood: avgAcross((r) => r.avgMood),
      overallAvgSleep: avgAcross((r) => r.avgSleep),
      overallAvgQuality: avgAcross((r) => r.avgQuality),
      overallAvgGad7: avgAcross((r) => r.gad7Latest),
      overallAvgPhq9: avgAcross((r) => r.phq9Latest),
      overallAvgPss10: avgAcross((r) => r.pss10Latest),
      overallAvgIsi7: avgAcross((r) => r.isi7Latest),
      totalActiveDays: rows.reduce((s, r) => s + r.activeDays, 0),
    };
  }, [state, psychResults, compareMonths]);

  const report = useMemo(() => {
    const now = new Date();
    const startMs = now.getTime() - rangeDays * 24 * 60 * 60 * 1000;
    const prevStartMs = startMs - rangeDays * 24 * 60 * 60 * 1000;

    const inRange = (iso: string) => {
      const t = new Date(iso).getTime();
      return Number.isFinite(t) && t >= startMs;
    };
    const inPrevRange = (iso: string) => {
      const t = new Date(iso).getTime();
      return Number.isFinite(t) && t >= prevStartMs && t < startMs;
    };

    const rangeMoods = state.moods.filter((m) => inRange(m.createdAt));
    const prevMoods = state.moods.filter((m) => inPrevRange(m.createdAt));
    const rangeSleep = state.sleep.filter((s) => inRange(s.createdAt));
    const prevSleep = state.sleep.filter((s) => inPrevRange(s.createdAt));
    const rangeDiary = state.diary.filter((d) => inRange(d.createdAt));
    const rangeGratitude = state.gratitude.filter((g) => inRange(g.createdAt));
    const rangeCbt = state.cbt.filter((c) => inRange(c.createdAt));
    const rangeWorries = state.worryItems.filter((w) => inRange(w.createdAt) || !w.resolved);
    const rangeRichTests = psychResults.filter((r) => inRange(r.createdAt));
    const fallbackRichTests = rangeRichTests.length > 0 ? rangeRichTests : psychResults.slice(0, 8);
    const rangeScreenings = state.screenings.filter((s) => inRange(s.createdAt));

    const chartPoints: Array<{
      label: string;
      fullDate: string;
      moodScore: number | null;
      sleepHours: number | null;
    }> = [];

    const fmtDay = new Intl.DateTimeFormat('fa-IR', {day: 'numeric', month: 'short'});
    const fmtShort = new Intl.DateTimeFormat('fa-IR', {
      day: 'numeric',
      ...(rangeDays === 7 ? {weekday: 'short'} : {}),
    });

    if (rangeDays === 90) {
      const chunk = 5;
      for (let i = 89; i >= 0; i -= chunk) {
        const endDt = new Date(now);
        endDt.setDate(now.getDate() - Math.max(0, i - (chunk - 1)));
        const startDt = new Date(now);
        startDt.setDate(now.getDate() - i);
        const startT = new Date(startDt.getFullYear(), startDt.getMonth(), startDt.getDate()).getTime();
        const endT = new Date(endDt.getFullYear(), endDt.getMonth(), endDt.getDate(), 23, 59, 59).getTime();
        const mItems = state.moods.filter((m) => {
          const t = new Date(m.createdAt).getTime();
          return t >= startT && t <= endT;
        });
        const sItems = state.sleep.filter((s) => {
          const t = new Date(s.createdAt).getTime();
          return t >= startT && t <= endT;
        });
        chartPoints.push({
          label: fmtShort.format(endDt),
          fullDate: `${fmtDay.format(startDt)} تا ${fmtDay.format(endDt)}`,
          moodScore: mItems.length
            ? round1(mItems.reduce((a, b) => a + getMoodScore(b.mood), 0) / mItems.length)
            : null,
          sleepHours: sItems.length
            ? round1(sItems.reduce((a, b) => a + b.durationHours, 0) / sItems.length)
            : null,
        });
      }
    } else {
      for (let i = rangeDays - 1; i >= 0; i--) {
        const dt = new Date(now);
        dt.setDate(now.getDate() - i);
        const key = toLocalDateKey(dt);
        const mItems = rangeMoods.filter((m) => {
          try {
            return toLocalDateKey(new Date(m.createdAt)) === key;
          } catch {
            return false;
          }
        });
        const sItems = rangeSleep.filter((s) => {
          if (s.date === key) return true;
          try {
            return toLocalDateKey(new Date(s.createdAt)) === key;
          } catch {
            return false;
          }
        });
        chartPoints.push({
          label: rangeDays === 7 && i === 0 ? 'امروز' : fmtShort.format(dt),
          fullDate: fmtDay.format(dt),
          moodScore: mItems.length
            ? round1(mItems.reduce((a, b) => a + getMoodScore(b.mood), 0) / mItems.length)
            : null,
          sleepHours: sItems.length
            ? round1(sItems.reduce((a, b) => a + b.durationHours, 0) / sItems.length)
            : null,
        });
      }
    }

    const avgMood = rangeMoods.length
      ? round1(rangeMoods.reduce((a, m) => a + getMoodScore(m.mood), 0) / rangeMoods.length)
      : null;
    const prevAvgMood = prevMoods.length
      ? round1(prevMoods.reduce((a, m) => a + getMoodScore(m.mood), 0) / prevMoods.length)
      : null;
    const avgSleep = rangeSleep.length
      ? round1(rangeSleep.reduce((a, s) => a + s.durationHours, 0) / rangeSleep.length)
      : null;
    const prevAvgSleep = prevSleep.length
      ? round1(prevSleep.reduce((a, s) => a + s.durationHours, 0) / prevSleep.length)
      : null;
    const avgQuality = rangeSleep.length
      ? round1(rangeSleep.reduce((a, s) => a + s.quality, 0) / rangeSleep.length)
      : null;
    const prevAvgQuality = prevSleep.length
      ? round1(prevSleep.reduce((a, s) => a + s.quality, 0) / prevSleep.length)
      : null;

    const activeDayKeys = new Set<string>();
    rangeMoods.forEach((m) => activeDayKeys.add(toLocalDateKey(new Date(m.createdAt))));
    rangeSleep.forEach((s) => activeDayKeys.add(s.date || toLocalDateKey(new Date(s.createdAt))));
    rangeDiary.forEach((d) => activeDayKeys.add(toLocalDateKey(new Date(d.createdAt))));
    rangeGratitude.forEach((g) => activeDayKeys.add(toLocalDateKey(new Date(g.createdAt))));

    const moodDist = MOOD_OPTIONS.map((m) => {
      const count = rangeMoods.filter((x) => x.mood === m.id).length;
      return {
        id: m.id,
        label: m.label,
        count,
        percent: rangeMoods.length ? Math.round((count / rangeMoods.length) * 100) : 0,
        color:
          m.id === 'grateful'
            ? '#14534A'
            : m.id === 'calm'
              ? '#4B8B7E'
              : m.id === 'tired'
                ? '#5F8FAD'
                : m.id === 'numb'
                  ? '#9A8C7A'
                  : '#B66357',
      };
    });

    const triggerMap = new Map<string, number>();
    rangeMoods.forEach((m) => {
      if (m.trigger && m.trigger.trim()) {
        const key = m.trigger.trim();
        triggerMap.set(key, (triggerMap.get(key) || 0) + 1);
      }
    });
    const topTriggers = [...triggerMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);

    const wdMap = new Map<string, number>();
    const wdFmt = new Intl.DateTimeFormat('fa-IR', {weekday: 'long'});
    rangeMoods.forEach((m) => {
      const wd = wdFmt.format(new Date(m.createdAt));
      wdMap.set(wd, (wdMap.get(wd) || 0) + 1);
    });
    const topWeekday = [...wdMap.entries()].sort((a, b) => b[1] - a[1])[0] || null;

    const discussionPrompts: string[] = [];
    if (avgMood !== null && avgMood < 3) {
      discussionPrompts.push(
        `میانگین حال‌وهوای این بازه (${toPersianDigits(avgMood)} از ۵) پایین‌تر از سطح آرام بوده؛ بررسی عوامل اصلی فشار یا خستگی در جلسه پیشنهاد می‌شود.`,
      );
    } else if (avgMood !== null && avgMood >= 3.8) {
      discussionPrompts.push(
        `میانگین حال‌وهوا (${toPersianDigits(avgMood)} از ۵) روند آرام و پایداری را نشان می‌دهد؛ مرور عادت‌های مؤثر این دوره به حفظ آن کمک می‌کند.`,
      );
    }
    if (avgSleep !== null && avgSleep < 6.5) {
      discussionPrompts.push(
        `میانگین ساعت خواب (${toPersianDigits(avgSleep)} ساعت) کمتر از محدوده ۷ تا ۹ ساعت بوده است؛ تنظیم روتین خواب شبانه می‌تواند اولویت مهمی باشد.`,
      );
    }
    if (avgQuality !== null && avgQuality < 3) {
      discussionPrompts.push(
        `کیفیت استراحت ثبت‌شده (${toPersianDigits(avgQuality)} از ۵) پایین‌تر از حد مطلوب بوده؛ بررسی عوامل بیداری شبانه یا کیفیت خواب عمیق مفید است.`,
      );
    }
    if (topTriggers[0]) {
      discussionPrompts.push(
        `تکرارشونده‌ترین محرک در ثبت‌های روزانه «${topTriggers[0][0]}» (${toPersianDigits(topTriggers[0][1])} بار) بوده است.`,
      );
    }
    if (fallbackRichTests.some((t) => t.safetyTriggered)) {
      discussionPrompts.push(
        'در یکی از پرسشنامه‌های خلق‌وخو، گزینه مرتبط با فکرهای سنگین انتخاب شده است؛ بررسی ایمن و همراهی تخصصی در اولویت قرار دارد.',
      );
    }
    if (discussionPrompts.length === 0) {
      discussionPrompts.push(
        'با ثبت پیوسته‌تر حال روزانه، خواب شبانه و تست‌های روان‌شناسی، مقایسه هفتگی و ماه‌به‌ماه دقیق‌تری ساخته می‌شود.',
      );
    }

    const startLabel = new Intl.DateTimeFormat('fa-IR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date(startMs));
    const endLabel = new Intl.DateTimeFormat('fa-IR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(now);

    return {
      startLabel,
      endLabel,
      generatedAt: formatPersianDate(now.toISOString()),
      rangeMoods,
      rangeSleep,
      rangeDiary,
      rangeGratitude,
      rangeCbt,
      rangeWorries,
      testsInPeriod: rangeRichTests,
      displayTests: fallbackRichTests,
      rangeScreenings,
      chartPoints,
      avgMood,
      prevAvgMood,
      avgSleep,
      prevAvgSleep,
      avgQuality,
      prevAvgQuality,
      activeDays: activeDayKeys.size,
      moodDist,
      topTriggers,
      topWeekday,
      discussionPrompts,
    };
  }, [state, psychResults, rangeDays]);

  const hasChartData = report.chartPoints.some(
    (p) => p.moodScore !== null || p.sleepHours !== null,
  );
  const hasWeeklyData = weeklyComparison.some(
    (w) => w.avgMood !== null || w.avgQuality !== null || w.avgSleep !== null,
  );

  // Define paginated booklet pages dynamically (zero blank pages)
  const reportPages = useMemo(() => {
    const pages: Array<{id: string; title: string; subtitle: string}> = [
      {
        id: 'summary',
        title: 'چکیده و نمودار روزانه',
        subtitle: 'جلد، شاخص‌های اصلی و روند روزانه خواب و حال',
      },
    ];
    if (includeWeeklyBar || includeMonthTable) {
      pages.push({
        id: 'comparison',
        title: 'مقایسه هفتگی و ماهانه',
        subtitle: 'نمودار میله‌ای هفتگی و جدول مقایسه‌ای ماه‌های شمسی',
      });
    }
    if (includeTriggers || includeTests) {
      pages.push({
        id: 'assessments',
        title: 'محرک‌ها و تست‌ها',
        subtitle: 'پراکندگی حال، محرک‌های پرتکرار و جدول تست‌های استاندارد',
      });
    }
    pages.push({
      id: 'notes',
      title: 'جمع‌بندی و جلسه مشاوره',
      subtitle:
        includeCbt || includePrivateJournal
          ? 'فکرسنج، یادداشت‌ها و پیشنهادهای جلسه مشاوره'
          : 'پیشنهادهای مرور شخصی و کادر یادداشت جلسه مشاوره',
    });
    return pages;
  }, [
    includeWeeklyBar,
    includeMonthTable,
    includeTriggers,
    includeTests,
    includeCbt,
    includePrivateJournal,
  ]);

  const safeActiveIndex = Math.min(activePageIndex, reportPages.length - 1);

  const shouldRenderPage = (pageId: string) => {
    if (exportRenderAll || previewMode === 'all') return true;
    return reportPages[safeActiveIndex]?.id === pageId;
  };

  // Capture each A4 page individually -> zero cut-off charts or sliced table rows!
  const handleDownloadPdf = async () => {
    if (exportingPdf) return;
    setExportingPdf(true);
    setPdfNotice(null);

    const wasFlip = previewMode === 'flip';
    try {
      if (wasFlip) {
        setExportRenderAll(true);
        // Wait for React mount + Recharts SVG layout to finish
        await new Promise((resolve) => window.setTimeout(resolve, 350));
      } else {
        await new Promise((resolve) => window.setTimeout(resolve, 140));
      }

      const pdf = new jsPDF({orientation: 'portrait', unit: 'mm', format: 'a4'});
      const pageW = pdf.internal.pageSize.getWidth(); // 210mm
      const pageH = pdf.internal.pageSize.getHeight(); // 297mm
      const marginX = 10;
      const marginTop = 9;
      const marginBottom = 13;
      const contentW = pageW - marginX * 2;
      const maxContentH = pageH - marginTop - marginBottom;

      const totalPages = reportPages.length;
      for (let i = 0; i < totalPages; i++) {
        const pageMeta = reportPages[i];
        const el = pageRefs.current[pageMeta.id];
        if (!el) continue;

        let dataUrl: string;
        try {
          dataUrl = await toPng(el, {
            cacheBust: true,
            pixelRatio: 2,
            backgroundColor: '#FFFFFF',
          });
        } catch {
          dataUrl = await toPng(el, {
            cacheBust: true,
            pixelRatio: 2,
            backgroundColor: '#FFFFFF',
            skipFonts: true,
          });
        }

        const img = new Image();
        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve();
          img.onerror = () => reject(new Error('تصویر صفحه بارگذاری نشد.'));
          img.src = dataUrl;
        });

        let drawW = contentW;
        let drawH = (img.height * drawW) / img.width;
        if (drawH > maxContentH) {
          const ratio = maxContentH / drawH;
          drawH = maxContentH;
          drawW = drawW * ratio;
        }
        const offsetX = marginX + (contentW - drawW) / 2;

        if (i > 0) pdf.addPage();
        pdf.addImage(dataUrl, 'PNG', offsetX, marginTop, drawW, drawH, undefined, 'FAST');

        // Crisp A4 running footer
        pdf.setDrawColor(228, 218, 202);
        pdf.setLineWidth(0.25);
        pdf.line(marginX, pageH - 9, pageW - marginX, pageH - 9);
        pdf.setFontSize(8);
        pdf.setTextColor(122, 111, 97);
        pdf.text(`${i + 1} / ${totalPages}`, pageW - marginX, pageH - 5, {align: 'right'});
        pdf.text('Aramesh Monthly Wellness Report', marginX, pageH - 5, {align: 'left'});
      }

      const stamp = new Date().toISOString().slice(0, 10);
      pdf.save(`aramesh-wellness-report-${rangeDays}d-${stamp}.pdf`);
      setPdfNotice({
        kind: 'ok',
        text: `فایل PDF گزارش دقیقاً مطابق پیش‌نمایش (${toPersianDigits(totalPages)} صفحه A4) دانلود شد.`,
      });
    } catch {
      setPdfNotice({
        kind: 'error',
        text: 'تولید مستقیم PDF در این مرورگر انجام نشد؛ می‌توانی از دکمه «چاپ / ذخیره PDF» استفاده کنی.',
      });
    } finally {
      if (wasFlip) setExportRenderAll(false);
      setExportingPdf(false);
    }
  };

  const handleCopyTextSummary = async () => {
    const lines = [
      `گزارش جامع روند سلامت روان — آرامش (${toPersianDigits(rangeDays)} روز اخیر)`,
      `بازه: ${report.startLabel} تا ${report.endLabel}`,
      clientName.trim() ? `نام مراجع: ${clientName.trim()}` : '',
      counselorName.trim() ? `مشاور: ${counselorName.trim()}` : '',
      '',
      `• میانگین حال‌وهوا: ${report.avgMood !== null ? `${report.avgMood} از 5` : 'ثبت نشده'}`,
      `• میانگین خواب: ${report.avgSleep !== null ? `${report.avgSleep} ساعت` : 'ثبت نشده'} | کیفیت استراحت: ${report.avgQuality !== null ? `${report.avgQuality} از 5` : 'ثبت نشده'}`,
      `• روزهای فعال مراقبت: ${report.activeDays} از ${rangeDays} روز`,
      '',
      'مقایسه هفتگی:',
      ...weeklyComparison.map(
        (w) =>
          `- ${w.label} (${w.rangeText}): حال ${w.avgMood ?? '—'} | کیفیت ${w.avgQuality ?? '—'} | خواب ${w.avgSleep ?? '—'}h`,
      ),
      '',
      'مقایسه ماه‌های اخیر:',
      ...monthlyComparison.rows
        .filter((r) => r.totalEntries > 0)
        .map(
          (r) =>
            `- ${r.label}: حال ${r.avgMood ?? '—'} | خواب ${r.avgSleep ?? '—'}h | کیفیت ${r.avgQuality ?? '—'} | GAD-7 ${r.gad7Latest ?? '—'} | PHQ-9 ${r.phq9Latest ?? '—'}`,
        ),
      '',
      'پیشنهادهایی برای مرور یا جلسه با مشاور:',
      ...report.discussionPrompts.map((p) => `• ${p}`),
    ].filter(Boolean);

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setPdfNotice({kind: 'error', text: 'دسترسی به حافظه کپی در این مرورگر محدود است.'});
    }
  };

  const moodDelta = formatDeltaText(report.avgMood, report.prevAvgMood, true);
  const sleepDelta = formatDeltaText(report.avgSleep, report.prevAvgSleep, true);
  const qualityDelta = formatDeltaText(report.avgQuality, report.prevAvgQuality, true);

  const renderPageHeaderBar = (pageNum: number, title: string) => (
    <div className="flex items-center justify-between gap-2 pb-3 mb-5 border-b border-[#E5DCCD] text-[11px] text-[#6B6155]">
      <span className="font-semibold text-[#14534A]">
        همراه آرامش · {title}
      </span>
      <span className="tabular-nums">
        {report.endLabel} · صفحه {toPersianDigits(pageNum)} از {toPersianDigits(reportPages.length)}
      </span>
    </div>
  );

  const renderPageFooterBar = (pageNum: number) => (
    <footer className="mt-auto pt-4 border-t border-[#E5DCCD] flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#7A6F61]">
      <span>
        خلاصه خودپایش روزانه در برنامه «آرامش» · جایگزین تشخیص پزشک یا روان‌شناس نیست.
      </span>
      <span className="tabular-nums">
        محرمانه · صفحه {toPersianDigits(pageNum)} از {toPersianDigits(reportPages.length)}
      </span>
    </footer>
  );

  return (
    <div className="space-y-5">
      {/* Control Toolbar — hidden when printing */}
      <section className="no-print sanctuary-surface rounded-3xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <h2 className="text-base font-bold text-[#221F1A] dark:text-[#F4EFE6] flex items-center gap-2">
              <FileText className="h-4 w-4 text-[#14534A] dark:text-[#75C2B2]" />
              <span>گزارش جامع ماهانه و خروجی PDF</span>
            </h2>
            <p className="text-xs text-[#6E7D79] dark:text-[#8E9F99] leading-relaxed">
              پیش از دریافت فایل، تمام صفحات A4 را به‌صورت ورق‌زدنی بررسی کن و دقیقاً همان نسخه را با کیفیت چاپ دریافت کن.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleDownloadPdf()}
              disabled={exportingPdf}
              className="min-h-[44px] px-5 rounded-xl bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1412] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              {exportingPdf ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileDown className="h-4 w-4" />
              )}
              <span>{exportingPdf ? 'در حال تولید صفحات PDF…' : 'دانلود مستقیم PDF'}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[44px] px-4 rounded-xl bg-[#F0E9DE] dark:bg-[#1B2623] text-[#221F1A] dark:text-[#F4EFE6] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Printer className="h-4 w-4" />
              <span>چاپ / ذخیره PDF</span>
            </button>
            <button
              type="button"
              onClick={() => void handleCopyTextSummary()}
              className="min-h-[44px] px-4 rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] text-[#4C443A] dark:text-[#C5D1CC] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {copied ? (
                <Check className="h-4 w-4 text-[#14534A] dark:text-[#75C2B2]" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
              <span>{copied ? 'کپی شد' : 'کپی خلاصه'}</span>
            </button>
          </div>
        </div>

        {pdfNotice && (
          <p
            className={`text-xs font-medium px-4 py-2.5 rounded-xl ${
              pdfNotice.kind === 'ok'
                ? 'bg-[#E7F1EE] dark:bg-[#19302B] text-[#14534A] dark:text-[#75C2B2]'
                : 'bg-[#F7EAE7] dark:bg-[#311F1C] text-[#9E473C] dark:text-[#E1988E]'
            }`}
          >
            {pdfNotice.text}
          </p>
        )}

        {/* Filter Controls */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-3 border-t border-[#ECE3D5] dark:border-[#263530]">
          <div className="lg:col-span-7 flex flex-wrap items-end gap-3.5">
            <div className="space-y-1">
              <p className="text-[11px] font-semibold text-[#5C5347] dark:text-[#A4B3AE]">
                نمودار روزانه
              </p>
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F0E9DE] dark:bg-[#1B2623]">
                {([7, 30, 90] as const).map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setRangeDays(days)}
                    className={`min-h-[34px] px-2.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap tabular-nums ${
                      rangeDays === days
                        ? 'bg-white dark:bg-[#273631] text-[#14534A] dark:text-[#8FD2C4] shadow-sm'
                        : 'text-[#5C5347] dark:text-[#A4B3AE]'
                    }`}
                  >
                    {toPersianDigits(days)} روز
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <p className="text-[11px] font-semibold text-[#5C5347] dark:text-[#A4B3AE]">
                نمودار هفتگی
              </p>
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F0E9DE] dark:bg-[#1B2623]">
                {([4, 6] as const).map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setWeeklyWindow(w)}
                    className={`min-h-[34px] px-2.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap tabular-nums ${
                      weeklyWindow === w
                        ? 'bg-white dark:bg-[#273631] text-[#14534A] dark:text-[#8FD2C4] shadow-sm'
                        : 'text-[#5C5347] dark:text-[#A4B3AE]'
                    }`}
                  >
                    {toPersianDigits(w)} هفته
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <p className="text-[11px] font-semibold text-[#5C5347] dark:text-[#A4B3AE]">
                جدول ماهانه
              </p>
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F0E9DE] dark:bg-[#1B2623]">
                {([3, 6, 12] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setCompareMonths(m)}
                    className={`min-h-[34px] px-2.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap tabular-nums ${
                      compareMonths === m
                        ? 'bg-white dark:bg-[#273631] text-[#14534A] dark:text-[#8FD2C4] shadow-sm'
                        : 'text-[#5C5347] dark:text-[#A4B3AE]'
                    }`}
                  >
                    {toPersianDigits(m)} ماه
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="text-xs text-[#5C5347] dark:text-[#A4B3AE] space-y-1">
              <span>نام مراجع (اختیاری)</span>
              <input
                type="text"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="ناشناس یا نام کوچک"
                className="w-full min-h-[40px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#0E1514] px-3 text-xs"
              />
            </label>
            <label className="text-xs text-[#5C5347] dark:text-[#A4B3AE] space-y-1">
              <span>ارائه به مشاور (اختیاری)</span>
              <input
                type="text"
                value={counselorName}
                onChange={(e) => setCounselorName(e.target.value)}
                placeholder="دکتر ..."
                className="w-full min-h-[40px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#0E1514] px-3 text-xs"
              />
            </label>
          </div>
        </div>

        {/* Section Privacy Toggles */}
        <div className="space-y-2 pt-3 border-t border-[#ECE3D5] dark:border-[#263530]">
          <p className="text-xs font-semibold text-[#5C5347] dark:text-[#A4B3AE] flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-[#14534A] dark:text-[#75C2B2]" />
            <span>بخش‌های داخل گزارش PDF (یادداشت‌های خصوصی به‌صورت پیش‌فرض پنهان هستند)</span>
          </p>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-[#4C443A] dark:text-[#C5D1CC]">
            {[
              {checked: includeChart, set: setIncludeChart, label: 'نمودار روزانه'},
              {checked: includeWeeklyBar, set: setIncludeWeeklyBar, label: 'نمودار میله‌ای هفتگی'},
              {checked: includeMonthTable, set: setIncludeMonthTable, label: 'جدول مقایسه ماهانه'},
              {checked: includeTriggers, set: setIncludeTriggers, label: 'پراکندگی حال و محرک‌ها'},
              {checked: includeTests, set: setIncludeTests, label: 'جدول تست‌های روان‌شناسی'},
              {checked: includeCbt, set: setIncludeCbt, label: 'فکرسنج (CBT)'},
              {checked: includePrivateJournal, set: setIncludePrivateJournal, label: 'یادداشت‌های خصوصی'},
            ].map((item) => (
              <label key={item.label} className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={(e) => item.set(e.target.checked)}
                  className="h-4 w-4 accent-[#14534A]"
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>
        </div>
      </section>

      {/* Flippable Preview Bar */}
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl bg-[#EFE9DF] dark:bg-[#1B2623] px-4 py-3 border border-[#E2D8C8] dark:border-[#2A3B37]">
        <div className="flex flex-wrap items-center gap-1.5">
          {reportPages.map((p, idx) => {
            const isActive = previewMode === 'flip' && safeActiveIndex === idx;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setPreviewMode('flip');
                  setActivePageIndex(idx);
                }}
                className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                  isActive
                    ? 'bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1412]'
                    : 'bg-white/75 dark:bg-[#24332E] text-[#4C443A] dark:text-[#B8C5BF] hover:bg-white dark:hover:bg-[#2C3E38]'
                }`}
              >
                <span className="tabular-nums ml-1">{toPersianDigits(idx + 1)}.</span>
                {p.title}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {previewMode === 'flip' && (
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                disabled={safeActiveIndex === 0}
                onClick={() => setActivePageIndex((i) => Math.max(0, i - 1))}
                aria-label="صفحه قبلی"
                className="min-h-[38px] min-w-[38px] rounded-xl bg-white dark:bg-[#24332E] text-[#221F1A] dark:text-[#F4EFE6] inline-flex items-center justify-center cursor-pointer disabled:opacity-35"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <span className="text-xs font-semibold text-[#3F3931] dark:text-[#D5DFDB] px-2 tabular-nums whitespace-nowrap">
                {toPersianDigits(safeActiveIndex + 1)} از {toPersianDigits(reportPages.length)}
              </span>
              <button
                type="button"
                disabled={safeActiveIndex === reportPages.length - 1}
                onClick={() => setActivePageIndex((i) => Math.min(reportPages.length - 1, i + 1))}
                aria-label="صفحه بعدی"
                className="min-h-[38px] min-w-[38px] rounded-xl bg-white dark:bg-[#24332E] text-[#221F1A] dark:text-[#F4EFE6] inline-flex items-center justify-center cursor-pointer disabled:opacity-35"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setPreviewMode((m) => (m === 'flip' ? 'all' : 'flip'))}
            className="min-h-[38px] px-3.5 rounded-xl bg-white dark:bg-[#24332E] text-xs font-semibold text-[#14534A] dark:text-[#75C2B2] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            {previewMode === 'flip' ? (
              <>
                <Layers className="h-3.5 w-3.5" />
                <span>نمایش همه</span>
              </>
            ) : (
              <>
                <BookOpen className="h-3.5 w-3.5" />
                <span>حالت ورق‌زدنی</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Preview Stage (A4 Paper Sheets) */}
      <div
        id="aramesh-monthly-report"
        className="space-y-6 rounded-3xl bg-[#EAE3D7]/60 dark:bg-[#121A18] p-3 sm:p-6 overflow-x-auto"
      >
        {/* PAGE 1: Cover, KPIs & Daily Chart */}
        {shouldRenderPage('summary') && (() => {
          const pNum = reportPages.findIndex((p) => p.id === 'summary') + 1;
          return (
            <section
              ref={(el) => {
                pageRefs.current.summary = el;
              }}
              dir="rtl"
              className="report-page-sheet bg-white text-[#1E1B16] border border-[#DDD2C1] rounded-2xl shadow-md overflow-hidden mx-auto max-w-[820px] min-h-[680px] flex flex-col"
            >
              <div className="h-2 bg-[#14534A]" />
              <div className="p-6 sm:p-10 flex flex-col flex-1 gap-7">
                <header className="report-keep-together flex flex-col sm:flex-row sm:items-stretch justify-between gap-5 pb-6 border-b border-[#DED5C7]">
                  <div className="space-y-2 max-w-lg">
                    <p className="text-[11px] font-semibold text-[#14534A]">
                      همراه آرامش · گزارش تحلیلی روند سلامت روان
                    </p>
                    <h1 className="font-companion-literary text-2xl sm:text-[1.95rem] font-semibold text-[#1E1B16] leading-snug">
                      گزارش جامع ماهانه و مقایسه شاخص‌ها
                    </h1>
                    <p className="text-xs text-[#6B6155] leading-relaxed">
                      سند منظم برای مرور شخصی یا ارائه در جلسات مشاوره · تمامی اعداد و نمودارها مستقیماً از ثبت‌های واقعی دستگاه استخراج شده‌اند.
                    </p>
                  </div>

                  <div className="shrink-0 rounded-2xl bg-[#F8F5EF] border border-[#E5DCCD] px-5 py-3.5 text-xs text-[#3F3931] flex flex-col justify-center gap-1.5 min-w-[215px]">
                    <div className="flex justify-between gap-4">
                      <span className="text-[#7A6F61]">بازه گزارش</span>
                      <span className="font-semibold tabular-nums">{toPersianDigits(rangeDays)} روز اخیر</span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-[#7A6F61]">تاریخ صدور</span>
                      <span className="font-medium tabular-nums">{report.generatedAt}</span>
                    </div>
                    {clientName.trim() && (
                      <div className="flex justify-between gap-4 pt-1.5 border-t border-[#E5DCCD]">
                        <span className="text-[#7A6F61]">مراجع</span>
                        <strong className="text-[#1E1B16]">{clientName.trim()}</strong>
                      </div>
                    )}
                    {counselorName.trim() && (
                      <div className="flex justify-between gap-4">
                        <span className="text-[#7A6F61]">ارائه به</span>
                        <strong className="text-[#14534A]">{counselorName.trim()}</strong>
                      </div>
                    )}
                  </div>
                </header>

                {/* KPI Strip */}
                <div className="report-keep-together space-y-3">
                  <h2 className="text-sm font-bold text-[#1E1B16]">
                    ۰۱. چکیده وضعیت دوره اخیر
                  </h2>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="rounded-2xl bg-[#F8F5EF] border border-[#E6DDD0] p-4 space-y-1">
                      <p className="text-[11px] text-[#6B6155]">میانگین حال‌وهوا</p>
                      <p className="text-2xl font-bold text-[#14534A] tabular-nums">
                        {report.avgMood !== null ? toPersianDigits(report.avgMood) : '—'}
                        {report.avgMood !== null && (
                          <span className="text-xs font-normal text-[#6B6155]"> از ۵</span>
                        )}
                      </p>
                      <p className="text-[10px] text-[#6B6155]">
                        {getMoodStatusLabel(report.avgMood)}
                        {moodDelta && <span className={`mr-1 ${moodDelta.cls}`}>· {moodDelta.text}</span>}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-[#F8F5EF] border border-[#E6DDD0] p-4 space-y-1">
                      <p className="text-[11px] text-[#6B6155]">میانگین ساعت خواب</p>
                      <p className="text-2xl font-bold text-[#2E5C8A] tabular-nums">
                        {report.avgSleep !== null ? toPersianDigits(report.avgSleep) : '—'}
                        {report.avgSleep !== null && (
                          <span className="text-xs font-normal text-[#6B6155]"> س</span>
                        )}
                      </p>
                      <p className="text-[10px] text-[#6B6155] tabular-nums">
                        {toPersianDigits(report.rangeSleep.length)} شب
                        {sleepDelta && <span className={`mr-1 ${sleepDelta.cls}`}>· {sleepDelta.text}</span>}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-[#F8F5EF] border border-[#E6DDD0] p-4 space-y-1">
                      <p className="text-[11px] text-[#6B6155]">کیفیت استراحت</p>
                      <p className="text-2xl font-bold text-[#1E1B16] tabular-nums">
                        {report.avgQuality !== null ? toPersianDigits(report.avgQuality) : '—'}
                        {report.avgQuality !== null && (
                          <span className="text-xs font-normal text-[#6B6155]"> از ۵</span>
                        )}
                      </p>
                      <p className="text-[10px] text-[#6B6155] tabular-nums">
                        {qualityDelta ? (
                          <span className={qualityDelta.cls}>{qualityDelta.text} نسبت به قبل</span>
                        ) : (
                          'شاخص آرامش خواب'
                        )}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-[#F8F5EF] border border-[#E6DDD0] p-4 space-y-1">
                      <p className="text-[11px] text-[#6B6155]">تداوم مراقبت</p>
                      <p className="text-2xl font-bold text-[#8C5F20] tabular-nums">
                        {toPersianDigits(report.activeDays)}
                        <span className="text-xs font-normal text-[#6B6155]">/{toPersianDigits(rangeDays)}</span>
                      </p>
                      <p className="text-[10px] text-[#6B6155] tabular-nums">
                        {toPersianDigits(report.testsInPeriod.length)} تست در این بازه
                      </p>
                    </div>
                  </div>
                </div>

                {/* Daily Mood + Sleep Composed Chart */}
                {includeChart && (
                  <div className="report-keep-together space-y-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h2 className="text-sm font-bold text-[#1E1B16]">
                        ۰۲. نمودار روزانه ساعت خواب و حال‌وهوا
                      </h2>
                      <p className="text-[10px] text-[#6B6155]">
                        خط‌چین: هدف ۷٫۵ ساعت خواب · {report.startLabel} تا {report.endLabel}
                      </p>
                    </div>
                    {hasChartData ? (
                      <div className="h-72 w-full border border-[#E5DCCD] rounded-2xl p-4 bg-[#FFFEFC]" dir="ltr">
                        <ResponsiveContainer width="100%" height="100%">
                          <ComposedChart
                            data={report.chartPoints}
                            margin={{top: 12, right: 8, left: -10, bottom: 4}}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="#ECE5DA" vertical={false} />
                            <XAxis
                              dataKey="label"
                              interval={rangeDays === 30 ? 2 : 0}
                              tick={{fill: '#5E554B', fontSize: 10, fontFamily: 'Vazirmatn'}}
                              axisLine={{stroke: '#DED5C7'}}
                              tickLine={false}
                            />
                            <YAxis
                              yAxisId="sleep"
                              orientation="left"
                              domain={[0, 12]}
                              ticks={[0, 3, 6, 9, 12]}
                              tickFormatter={(v) => `${toPersianDigits(v)}h`}
                              tick={{fill: '#4C738F', fontSize: 10, fontFamily: 'Vazirmatn'}}
                              axisLine={false}
                              tickLine={false}
                            />
                            <YAxis
                              yAxisId="mood"
                              orientation="right"
                              domain={[1, 5]}
                              ticks={[1, 2, 3, 4, 5]}
                              tickFormatter={(v) => toPersianDigits(v)}
                              tick={{fill: '#14534A', fontSize: 10, fontFamily: 'Vazirmatn'}}
                              axisLine={false}
                              tickLine={false}
                            />
                            <ReferenceLine
                              yAxisId="sleep"
                              y={7.5}
                              stroke="#9CB4C4"
                              strokeDasharray="5 5"
                              strokeWidth={1.2}
                            />
                            <Tooltip
                              content={({active, payload}) => {
                                if (!active || !payload?.length) return null;
                                const row = payload[0].payload as (typeof report.chartPoints)[number];
                                return (
                                  <div
                                    dir="rtl"
                                    className="rounded-xl border border-[#DED5C7] bg-white px-3 py-2 shadow text-[11px] space-y-0.5"
                                  >
                                    <p className="font-bold">{row.fullDate}</p>
                                    <p className="text-[#2E5C8A] tabular-nums">
                                      خواب: {row.sleepHours !== null ? `${toPersianDigits(row.sleepHours)} س` : '—'}
                                    </p>
                                    <p className="text-[#14534A] tabular-nums">
                                      حال: {row.moodScore !== null ? `${toPersianDigits(row.moodScore)} از ۵` : '—'}
                                    </p>
                                  </div>
                                );
                              }}
                            />
                            <Legend
                              wrapperStyle={{fontSize: 11, fontFamily: 'Vazirmatn', paddingTop: 10}}
                              formatter={(v) =>
                                v === 'sleepHours'
                                  ? 'میانگین ساعت خواب (ستون)'
                                  : 'امتیاز حال‌وهوا از ۵ (خط)'
                              }
                            />
                            <Bar
                              yAxisId="sleep"
                              dataKey="sleepHours"
                              fill="#82A9C2"
                              radius={[5, 5, 0, 0]}
                              maxBarSize={rangeDays === 7 ? 32 : 12}
                              isAnimationActive={false}
                            />
                            <Line
                              yAxisId="mood"
                              type="monotone"
                              dataKey="moodScore"
                              stroke="#14534A"
                              strokeWidth={2.5}
                              connectNulls
                              dot={{r: 3, fill: '#FFFFFF', stroke: '#14534A', strokeWidth: 2}}
                              isAnimationActive={false}
                            />
                          </ComposedChart>
                        </ResponsiveContainer>
                      </div>
                    ) : (
                      <p className="text-xs text-[#7A6F61] py-10 text-center rounded-2xl bg-[#F8F5EF] border border-[#E5DCCD]">
                        در این بازه هنوز حال یا خوابی برای ترسیم نمودار روزانه ثبت نشده است.
                      </p>
                    )}
                  </div>
                )}

                {renderPageFooterBar(pNum)}
              </div>
            </section>
          );
        })()}

        {/* PAGE 2: Weekly Grouped Bar Chart + Month-over-Month Table */}
        {(includeWeeklyBar || includeMonthTable) &&
          shouldRenderPage('comparison') &&
          (() => {
            const pNum = reportPages.findIndex((p) => p.id === 'comparison') + 1;
            return (
              <section
                ref={(el) => {
                  pageRefs.current.comparison = el;
                }}
                dir="rtl"
                className="report-page-sheet bg-white text-[#1E1B16] border border-[#DDD2C1] rounded-2xl shadow-md overflow-hidden mx-auto max-w-[820px] min-h-[680px] flex flex-col"
              >
                <div className="p-6 sm:p-10 flex flex-col flex-1 gap-6">
                  {renderPageHeaderBar(pNum, 'مقایسه هفتگی و ماهانه شاخص‌ها')}

                  {/* NEW: Weekly Grouped Bar Chart */}
                  {includeWeeklyBar && (
                    <div className="report-keep-together space-y-3">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h2 className="text-sm font-bold text-[#1E1B16]">
                          نمودار میله‌ای مقایسه هفتگی شاخص‌های سلامت روان و خواب
                        </h2>
                        <span className="text-[10px] text-[#6B6155]">
                          {toPersianDigits(weeklyWindow)} هفته اخیر · محور چپ: حال و کیفیت (۱ تا ۵) · محور راست: ساعت خواب
                        </span>
                      </div>

                      {hasWeeklyData ? (
                        <div className="h-64 w-full border border-[#E5DCCD] rounded-2xl p-4 bg-[#FFFEFC]" dir="ltr">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart
                              data={weeklyComparison}
                              margin={{top: 12, right: 10, left: -10, bottom: 4}}
                              barGap={4}
                            >
                              <CartesianGrid strokeDasharray="3 3" stroke="#ECE5DA" vertical={false} />
                              <XAxis
                                dataKey="label"
                                tick={{fill: '#5E554B', fontSize: 11, fontFamily: 'Vazirmatn'}}
                                axisLine={{stroke: '#DED5C7'}}
                                tickLine={false}
                              />
                              <YAxis
                                yAxisId="score"
                                orientation="left"
                                domain={[0, 5]}
                                ticks={[0, 1, 2, 3, 4, 5]}
                                tickFormatter={(v) => toPersianDigits(v)}
                                tick={{fill: '#14534A', fontSize: 10, fontFamily: 'Vazirmatn'}}
                                axisLine={false}
                                tickLine={false}
                              />
                              <YAxis
                                yAxisId="hours"
                                orientation="right"
                                domain={[0, 12]}
                                ticks={[0, 3, 6, 9, 12]}
                                tickFormatter={(v) => `${toPersianDigits(v)}h`}
                                tick={{fill: '#9A6B26', fontSize: 10, fontFamily: 'Vazirmatn'}}
                                axisLine={false}
                                tickLine={false}
                              />
                              <Tooltip
                                content={({active, payload}) => {
                                  if (!active || !payload?.length) return null;
                                  const w = payload[0].payload as WeeklyBucket;
                                  return (
                                    <div
                                      dir="rtl"
                                      className="rounded-xl border border-[#DED5C7] bg-white px-3 py-2 shadow text-[11px] space-y-0.5 tabular-nums"
                                    >
                                      <p className="font-bold text-[#1E1B16]">
                                        {w.label} ({w.rangeText})
                                      </p>
                                      <p className="text-[#14534A]">
                                        میانگین حال: {w.avgMood !== null ? `${toPersianDigits(w.avgMood)} از ۵` : '—'}
                                      </p>
                                      <p className="text-[#4F7D9E]">
                                        کیفیت استراحت: {w.avgQuality !== null ? `${toPersianDigits(w.avgQuality)} از ۵` : '—'}
                                      </p>
                                      <p className="text-[#9A6B26]">
                                        میانگین خواب: {w.avgSleep !== null ? `${toPersianDigits(w.avgSleep)} ساعت` : '—'}
                                      </p>
                                    </div>
                                  );
                                }}
                              />
                              <Legend
                                wrapperStyle={{fontSize: 11, fontFamily: 'Vazirmatn', paddingTop: 8}}
                                formatter={(v) =>
                                  v === 'avgMood'
                                    ? 'میانگین حال (از ۵)'
                                    : v === 'avgQuality'
                                      ? 'کیفیت استراحت (از ۵)'
                                      : 'میانگین ساعت خواب'
                                }
                              />
                              <Bar
                                yAxisId="score"
                                dataKey="avgMood"
                                fill="#14534A"
                                radius={[5, 5, 0, 0]}
                                maxBarSize={22}
                                isAnimationActive={false}
                              />
                              <Bar
                                yAxisId="score"
                                dataKey="avgQuality"
                                fill="#5F8FAD"
                                radius={[5, 5, 0, 0]}
                                maxBarSize={22}
                                isAnimationActive={false}
                              />
                              <Bar
                                yAxisId="hours"
                                dataKey="avgSleep"
                                fill="#C6954A"
                                radius={[5, 5, 0, 0]}
                                maxBarSize={22}
                                isAnimationActive={false}
                              />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      ) : (
                        <p className="text-xs text-[#7A6F61] py-7 text-center rounded-2xl bg-[#F8F5EF] border border-[#E5DCCD]">
                          با ثبت چند روز حال یا خواب، نمودار میله‌ای مقایسه هفتگی اینجا رسم می‌شود.
                        </p>
                      )}
                    </div>
                  )}

                  {/* Month-over-Month Comparative Table */}
                  {includeMonthTable && (
                    <div className="report-keep-together space-y-3">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h2 className="text-sm font-bold text-[#1E1B16]">
                          جدول مقایسه‌ای روند شاخص‌ها ({toPersianDigits(compareMonths)} ماه شمسی)
                        </h2>
                        <span className="text-[10px] text-[#6B6155]">
                          در اضطراب/خلق/استرس عدد کمتر نشانه بهبود است
                        </span>
                      </div>

                      <div className="overflow-x-auto rounded-2xl border border-[#DED5C7]">
                        <table className="w-full text-right border-collapse text-[11px]">
                          <thead>
                            <tr className="bg-[#F3EEE5] text-[#2C251C] border-b border-[#DED5C7]">
                              <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">ماه</th>
                              <th className="py-2.5 px-2 font-bold text-center whitespace-nowrap">حال (از ۵)</th>
                              <th className="py-2.5 px-2 font-bold text-center whitespace-nowrap">خواب (س)</th>
                              <th className="py-2.5 px-2 font-bold text-center whitespace-nowrap">کیفیت (از ۵)</th>
                              <th className="py-2.5 px-2 font-bold text-center whitespace-nowrap">GAD-7</th>
                              <th className="py-2.5 px-2 font-bold text-center whitespace-nowrap">PHQ-9</th>
                              <th className="py-2.5 px-2 font-bold text-center whitespace-nowrap">PSS / ISI</th>
                              <th className="py-2.5 px-2 font-bold text-center whitespace-nowrap">روز فعال</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#ECE4D8] tabular-nums">
                            {monthlyComparison.rows.map((row, idx) => {
                              const prev = idx > 0 ? monthlyComparison.rows[idx - 1] : null;
                              const dMood = prev ? formatDeltaText(row.avgMood, prev.avgMood, true) : null;
                              const dSleep = prev ? formatDeltaText(row.avgSleep, prev.avgSleep, true) : null;
                              const dQual = prev ? formatDeltaText(row.avgQuality, prev.avgQuality, true) : null;
                              const dGad = prev ? formatDeltaText(row.gad7Latest, prev.gad7Latest, false) : null;
                              const dPhq = prev ? formatDeltaText(row.phq9Latest, prev.phq9Latest, false) : null;
                              return (
                                <tr key={row.key} className={idx % 2 === 1 ? 'bg-[#FCFBF8]' : 'bg-white'}>
                                  <td className="py-2.5 px-2.5 font-semibold text-[#1E1B16] whitespace-nowrap">
                                    {row.label}
                                  </td>
                                  <td className="py-2.5 px-2 text-center">
                                    {row.avgMood !== null ? (
                                      <>
                                        <span className="font-bold text-[#14534A]">{toPersianDigits(row.avgMood)}</span>
                                        {dMood && <span className={`block text-[9px] ${dMood.cls}`}>{dMood.text}</span>}
                                      </>
                                    ) : '—'}
                                  </td>
                                  <td className="py-2.5 px-2 text-center">
                                    {row.avgSleep !== null ? (
                                      <>
                                        <span className="font-bold text-[#2E5C8A]">{toPersianDigits(row.avgSleep)}</span>
                                        {dSleep && <span className={`block text-[9px] ${dSleep.cls}`}>{dSleep.text}</span>}
                                      </>
                                    ) : '—'}
                                  </td>
                                  <td className="py-2.5 px-2 text-center">
                                    {row.avgQuality !== null ? (
                                      <>
                                        <span className="font-bold text-[#1E1B16]">{toPersianDigits(row.avgQuality)}</span>
                                        {dQual && <span className={`block text-[9px] ${dQual.cls}`}>{dQual.text}</span>}
                                      </>
                                    ) : '—'}
                                  </td>
                                  <td className="py-2.5 px-2 text-center">
                                    {row.gad7Latest !== null ? (
                                      <>
                                        <span className="font-semibold">{toPersianDigits(row.gad7Latest)}/۲۱</span>
                                        {dGad && <span className={`block text-[9px] ${dGad.cls}`}>{dGad.text}</span>}
                                      </>
                                    ) : '—'}
                                  </td>
                                  <td className="py-2.5 px-2 text-center">
                                    {row.phq9Latest !== null ? (
                                      <>
                                        <span className="font-semibold">{toPersianDigits(row.phq9Latest)}/۲۷</span>
                                        {dPhq && <span className={`block text-[9px] ${dPhq.cls}`}>{dPhq.text}</span>}
                                      </>
                                    ) : '—'}
                                  </td>
                                  <td className="py-2.5 px-2 text-center text-[10px]">
                                    {row.pss10Latest !== null || row.isi7Latest !== null
                                      ? [
                                          row.pss10Latest !== null ? `PSS ${toPersianDigits(row.pss10Latest)}` : '',
                                          row.isi7Latest !== null ? `ISI ${toPersianDigits(row.isi7Latest)}` : '',
                                        ]
                                          .filter(Boolean)
                                          .join(' · ')
                                      : '—'}
                                  </td>
                                  <td className="py-2.5 px-2 text-center text-[#5C5347]">
                                    {row.activeDays > 0 ? toPersianDigits(row.activeDays) : '—'}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                          <tfoot>
                            <tr className="bg-[#EEF4F2] border-t-2 border-[#14534A]/30 font-bold tabular-nums">
                              <td className="py-2.5 px-2.5 text-[#14534A]">میانگین / جمع</td>
                              <td className="py-2.5 px-2 text-center text-[#14534A]">
                                {monthlyComparison.overallAvgMood !== null ? toPersianDigits(monthlyComparison.overallAvgMood) : '—'}
                              </td>
                              <td className="py-2.5 px-2 text-center text-[#2E5C8A]">
                                {monthlyComparison.overallAvgSleep !== null ? toPersianDigits(monthlyComparison.overallAvgSleep) : '—'}
                              </td>
                              <td className="py-2.5 px-2 text-center">
                                {monthlyComparison.overallAvgQuality !== null ? toPersianDigits(monthlyComparison.overallAvgQuality) : '—'}
                              </td>
                              <td className="py-2.5 px-2 text-center">
                                {monthlyComparison.overallAvgGad7 !== null ? toPersianDigits(monthlyComparison.overallAvgGad7) : '—'}
                              </td>
                              <td className="py-2.5 px-2 text-center">
                                {monthlyComparison.overallAvgPhq9 !== null ? toPersianDigits(monthlyComparison.overallAvgPhq9) : '—'}
                              </td>
                              <td className="py-2.5 px-2 text-center text-[10px]">
                                {monthlyComparison.overallAvgPss10 !== null ? `PSS ${toPersianDigits(monthlyComparison.overallAvgPss10)}` : '—'}
                              </td>
                              <td className="py-2.5 px-2 text-center text-[#14534A]">
                                {toPersianDigits(monthlyComparison.totalActiveDays)} روز
                              </td>
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                    </div>
                  )}

                  {renderPageFooterBar(pNum)}
                </div>
              </section>
            );
          })()}

        {/* PAGE 3: Triggers & Psychology Tests Table */}
        {(includeTriggers || includeTests) &&
          shouldRenderPage('assessments') &&
          (() => {
            const pNum = reportPages.findIndex((p) => p.id === 'assessments') + 1;
            return (
              <section
                ref={(el) => {
                  pageRefs.current.assessments = el;
                }}
                dir="rtl"
                className="report-page-sheet bg-white text-[#1E1B16] border border-[#DDD2C1] rounded-2xl shadow-md overflow-hidden mx-auto max-w-[820px] min-h-[680px] flex flex-col"
              >
                <div className="p-6 sm:p-10 flex flex-col flex-1 gap-6">
                  {renderPageHeaderBar(pNum, 'تحلیل محرک‌ها و نتایج تست‌ها')}

                  {includeTriggers && (
                    <div className="report-keep-together space-y-3">
                      <h2 className="text-sm font-bold text-[#1E1B16]">
                        پراکندگی حال‌وهوا و محرک‌های تکرارشونده
                      </h2>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="rounded-2xl border border-[#E5DCCD] bg-[#FFFEFC] p-4 space-y-2">
                          <h3 className="text-xs font-bold text-[#2C251C]">توزیع حال‌وهوا</h3>
                          {report.rangeMoods.length === 0 ? (
                            <p className="text-xs text-[#7A6F61]">ثبتی در این بازه موجود نیست.</p>
                          ) : (
                            <div className="space-y-2">
                              {report.moodDist.map((m) => (
                                <div key={m.id} className="space-y-1">
                                  <div className="flex justify-between text-[11px]">
                                    <span className="font-medium">{m.label}</span>
                                    <span className="text-[#6B6155] tabular-nums">
                                      {toPersianDigits(m.count)} ({toPersianDigits(m.percent)}٪)
                                    </span>
                                  </div>
                                  <div className="h-2 rounded-full bg-[#EFE9DF] overflow-hidden">
                                    <div
                                      className="h-full rounded-full"
                                      style={{width: `${m.percent}%`, backgroundColor: m.color}}
                                    />
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                        <div className="rounded-2xl border border-[#E5DCCD] bg-[#FFFEFC] p-4 space-y-2">
                          <h3 className="text-xs font-bold text-[#2C251C]">محرک‌های پرتکرار</h3>
                          {report.topTriggers.length === 0 ? (
                            <p className="text-xs text-[#7A6F61]">هنوز موضوع محرکی ثبت نشده است.</p>
                          ) : (
                            <ul className="divide-y divide-[#F0E9DE] text-xs">
                              {report.topTriggers.map(([label, count]) => (
                                <li key={label} className="flex justify-between py-1.5 first:pt-0">
                                  <span>{label}</span>
                                  <span className="tabular-nums font-semibold text-[#14534A]">
                                    {toPersianDigits(count)} بار
                                  </span>
                                </li>
                              ))}
                            </ul>
                          )}
                          <p className="text-[11px] text-[#6B6155] pt-1 border-t border-[#F0E9DE] tabular-nums">
                            شکرگزاری: {toPersianDigits(report.rangeGratitude.length)} · یادداشت:{' '}
                            {toPersianDigits(report.rangeDiary.length)}
                            {report.topWeekday ? ` · پرحضورترین روز: ${report.topWeekday[0]}` : ''}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {includeTests && (
                    <div className="report-keep-together space-y-3">
                      <h2 className="text-sm font-bold text-[#1E1B16]">
                        جدول نتایج تست‌های استاندارد روان‌شناسی
                      </h2>
                      {report.displayTests.length === 0 && report.rangeScreenings.length === 0 ? (
                        <p className="text-xs text-[#7A6F61] py-7 text-center rounded-2xl bg-[#F8F5EF] border border-[#E5DCCD]">
                          پس از انجام تست‌های بخش «تست‌ها و تحلیل»، نتایج و زیربخش‌ها اینجا درج می‌شوند.
                        </p>
                      ) : (
                        <div className="overflow-x-auto rounded-2xl border border-[#DED5C7]">
                          <table className="w-full text-right border-collapse text-[11px]">
                            <thead>
                              <tr className="bg-[#F3EEE5] text-[#2C251C] border-b border-[#DED5C7]">
                                <th className="py-2.5 px-3 font-bold">آزمون</th>
                                <th className="py-2.5 px-2 font-bold whitespace-nowrap">تاریخ</th>
                                <th className="py-2.5 px-2 font-bold text-center whitespace-nowrap">امتیاز</th>
                                <th className="py-2.5 px-2.5 font-bold">تفسیر وضعیت</th>
                                <th className="py-2.5 px-3 font-bold">زیربخش‌های کلیدی</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#ECE4D8]">
                              {report.displayTests.slice(0, 8).map((t, idx) => (
                                <tr key={t.id} className={idx % 2 === 1 ? 'bg-[#FCFBF8]' : 'bg-white'}>
                                  <td className="py-2.5 px-3">
                                    <span className="font-bold block">{t.testTitle}</span>
                                    <span className="text-[10px] text-[#7A6F61]">{t.testCode}</span>
                                  </td>
                                  <td className="py-2.5 px-2 text-[#5C5347] whitespace-nowrap tabular-nums">
                                    {formatPersianDate(t.createdAt)}
                                  </td>
                                  <td className="py-2.5 px-2 text-center font-bold text-[#14534A] whitespace-nowrap tabular-nums">
                                    {toPersianDigits(t.totalScore)}/{toPersianDigits(t.maxScore)}
                                  </td>
                                  <td className="py-2.5 px-2.5 font-semibold">
                                    {t.bandLabel}
                                    {t.safetyTriggered && (
                                      <span className="block text-[10px] text-[#9E473C]">نیاز به بررسی ایمن</span>
                                    )}
                                  </td>
                                  <td className="py-2.5 px-3 text-[10px] text-[#5C5347] tabular-nums leading-relaxed">
                                    {t.subscales
                                      .map((s) => `${s.label}: ${toPersianDigits(s.percent)}٪`)
                                      .join(' · ')}
                                  </td>
                                </tr>
                              ))}
                              {report.displayTests.length === 0 &&
                                report.rangeScreenings.map((s, idx) => (
                                  <tr key={s.id} className={idx % 2 === 1 ? 'bg-[#FCFBF8]' : 'bg-white'}>
                                    <td className="py-2.5 px-3 font-bold">{s.type}</td>
                                    <td className="py-2.5 px-2 whitespace-nowrap">{formatPersianDate(s.createdAt)}</td>
                                    <td className="py-2.5 px-2 text-center font-bold text-[#14534A] tabular-nums">
                                      {toPersianDigits(s.score)}/{toPersianDigits(s.maxScore)}
                                    </td>
                                    <td className="py-2.5 px-2.5">{s.severity}</td>
                                    <td className="py-2.5 px-3 text-[#7A6F61]">—</td>
                                  </tr>
                                ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}

                  {renderPageFooterBar(pNum)}
                </div>
              </section>
            );
          })()}

        {/* PAGE 4: Reflections & Counselor Notes */}
        {shouldRenderPage('notes') && (() => {
          const pNum = reportPages.findIndex((p) => p.id === 'notes') + 1;
          return (
            <section
              ref={(el) => {
                pageRefs.current.notes = el;
              }}
              dir="rtl"
              className="report-page-sheet bg-white text-[#1E1B16] border border-[#DDD2C1] rounded-2xl shadow-md overflow-hidden mx-auto max-w-[820px] min-h-[680px] flex flex-col"
            >
              <div className="p-6 sm:p-10 flex flex-col flex-1 gap-6">
                {renderPageHeaderBar(pNum, 'جمع‌بندی، نکات خصوصی و یادداشت مشاوره')}

                {includeCbt && (
                  <div className="report-keep-together space-y-2.5">
                    <h2 className="text-sm font-bold text-[#1E1B16]">
                      گزیده فکرسنج (CBT) و دغدغه‌های فعال
                    </h2>
                    {report.rangeCbt.length === 0 && report.rangeWorries.length === 0 ? (
                      <p className="text-xs text-[#7A6F61]">موردی در این بازه ثبت نشده است.</p>
                    ) : (
                      <div className="space-y-2 text-xs">
                        {report.rangeCbt.slice(0, 4).map((c) => (
                          <div key={c.id} className="p-3.5 rounded-2xl bg-[#F8F5EF] border border-[#E5DCCD] space-y-1">
                            <p className="text-[10px] text-[#7A6F61]">
                              {c.context} · الگوی فکری: {c.pattern}
                            </p>
                            <p className="font-medium">فکر اولیه: «{c.thought}»</p>
                            <p className="text-[#14534A]">نگاه متعادل‌تر: {c.balancedThought}</p>
                          </div>
                        ))}
                        {report.rangeWorries.slice(0, 5).map((w) => (
                          <p key={w.id} className="text-[11px] text-[#4F473E]">
                            • دغدغه ({w.resolved ? 'حل‌شده' : 'در حال پیگیری'}): {w.text}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {includePrivateJournal && (
                  <div className="report-keep-together space-y-2.5">
                    <h2 className="text-sm font-bold text-[#1E1B16]">
                      گزیده یادداشت‌های روزانه و قدردانی
                    </h2>
                    {state.settings.hidePrivateNotes ? (
                      <p className="text-xs text-[#7A6F61]">
                        حالت پنهان‌کردن یادداشت‌های خصوصی فعال است.
                      </p>
                    ) : report.rangeDiary.length === 0 && report.rangeGratitude.length === 0 ? (
                      <p className="text-xs text-[#7A6F61]">یادداشتی در این بازه ثبت نشده است.</p>
                    ) : (
                      <div className="space-y-2 text-xs">
                        {report.rangeDiary.slice(0, 4).map((d) => (
                          <div key={d.id} className="border-b border-[#EFE9DF] pb-2 last:border-b-0">
                            <p className="font-bold">
                              {d.title}{' '}
                              <span className="font-normal text-[#7A6F61]">
                                · {formatPersianDate(d.createdAt)}
                              </span>
                            </p>
                            <p className="text-[11px] text-[#4F473E] leading-relaxed mt-0.5 whitespace-pre-line">
                              {d.body.slice(0, 260)}
                              {d.body.length > 260 ? '…' : ''}
                            </p>
                          </div>
                        ))}
                        {report.rangeGratitude.slice(0, 3).map((g) => (
                          <p key={g.id} className="text-[11px] text-[#14534A]">
                            قدردانی ({formatPersianDate(g.createdAt)}): {g.items.join(' · ')}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="report-keep-together space-y-3">
                  <h2 className="text-sm font-bold text-[#1E1B16]">
                    پیشنهادهایی برای مرور شخصی یا جلسه مشاوره
                  </h2>
                  <ul className="space-y-2 text-xs text-[#3F3931] leading-relaxed bg-[#F8F5EF] border border-[#E5DCCD] rounded-2xl p-4">
                    {report.discussionPrompts.map((p, idx) => (
                      <li key={idx}>• {p}</li>
                    ))}
                  </ul>
                </div>

                <div className="report-keep-together space-y-2 flex-1">
                  <h3 className="text-xs font-bold text-[#2C251C]">
                    یادداشت‌های جلسه مشاوره و تصمیم‌های دوره بعد
                  </h3>
                  <div className="rounded-2xl border border-dashed border-[#CEC2B0] bg-[#FCFBF8] p-5 min-h-[160px] space-y-6">
                    <div className="border-b border-[#EAE2D6]" />
                    <div className="border-b border-[#EAE2D6]" />
                    <div className="border-b border-[#EAE2D6]" />
                    <div className="border-b border-[#EAE2D6]" />
                  </div>
                </div>

                {renderPageFooterBar(pNum)}
              </div>
            </section>
          );
        })()}
      </div>
    </div>
  );
}
