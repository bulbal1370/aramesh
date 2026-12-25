import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  Compass,
  FlaskConical,
  MessageCircleHeart,
  Stethoscope,
  Wind,
} from 'lucide-react';
import type {NavTab} from '../types';

interface AppDirectoryGridProps {
  showCulture: boolean;
  showExperts: boolean;
  showStories: boolean;
  onJump: (tab: NavTab, subTab?: string, preset?: string) => void;
}

interface DirGroup {
  id: string;
  title: string;
  slogan: string;
  icon: typeof Wind;
  tint: string;
  iconTone: string;
  primaryTab: NavTab;
  primarySub?: string;
  links: Array<{label: string; tab: NavTab; sub?: string; preset?: string}>;
}

export function AppDirectoryGrid({
  showCulture,
  showExperts,
  showStories,
  onJump,
}: AppDirectoryGridProps) {
  const groups: DirGroup[] = [
    {
      id: 'calm',
      title: 'آرامش و ریتم بدن',
      slogan: 'تنفس، صدای طبیعت، بازی‌های آرام و داستان شب',
      icon: Wind,
      tint: 'hover:border-[#14635C]/50',
      iconTone: 'bg-[#E2F1EE] dark:bg-[#1B332E] text-[#14635C] dark:text-[#78C6B7]',
      primaryTab: 'calm',
      primarySub: 'breath',
      links: [
        {label: 'تنفس باکس (مربعی)', tab: 'calm', sub: 'breath', preset: 'box-4444'},
        {label: 'صدای طبیعت', tab: 'calm', sub: 'sound'},
        {label: '۵ بازی آرامش ایرانی', tab: 'calm', sub: 'focus'},
        {label: 'روش‌های آرام شدن بدن', tab: 'calm', sub: 'coping'},
        ...(showStories ? [{label: 'داستان‌های شب', tab: 'calm' as NavTab, sub: 'stories'}] : []),
      ],
    },
    {
      id: 'companion',
      title: 'همراه همدل',
      slogan: 'شنیده شدن بدون قضاوت و تمرین مرزبندی سالم',
      icon: MessageCircleHeart,
      tint: 'hover:border-[#2E5C8A]/50',
      iconTone: 'bg-[#E8F1FA] dark:bg-[#1A2838] text-[#2E5C8A] dark:text-[#98C2EB]',
      primaryTab: 'companion',
      primarySub: 'chat',
      links: [
        {label: 'گفتگو با همراه', tab: 'companion', sub: 'chat'},
        {label: 'الان چیکار کنم؟', tab: 'companion', sub: 'tellme'},
        {label: 'تعارف‌سنج و مرزها', tab: 'companion', sub: 'taarof'},
        {label: 'ظاهر صفحه همراه', tab: 'companion', sub: 'settings'},
      ],
    },
    {
      id: 'mood-report',
      title: 'حال، خواب و گزارش PDF',
      slogan: 'پایش علمی روند خلق‌و‌خو و کیفیت استراحت',
      icon: BarChart3,
      tint: 'hover:border-[#14635C]/50',
      iconTone: 'bg-[#E2F1EE] dark:bg-[#1B332E] text-[#14534A] dark:text-[#78C6B7]',
      primaryTab: 'growth',
      primarySub: 'mood',
      links: [
        {label: 'نمودار حال روزانه', tab: 'growth', sub: 'mood'},
        {label: 'نمودار کیفیت خواب', tab: 'growth', sub: 'sleep'},
        {label: 'گزارش ماهانه PDF', tab: 'growth', sub: 'report'},
      ],
    },
    {
      id: 'writing-mind',
      title: 'نوشتن و ذهن‌آگاهی',
      slogan: 'دفترچه، شکرگزاری، صندوقچه نگرانی و فکرسنج',
      icon: BookOpen,
      tint: 'hover:border-[#B27122]/50',
      iconTone: 'bg-[#FBF2E1] dark:bg-[#2B2316] text-[#9E6A1C] dark:text-[#E3BE7A]',
      primaryTab: 'growth',
      primarySub: 'journal',
      links: [
        {label: 'دفترچه یادداشت', tab: 'growth', sub: 'journal'},
        {label: 'شکرگزاری روزانه', tab: 'growth', sub: 'gratitude'},
        {label: 'نامه به آینده', tab: 'growth', sub: 'letters'},
        {label: 'صندوقچه نگرانی', tab: 'growth', sub: 'worry'},
        {label: 'فکرسنج (CBT)', tab: 'growth', sub: 'cbt'},
      ],
    },
    {
      id: 'tests-experts',
      title: showExperts ? 'آزمون‌ها، برنامه و مشاوران' : 'آزمون‌ها و برنامه‌ها',
      slogan: 'شناخت دقیق‌تر خودت و دریافت همراهی تخصصی',
      icon: showExperts ? Stethoscope : FlaskConical,
      tint: 'hover:border-[#9E6A1C]/50',
      iconTone: 'bg-[#FBF2E1] dark:bg-[#2B2316] text-[#9E6A1C] dark:text-[#E3BE7A]',
      primaryTab: 'growth',
      primarySub: 'tests',
      links: [
        {label: 'آزمون‌های روان‌شناسی', tab: 'growth', sub: 'tests'},
        {label: 'برنامه ۷ روزه', tab: 'growth', sub: 'plans'},
        {label: 'باشگاه مهارت', tab: 'growth', sub: 'skills'},
        ...(showExperts ? [{label: 'مشاوران و رزرو', tab: 'growth' as NavTab, sub: 'experts'}] : []),
        {label: 'راهنمای روابط', tab: 'growth', sub: 'guides'},
      ],
    },
    {
      id: 'culture-manage',
      title: 'الهام، معنویت و تنظیمات',
      slogan: 'استخاره، فال حافظ، یادآورها و امنیت داده‌ها',
      icon: Compass,
      tint: 'hover:border-[#8E445A]/50',
      iconTone: 'bg-[#F9EBF0] dark:bg-[#2B1D23] text-[#8E445A] dark:text-[#E29EB2]',
      primaryTab: showCulture ? 'culture' : 'manage',
      primarySub: showCulture ? 'estekhareh' : 'reminders',
      links: [
        ...(showCulture
          ? [
              {label: 'استخاره با قرآن', tab: 'culture' as NavTab, sub: 'estekhareh'},
              {label: 'فال حافظ', tab: 'culture' as NavTab, sub: 'hafez'},
              {label: 'جملات مثبت', tab: 'culture' as NavTab, sub: 'affirmations'},
              {label: 'خانواده و خاطره', tab: 'culture' as NavTab, sub: 'special'},
            ]
          : []),
        {label: 'یادآورهای روزانه', tab: 'manage', sub: 'reminders'},
        {label: 'متن درشت و امنیت', tab: 'manage', sub: 'modules'},
      ],
    },
  ];

  return (
    <section className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-1">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-[var(--ink)]">
            همه‌ی بخش‌های آرامش در ۶ دسته‌ی روشن
          </h2>
          <p className="text-xs sm:text-sm text-[var(--ink-secondary)] mt-0.5">
            هر موضوع در جای خودش قرار گرفته تا بدون سردرگمی به بخش مورد نظرت برسی.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {groups.map((g) => {
          const Icon = g.icon;
          return (
            <div
              key={g.id}
              className={`sanctuary-surface rounded-3xl p-5 flex flex-col justify-between gap-4 transition-colors ${g.tint}`}
            >
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => onJump(g.primaryTab, g.primarySub)}
                  className="w-full text-right flex items-start justify-between gap-3 cursor-pointer group"
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${g.iconTone}`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <div>
                      <h3 className="text-sm sm:text-base font-bold text-[var(--ink)] group-hover:text-[#14635C] dark:group-hover:text-[#78C6B7] transition-colors">
                        {g.title}
                      </h3>
                      <p className="text-xs text-[var(--ink-muted)] mt-0.5 leading-relaxed">
                        {g.slogan}
                      </p>
                    </div>
                  </div>
                  <ArrowLeft className="h-4 w-4 text-[var(--ink-muted)] shrink-0 mt-1" />
                </button>

                <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[var(--border)]">
                  {g.links.map((lk) => (
                    <button
                      key={`${g.id}_${lk.label}`}
                      type="button"
                      onClick={() => onJump(lk.tab, lk.sub, lk.preset)}
                      className="min-h-[34px] px-2.5 rounded-lg bg-[#F2EBE0]/75 dark:bg-[#202D2A] text-[11px] font-semibold text-[var(--ink-secondary)] hover:text-[#14635C] dark:hover:text-[#78C6B7] hover:bg-[#E2F1EE] dark:hover:bg-[#1B332E] cursor-pointer transition-colors whitespace-nowrap"
                    >
                      {lk.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
