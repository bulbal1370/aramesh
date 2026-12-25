import {useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowLeft,
  Check,
  CloudRain,
  Copy,
  CreditCard,
  Heart,
  HeartHandshake,
  Lock,
  MessageCircleHeart,
  MessageSquareText,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  Wind,
  X,
} from 'lucide-react';
import sanctuaryImage from '../assets/images/companion_sanctuary_nook_1798185784531.jpg';
import {FAMILY_BOUNDARY_SCENARIOS} from '../data/content';
import {
  addCompanionCredits,
  clearPendingZarinpalOrder,
  consumeCompanionRequest,
  formatToman,
  getCompanionQuotaStatus,
  loadCompanionBillingConfig,
  recordSandboxTransaction,
  savePendingZarinpalOrder,
  subscribeAdminStore,
  type CompanionBillingConfig,
  type CompanionQuotaStatus,
} from '../lib/adminStore';
import {ambientAudio} from '../lib/audioEngine';
import {triggerHaptic} from '../lib/eitaaSdk';
import {buildLocalCompanionReply, buildLocalTaarof, buildLocalTellMe} from '../lib/localCompanion';
import {DEFAULT_COMPANION_PREFS, createId, formatPersianTime, toPersianDigits} from '../lib/storage';
import {
  IranianSandboxGateway,
  type SandboxPaymentResult,
} from './IranianSandboxGateway';
import type {
  ChatMessage,
  CompanionAmbiance,
  CompanionFontSize,
  CompanionFontStyle,
  CompanionMode,
  CompanionPersona,
  CompanionPreferences,
  CompanionReplyLength,
  NavTab,
} from '../types';

interface CompanionViewProps {
  messages: ChatMessage[];
  defaultPersona: CompanionPersona;
  companionPrefs: CompanionPreferences;
  shareMoodMemory: boolean;
  initialSubTab?: string;
  memorySummary: string;
  localOnlyMode: boolean;
  rainActive: boolean;
  onToggleRain: () => void;
  onUpdatePrefs: (patch: Partial<CompanionPreferences>) => void;
  onUpdatePersona: (persona: CompanionPersona) => void;
  onUpdateShareMoodMemory: (enabled: boolean) => void;
  onUpdateLocalOnly: (enabled: boolean) => void;
  onAddMessages: (newMsgs: ChatMessage[]) => void;
  onClearChat: () => void;
  onStartBreath: (presetId: string) => void;
  activeMode: CompanionMode;
  onChangeMode: (mode: CompanionMode) => void;
  onJump: (tab: NavTab, subTab?: string) => void;
}

type CompanionSubTab = 'chat' | 'tellme' | 'taarof' | 'settings';

const PERSONAS: Array<{id: CompanionPersona; label: string; desc: string}> = [
  {id: 'kind-friend', label: 'رفیقِ مهربان', desc: 'گرم، صمیمی و بدون قضاوت'},
  {id: 'calm-counselor', label: 'همراهِ آرام و روشن', desc: 'صبور، منظم و اطمینان‌بخش'},
  {id: 'wise-elder', label: 'بزرگ‌ترِ دلسوز', desc: 'آرام، پخته و پناهگاهی امن'},
];

const MODES: Array<{id: CompanionMode; label: string; hint: string}> = [
  {id: 'default', label: 'درددلِ آرام', hint: 'گوش سپردن صمیمی همراه با پیشنهادهای ساده و سبک'},
  {id: 'just-listen', label: 'فقط گوش بده', hint: 'بدون سؤال، بدون نصیحت و بدون عجله برای راه‌حل'},
  {id: 'night-3am', label: 'آرامشِ شب', hint: 'پاسخ‌های کوتاه و لطیف برای سبک شدن ذهن پیش از خواب'},
  {id: 'anger-vent', label: 'سبک کردنِ خشم', hint: 'با خیال راحت هر چه آزارت داده بگو، بدون سرزنش'},
  {id: 'hard-decision', label: 'تصمیمِ سنگین', hint: 'دو سه پرسش ساده برای روشن‌تر شدن راه پیش رو'},
  {id: 'after-fight', label: 'بعد از دلخوری', hint: 'آرام کردن بدن و جدا کردن سهمِ خودت از واکنش دیگران'},
];

const FONT_STYLES: Array<{
  id: CompanionFontStyle;
  label: string;
  desc: string;
  className: string;
  sample: string;
}> = [
  {
    id: 'soft',
    label: 'نرم و صمیمی',
    desc: 'خط گرد و گرم برای حس رفاقت و آرامش',
    className: 'font-companion-soft',
    sample: 'کنارت هستم، با خیال راحت حرف بزن.',
  },
  {
    id: 'literary',
    label: 'ادبی و دلنشین',
    desc: 'خط نسخ آرام برای حس اصالت و سکون',
    className: 'font-companion-literary',
    sample: 'آرام بنشین، اینجا جای امنِ دل توست.',
  },
  {
    id: 'modern',
    label: 'ساده و امروزی',
    desc: 'خوانا، مینیمال و بی‌تکلف',
    className: 'font-companion-modern',
    sample: 'هر چه می‌خواهی بنویس، می‌شنومت.',
  },
];

const FONT_SIZES: Array<{id: CompanionFontSize; label: string; msgClass: string; inputClass: string}> = [
  {id: 'normal', label: 'عادی', msgClass: 'text-[15px]', inputClass: 'text-[15px]'},
  {id: 'large', label: 'خوانا', msgClass: 'text-[17px]', inputClass: 'text-[16px]'},
  {id: 'cozy', label: 'درشت و آرام', msgClass: 'text-[19px]', inputClass: 'text-[17px]'},
];

const REPLY_LENGTHS: Array<{id: CompanionReplyLength; label: string; desc: string}> = [
  {id: 'short', label: 'کوتاه و روشن', desc: 'در حد دو سه جمله ساده'},
  {id: 'balanced', label: 'متعادل', desc: 'همدلی کافی همراه با یک قدم ساده'},
  {id: 'deep', label: 'عمیق‌تر', desc: 'گفت‌وگوی کامل‌تر با دعوت به ادامه'},
];

const AMBIANCES: Record<
  CompanionAmbiance,
  {
    label: string;
    swatch: string;
    chatBg: string;
    aiBubble: string;
    userBubble: string;
    border: string;
    heroTint: string;
    accentText: string;
    accentBtn: string;
  }
> = {
  linen: {
    label: 'کتانِ گرم',
    swatch: 'bg-[#EDE3D4]',
    chatBg: 'bg-[#FBF7F1] dark:bg-[#171E1C]',
    aiBubble:
      'bg-white/95 dark:bg-[#222B28] text-[#2B251D] dark:text-[#F2ECE2] border border-[#EAE0D0] dark:border-[#32403B]',
    userBubble: 'bg-[#1D5A52] dark:bg-[#75C2B2] text-white dark:text-[#0C1412]',
    border: 'border-[#E6DAC7] dark:border-[#2C3A36]',
    heroTint: 'from-[#F7F1E7] via-[#F2E9DB] to-[#E6EFEA] dark:from-[#1A221F] dark:via-[#17211F] dark:to-[#162724]',
    accentText: 'text-[#1D5A52] dark:text-[#7FD0C0]',
    accentBtn: 'bg-[#1D5A52] hover:bg-[#15453F] dark:bg-[#75C2B2] dark:hover:bg-[#91D3C6] text-white dark:text-[#0C1412]',
  },
  sage: {
    label: 'سبزِ آرام',
    swatch: 'bg-[#CFE0D9]',
    chatBg: 'bg-[#F3F8F5] dark:bg-[#131C19]',
    aiBubble:
      'bg-white/95 dark:bg-[#1C2A25] text-[#1D2B27] dark:text-[#ECF3F0] border border-[#D4E3DC] dark:border-[#2A3F38]',
    userBubble: 'bg-[#14534A] dark:bg-[#7BC7B6] text-white dark:text-[#0B1412]',
    border: 'border-[#CFE0D8] dark:border-[#273B34]',
    heroTint: 'from-[#ECF5F1] via-[#E1EFE9] to-[#F3F6F1] dark:from-[#15241F] dark:via-[#13211D] dark:to-[#182320]',
    accentText: 'text-[#14534A] dark:text-[#7BC7B6]',
    accentBtn: 'bg-[#14534A] hover:bg-[#0E3D36] dark:bg-[#7BC7B6] dark:hover:bg-[#97D5C7] text-white dark:text-[#0B1412]',
  },
  mist: {
    label: 'آسمانِ امن',
    swatch: 'bg-[#CFDFF0]',
    chatBg: 'bg-[#F3F7FC] dark:bg-[#121A24]',
    aiBubble:
      'bg-white/95 dark:bg-[#1B2736] text-[#1E2E40] dark:text-[#E8F0F8] border border-[#D2E0EE] dark:border-[#2A3D52]',
    userBubble: 'bg-[#2B5884] dark:bg-[#82B4E5] text-white dark:text-[#0D1824]',
    border: 'border-[#CEDDEC] dark:border-[#283B50]',
    heroTint: 'from-[#ECF3FA] via-[#E1ECF7] to-[#EEF4F2] dark:from-[#162230] dark:via-[#14202D] dark:to-[#162326]',
    accentText: 'text-[#2B5884] dark:text-[#8EC0EE]',
    accentBtn: 'bg-[#2B5884] hover:bg-[#214568] dark:bg-[#82B4E5] dark:hover:bg-[#9FC7EE] text-white dark:text-[#0D1824]',
  },
  dusk: {
    label: 'گرگ‌ومیشِ آرام',
    swatch: 'bg-[#D8D4E6]',
    chatBg: 'bg-[#F6F5FA] dark:bg-[#171622]',
    aiBubble:
      'bg-white/95 dark:bg-[#232133] text-[#282438] dark:text-[#EFEBF8] border border-[#DCD8E8] dark:border-[#36334D]',
    userBubble: 'bg-[#4E4674] dark:bg-[#B2A9E0] text-white dark:text-[#151226]',
    border: 'border-[#DBD6E8] dark:border-[#322F48]',
    heroTint: 'from-[#F1EFF8] via-[#E9E6F4] to-[#F5F1EC] dark:from-[#1D1B2B] dark:via-[#1A1828] dark:to-[#1E1C26]',
    accentText: 'text-[#4E4674] dark:text-[#BDB5E8]',
    accentBtn: 'bg-[#4E4674] hover:bg-[#3E375E] dark:bg-[#B2A9E0] dark:hover:bg-[#C6BFEB] text-white dark:text-[#151226]',
  },
};

