import {useMemo, useState} from 'react';
import {
  Bar,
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
import {toPersianDigits} from '../lib/storage';
import type {SleepEntry} from '../types';

export type SleepChartRange = 'week' | 'month';

interface SleepQualityChartProps {
  sleep: SleepEntry[];
  isDark: boolean;
  initialRange?: SleepChartRange;
  onOpenLog?: () => void;
}

interface SleepDatum {
  dateKey: string;
  label: string;
  fullDate: string;
  sleepHours: number | null;
  quality: number | null;
  count: number;
}

const QUALITY_LABELS: Record<number, string> = {
  5: 'عمیق و بسیار آرام',
  4: 'خوب و آرام',
  3: 'معمولی',
  2: 'سبک و ناآرام',
  1: 'کم‌استراحت و خسته',
};

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatQualityHint(avgQuality: number | null): string {
  if (avgQuality === null) return '';
  if (avgQuality >= 4.2) return 'عمیق و آرام';
  if (avgQuality >= 3.4) return 'خوب و متعادل';
  if (avgQuality >= 2.5) return 'نیازمند استراحت بیشتر';
  return 'خوب است به خوابت بیشتر برسی';
}

function buildSleepInsight(
  range: SleepChartRange,
  avgHours: number | null,
  avgQuality: number | null,
  loggedCount: number,
): string | null {
  if (loggedCount === 0 || avgHours === null || avgQuality === null) return null;
  const periodLabel = range === 'week' ? 'هفته گذشته' : '۳۰ روز اخیر';
  if (avgHours >= 7 && avgHours <= 9 && avgQuality >= 3.8) {
    return `در ${periodLabel} خواب تو هم از نظر مدت و هم از نظر کیفیت در محدوده آرام و متعادلی بوده است؛ همین ریتم مهربان را حفظ کن.`;
  }
  if (avgHours < 6.5) {
    return `میانگین خواب تو در ${periodLabel} کمتر از ۷ ساعت است؛ حتی نیم ساعت زودتر آرام گرفتن قبل از خواب می‌تواند خستگی روزت را سبک‌تر کند.`;
  }
  if (avgQuality < 3) {
    return `مدت خواب ثبت‌شده بد نیست، اما کیفیت استراحت پایین‌تر بوده؛ دوری کوتاه از گوشی یا گوش دادن به صدای آرام قبل از خواب می‌تواند کمک‌کننده باشد.`;
  }
  return `با ادامه ثبت شب‌ها در ${periodLabel}، الگوی واقعی میان ساعت خواب و حس شادابی روزت روشن‌تر دیده می‌شود.`;
}

export function SleepQualityChart({
  sleep,
  isDark,
  initialRange = 'week',
  onOpenLog,
}: SleepQualityChartProps) {
  const [range, setRange] = useState<SleepChartRange>(initialRange);

  const {rows, avgHours, avgQuality, loggedCount, totalDays} = useMemo(() => {
    const dayCount = range === 'week' ? 7 : 30;
    const today = new Date();
    const weekdayFmt = new Intl.DateTimeFormat('fa-IR', {weekday: 'short'});
    const dayNumFmt = new Intl.DateTimeFormat('fa-IR', {day: 'numeric'});
    const fullDateFmt = new Intl.DateTimeFormat('fa-IR', {
      weekday: range === 'week' ? 'long' : undefined,
      day: 'numeric',
      month: 'long',
    });

    const byDate = new Map<string, SleepEntry[]>();
    sleep.forEach((entry) => {
      let key = entry.date;
      if (!key) {
        try {
          key = toLocalDateKey(new Date(entry.createdAt));
        } catch {
          return;
        }
      }
      const list = byDate.get(key) || [];
      list.push(entry);
      byDate.set(key, list);

      try {
        const createdKey = toLocalDateKey(new Date(entry.createdAt));
        if (createdKey !== key) {
          const createdList = byDate.get(createdKey) || [];
          if (!createdList.some((x) => x.id === entry.id)) {
            createdList.push(entry);
            byDate.set(createdKey, createdList);
          }
        }
      } catch {
        // ignore invalid createdAt timestamps
      }
    });

    const built: SleepDatum[] = [];
    for (let i = dayCount - 1; i >= 0; i--) {
      const dt = new Date(today);
      dt.setDate(today.getDate() - i);
      const key = toLocalDateKey(dt);
      const items = byDate.get(key) || [];

      const avgDayHours =
        items.length > 0
          ? Math.round((items.reduce((sum, x) => sum + x.durationHours, 0) / items.length) * 10) /
            10
          : null;
      const avgDayQuality =
        items.length > 0
          ? Math.round((items.reduce((sum, x) => sum + x.quality, 0) / items.length) * 10) / 10
          : null;

      built.push({
        dateKey: key,
        label: range === 'week' ? (i === 0 ? 'امروز' : weekdayFmt.format(dt)) : dayNumFmt.format(dt),
        fullDate: fullDateFmt.format(dt),
        sleepHours: avgDayHours,
        quality: avgDayQuality,
        count: items.length,
      });
    }

    const withData = built.filter((r) => r.sleepHours !== null && r.quality !== null);
    const periodAvgHours =
      withData.length > 0
        ? Math.round(
            (withData.reduce((sum, r) => sum + (r.sleepHours ?? 0), 0) / withData.length) * 10,
          ) / 10
        : null;
    const periodAvgQuality =
      withData.length > 0
        ? Math.round(
            (withData.reduce((sum, r) => sum + (r.quality ?? 0), 0) / withData.length) * 10,
          ) / 10
        : null;

    return {
      rows: built,
      avgHours: periodAvgHours,
      avgQuality: periodAvgQuality,
      loggedCount: withData.length,
      totalDays: dayCount,
    };
  }, [sleep, range]);

  const hoursBarColor = isDark ? '#5A89A6' : '#6A98B5';
  const qualityLineColor = isDark ? '#75C2B2' : '#14534A';
  const refLineColor = isDark ? '#4F6761' : '#B9C7C1';
  const gridColor = isDark ? '#23332F' : '#E3E9E5';
  const axisTextColor = isDark ? '#8EA19B' : '#5F6E69';

  const insight = buildSleepInsight(range, avgHours, avgQuality, loggedCount);
  const qualityHint = formatQualityHint(avgQuality);

  return (
    <section
      aria-label="نمودار میانگین ساعت خواب و کیفیت استراحت"
      className="sanctuary-surface rounded-3xl p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-base font-bold text-[#17211F] dark:text-[#EEF2F0]">
            میانگین ساعت خواب و کیفیت استراحت
          </h2>
          <p className="text-xs text-[#6E7D79] dark:text-[#849690]">
            {range === 'week'
              ? 'روند ۷ روز گذشته · خط‌چین افقی معادل ۷٫۵ ساعت خواب متعادل است'
              : 'روند ۳۰ روز گذشته · خط‌چین افقی معادل ۷٫۵ ساعت خواب متعادل است'}
          </p>
        </div>

        <div
          role="group"
          aria-label="فیلتر بازه زمانی نمودار خواب"
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F0E9DE] dark:bg-[#1B2623] shrink-0 self-start"
        >
          <button
            type="button"
            onClick={() => setRange('week')}
            aria-pressed={range === 'week'}
            className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              range === 'week'
                ? 'bg-white dark:bg-[#273631] text-[#14534A] dark:text-[#8FD2C4] shadow-sm'
                : 'text-[#5C5347] dark:text-[#A4B3AE] hover:text-[#17211F] dark:hover:text-[#EEF2F0]'
            }`}
          >
            هفتگی (۷ روز)
          </button>
          <button
            type="button"
            onClick={() => setRange('month')}
            aria-pressed={range === 'month'}
            className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              range === 'month'
                ? 'bg-white dark:bg-[#273631] text-[#14534A] dark:text-[#8FD2C4] shadow-sm'
                : 'text-[#5C5347] dark:text-[#A4B3AE] hover:text-[#17211F] dark:hover:text-[#EEF2F0]'
            }`}
          >
            ماهانه (۳۰ روز)
          </button>
        </div>
      </div>

      {/* Calm unboxed summary strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 py-3 border-y border-[#E4DACA] dark:border-[#2A3B37]">
        <div className="space-y-0.5">
          <p className="text-xs text-[#6E7D79] dark:text-[#8E9F99]">میانگین ساعت خواب</p>
          <p className="text-lg font-bold text-[#2E5C8A] dark:text-[#8EC0EE] tabular-nums">
            {avgHours !== null ? `${toPersianDigits(avgHours)} ساعت` : '—'}
          </p>
        </div>
        <div className="space-y-0.5">
          <p className="text-xs text-[#6E7D79] dark:text-[#8E9F99]">میانگین کیفیت استراحت</p>
          <p className="text-lg font-bold text-[#14534A] dark:text-[#75C2B2] tabular-nums">
            {avgQuality !== null ? (
              <>
                {toPersianDigits(avgQuality)} از ۵
                {qualityHint ? (
                  <span className="text-xs font-normal text-[#6E7D79] dark:text-[#8E9F99]">
                    {' '}· {qualityHint}
                  </span>
                ) : null}
              </>
            ) : (
              '—'
            )}
          </p>
        </div>
        <div className="space-y-0.5">
          <p className="text-xs text-[#6E7D79] dark:text-[#8E9F99]">شب‌های ثبت‌شده</p>
          <p className="text-lg font-bold text-[#17211F] dark:text-[#EEF2F0] tabular-nums">
            {toPersianDigits(loggedCount)} از {toPersianDigits(totalDays)} شب
          </p>
        </div>
      </div>

      {loggedCount === 0 ? (
        <div className="h-60 rounded-2xl bg-[#F4F6F4] dark:bg-[#1B2925] flex flex-col items-center justify-center text-center px-5 gap-3">
          <div className="space-y-1 max-w-sm">
            <p className="text-sm font-medium text-[#17211F] dark:text-[#EEF2F0]">
              {range === 'week'
                ? 'در ۷ روز گذشته هنوز خوابی ثبت نشده است'
                : 'در ۳۰ روز گذشته هنوز خوابی ثبت نشده است'}
            </p>
            <p className="text-xs text-[#6E7D79] dark:text-[#849690] leading-relaxed">
              هر وقت خواب دیشبت را ثبت کنی، میانگین ساعت خواب و کیفیت استراحتت به‌صورت خودکار اینجا رسم می‌شود.
            </p>
          </div>
          {onOpenLog && (
            <button
              type="button"
              onClick={onOpenLog}
              className="min-h-[44px] px-5 rounded-xl bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1412] text-xs font-semibold cursor-pointer transition-colors hover:opacity-95 whitespace-nowrap"
            >
              ثبت خواب دیشب
            </button>
          )}
        </div>
      ) : (
        <div className="h-72 w-full" dir="ltr">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={rows} margin={{top: 14, right: 6, left: -10, bottom: 4}}>
              <CartesianGrid strokeDasharray="4 4" stroke={gridColor} vertical={false} />
              <XAxis
                dataKey="label"
                interval={range === 'week' ? 0 : 2}
                tick={{fill: axisTextColor, fontSize: 11, fontFamily: 'Vazirmatn'}}
                axisLine={{stroke: gridColor}}
                tickLine={false}
              />
              <YAxis
                yAxisId="hours"
                orientation="left"
                domain={[0, 12]}
                ticks={[0, 3, 6, 9, 12]}
                tickFormatter={(v) => `${toPersianDigits(v)}h`}
                tick={{fill: axisTextColor, fontSize: 11, fontFamily: 'Vazirmatn'}}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                yAxisId="quality"
                orientation="right"
                domain={[1, 5]}
                ticks={[1, 2, 3, 4, 5]}
                tickFormatter={(v) => toPersianDigits(v)}
                tick={{fill: qualityLineColor, fontSize: 11, fontFamily: 'Vazirmatn'}}
                axisLine={false}
                tickLine={false}
              />
              <ReferenceLine
                yAxisId="hours"
                y={7.5}
                stroke={refLineColor}
                strokeDasharray="5 5"
                strokeWidth={1.25}
              />
              <Tooltip
                cursor={{fill: isDark ? 'rgba(117, 194, 178, 0.08)' : 'rgba(20, 83, 74, 0.05)'}}
                content={({active, payload}) => {
                  if (!active || !payload || !payload.length) return null;
                  const row = payload[0].payload as SleepDatum;
                  return (
                    <div
                      dir="rtl"
                      className="rounded-xl border border-[#DFE6E1] dark:border-[#23332F] bg-white dark:bg-[#141F1C] px-3.5 py-2.5 shadow-md text-xs space-y-1"
                    >
                      <p className="font-bold text-[#17211F] dark:text-[#EEF2F0]">
                        {row.fullDate}
                      </p>
                      {row.sleepHours !== null && row.quality !== null ? (
                        <>
                          <p className="text-[#2E5C8A] dark:text-[#8EC0EE] tabular-nums">
                            میانگین خواب: {toPersianDigits(row.sleepHours)} ساعت
                          </p>
                          <p className="text-[#14534A] dark:text-[#75C2B2] tabular-nums">
                            کیفیت استراحت: {toPersianDigits(row.quality)} از ۵ (
                            {QUALITY_LABELS[Math.round(row.quality)] || ''})
                          </p>
                          {row.count > 1 && (
                            <p className="text-[#6E7D79] dark:text-[#849690] tabular-nums">
                              بر اساس {toPersianDigits(row.count)} ثبت در این روز
                            </p>
                          )}
                        </>
                      ) : (
                        <p className="text-[#6E7D79] dark:text-[#849690]">
                          خوابی برای این شب ثبت نشده است
                        </p>
                      )}
                    </div>
                  );
                }}
              />
              <Legend
                wrapperStyle={{fontSize: 12, fontFamily: 'Vazirmatn', paddingTop: 10}}
                formatter={(val) =>
                  val === 'sleepHours'
                    ? 'میانگین ساعت خواب (ستون)'
                    : 'کیفیت استراحت از ۵ (خط)'
                }
              />
              <Bar
                yAxisId="hours"
                dataKey="sleepHours"
                fill={hoursBarColor}
                radius={[8, 8, 0, 0]}
                maxBarSize={range === 'week' ? 36 : 14}
              />
              <Line
                yAxisId="quality"
                type="monotone"
                dataKey="quality"
                stroke={qualityLineColor}
                strokeWidth={2.5}
                connectNulls
                dot={{
                  r: range === 'week' ? 4 : 3,
                  fill: isDark ? '#141F1C' : '#FFFFFF',
                  stroke: qualityLineColor,
                  strokeWidth: 2,
                }}
                activeDot={{
                  r: 6,
                  fill: qualityLineColor,
                  stroke: isDark ? '#141F1C' : '#FFFFFF',
                  strokeWidth: 2,
                }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}

      {insight && (
        <p className="font-companion-soft text-[15px] text-[#5B5043] dark:text-[#C2CEC9] leading-[1.85] pt-1 border-t border-[#ECE3D5] dark:border-[#263530]">
          {insight}
        </p>
      )}
    </section>
  );
}
