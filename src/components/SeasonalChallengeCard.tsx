import {ArrowLeft, CalendarHeart, CheckCircle2} from 'lucide-react';
import {toPersianDigits} from '../lib/storage';
import type {AppState, NavTab} from '../types';

interface SeasonalChallengeCardProps {
  state: AppState;
  onJump: (tab: NavTab, subTab?: string) => void;
}

function getCurrentSeasonChallenge(): {
  title: string;
  subtitle: string;
  seasonTone: string;
  accentText: string;
  barColor: string;
  goal: number;
} {
  const month = new Date().getMonth() + 1;
  if (month === 12 || month <= 2) {
    return {
      title: 'رویداد فصلی: شب‌های گرم زمستان',
      subtitle: '۷ تمرین کوچک تنفس، ثبت حال، بازی آرام یا خواب برای روشن نگه داشتن چراغ آرامشت.',
      seasonTone: 'bg-[#E8F1FA] dark:bg-[#162330] border-[#C7DCF0] dark:border-[#263C52]',
      accentText: 'text-[#24537F] dark:text-[#8BBCE8]',
      barColor: 'bg-[#2E6FA8] dark:bg-[#82B4E5]',
      goal: 7,
    };
  }
  if (month >= 3 && month <= 5) {
    return {
      title: 'رویداد فصلی: شکوفه‌های بهار و شروعی تازه',
      subtitle: '۷ لحظه‌ی آرامش، آبیاری گیاه، قدردانی یا ثبت حال برای تازه‌کردن ذهن.',
      seasonTone: 'bg-[#E2F1EE] dark:bg-[#142A26] border-[#C2E2DB] dark:border-[#244841]',
      accentText: 'text-[#14635C] dark:text-[#78C6B7]',
      barColor: 'bg-[#14635C] dark:bg-[#78C6B7]',
      goal: 7,
    };
  }
  if (month >= 6 && month <= 8) {
    return {
      title: 'رویداد فصلی: سکوت خنک غروب تابستان',
      subtitle: '۷ وقفه‌ی کوتاه روزانه دور از شتاب و خبرهای تند.',
      seasonTone: 'bg-[#FBF2E1] dark:bg-[#2B2316] border-[#EAD6B0] dark:border-[#493A21]',
      accentText: 'text-[#9E6A1C] dark:text-[#E3BE7A]',
      barColor: 'bg-[#B27122] dark:bg-[#E5B873]',
      goal: 7,
    };
  }
  return {
    title: 'رویداد فصلی: پاییز و آیین چای عصر',
    subtitle: '۷ یادداشت آرام، داستان شبانه، چیدن سفره یا تنفس ملایم برای همراهی با تو.',
    seasonTone: 'bg-[#F9EBF0] dark:bg-[#2B1D23] border-[#EBCBD6] dark:border-[#4B2F3B]',
    accentText: 'text-[#8E445A] dark:text-[#E29EB2]',
    barColor: 'bg-[#8E445A] dark:bg-[#E29EB2]',
    goal: 7,
  };
}

export function SeasonalChallengeCard({state, onJump}: SeasonalChallengeCardProps) {
  const challenge = getCurrentSeasonChallenge();
  const cozyCount =
    (state.cozyGames.sparrowPets > 0 ? 1 : 0) +
    (state.cozyGames.plantWaterCount > 0 ? 1 : 0) +
    (state.cozyGames.eggsCollected > 0 ? 1 : 0) +
    (state.cozyGames.breakfastsMade > 0 ? 1 : 0) +
    ((state.cozyGames.pondFeeds || 0) > 0 ? 1 : 0);

  const progress = Math.min(
    challenge.goal,
    state.moods.length +
      state.breathingSessions +
      state.gratitude.length +
      state.diary.length +
      state.screenings.length +
      cozyCount,
  );
  const completed = progress >= challenge.goal;
  const pct = Math.round((progress / challenge.goal) * 100);

  return (
    <section className={`rounded-3xl border p-5 sm:p-6 space-y-3.5 ${challenge.seasonTone}`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className={`mt-0.5 shrink-0 ${challenge.accentText}`}>
            {completed ? (
              <CheckCircle2 className="h-5 w-5" />
            ) : (
              <CalendarHeart className="h-5 w-5" />
            )}
          </span>
          <div>
            <h2 className={`text-sm sm:text-base font-bold ${challenge.accentText}`}>
              {challenge.title}
            </h2>
            <p className="text-xs sm:text-sm text-[#4A4339] dark:text-[#C5CFCB] mt-0.5 leading-relaxed">
              {completed
                ? 'آفرین! چالش این فصلت کامل شد و چراغ آرامشت روشن است.'
                : challenge.subtitle}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onJump('calm', 'focus')}
          className="min-h-[40px] px-4 inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/85 dark:bg-black/25 text-xs font-bold text-[#221F1A] dark:text-[#F4EFE6] cursor-pointer whitespace-nowrap shrink-0"
        >
          <span>ادامه با بازی آرام</span>
          <ArrowLeft className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs text-[#5C5347] dark:text-[#B6C2BC] tabular-nums">
          <span>
            پیشرفت فصل: {toPersianDigits(progress)} از {toPersianDigits(challenge.goal)}
          </span>
          <span>{toPersianDigits(pct)}٪</span>
        </div>
        <div className="h-2.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${challenge.barColor}`}
            style={{width: `${pct}%`}}
          />
        </div>
      </div>
    </section>
  );
}
