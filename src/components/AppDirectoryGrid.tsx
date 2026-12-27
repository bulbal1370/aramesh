import {useState} from 'react';
import {
  ArrowLeft,
  BookOpen,
  Compass,
  FlaskConical,
  MessageCircleHeart,
  PlayCircle,
  SlidersHorizontal,
  Waves,
  Wind,
} from 'lucide-react';
import courtyardHeroImg from '../assets/images/real_iran_courtyard_hero_1798297775815.jpg';
import gardenPondImg from '../assets/images/real_iran_garden_pond_1798297778671.jpg';
import teaNookImg from '../assets/images/real_iran_tea_nook_1798297777432.jpg';
import journalDeskImg from '../assets/images/real_iran_journal_desk_1798297778588.jpg';
import rainWindowImg from '../assets/images/real_iran_rain_window_1798297776351.jpg';
import hafezEveningImg from '../assets/images/real_iran_hafez_evening_1798297777617.jpg';
import eveningLanternImg from '../assets/images/evening_lantern_1798131037758.jpg';
import {triggerHaptic} from '../lib/eitaaSdk';
import {toPersianDigits} from '../lib/storage';
import type {NavTab} from '../types';

interface AppDirectoryGridProps {
  showCulture: boolean;
  showExperts: boolean;
  showStories: boolean;
  onJump: (tab: NavTab, subTab?: string, preset?: string) => void;
}

interface DirGroup {
  id: string;
  filterLabel: string;
  chapter: string;
  title: string;
  slogan: string;
  description: string;
  image: string;
  imageAlt: string;
  icon: typeof Wind;
  primaryTab: NavTab;
  primarySub?: string;
  primaryLabel: string;
  links: Array<{label: string; tab: NavTab; sub?: string; preset?: string}>;
}

