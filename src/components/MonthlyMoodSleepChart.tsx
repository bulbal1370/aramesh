import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {toPersianDigits} from '../lib/storage';
import type {MoodEntry, MoodId, SleepEntry} from '../types';

interface MonthlyMoodSleepChartProps {
  moods: MoodEntry[];
  sleep: SleepEntry[];
  isDark: boolean;
}

const MOOD_SCORES: Record<MoodId, number> = {
  grateful: 5,
  calm: 4,
  tired: 3,
  numb: 2,
  anxious: 1,
};

interface MonthlyDatum {
  dateKey: string;
  label: string;
  fullDate: string;
  sleepHours: number | null;
  moodScore: number | null;
  moodCount: number;
}

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function MonthlyMoodSleepChart({
  moods,
  sleep,
  isDark,
}: MonthlyMoodSleepChartProps) {
  const today = new Date();
  const rows: MonthlyDatum[] = [];

  for (let i = 29; i >= 0; i--) {
    const dt = new Date(today);
    dt.setDate(today.getDate() - i);
    const key = toLocalDateKey(dt);
    const dayNum = new Intl.DateTimeFormat('fa-IR', {day: 'numeric'}).format(dt);
    const fullDate = new Intl.DateTimeFormat('fa-IR', {
      day: 'numeric',
      month: 'long',
    }).format(dt);

    const dayMoods = moods.filter((m) => {
      try {
        return toLocalDateKey(new Date(m.createdAt)) === key;
      } catch {
        return false;
      }
    });

    const daySleep = sleep.filter((s) => {
      if (s.date === key) return true;
      try {
        return toLocalDateKey(new Date(s.createdAt)) === key;
      } catch {
        return false;
      }
    });

    const avgMood =
      dayMoods.length > 0
        ? Math.round(
            (dayMoods.reduce((sum, m) => sum + (MOOD_SCORES[m.mood] ?? 3), 0) /
              dayMoods.length) *
              10,
          ) / 10
        : null;

    const avgSleep =
      daySleep.length > 0
        ? Math.round(
            (daySleep.reduce((sum, s) => sum + s.durationHours, 0) / daySleep.length) * 10,
          ) / 10
        : null;

    rows.push({
      dateKey: key,
      label: dayNum,
      fullDate,
      sleepHours: avgSleep,
      moodScore: avgMood,
      moodCount: dayMoods.length,
    });
  }

  const sleepDays = rows.filter((r) => r.sleepHours !== null);
  const moodDays = rows.filter((r) => r.moodScore !== null);

  const avgMonthSleep =
    sleepDays.length > 0
      ? Math.round(
          (sleepDays.reduce((s, r) => s + (r.sleepHours ?? 0), 0) / sleepDays.length) * 10,
        ) / 10
      : null;

  const avgMonthMood =
    moodDays.length > 0
      ? Math.round(
          (moodDays.reduce((s, r) => s + (r.moodScore ?? 0), 0) / moodDays.length) * 10,
        ) / 10
      : null;

  const lineColor = isDark ? '#75C2B2' : '#0F6B5C';
  const barColor = isDark ? '#547D8C' : '#94B8C4';
  const gridColor = isDark ? '#23332F' : '#E3E9E5';
  const textColor = isDark ? '#8EA19B' : '#5F6E69';

  const hasData = sleepDays.length > 0 || moodDays.length > 0;

  return (
    <div className="sanctuary-surface rounded-3xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#17211F] dark:text-[#EEF2F0]">
            مقایسه حال‌وهوا و خواب در ۳۰ روز گذشته
          </h2>
          <p className="text-xs text-[#6E7D79] dark:text-[#849690] mt-0.5">
            ببین در روزهایی که خواب بهتری داشتی، حالت چطور تغییر کرده است
          </p>
        </div>

        <div className="flex items-center gap-5 text-xs tabular-nums">
          <div>
            <p className="text-[#6E7D79] dark:text-[#849690]">میانگین خواب ماه</p>
            <p className="text-sm font-bold text-[#356270] dark:text-[#9AC2CD] mt-0.5">
              {avgMonthSleep !== null ? `${toPersianDigits(avgMonthSleep)} ساعت` : '—'}
            </p>
          </div>
          <div className="h-7 w-px bg-[#DFE6E1] dark:bg-[#23332F]" />
          <div>
            <p className="text-[#6E7D79] dark:text-[#849690]">میانگین حال ماه</p>
            <p className="text-sm font-bold text-[#0F6B5C] dark:text-[#75C2B2] mt-0.5">
              {avgMonthMood !== null ? `${toPersianDigits(avgMonthMood)} از ۵` : '—'}
            </p>
          </div>
        </div>
      </div>

      {!hasData ? (
        <div className="h-60 rounded-2xl bg-[#F4F6F4] dark:bg-[#1B2925] flex flex-col items-center justify-center text-center px-4">
          <p className="text-sm font-medium text-[#17211F] dark:text-[#EEF2F0]">
            هنوز اطلاعات کافی برای نمودار ماهانه ثبت نشده است
          </p>
          <p className="text-xs text-[#6E7D79] dark:text-[#849690] mt-1">
            با ثبت ساعت خواب در پایین همین صفحه و ثبت حالت در صفحه «خانه»، مقایسه این دو اینجا نمایش داده می‌شود.
          </p>
        </div>
      ) : (
        <div className="h-72 w-full" dir="ltr">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={rows} margin={{top: 12, right: 6, left: -12, bottom: 4}}>
              <CartesianGrid strokeDasharray="4 4" stroke={gridColor} vertical={false} />
              <XAxis
                dataKey="label"
                interval={2}
                tick={{fill: textColor, fontSize: 11, fontFamily: 'Vazirmatn'}}
                axisLine={{stroke: gridColor}}
                tickLine={false}
              />
              <YAxis
                yAxisId="sleep"
                orientation="left"
                domain={[0, 12]}
                ticks={[0, 4, 8, 12]}
                tickFormatter={(v) => `${toPersianDigits(v)}h`}
                tick={{fill: textColor, fontSize: 11, fontFamily: 'Vazirmatn'}}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                yAxisId="mood"
                orientation="right"
                domain={[1, 5]}
                ticks={[1, 2, 3, 4, 5]}
                tickFormatter={(v) => toPersianDigits(v)}
                tick={{fill: lineColor, fontSize: 11, fontFamily: 'Vazirmatn'}}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                content={({active, payload}) => {
                  if (!active || !payload || !payload.length) return null;
                  const row = payload[0].payload as MonthlyDatum;
                  return (
                    <div
                      dir="rtl"
                      className="rounded-xl border border-[#DFE6E1] dark:border-[#23332F] bg-white dark:bg-[#141F1C] px-3.5 py-2.5 shadow-md text-xs space-y-1"
                    >
                      <p className="font-bold text-[#17211F] dark:text-[#EEF2F0]">
                        {row.fullDate}
                      </p>
                      <p className="text-[#356270] dark:text-[#9AC2CD] tabular-nums">
                        خواب:{' '}
                        {row.sleepHours !== null
                          ? `${toPersianDigits(row.sleepHours)} ساعت`
                          : 'ثبت نشده'}
                      </p>
                      <p className="text-[#0F6B5C] dark:text-[#75C2B2] tabular-nums">
                        حال‌وهوا:{' '}
                        {row.moodScore !== null
                          ? `${toPersianDigits(row.moodScore)} از ۵ (${toPersianDigits(row.moodCount)} ثبت)`
                          : 'ثبت نشده'}
                      </p>
                    </div>
                  );
                }}
              />
              <Legend
                wrapperStyle={{fontSize: 12, fontFamily: 'Vazirmatn', paddingTop: 8}}
                formatter={(val) =>
                  val === 'sleepHours' ? 'ساعت خواب (ستون)' : 'امتیاز حال‌وهوا از ۵ (خط)'
                }
              />
              <Bar
                yAxisId="sleep"
                dataKey="sleepHours"
                fill={barColor}
                radius={[6, 6, 0, 0]}
                maxBarSize={14}
              />
              <Line
                yAxisId="mood"
                type="monotone"
                dataKey="moodScore"
                stroke={lineColor}
                strokeWidth={2.5}
                connectNulls
                dot={{r: 3, fill: lineColor, strokeWidth: 0}}
                activeDot={{r: 5, fill: lineColor}}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
