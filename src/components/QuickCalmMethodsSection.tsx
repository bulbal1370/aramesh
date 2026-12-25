import {useEffect, useMemo, useState} from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Droplets,
  ExternalLink,
  Eye,
  HeartHandshake,
  Link2,
  MessageCircleHeart,
  Newspaper,
  Pause,
  PenLine,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Wallet,
  Wind,
  X,
} from 'lucide-react';
import {DEFAULT_COPING_CARDS, GROUNDING_STEPS} from '../data/content';
import {ambientAudio} from '../lib/audioEngine';
import {triggerHaptic} from '../lib/eitaaSdk';
import {createId, getTodayKey, toPersianDigits} from '../lib/storage';
import type {CustomCopingCard, NavTab} from '../types';

type QuickCalmMode =
  | 'timer'
  | 'grounding-54321'
  | 'worry-pad'
  | 'eye-exhale'
  | 'three-tasks'
  | 'news-pause'
  | 'today-focus';

const SENSORY_GROUNDING_CARD: CustomCopingCard = {
  id: 'cop_ground_54321',
  category: 'آرام‌سازی سریع',
  title: 'تمرین حسی ۵-۴-۳-۲-۱',
  prompt: 'وقتی اضطراب زیاد می‌شود یا ذهن آشفته است',
  step: 'با پنج حس به لحظه‌ی اکنون برگرد: ۵ چیز ببین، ۴ چیز لمس کن، ۳ صدا بشنو، ۲ بو و ۱ طعم را حس کن.',
  internalLinkKey: 'breath-46',
};

interface InternalLinkTarget {
  key: string;
  label: string;
  tab: NavTab;
  sub?: string;
  preset?: string;
}

const INTERNAL_LINK_OPTIONS: InternalLinkTarget[] = [
  {key: 'breath-46', label: 'تنفس آرام ۴-۶', tab: 'calm', sub: 'breath', preset: 'calm-46'},
  {key: 'breath-box', label: 'تنفس باکس (مربعی)', tab: 'calm', sub: 'breath', preset: 'box-4444'},
  {key: 'breath-sleep', label: 'تنفس خواب ۴-۷-۸', tab: 'calm', sub: 'breath', preset: 'sleep-478'},
  {key: 'sound', label: 'صدای طبیعت', tab: 'calm', sub: 'sound'},
  {key: 'stories', label: 'داستان‌های شب', tab: 'calm', sub: 'stories'},
  {key: 'worry', label: 'دفترچه نگرانی', tab: 'growth', sub: 'worry'},
  {key: 'journal', label: 'یادداشت روزانه', tab: 'growth', sub: 'journal'},
  {key: 'sleep', label: 'ثبت و نمودار خواب', tab: 'growth', sub: 'sleep'},
  {key: 'mood', label: 'نمودار حال و احساس', tab: 'growth', sub: 'mood'},
  {key: 'chat', label: 'گفتگو با همراه همدل', tab: 'companion', sub: 'chat'},
  {key: 'taarof', label: 'تمرین نه گفتن و مرزبندی', tab: 'companion', sub: 'taarof'},
  {key: 'today', label: 'ابزارهای آرام‌سازی ذهن', tab: 'today'},
];

interface MethodConfig {
  mode: QuickCalmMode;
  durationSec: number;
  durationLabel: string;
  actionLabel: string;
  icon: typeof Droplets;
  accentBg: string;
  guides: string[];
  linkKeys: string[];
}

