import {useEffect, useState} from 'react';
import {ArrowLeft, ChevronLeft, ChevronRight, Pause, Play} from 'lucide-react';
import courtyardHeroImg from '../assets/images/real_iran_courtyard_hero_1798297775815.jpg';
import rainWindowImg from '../assets/images/real_iran_rain_window_1798297776351.jpg';
import gardenPondImg from '../assets/images/real_iran_garden_pond_1798297778671.jpg';
import teaNookImg from '../assets/images/real_iran_tea_nook_1798297777432.jpg';
import journalDeskImg from '../assets/images/real_iran_journal_desk_1798297778588.jpg';
import hafezEveningImg from '../assets/images/real_iran_hafez_evening_1798297777617.jpg';
import caspianSeaImg from '../assets/images/sound_caspian_sea_1798185534335.jpg';
import desertNightImg from '../assets/images/sound_desert_night_1798128032938.jpg';
import {triggerHaptic} from '../lib/eitaaSdk';
import {toPersianDigits} from '../lib/storage';
import type {NavTab} from '../types';

interface SliderItem {
  id: string;
  category: string;
  slogan: string;
  subtitle: string;
  cta: string;
  image: string;
  imageAlt: string;
  fallbackGradient: string;
  tab: NavTab;
  subTab?: string;
}

