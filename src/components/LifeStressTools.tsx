import {useState} from 'react';
import {
  Box,
  Check,
  Copy,
  Globe,
  Mic,
  MicOff,
  Sparkles,
  Trash2,
  Wallet,
  Wind,
} from 'lucide-react';
import {createId, formatPersianDate, toPersianDigits} from '../lib/storage';
import type {NavTab, WorryItem} from '../types';

interface LifeStressToolsProps {
  worryItems: WorryItem[];
  worryTime: string;
  hidePrivateNotes: boolean;
  onAddWorry: (item: WorryItem) => void;
  onToggleWorryResolved: (id: string) => void;
  onDeleteWorry: (id: string) => void;
  onChangeWorryTime: (time: string) => void;
  onJump: (tab: NavTab, subTab?: string) => void;
}

const FINANCE_STEPS = [
  {id: 'f1', title: 'یک نفس آرام قبل از دیدن عددها', desc: 'استرس شدید تصمیم‌گیری را سخت‌تر می‌کند؛ اول ۳ بازدم طولانی بکش.'},
  {id: 'f2', title: 'فقط خرج‌های ضروری همین هفته را جدا کن', desc: 'لازم نیست الان کل سال را حل کنی؛ فقط ۳ اولویت اصلی این هفته را بنویس.'},
  {id: 'f3', title: 'یک کار کوچک که امروز از دستت برمی‌آید', desc: 'مثل یک تماس، پیگیری، نوشتن لیست بدهی روی کاغذ یا لغو یک هزینه اضافه.'},
  {id: 'f4', title: 'خبرهای قیمت را فقط یک بار در روز چک کن', desc: 'دیدن مدام نوسان قیمت فقط ضربان قلبت را بالا می‌برد، چیزی را کم نمی‌کند.'},
];

const FINANCE_SCRIPTS = [
  {
    key: 'spouse',
    label: 'صحبت با همسر درباره فشار مالی',
    text: 'الان فشار مالی کمی خسته‌ام کرده، می‌خوام با هم آرام بنشینیم و بدون مقصر دانستن هم، فقط برای این ماه تصمیم بگیریم.',
  },
  {
    key: 'family',
    label: 'پاسخ محترمانه وقتی توقع خرید یا خرج اضافه دارند',
    text: 'این روزها اولویت من هزینه‌های ضروری زندگیه؛ فعلاً ترجیح می‌دم برای این مورد خرج نکنم.',
  },
  {
    key: 'debt',
    label: 'درخواست مهلت یا قسط‌بندی محترمانه',
    text: 'شرایطم الان کمی فشرده‌ست، برام خیلی مهمه که درست حساب کنم؛ می‌تونیم زمان پرداخت رو با هم تنظیم کنیم؟',
  },
  {
    key: 'kids',
    label: 'گفت‌وگو با فرزند درباره گرانی بدون ایجاد ترس',
    text: 'الان همه‌چیز گرون‌تر شده و ما داریم با برنامه خرید می‌کنیم؛ همه‌چیز تحت کنترله و با هم از پسش برمیایم.',
  },
];

const FINANCE_SCENARIOS = {
  inflation: {
    label: 'گرانی و خرج روزمره',
    steps: [
      'چک کردن قیمت دلار و بازار را به یک بار در روز محدود کن.',
      'سه خرید ضروری این هفته را از خریدهای «باشد برای بعد» جدا بنویس.',
      'روی چیزی تمرکز کن که الان در خانه داری و همین امروز می‌توانی از آن استفاده کنی.',
    ],
  },
  unemployment: {
    label: 'بیکاری و درآمد ناپایدار',
    steps: [
      'هر روز فقط ۱ ساعت را برای جست‌وجوی کار یا پیام دادن به ۲ آشنا بگذار، نه تمام روز.',
      'یک کار کوچک مهارتی یا پاره‌وقت را روی کاغذ بیاور تا حس حرکت برگردد.',
      'ارزش تو برابر با شغل یا درآمد این ماهت نیست؛ روزهای سخت می‌گذرند.',
    ],
  },
  debt: {
    label: 'بدهی و قسط',
    steps: [
      'همه‌ی بدهی‌ها را روی یک کاغذ با تاریخ سررسید بنویس تا از حالت ترس مبهم درآید.',
      'اول با کسی که سررسیدش نزدیک‌تر است صادقانه و محترمانه برای مهلت یا تقسیط حرف بزن.',
      'بعد از برنامه‌ریزی روی کاغذ، بقیه‌ی شب را به استراحت بده و تکرار محاسبه را متوقف کن.',
    ],
  },
} as const;