const BUILTIN_CONFIGS: Record<string, MethodConfig> = {
  cop_ground_54321: {
    mode: 'grounding-54321',
    durationSec: 120,
    durationLabel: '۲ دقیقه',
    actionLabel: 'شروع تمرین ۵-۴-۳-۲-۱',
    icon: Eye,
    accentBg: 'bg-[#E2F1EE] dark:bg-[#1B332E] text-[#14635C] dark:text-[#78C6B7]',
    guides: [
      'آرام به اطرافت نگاه کن و هر مرحله را که پیدا کردی لمس کن.',
      'تا رسیدن به آرامش عجله نکن؛ هر حس تو را به همین لحظه‌ی امن برمی‌گرداند.',
    ],
    linkKeys: ['breath-46', 'sound'],
  },
  cop_1: {
    mode: 'timer',
    durationSec: 30,
    durationLabel: '۳۰ ثانیه',
    actionLabel: 'شروع تایمر ۳۰ ثانیه',
    icon: Droplets,
    accentBg: 'bg-[#E2F1EE] dark:bg-[#1B332E] text-[#14635C] dark:text-[#78C6B7]',
    guides: [
      'آب خنک را باز کن و مچ هر دو دست را زیر آب بگیر.',
      'یا یک دستمال خنک پشت گردن و کنار گوش بگذار.',
      'همزمان سه بازدم آرام و طولانی بکش.',
    ],
    linkKeys: ['breath-46', 'sound'],
  },
  cop_2: {
    mode: 'worry-pad',
    durationSec: 300,
    durationLabel: '۵ دقیقه',
    actionLabel: 'شروع توقف ۵ دقیقه‌ای',
    icon: PenLine,
    accentBg: 'bg-[#FBF2E1] dark:bg-[#2E2416] text-[#9E6A1C] dark:text-[#E3BE7A]',
    guides: [
      'فکری را که مدام تکرار می‌شود فقط تا پایان تایمر این‌جا بنویس.',
      'هیچ راه‌حلی لازم نیست پیدا کنی؛ فقط از ذهنت بیرونش بریز.',
      'وقتی تمام شد دکمه‌ی «بستن صفحه و رها کردن» را بزن.',
    ],
    linkKeys: ['worry', 'chat'],
  },
  cop_3: {
    mode: 'eye-exhale',
    durationSec: 60,
    durationLabel: '۶۰ ثانیه',
    actionLabel: 'شروع استراحت چشم',
    icon: Eye,
    accentBg: 'bg-[#E7F0FA] dark:bg-[#192838] text-[#2E5C8A] dark:text-[#98C2EB]',
    guides: [
      'نگاهت را از صفحه گوشی بردار و به دورترین نقطه پشت پنجره نگاه کن.',
      'با هر بازدم آرام، یکی از ۵ دایره‌ی پایین را لمس کن.',
    ],
    linkKeys: ['breath-46', 'sound'],
  },
  cop_4: {
    mode: 'three-tasks',
    durationSec: 120,
    durationLabel: '۲ دقیقه',
    actionLabel: 'نوشتن ۳ کار فردا',
    icon: Sparkles,
    accentBg: 'bg-[#E2F1EE] dark:bg-[#1B332E] text-[#14635C] dark:text-[#78C6B7]',
    guides: [
      'فقط سه کار اصلی فردا را یادداشت کن تا ذهنت مطمئن شود فراموش نمی‌شوند.',
      'بقیه کارها را به بعد از صبح بسپار و با خیال راحت بخواب.',
    ],
    linkKeys: ['journal', 'stories', 'sleep'],
  },
  cop_5: {
    mode: 'news-pause',
    durationSec: 30,
    durationLabel: '۳۰ ثانیه',
    actionLabel: 'شروع مکث آرام',
    icon: Newspaper,
    accentBg: 'bg-[#FCECE9] dark:bg-[#311F1C] text-[#9E473C] dark:text-[#E8A095]',
    guides: [
      'صفحه‌ی خبر را ببند و یک لحظه گوشی را پایین بگذار.',
      'تیک‌های کوتاه آرام‌سازی بدن را بزن و جمله‌ی لنگر را آرام بخوان.',
    ],
    linkKeys: ['today', 'chat'],
  },
  cop_6: {
    mode: 'today-focus',
    durationSec: 90,
    durationLabel: '۱.۵ دقیقه',
    actionLabel: 'تفکیک امروز',
    icon: Wallet,
    accentBg: 'bg-[#FBF2E1] dark:bg-[#2E2416] text-[#9E6A1C] dark:text-[#E3BE7A]',
    guides: [
      'بار کل ۱۲ ماه را از شانه‌ات بردار و فقط روی امروز تمرکز کن.',
      'یک خرج ضروری و یک کار عملی کوچک که همین امروز دست توست بنویس.',
    ],
    linkKeys: ['chat', 'mood'],
  },
  cop_7: {
    mode: 'timer',
    durationSec: 120,
    durationLabel: '۲ دقیقه',
    actionLabel: 'شروع تمرین ایستاده',
    icon: Wind,
    accentBg: 'bg-[#E2F1EE] dark:bg-[#1B332E] text-[#14635C] dark:text-[#78C6B7]',
    guides: [
      'چشم‌ها را باز نگه دار و روی یک نقطه‌ی ثابت و آرام تمرکز کن.',
      'با هر بازدم آرام، شانه‌ها را یک سانت پایین‌تر بیاور.',
      'وزن بدنت را متعادل روی کف هر دو پا حس کن.',
    ],
    linkKeys: ['breath-box', 'sound'],
  },
  cop_8: {
    mode: 'timer',
    durationSec: 10,
    durationLabel: '۱۰ ثانیه',
    actionLabel: 'شروع فاصله ۱۰ ثانیه',
    icon: HeartHandshake,
    accentBg: 'bg-[#F3E9F1] dark:bg-[#2C1F2A] text-[#78436F] dark:text-[#D9AED2]',
    guides: [
      'قبل از هر پاسخی، یک جرعه آب خنک بنوش.',
      'ده ثانیه صبر کن تا ضربان قلب پایین بیاید.',
      'بعد بگو: «الان کمی خسته‌ام، وقتی آرام‌تر شدم با هم حرف می‌زنیم.»',
    ],
    linkKeys: ['taarof', 'chat'],
  },
};

const QUICK_DONE_KEY = 'aramesh_quick_calm_done_v1';
const TOMORROW_TASKS_KEY = 'aramesh_quick_tomorrow_tasks_v1';