export function AppDirectoryGrid({
  showCulture,
  showExperts,
  showStories,
  onJump,
}: AppDirectoryGridProps) {
  const [selectedId, setSelectedId] = useState<string>('all');

  const groups: DirGroup[] = [
    {
      id: 'calm',
      filterLabel: 'تنفس و خواب',
      chapter: '۰۱ · آرام‌سازی بدن و ذهن',
      title: 'آرامش و پناهگاه خواب',
      slogan: '«آهسته نفس بکش؛ دنیا صبر می‌کند.»',
      description:
        '۱۳ تمرین علمی برای کم کردن تپش و تنش، تنفس جعبه‌ای و ۴-۷-۸، رها کردن عضلات، صدای باران و دریا و داستان‌های آرام شب.',
      image: courtyardHeroImg,
      imageAlt: 'حیاط آفتابی ایرانی با حوض فیروزه‌ای برای تنفس و استراحت ذهن',
      icon: Wind,
      primaryTab: 'calm',
      primarySub: 'coping',
      primaryLabel: 'شروع تمرین‌های آرام‌سازی',
      links: [
        {label: 'تنفس جعبه‌ای', tab: 'calm', sub: 'breath', preset: 'box-4444'},
        {label: 'پناهگاه خواب و ۴-۷-۸', tab: 'calm', sub: 'sleep'},
        {label: '۱۳ تمرین بدن و ذهن', tab: 'calm', sub: 'coping'},
        {label: 'صدای باران و طبیعت', tab: 'calm', sub: 'sound'},
        ...(showStories ? [{label: 'داستان‌های شب', tab: 'calm' as NavTab, sub: 'stories'}] : []),
      ],
    },
    {
      id: 'games',
      filterLabel: 'بازی‌های آرام',
      chapter: '۰۲ · مراقبت بی‌تنبیه و بی‌عجله',
      title: 'باغ بازی‌های مراقبتی',
      slogan: '«نگرانی را روی آب بنویس و رهایش کن.»',
      description:
        '۱۰ بازی لطیف با هدف روانی روشن و پایان آرام — بدون امتیازدهی به غذا، بدون خشک شدن گیاه و با بررسی حال قبل و بعد از بازی.',
      image: gardenPondImg,
      imageAlt: 'حوض فیروزه‌ای ایرانی با ماهی‌های قرمز و گل یاس',
      icon: Waves,
      primaryTab: 'calm',
      primarySub: 'focus',
      primaryLabel: 'ورود به حوض ماهی و بازی‌ها',
      links: [
        {label: 'حوض ماهی و رهاسازی', tab: 'calm', sub: 'focus'},
        {label: 'فانوس‌های تنفس', tab: 'calm', sub: 'focus'},
        {label: 'باغ شن', tab: 'calm', sub: 'focus'},
        {label: 'نوازش گنجشک', tab: 'calm', sub: 'focus'},
        {label: 'آبیاری گیاه و ابرها', tab: 'calm', sub: 'focus'},
      ],
    },
    {
      id: 'companion',
      filterLabel: 'همدل هوشمند',
      chapter: '۰۳ · گفت‌وگوی آگاه و راهنمای ذهن',
      title: 'همدل هوشمند',
      slogan: '«آرام، بی‌قضاوت و همیشه در دسترس برای شفاف‌شدن ذهن تو.»',
      description:
        'هم‌صحبت هوشمند ۲۴ ساعته برای گفت‌وگو و تحلیل احساسات، راهنمای فوری در لحظه‌های تنش و تمرین مهارت‌های ارتباطی و مرزبندی سالم.',
      image: teaNookImg,
      imageAlt: 'گوشه‌ی دنج و روشن خانه‌ی ایرانی برای گفت‌وگو با همدل هوشمند',
      icon: MessageCircleHeart,
      primaryTab: 'companion',
      primarySub: 'chat',
      primaryLabel: 'ورود به همدل هوشمند',
      links: [
        {label: 'گفت‌وگوی هوشمند', tab: 'companion', sub: 'chat'},
        {label: 'راهنمای فوری لحظه‌ای', tab: 'companion', sub: 'tellme'},
        {label: 'مهارت ارتباطی و مرزبندی', tab: 'companion', sub: 'taarof'},
        {label: 'شخصی‌سازی فضا و لحن', tab: 'companion', sub: 'settings'},
      ],
    },
    {
      id: 'mirror',
      filterLabel: 'آینه‌ی درون',
      chapter: '۰۴ · خودشناسی علمی و مشاوره',
      title: showExperts ? 'آینه‌ی درون، آزمون‌ها و مشاوره' : 'آینه‌ی درون و آزمون‌ها',
      slogan: '«خودت را بشناس تا با خودت مهربان‌تر باشی.»',
      description:
        '۱۹ آزمون تعاملی شخصیت، ارزش‌ها، روابط و غربالگری با تحلیل گرافیکی، ۶ معمای تصویری ریون، نمودار حال و خواب و ارتباط با متخصصان.',
      image: journalDeskImg,
      imageAlt: 'میز چوبی کنار پنجره با دفترچه‌ی باز و دمنوش بابونه برای تامل و خودشناسی',
      icon: FlaskConical,
      primaryTab: 'growth',
      primarySub: 'tests',
      primaryLabel: 'دیدن آزمون‌ها و تحلیل‌ها',
      links: [
        {label: '۱۹ آزمون و ریون', tab: 'growth', sub: 'tests'},
        {label: 'نمودار حال روزانه', tab: 'growth', sub: 'mood'},
        {label: 'خواب و گزارش PDF', tab: 'growth', sub: 'sleep'},
        ...(showExperts ? [{label: 'مشاوران و رزرو', tab: 'growth' as NavTab, sub: 'experts'}] : []),
        {label: 'برنامه ۷ روزه', tab: 'growth', sub: 'plans'},
      ],
    },
    {
      id: 'clips-writing',
      filterLabel: 'تماشای آرام',
      chapter: '۰۵ · آگاهی و خالی کردن ذهن',
      title: 'تماشای آرام و دفترچه‌ی خصوصی',
      slogan: '«فکرهای سنگین را روی کاغذ بگذار، دلت سبک‌تر می‌شود.»',
      description:
        '۱۴ ویدیوی گزیده‌ی روان‌شناسی ایرانی در آپارات از اساتید شناخته‌شده، کنار دفترچه یادداشت، شکرگزاری روزانه، صندوقچه نگرانی و فکرسنج.',
      image: rainWindowImg,
      imageAlt: 'پنجره‌ی باران‌خورده‌ی ایرانی با چای گرم برای تماشای آرام و نوشتن',
      icon: PlayCircle,
      primaryTab: 'calm',
      primarySub: 'clips',
      primaryLabel: 'باز کردن تماشای آرام',
      links: [
        {label: 'تماشای آرام (اساتید)', tab: 'calm', sub: 'clips'},
        {label: 'دفترچه خصوصی', tab: 'growth', sub: 'journal'},
        {label: 'شکرگزاری روزانه', tab: 'growth', sub: 'gratitude'},
        {label: 'صندوقچه نگرانی', tab: 'growth', sub: 'worry'},
        {label: 'فکرسنج (CBT)', tab: 'growth', sub: 'cbt'},
      ],
    },
    ...(showCulture
      ? [
          {
            id: 'culture',
            filterLabel: 'نوای دل',
            chapter: '۰۶ · شعر، معنویت و الهام روزانه',
            title: 'نوای دل',
            slogan: '«یک بیت شعر و یک کلام آشنا، گاهی همه‌ی چیزی است که دل می‌خواهد.»',
            description:
              'فال حافظ با تفسیر آرام، استخاره با قرآن، جملات دلگرم‌کننده و خاطرات صوتی برای پیوند گرم با ادبیات و معنویت ایرانی.',
            image: hafezEveningImg,
            imageAlt: 'دیوان حافظ در نور گرم فانوس در غروب باغ ایرانی',
            icon: Compass,
            primaryTab: 'culture' as NavTab,
            primarySub: 'hafez',
            primaryLabel: 'ورود به نوای دل',
            links: [
              {label: 'فال حافظ', tab: 'culture' as NavTab, sub: 'hafez'},
              {label: 'استخاره با قرآن', tab: 'culture' as NavTab, sub: 'estekhareh'},
              {label: 'جملات آرام‌بخش', tab: 'culture' as NavTab, sub: 'affirmations'},
            ],
          },
        ]
      : []),
    {
      id: 'settings',
      filterLabel: 'تنظیمات',
      chapter: showCulture ? '۰۷ · پروفایل، یادآورها و امنیت' : '۰۶ · پروفایل، یادآورها و امنیت',
      title: 'تنظیمات و حریم خصوصی',
      slogan: '«همه‌چیز این‌جا مطابق ریتم و آرامش تو چیده می‌شود.»',
      description:
        'مدیریت حساب و پروفایل، یادآورهای روزانه‌ی شکرگزاری و دارو، متن درشت، حالت شب، قفل امنیتی و پشتیبان‌گیری کامل روی دستگاه خودت.',
      image: eveningLanternImg,
      imageAlt: 'فانوس آرام شبانه‌ی ایرانی برای بخش تنظیمات و امنیت شخصی',
      icon: SlidersHorizontal,
      primaryTab: 'manage',
      primarySub: 'profile',
      primaryLabel: 'ورود به تنظیمات',
      links: [
        {label: 'پروفایل و حساب', tab: 'manage', sub: 'profile'},
        {label: 'یادآورهای روزانه', tab: 'manage', sub: 'reminders'},
        {label: 'ظاهر، متن درشت و امنیت', tab: 'manage', sub: 'modules'},
        {label: 'داده‌ها و پشتیبان', tab: 'manage', sub: 'data'},
      ],
    },
  ];

  const visibleGroups =
    selectedId === 'all' ? groups : groups.filter((g) => g.id === selectedId);

  const quickDoors = [
    {
      label: 'دو دقیقه نفس آرام',
      subLabel: 'تنفس جعبه‌ای و ۴-۷-۸',
      tab: 'calm' as NavTab,
      sub: 'breath',
      icon: Wind,
    },
    {
      label: 'رها کردن نگرانی در آب',
      subLabel: 'حوض ماهی و بازی‌های مراقبتی',
      tab: 'calm' as NavTab,
      sub: 'focus',
      icon: Waves,
    },
    {
      label: 'همدل هوشمند',
      subLabel: 'گفت‌وگو و راهنمای فوری ذهن',
      tab: 'companion' as NavTab,
      sub: 'chat',
      icon: MessageCircleHeart,
    },
    {
      label: 'تماشای آرام',
      subLabel: 'کلیپ‌های اساتید ایرانی',
      tab: 'calm' as NavTab,
      sub: 'clips',
      icon: PlayCircle,
    },
  ];

  const jump = (tab: NavTab, sub?: string, preset?: string) => {
    triggerHaptic('select');
    onJump(tab, sub, preset);
  };

  return (
    <section className="space-y-6" aria-labelledby="aramesh-showcase-title">
      {/* Clean Editorial Header & Single-Line Filter Bar */}
      <div className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
          <div className="space-y-1.5 max-w-2xl">
            <p className="text-xs font-semibold text-[#14635C] dark:text-[#78C6B7]">
              نقشه‌ی کامل آرامش · {toPersianDigits(groups.length)} فضای مجزا و دسته‌بندی‌شده
            </p>
            <h2
              id="aramesh-showcase-title"
              className="font-companion-literary text-xl sm:text-2xl font-bold text-[var(--ink)] [text-wrap:balance]"
            >
              هر چیزی که برای حالِ خوبت می‌خواهی، سر جای خودش است
            </h2>
            <p className="text-xs sm:text-sm text-[var(--ink-secondary)] leading-relaxed">
              بدون شلوغی و سردرگمی، روی هر فضا بزن تا ابزارهای همان بخش را ببینی و مستقیم وارد شوی.
            </p>
          </div>
          <p className="text-xs text-[var(--ink-muted)] shrink-0 tabular-nums">
            {toPersianDigits(groups.length)} بخش · {toPersianDigits(25)}+ ابزار کاربردی
          </p>
        </div>

        {/* Interactive Filter Tabs */}
        <div className="flex items-center gap-1 p-1 rounded-2xl bg-[#F2EBE0] dark:bg-[#1C2825] overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => {
              setSelectedId('all');
              triggerHaptic('light');
            }}
            className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              selectedId === 'all'
                ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink)]'
            }`}
          >
            همه‌ی بخش‌ها
          </button>
          {groups.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => {
                setSelectedId(g.id);
                triggerHaptic('light');
              }}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                selectedId === g.id
                  ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink)]'
              }`}
            >
              {g.filterLabel}
            </button>
          ))}
        </div>
      </div>

      {/* Balanced 2-Column Editorial Real-Photography Grid */}
      <div
        className={`grid gap-5 ${
          selectedId === 'all'
            ? 'grid-cols-1 md:grid-cols-2'
            : 'grid-cols-1'
        }`}
      >
        {visibleGroups.map((g, idx) => {
          const Icon = g.icon;
          const isSingle = selectedId !== 'all';
          const isWideRow = !isSingle && groups.length % 2 === 1 && idx === groups.length - 1;
          return (
            <article
              key={g.id}
              className={`sanctuary-surface rounded-3xl overflow-hidden flex h-full group transition-shadow duration-300 hover:shadow-[0_14px_34px_rgba(16,40,36,0.1)] dark:hover:shadow-[0_14px_34px_rgba(0,0,0,0.38)] ${
                isWideRow ? 'flex-col md:col-span-2 md:flex-row' : 'flex-col'
              }`}
            >
              {/* Photorealistic Image Header */}
              <button
                type="button"
                onClick={() => jump(g.primaryTab, g.primarySub)}
                className={`relative text-right overflow-hidden cursor-pointer block ${
                  isWideRow
                    ? 'w-full aspect-[16/10] md:aspect-auto md:w-[42%] md:min-h-[250px] shrink-0'
                    : isSingle
                      ? 'w-full aspect-[16/9] sm:aspect-[21/9]'
                      : 'w-full aspect-[16/10]'
                }`}
              >
                <img
                  src={g.image}
                  alt={g.imageAlt}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#0A1715]/88 via-[#0A1715]/32 to-transparent"
                />

                <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 space-y-1 text-white">
                  <p className="text-[11px] font-medium text-[#D6EEE8] inline-flex items-center gap-1.5">
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{g.chapter}</span>
                  </p>
                  <h3 className="font-companion-literary text-lg sm:text-xl font-bold leading-snug">
                    {g.title}
                  </h3>
                  <p className="text-xs sm:text-[13px] text-[#F1F7F5]/95 leading-relaxed">
                    {g.slogan}
                  </p>
                </div>
              </button>

              {/* Airy Description, Direct Sub-Links & Clear Primary CTA */}
              <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-3.5">
                  <p className="text-xs sm:text-[13px] text-[var(--ink-secondary)] leading-[1.85]">
                    {g.description}
                  </p>

                  <div className="flex flex-wrap gap-x-4 gap-y-1.5 pt-3 border-t border-[var(--border)]">
                    {g.links.map((lk) => (
                      <button
                        key={`${g.id}_${lk.label}`}
                        type="button"
                        onClick={() => jump(lk.tab, lk.sub, lk.preset)}
                        className="min-h-[36px] text-xs font-semibold text-[#14635C] dark:text-[#78C6B7] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5"
                      >
                        <span
                          aria-hidden="true"
                          className="h-1 w-1 rounded-full bg-[#14635C]/55 dark:bg-[#78C6B7]/55"
                        />
                        <span>{lk.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => jump(g.primaryTab, g.primarySub)}
                  className="w-full min-h-[44px] px-4 rounded-xl bg-[#F2EBE0]/90 dark:bg-[#1E2B27] hover:bg-[#14635C] dark:hover:bg-[#78C6B7] text-[#14635C] dark:text-[#78C6B7] hover:text-white dark:hover:text-[#101716] text-xs sm:text-sm font-bold inline-flex items-center justify-between cursor-pointer transition-colors"
                >
                  <span>{g.primaryLabel}</span>
                  <ArrowLeft className="h-4 w-4 shrink-0" />
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {/* Serene Quick-Start Strip ("مطمئن نیستی از کجا شروع کنی؟") */}
      <div className="sanctuary-surface rounded-3xl p-4 sm:p-6 space-y-4">
        <div className="flex items-start gap-2.5">
          <BookOpen className="h-5 w-5 text-[#14635C] dark:text-[#78C6B7] mt-0.5 shrink-0" />
          <div>
            <p className="text-sm sm:text-base font-bold text-[var(--ink)]">
              مطمئن نیستی از کجا شروع کنی؟
            </p>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              یکی از این چهار درِ آرام را باز کن؛ هیچ عجله‌ای در کار نیست.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {quickDoors.map((d) => {
            const Icon = d.icon;
            return (
              <button
                key={d.label}
                type="button"
                onClick={() => jump(d.tab, d.sub)}
                className="min-h-[60px] text-right px-4 py-3 rounded-2xl bg-[#FAF6F0] dark:bg-[#16211E] border border-[#E4DACA] dark:border-[#2A3B37] hover:border-[#14635C]/55 dark:hover:border-[#78C6B7]/55 flex items-center gap-3 cursor-pointer transition-colors"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E3F2EC] dark:bg-[#18312B] text-[#14635C] dark:text-[#78C6B7]">
                  <Icon className="h-4 w-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-bold text-[var(--ink)] truncate">
                    {d.label}
                  </span>
                  <span className="block text-[11px] text-[var(--ink-muted)] truncate">
                    {d.subLabel}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