const TAAROF_RELATIONS = ['خانواده', 'همسر', 'همکار', 'دوست نزدیک', 'فامیل'];
const TAAROF_EXAMPLES = [
  'می‌گویند «زحمت نکش، همینجا بمون شام»، ولی من خیلی خسته‌ام و می‌خواهم بروم خانه.',
  'دوستم مدام کارهایش را با تعارف به من می‌سپارد و نمی‌توانم نه بگویم.',
  'می‌خواهند درباره قیمت و حق‌الزحمه تخفیف سنگین بگیرند.',
];

const CHAT_TOPICS = [
  {label: 'دلم کمی شلوغ است', starter: 'چند روز است استرس دارم و دلم کمی شلوغ و ناآرام است.'},
  {label: 'نگرانی از آینده و پول', starter: 'این روزها فشار مالی و نگرانی از آینده خیلی خسته‌ام کرده.'},
  {label: 'دلخوری در رابطه', starter: 'درباره یک موضوع در رابطه‌ام گیج و دلگیرم و می‌خواهم حرف بزنم.'},
  {label: 'خستگی و فرسودگی', starter: 'احساس می‌کنم خیلی خسته‌ام و نیاز دارم کمی آرام بگیرم.'},
  {label: 'افکار تکراری', starter: 'یک فکر تکراری ولم نمی‌کند و نمی‌گذارد آرام بخوابم.'},
  {label: 'فقط یک هم‌صحبت', starter: 'امروز اتفاق خاصی نیفتاده، فقط دلم یک هم‌صحبت آرام می‌خواهد.'},
];

interface TellMeResult {
  safetyAlert?: boolean;
  reflection: string;
  gentleQuestion: string;
  microAction: string;
}

interface TaarofResult {
  culturalInsight: string;
  softReply: string;
  balancedReply: string;
  firmReply: string;
}

function SettingSwitch({
  checked,
  onChange,
  label,
  description,
  accentClass,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description: string;
  accentClass: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => {
        triggerHaptic('select');
        onChange(!checked);
      }}
      className="w-full flex items-center justify-between gap-4 py-3.5 text-right cursor-pointer group"
    >
      <div className="min-w-0">
        <p className="text-[15px] font-medium text-[#221F1A] dark:text-[#F4EFE6] group-hover:opacity-85">
          {label}
        </p>
        <p className="text-xs text-[#6E7D79] dark:text-[#96A8A2] mt-0.5 leading-relaxed">
          {description}
        </p>
      </div>
      <span
        aria-hidden="true"
        className={`relative flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition-colors duration-200 ${
          checked ? accentClass : 'bg-[#D7CFC3] dark:bg-[#2F3E3A]'
        }`}
      >
        <span
          className={`h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
            checked ? '-translate-x-5' : 'translate-x-0'
          }`}
        />
      </span>
    </button>
  );
}

