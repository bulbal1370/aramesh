import {useEffect, useMemo, useState} from 'react';
import {
  ArrowLeft,
  Box,
  Brain,
  Check,
  CheckCircle2,
  Clock,
  Edit3,
  Globe,
  Mic,
  MicOff,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import {triggerHaptic} from '../lib/eitaaSdk';
import {analyzeWorryLocally, buildLocalCbtReframe} from '../lib/localCompanion';
import {createId, formatPersianDate, toPersianDigits} from '../lib/storage';
import type {CbtEntry, NavTab, WorryItem} from '../types';
import {LifeStressTools} from './LifeStressTools';

const CBT_PATTERNS = [
  'تعمیم یا فکر همه‌یا‌هیچ',
  'فاجعه‌سازی',
  'ذهن‌خوانی',
  'سرزنش خود',
  'پیشگویی منفی',
  'شخصی‌سازی',
  'فیلتر منفی',
];

const CBT_EXAMPLES = [
  'هیچ‌چیز درست نمی‌شود',
  'همه از دست من ناراحتند',
  'من از پسش برنمی‌آیم',
  'حتماً اتفاق بدی می‌افتد',
];

interface MindWorryStudioProps {
  initialPane: 'box' | 'cbt' | 'stress';
  worryItems: WorryItem[];
  worryTime: string;
  cbtEntries: CbtEntry[];
  hidePrivateNotes: boolean;
  localOnlyMode: boolean;
  onAddWorry: (item: WorryItem) => void;
  onUpdateWorry: (id: string, patch: Partial<Pick<WorryItem, 'text' | 'bucket' | 'nextStep' | 'resolved'>>) => void;
  onToggleWorryResolved: (id: string) => void;
  onDeleteWorry: (id: string) => void;
  onClearResolvedWorries: () => void;
  onChangeWorryTime: (time: string) => void;
  onAddCbt: (entry: CbtEntry) => void;
  onUpdateCbt: (id: string, patch: Partial<Omit<CbtEntry, 'id' | 'createdAt'>>) => void;
  onDeleteCbt: (id: string) => void;
  onJump: (tab: NavTab, subTab?: string, preset?: string) => void;
}

export function MindWorryStudio({
  initialPane,
  worryItems,
  worryTime,
  cbtEntries,
  hidePrivateNotes,
  localOnlyMode,
  onAddWorry,
  onUpdateWorry,
  onToggleWorryResolved,
  onDeleteWorry,
  onClearResolvedWorries,
  onChangeWorryTime,
  onAddCbt,
  onUpdateCbt,
  onDeleteCbt,
  onJump,
}: MindWorryStudioProps) {
  const [pane, setPane] = useState<'box' | 'cbt' | 'stress'>(initialPane);

  useEffect(() => {
    setPane(initialPane);
  }, [initialPane]);

  // =================== WORRY BOX CRUD STATE ===================
  const [wText, setWText] = useState('');
  const [wBucket, setWBucket] = useState<'control' | 'later'>('control');
  const [wStep, setWStep] = useState('');
  const [wReason, setWReason] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [wSearch, setWSearch] = useState('');
  const [wFilter, setWFilter] = useState<'all' | 'control' | 'later' | 'active' | 'resolved'>('all');
  const [editingWorryId, setEditingWorryId] = useState<string | null>(null);
  const [confirmDelWorryId, setConfirmDelWorryId] = useState<string | null>(null);

  // =================== CBT THOUGHT-CHECK CRUD STATE ===================
  const [cbtEditingId, setCbtEditingId] = useState<string | null>(null);
  const [cbtContext, setCbtContext] = useState('');
  const [cbtThought, setCbtThought] = useState('');
  const [cbtPattern, setCbtPattern] = useState(CBT_PATTERNS[0]);
  const [cbtEvidence, setCbtEvidence] = useState('');
  const [cbtBalanced, setCbtBalanced] = useState('');
  const [cbtStep, setCbtStep] = useState('');
  const [cbtManualExpanded, setCbtManualExpanded] = useState(false);
  const [cbtLoading, setCbtLoading] = useState(false);
  const [cbtNotice, setCbtNotice] = useState('');
  const [cbtSearch, setCbtSearch] = useState('');
  const [cbtPatternFilter, setCbtPatternFilter] = useState('all');
  const [confirmDelCbtId, setConfirmDelCbtId] = useState<string | null>(null);

  // Stats KPI
  const activeWorriesCount = worryItems.filter((w) => !w.resolved).length;
  const resolvedWorriesCount = worryItems.filter((w) => w.resolved).length;
  const inControlActive = worryItems.filter((w) => w.bucket === 'control' && !w.resolved).length;

  // Filtered worries
  const filteredWorries = useMemo(() => {
    const q = wSearch.trim().toLowerCase();
    return worryItems.filter((w) => {
      if (wFilter === 'control' && w.bucket !== 'control') return false;
      if (wFilter === 'later' && w.bucket !== 'later') return false;
      if (wFilter === 'active' && w.resolved) return false;
      if (wFilter === 'resolved' && !w.resolved) return false;
      if (!q) return true;
      return (
        w.text.toLowerCase().includes(q) || (w.nextStep || '').toLowerCase().includes(q)
      );
    });
  }, [worryItems, wSearch, wFilter]);

  const inControlList = filteredWorries.filter((w) => w.bucket === 'control');
  const laterList = filteredWorries.filter((w) => w.bucket === 'later');

  // Pattern distribution for CBT
  const patternStats = useMemo(() => {
    const map = new Map<string, number>();
    cbtEntries.forEach((e) => {
      const k = e.pattern || 'سایر الگوها';
      map.set(k, (map.get(k) || 0) + 1);
    });
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [cbtEntries]);

  const filteredCbt = useMemo(() => {
    const q = cbtSearch.trim().toLowerCase();
    return cbtEntries.filter((item) => {
      if (cbtPatternFilter !== 'all' && item.pattern !== cbtPatternFilter) return false;
      if (!q) return true;
      return (
        item.thought.toLowerCase().includes(q) ||
        item.context.toLowerCase().includes(q) ||
        item.balancedThought.toLowerCase().includes(q) ||
        item.pattern.toLowerCase().includes(q)
      );
    });
  }, [cbtEntries, cbtSearch, cbtPatternFilter]);

  // Voice dictation for Worry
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

  // Worry CRUD handlers
  const resetWorryForm = () => {
    setEditingWorryId(null);
    setWText('');
    setWBucket('control');
    setWStep('');
    setWReason(null);
  };

  const handleAnalyzeWorry = () => {
    if (!wText.trim()) return;
    triggerHaptic('light');
    const res = analyzeWorryLocally(wText);
    setWBucket(res.bucket);
    if (res.suggestedStep) setWStep(res.suggestedStep);
    setWReason(res.reason);
  };

  const handleSubmitWorry = () => {
    if (!wText.trim()) return;
    triggerHaptic('success');
    if (editingWorryId) {
      onUpdateWorry(editingWorryId, {
        text: wText.trim(),
        bucket: wBucket,
        nextStep: wBucket === 'control' ? wStep.trim() || undefined : undefined,
      });
    } else {
      onAddWorry({
        id: createId('wry'),
        text: wText.trim(),
        bucket: wBucket,
        nextStep: wBucket === 'control' ? wStep.trim() || undefined : undefined,
        resolved: false,
        createdAt: new Date().toISOString(),
      });
    }
    resetWorryForm();
  };

  const handleStartEditWorry = (item: WorryItem) => {
    setEditingWorryId(item.id);
    setWText(item.text);
    setWBucket(item.bucket);
    setWStep(item.nextStep || '');
    setWReason(null);
    window.scrollTo({top: 180, behavior: 'smooth'});
  };

  const handleSendWorryToCbt = (worry: WorryItem) => {
    triggerHaptic('select');
    resetCbtForm();
    setCbtContext(worry.bucket === 'control' ? 'نگرانی قابل پیگیری' : 'نگرانی خارج از کنترل');
    setCbtThought(worry.text);
    setPane('cbt');
  };

  // CBT CRUD handlers
  const resetCbtForm = () => {
    setCbtEditingId(null);
    setCbtContext('');
    setCbtThought('');
    setCbtPattern(CBT_PATTERNS[0]);
    setCbtEvidence('');
    setCbtBalanced('');
    setCbtStep('');
    setCbtManualExpanded(false);
    setCbtNotice('');
  };

  const handleAnalyzeCbtOnly = async () => {
    if (!cbtThought.trim() || cbtLoading) return;
    setCbtLoading(true);
    setCbtNotice('');
    const applyLocal = () => {
      const local = buildLocalCbtReframe(cbtContext, cbtThought);
      setCbtPattern(local.pattern);
      setCbtEvidence(local.evidenceCheck);
      setCbtBalanced(local.balancedThought);
      setCbtStep(local.controlStep);
      setCbtManualExpanded(true);
      setCbtNotice('پیشنهاد واقع‌بینانه آماده شد؛ قبل از ذخیره می‌توانی هر بخش را ویرایش کنی.');
    };

    if (localOnlyMode || !navigator.onLine) {
      applyLocal();
      setCbtLoading(false);
      return;
    }

    try {
      const res = await fetch('/api/cbt-reframe', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({context: cbtContext, thought: cbtThought}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error('err');
      setCbtPattern(data.pattern || CBT_PATTERNS[0]);
      setCbtEvidence(data.evidenceCheck || '');
      setCbtBalanced(data.balancedThought || '');
      setCbtStep(data.controlStep || '');
      setCbtManualExpanded(true);
      setCbtNotice('پیشنهاد هوشمند آماده شد؛ قبل از ذخیره می‌توانی آن را شخصی‌سازی کنی.');
    } catch {
      applyLocal();
    } finally {
      setCbtLoading(false);
    }
  };

  const handleSaveCbt = () => {
    if (!cbtThought.trim()) return;
    triggerHaptic('success');
    const local =
      !cbtBalanced.trim() || !cbtEvidence.trim() || !cbtStep.trim()
        ? buildLocalCbtReframe(cbtContext, cbtThought)
        : null;

    const payload = {
      context: cbtContext.trim() || 'موقعیت روزمره',
      thought: cbtThought.trim(),
      pattern: cbtPattern.trim() || local?.pattern || CBT_PATTERNS[0],
      evidenceCheck: cbtEvidence.trim() || local?.evidenceCheck || '',
      balancedThought: cbtBalanced.trim() || local?.balancedThought || '',
      controlStep: cbtStep.trim() || local?.controlStep || '',
    };

    if (cbtEditingId) {
      onUpdateCbt(cbtEditingId, payload);
    } else {
      onAddCbt({
        id: createId('cbt'),
        ...payload,
        createdAt: new Date().toISOString(),
      });
    }
    resetCbtForm();
  };

  const handleStartEditCbt = (item: CbtEntry) => {
    setCbtEditingId(item.id);
    setCbtContext(item.context);
    setCbtThought(item.thought);
    setCbtPattern(item.pattern);
    setCbtEvidence(item.evidenceCheck);
    setCbtBalanced(item.balancedThought);
    setCbtStep(item.controlStep);
    setCbtManualExpanded(true);
    setCbtNotice('در حال ویرایش فکر ثبت‌شده');
    window.scrollTo({top: 180, behavior: 'smooth'});
  };

  const renderWorryCard = (item: WorryItem) => {
    const isControl = item.bucket === 'control';
    return (
      <div
        key={item.id}
        className={`rounded-2xl border p-4 space-y-2.5 transition-colors ${
          item.resolved
            ? 'bg-[#F3F6F4] dark:bg-[#141F1C] border-[#D7E2DC] dark:border-[#24342F] opacity-75'
            : isControl
              ? 'bg-white dark:bg-[#162320] border-[#14635C]/25 dark:border-[#78C6B7]/25'
              : 'bg-white dark:bg-[#162320] border-[#E4DACA] dark:border-[#2A3B37]'
        }`}
      >
        <div className="flex items-start justify-between gap-2.5">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              onToggleWorryResolved(item.id);
            }}
            className="flex items-start gap-2.5 text-right flex-1 min-w-0 cursor-pointer"
          >
            <span
              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                item.resolved
                  ? 'bg-[#14635C] dark:bg-[#78C6B7] border-transparent text-white dark:text-[#0C1311]'
                  : 'border-[#B8AEA0] dark:border-[#3E524D] text-transparent'
              }`}
            >
              <Check className="h-3.5 w-3.5" strokeWidth={3} />
            </span>
            <div className="min-w-0 flex-1 space-y-1">
              <p
                className={`text-sm font-semibold leading-relaxed ${
                  item.resolved
                    ? 'line-through text-[#6E7D79] dark:text-[#889B95]'
                    : 'text-[#221F1A] dark:text-[#F4EFE6]'
                }`}
              >
                {hidePrivateNotes ? '••• نگرانی خصوصی پنهان شده •••' : item.text}
              </p>
              {item.nextStep && !hidePrivateNotes && (
                <p className="text-xs text-[#14635C] dark:text-[#78C6B7] font-medium">
                  قدم عملی: {item.nextStep}
                </p>
              )}
              <p className="text-[11px] text-[#84796B] dark:text-[#7E928C]">
                {formatPersianDate(item.createdAt)} ·{' '}
                {item.resolved ? 'حل‌شده / رهاشده' : isControl ? 'در کنترل من' : 'فعلاً رها'}
              </p>
            </div>
          </button>

          {/* Inline CRUD actions */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => handleSendWorryToCbt(item)}
              aria-label="بررسی در فکرسنج"
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E7F0FA] dark:bg-[#192838] text-[#2E5C8A] dark:text-[#98C2EB] cursor-pointer"
            >
              <Brain className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => handleStartEditWorry(item)}
              aria-label="ویرایش نگرانی"
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F2EBE0] dark:bg-[#202F2B] text-[#14534A] dark:text-[#78C6B7] cursor-pointer"
            >
              <Edit3 className="h-3.5 w-3.5" />
            </button>
            {confirmDelWorryId === item.id ? (
              <button
                type="button"
                onClick={() => {
                  onDeleteWorry(item.id);
                  setConfirmDelWorryId(null);
                }}
                className="min-h-[32px] px-2 rounded-lg bg-[#B84237] text-white text-[10px] font-bold cursor-pointer"
              >
                حذف
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelWorryId(item.id)}
                aria-label="حذف نگرانی"
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FCECE9] dark:bg-[#311F1C] text-[#9E382E] dark:text-[#E8A095] cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Top Calm KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="sanctuary-surface rounded-2xl p-4">
          <p className="text-[11px] font-semibold text-[#6E7D79] dark:text-[#96ABA5]">
            نگرانی‌های فعال
          </p>
          <p className="text-2xl font-extrabold text-[#14534A] dark:text-[#78C6B7] tabular-nums mt-1">
            {toPersianDigits(activeWorriesCount)}
          </p>
          <p className="text-[11px] text-[#7A6F61] dark:text-[#8E9F99] mt-0.5 tabular-nums">
            {toPersianDigits(inControlActive)} مورد قابل اقدام
          </p>
        </div>

        <div className="sanctuary-surface rounded-2xl p-4">
          <p className="text-[11px] font-semibold text-[#6E7D79] dark:text-[#96ABA5]">
            حل‌شده و رهاشده
          </p>
          <p className="text-2xl font-extrabold text-[#1F7A5C] dark:text-[#6BC4A3] tabular-nums mt-1">
            {toPersianDigits(resolvedWorriesCount)}
          </p>
          <p className="text-[11px] text-[#7A6F61] dark:text-[#8E9F99] mt-0.5">
            آرامش سبک‌تر ذهن
          </p>
        </div>

        <div className="sanctuary-surface rounded-2xl p-4">
          <p className="text-[11px] font-semibold text-[#6E7D79] dark:text-[#96ABA5]">
            فکرهای بررسی‌شده (CBT)
          </p>
          <p className="text-2xl font-extrabold text-[#2E5C8A] dark:text-[#98C2EB] tabular-nums mt-1">
            {toPersianDigits(cbtEntries.length)}
          </p>
          <p className="text-[11px] text-[#7A6F61] dark:text-[#8E9F99] mt-0.5">
            بازسازی واقع‌بینانه
          </p>
        </div>

        <div className="sanctuary-surface rounded-2xl p-4 flex flex-col justify-between gap-1.5">
          <p className="text-[11px] font-semibold text-[#6E7D79] dark:text-[#96ABA5] flex items-center gap-1">
            <Clock className="h-3.5 w-3.5 text-[#9E6A1C] dark:text-[#E3BE7A]" />
            <span>ساعت قرار با نگرانی</span>
          </p>
          <input
            type="time"
            value={worryTime}
            onChange={(e) => onChangeWorryTime(e.target.value)}
            aria-label="ساعت روزانه مرور نگرانی‌ها"
            className="w-full min-h-[38px] rounded-xl border border-[#DFD6C7] dark:border-[#2A3B36] bg-[#FAF6F0] dark:bg-[#0E1614] px-2.5 text-sm font-bold text-[#9E6A1C] dark:text-[#E3BE7A] tabular-nums"
          />
        </div>
      </div>

      {/* 3 Clear Sub-Workspaces */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {(
          [
            {id: 'box', label: 'صندوقچه‌ی نگرانی', desc: 'تفکیک کنترل و مدیریت کامل', icon: Box},
            {id: 'cbt', label: 'فکرسنج و بازسازی فکر (CBT)', desc: 'تحلیل الگوهای فکری و ویرایش', icon: Brain},
            {id: 'stress', label: 'فشار مالی و دلتنگی', desc: 'گرانی، بدهی و مهاجرت', icon: Wallet},
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = pane === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                triggerHaptic('select');
                setPane(item.id);
              }}
              className={`p-3.5 rounded-2xl border text-right flex items-center gap-3 cursor-pointer transition-colors ${
                active
                  ? 'bg-[#14534A] dark:bg-[#75C2B2] border-transparent text-white dark:text-[#0C1311]'
                  : 'sanctuary-surface text-[#17211F] dark:text-[#EEF2F0]'
              }`}
            >
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  active
                    ? 'bg-white/20 dark:bg-black/15'
                    : 'bg-[#E2F1EE] dark:bg-[#1B332E] text-[#14635C] dark:text-[#78C6B7]'
                }`}
              >
                <Icon className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-bold truncate">{item.label}</p>
                <p
                  className={`text-[11px] mt-0.5 truncate ${
                    active ? 'text-white/85 dark:text-[#0C1311]/75' : 'text-[#6E7D79] dark:text-[#96ABA5]'
                  }`}
                >
                  {item.desc}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* ================== PANE 1: WORRY BOX (FULL CRUD) ================== */}
      {pane === 'box' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Create / Edit Worry Composer */}
          <div className="lg:col-span-5 sanctuary-surface rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold text-[#221F1A] dark:text-[#F4EFE6]">
                  {editingWorryId ? 'ویرایش نگرانی' : 'ثبت نگرانی جدید'}
                </h2>
                <p className="text-xs text-[#6E7D79] dark:text-[#96ABA5] mt-0.5">
                  بنویس یا با صدا بگو تا سهم قابل کنترلش را از بقیه جدا کنیم.
                </p>
              </div>
              {editingWorryId && (
                <button
                  type="button"
                  onClick={resetWorryForm}
                  aria-label="لغو ویرایش"
                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F2EBE0] dark:bg-[#202F2B] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="relative">
              <textarea
                rows={3}
                value={wText}
                onChange={(e) => setWText(e.target.value)}
                placeholder="چه نگرانی الان توی ذهنت می‌چرخد؟"
                className="w-full rounded-2xl border border-[#DFD6C7] dark:border-[#2A3B36] bg-[#FAF6F0] dark:bg-[#0E1514] p-3.5 pl-12 text-sm leading-relaxed"
              />
              <button
                type="button"
                onClick={handleVoiceWorry}
                aria-label="تایپ صوتی نگرانی"
                className={`absolute left-2.5 bottom-3 flex h-9 w-9 items-center justify-center rounded-xl cursor-pointer ${
                  listening
                    ? 'bg-[#B84237] text-white'
                    : 'bg-[#E2F1EE] dark:bg-[#1B332E] text-[#14635C] dark:text-[#78C6B7]'
                }`}
              >
                {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>
            </div>

            <button
              type="button"
              onClick={handleAnalyzeWorry}
              disabled={!wText.trim()}
              className="w-full min-h-[40px] rounded-xl bg-[#FBF2E1] dark:bg-[#2B2316] text-[#9E6A1C] dark:text-[#E3BE7A] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>تفکیک هوشمند (در کنترل من یا نه؟)</span>
            </button>

            {wReason && (
              <p className="text-[11px] leading-relaxed text-[#14534A] dark:text-[#8DD2C4] bg-[#E2F1EE] dark:bg-[#17302A] px-3 py-2 rounded-xl">
                {wReason}
              </p>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setWBucket('control')}
                className={`min-h-[42px] rounded-xl text-xs font-bold border cursor-pointer ${
                  wBucket === 'control'
                    ? 'bg-[#14635C] dark:bg-[#78C6B7] border-transparent text-white dark:text-[#0C1311]'
                    : 'bg-[#FAF6F0] dark:bg-[#162320] border-[#DFD6C7] dark:border-[#2A3B36] text-[#5C5347] dark:text-[#A9BCB6]'
                }`}
              >
                در کنترل من
              </button>
              <button
                type="button"
                onClick={() => setWBucket('later')}
                className={`min-h-[42px] rounded-xl text-xs font-bold border cursor-pointer ${
                  wBucket === 'later'
                    ? 'bg-[#54686E] dark:bg-[#9EB4BA] border-transparent text-white dark:text-[#0F171A]'
                    : 'bg-[#FAF6F0] dark:bg-[#162320] border-[#DFD6C7] dark:border-[#2A3B36] text-[#5C5347] dark:text-[#A9BCB6]'
                }`}
              >
                خارج از کنترل / فعلاً رها
              </button>
            </div>

            {wBucket === 'control' && (
              <input
                type="text"
                value={wStep}
                onChange={(e) => setWStep(e.target.value)}
                placeholder="اولین قدم کوچک و عملی که دست توست..."
                className="w-full min-h-[44px] rounded-xl border border-[#DFD6C7] dark:border-[#2A3B36] bg-[#FAF6F0] dark:bg-[#0E1514] px-3.5 text-sm"
              />
            )}

            <button
              type="button"
              onClick={handleSubmitWorry}
              disabled={!wText.trim()}
              className="w-full min-h-[46px] rounded-xl bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1412] text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45"
            >
              {editingWorryId ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              <span>{editingWorryId ? 'ذخیره ویرایش نگرانی' : 'ثبت در صندوقچه‌ی نگرانی'}</span>
            </button>
          </div>

          {/* Search, Filter & Grouped Lists */}
          <div className="lg:col-span-7 space-y-4">
            <div className="sanctuary-surface rounded-2xl p-3.5 space-y-3">
              <div className="flex flex-wrap gap-2">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="h-4 w-4 text-[#84796B] absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={wSearch}
                    onChange={(e) => setWSearch(e.target.value)}
                    placeholder="جستجو در نگرانی‌ها..."
                    className="w-full min-h-[42px] rounded-xl border border-[#DFD6C7] dark:border-[#2A3B36] bg-[#FAF6F0] dark:bg-[#0E1514] pr-9 pl-3 text-xs"
                  />
                </div>
                {resolvedWorriesCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('soft');
                      onClearResolvedWorries();
                    }}
                    className="min-h-[42px] px-3 rounded-xl bg-[#FCECE9] dark:bg-[#311F1C] text-[#9E382E] dark:text-[#E8A095] text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    حذف حل‌شده‌ها ({toPersianDigits(resolvedWorriesCount)})
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    {id: 'all', label: 'همه'},
                    {id: 'active', label: 'فعال'},
                    {id: 'control', label: 'در کنترل من'},
                    {id: 'later', label: 'خارج از کنترل'},
                    {id: 'resolved', label: 'حل‌شده'},
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setWFilter(f.id)}
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-bold cursor-pointer ${
                      wFilter === f.id
                        ? 'bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1311]'
                        : 'bg-[#F2EBE0] dark:bg-[#1B2925] text-[#5C5347] dark:text-[#A9BCB6]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredWorries.length === 0 ? (
              <div className="sanctuary-surface rounded-3xl p-8 text-center text-sm text-[#6E7D79] dark:text-[#96ABA5]">
                هیچ نگرانی‌ای در این نما ثبت نشده است. ذهنت سبک و مرتب است!
              </div>
            ) : (
              <div className="space-y-4">
                {inControlList.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-xs font-extrabold text-[#14635C] dark:text-[#78C6B7] px-1">
                      در کنترل من · قابل اقدام ({toPersianDigits(inControlList.length)})
                    </h3>
                    <div className="space-y-2">{inControlList.map(renderWorryCard)}</div>
                  </div>
                )}

                {laterList.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-xs font-extrabold text-[#54686E] dark:text-[#9EB4BA] px-1">
                      خارج از کنترل · فعلاً رها ({toPersianDigits(laterList.length)})
                    </h3>
                    <div className="space-y-2">{laterList.map(renderWorryCard)}</div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================== PANE 2: CBT THOUGHT-CHECK (FULL CRUD) ================== */}
      {pane === 'cbt' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Create / Edit CBT Studio */}
          <div className="lg:col-span-5 sanctuary-surface rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold text-[#221F1A] dark:text-[#F4EFE6]">
                  {cbtEditingId ? 'ویرایش بررسی فکری' : 'فکرسنج و بازسازی فکر (CBT)'}
                </h2>
                <p className="text-xs text-[#6E7D79] dark:text-[#96ABA5] mt-0.5 leading-relaxed">
                  فکر سنگین را بنویس؛ تحلیل هوشمند بگیر یا خودت دستی بازنویسی و ویرایش کن.
                </p>
              </div>
              {cbtEditingId && (
                <button
                  type="button"
                  onClick={resetCbtForm}
                  aria-label="لغو ویرایش"
                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F2EBE0] dark:bg-[#202F2B] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {CBT_EXAMPLES.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => setCbtThought(ex)}
                  className="text-[11px] font-medium px-2.5 py-1.5 rounded-lg bg-[#F2EBE0] dark:bg-[#1E2B27] text-[#4C4438] dark:text-[#B9CBC5] cursor-pointer"
                >
                  {ex}
                </button>
              ))}
            </div>

            <input
              type="text"
              value={cbtContext}
              onChange={(e) => setCbtContext(e.target.value)}
              placeholder="موقعیت چه بود؟ (مثلاً: قبل از جلسه یا بعد از یک پیام)"
              className="w-full min-h-[44px] rounded-xl border border-[#DFD6C7] dark:border-[#2A3B36] bg-[#FAF6F0] dark:bg-[#0E1514] px-3.5 text-sm"
            />

            <textarea
              rows={3}
              value={cbtThought}
              onChange={(e) => setCbtThought(e.target.value)}
              placeholder="فکر خودکار و نگران‌کننده را دقیقاً همان‌طور که هست بنویس..."
              className="w-full rounded-2xl border border-[#DFD6C7] dark:border-[#2A3B36] bg-[#FAF6F0] dark:bg-[#0E1514] p-3.5 text-sm leading-relaxed"
            />

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleAnalyzeCbtOnly()}
                disabled={!cbtThought.trim() || cbtLoading}
                className="flex-1 min-h-[42px] px-3 rounded-xl bg-[#FBF2E1] dark:bg-[#2B2316] text-[#9E6A1C] dark:text-[#E3BE7A] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{cbtLoading ? 'در حال تحلیل...' : 'تحلیل هوشمند و پرکردن'}</span>
              </button>
              <button
                type="button"
                onClick={() => setCbtManualExpanded((v) => !v)}
                className="min-h-[42px] px-3.5 rounded-xl bg-[#F2EBE0] dark:bg-[#1E2B27] text-xs font-bold text-[#4C4438] dark:text-[#C4D3CE] cursor-pointer"
              >
                {cbtManualExpanded ? 'بستن جزئیات' : 'ویرایش دستی فیلدها'}
              </button>
            </div>

            {cbtNotice && (
              <p className="text-[11px] font-semibold text-[#14534A] dark:text-[#8DD2C4] bg-[#E2F1EE] dark:bg-[#17302A] px-3 py-2 rounded-xl">
                {cbtNotice}
              </p>
            )}

            {cbtManualExpanded && (
              <div className="space-y-3 pt-2 border-t border-[#EAE2D6] dark:border-[#22322E]">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-[#5C5347] dark:text-[#A9BCB6]">
                    الگوی فکری (خطای شناختی):
                  </label>
                  <select
                    value={cbtPattern}
                    onChange={(e) => setCbtPattern(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl border border-[#DFD6C7] dark:border-[#2A3B36] bg-[#FAF6F0] dark:bg-[#0E1514] px-3 text-xs font-semibold"
                  >
                    {CBT_PATTERNS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                    {!CBT_PATTERNS.includes(cbtPattern) && (
                      <option value={cbtPattern}>{cbtPattern}</option>
                    )}
                  </select>
                </div>

                <textarea
                  rows={2}
                  value={cbtEvidence}
                  onChange={(e) => setCbtEvidence(e.target.value)}
                  placeholder="بررسی شواهد: چه شواهدی بر خلاف این فکر وجود دارد؟"
                  className="w-full rounded-xl border border-[#DFD6C7] dark:border-[#2A3B36] bg-[#FAF6F0] dark:bg-[#0E1514] p-3 text-xs leading-relaxed"
                />

                <textarea
                  rows={2}
                  value={cbtBalanced}
                  onChange={(e) => setCbtBalanced(e.target.value)}
                  placeholder="نگاه متعادل‌تر و واقع‌بینانه‌تر..."
                  className="w-full rounded-xl border border-[#DFD6C7] dark:border-[#2A3B36] bg-[#FAF6F0] dark:bg-[#0E1514] p-3 text-xs leading-relaxed"
                />

                <input
                  type="text"
                  value={cbtStep}
                  onChange={(e) => setCbtStep(e.target.value)}
                  placeholder="یک گام عملی کوچک که دست توست..."
                  className="w-full min-h-[42px] rounded-xl border border-[#DFD6C7] dark:border-[#2A3B36] bg-[#FAF6F0] dark:bg-[#0E1514] px-3 text-xs"
                />
              </div>
            )}

            <button
              type="button"
              onClick={handleSaveCbt}
              disabled={!cbtThought.trim()}
              className="w-full min-h-[46px] rounded-xl bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1412] text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45"
            >
              {cbtEditingId ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              <span>{cbtEditingId ? 'ذخیره تغییرات فکرسنج' : 'ذخیره در فکرسنج'}</span>
            </button>
          </div>

          {/* Analytics + Search + Full CRUD List */}
          <div className="lg:col-span-7 space-y-4">
            {/* Cognitive Pattern Breakdown Bars */}
            {patternStats.length > 0 && (
              <div className="sanctuary-surface rounded-2xl p-4 space-y-2.5">
                <p className="text-xs font-extrabold text-[#221F1A] dark:text-[#F4EFE6]">
                  الگوهای فکری پرتکرار تو
                </p>
                <div className="space-y-2">
                  {patternStats.slice(0, 4).map(([label, count]) => {
                    const pct = Math.round((count / cbtEntries.length) * 100);
                    return (
                      <div key={label} className="space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="font-semibold text-[#3F3930] dark:text-[#D5E1DC]">
                            {label}
                          </span>
                          <span className="text-[#6E7D79] tabular-nums">
                            {toPersianDigits(count)} بار ({toPersianDigits(pct)}٪)
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-[#EFE9DF] dark:bg-[#1E2B27] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#2E5C8A] dark:bg-[#98C2EB]"
                            style={{width: `${pct}%`}}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Search & Pattern Filter */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="relative">
                <Search className="h-4 w-4 text-[#84796B] absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={cbtSearch}
                  onChange={(e) => setCbtSearch(e.target.value)}
                  placeholder="جستجو در فکرها یا نگاه متعادل..."
                  className="w-full min-h-[42px] rounded-xl border border-[#DFD6C7] dark:border-[#2A3B36] bg-white dark:bg-[#141F1C] pr-9 pl-3 text-xs"
                />
              </div>
              <select
                value={cbtPatternFilter}
                onChange={(e) => setCbtPatternFilter(e.target.value)}
                aria-label="فیلتر بر اساس الگوی فکری"
                className="min-h-[42px] rounded-xl border border-[#DFD6C7] dark:border-[#2A3B36] bg-white dark:bg-[#141F1C] px-3 text-xs font-semibold"
              >
                <option value="all">همه الگوهای فکری</option>
                {patternStats.map(([p]) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            {filteredCbt.length === 0 ? (
              <div className="sanctuary-surface rounded-3xl p-8 text-center text-sm text-[#6E7D79] dark:text-[#96ABA5]">
                فکرهایی که در فکرسنج ثبت می‌کنی این‌جا می‌مانند و هر زمان می‌توانی ویرایش یا حذفشان کنی.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredCbt.map((item) => (
                  <article
                    key={item.id}
                    className="sanctuary-surface rounded-2xl p-5 space-y-3 border"
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-md bg-[#E7F0FA] dark:bg-[#192838] px-2 py-0.5 text-[10px] font-bold text-[#2E5C8A] dark:text-[#98C2EB]">
                            {item.pattern}
                          </span>
                          <span className="text-[11px] text-[#7A6F61] dark:text-[#8E9F99]">
                            {item.context} · {formatPersianDate(item.createdAt)}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleStartEditCbt(item)}
                          aria-label="ویرایش بررسی فکری"
                          className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F2EBE0] dark:bg-[#202F2B] text-[#14534A] dark:text-[#78C6B7] cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        {confirmDelCbtId === item.id ? (
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteCbt(item.id);
                              setConfirmDelCbtId(null);
                              if (cbtEditingId === item.id) resetCbtForm();
                            }}
                            className="min-h-[32px] px-2.5 rounded-lg bg-[#B84237] text-white text-[10px] font-bold cursor-pointer"
                          >
                            حذف
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDelCbtId(item.id)}
                            aria-label="حذف بررسی فکری"
                            className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FCECE9] dark:bg-[#311F1C] text-[#9E382E] dark:text-[#E8A095] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#FCECE9]/65 dark:bg-[#311F1C]/65 px-3.5 py-2.5 text-sm text-[#8F352C] dark:text-[#EAA59B]">
                      {hidePrivateNotes ? '••• محتوای خصوصی •••' : `«${item.thought}»`}
                    </div>

                    {!hidePrivateNotes && (
                      <>
                        {item.evidenceCheck && (
                          <p className="text-xs text-[#5C5347] dark:text-[#B4C4BE] leading-relaxed">
                            <strong>بررسی شواهد:</strong> {item.evidenceCheck}
                          </p>
                        )}
                        <div className="rounded-xl bg-[#E2F1EE]/75 dark:bg-[#17302A] px-3.5 py-2.5 text-sm font-semibold text-[#14534A] dark:text-[#8DD2C4] leading-relaxed">
                          <CheckCircle2 className="h-4 w-4 inline ml-1.5 -mt-0.5" />
                          {item.balancedThought}
                        </div>
                        {item.controlStep && (
                          <p className="text-xs text-[#4C4438] dark:text-[#B9CBC5] flex items-center justify-between gap-2 pt-1">
                            <span>
                              <strong>گام عملی:</strong> {item.controlStep}
                            </span>
                            <button
                              type="button"
                              onClick={() => onJump('calm', 'breath', 'calm-46')}
                              className="inline-flex items-center gap-1 font-bold text-[#14635C] dark:text-[#78C6B7] shrink-0 cursor-pointer"
                            >
                              <span>تنفس ۴-۶</span>
                              <ArrowLeft className="h-3 w-3" />
                            </button>
                          </p>
                        )}
                      </>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================== PANE 3: FINANCE & MIGRATION STRESS TOOLS ================== */}
      {pane === 'stress' && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-[#FAF4EA] dark:bg-[#1B221F] border border-[#E6DAC4] dark:border-[#2C3A35] p-3.5 flex items-center gap-2.5 text-xs text-[#6B5A3F] dark:text-[#CEBC96]">
            <Globe className="h-4 w-4 shrink-0" />
            <span>
              ابزارهای اختصاصی مدیریت فشار مالی، گرانی، بدهی و دلتنگی مهاجرت در دسترس توست.
            </span>
          </div>
          <LifeStressTools
            worryItems={worryItems}
            worryTime={worryTime}
            hidePrivateNotes={hidePrivateNotes}
            onAddWorry={onAddWorry}
            onToggleWorryResolved={onToggleWorryResolved}
            onDeleteWorry={onDeleteWorry}
            onChangeWorryTime={onChangeWorryTime}
            onJump={onJump}
          />
        </div>
      )}
    </div>
  );
}
