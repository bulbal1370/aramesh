import type {SoundTrackId} from '../types';

export type RelaxationCategory = 'all' | 'breath' | 'mind' | 'body' | 'writing';

export type RelaxationExerciseId =
  | 'belly-breath'
  | 'double-sigh'
  | 'box-breath'
  | 'grounding-54321'
  | 'thought-clouds'
  | 'safe-place'
  | 'pmr'
  | 'body-scan'
  | 'mindful-walk'
  | 'gentle-stretch'
  | 'worry-write'
  | 'worry-time'
  | 'three-good-things';

export interface RelaxationExerciseMeta {
  id: RelaxationExerciseId;
  title: string;
  shortDesc: string;
  category: Exclude<RelaxationCategory, 'all'>;
  categoryLabel: string;
  durationLabel: string;
  bestFor: string;
  safetyNote?: string;
}

export const RELAXATION_CATEGORIES: Array<{id: RelaxationCategory; label: string}> = [
  {id: 'all', label: 'همه'},
  {id: 'breath', label: 'تنفس'},
  {id: 'mind', label: 'ذهن و حواس'},
  {id: 'body', label: 'بدن و حرکت'},
  {id: 'writing', label: 'نوشتن و شب'},
];

export const RELAXATION_EXERCISES: RelaxationExerciseMeta[] = [
  {
    id: 'belly-breath',
    title: 'تنفس شکمی',
    shortDesc: '۴ ثانیه دم از بینی تا بالا آمدن شکم، ۶ ثانیه بازدم آرام.',
    category: 'breath',
    categoryLabel: 'تنفس',
    durationLabel: '۵ دقیقه',
    bestFor: 'اضطراب و تپش قلب',
    safetyNote: 'اگر دچار سرگیجه شدید، تمرین را متوقف کنید و به تنفس عادی برگردید.',
  },
  {
    id: 'double-sigh',
    title: 'آه دوتایی',
    shortDesc: 'یک دم عمیق از بینی + یک دم کوتاه اضافه و بازدم بلند از دهان.',
    category: 'breath',
    categoryLabel: 'تنفس',
    durationLabel: '۱ دقیقه',
    bestFor: 'لحظه‌ی تنش فوری',
  },
  {
    id: 'box-breath',
    title: 'تنفس جعبه‌ای',
    shortDesc: '۴ ثانیه دم، ۴ ثانیه مکث، ۴ ثانیه بازدم و ۴ ثانیه مکث؛ با امکان حذف مکث‌ها.',
    category: 'breath',
    categoryLabel: 'تنفس',
    durationLabel: '۳ دقیقه',
    bestFor: 'تمرکز و تنظیم ذهن',
    safetyNote: 'اگر نگه‌داشتن نفس اذیتتان می‌کند، کلید حذف مکث‌ها را روشن کنید.',
  },
  {
    id: 'grounding-54321',
    title: 'روش حسی ۵-۴-۳-۲-۱',
    shortDesc: 'پنج دیدن، چهار لمس، سه شنیدن، دو بو و یک مزه برای بازگشت به لحظه‌ی حال.',
    category: 'mind',
    categoryLabel: 'ذهن و حواس',
    durationLabel: '۳ دقیقه',
    bestFor: 'ذهن شلوغ یا مضطرب',
  },
  {
    id: 'thought-clouds',
    title: 'مشاهده‌ی افکار',
    shortDesc: 'هر فکری که می‌آید مثل ابری در حال عبور ببینید و آرام به نفس برگردید.',
    category: 'mind',
    categoryLabel: 'ذهن و حواس',
    durationLabel: '۵ دقیقه',
    bestFor: 'نشخوار فکری و حواس‌پرتی',
  },
  {
    id: 'safe-place',
    title: 'تصویرسازی مکان امن',
    shortDesc: 'یک جای دنج و امن را با رنگ‌ها، صداها، بوها و دما مجسم کنید.',
    category: 'mind',
    categoryLabel: 'ذهن و حواس',
    durationLabel: '۵ دقیقه',
    bestFor: 'نیاز به پناه و آرامش عمیق',
  },
  {
    id: 'pmr',
    title: 'آرام‌سازی تدریجی عضلات',
    shortDesc: 'از پا تا صورت: ۵ ثانیه انقباض ملایم، سپس ۱۰ ثانیه رهاسازی عمیق.',
    category: 'body',
    categoryLabel: 'بدن و حرکت',
    durationLabel: '۱۰ دقیقه',
    bestFor: 'گرفتگی عضلات و خستگی',
    safetyNote: 'نواحی آسیب‌دیده یا دردناک را منقبض نکنید و دکمه‌ی «رد کردن ناحیه» را بزنید.',
  },
  {
    id: 'body-scan',
    title: 'اسکن بدن',
    shortDesc: 'حرکت آرام توجه از نوک پا تا سر، فقط برای دیدن حس هر قسمت بدون تغییر آن.',
    category: 'body',
    categoryLabel: 'بدن و حرکت',
    durationLabel: '۱۰ دقیقه',
    bestFor: 'قبل از خواب',
  },
  {
    id: 'mindful-walk',
    title: 'پیاده‌روی آگاهانه',
    shortDesc: 'آهسته راه بروید و تماس کف پا، صداها و هوای اطراف را حس کنید.',
    category: 'body',
    categoryLabel: 'بدن و حرکت',
    durationLabel: '۱۰ دقیقه',
    bestFor: 'رهاسازی بی‌قراری',
  },
  {
    id: 'gentle-stretch',
    title: 'کشش ملایم',
    shortDesc: 'چرخش آرام شانه‌ها، خم کردن نرم گردن به دو طرف و کشش دست‌ها بالای سر.',
    category: 'body',
    categoryLabel: 'بدن و حرکت',
    durationLabel: '۴ دقیقه',
    bestFor: 'بعد از نشستن طولانی',
    safetyNote: 'در صورت احساس درد تیز یا کشیدگی ناراحت‌کننده، حرکت را ادامه ندهید.',
  },
  {
    id: 'worry-write',
    title: 'نوشتن و یک قدم کوچک',
    shortDesc: 'نوشتن بدون سانسور، تفکیک موارد قابل‌کنترل و تعیین یک قدم کوچک.',
    category: 'writing',
    categoryLabel: 'نوشتن و شب',
    durationLabel: '۵ تا ۱۰ دقیقه',
    bestFor: 'ذهن پر از نگرانی',
  },
  {
    id: 'worry-time',
    title: 'زمان مخصوص نگرانی',
    shortDesc: 'تعیین یک پنجره ۱۵ دقیقه‌ای روزانه و موکول کردن نگرانی‌ها به آن ساعت.',
    category: 'writing',
    categoryLabel: 'نوشتن و شب',
    durationLabel: '۱۵ دقیقه',
    bestFor: 'جلوگیری از نگرانی شبانه',
  },
  {
    id: 'three-good-things',
    title: 'سه اتفاق خوب',
    shortDesc: 'ثبت شبانه‌ی سه اتفاق خوب و کوچک روز، مثل یک فنجان چای دلچسب.',
    category: 'writing',
    categoryLabel: 'نوشتن و شب',
    durationLabel: '۳ دقیقه',
    bestFor: 'شب‌ها پیش از خواب',
  },
];