const SLIDES: SliderItem[] = [
  {
    id: 'calm-hero',
    category: 'آرامش، تنفس و خواب',
    slogan: 'یه نفس عمیق بکش؛ هیچ چیز ارزش به هم ریختن دلِ تو را ندارد',
    subtitle: '۱۳ تمرین ساده تنفس و رهایی از تنش، صدای باران، داستان‌های شب و پناهگاه خواب راحت.',
    cta: 'شروع آرامش',
    image: courtyardHeroImg,
    imageAlt: 'حیاط سنتی آرام و آفتابی ایرانی با حوض فیروزه‌ای و گل‌های شمعدانی',
    fallbackGradient: 'from-[#14635C] to-[#0E3632]',
    tab: 'calm',
    subTab: 'breath',
  },
  {
    id: 'pond-games',
    category: 'باغ بازی‌های مراقبتی',
    slogan: 'غصه را بسپار به آب؛ بگذار مثل موج توی حوض محو شود',
    subtitle: '۱۰ بازی لطیف و بی‌تنبیه: حوض ماهی، فانوس‌های تنفس، باغ شن، ابرهای فکر و نوازش گنجشک.',
    cta: 'باز کردن حوض ماهی',
    image: gardenPondImg,
    imageAlt: 'حوض کاشی‌کاری‌شده‌ی فیروزه‌ای ایرانی با دو ماهی قرمز و گل‌های یاس روی آب',
    fallbackGradient: 'from-[#1A6B73] to-[#123D40]',
    tab: 'calm',
    subTab: 'focus',
  },
  {
    id: 'clips-tea',
    category: 'تماشای آرام',
    slogan: 'یه استکان چای گرم، چند دقیقه‌ی بی‌عجله برای حالِ خودت',
    subtitle: 'کلیپ‌های گزیده‌ی روان‌شناسی از دکتر داودی‌نژاد، کاظم روح‌بخش، انوشه، هلاکویی و مکری.',
    cta: 'تماشای ویدیوها',
    image: rainWindowImg,
    imageAlt: 'پنجره‌ی چوبی باران‌خورده‌ی ایرانی با یک استکان چای گرم و نبات',
    fallbackGradient: 'from-[#1F534E] to-[#122624]',
    tab: 'calm',
    subTab: 'clips',
  },
  {
    id: 'companion-no',
    category: 'همدل هوشمند',
    slogan: 'هر وقت ذهنت شلوغ شد، یک هم‌صحبت آگاه و ۲۴ ساعته کنار توست',
    subtitle: 'گفت‌وگوی هوشمند برای تحلیل احساسات، راهنمای فوری در لحظه‌های استرس و تمرین مهارت‌های ارتباطی.',
    cta: 'ورود به همدل هوشمند',
    image: teaNookImg,
    imageAlt: 'گوشه‌ی دنج و روشن خانه‌ی ایرانی با فرش دستباف سبز و سینی چای',
    fallbackGradient: 'from-[#4A635A] to-[#1E2B27]',
    tab: 'companion',
    subTab: 'chat',
  },
  {
    id: 'mirror-journal',
    category: 'آینه‌ی درون و خودشناسی',
    slogan: 'لازم نیست همیشه عالی باشی؛ همین که حالت را بفهمی کافی است',
    subtitle: '۱۹ آزمون معتبر شخصیت و روان، ۶ معمای ریون، نمودار حال و خواب و دفترچه‌ی خصوصی.',
    cta: 'ورود به آینه‌ی درون',
    image: journalDeskImg,
    imageAlt: 'میز چوبی آفتابی کنار پنجره با دفترچه‌ی باز، قلم و چای بابونه',
    fallbackGradient: 'from-[#7A5E36] to-[#3A2B18]',
    tab: 'growth',
    subTab: 'tests',
  },
  {
    id: 'hafez-night',
    category: 'نوای دل و حافظ',
    slogan: 'شب‌ها کنار فانوس و یک بیت حافظ، دل آرام‌تر می‌خوابد',
    subtitle: 'فال حافظ، استخاره با قرآن، جملات دلگرم‌کننده و پیوند گرم با ادبیات و معنویت آشنا.',
    cta: 'رفتن به نوای دل',
    image: hafezEveningImg,
    imageAlt: 'دیوان حافظ کنار فانوس روشن و شکوفه‌های بهارنارنج در غروب باغ ایرانی',
    fallbackGradient: 'from-[#283C52] to-[#121D29]',
    tab: 'culture',
    subTab: 'hafez',
  },
  {
    id: 'caspian-sound',
    category: 'آوای طبیعت ایران',
    slogan: 'وقتی شهر شلوغ می‌شود، پنجره را رو به دریا و باران باز کن',
    subtitle: 'ترکیب دلخواه صدای باران حیاط، موج دریا، سماور، آتش، جنگل و کویر با تایمر خواب.',
    cta: 'شنیدن صداهای آرام',
    image: caspianSeaImg,
    imageAlt: 'ساحل آرام دریای خزر در هوای مه‌آلود و لطیف',
    fallbackGradient: 'from-[#2B5D6B] to-[#132930]',
    tab: 'calm',
    subTab: 'sound',
  },
  {
    id: 'desert-sleep',
    category: 'پناهگاه خواب و شب',
    slogan: 'فکرهای امروز را زمین بگذار؛ فردا به وقتش خودش می‌آید',
    subtitle: 'تنفس ۴-۷-۸، رها کردن بدن پیش از خواب، تخلیه‌ی ذهن روی کاغذ و بازی آرام کلمات.',
    cta: 'رفتن به پناهگاه خواب',
    image: desertNightImg,
    imageAlt: 'آسمان پرستاره و آرام کویر ایران در شب',
    fallbackGradient: 'from-[#222B45] to-[#0E1321]',
    tab: 'calm',
    subTab: 'sleep',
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
    }, 6500);
    return () => window.clearInterval(id);
  }, [paused]);

  const current = SLIDES[index];
  const goPrev = () => {
    triggerHaptic('light');
    setIndex((prev) => (prev - 1 + SLIDES.length) % SLIDES.length);
  };
  const goNext = () => {
    triggerHaptic('light');
    setIndex((prev) => (prev + 1) % SLIDES.length);
  };

  return (
    <section
      aria-label="معرفی تصویری فضاهای آرامش"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative rounded-[28px] sm:rounded-3xl overflow-hidden min-h-[320px] sm:min-h-[380px] lg:min-h-[430px] shadow-[0_12px_36px_rgba(16,40,36,0.12)] dark:shadow-[0_14px_40px_rgba(0,0,0,0.42)] bg-[#102623]"
    >
      {/* Photorealistic Iranian Sanctuary Backdrop */}
      {!failedImgs[current.id] ? (
        <img
          key={current.id}
          src={current.image}
          alt={current.imageAlt}
          referrerPolicy="no-referrer"
          onError={() => setFailedImgs((p) => ({...p, [current.id]: true}))}
          className="absolute inset-0 h-full w-full object-cover transition-opacity duration-500 motion-reduce:transition-none"
        />
      ) : (
        <div className={`absolute inset-0 bg-gradient-to-br ${current.fallbackGradient}`} />
      )}

      {/* Calm measured readability scrim (4.5:1+ contrast across all frames) */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-[#0A1715]/92 via-[#0A1715]/48 to-[#0A1715]/18"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-l from-[#0A1715]/45 via-transparent to-transparent"
      />

      {/* Top minimal chrome: unboxed index + calm controls */}
      <div className="relative z-10 flex items-center justify-between gap-3 px-5 sm:px-8 pt-5 sm:pt-6">
        <p className="text-xs font-semibold text-white/92 tabular-nums">
          <span>{current.category}</span>
          <span aria-hidden="true" className="mx-2 opacity-60">·</span>
          <span>
            {toPersianDigits(index + 1)} / {toPersianDigits(SLIDES.length)}
          </span>
        </p>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? 'ادامه‌ی پخش خودکار' : 'مکث اسلایدر'}
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-black/35 hover:bg-black/55 backdrop-blur-sm text-white cursor-pointer transition-colors"
          >
            {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={goPrev}
            aria-label="اسلاید قبلی"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-black/35 hover:bg-black/55 backdrop-blur-sm text-white cursor-pointer transition-colors"
          >
            <ChevronRight className="h-4.5 w-4.5" />
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label="اسلاید بعدی"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-black/35 hover:bg-black/55 backdrop-blur-sm text-white cursor-pointer transition-colors"
          >
            <ChevronLeft className="h-4.5 w-4.5" />
          </button>
        </div>
      </div>

      {/* Main Content Anchored Cleanly Bottom-Right */}
      <div
        key={`copy_${current.id}`}
        className="relative z-10 flex flex-col justify-end min-h-[260px] sm:min-h-[315px] lg:min-h-[360px] px-5 sm:px-8 pb-6 sm:pb-8 pt-12 gap-5 text-white animate-enter"
      >
        <div className="max-w-2xl space-y-2.5">
          <h1 className="font-poetic text-[1.7rem] sm:text-[2.25rem] lg:text-[2.5rem] font-bold leading-[1.45] [text-wrap:balance]">
            {current.slogan}
          </h1>
          <p className="text-xs sm:text-sm lg:text-[15px] text-white/90 leading-[1.85] max-w-xl">
            {current.subtitle}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('select');
              onJump(current.tab, current.subTab);
            }}
            className="min-h-[48px] px-6 sm:px-7 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#FAF6F0] text-[#14534A] hover:bg-white text-sm font-extrabold cursor-pointer transition-colors self-start whitespace-nowrap shadow-sm"
          >
            <span>{current.cta}</span>
            <ArrowLeft className="h-4 w-4" />
          </button>

          {/* Subtle linear slide indicators */}
          <div
            className="flex items-center gap-1.5"
            role="tablist"
            aria-label="انتخاب اسلاید"
          >
            {SLIDES.map((s, idx) => {
              const active = idx === index;
              return (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={s.category}
                  onClick={() => {
                    triggerHaptic('light');
                    setIndex(idx);
                  }}
                  className={`h-1.5 rounded-full transition-all duration-200 cursor-pointer ${
                    active ? 'w-8 bg-[#FAF6F0]' : 'w-2.5 bg-white/40 hover:bg-white/70'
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