function analyzeWorryLocally(text: string): {
  bucket: 'control' | 'later';
  reason: string;
  suggestedStep: string;
} {
  const norm = text.replace(/\u200c/g, ' ').toLowerCase();
  const isOutOfControl =
    /دلار|تورم|گرانی|جنگ|زلزله|آینده|سرنوشت|آب و هوا|اخبار|قضاوت|دیگران چی|نظر بقیه|مریضی|بیمار شد|بیکاری کشور|اقتصاد/.test(
      norm,
    );
  if (isOutOfControl) {
    return {
      bucket: 'later',
      reason: 'این موضوع بیشتر به شرایط بیرون یا آینده مربوط است و الان مستقیماً دست تو نیست.',
      suggestedStep: '',
    };
  }
  if (/بدهی|قسط|اجاره|خرج|پول/.test(norm)) {
    return {
      bucket: 'control',
      reason: 'بخش‌هایی از مدیریت امروزش دست خودت است.',
      suggestedStep: 'روی کاغذ فقط خرج‌های ضروری این هفته را بنویس و یک تماس یا پیگیری کوچک انجام بده.',
    };
  }
  if (/دعوا|بحث|دوست|همسر|مادر|پدر|خانواده|همکار/.test(norm)) {
    return {
      bucket: 'control',
      reason: 'رفتار طرف مقابل نه، اما لحن و زمان گفت‌وگوی تو دست خودت است.',
      suggestedStep: 'قبل از جواب دادن ۱۰ دقیقه فاصله بگیر و یک جمله آرام برای شفاف شدن بنویس.',
    };
  }
  if (/امتحان|کنکور|درس|پروژه|کار/.test(norm)) {
    return {
      bucket: 'control',
      reason: 'شروع یک بخش کوچک همین الان در کنترل توست.',
      suggestedStep: 'فقط برای ۲۰ دقیقه یک بخش ساده را انجام بده و بعد ۵ دقیقه استراحت کن.',
    };
  }
  return {
    bucket: 'control',
    reason: 'این نگرانی را می‌شود به یک قدم کوچک همین امروز تبدیل کرد.',
    suggestedStep: 'یک کار خیلی کوچک ۲ دقیقه‌ای انتخاب کن که فشار این موضوع را کمی کمتر کند.',
  };
}

const MIGRATION_TIPS = {
  away: {
    title: 'برای وقتی از خانواده و خانه دوری',
    steps: [
      'دلتنگی نشانه ضعف نیست؛ نشانه عمق علاقه‌ات است.',
      'به‌جای گفتگوی طولانی پر از نگرانی، یک پیام صوتی کوتاه ۱ دقیقه‌ای یا عکس روزمره بفرست.',
      'یک ساعت ثابت در هفته برای تماس آرام بدون عجله بگذار.',
      'یک حس آشنای خانه بساز: چای گرم، صدای باران یا یک شعر حافظ.',
    ],
    message: 'سلام، دلم براتون تنگ شد. فقط خواستم بگم حالم خوبه و به یادتونم؛ هر وقت وقت داشتید یک ویس کوتاه بفرستید.',
  },
  family: {
    title: 'برای خانواده‌ای که چشم‌به‌راه مانده',
    steps: [
      'اختلاف ساعت و شلوغی کار یعنی دیر جواب دادن لزوماً به معنی بی‌توجهی نیست.',
      'در تماس‌ها فقط از نگرانی و کمبودها نگو؛ یک خاطره خوب یا اتفاق ساده روز را تعریف کن.',
      'حق داری گاهی گریه کنی یا دلت تنگ شود، بعد یک کار کوچک برای آرام شدن خودت انجام بده.',
    ],
    message: 'عزیزم، فقط خواستم بدونی دلمون برات تنگه و برات آرزوی آرامش داریم. لازم نیست الان زنگ بزنی، فقط مراقب خودت باش.',
  },
};