export interface PmrGroup {
  id: string;
  label: string;
  tenseCue: string;
  releaseCue: string;
  zoneY: number;
  zoneHeight: number;
  zoneWidth: number;
}

export const PMR_MUSCLE_GROUPS: PmrGroup[] = [
  {
    id: 'feet',
    label: 'کف پاها و انگشتان',
    tenseCue: 'انگشتان پا را به‌نرمی به سمت داخل جمع کن و ۵ ثانیه نگه دار.',
    releaseCue: 'انگشتان را کاملاً باز و رها کن؛ حس سنگینی و گرما را در کف پا ببین.',
    zoneY: 205,
    zoneHeight: 24,
    zoneWidth: 66,
  },
  {
    id: 'calves',
    label: 'ساق پاها',
    tenseCue: 'پاشنه را کمی به زمین فشار بده یا نوک پا را به سمت ساق بکش.',
    releaseCue: 'ساق‌ها را کاملاً شل کن و بگذار روی زمین یا تخت استراحت کنند.',
    zoneY: 165,
    zoneHeight: 36,
    zoneWidth: 58,
  },
  {
    id: 'thighs',
    label: 'ران‌ها و لگن',
    tenseCue: 'عضلات ران و باسن را به‌آرامی منقبض کن (بدون فشار به زانو).',
    releaseCue: 'انقباض را ناگهانی رها کن و احساس سبکی در پاها را دنبال کن.',
    zoneY: 122,
    zoneHeight: 40,
    zoneWidth: 68,
  },
  {
    id: 'belly',
    label: 'شکم و کمر',
    tenseCue: 'شکم را کمی سفت کن، انگار خودت را برای یک سرفه‌ی آرام آماده می‌کنی.',
    releaseCue: 'شکم را کاملاً نرم کن و اجازه بده نفس طبیعی و راحت جریان یابد.',
    zoneY: 92,
    zoneHeight: 28,
    zoneWidth: 60,
  },
  {
    id: 'hands',
    label: 'دست‌ها و ساعد',
    tenseCue: 'مشت‌ها را ملایم ببند و انقباض را فقط در ساعد و انگشتان حس کن.',
    releaseCue: 'کف دست‌ها را باز کن و بگذار انگشتان بی‌وزن و نرم روی پایت بیفتند.',
    zoneY: 102,
    zoneHeight: 32,
    zoneWidth: 112,
  },
  {
    id: 'shoulders',
    label: 'شانه‌ها و گردن',
    tenseCue: 'شانه‌ها را آرام به سمت گوش‌ها بالا ببر و ۵ ثانیه نگه دار.',
    releaseCue: 'شانه‌ها را با یک بازدم طولانی پایین بینداز و گردن را آزاد کن.',
    zoneY: 60,
    zoneHeight: 30,
    zoneWidth: 96,
  },
  {
    id: 'face',
    label: 'صورت، پیشانی و فک',
    tenseCue: 'ابروها را کمی بالا یا به هم نزدیک کن و چشم‌ها را ملایم ببند.',
    releaseCue: 'پیشانی را صاف کن، فک را باز بگذار و زبان را از سقف دهان رها کن.',
    zoneY: 20,
    zoneHeight: 38,
    zoneWidth: 46,
  },
];