export function CompanionView({
  messages,
  defaultPersona,
  companionPrefs,
  shareMoodMemory,
  initialSubTab,
  memorySummary,
  localOnlyMode,
  rainActive,
  onToggleRain,
  onUpdatePrefs,
  onUpdatePersona,
  onUpdateShareMoodMemory,
  onUpdateLocalOnly,
  onAddMessages,
  onClearChat,
  onStartBreath,
  activeMode,
  onChangeMode,
  onJump,
}: CompanionViewProps) {
  const [subTab, setSubTab] = useState<CompanionSubTab>(
    initialSubTab === 'tellme' || initialSubTab === 'taarof' || initialSubTab === 'settings'
      ? initialSubTab
      : 'chat',
  );
  const [persona, setPersona] = useState<CompanionPersona>(defaultPersona);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [heroImgBroken, setHeroImgBroken] = useState(false);
  const [confirmClearChat, setConfirmClearChat] = useState(false);
  const [mobileControlsOpen, setMobileControlsOpen] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Tell me state
  const [feeling, setFeeling] = useState('نگران');
  const [energy, setEnergy] = useState('کم');
  const [situation, setSituation] = useState('');
  const [tellMeResult, setTellMeResult] = useState<TellMeResult | null>(null);
  const [tellMeLoading, setTellMeLoading] = useState(false);
  const [tellMeError, setTellMeError] = useState<string | null>(null);

  // Taarof state
  const [relation, setRelation] = useState(TAAROF_RELATIONS[0]);
  const [scenario, setScenario] = useState('');
  const [taarofResult, setTaarofResult] = useState<TaarofResult | null>(null);
  const [taarofLoading, setTaarofLoading] = useState(false);
  const [taarofError, setTaarofError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [taarofMode, setTaarofMode] = useState<'analyzer' | 'family'>('analyzer');
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [activeBoundaryId, setActiveBoundaryId] = useState<string>(FAMILY_BOUNDARY_SCENARIOS[0].id);

  // Daily free quota & sandbox credit purchase state
  const [billingConfig, setBillingConfig] = useState<CompanionBillingConfig>(() =>
    loadCompanionBillingConfig(),
  );
  const [quota, setQuota] = useState<CompanionQuotaStatus>(() => getCompanionQuotaStatus());
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [selectedCreditPlan, setSelectedCreditPlan] = useState<'single' | 'pack' | null>(null);
  const [creditNotice, setCreditNotice] = useState<string | null>(null);

  useEffect(() => {
    const syncQuota = () => {
      setBillingConfig(loadCompanionBillingConfig());
      setQuota(getCompanionQuotaStatus());
    };
    return subscribeAdminStore(syncQuota);
  }, []);

  const prefs = useMemo(
    () => ({...DEFAULT_COMPANION_PREFS, ...companionPrefs}),
    [companionPrefs],
  );

  const companionDisplayName = prefs.companionName.trim() || 'همدل';
  const greetingName = prefs.userNickname.trim();
  const ambianceTheme = AMBIANCES[prefs.ambiance] || AMBIANCES.linen;
  const activeFontMeta = FONT_STYLES.find((f) => f.id === prefs.fontStyle) || FONT_STYLES[0];
  const activeSizeMeta = FONT_SIZES.find((s) => s.id === prefs.fontSize) || FONT_SIZES[1];
  const activeModeObj = MODES.find((m) => m.id === activeMode) || MODES[0];

  useEffect(() => {
    if (
      initialSubTab === 'chat' ||
      initialSubTab === 'tellme' ||
      initialSubTab === 'taarof' ||
      initialSubTab === 'settings'
    ) {
      setSubTab(initialSubTab);
    }
  }, [initialSubTab]);

  useEffect(() => {
    setPersona(defaultPersona);
  }, [defaultPersona]);

  useEffect(() => {
    if (subTab === 'chat') {
      chatEndRef.current?.scrollIntoView({behavior: 'smooth'});
    }
  }, [messages.length, loading, subTab]);

  useEffect(() => {
    return () => {
      ambientAudio.stopVoice();
    };
  }, []);

  const flashSaved = (msg: string) => {
    setSavedNotice(msg);
    window.setTimeout(() => setSavedNotice(null), 1800);
  };

  const handleToggleVoice = () => {
    const SpeechRec =
      (window as unknown as {SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown})
        .SpeechRecognition ||
      (window as unknown as {webkitSpeechRecognition?: unknown}).webkitSpeechRecognition;

    if (!SpeechRec) {
      setErrorMsg('تبدیل صدا به متن در این مرورگر در دسترس نیست؛ می‌توانی آرام تایپ کنی.');
      return;
    }

    if (listening) {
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
      triggerHaptic('light');
      rec.onresult = (e) => {
        const transcript = e.results?.[0]?.[0]?.transcript || '';
        if (transcript) {
          setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
      };
      rec.onerror = () => setListening(false);
      rec.onend = () => setListening(false);
      rec.start();
    } catch {
      setListening(false);
    }
  };

  const maybeAutoRead = (msg: ChatMessage) => {
    if (!prefs.autoReadReplies) return;
    ambientAudio.speakGuide(msg.text);
    setSpeakingMsgId(msg.id);
  };

  const ensureQuotaOrPrompt = (): boolean => {
    const result = consumeCompanionRequest();
    setQuota(getCompanionQuotaStatus());
    if (!result.allowed) {
      setPaywallOpen(true);
      return false;
    }
    return true;
  };

  const handleOpenCreditCheckout = (plan: 'single' | 'pack') => {
    setSelectedCreditPlan(plan);
    setPaywallOpen(false);
  };

  const handleCreditGatewayResult = (result: SandboxPaymentResult) => {
    clearPendingZarinpalOrder();
    if (!selectedCreditPlan) return;
    const credits = selectedCreditPlan === 'pack' ? billingConfig.packCredits : 1;
    const pkgTitle =
      selectedCreditPlan === 'pack'
        ? `بسته ${toPersianDigits(billingConfig.packCredits)} درخواست اضافه همراه`
        : '۱ درخواست اضافه همراه';

    recordSandboxTransaction({
      psychologistId: 'companion_credits',
      psychologistName: 'بخش همراه آرامش',
      packageTitle: pkgTitle,
      amountToman: result.amountToman,
      gateway: result.gateway,
      gatewayLabel: result.gatewayLabel,
      status: result.status,
      trackingCode: result.trackingCode,
      authority: result.authority,
    });

    if (result.status === 'success') {
      addCompanionCredits(credits);
      setQuota(getCompanionQuotaStatus());
      setCreditNotice(
        `${toPersianDigits(credits)} درخواست اضافه با کد پیگیری ${toPersianDigits(result.trackingCode)} به حسابت اضافه شد (پرداخت آزمایشی).`,
      );
      window.setTimeout(() => setCreditNotice(null), 5000);
    } else if (result.status === 'failed') {
      setCreditNotice('پرداخت آزمایشی ناموفق بود و اعتباری اضافه نشد.');
      window.setTimeout(() => setCreditNotice(null), 4000);
    }
  };

  const handleSendChat = async () => {
    const text = input.trim();
    if (!text || loading) return;
    if (!ensureQuotaOrPrompt()) return;
    setErrorMsg(null);
    triggerHaptic('light');
    const userMsg: ChatMessage = {
      id: createId('msg'),
      role: 'user',
      text,
      createdAt: new Date().toISOString(),
    };
    onAddMessages([userMsg]);
    setInput('');
    setLoading(true);

    const pushLocalReply = () => {
      const local = buildLocalCompanionReply(text, persona, activeMode, memorySummary, {
        replyLength: prefs.replyLength,
        userNickname: prefs.userNickname,
      });
      const replyMsg: ChatMessage = {
        id: createId('msg'),
        role: 'assistant',
        text: local.reply,
        safetyAlert: local.safetyAlert,
        suggestedBreathId: local.suggestedBreathId,
        createdAt: new Date().toISOString(),
      };
      onAddMessages([replyMsg]);
      maybeAutoRead(replyMsg);
    };

    if (localOnlyMode || !navigator.onLine) {
      pushLocalReply();
      setLoading(false);
      return;
    }

    try {
      const res = await fetch('/api/companion', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          message: text,
          persona,
          mode: activeMode,
          memorySummary: localOnlyMode ? '' : memorySummary,
          history: messages.slice(-8).map((m) => ({role: m.role, text: m.text})),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'خطا');

      const aiMsg: ChatMessage = {
        id: createId('msg'),
        role: 'assistant',
        text: data.reply,
        safetyAlert: Boolean(data.safetyAlert),
        suggestedBreathId: data.suggestedBreathId || null,
        createdAt: new Date().toISOString(),
      };
      onAddMessages([aiMsg]);
      maybeAutoRead(aiMsg);
    } catch {
      pushLocalReply();
    } finally {
      setLoading(false);
    }
  };

  const handleTellMe = async () => {
    if (!situation.trim() || tellMeLoading) return;
    if (!ensureQuotaOrPrompt()) return;
    setTellMeError(null);
    setTellMeLoading(true);
    if (localOnlyMode || !navigator.onLine) {
      setTellMeResult(buildLocalTellMe(feeling, energy, situation));
      setTellMeLoading(false);
      return;
    }
    try {
      const res = await fetch('/api/tell-me', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({feeling, energy, situation}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'خطا');
      setTellMeResult(data);
    } catch {
      setTellMeResult(buildLocalTellMe(feeling, energy, situation));
    } finally {
      setTellMeLoading(false);
    }
  };

  const handleTaarof = async () => {
    if (!scenario.trim() || taarofLoading) return;
    if (!ensureQuotaOrPrompt()) return;
    setTaarofError(null);
    setTaarofLoading(true);
    if (localOnlyMode || !navigator.onLine) {
      setTaarofResult(buildLocalTaarof(relation, scenario));
      setTaarofLoading(false);
      return;
    }
    try {
      const res = await fetch('/api/taarof', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({relation, scenario}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'خطا');
      setTaarofResult(data);
    } catch {
      setTaarofResult(buildLocalTaarof(relation, scenario));
    } finally {
      setTaarofLoading(false);
    }
  };

  const handleCopy = (key: string, text: string) => {
    navigator.clipboard?.writeText(text);
    triggerHaptic('light');
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const companionTabs: Array<{
    id: CompanionSubTab;
    label: string;
    desc: string;
    icon: typeof MessageCircleHeart;
  }> = [
    {id: 'chat', label: 'درددل و همراهی', desc: 'گفت‌وگوی امن و بی‌قضاوت', icon: MessageCircleHeart},
    {id: 'tellme', label: 'یک دلگرمیِ کوتاه', desc: 'پاسخی نرم برای همین لحظه', icon: HeartHandshake},
    {id: 'taarof', label: 'گفت‌وگوی محترمانه', desc: 'جملات آماده برای مرزبندی', icon: MessageSquareText},
    {id: 'settings', label: 'تنظیمات همراه', desc: 'فونت، فضا، لحن و حریم امن', icon: Settings2},
  ];

  return (
    <div className="space-y-6 animate-enter">
      {/* Sanctuary Hero Card with warm morning nook artwork */}
      <section
        className={`relative overflow-hidden rounded-3xl border ${ambianceTheme.border} bg-gradient-to-l ${ambianceTheme.heroTint}`}
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center space-y-3.5">
            <p className="text-xs font-medium text-[#5C6660] dark:text-[#A4B3AE]">
              <span>گوشه‌ی امنِ {companionDisplayName}</span>
              <span className="mx-2" aria-hidden="true">·</span>
              <span>محرمانه و فقط روی دستگاه تو</span>
            </p>
            <h1 className="font-companion-literary text-2xl sm:text-[2rem] font-semibold text-[#1E2B27] dark:text-[#F4EFE6] leading-[1.45] [text-wrap:balance]">
              {greetingName
                ? `${greetingName} جان، خوش آمدی؛ اینجا جای امنِ توست`
                : 'خوش آمدی؛ اینجا جای امن و آرامِ توست'}
            </h1>
            <p
              className={`${activeFontMeta.className} text-[16px] sm:text-[18px] text-[#4C5852] dark:text-[#C4CFCB] max-w-xl leading-[1.9]`}
            >
              اینجا نه عجله‌ای هست و نه قضاوتی. هر زمان دلت خواست درباره‌ی حالت بنویسی یا صحبت کنی، همه‌چیز روی دستگاه خودت محفوظ می‌ماند.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('select');
                  setSubTab('chat');
                }}
                className={`min-h-[44px] inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold cursor-pointer transition-colors ${ambianceTheme.accentBtn}`}
              >
                <MessageCircleHeart className="h-4 w-4" />
                <span>شروعِ درددل</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('select');
                  setSubTab('settings');
                }}
                className={`min-h-[44px] inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium border ${ambianceTheme.border} bg-white/70 dark:bg-[#192220]/70 text-[#2E3834] dark:text-[#E7EFEA] hover:bg-white dark:hover:bg-[#222D2A] cursor-pointer transition-colors`}
              >
                <SlidersHorizontal className="h-4 w-4" />
                <span>تنظیمات فونت و فضا</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 relative min-h-[190px] lg:min-h-[250px] overflow-hidden">
            {!heroImgBroken ? (
              <>
                <img
                  src={sanctuaryImage}
                  alt="کنج آرام و آفتابی با پرده کتان، فنجان چای و شاخه اوکالیپتوس"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgBroken(true)}
                  className="h-full w-full object-cover object-center"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent lg:bg-gradient-to-l lg:from-[#F7F1E7]/35 lg:via-transparent lg:to-transparent dark:lg:from-[#1A221F]/55"
                />
              </>
            ) : (
              <div className="h-full w-full flex flex-col items-center justify-center bg-[#E4ECE8] dark:bg-[#1C2A26] p-6 text-center">
                <Sparkles className="h-8 w-8 text-[#1D5A52] dark:text-[#7FD0C0] mb-2" />
                <p className="font-companion-literary text-lg text-[#1D5A52] dark:text-[#B9E2D9]">
                  نفس بکش، در امانی
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Spacious 4-tab Sub-Navigation Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {companionTabs.map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                triggerHaptic('select');
                setSubTab(tab.id);
              }}
              className={`text-right p-3.5 sm:p-4 rounded-2xl border transition-all cursor-pointer flex items-center gap-3 min-h-[68px] ${
                active
                  ? `${ambianceTheme.accentBtn} border-transparent shadow-sm`
                  : `sanctuary-surface text-[#221F1A] dark:text-[#F4EFE6] hover:border-[#1D5A52]/40 dark:hover:border-[#75C2B2]/40`
              }`}
            >
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  active
                    ? 'bg-white/20 dark:bg-black/15'
                    : 'bg-[#F2ECE3] dark:bg-[#202C28] text-[#1D5A52] dark:text-[#7FD0C0]'
                }`}
              >
                <Icon className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-[13px] sm:text-sm font-bold leading-tight truncate">
                  {tab.label}
                </span>
                <span
                  className={`block text-[11px] mt-0.5 truncate ${
                    active ? 'text-white/85 dark:text-[#0C1412]/80' : 'text-[#6E7D79] dark:text-[#8E9F99]'
                  }`}
                >
                  {tab.desc}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: Serene Chat Sanctuary */}
      {subTab === 'chat' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Chat Panel (primary calming space) */}
          <div
            className={`lg:col-span-8 lg:order-2 rounded-3xl border ${ambianceTheme.border} ${ambianceTheme.chatBg} flex flex-col min-h-[520px] max-h-[74vh] overflow-hidden`}
          >
            {/* Calm inner room bar */}
            <div
              className={`px-4 sm:px-6 py-3.5 border-b ${ambianceTheme.border} bg-white/75 dark:bg-[#141D1B]/80 backdrop-blur-sm flex items-center justify-between gap-3`}
            >
              <div className="min-w-0">
                <p className="font-companion-literary text-lg font-semibold text-[#1E2B27] dark:text-[#F4EFE6] truncate">
                  {companionDisplayName}
                </p>
                <p className="text-xs text-[#6E7D79] dark:text-[#96A8A2] truncate">
                  <span>{PERSONAS.find((p) => p.id === persona)?.label}</span>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span>{activeModeObj.label}</span>
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    onToggleRain();
                  }}
                  title="پخش یا توقف صدای آرام باران"
                  className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 rounded-xl text-xs font-medium cursor-pointer transition-colors border ${
                    rainActive
                      ? `${ambianceTheme.accentBtn} border-transparent`
                      : `${ambianceTheme.border} bg-white/80 dark:bg-[#1C2623] text-[#4C5852] dark:text-[#C4CFCB] hover:opacity-85`
                  }`}
                >
                  <CloudRain className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{rainActive ? 'باران روشن' : 'صدای باران'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMobileControlsOpen((v) => !v)}
                  aria-label="تغییر لحن و حال گفتگو"
                  className={`lg:hidden flex h-[38px] w-[38px] items-center justify-center rounded-xl border ${ambianceTheme.border} bg-white/80 dark:bg-[#1C2623] text-[#4C5852] dark:text-[#C4CFCB] cursor-pointer`}
                >
                  <SlidersHorizontal className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setSubTab('settings')}
                  aria-label="تنظیمات فونت و آرامش همراه"
                  title="تنظیمات همراه"
                  className={`flex h-[38px] w-[38px] items-center justify-center rounded-xl border ${ambianceTheme.border} bg-white/80 dark:bg-[#1C2623] text-[#4C5852] dark:text-[#C4CFCB] hover:opacity-85 cursor-pointer`}
                >
                  <Settings2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Expandable quick mood/persona drawer on mobile */}
            {mobileControlsOpen && (
              <div className={`lg:hidden px-4 py-3.5 border-b ${ambianceTheme.border} bg-white/85 dark:bg-[#182220] space-y-3`}>
                <div>
                  <p className="text-xs font-medium text-[#6E7D79] dark:text-[#96A8A2] mb-1.5">لحن هم‌صحبت</p>
                  <div className="flex flex-wrap gap-1.5">
                    {PERSONAS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setPersona(p.id)}
                        className={`min-h-[36px] px-3 rounded-lg text-xs font-medium cursor-pointer ${
                          persona === p.id
                            ? ambianceTheme.accentBtn
                            : 'bg-[#F0EBE2] dark:bg-[#22302C] text-[#4C5852] dark:text-[#C4CFCB]'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-xs font-medium text-[#6E7D79] dark:text-[#96A8A2] mb-1.5">حال و هوای گفتگو</p>
                  <div className="flex flex-wrap gap-1.5">
                    {MODES.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onChangeMode(m.id)}
                        className={`min-h-[36px] px-3 rounded-lg text-xs font-medium cursor-pointer ${
                          activeMode === m.id
                            ? ambianceTheme.accentBtn
                            : 'bg-[#F0EBE2] dark:bg-[#22302C] text-[#4C5852] dark:text-[#C4CFCB]'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Message area */}
            <div className="flex-1 overflow-y-auto px-4 sm:px-7 py-6 space-y-5">
              {messages.length === 0 && (
                <div className="min-h-[300px] flex flex-col items-center justify-center text-center py-6 space-y-4">
                  <p className={`font-companion-literary text-2xl sm:text-3xl font-medium ${ambianceTheme.accentText}`}>
                    گوشِ جان سپرده‌ام
                  </p>
                  <p
                    className={`${activeFontMeta.className} ${activeSizeMeta.msgClass} text-[#4C5852] dark:text-[#BCC8C3] max-w-md leading-[1.95]`}
                  >
                    {greetingName
                      ? `${greetingName} جان، هر چیزی که این لحظه روی دلت سنگینی می‌کند را آرام بنویس یا با میکروفون بگو. قرار نیست کلمه‌ها کامل و مرتب باشند.`
                      : 'هر چیزی که این لحظه روی دلت سنگینی می‌کند را آرام بنویس یا با میکروفون بگو. قرار نیست کلمه‌ها کامل و مرتب باشند.'}
                  </p>
                  {prefs.showQuickTopics && (
                    <div className="flex flex-wrap justify-center gap-2 pt-2 max-w-xl">
                      {CHAT_TOPICS.map((t) => (
                        <button
                          key={t.label}
                          type="button"
                          onClick={() => {
                            triggerHaptic('light');
                            setInput(t.starter);
                          }}
                          className={`${activeFontMeta.className} min-h-[40px] px-4 rounded-2xl border ${ambianceTheme.border} bg-white/85 dark:bg-[#1E2825] text-[14px] text-[#35433E] dark:text-[#DCE6E2] hover:opacity-85 cursor-pointer transition-opacity`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {messages.map((msg) => {
                const isUser = msg.role === 'user';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isUser ? 'items-start' : 'items-end'}`}
                  >
                    <div
                      className={`max-w-[90%] sm:max-w-[80%] rounded-3xl px-5 py-3.5 whitespace-pre-line shadow-[0_1px_2px_rgba(20,30,26,0.04)] ${activeFontMeta.className} ${activeSizeMeta.msgClass} ${
                        isUser
                          ? `${ambianceTheme.userBubble} rounded-tr-lg`
                          : msg.safetyAlert
                            ? 'bg-[#F8EAE7] dark:bg-[#33201D] text-[#6B2D26] dark:text-[#F4CFC9] border border-[#C67B71]/40 rounded-tl-lg'
                            : `${ambianceTheme.aiBubble} rounded-tl-lg`
                      }`}
                    >
                      {msg.text}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 mt-1.5 px-2">
                      <span className="text-[11px] text-[#7A847F] dark:text-[#8E9E98] tabular-nums">
                        {isUser ? 'تو' : companionDisplayName} · {formatPersianTime(msg.createdAt)}
                      </span>
                      {!isUser && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              if (speakingMsgId === msg.id) {
                                ambientAudio.stopVoice();
                                setSpeakingMsgId(null);
                              } else {
                                ambientAudio.speakGuide(msg.text);
                                setSpeakingMsgId(msg.id);
                              }
                            }}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#5E6B66] dark:text-[#A3B2AC] hover:opacity-75 cursor-pointer"
                          >
                            {speakingMsgId === msg.id ? (
                              <>
                                <Square className="h-3 w-3" />
                                <span>توقف صدا</span>
                              </>
                            ) : (
                              <>
                                <Volume2 className="h-3 w-3" />
                                <span>خواندن آرام</span>
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopy(msg.id, msg.text)}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#5E6B66] dark:text-[#A3B2AC] hover:opacity-75 cursor-pointer"
                          >
                            {copiedKey === msg.id ? (
                              <>
                                <Check className="h-3 w-3 text-[#1D5A52] dark:text-[#7FD0C0]" />
                                <span>برداشته شد</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" />
                                <span>کپی</span>
                              </>
                            )}
                          </button>
                        </>
                      )}
                      {!isUser && msg.suggestedBreathId && (
                        <button
                          type="button"
                          onClick={() => onStartBreath(msg.suggestedBreathId!)}
                          className={`inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer hover:underline ${ambianceTheme.accentText}`}
                        >
                          <Wind className="h-3 w-3" />
                          <span>همراه شو، نفس بکشیم</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

              {loading && (
                <div className="flex justify-end">
                  <div
                    className={`rounded-3xl rounded-tl-lg px-5 py-3 text-sm ${activeFontMeta.className} ${ambianceTheme.aiBubble} text-[#6E7D79] dark:text-[#A3B2AC]`}
                  >
                    {companionDisplayName} دارد با حوصله می‌خواند و می‌نویسد…
                  </div>
                </div>
              )}

              {errorMsg && (
                <p className="text-xs text-[#9E473C] dark:text-[#E1988E] bg-[#F6E8E5] dark:bg-[#311F1C] rounded-2xl px-4 py-3">
                  {errorMsg}
                </p>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Quiet composer */}
            <div className={`px-3.5 sm:px-5 py-3.5 border-t ${ambianceTheme.border} bg-white/85 dark:bg-[#141D1B]/90 backdrop-blur-sm`}>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2 px-1">
                {prefs.showSafetyNote ? (
                  <p className="text-[11px] text-[#7A847F] dark:text-[#8E9E98] flex items-center gap-1.5">
                    <Lock className="h-3 w-3 shrink-0" />
                    <span>گفت‌وگوهایت محرمانه می‌ماند</span>
                  </p>
                ) : (
                  <span />
                )}
                {quota.enabled && (
                  <div className="flex items-center gap-2 text-[11px] text-[#5C6B66] dark:text-[#9CB0AA] tabular-nums">
                    <span>
                      {quota.freeRemaining > 0
                        ? `رایگان امروز: ${toPersianDigits(quota.freeRemaining)} از ${toPersianDigits(quota.freeLimit)}`
                        : `رایگان امروز تمام شد`}
                      {quota.extraCredits > 0 ? ` · اعتبار اضافه: ${toPersianDigits(quota.extraCredits)}` : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPaywallOpen(true)}
                      className={`font-bold underline underline-offset-4 cursor-pointer whitespace-nowrap ${ambianceTheme.accentText}`}
                    >
                      {quota.canSend ? 'افزایش اعتبار' : 'ادامه با اعتبار'}
                    </button>
                  </div>
                )}
              </div>
              {creditNotice && (
                <p className="text-xs font-semibold text-[#14635C] dark:text-[#78C6B7] bg-[#E9F2EE] dark:bg-[#182B26] rounded-xl px-3 py-2 mb-2">
                  {creditNotice}
                </p>
              )}
              <div className="flex items-end gap-2">
                <button
                  type="button"
                  onClick={handleToggleVoice}
                  aria-label="صحبت با میکروفون"
                  title="بگو، می‌شنوم"
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border cursor-pointer transition-colors ${
                    listening
                      ? 'bg-[#B84237] text-white border-transparent'
                      : `${ambianceTheme.border} bg-[#F7F3EC] dark:bg-[#1D2825] text-[#4C5852] dark:text-[#C4CFCB] hover:opacity-85`
                  }`}
                >
                  {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                </button>

                <textarea
                  rows={1}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void handleSendChat();
                    }
                  }}
                  placeholder="هرچه روی دلت هست، همین‌جا بگذار…"
                  className={`flex-1 min-h-[48px] max-h-32 resize-none rounded-2xl border ${ambianceTheme.border} bg-[#FBF8F3] dark:bg-[#0E1514] px-4 py-3 ${activeFontMeta.className} ${activeSizeMeta.inputClass} text-[#221F1A] dark:text-[#F4EFE6] placeholder:text-[#8B8376] dark:placeholder:text-[#788882] focus:outline-none focus:border-[#1D5A52] dark:focus:border-[#75C2B2]`}
                />

                <button
                  type="button"
                  onClick={() => void handleSendChat()}
                  disabled={!input.trim() || loading}
                  aria-label="فرستادن پیام"
                  title="فرستادن"
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl disabled:opacity-40 cursor-pointer transition-colors ${ambianceTheme.accentBtn}`}
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Serene Desktop Companion Rail */}
          <aside className="hidden lg:block lg:col-span-4 lg:order-1 space-y-5 sanctuary-surface rounded-3xl p-6">
            <div>
              <p className="text-xs font-semibold text-[#6E7D79] dark:text-[#9EB0AA] mb-2.5">
                لحنِ هم‌صحبت
              </p>
              <div className="space-y-2">
                {PERSONAS.map((p) => {
                  const active = persona === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        triggerHaptic('select');
                        setPersona(p.id);
                      }}
                      className={`w-full text-right p-3.5 rounded-2xl border cursor-pointer transition-colors ${
                        active
                          ? `bg-[#F1ECE3] dark:bg-[#1E2B27] ${ambianceTheme.border}`
                          : 'bg-transparent border-transparent hover:bg-[#F7F3EC] dark:hover:bg-[#1B2522]'
                      }`}
                    >
                      <p className="text-[14px] font-semibold text-[#221F1A] dark:text-[#F4EFE6]">
                        {p.label}
                      </p>
                      <p className="text-xs text-[#6E7D79] dark:text-[#96A8A2] mt-0.5">{p.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 border-t border-[#E6DAC7]/80 dark:border-[#2A3B37]">
              <p className="text-xs font-semibold text-[#6E7D79] dark:text-[#9EB0AA] mb-2.5">
                الان چطور همراهت باشم؟
              </p>
              <div className="flex flex-wrap gap-1.5">
                {MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      triggerHaptic('select');
                      onChangeMode(m.id);
                    }}
                    className={`min-h-[36px] px-3 rounded-xl text-xs font-medium cursor-pointer transition-colors ${
                      activeMode === m.id
                        ? ambianceTheme.accentBtn
                        : 'bg-[#F2ECE3] dark:bg-[#1E2926] text-[#4C5852] dark:text-[#B4C3BD] hover:opacity-85'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <p className="text-xs text-[#6E7D79] dark:text-[#96A8A2] mt-3 leading-relaxed">
                {activeModeObj.hint}
              </p>
            </div>

            <div className="pt-4 border-t border-[#E6DAC7]/80 dark:border-[#2A3B37] space-y-3">
              <div className="flex items-start gap-2.5 text-xs text-[#52605C] dark:text-[#A3B2AC] leading-relaxed">
                <ShieldCheck className={`h-4 w-4 shrink-0 mt-0.5 ${ambianceTheme.accentText}`} />
                <div>
                  <p className="font-semibold text-[#221F1A] dark:text-[#F4EFE6]">
                    {!memorySummary
                      ? 'حافظه‌ی حال‌های اخیر: غیرفعال یا خالی'
                      : localOnlyMode
                        ? 'همدلیِ کاملاً آفلاین روی گوشی'
                        : 'حافظه‌ی مهربان حال‌های اخیر روشن است'}
                  </p>
                  <p className="mt-0.5">
                    {!memorySummary
                      ? 'هر وقت دوست داشتی در صفحه امروز حالت را ثبت کن تا درکت کنم.'
                      : localOnlyMode
                        ? 'بدون هیچ ارسال به اینترنت، فقط روی همین دستگاه می‌ماند.'
                        : 'چند حال اخیرت را برای همدلی بیشتر به یاد می‌سپارم.'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSubTab('settings')}
                className={`w-full min-h-[42px] flex items-center justify-center gap-2 rounded-xl border ${ambianceTheme.border} text-xs font-semibold text-[#35433E] dark:text-[#DCE6E2] hover:bg-[#F7F3EC] dark:hover:bg-[#1E2926] cursor-pointer transition-colors`}
              >
                <Settings2 className="h-3.5 w-3.5" />
                <span>تنظیمات فونت، نام و حریم امن</span>
              </button>

              {messages.length > 0 && !confirmClearChat && (
                <button
                  type="button"
                  onClick={() => setConfirmClearChat(true)}
                  className="w-full min-h-[40px] flex items-center justify-center gap-2 rounded-xl text-xs font-medium text-[#9E473C] dark:text-[#E1988E] hover:bg-[#F6E8E5] dark:hover:bg-[#311F1C] cursor-pointer transition-colors"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>پاک کردن گفت‌وگوها</span>
                </button>
              )}

              {confirmClearChat && (
                <div className="rounded-2xl bg-[#F6E8E5] dark:bg-[#311F1C] p-3 space-y-2 text-center">
                  <p className="text-xs text-[#6B2D26] dark:text-[#F4CFC9]">
                    مطمئنی می‌خواهی همه‌ی پیام‌ها برداشته شوند؟
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClearChat();
                        setConfirmClearChat(false);
                        flashSaved('صفحه‌ی گفتگو تازه و خالی شد.');
                      }}
                      className="min-h-[36px] rounded-xl bg-[#B84237] text-white text-xs font-semibold cursor-pointer"
                    >
                      بله، پاک شود
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearChat(false)}
                      className="min-h-[36px] rounded-xl bg-white/80 dark:bg-[#1F1716] text-[#4C5852] dark:text-[#E7EFEA] text-xs font-medium cursor-pointer"
                    >
                      نگهش دار
                    </button>
                  </div>
                </div>
              )}

              <p className="text-[11px] text-[#7A847F] dark:text-[#8E9E98] leading-relaxed text-center">
                جایگزین متخصص نیست · خط حمایت رایگان: <strong className="tabular-nums">۱۲۳</strong>
              </p>
            </div>
          </aside>
        </div>
      )}

      {/* TAB 2: Gentle Quick Encouragement */}
      {subTab === 'tellme' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-6 sanctuary-surface rounded-3xl p-6 sm:p-7 space-y-5">
            <div>
              <h2 className="font-companion-literary text-2xl font-semibold text-[#1E2B27] dark:text-[#F4EFE6]">
                یک دلگرمیِ کوتاه برای همین لحظه
              </h2>
              <p className={`${activeFontMeta.className} text-[16px] text-[#52605C] dark:text-[#A9B8B2] mt-1 leading-relaxed`}>
                وقتی حوصله‌ی گفت‌وگوی طولانی نداری، فقط کوتاه بنویس چه اتفاقی افتاده؛ قدم به قدم کنار هم نگاهش می‌کنیم.
              </p>
            </div>

            <div>
              <p className="text-xs font-semibold text-[#6E7D79] dark:text-[#9EB0AA] mb-2">
                الان چه حسی بیشتر با توست؟
              </p>
              <div className="flex flex-wrap gap-2">
                {['نگران', 'خسته', 'عصبانی', 'سردرگم', 'غمگین', 'کلافه'].map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFeeling(f)}
                    className={`min-h-[40px] px-4 rounded-xl text-sm font-medium cursor-pointer transition-colors ${
                      feeling === f
                        ? ambianceTheme.accentBtn
                        : 'bg-[#F2ECE3] dark:bg-[#1E2926] text-[#4C5852] dark:text-[#B4C3BD]'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-[#6E7D79] dark:text-[#9EB0AA] mb-2">
                چقدر توان و انرژی داری؟
              </p>
              <div className="grid grid-cols-3 gap-2">
                {['خیلی کم', 'کم', 'متوسط'].map((en) => (
                  <button
                    key={en}
                    type="button"
                    onClick={() => setEnergy(en)}
                    className={`min-h-[42px] rounded-xl text-sm font-medium cursor-pointer border transition-colors ${
                      energy === en
                        ? `bg-[#F1ECE3] dark:bg-[#1E2B27] ${ambianceTheme.border} ${ambianceTheme.accentText} font-semibold`
                        : 'bg-[#F7F3EC] dark:bg-[#1B2522] border-transparent text-[#52605C] dark:text-[#9EB0AA]'
                    }`}
                  >
                    {en}
                  </button>
                ))}
              </div>
            </div>

            <textarea
              rows={4}
              value={situation}
              onChange={(e) => setSituation(e.target.value)}
              placeholder="در یکی دو خط آرام بنویس چه شده…"
              className={`w-full rounded-2xl border ${ambianceTheme.border} bg-[#FBF8F3] dark:bg-[#0E1514] p-4 ${activeFontMeta.className} ${activeSizeMeta.inputClass} text-[#221F1A] dark:text-[#F4EFE6] placeholder:text-[#8B8376] focus:outline-none focus:border-[#1D5A52] dark:focus:border-[#75C2B2]`}
            />

            <button
              type="button"
              onClick={() => void handleTellMe()}
              disabled={!situation.trim() || tellMeLoading}
              className={`w-full min-h-[48px] rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-45 ${ambianceTheme.accentBtn}`}
            >
              {tellMeLoading ? 'دارم با حوصله می‌خوانم…' : 'یک جمله‌ی آرام برایم بنویس'}
            </button>
            {quota.enabled && (
              <p className="text-[11px] text-center text-[#6E7D79] dark:text-[#96A8A2] tabular-nums">
                رایگان امروز: {toPersianDigits(quota.freeRemaining)} از {toPersianDigits(quota.freeLimit)}
                {quota.extraCredits > 0 ? ` · اعتبار اضافه: ${toPersianDigits(quota.extraCredits)}` : ''}
                {' · '}
                <button
                  type="button"
                  onClick={() => setPaywallOpen(true)}
                  className={`font-bold underline underline-offset-4 cursor-pointer ${ambianceTheme.accentText}`}
                >
                  خرید اعتبار
                </button>
              </p>
            )}
            {tellMeError && (
              <p className="text-xs text-[#9E473C] dark:text-[#E1988E]">{tellMeError}</p>
            )}
          </div>

          <div
            className={`lg:col-span-6 rounded-3xl border ${ambianceTheme.border} ${ambianceTheme.chatBg} p-6 sm:p-7 min-h-[300px] flex flex-col justify-center`}
          >
            {tellMeResult ? (
              <div className="space-y-5">
                <div>
                  <p className={`text-xs font-semibold ${ambianceTheme.accentText}`}>
                    درکِ این لحظه
                  </p>
                  <p className={`${activeFontMeta.className} ${activeSizeMeta.msgClass} text-[#221F1A] dark:text-[#F4EFE6] mt-1.5 leading-[1.95]`}>
                    {tellMeResult.reflection}
                  </p>
                </div>
                <div className={`pt-4 border-t ${ambianceTheme.border}`}>
                  <p className="text-xs font-semibold text-[#6E7D79] dark:text-[#96A8A2]">
                    یک پرسشِ مهربان برای خودت
                  </p>
                  <p className={`${activeFontMeta.className} text-[16px] text-[#221F1A] dark:text-[#F4EFE6] mt-1.5 leading-[1.9]`}>
                    {tellMeResult.gentleQuestion}
                  </p>
                </div>
                <div className="rounded-2xl bg-white/85 dark:bg-[#1F2B27] border border-[#E6DAC7]/70 dark:border-[#2C3C36] p-4">
                  <p className={`text-xs font-bold ${ambianceTheme.accentText}`}>
                    یک قدم کوچک برای همین الان
                  </p>
                  <p className={`${activeFontMeta.className} text-[16px] text-[#221F1A] dark:text-[#F4EFE6] mt-1 leading-[1.9]`}>
                    {tellMeResult.microAction}
                  </p>
                </div>
              </div>
            ) : (
              <p className={`${activeFontMeta.className} text-[17px] text-[#5E6B66] dark:text-[#A5B4AE] text-center leading-relaxed max-w-sm mx-auto`}>
                هر چه بنویسی، فقط همین‌جا و روی دستگاه خودت می‌ماند. بعد از نوشتن، با هم آرام به آن نگاه می‌کنیم تا قدم بعدی روشن‌تر شود.
              </p>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: Respectful Conversations / Taarof */}
      {subTab === 'taarof' && (
        <div className="space-y-4">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#EFE9DF] dark:bg-[#1B2522]">
            <button
              type="button"
              onClick={() => setTaarofMode('analyzer')}
              className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                taarofMode === 'analyzer'
                  ? ambianceTheme.accentBtn
                  : 'text-[#52605C] dark:text-[#9EB0AA]'
              }`}
            >
              نوشتن یک موقعیت تازه
            </button>
            <button
              type="button"
              onClick={() => setTaarofMode('family')}
              className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                taarofMode === 'family'
                  ? ambianceTheme.accentBtn
                  : 'text-[#52605C] dark:text-[#9EB0AA]'
              }`}
            >
              موقعیت‌های رایج خانوادگی
            </button>
          </div>

          {taarofMode === 'family' ? (
            (() => {
              const sc =
                FAMILY_BOUNDARY_SCENARIOS.find((x) => x.id === activeBoundaryId) ||
                FAMILY_BOUNDARY_SCENARIOS[0];
              return (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                  <div className="lg:col-span-5 space-y-2.5">
                    {FAMILY_BOUNDARY_SCENARIOS.map((item) => {
                      const isSel = item.id === sc.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setActiveBoundaryId(item.id)}
                          className={`w-full text-right p-4 rounded-2xl border cursor-pointer transition-colors ${
                            isSel
                              ? `${ambianceTheme.chatBg} ${ambianceTheme.border}`
                              : 'sanctuary-surface hover:opacity-90'
                          }`}
                        >
                          <p className={`text-[11px] font-semibold ${ambianceTheme.accentText}`}>
                            {item.tag}
                          </p>
                          <p className="text-sm font-bold text-[#221F1A] dark:text-[#F4EFE6] mt-0.5">
                            {item.title}
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  <div className="lg:col-span-7 space-y-3">
                    <div className="sanctuary-surface rounded-3xl p-5 sm:p-6 space-y-2">
                      <p className={`text-xs font-semibold ${ambianceTheme.accentText}`}>
                        موقعیت در {sc.tag}
                      </p>
                      <h3 className="font-companion-literary text-xl font-semibold text-[#221F1A] dark:text-[#F4EFE6]">
                        {sc.title}
                      </h3>
                      <p className={`${activeFontMeta.className} text-[16px] text-[#52605C] dark:text-[#A9B8B2] leading-relaxed`}>
                        {sc.situation}
                      </p>
                    </div>

                    {[
                      {key: `${sc.id}_s`, label: 'جواب نرم و صمیمی', text: sc.soft},
                      {key: `${sc.id}_b`, label: 'جواب متعادل و محترمانه', text: sc.balanced},
                      {key: `${sc.id}_f`, label: 'جواب کوتاه و قاطع', text: sc.firm},
                    ].map((opt) => (
                      <div key={opt.key} className="sanctuary-surface rounded-2xl p-4 sm:p-5 space-y-2">
                        <div className="flex items-center justify-between">
                          <p className={`text-xs font-bold ${ambianceTheme.accentText}`}>
                            {opt.label}
                          </p>
                          <button
                            type="button"
                            onClick={() => handleCopy(opt.key, opt.text)}
                            className="inline-flex items-center gap-1 text-xs text-[#52605C] dark:text-[#9EB0AA] hover:opacity-75 cursor-pointer min-h-[32px] px-2"
                          >
                            {copiedKey === opt.key ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-[#1D5A52] dark:text-[#7FD0C0]" />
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
                        <p className={`${activeFontMeta.className} text-[16px] text-[#221F1A] dark:text-[#F4EFE6] leading-[1.9]`}>
                          {opt.text}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-6 sanctuary-surface rounded-3xl p-6 space-y-4">
                <h2 className="font-companion-literary text-2xl font-semibold text-[#1E2B27] dark:text-[#F4EFE6]">
                  گفت‌وگوی محترمانه و مرزبندی آرام
                </h2>
                <p className={`${activeFontMeta.className} text-[16px] text-[#52605C] dark:text-[#A9B8B2] leading-relaxed`}>
                  موقعیت یا جمله‌ی تعارف‌آمیز را بنویس تا سه پاسخ واقعی با لحن نرم، متعادل و قاطع آماده شود.
                </p>

                <div className="flex flex-wrap gap-1.5">
                  {TAAROF_RELATIONS.map((rel) => (
                    <button
                      key={rel}
                      type="button"
                      onClick={() => setRelation(rel)}
                      className={`min-h-[38px] px-3.5 rounded-xl text-xs font-medium cursor-pointer ${
                        relation === rel
                          ? ambianceTheme.accentBtn
                          : 'bg-[#F2ECE3] dark:bg-[#1E2926] text-[#52605C] dark:text-[#9EB0AA]'
                      }`}
                    >
                      {rel}
                    </button>
                  ))}
                </div>

                <textarea
                  rows={4}
                  value={scenario}
                  onChange={(e) => setScenario(e.target.value)}
                  placeholder="مثلاً: اصرار می‌کنند وام یا کارشان را ضمانت کنم…"
                  className={`w-full rounded-2xl border ${ambianceTheme.border} bg-[#FBF8F3] dark:bg-[#0E1514] p-4 ${activeFontMeta.className} ${activeSizeMeta.inputClass} text-[#221F1A] dark:text-[#F4EFE6] placeholder:text-[#8B8376] focus:outline-none focus:border-[#1D5A52] dark:focus:border-[#75C2B2]`}
                />

                <div className="space-y-1">
                  <p className="text-xs text-[#6E7D79] dark:text-[#8E9F99]">نمونه‌های پرتکرار:</p>
                  {TAAROF_EXAMPLES.map((ex, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setScenario(ex)}
                      className="block w-full text-right text-xs text-[#52605C] dark:text-[#9EB0AA] hover:opacity-80 py-1 cursor-pointer leading-relaxed"
                    >
                      · {ex}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => void handleTaarof()}
                  disabled={!scenario.trim() || taarofLoading}
                  className={`w-full min-h-[48px] rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-45 ${ambianceTheme.accentBtn}`}
                >
                  {taarofLoading ? 'در حال آماده کردن جملات…' : 'ساخت سه پاسخ محترمانه'}
                </button>
                {quota.enabled && (
                  <p className="text-[11px] text-center text-[#6E7D79] dark:text-[#96A8A2] tabular-nums">
                    رایگان امروز: {toPersianDigits(quota.freeRemaining)} از {toPersianDigits(quota.freeLimit)}
                    {quota.extraCredits > 0 ? ` · اعتبار اضافه: ${toPersianDigits(quota.extraCredits)}` : ''}
                    {' · '}
                    <button
                      type="button"
                      onClick={() => setPaywallOpen(true)}
                      className={`font-bold underline underline-offset-4 cursor-pointer ${ambianceTheme.accentText}`}
                    >
                      خرید اعتبار
                    </button>
                  </p>
                )}
                {taarofError && (
                  <p className="text-xs text-[#9E473C] dark:text-[#E1988E]">{taarofError}</p>
                )}
              </div>

              <div className="lg:col-span-6 space-y-3">
                {taarofResult ? (
                  <>
                    <div className="sanctuary-surface rounded-2xl p-5">
                      <p className="text-xs font-semibold text-[#9A6B26] dark:text-[#DDB976]">
                        نگاهی آرام به این موقعیت
                      </p>
                      <p className={`${activeFontMeta.className} text-[16px] text-[#221F1A] dark:text-[#F4EFE6] leading-[1.9] mt-1.5`}>
                        {taarofResult.culturalInsight}
                      </p>
                    </div>

                    {[
                      {key: 'soft', label: 'پاسخ نرم و صمیمی', text: taarofResult.softReply},
                      {key: 'bal', label: 'پاسخ متعادل و شفاف', text: taarofResult.balancedReply},
                      {key: 'firm', label: 'پاسخ محترمانه و قاطع', text: taarofResult.firmReply},
                    ].map((opt) => (
                      <div key={opt.key} className="sanctuary-surface rounded-2xl p-4 sm:p-5 space-y-2">
                        <div className="flex items-center justify-between">
                          <p className={`text-xs font-bold ${ambianceTheme.accentText}`}>
                            {opt.label}
                          </p>
                          <button
                            type="button"
                            onClick={() => handleCopy(opt.key, opt.text)}
                            className="inline-flex items-center gap-1 text-xs text-[#52605C] dark:text-[#9EB0AA] hover:opacity-75 cursor-pointer min-h-[32px] px-2"
                          >
                            {copiedKey === opt.key ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-[#1D5A52] dark:text-[#7FD0C0]" />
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
                        <p className={`${activeFontMeta.className} text-[16px] text-[#221F1A] dark:text-[#F4EFE6] leading-[1.9]`}>
                          {opt.text}
                        </p>
                      </div>
                    ))}
                  </>
                ) : (
                  <div className={`rounded-3xl border ${ambianceTheme.border} ${ambianceTheme.chatBg} p-8 text-center ${activeFontMeta.className} text-[17px] text-[#5E6B66] dark:text-[#A5B4AE]`}>
                    سه جمله‌ی روشن و محترمانه برای این موقعیت نشان داده می‌شود تا با اطمینان و بدون دلخوری انتخابت را بگویی.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: Dedicated Companion Settings */}
      {subTab === 'settings' && (
        <div className="space-y-5">
          {/* Live Preview Card */}
          <div className={`rounded-3xl border ${ambianceTheme.border} ${ambianceTheme.chatBg} p-6 sm:p-7 space-y-4`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-companion-literary text-xl sm:text-2xl font-semibold text-[#1E2B27] dark:text-[#F4EFE6]">
                  پیش‌نمایشِ زنده‌ی فضای گفت‌وگو
                </h2>
                <p className="text-xs text-[#6E7D79] dark:text-[#96A8A2] mt-0.5">
                  هر تغییری که پایین بدهی، بلافاصله همین‌جا و در گفت‌وگوهایت اعمال می‌شود.
                </p>
              </div>
              {savedNotice && (
                <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${ambianceTheme.accentText}`}>
                  <Check className="h-3.5 w-3.5" />
                  <span>{savedNotice}</span>
                </span>
              )}
            </div>

            <div className="space-y-3 max-w-2xl">
              <div className="flex justify-start">
                <div className={`rounded-3xl rounded-tr-lg px-5 py-3 ${activeFontMeta.className} ${activeSizeMeta.msgClass} ${ambianceTheme.userBubble}`}>
                  امروز کمی خسته‌ام و دلم یک هم‌صحبت آرام می‌خواهد.
                </div>
              </div>
              <div className="flex justify-end">
                <div className={`rounded-3xl rounded-tl-lg px-5 py-3.5 ${activeFontMeta.className} ${activeSizeMeta.msgClass} ${ambianceTheme.aiBubble}`}>
                  {greetingName ? `${greetingName} جان، ` : 'دوست خوبم، '}
                  {prefs.replyLength === 'short'
                    ? `من ${companionDisplayName} هستم و کنارتم. نفسی تازه کن و هر چقدر دوست داری بنویس.`
                    : `خوش آمدی؛ من ${companionDisplayName} هستم. لازم نیست الان قوی باشی یا عجله کنی. نفسی تازه کن و هر چه روی دلت هست آرام همین‌جا بگذار.`}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Identity & Typography */}
            <div className="sanctuary-surface rounded-3xl p-6 space-y-6">
              <div className="space-y-4">
                <h3 className="text-base font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                  نام و صمیمیت
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="companion-name" className="block text-xs font-medium text-[#6E7D79] dark:text-[#96A8A2] mb-1.5">
                      اسمِ همراه تو
                    </label>
                    <input
                      id="companion-name"
                      type="text"
                      maxLength={24}
                      value={prefs.companionName}
                      onChange={(e) => onUpdatePrefs({companionName: e.target.value})}
                      placeholder="مثلاً: همدل"
                      className={`w-full min-h-[44px] rounded-xl border ${ambianceTheme.border} bg-[#FBF8F3] dark:bg-[#0E1514] px-3.5 text-sm text-[#221F1A] dark:text-[#F4EFE6] focus:outline-none focus:border-[#1D5A52] dark:focus:border-[#75C2B2]`}
                    />
                  </div>
                  <div>
                    <label htmlFor="user-nickname" className="block text-xs font-medium text-[#6E7D79] dark:text-[#96A8A2] mb-1.5">
                      چطور صدایت بزنم؟ (اختیاری)
                    </label>
                    <input
                      id="user-nickname"
                      type="text"
                      maxLength={24}
                      value={prefs.userNickname}
                      onChange={(e) => onUpdatePrefs({userNickname: e.target.value})}
                      placeholder="مثلاً: مریم یا رفیق"
                      className={`w-full min-h-[44px] rounded-xl border ${ambianceTheme.border} bg-[#FBF8F3] dark:bg-[#0E1514] px-3.5 text-sm text-[#221F1A] dark:text-[#F4EFE6] focus:outline-none focus:border-[#1D5A52] dark:focus:border-[#75C2B2]`}
                    />
                  </div>
                </div>
              </div>

              <div className="pt-5 border-t border-[#E6DAC7]/80 dark:border-[#2A3B37] space-y-3">
                <h3 className="text-base font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                  نوع خط و خوانایی
                </h3>
                <div className="space-y-2">
                  {FONT_STYLES.map((f) => {
                    const active = prefs.fontStyle === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => {
                          triggerHaptic('select');
                          onUpdatePrefs({fontStyle: f.id});
                          flashSaved(`خط «${f.label}» انتخاب شد.`);
                        }}
                        className={`w-full text-right p-4 rounded-2xl border cursor-pointer transition-colors ${
                          active
                            ? `${ambianceTheme.chatBg} ${ambianceTheme.border}`
                            : 'bg-transparent border-[#E6DAC7]/70 dark:border-[#263530] hover:bg-[#F8F4ED] dark:hover:bg-[#1B2522]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                            {f.label}
                          </span>
                          {active && <Check className={`h-4 w-4 ${ambianceTheme.accentText}`} />}
                        </div>
                        <p className="text-xs text-[#6E7D79] dark:text-[#96A8A2] mt-0.5">{f.desc}</p>
                        <p className={`${f.className} text-[16px] text-[#35433E] dark:text-[#DCE6E2] mt-1.5`}>
                          {f.sample}
                        </p>
                      </button>
                    );
                  })}
                </div>

                <div className="pt-2">
                  <p className="text-xs font-medium text-[#6E7D79] dark:text-[#96A8A2] mb-2">
                    اندازه‌ی متن در گفت‌وگو
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {FONT_SIZES.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          triggerHaptic('select');
                          onUpdatePrefs({fontSize: s.id});
                        }}
                        className={`min-h-[42px] rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                          prefs.fontSize === s.id
                            ? ambianceTheme.accentBtn
                            : 'bg-[#F2ECE3] dark:bg-[#1E2926] text-[#52605C] dark:text-[#A9B8B2]'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Atmosphere, Tone & Privacy */}
            <div className="sanctuary-surface rounded-3xl p-6 space-y-6">
              <div className="space-y-3">
                <h3 className="text-base font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                  حال‌وهوای فضای همراه
                </h3>
                <div className="grid grid-cols-2 gap-2.5">
                  {(Object.keys(AMBIANCES) as CompanionAmbiance[]).map((key) => {
                    const amb = AMBIANCES[key];
                    const active = prefs.ambiance === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          triggerHaptic('select');
                          onUpdatePrefs({ambiance: key});
                          flashSaved(`فضای «${amb.label}» فعال شد.`);
                        }}
                        className={`min-h-[52px] px-3.5 rounded-2xl border flex items-center gap-2.5 cursor-pointer transition-colors ${
                          active
                            ? `${amb.chatBg} ${amb.border} font-bold`
                            : 'border-[#E6DAC7]/70 dark:border-[#263530] hover:bg-[#F8F4ED] dark:hover:bg-[#1B2522]'
                        }`}
                      >
                        <span className={`h-6 w-6 rounded-full border border-black/10 shrink-0 ${amb.swatch}`} />
                        <span className="text-xs sm:text-sm text-[#221F1A] dark:text-[#F4EFE6]">
                          {amb.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-5 border-t border-[#E6DAC7]/80 dark:border-[#2A3B37] space-y-3">
                <h3 className="text-base font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                  لحن و اندازه‌ی پاسخ‌ها
                </h3>
                <div className="grid grid-cols-3 gap-2">
                  {PERSONAS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        triggerHaptic('select');
                        onUpdatePersona(p.id);
                        setPersona(p.id);
                      }}
                      className={`min-h-[42px] px-2 rounded-xl text-xs font-medium cursor-pointer transition-colors ${
                        defaultPersona === p.id
                          ? ambianceTheme.accentBtn
                          : 'bg-[#F2ECE3] dark:bg-[#1E2926] text-[#52605C] dark:text-[#A9B8B2]'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-3 gap-2 pt-1">
                  {REPLY_LENGTHS.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        triggerHaptic('select');
                        onUpdatePrefs({replyLength: r.id});
                      }}
                      className={`min-h-[48px] px-2 py-2 rounded-xl text-center cursor-pointer transition-colors border ${
                        prefs.replyLength === r.id
                          ? `${ambianceTheme.chatBg} ${ambianceTheme.border} ${ambianceTheme.accentText} font-semibold`
                          : 'bg-[#F7F3EC] dark:bg-[#1B2522] border-transparent text-[#52605C] dark:text-[#9EB0AA]'
                      }`}
                    >
                      <span className="block text-xs">{r.label}</span>
                    </button>
                  ))}
                </div>

                <div className="pt-1">
                  <label htmlFor="default-mode" className="block text-xs font-medium text-[#6E7D79] dark:text-[#96A8A2] mb-1.5">
                    حالت پیش‌فرض شروع گفتگو
                  </label>
                  <select
                    id="default-mode"
                    value={prefs.defaultMode}
                    onChange={(e) => {
                      const next = e.target.value as CompanionMode;
                      onUpdatePrefs({defaultMode: next});
                      onChangeMode(next);
                    }}
                    className={`w-full min-h-[44px] rounded-xl border ${ambianceTheme.border} bg-[#FBF8F3] dark:bg-[#0E1514] px-3.5 text-sm text-[#221F1A] dark:text-[#F4EFE6] focus:outline-none`}
                  >
                    {MODES.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label} — {m.hint}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-4 border-t border-[#E6DAC7]/80 dark:border-[#2A3B37] divide-y divide-[#ECE3D5] dark:divide-[#263530]">
                <SettingSwitch
                  checked={prefs.autoReadReplies}
                  onChange={(v) => onUpdatePrefs({autoReadReplies: v})}
                  label="خواندن خودکار پاسخ‌ها"
                  description="هر پاسخ همراه بلافاصله با صدای آرام مرورگر برایت خوانده شود."
                  accentClass="bg-[#1D5A52] dark:bg-[#75C2B2]"
                />
                <SettingSwitch
                  checked={prefs.showQuickTopics}
                  onChange={(v) => onUpdatePrefs({showQuickTopics: v})}
                  label="پیشنهادهای شروع گفتگو"
                  description="وقتی صفحه‌ی درددل خالی است، جملات نرم شروع را نشان بده."
                  accentClass="bg-[#1D5A52] dark:bg-[#75C2B2]"
                />
                <SettingSwitch
                  checked={prefs.showSafetyNote}
                  onChange={(v) => onUpdatePrefs({showSafetyNote: v})}
                  label="یادآوری آرامش و محرمانگی"
                  description="نمایش یادآوری کوتاه درباره‌ی محرمانه بودن پیام‌ها بالای کادر نوشتن."
                  accentClass="bg-[#1D5A52] dark:bg-[#75C2B2]"
                />
                <SettingSwitch
                  checked={shareMoodMemory}
                  onChange={onUpdateShareMoodMemory}
                  label="به یاد آوردن حال‌های اخیرم"
                  description="برای همدلی بهتر، چند حال ثبت‌شده‌ی اخیر را در نظر بگیر."
                  accentClass="bg-[#1D5A52] dark:bg-[#75C2B2]"
                />
                <SettingSwitch
                  checked={localOnlyMode}
                  onChange={onUpdateLocalOnly}
                  label="حالت کاملاً آفلاین و محلی"
                  description="همه‌ی گفت‌وگوها فقط روی همین دستگاه پردازش و نگهداری شود."
                  accentClass="bg-[#1D5A52] dark:bg-[#75C2B2]"
                />
              </div>

              <div className="pt-4 border-t border-[#E6DAC7]/80 dark:border-[#2A3B37] flex flex-wrap items-center justify-between gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onUpdatePrefs(DEFAULT_COMPANION_PREFS);
                    onUpdatePersona('kind-friend');
                    onChangeMode('default');
                    flashSaved('تنظیمات همراه به حالت آرامِ پیش‌فرض برگشت.');
                  }}
                  className={`min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border ${ambianceTheme.border} px-4 text-xs font-semibold text-[#4C5852] dark:text-[#C4CFCB] hover:opacity-80 cursor-pointer`}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>بازگردانی به حالت پیش‌فرض</span>
                </button>

                {messages.length > 0 && !confirmClearChat && (
                  <button
                    type="button"
                    onClick={() => setConfirmClearChat(true)}
                    className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl px-4 text-xs font-semibold text-[#9E473C] dark:text-[#E1988E] hover:bg-[#F6E8E5] dark:hover:bg-[#311F1C] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>پاک کردن تاریخچه گفتگو</span>
                  </button>
                )}

                {confirmClearChat && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClearChat();
                        setConfirmClearChat(false);
                        flashSaved('گفت‌وگوها پاک شد.');
                      }}
                      className="min-h-[40px] px-3.5 rounded-xl bg-[#B84237] text-white text-xs font-semibold cursor-pointer"
                    >
                      تأیید پاک کردن
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearChat(false)}
                      className="min-h-[40px] px-3 rounded-xl bg-[#F2ECE3] dark:bg-[#22302C] text-xs cursor-pointer"
                    >
                      انصراف
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Quiet connected flow bar */}
      <div className="pt-3 border-t border-[#E6DAC7]/80 dark:border-[#23332F] flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs font-medium text-[#6E7D79] dark:text-[#96A8A2]">
          اگر دلت خواست، این بخش‌ها هم کنارت هستند:
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onJump('calm', 'breath')}
            className="min-h-[40px] px-4 inline-flex items-center gap-1.5 rounded-xl bg-[#E3F4F0] dark:bg-[#132924] text-xs font-semibold text-[#0F6B5C] dark:text-[#75C2B2] cursor-pointer"
          >
            <Wind className="h-3.5 w-3.5" />
            <span>تمرین تنفس آرام</span>
            <ArrowLeft className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => onJump('growth', 'mood')}
            className="min-h-[40px] px-4 inline-flex items-center gap-1.5 rounded-xl bg-[#FBF2E1] dark:bg-[#2B2316] text-xs font-semibold text-[#9E6A1C] dark:text-[#E3BE7A] cursor-pointer"
          >
            <Heart className="h-3.5 w-3.5" />
            <span>ثبت حال امروز</span>
            <ArrowLeft className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Calm Daily Quota / Extra Credits Modal */}
      {paywallOpen && (
        <div
          className="fixed inset-0 z-[65] bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setPaywallOpen(false)}
        >
          <div
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[var(--surface)] border border-[var(--border)] p-5 sm:p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <h3 className="text-base font-bold text-[var(--ink)]">
                  ادامه گفت‌وگو در بخش همراه
                </h3>
                <p className="text-xs text-[var(--ink-muted)] leading-relaxed tabular-nums">
                  {quota.freeRemaining > 0
                    ? `امروز هنوز ${toPersianDigits(quota.freeRemaining)} درخواست رایگان از ${toPersianDigits(quota.freeLimit)} درخواست دارید. در صورت تمایل می‌توانید اعتبار اضافه هم تهیه کنید.`
                    : `سهمیه ${toPersianDigits(quota.freeLimit)} درخواست رایگان امروز به پایان رسیده است. فردا دوباره رایگان می‌شود، یا می‌توانید همین الان با درگاه آزمایشی ایرانی اعتبار اضافه بگیرید.`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPaywallOpen(false)}
                aria-label="بستن"
                className="h-9 w-9 shrink-0 rounded-xl bg-[#F2EBE0]/80 dark:bg-[#1B2925] flex items-center justify-center cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => handleOpenCreditCheckout('single')}
                className="w-full p-4 rounded-2xl border border-[var(--border)] bg-[#FAF6F0] dark:bg-[#141D1B] hover:border-[#14635C]/50 text-right flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="space-y-0.5">
                  <p className="text-sm font-bold text-[var(--ink)]">۱ درخواست اضافه</p>
                  <p className="text-[11px] text-[var(--ink-muted)]">
                    مناسب برای ادامه همین گفت‌وگو · بدون انقضا
                  </p>
                </div>
                <span className="text-sm font-bold text-[#14635C] dark:text-[#78C6B7] tabular-nums whitespace-nowrap">
                  {formatToman(billingConfig.extraMessageFeeToman)}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleOpenCreditCheckout('pack')}
                className="w-full p-4 rounded-2xl border-2 border-[#14635C]/50 dark:border-[#78C6B7]/50 bg-[#E9F2EE]/75 dark:bg-[#162623] text-right flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="space-y-0.5">
                  <p className="text-sm font-bold text-[var(--ink)]">
                    بسته {toPersianDigits(billingConfig.packCredits)} درخواست اضافه
                  </p>
                  <p className="text-[11px] text-[var(--ink-muted)]">
                    به‌صرفه‌تر · تا پایان مصرف روی دستگاه می‌ماند
                  </p>
                </div>
                <span className="text-sm font-bold text-[#14635C] dark:text-[#78C6B7] tabular-nums whitespace-nowrap">
                  {formatToman(billingConfig.packFeeToman)}
                </span>
              </button>
            </div>

            <div className="rounded-xl bg-[#FBF2E1] dark:bg-[#2B2316] p-3 text-[11px] text-[#7A541B] dark:text-[#D5BC8C] flex items-start gap-2">
              <CreditCard className="h-4 w-4 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                پرداخت مستقیماً از طریق درگاه رسمی زرین‌پال انجام می‌شود و نوشته شما محفوظ می‌ماند.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Direct Zarinpal Gateway for Companion Extra Credits */}
      <IranianSandboxGateway
        open={selectedCreditPlan !== null}
        psychologistName="بخش همراه آرامش"
        packageTitle={
          selectedCreditPlan === 'pack'
            ? `بسته ${toPersianDigits(billingConfig.packCredits)} درخواست اضافه`
            : '۱ درخواست اضافه'
        }
        slot="اعتبار دائمی"
        mode="بدون انقضا"
        itemKind="companion"
        amountToman={
          selectedCreditPlan === 'pack'
            ? billingConfig.packFeeToman
            : billingConfig.extraMessageFeeToman
        }
        merchantSubtitle="آرامش · اعتبار بخش همراه"
        detailRowLabel="نوع اعتبار"
        returnButtonLabel="بازگشت به بخش همراه"
        successTitle="اعتبار بخش همراه با موفقیت شارژ شد"
        successDescription="پرداخت از زرین‌پال تأیید شد و درخواست‌های اضافه به حسابت افزوده گردید."
        onBeforeRedirect={(authority, orderId) => {
          if (!selectedCreditPlan) return;
          const credits = selectedCreditPlan === 'pack' ? billingConfig.packCredits : 1;
          savePendingZarinpalOrder({
            authority,
            orderId,
            kind: 'companion',
            amountToman:
              selectedCreditPlan === 'pack'
                ? billingConfig.packFeeToman
                : billingConfig.extraMessageFeeToman,
            companion: {
              credits,
              packageTitle:
                selectedCreditPlan === 'pack'
                  ? `بسته ${toPersianDigits(billingConfig.packCredits)} درخواست اضافه`
                  : '۱ درخواست اضافه',
            },
          });
        }}
        onClose={() => setSelectedCreditPlan(null)}
        onResult={handleCreditGatewayResult}
      />
    </div>
  );
}
