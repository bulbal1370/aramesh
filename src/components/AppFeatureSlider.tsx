import {useEffect, useState} from 'react';
import {ArrowLeft, ChevronLeft, ChevronRight} from 'lucide-react';
import {toPersianDigits} from '../lib/storage';
import type {NavTab} from '../types';

interface SliderItem {
  id: string;
  category: string;
  slogan: string;
  subtitle: string;
  cta: string;
  image: string;
  fallbackGradient: string;
  tab: NavTab;
  subTab?: string;
}

const SLIDES: SliderItem[] = [
  {
    id: 'calm',
    category: 'تنفس، صدا و خواب',
    slogan: 'نفسی تازه کن و آرام‌تر به ادامه نگاه کن',
    subtitle: 'تمرین‌های ساده تنفس با راهنمای صوتی، صدای باران و سماور، آرام‌سازی بدن و داستان‌های خواب',
    cta: 'شروع آرامش',
    image: '/src/assets/images/sound_rain_courtyard_1798128032450.jpg',
    fallbackGradient: 'from-[#14635C] to-[#0E3632]',
    tab: 'calm',
    subTab: 'breath',
  },
  {
    id: 'games',
    category: 'بازی‌های آرامش ایرانی',
    slogan: 'چند دقیقه مکثِ آرام در حیاطی آشنا',
    subtitle: 'نوازش گنجشک، مراقبت از گیاه، چیدن صبحانه، جمع کردن تخم‌مرغ و حوض ماهی همسو با حال روزت',
    cta: 'ورود به بازی‌ها',
    image: '/src/assets/images/game_sparrow_perch_1798131916768.jpg',
    fallbackGradient: 'from-[#236B5E] to-[#3B5946]',
    tab: 'calm',
    subTab: 'focus',
  },
  {
    id: 'companion',
    category: 'همراه همدل و مرزبندی',
    slogan: 'هر زمان دلت خواست بنویسی، اینجا محفوظ است',
    subtitle: 'گفت‌وگوی بی‌قضاوت و آفلاین، یک دلگرمی کوتاه و جملات محترمانه برای موقعیت‌های دشوار',
    cta: 'شروع گفت‌وگو',
    image: '/src/assets/images/evening_lantern_1798131037758.jpg',
    fallbackGradient: 'from-[#2E5C8A] to-[#1A2838]',
    tab: 'companion',
    subTab: 'chat',
  },
  {
    id: 'mood',
    category: 'حال و خواب روزانه',
    slogan: 'الگوی حال و خوابت را بی‌قضاوت بشناس',
    subtitle: 'ثبت ساده‌ی حال امروز، مقایسه‌ی ماهانه‌ی خواب و روحیه و شناخت عواملی که خسته‌ات می‌کنند',
    cta: 'دیدن حال و خواب',
    image: '/src/assets/images/morning_courtyard_1798131037912.jpg',
    fallbackGradient: 'from-[#B27122] to-[#5C3D0E]',
    tab: 'growth',
    subTab: 'mood',
  },
  {
    id: 'worry',
    category: 'ذهن و نگرانی‌ها',
    slogan: 'نگرانی‌ها را از ذهنت روی کاغذ بیاور',
    subtitle: 'جدا کردن نگرانی‌های قابل مدیریت، راهنمای آرامش مالی، بررسی فکرهای سنگین و دلتنگی مهاجرت',
    cta: 'رفتن به نگرانی‌ها',
    image: '/src/assets/images/game_plant_courtyard_1798131917158.jpg',
    fallbackGradient: 'from-[#14635C] to-[#5C492B]',
    tab: 'growth',
    subTab: 'worry',
  },
  {
    id: 'experts',
    category: 'مشاوران و روابط',
    slogan: 'شناخت متخصصان و انتخاب آگاهانه با خیال راحت',
    subtitle: 'مرور رزومه، سوابق و دیدگاه مراجعان پیش از هماهنگی جلسه تصویری، صوتی یا متنی',
    cta: 'مشاهده مشاوران',
    image: '/src/assets/images/game_breakfast_table_1798131916188.jpg',
    fallbackGradient: 'from-[#8E5B24] to-[#4A3217]',
    tab: 'growth',
    subTab: 'experts',
  },
  {
    id: 'culture',
    category: 'حافظ، استخاره و خانواده',
    slogan: 'یک بیت آشنا برای آرامش دل و پیوند با خانه',
    subtitle: 'فال حافظ با نگاه امروزی، استخاره، جملات دلگرم‌کننده و همراهی با سالمندان، کنکور و خانواده',
    cta: 'ورود به بخش فرهنگ',
    image: '/src/assets/images/hafez_poetry_book_1798128033564.jpg',
    fallbackGradient: 'from-[#8E445A] to-[#4B2330]',
    tab: 'culture',
    subTab: 'hafez',
  },
  {
    id: 'garden',
    category: 'مسیر و شناخت خودت',
    slogan: 'با قدم‌های آرام و بی‌عجله پیش برو',
    subtitle: 'ارزیابی ساده حال روحی، برنامه‌های هفت‌روزه، مهارت‌های زندگی، همراهی در سوگ و باغچه‌ی آرامش',
    cta: 'دیدن مسیر و شناخت',
    image: '/src/assets/images/game_pond_courtyard_1798132579196.jpg',
    fallbackGradient: 'from-[#1A6B73] to-[#143D40]',
    tab: 'growth',
    subTab: 'tests',
  },
];