export interface BodyScanZone {
  id: string;
  label: string;
  prompt: string;
  yPercent: number;
}

export const BODY_SCAN_ZONES: BodyScanZone[] = [
  {id: 'toes', label: 'انگشتان و کف پا', prompt: 'گرما، خنکی یا تماس کف پا با ملحفه یا زمین را فقط ببین.', yPercent: 92},
  {id: 'ankles', label: 'مچ و ساق پا', prompt: 'اگر ساق‌ها خسته یا آرام‌اند، هیچ تغییری نده؛ فقط حضورشان را حس کن.', yPercent: 78},
  {id: 'knees', label: 'زانوها و ران‌ها', prompt: 'وزن ران‌ها را روی سطح زیرت احساس کن.', yPercent: 62},
  {id: 'hips', label: 'لگن و پایین کمر', prompt: 'به تماس کمر با تخت یا زمین توجه کن و اجازه بده نفس به آن برسد.', yPercent: 50},
  {id: 'belly', label: 'شکم', prompt: 'حرکت بسیار آرام بالا و پایین رفتن شکم را با هر نفس دنبال کن.', yPercent: 41},
  {id: 'chest', label: 'قفسه‌ی سینه و قلب', prompt: 'نرمی و فضای سینه را در دم و بازدم بدون قضاوت تماشا کن.', yPercent: 31},
  {id: 'hands', label: 'دست‌ها و بازوها', prompt: 'سوزن‌سوزن شدن ملایم، گرما یا سکون انگشتان را حس کن.', yPercent: 46},
  {id: 'shoulders', label: 'شانه‌ها و گردن', prompt: 'اگر تنشی می‌بینی، فقط بگو «این‌جاست» و با بازدم نظاره‌گر باش.', yPercent: 22},
  {id: 'face', label: 'صورت، فک و تاج سر', prompt: 'گونه‌ها، پلک‌ها، پیشانی و بالای سر را آرام و رها ببین.', yPercent: 10},
];

export interface SafePlaceScene {
  id: string;
  title: string;
  subtitle: string;
  gradientClass: string;
  accentColor: string;
  soundMix: Partial<Record<SoundTrackId, number>>;
  soundLabel: string;
  senses: {
    sight: string;
    sound: string;
    smell: string;
    temp: string;
  };
}