export function LifeStressTools({
  worryItems,
  worryTime,
  hidePrivateNotes,
  onAddWorry,
  onToggleWorryResolved,
  onDeleteWorry,
  onChangeWorryTime,
  onJump,
}: LifeStressToolsProps) {
  const [tab, setTab] = useState<'worry' | 'finance' | 'migration'>('worry');

  // Worry box state
  const [wText, setWText] = useState('');
  const [wBucket, setWBucket] = useState<'control' | 'later'>('control');
  const [wStep, setWStep] = useState('');
  const [wSuggestionReason, setWSuggestionReason] = useState<string | null>(null);
  const [listening, setListening] = useState(false);

  // Finance checklist & scenario state
  const [finDone, setFinDone] = useState<string[]>([]);
  const [finScenario, setFinScenario] = useState<'inflation' | 'unemployment' | 'debt'>('inflation');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Migration role toggle
  const [migSide, setMigSide] = useState<'away' | 'family'>('away');

  const handleVoiceWorry = () => {
    const SpeechRec =
      (window as unknown as {SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown})
        .SpeechRecognition ||
      (window as unknown as {webkitSpeechRecognition?: unknown}).webkitSpeechRecognition;
    if (!SpeechRec || listening) {
      setListening(false);
      return;
    }
    try {
      const rec = new (SpeechRec as new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: {results: ArrayLike<ArrayLike<{transcript: string}>>}) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      })();
      rec.lang = 'fa-IR';
      rec.interimResults = false;
      setListening(true);
      rec.onresult = (e) => {
        const t = e.results?.[0]?.[0]?.transcript || '';
        if (t) setWText((p) => (p ? `${p} ${t}` : t));
      };
      rec.onerror = () => setListening(false);
      rec.onend = () => setListening(false);
      rec.start();
    } catch {
      setListening(false);
    }
  };

  const handleSuggestWorry = () => {
    if (!wText.trim()) return;
    const res = analyzeWorryLocally(wText);
    setWBucket(res.bucket);
    if (res.suggestedStep) setWStep(res.suggestedStep);
    setWSuggestionReason(res.reason);
  };

  const handleSaveWorry = () => {
    if (!wText.trim()) return;
    onAddWorry({
      id: createId('wry'),
      text: wText.trim(),
      bucket: wBucket,
      nextStep: wBucket === 'control' ? wStep.trim() || undefined : undefined,
      resolved: false,
      createdAt: new Date().toISOString(),
    });
    setWText('');
    setWStep('');
    setWSuggestionReason(null);
  };

  const handleCopy = (key: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const inControl = worryItems.filter((w) => w.bucket === 'control');
  const outOfControl = worryItems.filter((w) => w.bucket === 'later');

  return (
    <div className="space-y-5">
      {/* Sub-mode selector */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {(
          [
            {id: 'worry', label: 'صندوقچه‌ی نگرانی', desc: 'در کنترل من یا نه؟', icon: Box},
            {id: 'finance', label: 'آرامش در فشار مالی', desc: 'گرانی، بدهی و گفتگو', icon: Wallet},
            {id: 'migration', label: 'دلتنگی و مهاجرت', desc: 'دوری از خانه و خانواده', icon: Globe},
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`p-3.5 rounded-2xl border text-right flex items-center gap-3 cursor-pointer transition-colors ${
                active
                  ? 'bg-[#14534A] dark:bg-[#75C2B2] border-transparent text-white dark:text-[#0C1311]'
                  : 'sanctuary-surface text-[#17211F] dark:text-[#EEF2F0] hover:border-[#14534A]/45'
              }`}
            >
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                  active
                    ? 'bg-white/20 dark:bg-black/15'
                    : 'bg-[#E3F4F0] dark:bg-[#19302B] text-[#0F6B5C] dark:text-[#75C2B2]'
                }`}
              >
                <Icon className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs font-bold">{item.label}</p>
                <p
                  className={`text-[11px] mt-0.5 ${
                    active ? 'text-white/85 dark:text-[#0C1311]/75' : 'text-[#6E7D79]'
                  }`}
                >
                  {item.desc}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* 1. Worry Box */}
      {tab === 'worry' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 sanctuary-surface rounded-3xl p-5 space-y-4">
            <div>
              <h3 className="text-base font-bold text-[#17211F] dark:text-[#EEF2F0]">
                نگرانی‌ات را همینجا بگذار
              </h3>
              <p className="text-xs text-[#6E7D79] dark:text-[#849690] mt-1 leading-relaxed">
                بنویس یا با صدا بگو چه چیزی فکرت را درگیر کرده و مشخص کن دست توست یا نه.
              </p>
            </div>

            <div className="flex gap-2">
              <textarea
                rows={3}
                value={wText}
                onChange={(e) => setWText(e.target.value)}
                placeholder="مثلاً: نگرانم این ماه دخل‌وخرجم جور نشود..."
                className="flex-1 rounded-xl border border-[#DFE6E1] dark:border-[#23332F] bg-[#F4F6F4] dark:bg-[#0C1311] p-3 text-sm"
              />
              <button
                type="button"
                onClick={handleVoiceWorry}
                aria-label="ثبت صوتی نگرانی"
                className={`h-11 w-11 shrink-0 flex items-center justify-center rounded-xl border cursor-pointer ${
                  listening
                    ? 'bg-[#B84237] text-white border-transparent'
                    : 'border-[#DFE6E1] dark:border-[#23332F] text-[#52605C]'
                }`}
              >
                {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>
            </div>

            {wText.trim() && (
              <button
                type="button"
                onClick={handleSuggestWorry}
                className="w-full min-h-[40px] px-3.5 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#E2F1EE] dark:bg-[#1B332E] text-xs font-bold text-[#14635C] dark:text-[#78C6B7] cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>جداسازی هوشمند: در کنترل من هست یا نه؟</span>
              </button>
            )}

            {wSuggestionReason && (
              <p className="text-xs text-[#14635C] dark:text-[#78C6B7] bg-[#F4F6F4] dark:bg-[#1B2925] rounded-xl p-3 leading-relaxed">
                {wSuggestionReason}
              </p>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setWBucket('control')}
                className={`min-h-[42px] px-3 rounded-xl text-xs font-bold cursor-pointer border ${
                  wBucket === 'control'
                    ? 'bg-[#E3F4F0] dark:bg-[#19302B] text-[#0F6B5C] dark:text-[#75C2B2] border-[#0F6B5C]'
                    : 'bg-[#F4F6F4] dark:bg-[#1B2925] text-[#52605C] border-transparent'
                }`}
              >
                در کنترل من است
              </button>
              <button
                type="button"
                onClick={() => setWBucket('later')}
                className={`min-h-[42px] px-3 rounded-xl text-xs font-bold cursor-pointer border ${
                  wBucket === 'later'
                    ? 'bg-[#FBF2E1] dark:bg-[#2B2316] text-[#9E6A1C] dark:text-[#E3BE7A] border-[#9E6A1C]'
                    : 'bg-[#F4F6F4] dark:bg-[#1B2925] text-[#52605C] border-transparent'
                }`}
              >
                دست من نیست (نگه‌دار)
              </button>
            </div>

            {wBucket === 'control' ? (
              <input
                type="text"
                value={wStep}
                onChange={(e) => setWStep(e.target.value)}
                placeholder="یک قدم کوچک که همین امروز می‌توانی برداری (اختیاری)"
                className="w-full min-h-[44px] rounded-xl border border-[#DFE6E1] dark:border-[#23332F] bg-[#F4F6F4] dark:bg-[#0C1311] px-3 text-xs"
              />
            ) : (
              <div className="rounded-xl bg-[#FBF2E1] dark:bg-[#2B2316] p-3 flex items-center justify-between gap-2 text-xs">
                <span className="text-[#7A541B] dark:text-[#E3BE7A]">
                  وقت نگرانی روزانه:
                </span>
                <input
                  type="time"
                  value={worryTime}
                  onChange={(e) => onChangeWorryTime(e.target.value)}
                  className="rounded-lg border border-[#EAD6B0] dark:border-[#493A21] bg-white dark:bg-[#141F1C] px-2 py-1 text-xs tabular-nums"
                />
              </div>
            )}

            <button
              type="button"
              onClick={handleSaveWorry}
              disabled={!wText.trim()}
              className="w-full min-h-[46px] rounded-xl bg-[#0F6B5C] dark:bg-[#75C2B2] text-white dark:text-[#0C1311] text-sm font-bold cursor-pointer disabled:opacity-45"
            >
              گذاشتن در صندوقچه
            </button>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sanctuary-surface rounded-3xl p-4 space-y-2.5">
              <h4 className="text-xs font-bold text-[#0F6B5C] dark:text-[#75C2B2]">
                در کنترل من ({toPersianDigits(inControl.length)})
              </h4>
              {inControl.length === 0 ? (
                <p className="text-xs text-[#6E7D79] py-4">هنوز موردی ثبت نشده.</p>
              ) : (
                inControl.map((w) => (
                  <div key={w.id} className="p-3 rounded-xl bg-[#F4F6F4] dark:bg-[#1B2925] space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleWorryResolved(w.id)}
                        className={`text-right text-xs font-medium cursor-pointer flex-1 ${
                          w.resolved ? 'line-through opacity-60' : ''
                        }`}
                      >
                        {hidePrivateNotes ? '••• یادداشت خصوصی •••' : w.text}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteWorry(w.id)}
                        aria-label="حذف"
                        className="text-[#B84237] cursor-pointer p-1"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    {w.nextStep && !hidePrivateNotes && (
                      <p className="text-[11px] text-[#0F6B5C] dark:text-[#75C2B2]">
                        قدم کوچک: {w.nextStep}
                      </p>
                    )}
                    <p className="text-[10px] text-[#6E7D79]">{formatPersianDate(w.createdAt)}</p>
                  </div>
                ))
              )}
            </div>

            <div className="sanctuary-surface rounded-3xl p-4 space-y-2.5">
              <h4 className="text-xs font-bold text-[#9E6A1C] dark:text-[#E3BE7A]">
                برای ساعت {toPersianDigits(worryTime)} ({toPersianDigits(outOfControl.length)})
              </h4>
              {outOfControl.length === 0 ? (
                <p className="text-xs text-[#6E7D79] py-4">
                  هر نگرانی که دست تو نیست را اینجا نگه‌دار تا ذهنت الان استراحت کند.
                </p>
              ) : (
                outOfControl.map((w) => (
                  <div key={w.id} className="p-3 rounded-xl bg-[#FBF2E1]/60 dark:bg-[#2B2316]/70 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs leading-relaxed">
                        {hidePrivateNotes ? '••• یادداشت خصوصی •••' : w.text}
                      </p>
                      <button
                        type="button"
                        onClick={() => onDeleteWorry(w.id)}
                        aria-label="حذف"
                        className="text-[#B84237] cursor-pointer p-1 shrink-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="text-[10px] text-[#7A541B] dark:text-[#D5BC8C]">
                      {formatPersianDate(w.createdAt)} · امانت تا وقت نگرانی
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2. Financial Stress Relief */}
      {tab === 'finance' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-6 sanctuary-surface rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-[#17211F] dark:text-[#EEF2F0]">
                  قدم‌های آرام برای روزهای پر از فشار مالی
                </h3>
                <p className="text-xs text-[#6E7D79] mt-1">
                  گرانی و دغدغه مالی واقعی‌اند؛ فقط سعی می‌کنیم استرسش اجازه ندهد فرسوده شوی.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onJump('calm', 'breath')}
                className="min-h-[36px] px-3 inline-flex items-center gap-1 rounded-xl bg-[#E3F4F0] dark:bg-[#19302B] text-[11px] font-bold text-[#0F6B5C] dark:text-[#75C2B2] shrink-0 cursor-pointer"
              >
                <Wind className="h-3.5 w-3.5" />
                <span>تنفس</span>
              </button>
            </div>

            <div className="space-y-2.5">
              {FINANCE_STEPS.map((st) => {
                const done = finDone.includes(st.id);
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() =>
                      setFinDone((prev) =>
                        prev.includes(st.id) ? prev.filter((x) => x !== st.id) : [...prev, st.id],
                      )
                    }
                    className={`w-full text-right p-3.5 rounded-2xl border flex items-start justify-between gap-3 cursor-pointer ${
                      done
                        ? 'bg-[#E3F4F0] dark:bg-[#19302B] border-[#0F6B5C]/40'
                        : 'bg-[#F4F6F4] dark:bg-[#1B2925] border-transparent'
                    }`}
                  >
                    <div>
                      <p className={`text-xs font-bold ${done ? 'line-through opacity-75' : ''}`}>
                        {st.title}
                      </p>
                      <p className="text-xs text-[#6E7D79] dark:text-[#9EB0AA] mt-0.5 leading-relaxed">
                        {st.desc}
                      </p>
                    </div>
                    <Check className={`h-4 w-4 shrink-0 mt-0.5 ${done ? 'text-[#0F6B5C]' : 'opacity-20'}`} />
                  </button>
                );
              })}
            </div>

            {/* Scenario step-by-step plan: inflation / unemployment / debt */}
            <div className="pt-3 border-t border-[#DFE6E1] dark:border-[#23332F] space-y-3">
              <p className="text-xs font-bold text-[#17211F] dark:text-[#EEF2F0]">
                برنامه‌ی قدم‌به‌قدم برای دغدغه‌ی الان تو:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(Object.keys(FINANCE_SCENARIOS) as Array<'inflation' | 'unemployment' | 'debt'>).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFinScenario(key)}
                    className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold cursor-pointer ${
                      finScenario === key
                        ? 'bg-[#9E6A1C] dark:bg-[#E3BE7A] text-white dark:text-[#1D160B]'
                        : 'bg-[#F4F6F4] dark:bg-[#1B2925] text-[#52605C] dark:text-[#9EB0AA]'
                    }`}
                  >
                    {FINANCE_SCENARIOS[key].label}
                  </button>
                ))}
              </div>
              <div className="space-y-2">
                {FINANCE_SCENARIOS[finScenario].steps.map((line, idx) => (
                  <p key={idx} className="text-xs leading-relaxed p-3 rounded-xl bg-[#FBF2E1]/70 dark:bg-[#2B2316]/70 text-[#221F1A] dark:text-[#F4EFE6]">
                    {toPersianDigits(idx + 1)}. {line}
                  </p>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-3">
            <h3 className="text-sm font-bold text-[#17211F] dark:text-[#EEF2F0]">
              جمله‌های آماده برای صحبت محترمانه درباره پول
            </h3>
            {FINANCE_SCRIPTS.map((sc) => (
              <div key={sc.key} className="sanctuary-surface rounded-2xl p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#9E6A1C] dark:text-[#E3BE7A]">{sc.label}</p>
                  <button
                    type="button"
                    onClick={() => handleCopy(sc.key, sc.text)}
                    className="inline-flex items-center gap-1 text-xs text-[#52605C] hover:text-[#0F6B5C] cursor-pointer"
                  >
                    {copiedKey === sc.key ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#0F6B5C]" />
                        <span>کپی شد</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>کپی</span>
                      </>
                    )}
                  </button>
                </div>
                <p className="text-sm text-[#17211F] dark:text-[#EEF2F0] leading-relaxed">
                  {sc.text}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. Migration & Homesickness */}
      {tab === 'migration' && (
        <div className="sanctuary-surface rounded-3xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-[#17211F] dark:text-[#EEF2F0]">
                همراه دلتنگی و فاصله
              </h3>
              <p className="text-xs text-[#6E7D79] mt-0.5">
                چه خودت مهاجرت کرده باشی، چه عزیزت دور از تو باشد.
              </p>
            </div>
            <div className="inline-flex gap-1 p-1 rounded-xl bg-[#EBF0EC] dark:bg-[#1B2925]">
              <button
                type="button"
                onClick={() => setMigSide('away')}
                className={`min-h-[38px] px-4 rounded-lg text-xs font-semibold cursor-pointer ${
                  migSide === 'away'
                    ? 'bg-[#0F6B5C] dark:bg-[#75C2B2] text-white dark:text-[#0C1311]'
                    : 'text-[#52605C]'
                }`}
              >
                من دور از خانه‌ام
              </button>
              <button
                type="button"
                onClick={() => setMigSide('family')}
                className={`min-h-[38px] px-4 rounded-lg text-xs font-semibold cursor-pointer ${
                  migSide === 'family'
                    ? 'bg-[#0F6B5C] dark:bg-[#75C2B2] text-white dark:text-[#0C1311]'
                    : 'text-[#52605C]'
                }`}
              >
                عزیزم مهاجرت کرده
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2.5">
              <p className="text-xs font-bold text-[#0F6B5C] dark:text-[#75C2B2]">
                {MIGRATION_TIPS[migSide].title}
              </p>
              {MIGRATION_TIPS[migSide].steps.map((line, i) => (
                <p
                  key={i}
                  className="text-sm leading-relaxed p-3 rounded-xl bg-[#F4F6F4] dark:bg-[#1B2925]"
                >
                  {toPersianDigits(i + 1)}. {line}
                </p>
              ))}
            </div>
            <div className="rounded-2xl bg-[#E3F4F0] dark:bg-[#19302B] p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <p className="text-xs font-bold text-[#0F6B5C] dark:text-[#75C2B2]">
                  یک پیام کوتاه گرم و بی‌فشار
                </p>
                <p className="text-sm text-[#17211F] dark:text-[#EEF2F0] leading-relaxed">
                  «{MIGRATION_TIPS[migSide].message}»
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(`mig_${migSide}`, MIGRATION_TIPS[migSide].message)}
                className="min-h-[42px] px-5 rounded-xl bg-[#0F6B5C] dark:bg-[#75C2B2] text-white dark:text-[#0C1311] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer self-start"
              >
                {copiedKey === `mig_${migSide}` ? (
                  <>
                    <Check className="h-4 w-4" />
                    <span>کپی شد</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    <span>کپی پیام</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