interface AppFeatureSliderProps {
  onJump: (tab: NavTab, subTab?: string) => void;
}

export function AppFeatureSlider({onJump}: AppFeatureSliderProps) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [failedImgs, setFailedImgs] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % SLIDES.length);
    }, 5500);
    return () => window.clearInterval(id);
  }, [paused]);

  const current = SLIDES[index];
  const goPrev = () => setIndex((prev) => (prev - 1 + SLIDES.length) % SLIDES.length);
  const goNext = () => setIndex((prev) => (prev + 1) % SLIDES.length);

  return (
    <section
      aria-label="معرفی همه امکانات آرامش"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
      onTouchEnd={() => setPaused(false)}
      className="relative rounded-3xl overflow-hidden min-h-[260px] sm:min-h-[300px] lg:min-h-[330px] border border-[#E4DACA] dark:border-[#2A3B37] shadow-sm"
    >
      {/* Background illustration with gentle cross-fade */}
      {!failedImgs[current.id] ? (
        <img
          key={current.id}
          src={current.image}
          alt={current.category}
          referrerPolicy="no-referrer"
          onError={() => setFailedImgs((p) => ({...p, [current.id]: true}))}
          className="absolute inset-0 h-full w-full object-cover transition-opacity duration-500"
        />
      ) : (
        <div className={`absolute inset-0 bg-gradient-to-br ${current.fallbackGradient}`} />
      )}

      {/* Rich calm readability scrim */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/82 via-black/48 to-black/15" />

      {/* Top controls: counter & subtle next/prev arrows */}
      <div className="relative z-10 flex items-center justify-between px-4 sm:px-6 pt-4 sm:pt-5">
        <span className="text-[11px] sm:text-xs font-semibold text-white/90 bg-black/35 backdrop-blur-sm px-3 py-1.5 rounded-lg tabular-nums">
          {toPersianDigits(index + 1)} از {toPersianDigits(SLIDES.length)} · {current.category}
        </span>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={goPrev}
            aria-label="اسلاید قبلی"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-black/35 hover:bg-black/55 backdrop-blur-sm text-white cursor-pointer transition-colors"
          >
            <ChevronRight className="h-4.5 w-4.5" />
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label="اسلاید بعدی"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-black/35 hover:bg-black/55 backdrop-blur-sm text-white cursor-pointer transition-colors"
          >
            <ChevronLeft className="h-4.5 w-4.5" />
          </button>
        </div>
      </div>

      {/* Main slogan + practical summary + CTA */}
      <div
        key={`copy_${current.id}`}
        className="relative z-10 flex flex-col justify-end min-h-[200px] sm:min-h-[235px] lg:min-h-[260px] px-5 sm:px-8 pb-5 sm:pb-7 pt-8 gap-3 sm:gap-4 text-white animate-enter"
      >
        <div className="max-w-2xl space-y-1.5 sm:space-y-2">
          <h1 className="font-poetic text-2xl sm:text-[2.15rem] font-bold leading-snug [text-wrap:balance]">
            «{current.slogan}»
          </h1>
          <p className="text-xs sm:text-sm text-white/90 leading-relaxed">
            {current.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={() => onJump(current.tab, current.subTab)}
            className="min-h-[44px] px-5 sm:px-6 inline-flex items-center gap-2 rounded-xl bg-[#FAF6F0] text-[#14534A] hover:bg-white text-xs sm:text-sm font-bold cursor-pointer transition-colors whitespace-nowrap"
          >
            <span>{current.cta}</span>
            <ArrowLeft className="h-4 w-4" />
          </button>

          {/* Dot navigation */}
          <div className="flex items-center gap-1.5" role="tablist" aria-label="انتخاب اسلاید">
            {SLIDES.map((s, idx) => {
              const active = idx === index;
              return (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`رفتن به ${s.category}`}
                  onClick={() => setIndex(idx)}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    active ? 'w-6 bg-[#FAF6F0]' : 'w-2 bg-white/45 hover:bg-white/75'
                  }`}
                />
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