export const SAFE_PLACE_SCENES: SafePlaceScene[] = [
  {
    id: 'beach',
    title: 'ساحل آرام غروب',
    subtitle: 'دریای آرام، شن گرم و افق طلایی',
    gradientClass: 'from-[#1D4E5F] via-[#2B7A78] to-[#D9A773]',
    accentColor: '#78C6B7',
    soundMix: {sea: 0.65, desert: 0.15},
    soundLabel: 'پخش صدای دریا',
    senses: {
      sight: 'رنگ فیروزه‌ای آب، درخشش نرم آفتاب غروب و رد پای آرام روی شن.',
      sound: 'رفت‌وآمد منظم و آهسته‌ی موج‌ها و وزش نسیم ساحلی.',
      smell: 'بوی شور و تازه‌ی دریا و هوای خنک عصر.',
      temp: 'گرمای ملایم شن زیر پا و نسیم خنکی که صورت را لمس می‌کند.',
    },
  },
  {
    id: 'cozy-room',
    title: 'اتاق دنج بارانی',
    subtitle: 'پنجره‌ی بخارگرفته، چای گرم و نور چراغ',
    gradientClass: 'from-[#2A231E] via-[#4A3B31] to-[#8C6D4F]',
    accentColor: '#E3BE7A',
    soundMix: {rain: 0.6, samovar: 0.3, fire: 0.2},
    soundLabel: 'پخش باران و سماور',
    senses: {
      sight: 'قطره‌های باران روی شیشه، یک پتوی نرم و نور کهربایی چراغ مطالعه.',
      sound: 'تق‌تق نرم باران روی پنجره و قل‌قل بسیار آرام سماور.',
      smell: 'عطر چای تازه و بوی خاک نم‌خورده از بیرون پنجره.',
      temp: 'گرمای امن اتاق و فنجان گرمی که بین دو دست گرفته‌ای.',
    },
  },
  {
    id: 'forest',
    title: 'جنگل مه‌آلود صبح',
    subtitle: 'درختان بلند، سبزی عمیق و سکوت زنده',
    gradientClass: 'from-[#163029] via-[#275243] to-[#6B8F7E]',
    accentColor: '#8FD4B6',
    soundMix: {forest: 0.7, rain: 0.15},
    soundLabel: 'پخش صدای جنگل',
    senses: {
      sight: 'مه‌ سفید میان تنه‌ی درختان، برگ‌های شبنم‌دار و باریکه‌های نور.',
      sound: 'خش‌خش برگ‌ها زیر نسیم و آواز دور و گاه‌به‌گاه پرنده‌ها.',
      smell: 'بوی خنک خاک مرطوب، خزه و چوب باران‌خورده.',
      temp: 'هوای تازه و پاک صبحگاهی روی ریه‌ها و صورت.',
    },
  },
  {
    id: 'garden',
    title: 'باغ ایرانی سرسبز',
    subtitle: 'حوض فیروزه‌ای، سایه‌ی چنار و عطر بهارنارنج',
    gradientClass: 'from-[#144B45] via-[#246E64] to-[#B79D72]',
    accentColor: '#75C2B2',
    soundMix: {forest: 0.4, sea: 0.25},
    soundLabel: 'پخش آب و نسیم',
    senses: {
      sight: 'کاشی‌های فیروزه‌ای حوض، سایه‌روشن برگ‌های چنار و نور ملایم روی ایوان.',
      sound: 'جاری شدن آرام آب در حوض و تکان خوردن شاخه‌های انار.',
      smell: 'عطر بهارنارنج، یاس و ریحان تازه در فضای باز.',
      temp: 'خنکی دلنشین سایه‌ی درختان در یک بعدازظهر آرام.',
    },
  },
  {
    id: 'mountain',
    title: 'کلبه‌ی کوهستانی شب',
    subtitle: 'آتش نرم شومینه و آسمان پرستاره',
    gradientClass: 'from-[#161D2C] via-[#293448] to-[#7D553C]',
    accentColor: '#E8B888',
    soundMix: {fire: 0.65, desert: 0.35},
    soundLabel: 'پخش آتش و شب',
    senses: {
      sight: 'رقص آرام شعله‌های آتش و آسمان پرستاره از پشت پنجره‌ی چوبی.',
      sound: 'ترق‌ترق ملایم هیزم و سکوت عمیق شب کوهستان.',
      smell: 'بوی گرم چوب سرو و آرامش هوای بلندای کوه.',
      temp: 'گرمای دلپذیر آتش روی دست‌ها در حالی که بیرون خنک و آرام است.',
    },
  },
];

export interface WalkCue {
  title: string;
  body: string;
}

export const MINDFUL_WALK_CUES: WalkCue[] = [
  {title: 'تماس کف پا با زمین', body: 'آهسته قدم بردار؛ ابتدا پاشنه، بعد میانه‌ی پا و سپس پنجه را روی زمین حس کن.'},
  {title: 'وزن بدن و تعادل', body: 'متوجه شو چگونه وزن بدن با هر گام از یک پا به پای دیگر منتقل می‌شود.'},
  {title: 'صداهای اطراف', body: 'گوش بده: دورترین صدا و نزدیک‌ترین صدایی که الان می‌شنوی چیست؟'},
  {title: 'هوای روی پوست', body: 'نسیم، گرما یا خنکی هوا را روی صورت و پشت دست‌هایت احساس کن.'},
  {title: 'دیدن بدون شتاب', body: 'سه رنگ یا شکل تازه در اطراف را آرام و بی‌قضاوت ببین.'},
  {title: 'شانه‌های رها و بازدم', body: 'شانه‌ها را پایین بینداز و همراه با چهار قدم بعدی، یک بازدم آرام بکش.'},
];

