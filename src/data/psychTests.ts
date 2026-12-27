import {
  ENNEAGRAM_TYPES,
  EXTRA_PSYCH_TESTS,
  MBTI_TYPE_DESCRIPTIONS,
  RIASEC_CAREER_SUGGESTIONS,
} from './psychTestsExtra';

export type PsychTestCategoryId =
  | 'clinical'
  | 'sleep_energy'
  | 'relationships'
  | 'personality'
  | 'mindfulness';

export interface PsychTestCategory {
  id: PsychTestCategoryId;
  title: string;
  shortTitle: string;
  description: string;
}

export interface PsychTestOption {
  value: number;
  label: string;
}

export interface PsychTestSubscale {
  id: string;
  label: string;
  description: string;
  color: string;
  darkColor: string;
}

export interface PsychTestQuestion {
  text: string;
  subscaleId: string;
  reverse?: boolean;
}

export interface PsychTestBand {
  maxScore: number;
  label: string;
  tone: 'calm' | 'mild' | 'moderate' | 'attention';
  summary: string;
  strengths: string[];
  watchPoints: string[];
  steps: string[];
}

export interface PsychTestDefinition {
  id: string;
  code: string;
  category: PsychTestCategoryId;
  title: string;
  subtitle: string;
  reference: string;
  timeframeHint: string;
  durationMin: number;
  scoringKind:
    | 'sum'
    | 'big5'
    | 'attachment'
    | 'values'
    | 'mbti'
    | 'enneagram'
    | 'riasec';
  recommendedPlan: 'anxiety' | 'mood' | 'balance';
  options: PsychTestOption[];
  subscales: PsychTestSubscale[];
  questions: PsychTestQuestion[];
  bands: PsychTestBand[];
  safetyQuestionIndex?: number;
  higherIsBetter?: boolean;
}

export interface PsychSubscaleScore {
  id: string;
  label: string;
  description: string;
  raw: number;
  max: number;
  percent: number;
  color: string;
  darkColor: string;
}

export interface PsychTestResultRecord {
  id: string;
  testId: string;
  testCode: string;
  testTitle: string;
  category: PsychTestCategoryId;
  scoringKind:
    | 'sum'
    | 'big5'
    | 'attachment'
    | 'values'
    | 'mbti'
    | 'enneagram'
    | 'riasec';
  resultCode?: string;
  totalScore: number;
  maxScore: number;
  percent: number;
  bandLabel: string;
  bandTone: 'calm' | 'mild' | 'moderate' | 'attention';
  summary: string;
  strengths: string[];
  watchPoints: string[];
  steps: string[];
  subscales: PsychSubscaleScore[];
  answers: number[];
  safetyTriggered?: boolean;
  attachmentQuadrant?: {
    anxietyPercent: number;
    avoidancePercent: number;
    style: 'secure' | 'anxious' | 'avoidant' | 'fearful';
  };
  createdAt: string;
}

export const PSYCH_TEST_CATEGORIES: PsychTestCategory[] = [
  {
    id: 'clinical',
    title: 'بالینی و خلق‌وخو',
    shortTitle: 'بالینی و خلق',
    description: 'پایش استاندارد اضطراب، خلق‌وخو و فشار روانی روزمره',
  },
  {
    id: 'sleep_energy',
    title: 'خواب و انرژی',
    shortTitle: 'خواب و انرژی',
    description: 'سنجش کیفیت خواب، بی‌خوابی شبانه و فرسودگی ذهنی',
  },
  {
    id: 'relationships',
    title: 'روابط و حد و مرز',
    shortTitle: 'روابط و مرزها',
    description: 'شناخت سبک دلبستگی و توان نه گفتن محترمانه در روابط',
  },
  {
    id: 'personality',
    title: 'شخصیت و خودشناسی',
    shortTitle: 'شخصیت و خود',
    description: 'ترسیم نیمرخ ۵ عاملی شخصیت و بررسی عزت‌نفس',
  },
  {
    id: 'mindfulness',
    title: 'تعادل ذهن و تاب‌آوری',
    shortTitle: 'تعادل و تاب‌آوری',
    description: 'شناخت کمال‌گرایی، خودانتقادی و قدرت بازیابی در روزهای سخت',
  },
];

const SCALE_FREQ_0_3: PsychTestOption[] = [
  {value: 0, label: 'اصلاً'},
  {value: 1, label: 'چند روز'},
  {value: 2, label: 'بیش از نیمی از روزها'},
  {value: 3, label: 'تقریباً هر روز'},
];

const SCALE_AGREE_0_4: PsychTestOption[] = [
  {value: 0, label: 'اصلاً'},
  {value: 1, label: 'به‌ندرت'},
  {value: 2, label: 'گاهی'},
  {value: 3, label: 'بیشتر اوقات'},
  {value: 4, label: 'همیشه'},
];

const SCALE_AGREE_0_3_ROSENBERG: PsychTestOption[] = [
  {value: 0, label: 'کاملاً مخالفم'},
  {value: 1, label: 'مخالفم'},
  {value: 2, label: 'موافقم'},
  {value: 3, label: 'کاملاً موافقم'},
];

const SCALE_LIKERT_0_4: PsychTestOption[] = [
  {value: 0, label: 'کاملاً مخالفم'},
  {value: 1, label: 'تا حدی مخالفم'},
  {value: 2, label: 'نظری ندارم'},
  {value: 3, label: 'تا حدی موافقم'},
  {value: 4, label: 'کاملاً موافقم'},
];

const SCALE_ISI_0_4: PsychTestOption[] = [
  {value: 0, label: 'هیچ'},
  {value: 1, label: 'خفیف'},
  {value: 2, label: 'متوسط'},
  {value: 3, label: 'شدید'},
  {value: 4, label: 'بسیار شدید'},
];

