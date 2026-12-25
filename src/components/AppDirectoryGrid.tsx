import {
  ArrowLeft,
  BookOpen,
  Compass,
  Flower2,
  MessageCircleHeart,
  Users,
  Wind,
} from 'lucide-react';
import type {NavTab} from '../types';

interface AppDirectoryGridProps {
  showCulture: boolean;
  showExperts: boolean;
  showStories: boolean;
  onJump: (tab: NavTab, subTab?: string) => void;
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
  links: Array<{label: string; tab: NavTab; sub?: string}>;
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
      title: 'آرامش و بازی‌ها',
      slogan: 'برای وقتی استرس داری یا می‌خواهی نفسی تازه کنی',
      icon: Wind,
      tint: 'hover:border-[#14635C]/50',
      iconTone: 'bg-[#E2F1EE] dark:bg-[#1B332E] text-[#14635C] dark:text-[#78C6B7]',
      primaryTab: 'calm',
      primarySub: 'breath',
      links: [
        {label: 'تنفس و تایمر صوتی', tab: 'calm', sub: 'breath'},
        {label: '۵ بازی آرامش ایرانی', tab: 'calm', sub: 'focus'},
        {label: 'صدای طبیعت و سماور', tab: 'calm', sub: 'sound'},
        {label: 'روش‌های آرام شدن و بدن', tab: 'calm', sub: 'coping'},
        ...(showStories ? [{label: 'داستان‌های خواب', tab: 'calm' as NavTab, sub: 'stories'}] : []),
      ],
    },
    {
      id: 'companion',
      title: 'همراه همدل و گفتگو',
      slogan: 'شنیده شدن بدون قضاوت و جواب‌های محترمانه آماده',
      icon: MessageCircleHeart,
      tint: 'hover:border-[#2E5C8A]/50',
      iconTone: 'bg-[#E8F1FA] dark:bg-[#1A2838] text-[#2E5C8A] dark:text-[#98C2EB]',
      primaryTab: 'companion',
      primarySub: 'chat',
      links: [
        {label: 'درددل و حالت شبانه', tab: 'companion', sub: 'chat'},
        {label: 'الان چیکار کنم؟', tab: 'companion', sub: 'tellme'},
        {label: 'تعارف‌سنج و مرزها', tab: 'companion', sub: 'taarof'},
      ],
    },
    {
      id: 'mood-journal',
      title: 'حال، خواب و نوشتن',
      slogan: 'خلق‌وخو، خواب، نگرانی و فشار مالی را مرتب کن',
      icon: BookOpen,
      tint: 'hover:border-[#B27122]/50',
      iconTone: 'bg-[#FBF2E1] dark:bg-[#2B2316] text-[#9E6A1C] dark:text-[#E3BE7A]',
      primaryTab: 'growth',
      primarySub: 'mood',
      links: [
        {label: 'دماسنج حال و خواب', tab: 'growth', sub: 'mood'},
        {label: 'شکرگزاری روزانه', tab: 'growth', sub: 'gratitude'},
        {label: 'یادداشت روزانه', tab: 'growth', sub: 'journal'},
        {label: 'فکرسنج (CBT)', tab: 'growth', sub: 'cbt'},
        {label: 'صندوقچه نگرانی و مالی', tab: 'growth', sub: 'worry'},
      ],
    },
    {
      id: 'growth-garden',
      title: 'آزمون، مهارت و باغچه',
      slogan: 'خودت را بهتر بشناس و با قدم‌های کوتاه رشد کن',
      icon: Flower2,
      tint: 'hover:border-[#14635C]/50',
      iconTone: 'bg-[#E2F1EE] dark:bg-[#1B332E] text-[#14635C] dark:text-[#78C6B7]',
      primaryTab: 'growth',
      primarySub: 'tests',
      links: [
        {label: 'تست اضطراب و خودشناسی', tab: 'growth', sub: 'tests'},
        {label: 'برنامه ۷ روزه و دوره‌ها', tab: 'growth', sub: 'plans'},
        {label: 'باشگاه مهارت و سوگ', tab: 'growth', sub: 'skills'},
        {label: 'باغچه، نامه تخلیه و آینده', tab: 'growth', sub: 'garden'},
      ],
    },
    ...(showExperts
      ? [
          {
            id: 'experts',
            title: 'روان‌شناسان (مشاوره تخصصی)',
            slogan: 'رزومه، امتیاز، نظرات و رزرو جلسه غیررایگان',
            icon: Users,
            tint: 'hover:border-[#9E6A1C]/50',
            iconTone: 'bg-[#FBF2E1] dark:bg-[#2B2316] text-[#9E6A1C] dark:text-[#E3BE7A]',
            primaryTab: 'growth' as NavTab,
            primarySub: 'experts',
            links: [
              {label: 'رزومه و رزرو مشاور', tab: 'growth' as NavTab, sub: 'experts'},
              {label: 'نکات روابط و سؤال‌ها', tab: 'growth' as NavTab, sub: 'experts'},
            ],
          },
        ]
      : []),
    {
      id: 'culture-manage',
      title: 'فرهنگ، خانواده و تنظیمات',
      slogan: 'آیین‌های ایرانی، پیام‌ها، امنیت و حالت آفلاین',
      icon: Compass,
      tint: 'hover:border-[#8E445A]/50',
      iconTone: 'bg-[#F9EBF0] dark:bg-[#2B1D23] text-[#8E445A] dark:text-[#E29EB2]',
      primaryTab: showCulture ? 'culture' : 'manage',
      primarySub: showCulture ? 'hafez' : 'modules',
      links: [
        ...(showCulture
          ? [
              {label: 'فال حافظ', tab: 'culture' as NavTab, sub: 'hafez'},
              {label: 'استخاره با قرآن', tab: 'culture' as NavTab, sub: 'estekhareh'},
              {label: 'جملات مثبت و نکات', tab: 'culture' as NavTab, sub: 'affirmations'},
              {label: 'سالمندان، کنکور و خانواده', tab: 'culture' as NavTab, sub: 'special'},
              {label: 'پیام‌های آرامش', tab: 'culture' as NavTab, sub: 'messages'},
            ]
          : []),
        {label: 'ایتا، سنسورها و اثر انگشت', tab: 'manage', sub: 'eitaa'},
        {label: 'قفل، بکاپ و تنظیمات', tab: 'manage', sub: 'modules'},
      ],
    },
  ];

  return (
    <section className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-1">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-[var(--ink)]">
            همه‌ی بخش‌های آرامش در یک نگاه
          </h2>
          <p className="text-xs sm:text-sm text-[var(--ink-secondary)] mt-0.5">
            هر چه لازم داری در ۶ دسته‌ی روشن مرتب شده — مستقیم روی بخش مورد نظرت بزن.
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
                      onClick={() => onJump(lk.tab, lk.sub)}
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