function loadTodayDoneIds(): string[] {
  try {
    const raw = localStorage.getItem(QUICK_DONE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as {date?: string; ids?: string[]};
    if (parsed.date !== getTodayKey() || !Array.isArray(parsed.ids)) return [];
    return parsed.ids;
  } catch {
    return [];
  }
}

function saveTodayDoneIds(ids: string[]) {
  try {
    localStorage.setItem(QUICK_DONE_KEY, JSON.stringify({date: getTodayKey(), ids}));
  } catch {
    // ignore storage errors
  }
}

function loadTomorrowTasks(): [string, string, string] {
  try {
    const raw = localStorage.getItem(TOMORROW_TASKS_KEY);
    if (!raw) return ['', '', ''];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length === 3) {
      return [String(parsed[0] || ''), String(parsed[1] || ''), String(parsed[2] || '')];
    }
    return ['', '', ''];
  } catch {
    return ['', '', ''];
  }
}

function getSafeExternalUrl(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol === 'https:' || url.protocol === 'http:') return url.toString();
    return null;
  } catch {
    return null;
  }
}

function formatTimer(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${toPersianDigits(String(m).padStart(2, '0'))}:${toPersianDigits(String(s).padStart(2, '0'))}`;
}

interface QuickCalmMethodsSectionProps {
  customCopingCards: CustomCopingCard[];
  onAddCopingCard: (card: CustomCopingCard) => void;
  onDeleteCopingCard: (id: string) => void;
  onJump: (tab: NavTab, subTab?: string, preset?: string) => void;
}

export function QuickCalmMethodsSection({
  customCopingCards,
  onAddCopingCard,
  onDeleteCopingCard,
  onJump,
}: QuickCalmMethodsSectionProps) {
  const [doneIds, setDoneIds] = useState<string[]>(loadTodayDoneIds);
  const [activeCard, setActiveCard] = useState<CustomCopingCard | null>(null);

  // Add custom card form state
  const [showAddCard, setShowAddCard] = useState(false);
  const [cardTitle, setCardTitle] = useState('');
  const [cardPrompt, setCardPrompt] = useState('');
  const [cardStep, setCardStep] = useState('');
  const [cardInternalLinkKey, setCardInternalLinkKey] = useState('');
  const [cardExternalUrl, setCardExternalUrl] = useState('');
  const [urlError, setUrlError] = useState('');

  // Guided runner state
  const [secLeft, setSecLeft] = useState(30);
  const [totalSec, setTotalSec] = useState(30);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerFinished, setTimerFinished] = useState(false);
  const [worryText, setWorryText] = useState('');
  const [exhaleCount, setExhaleCount] = useState(0);
  const [tomorrowTasks, setTomorrowTasks] = useState<[string, string, string]>(loadTomorrowTasks);
  const [newsChecks, setNewsChecks] = useState<number[]>([]);
  const [todayExpense, setTodayExpense] = useState('');
  const [todayAction, setTodayAction] = useState('');
  const [groundChecks, setGroundChecks] = useState<number[]>([]);

  const allCards = useMemo(
    () => [SENSORY_GROUNDING_CARD, ...customCopingCards, ...DEFAULT_COPING_CARDS],
    [customCopingCards],
  );

  const getConfig = (card: CustomCopingCard): MethodConfig => {
    const preset = BUILTIN_CONFIGS[card.id];
    if (preset) return preset;
    return {
      mode: 'timer',
      durationSec: 60,
      durationLabel: '۶۰ ثانیه',
      actionLabel: 'اجرای تایمر ۶۰ ثانیه',
      icon: MessageCircleHeart,
      accentBg: 'bg-[#E2F1EE] dark:bg-[#1B332E] text-[#14635C] dark:text-[#78C6B7]',
      guides: [card.step],
      linkKeys: card.internalLinkKey ? [card.internalLinkKey] : [],
    };
  };

  const getCardLinks = (card: CustomCopingCard): InternalLinkTarget[] => {
    const cfg = getConfig(card);
    return cfg.linkKeys
      .map((k) => INTERNAL_LINK_OPTIONS.find((opt) => opt.key === k))
      .filter((x): x is InternalLinkTarget => Boolean(x));
  };

  const markDone = (id: string) => {
    setDoneIds((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      saveTodayDoneIds(next);
      return next;
    });
  };

  const openRunner = (card: CustomCopingCard) => {
    triggerHaptic('light');
    const cfg = getConfig(card);
    setActiveCard(card);
    setTotalSec(cfg.durationSec);
    setSecLeft(cfg.durationSec);
    setTimerRunning(false);
    setTimerFinished(false);
    setExhaleCount(0);
    setNewsChecks([]);
    setGroundChecks([]);
    setWorryText('');
  };

  // Timer tick effect inside runner modal
  useEffect(() => {
    if (!activeCard || !timerRunning) return;
    if (secLeft <= 0) {
      setTimerRunning(false);
      setTimerFinished(true);
      markDone(activeCard.id);
      triggerHaptic('success');
      ambientAudio.playGentleChime(432);
      return;
    }
    const t = window.setTimeout(() => setSecLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [activeCard, timerRunning, secLeft]);

  // Escape closes runner modal
  useEffect(() => {
    if (!activeCard) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setTimerRunning(false);
        setActiveCard(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeCard]);

  // Persist tomorrow tasks
  useEffect(() => {
    try {
      localStorage.setItem(TOMORROW_TASKS_KEY, JSON.stringify(tomorrowTasks));
    } catch {
      // ignore
    }
  }, [tomorrowTasks]);

  const handleCreateCard = () => {
    if (!cardTitle.trim() || !cardStep.trim()) return;
    const rawUrl = cardExternalUrl.trim();
    if (rawUrl && !getSafeExternalUrl(rawUrl)) {
      setUrlError('لینک باید با https:// یا http:// شروع شود.');
      return;
    }
    setUrlError('');
    onAddCopingCard({
      id: createId('cop'),
      category: 'روش شخصی من',
      title: cardTitle.trim(),
      prompt: cardPrompt.trim() || 'وقتی استرس یا کلافگی دارم',
      step: cardStep.trim(),
      isCustom: true,
      internalLinkKey: cardInternalLinkKey || undefined,
      linkUrl: rawUrl || undefined,
    });
    setCardTitle('');
    setCardPrompt('');
    setCardStep('');
    setCardInternalLinkKey('');
    setCardExternalUrl('');
    setShowAddCard(false);
  };

  const activeCfg = activeCard ? getConfig(activeCard) : null;
  const activeLinks = activeCard ? getCardLinks(activeCard) : [];
  const activeExternalUrl = activeCard ? getSafeExternalUrl(activeCard.linkUrl) : null;
  const progress = totalSec > 0 ? Math.max(0, Math.min(1, (totalSec - secLeft) / totalSec)) : 0;
  const ringRadius = 56;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc * (1 - progress);

  return (
    <div className="space-y-4">
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#17211F] dark:text-[#EEF2F0]">
            روش‌های سریع آرام شدن
          </h2>
          <p className="text-xs text-[#6E7D79] dark:text-[#96ABA5] mt-0.5 tabular-nums">
            {doneIds.length > 0
              ? `امروز ${toPersianDigits(doneIds.length)} روش را اجرا کردی · هر روش ابزار تعاملی و لینک مرتبط دارد`
              : 'هر روش یک ابزار نرم‌افزاری فوری و لینک مستقیم به بخش مرتبط دارد'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddCard((s) => !s)}
          className="min-h-[42px] inline-flex items-center gap-1.5 px-4 rounded-xl bg-[#0F6B5C] dark:bg-[#75C2B2] text-white dark:text-[#0C1311] text-xs font-bold cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>اضافه کردن روش شخصی</span>
        </button>
      </div>

      {/* Add custom coping card with optional internal & external link */}
      {showAddCard && (
        <div className="sanctuary-surface rounded-2xl p-4 sm:p-5 space-y-3 border border-[#0F6B5C]/25">
          <p className="text-xs font-bold text-[#14534A] dark:text-[#78C6B7]">
            تعریف روش سریع شخصی
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={cardTitle}
              onChange={(e) => setCardTitle(e.target.value)}
              placeholder="عنوان روش (مثلاً: نوشیدن چای نعنا)"
              className="w-full min-h-[44px] rounded-xl border border-[#DFE6E1] dark:border-[#23332F] bg-[#F4F6F4] dark:bg-[#0C1311] px-3 text-sm"
            />
            <input
              type="text"
              value={cardPrompt}
              onChange={(e) => setCardPrompt(e.target.value)}
              placeholder="کی به درد می‌خورد؟ (اختیاری)"
              className="w-full min-h-[44px] rounded-xl border border-[#DFE6E1] dark:border-[#23332F] bg-[#F4F6F4] dark:bg-[#0C1311] px-3 text-sm"
            />
          </div>
          <textarea
            rows={2}
            value={cardStep}
            onChange={(e) => setCardStep(e.target.value)}
            placeholder="دقیقاً چکار باید بکنی؟"
            className="w-full rounded-xl border border-[#DFE6E1] dark:border-[#23332F] bg-[#F4F6F4] dark:bg-[#0C1311] p-3 text-sm"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              value={cardInternalLinkKey}
              onChange={(e) => setCardInternalLinkKey(e.target.value)}
              aria-label="لینک به بخش مرتبط داخل برنامه"
              className="w-full min-h-[44px] rounded-xl border border-[#DFE6E1] dark:border-[#23332F] bg-[#F4F6F4] dark:bg-[#0C1311] px-3 text-xs font-medium"
            >
              <option value="">لینک به بخش داخل برنامه (اختیاری)</option>
              {INTERNAL_LINK_OPTIONS.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.label}
                </option>
              ))}
            </select>
            <input
              type="url"
              dir="ltr"
              value={cardExternalUrl}
              onChange={(e) => {
                setCardExternalUrl(e.target.value);
                setUrlError('');
              }}
              placeholder="https://... (لینک منبع خارجی، اختیاری)"
              className="w-full min-h-[44px] rounded-xl border border-[#DFE6E1] dark:border-[#23332F] bg-[#F4F6F4] dark:bg-[#0C1311] px-3 text-xs"
            />
          </div>
          {urlError && (
            <p className="text-xs font-semibold text-[#B84237] dark:text-[#E8A095]">{urlError}</p>
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCreateCard}
              className="min-h-[42px] px-5 rounded-xl bg-[#0F6B5C] dark:bg-[#75C2B2] text-white dark:text-[#0C1311] text-xs font-bold cursor-pointer"
            >
              ذخیره روش
            </button>
            <button
              type="button"
              onClick={() => setShowAddCard(false)}
              className="min-h-[42px] px-4 rounded-xl bg-[#F2EBE0] dark:bg-[#1B2925] text-xs font-semibold text-[#5C5347] dark:text-[#B5C6C0] cursor-pointer"
            >
              انصراف
            </button>
          </div>
        </div>
      )}

      {/* Interactive Methods Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        {allCards.map((card) => {
          const cfg = getConfig(card);
          const Icon = cfg.icon;
          const links = getCardLinks(card);
          const safeExtUrl = getSafeExternalUrl(card.linkUrl);
          const doneToday = doneIds.includes(card.id);

          return (
            <div
              key={card.id}
              className={`sanctuary-surface rounded-2xl p-4 flex flex-col gap-3 border transition-colors ${
                doneToday ? 'border-[#14635C]/35 dark:border-[#78C6B7]/35' : ''
              }`}
            >
              {/* Top row */}
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex items-start gap-2.5 min-w-0">
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${cfg.accentBg}`}
                  >
                    <Icon className="h-[18px] w-[18px]" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-[#6E7D79] dark:text-[#96ABA5]">
                        {card.category}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-md bg-[#F2EBE0] dark:bg-[#1E2E29] px-1.5 py-0.5 text-[10px] font-bold text-[#5C5347] dark:text-[#B6C8C2] tabular-nums">
                        <Clock className="h-2.5 w-2.5" />
                        {cfg.durationLabel}
                      </span>
                      {doneToday && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[#14635C] dark:text-[#78C6B7]">
                          <CheckCircle2 className="h-3 w-3" />
                          انجام شد
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-extrabold text-[#17211F] dark:text-[#EEF2F0] mt-0.5">
                      {card.title}
                    </h3>
                  </div>
                </div>

                {card.isCustom && (
                  <button
                    type="button"
                    onClick={() => onDeleteCopingCard(card.id)}
                    aria-label="حذف روش شخصی"
                    className="flex h-8 w-8 shrink-0 items-center justify-center text-[#B84237] bg-[#FCECE9]/70 dark:bg-[#311F1C] rounded-lg cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="space-y-1.5 flex-1">
                <p className="text-xs text-[#6E7D79] dark:text-[#96ABA5]">{card.prompt}</p>
                <p className="text-xs sm:text-[13px] text-[#17211F] dark:text-[#E7EEEC] leading-relaxed pt-1.5 border-t border-[#E6DFD3] dark:border-[#23332F]">
                  {card.step}
                </p>
              </div>

              {/* Action Runner Button + Direct Links */}
              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={() => openRunner(card)}
                  className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0C1311] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>{cfg.actionLabel}</span>
                </button>

                {(links.length > 0 || safeExtUrl) && (
                  <div className="flex flex-wrap gap-1.5">
                    {links.map((lnk) => (
                      <button
                        key={lnk.key}
                        type="button"
                        onClick={() => {
                          triggerHaptic('select');
                          onJump(lnk.tab, lnk.sub, lnk.preset);
                        }}
                        className="min-h-[34px] px-2.5 rounded-lg bg-[#F2EBE0] dark:bg-[#1C2B27] text-[11px] font-bold text-[#14534A] dark:text-[#8DD2C4] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Link2 className="h-3 w-3 shrink-0" />
                        <span>{lnk.label}</span>
                        <ArrowLeft className="h-3 w-3 shrink-0 opacity-75" />
                      </button>
                    ))}
                    {safeExtUrl && (
                      <a
                        href={safeExtUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[34px] px-2.5 rounded-lg bg-[#E7F0FA] dark:bg-[#192838] text-[11px] font-bold text-[#2E5C8A] dark:text-[#98C2EB] inline-flex items-center gap-1"
                      >
                        <ExternalLink className="h-3 w-3 shrink-0" />
                        <span>منبع و لینک خارجی</span>
                      </a>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Interactive Guided Runner Modal */}
      {activeCard && activeCfg && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeCard.title}
          className="fixed inset-0 z-[85] flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div
            aria-hidden="true"
            onClick={() => {
              setTimerRunning(false);
              setActiveCard(null);
            }}
            className="absolute inset-0 bg-[#0B1412]/55 backdrop-blur-xs"
          />

          <div
            dir="rtl"
            className="relative z-10 w-full sm:max-w-lg max-h-[90vh] flex flex-col rounded-t-[28px] sm:rounded-3xl border border-[#DFD6C7] dark:border-[#273934] bg-[#FCF9F4] dark:bg-[#121D1A] shadow-2xl overflow-hidden pb-safe animate-enter"
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3.5 border-b border-[#EAE2D6] dark:border-[#22322E]">
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${activeCfg.accentBg}`}
                >
                  <activeCfg.icon className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-[#6E7D79] dark:text-[#96ABA5]">
                    {activeCard.category} · {activeCfg.durationLabel}
                  </p>
                  <h3 className="text-base font-extrabold text-[#1E1B16] dark:text-[#F4EFE6] truncate">
                    {activeCard.title}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setTimerRunning(false);
                  setActiveCard(null);
                }}
                aria-label="بستن"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F2EBE0] dark:bg-[#1C2A26] text-[#4C4438] dark:text-[#C4D3CE] cursor-pointer"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
              {/* Guided Steps */}
              <ul className="space-y-2">
                {activeCfg.guides.map((g, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2.5 text-xs sm:text-sm text-[#2A2620] dark:text-[#E2EAE7] leading-relaxed"
                  >
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E2F1EE] dark:bg-[#1B332E] text-[11px] font-bold text-[#14635C] dark:text-[#78C6B7] mt-0.5 tabular-nums">
                      {toPersianDigits(i + 1)}
                    </span>
                    <span>{g}</span>
                  </li>
                ))}
              </ul>

              {/* Mode-specific Interactive Tool */}
              {activeCfg.mode === 'timer' && (
                <div className="flex flex-col items-center gap-4 py-2">
                  <div className="relative h-36 w-36 flex items-center justify-center">
                    <svg className="h-full w-full -rotate-90" viewBox="0 0 132 132">
                      <circle
                        cx="66"
                        cy="66"
                        r={ringRadius}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="8"
                        className="text-[#E2E9E6] dark:text-[#23342F]"
                      />
                      <circle
                        cx="66"
                        cy="66"
                        r={ringRadius}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="8"
                        strokeLinecap="round"
                        strokeDasharray={ringCirc}
                        strokeDashoffset={ringOffset}
                        className="text-[#14635C] dark:text-[#78C6B7] transition-all duration-700"
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-2xl font-extrabold text-[#14534A] dark:text-[#78C6B7] tabular-nums">
                        {formatTimer(secLeft)}
                      </span>
                      <span className="text-[11px] text-[#6E7D79] dark:text-[#96ABA5]">
                        {timerFinished
                          ? 'تمام شد!'
                          : timerRunning
                            ? 'نفس آرام بکش...'
                            : 'آماده شروع'}
                      </span>
                    </div>
                  </div>

                  {activeCard.id === 'cop_7' && timerRunning && (
                    <p className="text-xs font-bold text-[#14635C] dark:text-[#78C6B7] bg-[#E2F1EE] dark:bg-[#1B332E] px-4 py-2 rounded-xl">
                      {secLeft % 10 >= 5 ? 'دم آرام از بینی...' : 'بازدم آرام · شانه‌ها را پایین بینداز'}
                    </p>
                  )}

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        if (timerFinished || secLeft <= 0) {
                          setSecLeft(totalSec);
                          setTimerFinished(false);
                          setTimerRunning(true);
                        } else {
                          setTimerRunning((r) => !r);
                        }
                      }}
                      className="min-h-[46px] px-6 rounded-2xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0C1311] text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                    >
                      {timerRunning ? (
                        <>
                          <Pause className="h-4.5 w-4.5 fill-current" />
                          <span>مکث</span>
                        </>
                      ) : (
                        <>
                          <Play className="h-4.5 w-4.5 fill-current" />
                          <span>{timerFinished ? 'اجرای دوباره' : 'شروع تایمر'}</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTimerRunning(false);
                        setTimerFinished(false);
                        setSecLeft(totalSec);
                      }}
                      aria-label="بازنشانی"
                      className="flex h-[46px] w-[46px] items-center justify-center rounded-2xl bg-[#F2EBE0] dark:bg-[#1B2925] text-[#4C4438] dark:text-[#C5D3CE] cursor-pointer"
                    >
                      <RotateCcw className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}

              {activeCfg.mode === 'eye-exhale' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between rounded-2xl bg-[#EAF2FA] dark:bg-[#192838] p-3.5">
                    <div>
                      <p className="text-xs font-bold text-[#2E5C8A] dark:text-[#98C2EB]">
                        تایمر نگاه به دورترین نقطه
                      </p>
                      <p className="text-xl font-extrabold tabular-nums text-[#1E3F61] dark:text-[#CBE1F6]">
                        {formatTimer(secLeft)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTimerRunning((r) => !r)}
                      className="min-h-[42px] px-4 rounded-xl bg-[#2E5C8A] dark:bg-[#98C2EB] text-white dark:text-[#0F1821] text-xs font-bold cursor-pointer"
                    >
                      {timerRunning ? 'مکث' : secLeft < totalSec ? 'ادامه' : 'شروع ۶۰ ثانیه'}
                    </button>
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-bold text-[#4C4438] dark:text-[#C5D3CE]">
                      شمارنده‌ی ۵ بازدم آرام ({toPersianDigits(exhaleCount)} از ۵):
                    </p>
                    <div className="grid grid-cols-5 gap-2">
                      {[1, 2, 3, 4, 5].map((n) => {
                        const hit = exhaleCount >= n;
                        return (
                          <button
                            key={n}
                            type="button"
                            onClick={() => {
                              triggerHaptic('light');
                              const next = hit ? n - 1 : n;
                              setExhaleCount(next);
                              if (next === 5) {
                                markDone(activeCard.id);
                                ambientAudio.playGentleChime(432);
                              }
                            }}
                            className={`min-h-[46px] rounded-xl font-bold text-sm cursor-pointer tabular-nums ${
                              hit
                                ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0C1311]'
                                : 'bg-[#F2EBE0] dark:bg-[#1B2925] text-[#5C5347] dark:text-[#B5C6C0]'
                            }`}
                          >
                            {hit ? <Check className="h-4 w-4 mx-auto" /> : toPersianDigits(n)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {activeCfg.mode === 'worry-pad' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between rounded-2xl bg-[#FBF2E1] dark:bg-[#2E2416] px-4 py-2.5">
                    <span className="text-xs font-bold text-[#9E6A1C] dark:text-[#E3BE7A] tabular-nums">
                      زمان باقی‌مانده: {formatTimer(secLeft)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setTimerRunning((r) => !r)}
                      className="min-h-[36px] px-3.5 rounded-xl bg-[#9E6A1C] dark:bg-[#E3BE7A] text-white dark:text-[#1D160B] text-xs font-bold cursor-pointer"
                    >
                      {timerRunning ? 'مکث' : 'شروع ۵ دقیقه'}
                    </button>
                  </div>
                  <textarea
                    rows={4}
                    value={worryText}
                    onChange={(e) => setWorryText(e.target.value)}
                    placeholder="این‌جا هر فکری که مدام تکرار می‌شود بنویس... بعد دکمه‌ی رها کردن را بزن."
                    className="w-full rounded-2xl border border-[#DFD6C7] dark:border-[#2A3B36] bg-white dark:bg-[#0E1614] p-3.5 text-sm leading-relaxed"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('success');
                      setWorryText('');
                      setTimerRunning(false);
                      setTimerFinished(true);
                      markDone(activeCard.id);
                      ambientAudio.playGentleChime(432);
                    }}
                    className="w-full min-h-[44px] rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0C1311] text-xs font-bold cursor-pointer"
                  >
                    بستن صفحه و رها کردن فکر
                  </button>
                </div>
              )}

              {activeCfg.mode === 'three-tasks' && (
                <div className="space-y-2.5">
                  {[0, 1, 2].map((idx) => (
                    <input
                      key={idx}
                      type="text"
                      value={tomorrowTasks[idx]}
                      onChange={(e) => {
                        const copy: [string, string, string] = [...tomorrowTasks] as [
                          string,
                          string,
                          string,
                        ];
                        copy[idx] = e.target.value;
                        setTomorrowTasks(copy);
                      }}
                      placeholder={`کار اصلی ${toPersianDigits(idx + 1)} فردا...`}
                      className="w-full min-h-[44px] rounded-xl border border-[#DFD6C7] dark:border-[#2A3B36] bg-white dark:bg-[#0E1614] px-3.5 text-sm"
                    />
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('success');
                      markDone(activeCard.id);
                      setTimerFinished(true);
                      ambientAudio.playGentleChime(432);
                    }}
                    className="w-full min-h-[44px] rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0C1311] text-xs font-bold cursor-pointer"
                  >
                    ثبت شد · خیال مغزم راحت شد
                  </button>
                </div>
              )}

              {activeCfg.mode === 'grounding-54321' && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#14635C] dark:text-[#78C6B7] tabular-nums">
                      پیشرفت: {toPersianDigits(groundChecks.length)} از {toPersianDigits(GROUNDING_STEPS.length)}
                    </span>
                    {groundChecks.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setGroundChecks([])}
                        className="text-[11px] font-semibold text-[#7A6F61] dark:text-[#9EB0AA] cursor-pointer"
                      >
                        بازنشانی
                      </button>
                    )}
                  </div>
                  <div className="h-1.5 rounded-full bg-[#F2EBE0] dark:bg-[#202D2A] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#14635C] dark:bg-[#78C6B7] transition-all duration-300"
                      style={{width: `${(groundChecks.length / GROUNDING_STEPS.length) * 100}%`}}
                    />
                  </div>
                  <div className="space-y-2 pt-1">
                    {GROUNDING_STEPS.map((st, idx) => {
                      const done = groundChecks.includes(idx);
                      return (
                        <button
                          key={st.count}
                          type="button"
                          onClick={() => {
                            triggerHaptic('light');
                            const next = done
                              ? groundChecks.filter((i) => i !== idx)
                              : [...groundChecks, idx];
                            setGroundChecks(next);
                            if (next.length === GROUNDING_STEPS.length) {
                              markDone(activeCard.id);
                              setTimerFinished(true);
                              ambientAudio.playGentleChime(432);
                            }
                          }}
                          className={`w-full min-h-[54px] text-right flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                            done
                              ? 'bg-[#E2F1EE] dark:bg-[#1B332E] border-[#14635C]/35 text-[#14534A] dark:text-[#78C6B7]'
                              : 'bg-white dark:bg-[#0E1614] border-[#DFD6C7] dark:border-[#2A3B36] text-[#221F1A] dark:text-[#F4EFE6]'
                          }`}
                        >
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F2EBE0] dark:bg-[#1C2B27] text-sm font-bold text-[#14635C] dark:text-[#78C6B7] tabular-nums">
                            {done ? <Check className="h-4 w-4" /> : toPersianDigits(st.count)}
                          </span>
                          <div className={`min-w-0 ${done ? 'opacity-65 line-through' : ''}`}>
                            <p className="text-xs font-bold">{st.sense}</p>
                            <p className="text-[11px] text-[#6E7D79] dark:text-[#9EB0AA] mt-0.5 leading-snug">
                              {st.prompt}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {activeCfg.mode === 'news-pause' && (
                <div className="space-y-3">
                  <div className="rounded-2xl bg-[#FCECE9] dark:bg-[#311F1C] p-3.5 text-xs font-bold text-[#9E382E] dark:text-[#EEAEA4] leading-relaxed">
                    «این خبر دست من نیست، اما آرامش همین لحظه‌ی بدنم دست من است.»
                  </div>
                  {[
                    'صفحه‌ی خبر یا شبکه اجتماعی را بستم',
                    'کف هر دو پا را محکم روی زمین حس کردم',
                    'یک نفس آرام و عمیق کشیدم',
                  ].map((label, idx) => {
                    const checked = newsChecks.includes(idx);
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          const next = checked
                            ? newsChecks.filter((i) => i !== idx)
                            : [...newsChecks, idx];
                          setNewsChecks(next);
                          if (next.length === 3) {
                            markDone(activeCard.id);
                            setTimerFinished(true);
                            ambientAudio.playGentleChime(432);
                          }
                        }}
                        className={`w-full min-h-[44px] px-3.5 rounded-xl border text-right text-xs font-semibold flex items-center justify-between gap-2 cursor-pointer ${
                          checked
                            ? 'bg-[#E2F1EE] dark:bg-[#1B332E] border-[#14635C]/35 text-[#14534A] dark:text-[#78C6B7]'
                            : 'bg-white dark:bg-[#0E1614] border-[#DFD6C7] dark:border-[#2A3B36] text-[#3C352C] dark:text-[#D9E3DF]'
                        }`}
                      >
                        <span>{label}</span>
                        {checked && <CheckCircle2 className="h-4 w-4 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}

              {activeCfg.mode === 'today-focus' && (
                <div className="space-y-3">
                  <input
                    type="text"
                    value={todayExpense}
                    onChange={(e) => setTodayExpense(e.target.value)}
                    placeholder="۱ خرج ضروری امروز..."
                    className="w-full min-h-[44px] rounded-xl border border-[#DFD6C7] dark:border-[#2A3B36] bg-white dark:bg-[#0E1614] px-3.5 text-sm"
                  />
                  <input
                    type="text"
                    value={todayAction}
                    onChange={(e) => setTodayAction(e.target.value)}
                    placeholder="۱ کار عملی کوچک که همین امروز دست من است..."
                    className="w-full min-h-[44px] rounded-xl border border-[#DFD6C7] dark:border-[#2A3B36] bg-white dark:bg-[#0E1614] px-3.5 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('success');
                      markDone(activeCard.id);
                      setTimerFinished(true);
                      ambientAudio.playGentleChime(432);
                    }}
                    className="w-full min-h-[44px] rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0C1311] text-xs font-bold cursor-pointer"
                  >
                    تمرکز امروز مشخص شد
                  </button>
                </div>
              )}

              {timerFinished && (
                <div className="rounded-2xl bg-[#E2F1EE] dark:bg-[#17302A] border border-[#14635C]/30 p-3.5 flex items-center gap-2.5 text-xs font-bold text-[#0F4942] dark:text-[#C4EAE1]">
                  <CheckCircle2 className="h-4.5 w-4.5 shrink-0" />
                  <span>آفرین! این روش در گزارش امروزت ثبت شد.</span>
                </div>
              )}

              {/* Direct Links Footer inside Modal */}
              {(activeLinks.length > 0 || activeExternalUrl) && (
                <div className="pt-3 border-t border-[#EAE2D6] dark:border-[#22322E] space-y-2">
                  <p className="text-[11px] font-bold text-[#6E7D79] dark:text-[#96ABA5]">
                    لینک‌های مرتبط با این روش:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {activeLinks.map((lnk) => (
                      <button
                        key={lnk.key}
                        type="button"
                        onClick={() => {
                          triggerHaptic('select');
                          setTimerRunning(false);
                          setActiveCard(null);
                          onJump(lnk.tab, lnk.sub, lnk.preset);
                        }}
                        className="min-h-[38px] px-3 rounded-xl bg-[#F2EBE0] dark:bg-[#1C2B27] text-xs font-bold text-[#14534A] dark:text-[#8DD2C4] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Link2 className="h-3.5 w-3.5" />
                        <span>{lnk.label}</span>
                        <ArrowLeft className="h-3.5 w-3.5" />
                      </button>
                    ))}
                    {activeExternalUrl && (
                      <a
                        href={activeExternalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[38px] px-3 rounded-xl bg-[#E7F0FA] dark:bg-[#192838] text-xs font-bold text-[#2E5C8A] dark:text-[#98C2EB] inline-flex items-center gap-1.5"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>باز کردن لینک خارجی</span>
                      </a>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
