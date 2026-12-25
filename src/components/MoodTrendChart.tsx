import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {MOOD_OPTIONS} from '../data/content';
import {toPersianDigits} from '../lib/storage';
import type {MoodEntry, MoodId} from '../types';

interface MoodTrendChartProps {
  moods: MoodEntry[];
  isDark: boolean;
}

const MOOD_SCORES: Record<MoodId, number> = {
  grateful: 5,
  calm: 4,
  tired: 3,
  numb: 2,
  anxious: 1,
};

const SCORE_LABELS: Record<number, string> = {
  5: 'خوب و شکرگزار',
  4: 'آرام',
  3: 'خسته',
  2: 'بی‌حس',
  1: 'مضطرب',
};

interface DayDatum {
  dateKey: string;
  label: string;
  fullDate: string;
  score: number | null;
  count: number;
  dominantMood: string | null;
}

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function MoodTrendChart({moods, isDark}: MoodTrendChartProps) {
  const today = new Date();
  const days: DayDatum[] = [];

  for (let i = 6; i >= 0; i--) {
    const dt = new Date(today);
    dt.setDate(today.getDate() - i);
    const key = toLocalDateKey(dt);
    const weekday = new Intl.DateTimeFormat('fa-IR', {weekday: 'short'}).format(dt);
    const fullDate = new Intl.DateTimeFormat('fa-IR', {
      weekday: 'long',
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

    if (dayMoods.length === 0) {
      days.push({
        dateKey: key,
        label: i === 0 ? 'امروز' : weekday,
        fullDate,
        score: null,
        count: 0,
        dominantMood: null,
      });
    } else {
      const avg =
        dayMoods.reduce((sum, item) => sum + (MOOD_SCORES[item.mood] ?? 3), 0) /
        dayMoods.length;
      const rounded = Math.round(avg * 10) / 10;

      const freq: Record<string, number> = {};
      dayMoods.forEach((m) => {
        freq[m.mood] = (freq[m.mood] || 0) + 1;
      });
      const topMoodId = Object.entries(freq).sort((a, b) => b[1] - a[1])[0]?.[0] as MoodId;
      const topMoodLabel = MOOD_OPTIONS.find((x) => x.id === topMoodId)?.label || null;

      days.push({
        dateKey: key,
        label: i === 0 ? 'امروز' : weekday,
        fullDate,
        score: rounded,
        count: dayMoods.length,
        dominantMood: topMoodLabel,
      });
    }
  }

  const loggedDays = days.filter((d) => d.score !== null);
  const weekTotal = loggedDays.reduce((s, d) => s + d.count, 0);
  const weekAvg =
    loggedDays.length > 0
      ? Math.round(
          (loggedDays.reduce((s, d) => s + (d.score ?? 0), 0) / loggedDays.length) * 10,
        ) / 10
      : null;

  const strokeColor = isDark ? '#75C2B2' : '#14534A';
  const gridColor = isDark ? '#23332F' : '#E3E9E5';
  const axisTextColor = isDark ? '#8EA19B' : '#5F6E69';

  return (
    <div className="sanctuary-surface rounded-3xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#17211F] dark:text-[#EEF2F0]">
            روند حال‌وهوای ۷ روز گذشته
          </h2>
          <p className="text-xs text-[#6E7D79] dark:text-[#849690] mt-0.5">
            از ۱ (مضطرب) تا ۵ (خوب و شکرگزار) بر اساس ثبت‌های روزانه شما
          </p>
        </div>

        <div className="flex items-center gap-5 text-xs tabular-nums">
          <div>
            <p className="text-[#6E7D79] dark:text-[#849690]">میانگین هفته</p>
            <p className="text-sm font-bold text-[#14534A] dark:text-[#75C2B2] mt-0.5">
              {weekAvg !== null ? `${toPersianDigits(weekAvg)} از ۵` : '—'}
            </p>
          </div>
          <div className="h-7 w-px bg-[#DFE6E1] dark:bg-[#23332F]" />
          <div>
            <p className="text-[#6E7D79] dark:text-[#849690]">تعداد ثبت هفته</p>
            <p className="text-sm font-bold text-[#17211F] dark:text-[#EEF2F0] mt-0.5">
              {toPersianDigits(weekTotal)} مورد
            </p>
          </div>
        </div>
      </div>

      {loggedDays.length === 0 ? (
        <div className="h-56 rounded-2xl bg-[#F4F6F4] dark:bg-[#1B2925] flex flex-col items-center justify-center text-center px-4">
          <p className="text-sm font-medium text-[#17211F] dark:text-[#EEF2F0]">
            هنوز در این هفته حالی ثبت نکرده‌اید
          </p>
          <p className="text-xs text-[#6E7D79] dark:text-[#849690] mt-1">
            با ثبت اولین وضعیت در صفحه «امروز»، نمودار هفتگی شما اینجا رسم می‌شود.
          </p>
        </div>
      ) : (
        <div className="h-64 w-full" dir="ltr">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={days} margin={{top: 12, right: 12, left: -12, bottom: 4}}>
              <defs>
                <linearGradient id="moodGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={strokeColor} stopOpacity={isDark ? 0.34 : 0.24} />
                  <stop offset="95%" stopColor={strokeColor} stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="4 4" stroke={gridColor} vertical={false} />
              <XAxis
                dataKey="label"
                tick={{fill: axisTextColor, fontSize: 12, fontFamily: 'Vazirmatn'}}
                axisLine={{stroke: gridColor}}
                tickLine={false}
              />
              <YAxis
                domain={[1, 5]}
                ticks={[1, 2, 3, 4, 5]}
                tickFormatter={(v) => toPersianDigits(v)}
                tick={{fill: axisTextColor, fontSize: 11, fontFamily: 'Vazirmatn'}}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{stroke: strokeColor, strokeWidth: 1, strokeDasharray: '4 4'}}
                content={({active, payload}) => {
                  if (!active || !payload || !payload.length) return null;
                  const item = payload[0].payload as DayDatum;
                  return (
                    <div
                      dir="rtl"
                      className="rounded-xl border border-[#DFE6E1] dark:border-[#23332F] bg-white dark:bg-[#141F1C] px-3.5 py-2.5 shadow-md text-xs space-y-1"
                    >
                      <p className="font-bold text-[#17211F] dark:text-[#EEF2F0]">
                        {item.fullDate}
                      </p>
                      {item.score !== null ? (
                        <>
                          <p className="text-[#14534A] dark:text-[#75C2B2] tabular-nums">
                            امتیاز میانگین: {toPersianDigits(item.score)} از ۵ (
                            {SCORE_LABELS[Math.round(item.score)] || ''})
                          </p>
                          <p className="text-[#6E7D79] dark:text-[#849690] tabular-nums">
                            حالت غالب: {item.dominantMood} · {toPersianDigits(item.count)} ثبت
                          </p>
                        </>
                      ) : (
                        <p className="text-[#6E7D79] dark:text-[#849690]">ثبتی در این روز نیست</p>
                      )}
                    </div>
                  );
                }}
              />
              <Area
                type="monotone"
                dataKey="score"
                stroke={strokeColor}
                strokeWidth={2.5}
                fill="url(#moodGradient)"
                connectNulls
                dot={{
                  r: 4,
                  fill: isDark ? '#141F1C' : '#FFFFFF',
                  stroke: strokeColor,
                  strokeWidth: 2,
                }}
                activeDot={{
                  r: 6,
                  fill: strokeColor,
                  stroke: isDark ? '#141F1C' : '#FFFFFF',
                  strokeWidth: 2,
                }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