const BASE_PSYCH_TESTS: PsychTestDefinition[] = [
  // ---------- 1. CLINICAL ----------
  {
    id: 'gad7',
    code: 'GAD-7',
    category: 'clinical',
    title: 'سنجش اضطراب فراگیر',
    subtitle: 'بررسی استاندارد میزان نگرانی، بی‌قراری و تنش ذهنی در دو هفته اخیر',
    reference: 'مقیاس معتبر Spitzer و همکاران (GAD-7)',
    timeframeHint: 'در دو هفته گذشته، هر یک از موارد زیر چقدر برایت اتفاق افتاده است؟',
    durationMin: 2,
    scoringKind: 'sum',
    recommendedPlan: 'anxiety',
    options: SCALE_FREQ_0_3,
    subscales: [
      {
        id: 'cognitive',
        label: 'نگرانی ذهنی',
        description: 'تداوم فکرهای نگران‌کننده و سختی در متوقف کردن آن‌ها',
        color: '#2E5C8A',
        darkColor: '#8EC0EE',
      },
      {
        id: 'somatic',
        label: 'تنش و بی‌قراری بدنی',
        description: 'بی‌قراری، گوش‌به‌زنگ بودن و سختی در آرام گرفتن بدن',
        color: '#14534A',
        darkColor: '#75C2B2',
      },
      {
        id: 'emotional',
        label: 'حساسیت هیجانی',
        description: 'زودرنجی، تحریک‌پذیری و ترس از اتفاق ناخوشایند',
        color: '#9A6B26',
        darkColor: '#DDB976',
      },
    ],
    questions: [
      {text: 'احساس عصبی بودن، اضطراب یا گوش‌به‌زنگ بودن', subscaleId: 'somatic'},
      {text: 'ناتوانی در متوقف کردن یا کنترل نگرانی‌ها', subscaleId: 'cognitive'},
      {text: 'نگرانی بیش از حد درباره چیزهای مختلف', subscaleId: 'cognitive'},
      {text: 'دشواری در آرام گرفتن و استراحت کردن', subscaleId: 'somatic'},
      {text: 'بی‌قراری تا حدی که نشستن در یک جا برایم سخت باشد', subscaleId: 'somatic'},
      {text: 'زودرنج یا تحریک‌پذیر شدن سریع‌تر از معمول', subscaleId: 'emotional'},
      {text: 'احساس ترس از اینکه ممکن است اتفاق بدی بیفتد', subscaleId: 'emotional'},
    ],
    bands: [
      {
        maxScore: 4,
        label: 'سطح اضطراب پایین و آرام',
        tone: 'calm',
        summary: 'نشانه‌های اضطراب در سطح بسیار پایین و قابل مدیریت است؛ ریتم آرام‌سازی فعلی‌ات به‌خوبی از ذهنت محافظت می‌کند.',
        strengths: ['توانایی خوب در آرام گرفتن پس از فشارهای روزانه', 'تسلط مناسب بر نگرانی‌های تکراری'],
        watchPoints: ['در روزهای پرمشغله استراحت‌های کوتاه را حذف نکن'],
        steps: [
          'تنفس کوتاه روزانه را برای حفظ تعادل ادامه بده.',
          'هر شب چند دقیقه دور از اخبار و صفحه گوشی استراحت کن.',
        ],
      },
      {
        maxScore: 9,
        label: 'اضطراب خفیف',
        tone: 'mild',
        summary: 'کمی فشار و نگرانی در روزهایت دیده می‌شود که در موقعیت‌های شلوغ کاملاً طبیعی و قابل برگشت است.',
        strengths: ['آگاهی به‌موقع نسبت به فشارهای روزمره', 'فرصت بسیار خوب برای آرام‌سازی با ابزارهای ساده'],
        watchPoints: ['باقی ماندن نگرانی‌های کوچک پیش از خواب', 'افزایش تنش عضلانی در شانه‌ها و فک'],
        steps: [
          'روزی یک بار تمرین تنفس ۴-۶ یا آرام‌سازی عضلانی انجام بده.',
          'نگرانی‌های تکرارشونده را به «صندوقچه نگرانی» منتقل کن.',
          'مسیر ۷ روزه آرام‌سازی اضطراب را برای ایجاد ثبات آغاز کن.',
        ],
      },
      {
        maxScore: 14,
        label: 'اضطراب متوسط',
        tone: 'moderate',
        summary: 'ذهن و بدنت در بخش بزرگی از روز در حالت هشدار مانده‌اند. الان وقت مهربانی بیشتر با خودت و کم کردن بارهای اضافی است.',
        strengths: ['صداقت با خودت در ثبت واقعی حال این روزها'],
        watchPoints: ['کاهش کیفیت خواب یا تمرکز', 'خستگی ناشی از گوش‌به‌زنگ بودن مداوم'],
        steps: [
          'از ابزار «فکرسنج» برای سبک کردن فکرهای فاجعه‌ساز استفاده کن.',
          'کافئین و اخبار را در ساعت‌های پایانی روز محدود کن.',
          'اگر این روند چند هفته ادامه داشت، گفت‌وگو با یک روان‌شناس کمک بزرگی است.',
        ],
      },
      {
        maxScore: 21,
        label: 'اضطراب بالا — نیازمند حمایت',
        tone: 'attention',
        summary: 'فشار روانی این روزها برایت سنگین شده است و کاملاً سزاوار این هستی که این بار را تنها به دوش نکشی.',
        strengths: ['انجام این ارزیابی نشانه‌ی مراقبت و احترام به سلامتی خودت است'],
        watchPoints: ['تداوم اضطراب شدید می‌تواند خواب و توان جسمی را تحلیل ببرد'],
        steps: [
          'یک جلسه گفت‌وگوی آرام با مشاور متخصص رزرو کن.',
          'در لحظه‌های اوج اضطراب از بخش «تنفس و آرامش فوری» کمک بگیر.',
          'بار کاری امروز را سبک کن و فقط روی قدم‌های ضروری همین ساعت تمرکز کن.',
        ],
      },
    ],
  },
  {
    id: 'phq9',
    code: 'PHQ-9',
    category: 'clinical',
    title: 'سنجش خلق‌وخو و افسردگی',
    subtitle: 'ارزیابی دقیق میزان انرژی، انگیزه، تمرکز و حال عاطفی در دو هفته گذشته',
    reference: 'مقیاس معتبر Kroenke و همکاران (PHQ-9)',
    timeframeHint: 'در دو هفته گذشته، هر یک از موارد زیر چقدر تو را درگیر کرده است؟',
    durationMin: 3,
    scoringKind: 'sum',
    recommendedPlan: 'mood',
    options: SCALE_FREQ_0_3,
    safetyQuestionIndex: 8,
    subscales: [
      {
        id: 'affect',
        label: 'خلق و انگیزه',
        description: 'میزان علاقه به فعالیت‌ها و حال عاطفی عمومی',
        color: '#14534A',
        darkColor: '#75C2B2',
      },
      {
        id: 'somatic',
        label: 'انرژی و جسم',
        description: 'خواب، انرژی بدنی و تغییر در اشتها یا ریتم حرکت',
        color: '#2E5C8A',
        darkColor: '#8EC0EE',
      },
      {
        id: 'cognitive',
        label: 'تمرکز و نگاه به خود',
        description: 'کیفیت تمرکز، احساس ارزشمندی و سبک فکری',
        color: '#8C5F20',
        darkColor: '#DDB976',
      },
    ],
    questions: [
      {text: 'کم‌علاقگی یا بی‌لذتی در انجام کارهای روزانه', subscaleId: 'affect'},
      {text: 'احساس غم، دلسردی یا ناامیدی', subscaleId: 'affect'},
      {text: 'مشکل در به خواب رفتن، بیدار ماندن یا خواب زیاد', subscaleId: 'somatic'},
      {text: 'احساس خستگی مداوم یا کمبود انرژی', subscaleId: 'somatic'},
      {text: 'کم‌اشتهایی یا پرخوری بیش از معمول', subscaleId: 'somatic'},
      {text: 'احساس بد نسبت به خود یا احساس شکست و ناکافی بودن', subscaleId: 'cognitive'},
      {text: 'دشواری در تمرکز روی کارها، مطالعه یا خواندن', subscaleId: 'cognitive'},
      {text: 'کند شدن یا بی‌قراری غیرعادی در حرکات و صحبت کردن', subscaleId: 'somatic'},
      {
        text: 'فکرهای سنگین و بی‌معنی بودن ادامه مسیر یا آسیب زدن به خود',
        subscaleId: 'cognitive',
      },
    ],
    bands: [
      {
        maxScore: 4,
        label: 'خلق متعادل و باثبات',
        tone: 'calm',
        summary: 'انرژی و خلق‌وخوی تو در وضعیت متعادلی قرار دارد؛ پیوند خوبی با فعالیت‌های روزانه‌ات دیده می‌شود.',
        strengths: ['انگیزه و نشاط مناسب در کارهای روزمره', 'تعادل قابل قبول در انرژی و خواب'],
        watchPoints: ['حفظ خواب منظم و ارتباط با افراد نزدیک'],
        steps: [
          'ثبت کوتاه لحظه‌های خوب و شکرگزاری را ادامه بده.',
          'یک فعالیت لذت‌بخش ساده را در برنامه هفته‌ات ثابت نگه دار.',
        ],
      },
      {
        maxScore: 9,
        label: 'بی‌حوصلگی یا افت خلق خفیف',
        tone: 'mild',
        summary: 'کمی خستگی و کم‌انگیزگی در روزهایت احساس می‌شود. قدم‌های کوچک و مهربانانه به‌سرعت حال‌وهوایت را سبک‌تر می‌کنند.',
        strengths: ['توانایی تشخیص افت انرژی پیش از عمیق شدن آن'],
        watchPoints: ['به تعویق انداختن کارهای ساده لذت‌بخش', 'کم شدن تحرک و نور روزانه'],
        steps: [
          'روزی ۱۰ تا ۱۵ دقیقه پیاده‌روی در نور طبیعی داشته باش.',
          'کارهای بزرگ را به قدم‌های ۵ دقیقه‌ای بشکن.',
          'برنامه ۷ روزه بازگشت انرژی را امتحان کن.',
        ],
      },
      {
        maxScore: 14,
        label: 'نشانه‌های متوسط افت خلق',
        tone: 'moderate',
        summary: 'این روزها فشار روحی و خستگی بخش بزرگی از انرژی‌ات را گرفته است. حق داری از سرعت روزهایت کم کنی و حمایت بگیری.',
        strengths: ['شجاعت در دیدن و نام‌گذاری احساس‌های واقعی'],
        watchPoints: ['فاصله گرفتن از ارتباط‌های امن', 'قضاوت سخت‌گیرانه نسبت به عملکرد خود'],
        steps: [
          'با یک دوست مطمئن یا عضو خانواده کمی صحبت کن.',
          'گفت‌وگوی حمایتی با یک روان‌شناس را به‌طور جدی در نظر بگیر.',
          'از ابزار «فکرسنج» برای ملایم‌تر کردن نگاه به خودت استفاده کن.',
        ],
      },
      {
        maxScore: 27,
        label: 'افت خلق قابل توجه — نیازمند همراهی تخصصی',
        tone: 'attention',
        summary: 'شرایطی که تجربه می‌کنی واقعاً سنگین است، اما لازم نیست تنها بمانی؛ کمک تخصصی می‌تواند مسیر را برایت روشن‌تر و سبک‌تر کند.',
        strengths: ['قدم گذاشتن برای شناخت وضعیت، خود آغاز تغییر و مراقبت است'],
        watchPoints: ['اگر فکر آسیب به خود داری، فوراً با شماره‌های ۱۲۳ یا ۱۴۸۰ یا فردی مطمئن تماس بگیر'],
        steps: [
          'در اولین فرصت با یک روان‌شناس یا روان‌پزشک گفت‌وگو کن.',
          'از یکی از نزدیکان بخواه در این روزها بیشتر کنارت باشد.',
          'انتظارهای سنگین از خودت را کنار بگذار و روی نیازهای پایه (خواب، غذا، آب) تمرکز کن.',
        ],
      },
    ],
  },
  {
    id: 'pss10',
    code: 'PSS-10',
    category: 'clinical',
    title: 'مقیاس استرس ادراک‌شده',
    subtitle: 'اینکه ذهن تو فشار و پیش‌بینی‌ناپذیری اتفاق‌های ماه گذشته را چقدر سنگین حس کرده است',
    reference: 'مقیاس استاندارد Cohen و همکاران (PSS-10)',
    timeframeHint: 'در یک ماه گذشته، هر یک از احساس‌های زیر را چقدر تجربه کرده‌ای؟',
    durationMin: 3,
    scoringKind: 'sum',
    recommendedPlan: 'anxiety',
    options: SCALE_AGREE_0_4,
    subscales: [
      {
        id: 'helplessness',
        label: 'احساس فشار و خارج از کنترل بودن',
        description: 'میزان غافلگیری و انباشته شدن کارها و تنش‌ها',
        color: '#9E473C',
        darkColor: '#E1988E',
      },
      {
        id: 'self_efficacy',
        label: 'افت حس تسلط و مقابله',
        description: 'احساس اینکه چقدر توان مدیریت چالش‌ها را در خودت می‌بینی',
        color: '#2E5C8A',
        darkColor: '#8EC0EE',
      },
    ],
    questions: [
      {text: 'از اتفاقی که به‌طور غیرمنتظره افتاده، ناراحت و به‌هم‌ریخته شدم', subscaleId: 'helplessness'},
      {text: 'احساس کردم نمی‌توانم اتفاق‌های مهم زندگی‌ام را کنترل کنم', subscaleId: 'helplessness'},
      {text: 'احساس تنش، عصبی بودن و استرس داشتم', subscaleId: 'helplessness'},
      {text: 'مطمئن بودم از پس مشکلات شخصی‌ام برمی‌آیم', subscaleId: 'self_efficacy', reverse: true},
      {text: 'احساس کردم اوضاع آن‌طور که می‌خواهم پیش می‌رود', subscaleId: 'self_efficacy', reverse: true},
      {text: 'متوجه شدم نمی‌توانم از پس تمام کارهایی که باید انجام دهم بربیایم', subscaleId: 'helplessness'},
      {text: 'توانستم عصبانیت و آزردگی‌هایم را خوب مدیریت کنم', subscaleId: 'self_efficacy', reverse: true},
      {text: 'احساس کردم بر اوضاع و کارهایم مسلط هستم', subscaleId: 'self_efficacy', reverse: true},
      {text: 'بابت چیزهایی که خارج از کنترل من بود، عصبانی شدم', subscaleId: 'helplessness'},
      {text: 'حس کردم مشکلات انباشته شده‌اند و از عهده‌شان برنمی‌آیم', subscaleId: 'helplessness'},
    ],
    bands: [
      {
        maxScore: 13,
        label: 'استرس پایین و قابل کنترل',
        tone: 'calm',
        summary: 'احساس تسلط و انعطاف خوبی در برابر فشارهای ماه گذشته داشتی.',
        strengths: ['تعادل مناسب میان خواسته‌های زندگی و توان ذهنی', 'خودباوری خوب هنگام مواجهه با تغییر'],
        watchPoints: ['حفظ مرز میان کار و استراحت'],
        steps: ['عادت‌های ساده مراقبت از خود را ادامه بده.', 'گاه‌به‌گاه یک استراحت کامل بدون کار برای خودت در نظر بگیر.'],
      },
      {
        maxScore: 26,
        label: 'استرس متوسط',
        tone: 'moderate',
        summary: 'بار مسئولیت‌ها یا پیش‌بینی‌ناپذیری این ماه گاهی از تو انرژی بیشتری گرفته است؛ زمان بازچینی اولویت‌هاست.',
        strengths: ['توانایی ادامه مسیر با وجود فشارها'],
        watchPoints: ['به تعویق انداختن استراحت تا پایان تمام کارها', 'انباشته‌شدن نگرانی‌های کوچک'],
        steps: [
          'در صندوقچه نگرانی مشخص کن چه چیزهایی واقعی دست توست و چه چیزهایی نه.',
          'یکی از کارهای غیرضروری هفته را حذف یا به دیگران واگذار کن.',
          'بین کارها دو وقفه‌ی ۵ دقیقه‌ای برای تنفس بگذار.',
        ],
      },
      {
        maxScore: 40,
        label: 'استرس بالا و فرساینده',
        tone: 'attention',
        summary: 'فشار ذهنی ماه گذشته فراتر از ظرفیت معمول یک نفر بوده است. اکنون نیاز به سبک‌تر کردن فوری بارها و دریافت حمایت داری.',
        strengths: ['دقت به وضعیت واقعی جسم و ذهنت در زمان مناسب'],
        watchPoints: ['فرسایش تمرکز، خواب و تحمل عاطفی در صورت تداوم'],
        steps: [
          'گفت‌وگو با یک مشاور برای تقسیم‌بندی فشار و یافتن راهکار عملی را آغاز کن.',
          'هر روز یک بازه‌ی استراحت بدون گوشی و بدون انتظار برای بهره‌وری بساز.',
        ],
      },
    ],
  },

  // ---------- 2. SLEEP & ENERGY ----------
  {
    id: 'isi7',
    code: 'ISI-7',
    category: 'sleep_energy',
    title: 'شاخص شدت بی‌خوابی',
    subtitle: 'سنجش تخصصی دشواری در شروع خواب، بیداری شبانه و اثر آن بر نشاط روزانه',
    reference: 'شاخص بالینی Morin (Insomnia Severity Index)',
    timeframeHint: 'وضعیت خواب خود را در دو هفته گذشته چطور ارزیابی می‌کنی؟',
    durationMin: 2,
    scoringKind: 'sum',
    recommendedPlan: 'balance',
    options: SCALE_ISI_0_4,
    subscales: [
      {
        id: 'sleep_pattern',
        label: 'شروع و تداوم خواب',
        description: 'مشکل در به خواب رفتن، بیدار شدن میانه شب یا سحرخیزی ناخواسته',
        color: '#2E5C8A',
        darkColor: '#8EC0EE',
      },
      {
        id: 'daytime_impact',
        label: 'اثر بر روز و انرژی',
        description: 'تاثیر کیفیت خواب بر تمرکز، خلق و کارهای روزانه',
        color: '#9A6B26',
        darkColor: '#DDB976',
      },
      {
        id: 'satisfaction',
        label: 'رضایت و نگرانی درباره خواب',
        description: 'میزان نارضایتی یا دغدغه ذهنی پیرامون الگوی خواب',
        color: '#14534A',
        darkColor: '#75C2B2',
      },
    ],
    questions: [
      {text: 'شدت دشواری در به خواب رفتن در آغاز شب', subscaleId: 'sleep_pattern'},
      {text: 'شدت مشکل در تداوم خواب و بیدار شدن‌های میانه شب', subscaleId: 'sleep_pattern'},
      {text: 'شدت مشکل در بیدار شدن خیلی زودتر از ساعت دلخواه', subscaleId: 'sleep_pattern'},
      {text: 'میزان نارضایتی تو از الگوی خواب فعلی‌ات', subscaleId: 'satisfaction'},
      {text: 'چقدر مشکل خوابت روی عملکرد روزانه (خستگی، تمرکز، حال‌وهوا) اثر گذاشته است؟', subscaleId: 'daytime_impact'},
      {text: 'چقدر فکر می‌کنی مشکل خوابت برای دیگران محسوس و قابل مشاهده است؟', subscaleId: 'daytime_impact'},
      {text: 'چقدر درباره مشکل خوابت نگران یا آزرده‌خاطر هستی؟', subscaleId: 'satisfaction'},
    ],
    bands: [
      {
        maxScore: 7,
        label: 'خواب سالم و بدون بی‌خوابی',
        tone: 'calm',
        summary: 'الگوی خواب تو آرام و کارآمد است و انرژی مناسبی برای روزهایت می‌سازد.',
        strengths: ['ریتم شبانه‌روزی پایدار و کیفیت استراحت خوب'],
        watchPoints: ['حفظ ساعت خواب نسبتاً ثابت در پایان هفته'],
        steps: ['ثبت خواب را هر از چند گاهی برای حفظ تعادل ادامه بده.'],
      },
      {
        maxScore: 14,
        label: 'بی‌خوابی خفیف یا زیرآستانه‌ای',
        tone: 'mild',
        summary: 'گاهی به خواب رفتن یا بیدار ماندن آرام برایت سخت‌تر می‌شود؛ چند تغییر کوچک بهداشت خواب اثر بسیار خوبی دارد.',
        strengths: ['شرایط بسیار خوب برای اصلاح ریتم خواب با تمرین‌های رفتاری'],
        watchPoints: ['استفاده از گوشی در رختخواب', 'نوشیدن چای پررنگ یا قهوه در عصر'],
        steps: [
          'ساعت خواب و بیداری را حتی در روزهای تعطیل نزدیک هم نگه دار.',
          'نیم ساعت قبل از خواب از صدای باران یا تنفس ۴-۷-۸ بخش آرامش استفاده کن.',
          'نتایج خوابت را در نمودار هفتگی خواب و کیفیت استراحت پیگیری کن.',
        ],
      },
      {
        maxScore: 21,
        label: 'بی‌خوابی متوسط',
        tone: 'moderate',
        summary: 'کیفیت خواب تو به‌طور واضح روی خستگی و تمرکز روزانه‌ات اثر گذاشته است. رسیدگی منظم به روتین شبانه اولویت مهمی است.',
        strengths: ['شناخت دقیق نقاطی که خواب تو را آشفته می‌کند'],
        watchPoints: ['باقی ماندن طولانی در تخت بدون خواب', 'افزایش نگرانی از «نخوابیدن»'],
        steps: [
          'دوره ۲۱ روزه «خواب بهتر و منظم» را از بخش برنامه‌ها آغاز کن.',
          'اگر بیش از ۲۰ دقیقه خوابت نبرد، آرام بلند شو و با نور کم کاری آرام انجام بده.',
          'مشورت با روان‌شناس خواب یا پزشک عمومی را در برنامه بگذار.',
        ],
      },
      {
        maxScore: 28,
        label: 'بی‌خوابی شدید — نیازمند بررسی تخصصی',
        tone: 'attention',
        summary: 'کم‌خوابی مداوم فشار واقعی به مغز و بدن وارد می‌کند؛ درمان‌های غیردارویی مثل CBT-I و مشاوره پزشکی نتایج بسیار خوبی دارند.',
        strengths: ['تصمیم به بررسی ریشه‌ای و علمی مشکل خواب'],
        watchPoints: ['از مصرف خودسرانه داروهای خواب‌آور خودداری کن'],
        steps: [
          'با پزشک یا متخصص خواب (CBT-I) مشورت کن.',
          'سابقه خواب و نمودار کیفیت استراحتت را همراه داشته باش تا بررسی دقیق‌تر شود.',
        ],
      },
    ],
  },
  {
    id: 'burnout_pro',
    code: 'BO-8',
    category: 'sleep_energy',
    title: 'فرسودگی و خستگی ذهنی',
    subtitle: 'بررسی خستگی عاطفی، فاصله‌گیری ذهنی و حس توانمندی در کار، درس یا مراقبت',
    reference: 'الهام‌گرفته از سه مؤلفه فرسودگی Maslach',
    timeframeHint: 'در یک ماه اخیر، این وضعیت‌ها چقدر برایت صادق بوده‌اند؟',
    durationMin: 2,
    scoringKind: 'sum',
    recommendedPlan: 'balance',
    options: SCALE_AGREE_0_4,
    subscales: [
      {
        id: 'exhaustion',
        label: 'خستگی عاطفی و جسمی',
        description: 'تحلیل انرژی حتی بعد از استراحت کوتاه',
        color: '#9E473C',
        darkColor: '#E1988E',
      },
      {
        id: 'detachment',
        label: 'فاصله‌گیری ذهنی',
        description: 'کم شدن انگیزه، حس بی‌تفاوتی یا تحمل پایین',
        color: '#8C5F20',
        darkColor: '#DDB976',
      },
      {
        id: 'efficacy',
        label: 'کاهش حس کفایت',
        description: 'احساس کم‌اثر بودن تلاش‌ها و فرسایش تمرکز',
        color: '#2E5C8A',
        darkColor: '#8EC0EE',
      },
    ],
    questions: [
      {text: 'صبح‌ها حتی بعد از خواب، هنوز احساس خستگی و سنگینی می‌کنم', subscaleId: 'exhaustion'},
      {text: 'در پایان روز حس می‌کنم تمام باتری عاطفی‌ام خالی شده است', subscaleId: 'exhaustion'},
      {text: 'برای شروع کارهای ساده هم به سختی انرژی پیدا می‌کنم', subscaleId: 'exhaustion'},
      {text: 'تحمل اشتباه یا درخواست دیگران برایم کمتر شده است', subscaleId: 'detachment'},
      {text: 'کارها یا مسئولیت‌هایی که قبلاً معنا داشتند، الان بی‌تفاوت و خسته‌کننده‌اند', subscaleId: 'detachment'},
      {text: 'در ذهنم مدام دنبال یک سکوت کامل و دوری از همه هستم', subscaleId: 'detachment'},
      {text: 'حس می‌کنم هر چقدر تلاش می‌کنم باز هم به اندازه کافی پیش نمی‌روم', subscaleId: 'efficacy'},
      {text: 'هنگام کار یا درس، توان تمرکز و خلاقیتم به‌خوبی قبل نیست', subscaleId: 'efficacy'},
    ],
    bands: [
      {
        maxScore: 10,
        label: 'انرژی متعادل و سالم',
        tone: 'calm',
        summary: 'تعادل مناسبی میان صرف انرژی و بازیابی داری و نشانه‌های فرسودگی پایین است.',
        strengths: ['توان خوب در حفظ علاقه و انرژی در مسئولیت‌ها'],
        watchPoints: ['از یاد نبردن استراحت‌های کوچک در اوج کار'],
        steps: ['یک تایم استراحت کوتاه روزانه بدون صفحه گوشی را حفظ کن.'],
      },
      {
        maxScore: 21,
        label: 'نشانه‌های میانی فرسودگی',
        tone: 'moderate',
        summary: 'انرژی‌ات آرام‌آرام در حال فرسایش است؛ قبل از اینکه به خستگی عمیق برسد، وقت بازنگری در بار کاری و استراحت واقعی است.',
        strengths: ['تشخیص زودهنگام قبل از رسیدن به توقف کامل'],
        watchPoints: ['سخت‌گیری روی خود هنگام افت تمرکز'],
        steps: [
          'امروز حداقل یک کار غیرضروری را به بعد موکول کن.',
          'زمان استراحت واقعی را مثل یک قرار مهم در تقویمت بنویس.',
          'در بخش «روابط و مرزها» تست نه گفتن را هم بررسی کن.',
        ],
      },
      {
        maxScore: 32,
        label: 'فرسودگی ذهنی بالا',
        tone: 'attention',
        summary: 'ذهن و جسمت مدت‌هاست بیشتر از حد توان کار کرده‌اند؛ این خستگی نشانه‌ی ضعف نیست، نشانه‌ی نیاز جدی به مراقبت و بازسازی است.',
        strengths: ['متوقف شدن و دیدن نیاز واقعی بدنت'],
        watchPoints: ['تداوم این روند می‌تواند به بی‌انگیزگی شدید یا علائم بدنی منجر شود'],
        steps: [
          'تا جای ممکن چند روز بار کاری را سبک کن و استراحت کامل داشته باش.',
          'با یک مشاور درباره تنظیم حد و مرزهای کار و مراقبت گفت‌وگو کن.',
        ],
      },
    ],
  },

  // ---------- 3. RELATIONSHIPS & BOUNDARIES ----------
  {
    id: 'attachment',
    code: 'ECR-12',
    category: 'relationships',
    title: 'سبک دلبستگی در روابط',
    subtitle: 'ترسیم دو محور علمی اضطراب دلبستگی و اجتناب دلبستگی برای شناخت الگوی عاطفی‌ات',
    reference: 'الهام‌گرفته از پرسشنامه ECR-S (دو‌بعدی)',
    timeframeHint: 'به احساس کلی‌ات در روابط صمیمی و مهم زندگی فکر کن:',
    durationMin: 4,
    scoringKind: 'attachment',
    recommendedPlan: 'balance',
    options: SCALE_LIKERT_0_4,
    subscales: [
      {
        id: 'anxiety',
        label: 'اضطراب دلبستگی',
        description: 'نگرانی از رها شدن، تغییر احساس طرف مقابل یا نیاز شدید به اطمینان‌بخشی',
        color: '#9A6B26',
        darkColor: '#DDB976',
      },
      {
        id: 'avoidance',
        label: 'اجتناب دلبستگی',
        description: 'ناراحتی از نزدیکی بیش از حد، سختی در تکیه کردن و ترجیح فاصله عاطفی',
        color: '#2E5C8A',
        darkColor: '#8EC0EE',
      },
    ],
    questions: [
      {text: 'نگرانم که افراد نزدیکم مرا رها کنند یا علاقه‌شان را از دست بدهند', subscaleId: 'anxiety'},
      {text: 'اگر پاسخی دیر برسد، ذهنم سریع سراغ سناریوی ناراحت‌کننده می‌رود', subscaleId: 'anxiety'},
      {text: 'برای آرام شدن در رابطه، به اطمینان‌بخشی مداوم طرف مقابل نیاز دارم', subscaleId: 'anxiety'},
      {text: 'گاهی ترس از طرد شدن باعث می‌شود خیلی نگران حفظ رابطه باشم', subscaleId: 'anxiety'},
      {text: 'وقتی کسی از من فاصله می‌گیرد، به‌شدت مضطرب و بی‌قرار می‌شوم', subscaleId: 'anxiety'},
      {text: 'می‌ترسم احساسات واقعی‌ام از طرف مقابل عمیق‌تر باشد و آسیب ببینم', subscaleId: 'anxiety'},
      {text: 'نشان دادن احساسات عمیق و آسیب‌پذیری‌هایم برایم بسیار دشوار است', subscaleId: 'avoidance'},
      {text: 'وقتی کسی خیلی به من نزدیک می‌شود، ناخودآگاه دوست دارم کمی فاصله بگیرم', subscaleId: 'avoidance'},
      {text: 'ترجیح می‌دهم مشکلاتم را خودم تنها حل کنم تا اینکه به کسی تکیه کنم', subscaleId: 'avoidance'},
      {text: 'اعتماد کامل به دیگران در مسائل عاطفی برایم راحت نیست', subscaleId: 'avoidance'},
      {text: 'در بیان نیازهایم به کمک یا حمایت، احساس معذب بودن می‌کنم', subscaleId: 'avoidance'},
      {text: 'حس می‌کنم تکیه کردن به دیگران می‌تواند استقلال مرا تهدید کند', subscaleId: 'avoidance'},
    ],
    bands: [
      {
        maxScore: 48,
        label: 'الگوی دلبستگی شناسایی شد',
        tone: 'calm',
        summary: 'سبک دلبستگی بر اساس دو محور اضطراب و اجتناب در نمودار دو‌بعدی پایین محاسبه شده است.',
        strengths: ['آگاهی از نیازهای عاطفی و الگوی نزدیکی‌ات در روابط'],
        watchPoints: ['سبک دلبستگی ثابت و تغییرناپذیر نیست و با آگاهی و روابط امن نرم‌تر می‌شود'],
        steps: ['در گفت‌وگوها نیازت را شفاف، آرام و بدون حدس زدن بیان کن.'],
      },
    ],
  },
  {
    id: 'boundaries',
    code: 'BND-8',
    category: 'relationships',
    title: 'نه گفتن و حد و مرز سالم',
    subtitle: 'سنجش توان بیان نیازها، گفتن «نه» محترمانه و رهایی از عذاب وجدان در تعارف‌ها',
    reference: 'پرسشنامه کاربردی مرزبندی سالم در روابط',
    timeframeHint: 'در ارتباط با خانواده، دوستان و محیط کار این جملات چقدر شبیه توست؟',
    durationMin: 2,
    scoringKind: 'sum',
    recommendedPlan: 'balance',
    options: SCALE_AGREE_0_4,
    subscales: [
      {
        id: 'people_pleasing',
        label: 'تعارف و راضی نگه داشتن دیگران',
        description: 'موافقت خلاف میل باطنی از ترس ناراحتی اطرافیان',
        color: '#9A6B26',
        darkColor: '#DDB976',
      },
      {
        id: 'guilt',
        label: 'عذاب وجدان پس از مرزبندی',
        description: 'سختی در آرام ماندن بعد از نه گفتن یا بیان دلخوری',
        color: '#14534A',
        darkColor: '#75C2B2',
      },
    ],
    questions: [
      {text: 'وقتی درخواست کسی برایم سخت است، باز هم می‌گویم چشم', subscaleId: 'people_pleasing'},
      {text: 'نگرانی از ناراحت شدن دیگران برایم مهم‌تر از خستگی خودم است', subscaleId: 'people_pleasing'},
      {text: 'گاهی کارهایی را به دوش می‌کشم که مسئولیت خودم نیست', subscaleId: 'people_pleasing'},
      {text: 'وقتی از حرفی دلخور می‌شوم، ترجیح می‌دهم سکوت کنم و در خودم بریزم', subscaleId: 'people_pleasing'},
      {text: 'بعد از نه گفتن، تا مدت طولانی احساس عذاب وجدان می‌کنم', subscaleId: 'guilt'},
      {text: 'برای رد کردن یک دعوت، احساس می‌کنم باید توضیح طولانی و بهانه بیاورم', subscaleId: 'guilt'},
      {text: 'اگر کسی از دست من ناراحت شود، حتی اگر تقصیری نداشته باشم مضطرب می‌شوم', subscaleId: 'guilt'},
      {text: 'سخت است بگویم الان خسته‌ام و به زمان تنها نیاز دارم', subscaleId: 'guilt'},
    ],
    bands: [
      {
        maxScore: 10,
        label: 'مرزبندی سالم و احترام متقابل',
        tone: 'calm',
        summary: 'تعادل بسیار خوبی میان همدلی با دیگران و مراقبت از توان خودت برقرار کرده‌ای.',
        strengths: ['توان بیان روشن نیازها بدون خشم یا عذاب وجدان', 'حفظ انرژی در روابط طولانی‌مدت'],
        watchPoints: ['انعطاف همراه با حفظ احترام متقابل'],
        steps: ['همین سبک شفاف و محترمانه را در موقعیت‌های جدید هم ادامه بده.'],
      },
      {
        maxScore: 21,
        label: 'در حال یادگیری حد و مرز',
        tone: 'mild',
        summary: 'در بسیاری از موقعیت‌ها خوب عمل می‌کنی، اما در برخی روابط نزدیک یا تعارفی هنوز دچار تردید می‌شوی.',
        strengths: ['درک خوب از احساسات اطرافیان و اهمیت صلح در روابط'],
        watchPoints: ['انباشته شدن خستگی پنهان پس از بله گفتن‌های اجباری'],
        steps: [
          'قبل از جواب دادن، جمله «بذار برنامه‌ام را ببینم و خبر می‌دهم» را تمرین کن.',
          'یک «نه» کوتاه، آرام و بدون توضیح اضافی را در موقعیتی کوچک امتحان کن.',
        ],
      },
      {
        maxScore: 32,
        label: 'نیاز جدی به تقویت حد و مرز',
        tone: 'moderate',
        summary: 'بخش بزرگی از انرژی عاطفی‌ات صرف راضی نگه داشتن دیگران می‌شود و این به‌تدریج خستگی و رنجش خاموش می‌سازد.',
        strengths: ['دلسوزی و مسئولیت‌پذیری بالا نسبت به دیگران'],
        watchPoints: ['فراموش کردن نیازهای خودت و خطر فرسودگی در روابط'],
        steps: [
          'از ابزار «تعارف‌سنج» در بخش همراه برای نوشتن جواب‌های محترمانه کمک بگیر.',
          'یادآوری کن: «نه گفتن به یک درخواست، نه گفتن به خودِ آن شخص نیست.»',
        ],
      },
    ],
  },

  // ---------- 4. PERSONALITY & SELF ----------
  {
    id: 'big5',
    code: 'OCEAN-15',
    category: 'personality',
    title: 'نیمرخ ۵ عاملی شخصیت',
    subtitle: 'ترسیم نمودار رادار شخصیت تو بر اساس ۵ بعد معتبر روان‌شناسی مدرن',
    reference: 'مدل پنج عاملی Big Five (BFI-S کوتاه)',
    timeframeHint: 'هر جمله چقدر دقیق ویژگی همیشگی شخصیت تو را توصیف می‌کند؟',
    durationMin: 4,
    scoringKind: 'big5',
    recommendedPlan: 'balance',
    options: SCALE_LIKERT_0_4,
    subscales: [
      {
        id: 'openness',
        label: 'گشودگی به تجربه',
        description: 'کنجکاوی ذهنی، خلاقیت و استقبال از ایده‌های تازه',
        color: '#2E5C8A',
        darkColor: '#8EC0EE',
      },
      {
        id: 'conscientiousness',
        label: 'وظیفه‌شناسی',
        description: 'نظم، برنامه‌ریزی، پایداری و پیگیری اهداف',
        color: '#14534A',
        darkColor: '#75C2B2',
      },
      {
        id: 'extraversion',
        label: 'برون‌گرایی',
        description: 'انرژی گرفتن از جمع، صمیمیت و گفت‌وگو',
        color: '#9A6B26',
        darkColor: '#DDB976',
      },
      {
        id: 'agreeableness',
        label: 'توافق‌پذیری',
        description: 'همدلی، همکاری، مهربانی و توجه به حال دیگران',
        color: '#4F7F6C',
        darkColor: '#8CC4AE',
      },
      {
        id: 'stability',
        label: 'ثبات هیجانی',
        description: 'آرامش درونی و تاب‌آوری در برابر نوسان‌های احساسی',
        color: '#7A6B58',
        darkColor: '#C9B9A6',
      },
    ],
    questions: [
      {text: 'از ایده‌های تازه، هنر و یادگیری موضوعات جدید لذت می‌برم', subscaleId: 'openness'},
      {text: 'قوه تخیل فعالی دارم و دنیا را از زاویه‌های متفاوت می‌بینم', subscaleId: 'openness'},
      {text: 'معمولاً ترجیح می‌دهم همیشه همان کارهای تکراری و آشنا را انجام دهم', subscaleId: 'openness', reverse: true},
      {text: 'کارهایم را با نظم و برنامه‌ریزی به سرانجام می‌رسانم', subscaleId: 'conscientiousness'},
      {text: 'در انجام مسئولیت‌ها دقیق و قابل اعتماد هستم', subscaleId: 'conscientiousness'},
      {text: 'اغلب کارها را تا لحظه آخر به تعویق می‌اندازم', subscaleId: 'conscientiousness', reverse: true},
      {text: 'در جمع‌ها راحت صحبت می‌کنم و ارتباط برقرار کردن برایم دلپذیر است', subscaleId: 'extraversion'},
      {text: 'از معاشرت و فعالیت‌های اجتماعی انرژی می‌گیرم', subscaleId: 'extraversion'},
      {text: 'معمولاً خیلی کم‌حرف و کناره‌گیر هستم', subscaleId: 'extraversion', reverse: true},
      {text: 'به احساسات دیگران اهمیت می‌دهم و اهل همدلی هستم', subscaleId: 'agreeableness'},
      {text: 'به‌طور کلی بخشنده و اهل همکاری با اطرافیان هستم', subscaleId: 'agreeableness'},
      {text: 'گاهی نسبت به دیگران بیش از حد سرد یا بی‌تفاوت می‌شوم', subscaleId: 'agreeableness', reverse: true},
      {text: 'در موقعیت‌های پراسترس می‌توانم آرامش خودم را حفظ کنم', subscaleId: 'stability'},
      {text: 'به ندرت بدون دلیل مشخص دچار تنش یا نوسان خلق می‌شوم', subscaleId: 'stability'},
      {text: 'خیلی زود نگران می‌شوم و استرس می‌گیرم', subscaleId: 'stability', reverse: true},
    ],
    bands: [
      {
        maxScore: 60,
        label: 'نیمرخ ۵ عاملی ترسیم شد',
        tone: 'calm',
        summary: 'هر ترکیبی از این پنج ویژگی نقاط قوت منحصربه‌فرد خودش را دارد؛ این نمودار برای شناخت خود است، نه برچسب زدن.',
        strengths: ['ترسیم شفاف ترجیحات فکری، اجتماعی و کاری تو در نمودار رادار'],
        watchPoints: ['از مقایسه ویژگی‌هایت با دیگران پرهیز کن؛ تعادل هر فرد متفاوت است'],
        steps: ['قوی‌ترین بعدت را برای رشد انتخاب کن و به بعدی که نیاز به مراقبت دارد توجه مهربانانه بده.'],
      },
    ],
  },
  {
    id: 'rosenberg',
    code: 'RSES-10',
    category: 'personality',
    title: 'عزت‌نفس روزنبرگ',
    subtitle: 'سنجش استاندارد احساس ارزشمندی، احترام به خود و گفت‌وگوی درونی',
    reference: 'مقیاس کلاسیک Morris Rosenberg (RSES)',
    timeframeHint: 'با هر یک از جمله‌های زیر تا چه اندازه موافق یا مخالف هستی؟',
    durationMin: 3,
    scoringKind: 'sum',
    higherIsBetter: true,
    recommendedPlan: 'mood',
    options: SCALE_AGREE_0_3_ROSENBERG,
    subscales: [
      {
        id: 'self_worth',
        label: 'احساس ارزشمندی مثبت',
        description: 'باور به شایستگی، توانایی‌ها و پذیرش خود',
        color: '#14534A',
        darkColor: '#75C2B2',
      },
      {
        id: 'self_acceptance',
        label: 'رهایی از خودانتقادی',
        description: 'فاصله گرفتن از تحقیر خود و مقایسه مخرب',
        color: '#2E5C8A',
        darkColor: '#8EC0EE',
      },
    ],
    questions: [
      {text: 'احساس می‌کنم فردی ارزشمند هستم، دست‌کم هم‌اندازه دیگران', subscaleId: 'self_worth'},
      {text: 'احساس می‌کنم ویژگی‌های خوب و قابل تحسین متعددی دارم', subscaleId: 'self_worth'},
      {text: 'در کل، گرایش دارم فکر کنم آدم ناموفقی هستم', subscaleId: 'self_acceptance', reverse: true},
      {text: 'می‌توانم کارها را به همان خوبی که بیشتر مردم انجام می‌دهند انجام دهم', subscaleId: 'self_worth'},
      {text: 'احساس می‌کنم چیز زیادی ندارم که به آن افتخار کنم', subscaleId: 'self_acceptance', reverse: true},
      {text: 'نگرش مثبتی نسبت به خودم دارم', subscaleId: 'self_worth'},
      {text: 'به‌طور کلی از خودم راضی هستم', subscaleId: 'self_worth'},
      {text: 'ای کاش می‌توانستم برای خودم احترام بیشتری قائل شوم', subscaleId: 'self_acceptance', reverse: true},
      {text: 'گاهی واقعاً احساس بی‌مصرف بودن می‌کنم', subscaleId: 'self_acceptance', reverse: true},
      {text: 'گاهی فکر می‌کنم اصلاً آدم خوبی نیستم', subscaleId: 'self_acceptance', reverse: true},
    ],
    bands: [
      {
        maxScore: 14,
        label: 'عزت‌نفس نیازمند مراقبت و تقویت',
        tone: 'attention',
        summary: 'صدای منتقد درونی این روزها بلندتر از حد معمول شده است؛ ارزشمندی تو وابسته به بی‌نقص بودن یا مقایسه با دیگران نیست.',
        strengths: ['آگاهی از سخت‌گیری درونی، اولین گام برای مهربان شدن با خودت است'],
        watchPoints: ['تعمیم دادن یک خطای کوچک به کل شخصیتت'],
        steps: [
          'هر شب یک دستاورد کوچک یا قدمی که برداشتی در دفترچه بنویس.',
          'افکار خودانتقادی را در «فکرسنج» با لحن یک دوست مهربان بازنویسی کن.',
          'در صورت تداوم احساس بی‌ارزشی، گفت‌وگو با روان‌شناس بسیار راهگشاست.',
        ],
      },
      {
        maxScore: 22,
        label: 'عزت‌نفس متعادل و در حال رشد',
        tone: 'mild',
        summary: 'پایه‌های احترام به خودت شکل گرفته است، اما در روزهای خطا یا فشار ممکن است کمی متزلزل شود.',
        strengths: ['نگاه واقع‌بینانه و قدرت بازیابی پس از چالش‌ها'],
        watchPoints: ['وابسته شدن بیش از حد حال خوب به تأیید دیگران'],
        steps: [
          'بخش شکرگزاری و شناخت توانمندی‌ها را هفتگی مرور کن.',
          'هنگام اشتباه از خودت بپرس: «الان به بهترین دوستم چه می‌گفتم؟»',
        ],
      },
      {
        maxScore: 30,
        label: 'عزت‌نفس قوی و سالم',
        tone: 'calm',
        summary: 'رابطه محترمانه و پایداری با خودت داری که تکیه‌گاه بسیار خوبی در برابر چالش‌های زندگی است.',
        strengths: ['خودپذیری عمیق و اعتماد به توانایی‌های واقعی'],
        watchPoints: ['حفظ فروتنی و گشودگی به بازخوردهای سازنده'],
        steps: ['این نگاه سالم را با حمایت از خودت در روزهای دشوار حفظ کن.'],
      },
    ],
  },

  // ---------- 5. MINDFULNESS & RESILIENCE ----------
  {
    id: 'perfectionism',
    code: 'PRF-8',
    category: 'mindfulness',
    title: 'کمال‌گرایی و سخت‌گیری با خود',
    subtitle: 'تفکیک میان تلاش سالم برای کیفیت و ترس فرساینده از اشتباه و قضاوت',
    reference: 'الهام‌گرفته از مؤلفه‌های کمال‌گرایی بالینی',
    timeframeHint: 'در کار، درس یا زندگی روزمره چقدر این جملات برایت آشناست؟',
    durationMin: 2,
    scoringKind: 'sum',
    recommendedPlan: 'balance',
    options: SCALE_AGREE_0_4,
    subscales: [
      {
        id: 'fear_of_error',
        label: 'ترس از خطا و قضاوت',
        description: 'نگرانی از کافی نبودن یا دیده شدن اشتباه کوچک',
        color: '#9E473C',
        darkColor: '#E1988E',
      },
      {
        id: 'all_or_nothing',
        label: 'نگاه همه‌یاهیچ',
        description: 'به‌تعویق انداختن شروع کار تا زمانی که همه‌چیز عالی باشد',
        color: '#9A6B26',
        darkColor: '#DDB976',
      },
    ],
    questions: [
      {text: 'اگر کاری را عالی و بی‌نقص انجام ندهم، حس می‌کنم شکست خورده‌ام', subscaleId: 'all_or_nothing'},
      {text: 'گاه به‌خاطر ترس از خوب نشدن کار، اصلاً شروعش نمی‌کنم', subscaleId: 'all_or_nothing'},
      {text: 'یک اشتباه کوچک می‌تواند لذت کل کار خوبم را از بین ببرد', subscaleId: 'fear_of_error'},
      {text: 'استانداردهایی که برای خودم می‌گذارم از آنچه برای دیگران می‌گذارم بسیار سخت‌تر است', subscaleId: 'all_or_nothing'},
      {text: 'خیلی نگرانم که دیگران عملکرد یا تصمیم‌های مرا قضاوت کنند', subscaleId: 'fear_of_error'},
      {text: 'بعد از تمام کردن یک کار هم مدام به ایرادهای احتمالی‌اش فکر می‌کنم', subscaleId: 'fear_of_error'},
      {text: 'پذیرفتن نتیجه «خوب و کافی» برایم سخت و آزاردهنده است', subscaleId: 'all_or_nothing'},
      {text: 'احساس ارزشمندی‌ام خیلی به موفقیت‌ها و دستاوردهایم گره خورده است', subscaleId: 'fear_of_error'},
    ],
    bands: [
      {
        maxScore: 10,
        label: 'تلاش سالم و انعطاف‌پذیر',
        tone: 'calm',
        summary: 'می‌توانی کیفیت را دوست داشته باشی و در عین حال به خودت اجازه اشتباه و یادگیری بدهی.',
        strengths: ['شجاعت در شروع کارها و یادگیری از مسیر'],
        watchPoints: ['حفظ تعادل در زمان‌های رقابت یا فشار کاری'],
        steps: ['اصل «شروع ساده بهتر از کامل بودن ناتمام است» را ادامه بده.'],
      },
      {
        maxScore: 21,
        label: 'کمال‌گرایی متوسط',
        tone: 'mild',
        summary: 'استانداردهای بالا گاهی انگیزه می‌دهند، اما وقتی سخت‌گیرانه شوند شروع کار و آرام گرفتن را دشوار می‌کنند.',
        strengths: ['دقت، تعهد و توجه بالا به جزئیات'],
        watchPoints: ['اهمال‌کاری ناشی از ترس از ناقص بودن'],
        steps: ['روی یک کار امروز آگاهانه قانون «۸۰ درصد خوب یعنی عالی» را اجرا کن.', 'دستاوردهای کوچک را هم جشن بگیر.'],
      },
      {
        maxScore: 32,
        label: 'کمال‌گرایی فرساینده',
        tone: 'moderate',
        summary: 'ذهنت برای محافظت از تو فشار خیلی زیادی به خودش می‌آورد؛ این سخت‌گیری ممکن است منشأ خستگی و اضطرابت باشد.',
        strengths: ['اهمیت دادن واقعی به کیفیت کار و رشد'],
        watchPoints: ['تبدیل شدن اشتباه به سرزنش شدید خود'],
        steps: ['جمله‌های همه‌یاهیچ را در بخش «فکرسنج» بررسی کن.', 'گفت‌وگو با مشاور می‌تواند فشار استانداردهای داخلی را نرم‌تر کند.'],
      },
    ],
  },
  {
    id: 'resilience',
    code: 'RES-8',
    category: 'mindfulness',
    title: 'تاب‌آوری و خودشفقتی',
    subtitle: 'سنجش قدرت بازیابی پس از روزهای سخت و میزان مهربانی تو با خودت',
    reference: 'الهام‌گرفته از BRS و خودشفقتی Neff',
    timeframeHint: 'در مواجهه با سختی‌ها و روزهای پرفشار معمولاً چطور رفتار می‌کنی؟',
    durationMin: 2,
    scoringKind: 'sum',
    higherIsBetter: true,
    recommendedPlan: 'balance',
    options: SCALE_LIKERT_0_4,
    subscales: [
      {
        id: 'bounce_back',
        label: 'قدرت بازیابی',
        description: 'سرعت برگشتن به تعادل پس از یک رویداد دشوار',
        color: '#14534A',
        darkColor: '#75C2B2',
      },
      {
        id: 'self_kindness',
        label: 'مهربانی با خود',
        description: 'نحوه برخورد حمایتی با خودت در زمان اشتباه و رنج',
        color: '#2E5C8A',
        darkColor: '#8EC0EE',
      },
    ],
    questions: [
      {text: 'معمولاً بعد از گذر از یک دوره سخت، دوباره به تعادل برمی‌گردم', subscaleId: 'bounce_back'},
      {text: 'وقتی اوضاع بر وفق مراد نیست، راهی برای ادامه دادن پیدا می‌کنم', subscaleId: 'bounce_back'},
      {text: 'در شرایط سخت می‌توانم روی بخش‌هایی تمرکز کنم که دست خودم است', subscaleId: 'bounce_back'},
      {text: 'به جای اینکه از یک شکست بپاشم، آن را تجربه‌ای گذرا می‌بینم', subscaleId: 'bounce_back'},
      {text: 'در روزهای دردناک، همان‌طور مهربان با خودم حرف می‌زنم که با یک دوست صمیمی', subscaleId: 'self_kindness'},
      {text: 'وقتی اشتباه می‌کنم، به خودم یادآوری می‌کنم که خطا بخشی از انسان بودن است', subscaleId: 'self_kindness'},
      {text: 'وقتی حالم بد است، به خودم اجازه استراحت و مراقبت بدون عذاب وجدان می‌دهم', subscaleId: 'self_kindness'},
      {text: 'احساسات ناخوشایند را بدون انکار یا قضاوت می‌پذیرم تا آرام‌تر بگذرند', subscaleId: 'self_kindness'},
    ],
    bands: [
      {
        maxScore: 12,
        label: 'در حال ساختن تکیه‌گاه درونی',
        tone: 'mild',
        summary: 'شاید فشارهای اخیر خسته‌ات کرده‌اند، اما تاب‌آوری یک مهارت یادگرفتنی است و از قدم‌های خیلی کوچک آغاز می‌شود.',
        strengths: ['انگیزه برای شناخت و تقویت تاب‌آوری شخصی'],
        watchPoints: ['از یاد بردن حمایت‌های انسانی و استراحت کوتاه'],
        steps: [
          'در روز سخت یک جمله حمایتی ساده مثل «این لحظه می‌گذرد و الان دارم تمام تلاشم را می‌کنم» را تکرار کن.',
          'در بخش «باغچه آرامش» یک نامه دلگرم‌کننده برای روزهای آینده‌ات بنویس.',
        ],
      },
      {
        maxScore: 22,
        label: 'تاب‌آوری خوب و رو‌به‌رشد',
        tone: 'calm',
        summary: 'قدرت خوبی در عبور از فرازونشیب‌ها داری؛ افزایش خودشفقتی این توان را عمیق‌تر و آرام‌تر می‌کند.',
        strengths: ['توان بازگشت به مسیر پس از تغییرها و چالش‌ها'],
        watchPoints: ['مراقب باش هنگام سختی فقط به «تحمل» بسنده نکنی و به استراحت هم اجازه بدهی'],
        steps: ['تمرین‌های ذهن‌آگاهی و تنفس کوتاه را در روزهای عادی هم ادامه بده.'],
      },
      {
        maxScore: 32,
        label: 'تاب‌آوری و خودشفقتی بالا',
        tone: 'calm',
        summary: 'تکیه‌گاه درونی بسیار امن و مهربانی ساخته‌ای که کمک می‌کند حتی در طوفان‌ها هم جهت‌گیری آرام‌تری داشته باشی.',
        strengths: ['پذیرش واقع‌بینانه، انعطاف عاطفی و حمایت‌گری از خود'],
        watchPoints: ['حفظ تعادل میان استقلال و درخواست کمک وقتی واقعاً نیاز داری'],
        steps: ['این فرهنگ مهربان را در روابطت با دیگران هم به اشتراک بگذار.'],
      },
    ],
  },
];