export interface StretchStep {
  id: string;
  title: string;
  seconds: number;
  instruction: string;
  tip: string;
  pose: 'shoulders' | 'neck-right' | 'neck-left' | 'arms-up' | 'side-stretch';
}

export const GENTLE_STRETCH_STEPS: StretchStep[] = [
  {
    id: 'shoulders',
    title: 'چرخش آرام شانه‌ها',
    seconds: 40,
    instruction: 'شانه‌ها را آرام به سمت بالا، عقب و پایین بچرخان؛ ۵ دور عقب و ۵ دور جلو.',
    tip: 'حرکت را با تنفس هماهنگ کن و از سرعت پرهیز کن.',
    pose: 'shoulders',
  },
  {
    id: 'neck-right',
    title: 'خم کردن نرم گردن به راست',
    seconds: 30,
    instruction: 'گوش راست را بسیار نرم به شانه‌ی راست نزدیک کن؛ شانه‌ی چپ را بالا نیاور.',
    tip: 'دست نگذار و فشار نیاور؛ فقط اجازه بده وزن سر کشش ملایمی بسازد.',
    pose: 'neck-right',
  },
  {
    id: 'neck-left',
    title: 'خم کردن نرم گردن به چپ',
    seconds: 30,
    instruction: 'سر را آرام از مرکز عبور بده و به سمت چپ متمایل کن.',
    tip: 'فک را شل نگه دار و دو سه نفس آرام بکش.',
    pose: 'neck-left',
  },
  {
    id: 'arms-up',
    title: 'کشش دست‌ها بالای سر',
    seconds: 35,
    instruction: 'با یک دم عمیق دست‌ها را نرم بالای سر ببر، انگشتان را قلاب کن و ملایم قد بکش.',
    tip: 'کمر را بیش‌ازحد قوس نده؛ شانه‌ها دور از گوش بمانند.',
    pose: 'arms-up',
  },
  {
    id: 'side-stretch',
    title: 'کشش نرم پهلوها',
    seconds: 40,
    instruction: 'دست‌ها بالای سر، بسیار نرم کمی به راست و بعد به چپ متمایل شو.',
    tip: 'فقط در محدوده‌ی کاملاً راحت و بدون درد حرکت کن.',
    pose: 'side-stretch',
  },
];

export const GOOD_THINGS_IDEAS = [
  'یک فنجان چای یا قهوه‌ی دلچسب',
  'یک لحظه آفتاب گرم روی دیوار یا صورت',
  'پیام یا لبخند کوتاه یک عزیز',
  'تمام کردن یک کار کوچک معوق',
  'دوش گرم یا یک خواب کوتاه',
  'شنیدن یک آهنگ آرامش‌بخش',
  'یک وعده غذای خوشمزه',
  'پنج دقیقه سکوت و نفس راحت',
];

export const GROUNDING_STEPS_DETAILED = [
  {
    count: 5,
    key: 'sight',
    sense: 'دیدن',
    title: '۵ چیزی که همین الان می‌بینی',
    hint: 'به رنگ‌ها، نور، بافت دیوار، لیوان یا یک شیء ساده نگاه کن.',
    placeholder: 'مثلاً: نور پنجره، لیوان آبی...',
  },
  {
    count: 4,
    key: 'touch',
    sense: 'لمس کردن',
    title: '۴ چیزی که الان لمس می‌کنی',
    hint: 'تماس لباس با پوست، صندلی، کف پا با زمین یا خنکی میز.',
    placeholder: 'مثلاً: نرمی پتو، خنکی میز...',
  },
  {
    count: 3,
    key: 'sound',
    sense: 'شنیدن',
    title: '۳ صدایی که الان می‌شنوی',
    hint: 'صدای نفس خودت، کولر، خیابان یا یک پرنده از دور.',
    placeholder: 'مثلاً: صدای ساعت، باد بیرون...',
  },
  {
    count: 2,
    key: 'smell',
    sense: 'بوییدن',
    title: '۲ بویی که حس می‌کنی',
    hint: 'عطر چای، صابون، هوای تازه یا بوی آشنای اتاقت.',
    placeholder: 'مثلاً: بوی چای، هوای تازه...',
  },
  {
    count: 1,
    key: 'taste',
    sense: 'چشیدن',
    title: '۱ مزه در دهانت',
    hint: 'مزه‌ی آب، چای، خمیردندان یا فقط طعم آرام دهانت.',
    placeholder: 'مثلاً: مزه‌ی آب خنک...',
  },
] as const;
