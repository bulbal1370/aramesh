import {useEffect, useMemo, useState} from 'react';
import {
  Bookmark,
  Check,
  ChevronLeft,
  Copy,
  MessageCircleHeart,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {toPersianDigits} from '../lib/storage';
import {triggerHaptic} from '../lib/eitaaSdk';
import {VoiceInputButton} from './VoiceInputButton';

type SayNoTab = 'builder' | 'roleplay' | 'saved';
type AudienceId = 'coworker' | 'family' | 'friend' | 'partner' | 'acquaintance';
type TopicId = 'extra_work' | 'money' | 'gathering' | 'calls' | 'advice' | 'last_minute';
type ToneId = 'soft' | 'balanced' | 'firm';

interface SavedBoundaryLine {
  id: string;
  label: string;
  text: string;
  createdAt: string;
}

const SAVED_KEY = 'aramesh_saved_say_no_v1';

const AUDIENCES: Array<{id: AudienceId; label: string; opener: Record<ToneId, string>}> = [
  {
    id: 'coworker',
    label: 'همکار یا مدیر',
    opener: {
      soft: 'خیلی ممنون که این موضوع رو به من سپردی،',
      balanced: 'ممنون که اطلاع دادی،',
      firm: 'درک می‌کنم الان فوریه،',
    },
  },
  {
    id: 'family',
    label: 'خانواده و والدین',
    opener: {
      soft: 'عزیزم، برام خیلی باارزشی و دلم می‌خواست کمکت کنم،',
      balanced: 'درک می‌کنم چقدر برات مهمه،',
      firm: 'برام محترمی و می‌دونم منظورت خیره،',
    },
  },
  {
    id: 'friend',
    label: 'دوست صمیمی',
    opener: {
      soft: 'می‌دونی چقدر دوستت دارم و دلم می‌خواد کنار هم باشیم،',
      balanced: 'مرسی که به یادم بودی،',
      firm: 'دوستی ما برام خیلی ارزشمنده،',
    },
  },
  {
    id: 'partner',
    label: 'همسر یا شریک',
    opener: {
      soft: 'حس و خواسته‌ت رو می‌شنوم و برام مهمی،',
      balanced: 'متوجه‌ام این موضوع برات اهمیت داره،',
      firm: 'بهت احترام می‌ذارم و صادقانه می‌گم،',
    },
  },
  {
    id: 'acquaintance',
    label: 'آشنا یا فامیل',
    opener: {
      soft: 'لطف داری که به فکر من بودی،',
      balanced: 'ممنون از پیشنهادت،',
      firm: 'خیلی متشکرم که گفتی،',
    },
  },
];

const TOPICS: Array<{
  id: TopicId;
  label: string;
  coreNo: Record<ToneId, string>;
  alternative: string;
}> = [
  {
    id: 'extra_work',
    label: 'کار یا مسئولیت اضافه',
    coreNo: {
      soft: 'اما ظرفیت امروزِ من پره و الان نمی‌تونم این کار رو بردارم.',
      balanced: 'اما با برنامه و اولویت‌های فعلیم نمی‌رسم این کار رو انجام بدم.',
      firm: 'اما نمی‌تونم این مسئولیت اضافه رو قبول کنم.',
    },
    alternative: 'اگر تا دو روز دیگه فرصت داشت، اون موقع می‌تونم دوباره بررسیش کنم.',
  },
  {
    id: 'money',
    label: 'قرض یا ضمانت مالی',
    coreNo: {
      soft: 'ولی شرایط مالیم الان اجازه نمی‌ده قرض بدم یا ضمانت کنم.',
      balanced: 'اما تصمیم قطعی گرفتم وارد قرض یا ضمانت مالی نشم.',
      firm: 'اما تحت هیچ شرایطی نمی‌تونم قرض بدم یا ضامن بشم.',
    },
    alternative: 'اگر بخوای می‌تونم برای پیدا کردن راه جایگزین باهات هم‌فکری کنم.',
  },
  {
    id: 'gathering',
    label: 'مهمانی یا دیدار',
    coreNo: {
      soft: 'اما امشب خیلی خسته‌ام و ترجیح می‌دم استراحت کنم.',
      balanced: 'اما این بار نمی‌رسم بیام و برنامه‌م پره.',
      firm: 'اما این دفعه نمی‌تونم حضور داشته باشم.',
    },
    alternative: 'هفته‌ی آینده یک عصر آرام با هم قرار بذاریم.',
  },
  {
    id: 'calls',
    label: 'تماس یا پیام طولانی',
    coreNo: {
      soft: 'ولی الان تمرکزم روی یه کار دیگه‌ست و نمی‌رسم خوب گوش بدم.',
      balanced: 'اما الان وقت کافی برای مکالمه‌ی طولانی ندارم.',
      firm: 'اما الان نمی‌تونم تلفنی صحبت کنم.',
    },
    alternative: 'اگر موضوع فوریه، در یک پیام کوتاه بفرست تا سر فرصت بخونم.',
  },
  {
    id: 'advice',
    label: 'دخالت یا توصیه‌ی ناخواسته',
    coreNo: {
      soft: 'اما ترجیح می‌دم این تصمیم رو با سبک و حس خودم پیش ببرم.',
      balanced: 'اما الان دنبال نظر یا راهکار نیستم و می‌خوام خودم مدیریتش کنم.',
      firm: 'اما این موضوع حریم شخصیمه و خودم براش تصمیم می‌گیرم.',
    },
    alternative: 'هر وقت خودم نظر خواستم، حتماً ازت کمک می‌گیرم.',
  },
  {
    id: 'last_minute',
    label: 'درخواست لحظه‌آخری',
    coreNo: {
      soft: 'اما این‌قدر ناگهانی نمی‌تونم برنامه‌م رو تغییر بدم.',
      balanced: 'اما چون از قبل هماهنگ نشده بود، الان امکانش رو ندارم.',
      firm: 'اما نمی‌تونم برنامه‌م رو در لحظه‌ی آخر عوض کنم.',
    },
    alternative: 'لطفاً دفعات بعدی چند روز زودتر بهم بگو تا بتونم برنامه‌ریزی کنم.',
  },
];

const TONES: Array<{id: ToneId; label: string; hint: string}> = [
  {id: 'soft', label: 'نرم و گرم', hint: 'مناسب افراد نزدیک'},
  {id: 'balanced', label: 'روشن و متعادل', hint: 'بهترین حالت روزمره'},
  {id: 'firm', label: 'کوتاه و قاطع', hint: 'وقتی اصرار زیاد است'},
];

interface RoleplayScenario {
  id: string;
  tag: string;
  prompt: string;
  pushback: string;
  options: Array<{
    kind: 'passive' | 'aggressive' | 'assertive';
    label: string;
    text: string;
    feedback: string;
  }>;
  brokenRecord: string;
}

const ROLEPLAY_SCENARIOS: RoleplayScenario[] = [
  {
    id: 'rp_work',
    tag: 'محیط کار',
    prompt: 'ساعت ۶ عصر همکارت می‌گوید: «می‌دونم ساعت کاریت تموم شده، فقط همین یه فایل رو امشب جمع کن، دستت درد نکنه!»',
    pushback: '«ای بابا، تو که سریع‌تر از بقیه انجامش می‌دی، مگه چقدر وقت می‌گیره؟»',
    options: [
      {
        kind: 'passive',
        label: 'پاسخ منفعل',
        text: 'باشه… مشکلی نیست، امشب یه جوری انجامش می‌دم.',
        feedback: 'در کوتاه‌مدت بحثی پیش نمی‌آید، اما خستگی و دلخوری درونت جمع می‌شود و درخواست‌های بعدی هم تکرار می‌شوند.',
      },
      {
        kind: 'aggressive',
        label: 'پاسخ تند',
        text: 'مگه من کارمند شخصیِ توام؟ خودت تا الان کجا بودی؟',
        feedback: 'این پاسخ مرز می‌گذارد، اما تنش و کدورت غیرضروری می‌سازد و بحث از اصل موضوع منحرف می‌شود.',
      },
      {
        kind: 'assertive',
        label: 'نه گفتن سالم',
        text: 'درک می‌کنم الان فوریه، اما امشب نمی‌تونم روی این فایل کار کنم. فردا صبح ساعت ۹ اول وقت می‌بینمش.',
        feedback: 'دقیق، آرام و محترمانه! هم احساس فوریت را دیدی، هم مرز استراحتت را حفظ کردی و هم زمان واقع‌بینانه دادی.',
      },
    ],
    brokenRecord: 'ممنون که اعتماد داری، ولی واقعاً امشب امکانش نیست؛ فردا صبح اولین کار بهش سر می‌زنم.',
  },
  {
    id: 'rp_money',
    tag: 'خانواده و فامیل',
    prompt: 'یکی از نزدیکان می‌گوید: «یه وام کوچک می‌گیرم، فقط بیا امضا کن ضامنم بشی؛ خیالت راحت، قسط‌هاش با خودمه.»',
    pushback: '«یعنی به من اعتماد نداری؟ آدم برای غریبه که نه نمی‌گه، برای فامیل!»',
    options: [
      {
        kind: 'passive',
        label: 'پاسخ منفعل',
        text: 'باشه حالا یه کاریش می‌کنم، روم نمی‌شه نه بگم…',
        feedback: 'قرار گرفتن زیر بار تعهد مالی خلاف توان تو، می‌تواند رابطه‌تان را در آینده خیلی سخت‌تر خراب کند.',
      },
      {
        kind: 'aggressive',
        label: 'پاسخ تند',
        text: 'اصلاً حرفشم نزن، هیچ‌کی قسط‌هاشو نمی‌ده و همه‌ش دردسره!',
        feedback: 'حرف حق است، اما برچسب زدن به طرف مقابل باعث دفاعی شدن و قهر طولانی می‌شود.',
      },
      {
        kind: 'assertive',
        label: 'نه گفتن سالم',
        text: 'رابطه‌مون برام خیلی باارزشه، اما من اصولاً وارد ضمانت یا قرض مالی نمی‌شم تا دوستی‌مون آسیب نبینه.',
        feedback: 'عالی! به جای بهانه‌ی قابل‌بحث، یک اصل شفاف شخصی بیان کردی و احترام رابطه را هم نگه داشتی.',
      },
    ],
    brokenRecord: 'بحث بی‌اعتمادی نیست؛ تصمیم همیشگی من اینه که ضامن نشم و روی همین می‌مونم.',
  },
  {
    id: 'rp_friend',
    tag: 'دوستی',
    prompt: 'دوستت بعد از یک هفته‌ی شلوغ می‌گوید: «امشب حتماً بیا کافه، خیلی وقته ندیدمت، بدون تو صفا نداره!»',
    pushback: '«تعارف نکن دیگه! همیشه بهونه میاری، نیم ساعت هم شده بیا.»',
    options: [
      {
        kind: 'passive',
        label: 'پاسخ منفعل',
        text: 'باشه… اگه تونستم حتماً یه سر می‌زنم.',
        feedback: 'پاسخ مبهم هم خودت را در فشار می‌گذارد و هم طرف مقابل را منتظر نگه می‌دارد.',
      },
      {
        kind: 'aggressive',
        label: 'پاسخ تند',
        text: 'اصلاً حال و حوصله ندارم، منو مجبور نکن!',
        feedback: 'ممکن است نیازت به استراحت واقعی باشد، اما لحن تند پیام محبت به دوستت را پاک می‌کند.',
      },
      {
        kind: 'assertive',
        label: 'نه گفتن سالم',
        text: 'دلم برات تنگ شده، اما امشب واقعاً نیاز به استراحت دارم و نمی‌تونم بیام. جمعه‌عصر برات وقت می‌ذارم.',
        feedback: 'یک «نه» گرم و روشن! هم رابطه‌ی صمیمی را تقویت کردی و هم از فرسودگی خودت مراقبت کردی.',
      },
    ],
    brokenRecord: 'می‌دونم دلت می‌خواد ببینمت، منم همین‌طور؛ ولی امشب واقعاً خسته‌ام و جمعه با انرژی می‌بینمت.',
  },
  {
    id: 'rp_advice',
    tag: 'حریم شخصی',
    prompt: 'در جمع فامیل کسی می‌پرسد: «چرا هنوز این تصمیم مهم رو نگرفتی؟ به نظرم دقیقاً باید همین کار رو بکنی!»',
    pushback: '«من از روی دلسوزی می‌گم، چرا انقدر زود ناراحت می‌شی؟»',
    options: [
      {
        kind: 'passive',
        label: 'پاسخ منفعل',
        text: 'شما راست می‌گید… شاید حق با شما باشه، ببخشید.',
        feedback: 'تأیید کردن وقتی معذب هستی، به طرف مقابل اجازه می‌دهد دفعات بعدی صریح‌تر دخالت کند.',
      },
      {
        kind: 'aggressive',
        label: 'پاسخ تند',
        text: 'به شما چه ربطی داره؟ لطفاً سرک نکشید توی زندگیم!',
        feedback: 'مرز مشخص است، اما ممکن است فضای جمع متشنج شود و بعداً خودت حس بدی داشته باشی.',
      },
      {
        kind: 'assertive',
        label: 'نه گفتن سالم',
        text: 'ممنون از دلسوزیتون، اما ترجیح می‌دم فعلاً درباره‌ی این موضوع توی جمع صحبت نکنیم و خودم براش تصمیم بگیرم.',
        feedback: 'وقار و شفافیت کامل! موضوع را با ادب بستی و مالکیت تصمیمت را حفظ کردی.',
      },
    ],
    brokenRecord: 'می‌دونم نیتتون خیره و ممنونم؛ ولی ترجیح می‌دم این بحث رو الان ببندیم و راجع به چیز دیگه‌ای گپ بزنیم.',
  },
  {
    id: 'rp_guilt',
    tag: 'عذاب وجدان',
    prompt: 'بعد از اینکه یک درخواست را محترمانه رد کردی، طرف مقابل سکوت می‌کند و می‌گوید: «باشه، یادم می‌مونه…»',
    pushback: 'صدای درونت می‌گوید: «نکنه آدم بدی شدم؟ نکنه باید سریع کوتاه بیام؟»',
    options: [
      {
        kind: 'passive',
        label: 'عقب‌نشینی فوری',
        text: 'نه نه صبر کن! ناراحت نشو، بیا همون کار رو برات انجام بدم.',
        feedback: 'کوتاه آمدن فقط برای فرار از عذاب وجدان، باعث می‌شود طرف مقابل یاد بگیرد با دلخوری مرزت را بشکند.',
      },
      {
        kind: 'aggressive',
        label: 'پرخاش در واکنش',
        text: 'خیلی خب هر جور راحتی، قهر کن!',
        feedback: 'واکنش تند انرژی زیادی از تو می‌گیرد و گفت‌وگو را از آرامش دور می‌کند.',
      },
      {
        kind: 'assertive',
        label: 'ماندن کنار مرز',
        text: 'درک می‌کنم الان کمی ناامید شدی، اما تصمیمم همچنان همونه و همچنان برات احترام قائلم.',
        feedback: 'اینجاست که مهارت واقعی نه گفتن شکل می‌گیرد: اجازه می‌دهی دیگران ناراحتی خودشان را تجربه کنند، بدون اینکه مرز سالمت را بشکنی.',
      },
    ],
    brokenRecord: 'من دوست ندارم دلخور بشی، ولی توانم الان همینه؛ امیدوارم فردا آروم‌تر راجع بهش حرف بزنیم.',
  },
];

const GUILT_REMINDERS = [
  'نه گفتن به یک درخواست، نه گفتن به خودِ آن شخص نیست.',
  'برای یک مرز سالم، نیازی به بهانه‌تراشی و توضیح طولانی نداری.',
  'طبیعی است اگر اوایل کمی عذاب وجدان بگیری؛ این احساس به‌مرور کم می‌شود.',
  'ناراحتی کوتاه طرف مقابل در لحظه‌ی شنیدن «نه»، مسئولیت همیشگی تو نیست.',
  'وقتی به چیزی که نمی‌خواهی «نه» می‌گویی، به آرامش و سلامتی خودت «بله» گفته‌ای.',
];

function loadSavedLines(): SavedBoundaryLine[] {
  try {
    const raw = window.localStorage.getItem(SAVED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

interface SayNoStudioProps {
  accentBtnClass: string;
  accentTextClass: string;
  borderClass: string;
  fontClassName: string;
  onPracticeInChat: (prompt: string) => void;
}

export function SayNoStudio({
  accentBtnClass,
  accentTextClass,
  borderClass,
  fontClassName,
  onPracticeInChat,
}: SayNoStudioProps) {
  const [innerTab, setInnerTab] = useState<SayNoTab>('builder');

  // Builder state
  const [audienceId, setAudienceId] = useState<AudienceId>('coworker');
  const [topicId, setTopicId] = useState<TopicId>('extra_work');
  const [toneId, setToneId] = useState<ToneId>('balanced');
  const [includeAlt, setIncludeAlt] = useState(true);
  const [customDetail, setCustomDetail] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Role-play state
  const [rpIdx, setRpIdx] = useState(0);
  const [rpPick, setRpPick] = useState<number | null>(null);
  const [showPushback, setShowPushback] = useState(false);

  // Saved bank & guilt checklist
  const [savedLines, setSavedLines] = useState<SavedBoundaryLine[]>(() => loadSavedLines());
  const [newLabel, setNewLabel] = useState('');
  const [newText, setNewText] = useState('');
  const [checkedReminders, setCheckedReminders] = useState<Record<number, boolean>>({});

  useEffect(() => {
    try {
      window.localStorage.setItem(SAVED_KEY, JSON.stringify(savedLines));
    } catch {
      // ignore storage quota errors
    }
  }, [savedLines]);

  const audience = AUDIENCES.find((a) => a.id === audienceId) || AUDIENCES[0];
  const topic = TOPICS.find((t) => t.id === topicId) || TOPICS[0];

  const builtParts = useMemo(() => {
    const opener = audience.opener[toneId];
    const core = topic.coreNo[toneId];
    const alt = includeAlt ? topic.alternative : '';
    const detail = customDetail.trim();
    const full = [
      `${opener} ${core}`,
      detail ? `(${detail})` : '',
      alt,
    ]
      .filter(Boolean)
      .join(' ');
    return {opener, core, alt, full};
  }, [audience, topic, toneId, includeAlt, customDetail]);

  const copyText = (key: string, text: string) => {
    void navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    triggerHaptic('light');
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleSaveCurrent = () => {
    const id = `sn_${Date.now().toString(36)}`;
    const entry: SavedBoundaryLine = {
      id,
      label: `${audience.label} · ${topic.label}`,
      text: builtParts.full,
      createdAt: new Date().toISOString(),
    };
    setSavedLines((prev) => [entry, ...prev.filter((x) => x.text !== entry.text)].slice(0, 20));
    triggerHaptic('success');
    setCopiedKey('saved_now');
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleAddCustom = () => {
    if (!newText.trim()) return;
    const entry: SavedBoundaryLine = {
      id: `sn_${Date.now().toString(36)}`,
      label: newLabel.trim() || 'جمله‌ی شخصی من',
      text: newText.trim(),
      createdAt: new Date().toISOString(),
    };
    setSavedLines((prev) => [entry, ...prev].slice(0, 20));
    setNewLabel('');
    setNewText('');
    triggerHaptic('success');
  };

  const rp = ROLEPLAY_SCENARIOS[rpIdx];
  const rpOption = rpPick !== null ? rp.options[rpPick] : null;

  return (
    <div className="space-y-4">
      {/* Compact inner mode bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#F4EEE4] dark:bg-[#17211E]">
          {(
            [
              {id: 'builder', label: 'سازنده‌ی فوری «نه»'},
              {id: 'roleplay', label: 'تمرین نقش‌آفرینی'},
              {
                id: 'saved',
                label: `بانک نه‌های من (${toPersianDigits(savedLines.length)})`,
              },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                triggerHaptic('select');
                setInnerTab(item.id);
              }}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                innerTab === item.id
                  ? accentBtnClass
                  : 'text-[#52605C] dark:text-[#9EB0AA]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <p className="text-[11px] text-[#6E7D79] dark:text-[#8E9F99] inline-flex items-center gap-1">
          <ShieldCheck className="h-3.5 w-3.5 text-[#14534A] dark:text-[#75C2B2]" />
          <span>آفلاین، بدون مصرف سهمیه و محرمانه</span>
        </p>
      </div>

      {/* MODE 1: Instant Offline Say-No Builder */}
      {innerTab === 'builder' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-6 sanctuary-surface rounded-3xl p-5 sm:p-6 space-y-5">
            <div className="space-y-1">
              <h2 className="font-companion-literary text-xl sm:text-2xl font-semibold text-[#1E2B27] dark:text-[#F4EFE6]">
                سازنده‌ی جمله‌ی «نه» محترمانه
              </h2>
              <p className="text-xs text-[#52605C] dark:text-[#A9B8B2] leading-relaxed">
                بدون بهانه‌تراشی و بدون دلخوری، با فرمول سه‌گامه‌ی همدلی، نه گفتن شفاف و مرز آرام جمله‌ی خودت را بساز.
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#4C443A] dark:text-[#C5D1CC]">
                ۱. طرف مقابل کیست؟
              </p>
              <div className="flex flex-wrap gap-1.5">
                {AUDIENCES.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setAudienceId(a.id)}
                    className={`min-h-[38px] px-3 rounded-xl text-xs font-medium cursor-pointer transition-colors ${
                      audienceId === a.id
                        ? accentBtnClass
                        : 'bg-[#F2ECE3] dark:bg-[#1E2926] text-[#52605C] dark:text-[#9EB0AA]'
                    }`}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#4C443A] dark:text-[#C5D1CC]">
                ۲. درخواست درباره‌ی چیست؟
              </p>
              <div className="flex flex-wrap gap-1.5">
                {TOPICS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTopicId(t.id)}
                    className={`min-h-[38px] px-3 rounded-xl text-xs font-medium cursor-pointer transition-colors ${
                      topicId === t.id
                        ? accentBtnClass
                        : 'bg-[#F2ECE3] dark:bg-[#1E2926] text-[#52605C] dark:text-[#9EB0AA]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#4C443A] dark:text-[#C5D1CC]">
                ۳. لحن مورد نظرت
              </p>
              <div className="grid grid-cols-3 gap-2">
                {TONES.map((tn) => (
                  <button
                    key={tn.id}
                    type="button"
                    onClick={() => setToneId(tn.id)}
                    className={`min-h-[54px] rounded-xl p-2 text-center cursor-pointer border transition-colors ${
                      toneId === tn.id
                        ? `${accentBtnClass} border-transparent`
                        : `bg-[#FAF6F0] dark:bg-[#182220] text-[#4C443A] dark:text-[#C5D1CC] ${borderClass}`
                    }`}
                  >
                    <span className="block text-xs font-bold">{tn.label}</span>
                    <span className="block text-[10px] opacity-80 mt-0.5">{tn.hint}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="flex items-center gap-2 text-xs text-[#4C443A] dark:text-[#C5D1CC] cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeAlt}
                  onChange={(e) => setIncludeAlt(e.target.checked)}
                  className="h-4 w-4 accent-[#14534A] dark:accent-[#75C2B2]"
                />
                <span>اضافه کردن یک پیشنهاد جایگزین محترمانه</span>
              </label>
              <input
                type="text"
                value={customDetail}
                onChange={(e) => setCustomDetail(e.target.value)}
                placeholder="توضیح اختیاری (مثلاً: این هفته امتحان دارم)…"
                className={`w-full min-h-[42px] rounded-xl border ${borderClass} bg-[#FBF8F3] dark:bg-[#0E1514] px-3.5 text-xs text-[#221F1A] dark:text-[#F4EFE6] placeholder:text-[#8B8376]`}
              />
            </div>
          </div>

          <div className="lg:col-span-6 space-y-4">
            {/* Final ready-to-send phrase */}
            <div className="sanctuary-surface rounded-3xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <p className={`text-xs font-bold ${accentTextClass}`}>
                  جمله‌ی آماده برای گفتن یا ارسال
                </p>
                <span className="text-[11px] text-[#7A6F61] dark:text-[#8E9F99]">
                  {audience.label} · {TONES.find((t) => t.id === toneId)?.label}
                </span>
              </div>

              <p
                className={`${fontClassName} text-[17px] sm:text-[18px] text-[#221F1A] dark:text-[#F4EFE6] leading-[2]`}
              >
                «{builtParts.full}»
              </p>

              {/* 3-step formula breakdown */}
              <div className="pt-3 border-t border-[#ECE3D5] dark:border-[#263530] space-y-1.5 text-[11px] text-[#5C5347] dark:text-[#A4B3AE]">
                <p>
                  <strong className={accentTextClass}>گام ۱ (همدلی کوتاه):</strong> {builtParts.opener}
                </p>
                <p>
                  <strong className={accentTextClass}>گام ۲ (نه‌ی روشن):</strong> {builtParts.core}
                </p>
                {builtParts.alt && (
                  <p>
                    <strong className={accentTextClass}>گام ۳ (مرز / جایگزین):</strong> {builtParts.alt}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => copyText('built', builtParts.full)}
                  className={`min-h-[42px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${accentBtnClass}`}
                >
                  {copiedKey === 'built' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  <span>{copiedKey === 'built' ? 'کپی شد' : 'کپی جمله'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveCurrent}
                  className="min-h-[42px] px-4 rounded-xl bg-[#F0E9DE] dark:bg-[#1B2623] text-xs font-semibold text-[#221F1A] dark:text-[#F4EFE6] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedKey === 'saved_now' ? (
                    <Check className="h-4 w-4 text-[#14534A] dark:text-[#75C2B2]" />
                  ) : (
                    <Bookmark className="h-4 w-4" />
                  )}
                  <span>{copiedKey === 'saved_now' ? 'ذخیره شد' : 'ذخیره در بانک من'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onPracticeInChat(
                      `می‌خواهم تمرین کنم به «${audience.label}» درباره‌ی «${topic.label}» محترمانه نه بگویم. اگر جواب داد و اصرار کرد، چطور آرام روی مرزم بمانم؟`,
                    )
                  }
                  className="min-h-[42px] px-4 rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] text-xs font-semibold text-[#4C443A] dark:text-[#C5D1CC] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <MessageCircleHeart className="h-4 w-4" />
                  <span>تمرین در درددل</span>
                </button>
              </div>
            </div>

            {/* Guilt-relief checklist */}
            <div className="sanctuary-surface rounded-3xl p-5 space-y-3">
              <p className="text-xs font-bold text-[#8C5F20] dark:text-[#DDB976] inline-flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5" />
                <span>یادآوری‌های آرامش‌بخش بعد از نه گفتن</span>
              </p>
              <div className="space-y-1.5">
                {GUILT_REMINDERS.map((line, idx) => {
                  const done = !!checkedReminders[idx];
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setCheckedReminders((prev) => ({...prev, [idx]: !prev[idx]}));
                        triggerHaptic('light');
                      }}
                      className="w-full text-right flex items-start gap-2.5 py-1.5 text-xs text-[#4C443A] dark:text-[#C5D1CC] cursor-pointer"
                    >
                      <span
                        className={`mt-0.5 h-4 w-4 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                          done
                            ? 'bg-[#14534A] dark:bg-[#75C2B2] border-transparent text-white dark:text-[#0C1412]'
                            : 'border-[#C7B9A4] dark:border-[#3A4D48]'
                        }`}
                      >
                        {done && <Check className="h-3 w-3" />}
                      </span>
                      <span className={done ? 'opacity-65 line-through' : 'leading-relaxed'}>
                        {line}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODE 2: Interactive 5-Scenario Role-Play */}
      {innerTab === 'roleplay' && (
        <div className="sanctuary-surface rounded-3xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className={`text-xs font-semibold ${accentTextClass}`}>
                تمرین {toPersianDigits(rpIdx + 1)} از {toPersianDigits(ROLEPLAY_SCENARIOS.length)} · {rp.tag}
              </p>
              <h3 className="font-companion-literary text-xl font-semibold text-[#221F1A] dark:text-[#F4EFE6] mt-0.5">
                اگر این موقعیت پیش آمد، کدام پاسخ را انتخاب می‌کنی؟
              </h3>
            </div>
            <div className="flex items-center gap-1">
              {ROLEPLAY_SCENARIOS.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setRpIdx(idx);
                    setRpPick(null);
                    setShowPushback(false);
                  }}
                  aria-label={`موقعیت ${toPersianDigits(idx + 1)}`}
                  className={`h-8 w-8 rounded-lg text-xs font-semibold tabular-nums cursor-pointer ${
                    idx === rpIdx
                      ? accentBtnClass
                      : 'bg-[#F0E9DE] dark:bg-[#1B2623] text-[#5C5347] dark:text-[#A4B3AE]'
                  }`}
                >
                  {toPersianDigits(idx + 1)}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-[#FAF6F0] dark:bg-[#16211E] border border-[#E4DACA] dark:border-[#2A3B37] p-4 sm:p-5">
            <p className={`${fontClassName} text-[16px] sm:text-[17px] text-[#221F1A] dark:text-[#F4EFE6] leading-[1.9]`}>
              {rp.prompt}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {rp.options.map((opt, idx) => {
              const selected = rpPick === idx;
              const isHealthy = opt.kind === 'assertive';
              let cardCls =
                'border-[#E4DACA] dark:border-[#2A3B37] bg-white dark:bg-[#182220] hover:border-[#14534A]/50 dark:hover:border-[#75C2B2]/50';
              if (rpPick !== null) {
                if (isHealthy) {
                  cardCls =
                    'border-[#14534A] dark:border-[#75C2B2] bg-[#E7F1EE] dark:bg-[#19302B]';
                } else if (selected) {
                  cardCls =
                    'border-[#9E473C] dark:border-[#E1988E] bg-[#F7EAE7] dark:bg-[#311F1C]';
                }
              }
              return (
                <button
                  key={opt.kind}
                  type="button"
                  onClick={() => {
                    setRpPick(idx);
                    setShowPushback(false);
                    triggerHaptic(isHealthy ? 'success' : 'light');
                  }}
                  className={`text-right rounded-2xl border-2 p-4 flex flex-col gap-2 cursor-pointer transition-colors ${cardCls}`}
                >
                  <p
                    className={`text-[11px] font-bold ${
                      rpPick !== null && isHealthy
                        ? 'text-[#14534A] dark:text-[#75C2B2]'
                        : 'text-[#7A6F61] dark:text-[#8E9F99]'
                    }`}
                  >
                    {rpPick !== null ? opt.label : `انتخاب ${toPersianDigits(idx + 1)}`}
                  </p>
                  <p className="text-xs text-[#221F1A] dark:text-[#F4EFE6] leading-relaxed">
                    «{opt.text}»
                  </p>
                </button>
              );
            })}
          </div>

          {rpOption && (
            <div className="space-y-3">
              <div
                className={`rounded-2xl p-4 text-xs leading-relaxed ${
                  rpOption.kind === 'assertive'
                    ? 'bg-[#E7F1EE] dark:bg-[#19302B] text-[#14534A] dark:text-[#A7E2D5]'
                    : 'bg-[#F7EAE7] dark:bg-[#311F1C] text-[#7A352C] dark:text-[#EBC2BC]'
                }`}
              >
                <p className="font-bold mb-1">{rpOption.label}</p>
                <p>{rpOption.feedback}</p>
              </div>

              {!showPushback ? (
                <button
                  type="button"
                  onClick={() => setShowPushback(true)}
                  className="min-h-[40px] px-4 rounded-xl bg-[#F0E9DE] dark:bg-[#1B2623] text-xs font-semibold text-[#221F1A] dark:text-[#F4EFE6] cursor-pointer"
                >
                  اگر طرف مقابل دوباره اصرار کرد چطور جواب بدهم؟
                </button>
              ) : (
                <div className="rounded-2xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#141F1C] p-4 space-y-2.5">
                  <p className="text-xs font-bold text-[#8C5F20] dark:text-[#DDB976]">
                    اصرار طرف مقابل:
                  </p>
                  <p className="text-xs text-[#4C443A] dark:text-[#C5D1CC] leading-relaxed">
                    {rp.pushback}
                  </p>
                  <p className={`text-xs font-bold ${accentTextClass} pt-1`}>
                    تکنیک «تکرار آرام مرز»:
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className={`${fontClassName} text-[15px] text-[#221F1A] dark:text-[#F4EFE6] leading-relaxed`}>
                      «{rp.brokenRecord}»
                    </p>
                    <button
                      type="button"
                      onClick={() => copyText(`br_${rp.id}`, rp.brokenRecord)}
                      className="min-h-[34px] px-2.5 rounded-lg text-xs text-[#52605C] dark:text-[#9EB0AA] inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedKey === `br_${rp.id}` ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{copiedKey === `br_${rp.id}` ? 'کپی شد' : 'کپی'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#ECE3D5] dark:border-[#263530]">
            <button
              type="button"
              onClick={() => {
                setRpPick(null);
                setShowPushback(false);
              }}
              className="min-h-[40px] px-3.5 rounded-xl bg-[#F0E9DE] dark:bg-[#1B2623] text-xs font-semibold text-[#4C443A] dark:text-[#C5D1CC] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>تلاش دوباره</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setRpIdx((i) => (i + 1) % ROLEPLAY_SCENARIOS.length);
                setRpPick(null);
                setShowPushback(false);
              }}
              className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${accentBtnClass}`}
            >
              <span>موقعیت بعدی</span>
              <ChevronLeft className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* MODE 3: Saved Personal Boundary Bank */}
      {innerTab === 'saved' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 sanctuary-surface rounded-3xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#221F1A] dark:text-[#F4EFE6]">
              افزودن جمله‌ی شخصی به بانک نه‌ها
            </h3>
            <input
              type="text"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="عنوان کوتاه (مثلاً: اضافه کاری شب)"
              className={`w-full min-h-[42px] rounded-xl border ${borderClass} bg-[#FBF8F3] dark:bg-[#0E1514] px-3 text-xs text-[#221F1A] dark:text-[#F4EFE6]`}
            />
            <div className="space-y-1.5">
              <div className="flex items-center justify-end">
                <VoiceInputButton
                  onTranscript={(chunk) =>
                    setNewText((prev) => (prev ? `${prev} ${chunk}` : chunk))
                  }
                />
              </div>
              <textarea
                rows={3}
                value={newText}
                onChange={(e) => setNewText(e.target.value)}
                placeholder="جمله‌ی کوتاه و محترمانه‌ای که باهاش راحتی…"
                className={`w-full rounded-xl border ${borderClass} bg-[#FBF8F3] dark:bg-[#0E1514] p-3 text-xs text-[#221F1A] dark:text-[#F4EFE6]`}
              />
            </div>
            <button
              type="button"
              disabled={!newText.trim()}
              onClick={handleAddCustom}
              className={`w-full min-h-[42px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45 ${accentBtnClass}`}
            >
              <Plus className="h-4 w-4" />
              <span>ذخیره روی دستگاه</span>
            </button>
          </div>

          <div className="lg:col-span-7 space-y-3">
            {savedLines.length === 0 ? (
              <div className="sanctuary-surface rounded-3xl p-8 text-center text-xs text-[#6E7D79] dark:text-[#8E9F99] leading-relaxed">
                هنوز جمله‌ای ذخیره نکرده‌ای. از «سازنده‌ی فوری» یک جمله بساز و ذخیره کن تا وقت‌هایی که تحت فشاری، سریع کپیش کنی.
              </div>
            ) : (
              savedLines.map((item) => (
                <div
                  key={item.id}
                  className="sanctuary-surface rounded-2xl p-4 sm:p-5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className={`text-xs font-bold ${accentTextClass}`}>{item.label}</p>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => copyText(item.id, item.text)}
                        className="min-h-[34px] px-2.5 rounded-lg text-xs text-[#52605C] dark:text-[#9EB0AA] inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedKey === item.id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        <span>{copiedKey === item.id ? 'کپی شد' : 'کپی'}</span>
                      </button>
                      <button
                        type="button"
                        aria-label="حذف جمله"
                        onClick={() => setSavedLines((prev) => prev.filter((x) => x.id !== item.id))}
                        className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg text-[#9E473C] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <p className={`${fontClassName} text-[16px] text-[#221F1A] dark:text-[#F4EFE6] leading-[1.9]`}>
                    «{item.text}»
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