export const PSYCH_TESTS: PsychTestDefinition[] = [
  ...BASE_PSYCH_TESTS,
  ...EXTRA_PSYCH_TESTS,
];

function toFaDigits(num: number): string {
  const map = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  return String(num).replace(/\d/g, (d) => map[Number(d)] || d);
}

export function scorePsychTest(
  test: PsychTestDefinition,
  answers: number[],
): PsychTestResultRecord {
  const maxOptValue = test.options[test.options.length - 1]?.value ?? 3;
  const normalizedAnswers = test.questions.map((_, i) => {
    const raw = answers[i];
    if (typeof raw !== 'number' || Number.isNaN(raw)) return 0;
    return Math.max(0, Math.min(maxOptValue, raw));
  });

  const subTotals = new Map<string, {raw: number; max: number}>();
  test.subscales.forEach((s) => subTotals.set(s.id, {raw: 0, max: 0}));

  let totalScore = 0;
  const maxScore = test.questions.length * maxOptValue;

  test.questions.forEach((q, idx) => {
    const raw = normalizedAnswers[idx];
    const effective = q.reverse ? maxOptValue - raw : raw;
    totalScore += effective;
    const bucket = subTotals.get(q.subscaleId) || {raw: 0, max: 0};
    bucket.raw += effective;
    bucket.max += maxOptValue;
    subTotals.set(q.subscaleId, bucket);
  });

  const subscales: PsychSubscaleScore[] = test.subscales.map((s) => {
    const bucket = subTotals.get(s.id) || {raw: 0, max: 1};
    const percent = bucket.max > 0 ? Math.round((bucket.raw / bucket.max) * 100) : 0;
    return {
      id: s.id,
      label: s.label,
      description: s.description,
      raw: bucket.raw,
      max: bucket.max,
      percent,
      color: s.color,
      darkColor: s.darkColor,
    };
  });

  const percent = maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : 0;

  let band = test.bands.find((b) => totalScore <= b.maxScore) || test.bands[test.bands.length - 1];
  let attachmentQuadrant: PsychTestResultRecord['attachmentQuadrant'];
  let resultCode: string | undefined;

  if (test.scoringKind === 'attachment') {
    const anx = subscales.find((s) => s.id === 'anxiety')?.percent ?? 0;
    const avo = subscales.find((s) => s.id === 'avoidance')?.percent ?? 0;
    if (anx < 50 && avo < 50) {
      attachmentQuadrant = {anxietyPercent: anx, avoidancePercent: avo, style: 'secure'};
      band = {
        maxScore,
        label: 'سبک دلبستگی ایمن',
        tone: 'calm',
        summary: 'در روابط صمیمی احساس امنیت خوبی داری؛ هم می‌توانی نزدیک شوی و هم در تنهایی آرام بمانی.',
        strengths: ['تعادل سالم میان صمیمیت و استقلال', 'اعتماد و گفت‌وگوی شفاف در تعارض‌ها'],
        watchPoints: ['حفظ همین گفت‌وگوی صادقانه هنگام فشارهای بیرونی'],
        steps: ['نیازها و مرزهایت را همچنان شفاف بیان کن.', 'برای اطرافیان نیز فضای امن و بدون قضاوت بساز.'],
      };
    } else if (anx >= 50 && avo < 50) {
      attachmentQuadrant = {anxietyPercent: anx, avoidancePercent: avo, style: 'anxious'};
      band = {
        maxScore,
        label: 'سبک دلبستگی مضطرب (نیازمند اطمینان)',
        tone: 'mild',
        summary: 'صمیمیت برایت بسیار ارزشمند است، اما حساسیت به فاصله گرفتن یا سکوت طرف مقابل گاهی ذهنت را بی‌قرار می‌کند.',
        strengths: ['قدرت همدلی بالا و اهمیت دادن عمیق به روابط'],
        watchPoints: ['فکرخوانی در زمان دیر جواب دادن دیگران', 'فراموش کردن آرام‌سازی درونی'],
        steps: [
          'قبل از واکنش سریع، ۵ دقیقه آرام نفس بکش و احتمال‌های دیگر را بررسی کن.',
          'به‌جای حدس زدن، نیازت را روشن بگو: «وقتی خبر می‌دهی خیلی آرام‌تر می‌شوم.»',
        ],
      };
    } else if (anx < 50 && avo >= 50) {
      attachmentQuadrant = {anxietyPercent: anx, avoidancePercent: avo, style: 'avoidant'};
      band = {
        maxScore,
        label: 'سبک دلبستگی اجتنابی (مستقل‌محور)',
        tone: 'mild',
        summary: 'استقلال و فضای شخصی برایت اهمیت زیادی دارد و هنگام نزدیک شدن بیش از حد ممکن است تمایل به عقب کشیدن پیدا کنی.',
        strengths: ['خودکفایی، آرامش در تنهایی و حل مستقل مسائل'],
        watchPoints: ['دوری ناخودآگاه از دریافت حمایت در روزهای سخت'],
        steps: [
          'هر هفته یک احساس ساده و واقعی را با فردی مطمئن در میان بگذار.',
          'اگر نیاز به فاصله داری، به‌جای سکوت بگو: «یک ساعت تنها باشم، بعد برمی‌گردم.»',
        ],
      };
    } else {
      attachmentQuadrant = {anxietyPercent: anx, avoidancePercent: avo, style: 'fearful'};
      band = {
        maxScore,
        label: 'سبک دلبستگی مضطرب-اجتنابی',
        tone: 'moderate',
        summary: 'از یک سو تشنه‌ی صمیمیت و درک شدن هستی و از سوی دیگر نگرانی از آسیب دیدن باعث می‌شود گاهی فاصله بگیری.',
        strengths: ['درک عمیق پیچیدگی روابط و ارزش بالای امنیت عاطفی'],
        watchPoints: ['چرخه نزدیک شدن و عقب کشیدن ناگهانی'],
        steps: [
          'روابط امن را با قدم‌های خیلی کوچک و آهسته تجربه کن.',
          'کار با یک روان‌شناس دلبستگی‌محور می‌تواند این تنش درونی را بسیار آرام‌تر کند.',
        ],
      };
    }
  } else if (test.scoringKind === 'big5') {
    const sorted = [...subscales].sort((a, b) => b.percent - a.percent);
    const top = sorted[0];
    const second = sorted[1];
    const lowest = sorted[sorted.length - 1];
    band = {
      maxScore,
      label: `ویژگی برجسته: ${top.label}`,
      tone: 'calm',
      summary: `در نیمرخ شخصیت تو، بعدهای «${top.label}» (${toFaDigits(top.percent)}٪) و «${second.label}» (${toFaDigits(second.percent)}٪) پررنگ‌تر هستند. بعد «${lowest.label}» (${toFaDigits(lowest.percent)}٪) شدت کمتری دارد.`,
      strengths: [
        `${top.label}: ${top.description}`,
        `${second.label}: ${second.description}`,
      ],
      watchPoints: [
        `آگاهی از ${lowest.label} کمک می‌کند در محیط‌های متفاوت تعادل بیشتری بسازی.`,
      ],
      steps: [
        `در پروژه‌ها و روابط از قدرت «${top.label}» خود بیشتر بهره ببر.`,
        'نتیجه توصیفی از گرایش‌های فعلی توست، نه برچسبی قطعی؛ هر چند ماه می‌توانی دوباره بررسی‌اش کنی.',
      ],
    };
  } else if (test.scoringKind === 'mbti') {
    const ei = subscales.find((s) => s.id === 'ei')?.percent ?? 50;
    const sn = subscales.find((s) => s.id === 'sn')?.percent ?? 50;
    const tf = subscales.find((s) => s.id === 'tf')?.percent ?? 50;
    const jp = subscales.find((s) => s.id === 'jp')?.percent ?? 50;
    const code = `${ei >= 50 ? 'E' : 'I'}${sn >= 50 ? 'S' : 'N'}${tf >= 50 ? 'T' : 'F'}${jp >= 50 ? 'J' : 'P'}`;
    resultCode = code;
    const desc = MBTI_TYPE_DESCRIPTIONS[code] || {
      title: 'ترجیح ترکیبی',
      summary: 'پاسخ‌های تو ترکیبی انعطاف‌پذیر از ترجیحات روزمره را نشان می‌دهند.',
      strengths: ['انعطاف در شرایط مختلف'],
      tip: 'برای شناخت دقیق‌تر، مدل پنج عامل بزرگ (NEO) را نیز انجام بده.',
    };
    band = {
      maxScore,
      label: `${code} · ${desc.title}`,
      tone: 'calm',
      summary: `${desc.summary} (یادآوری: MBTI برای تأمل و گفت‌وگو جذاب است، اما اعتبار علمی‌اش از پنج عامل بزرگ کمتر است.)`,
      strengths: desc.strengths,
      watchPoints: ['هیچ تیپی بر دیگری برتری ندارد و ترجیحات با تجربه و موقعیت تغییر می‌کنند.'],
      steps: [
        desc.tip,
        'برای تحلیل علمی‌تر شخصیت، ترکیب پنج عامل بزرگ (NEO)، VIA و سبک دلبستگی را امتحان کن.',
      ],
    };
  } else if (test.scoringKind === 'enneagram') {
    const sorted = [...subscales].sort((a, b) => b.percent - a.percent);
    const top = sorted[0];
    const wing = sorted[1];
    const info = ENNEAGRAM_TYPES[top.id] || ENNEAGRAM_TYPES.t1;
    const wingInfo = ENNEAGRAM_TYPES[wing.id];
    resultCode = `تیپ ${toFaDigits(info.num)}`;
    band = {
      maxScore,
      label: `${info.title}${wingInfo ? ` · گرایش نزدیک: تیپ ${toFaDigits(wingInfo.num)}` : ''}`,
      tone: 'calm',
      summary: `${info.core} (یادآوری: انیاگرام ابزاری الهام‌بخش برای تأمل شخصی است، اما پشتوانه‌ی پژوهشی ضعیفی دارد.)`,
      strengths: [
        info.strength,
        ...(wingInfo ? [`ویژگی همراه از تیپ ${toFaDigits(wingInfo.num)}: ${wingInfo.strength}`] : []),
      ],
      watchPoints: ['از این الگو برای برچسب زدن به خود یا دیگران استفاده نکن.'],
      steps: [
        info.growthTip,
        'اگر کنجکاوی علمی‌تر داری، پنج عامل بزرگ (NEO) یا هگزاکو را در کنار آن ببین.',
      ],
    };
  } else if (test.scoringKind === 'riasec') {
    const sorted = [...subscales].sort((a, b) => b.percent - a.percent);
    const top3 = sorted.slice(0, 3);
    const code = top3.map((s) => s.id).join('');
    resultCode = code;
    const careerSet = new Set<string>();
    sorted.slice(0, 2).forEach((s) => {
      (RIASEC_CAREER_SUGGESTIONS[s.id] || []).forEach((c) => careerSet.add(c));
    });
    const careers = Array.from(careerSet).slice(0, 5);
    band = {
      maxScore,
      label: `کد هالند: ${code}`,
      tone: 'calm',
      summary: `سه علاقه‌ی اصلی شغلی تو در مدل هالند به‌ترتیب «${top3[0]?.label}» (${toFaDigits(top3[0]?.percent ?? 0)}٪)، «${top3[1]?.label}» (${toFaDigits(top3[1]?.percent ?? 0)}٪) و «${top3[2]?.label}» (${toFaDigits(top3[2]?.percent ?? 0)}٪) هستند.`,
      strengths: careers.length > 0 ? [`مسیرهای هم‌راستا: ${careers.join('، ')}`] : top3.map((t) => `${t.label}: ${t.description}`),
      watchPoints: ['علایق شغلی بخشی از انتخاب مسیر هستند؛ توانمندی‌ها، ارزش‌ها و شرایط زندگی را هم کنار آن بگذار.'],
      steps: [
        'یکی از مسیرهای پیشنهادی را با گفت‌وگو با یک فرد باتجربه در آن حوزه بررسی کن.',
        'آزمون ارزش‌های شوارتز یا نقاط قوت VIA را نیز برای هم‌راستایی بیشتر انجام بده.',
      ],
    };
  } else if (test.scoringKind === 'values') {
    const sorted = [...subscales].sort((a, b) => b.percent - a.percent);
    const top3 = sorted.slice(0, 3);
    band = {
      maxScore,
      label: `برترین‌ها: ${top3.map((t) => t.label).join(' · ')}`,
      tone: 'calm',
      summary: `در پاسخ‌های تو، «${top3[0]?.label}» (${toFaDigits(top3[0]?.percent ?? 0)}٪)، «${top3[1]?.label}» (${toFaDigits(top3[1]?.percent ?? 0)}٪) و «${top3[2]?.label}» (${toFaDigits(top3[2]?.percent ?? 0)}٪) پررنگ‌ترین جایگاه را دارند.`,
      strengths: top3.map((t) => `${t.label}: ${t.description}`),
      watchPoints: ['این نتیجه تصویری از اولویت‌های امروز توست و در دوره‌های مختلف زندگی می‌تواند تغییر کند.'],
      steps: [
        `این هفته یک کار کوچک آگاهانه در راستای «${top3[0]?.label}» انجام بده.`,
        'وقتی بین دو تصمیم مردد بودی، آن‌ها را با سه ارزش اولت مقایسه کن.',
      ],
    };
  }

  const safetyTriggered =
    typeof test.safetyQuestionIndex === 'number' &&
    normalizedAnswers[test.safetyQuestionIndex] > 0;

  return {
    id: `psy_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    testId: test.id,
    testCode: test.code,
    testTitle: test.title,
    category: test.category,
    scoringKind: test.scoringKind,
    resultCode,
    totalScore,
    maxScore,
    percent,
    bandLabel: band.label,
    bandTone: band.tone,
    summary: band.summary,
    strengths: band.strengths,
    watchPoints: band.watchPoints,
    steps: band.steps,
    subscales,
    answers: normalizedAnswers,
    safetyTriggered,
    attachmentQuadrant,
    createdAt: new Date().toISOString(),
  };
}
