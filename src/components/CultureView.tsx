import {useEffect, useMemo, useState} from 'react';
import {
  Bookmark,
  BookOpen,
  Check,
  Clock,
  Compass,
  Heart,
  History,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Share2,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import hafezEveningImg from '../assets/images/real_iran_hafez_evening_1798297777617.jpg';
import {
  DAILY_COUPLETS,
  DEFAULT_AFFIRMATIONS,
  ESTEKHAREH_RECORDS,
  HAFEZ_POEMS,
  MENTAL_HEALTH_TIPS,
} from '../data/content';
import {shareInEitaa, triggerHaptic} from '../lib/eitaaSdk';
import {createId, formatPersianDateTime, toPersianDigits} from '../lib/storage';
import {RelatedSectionsBar} from './RelatedSectionsBar';
import {VoiceInputButton} from './VoiceInputButton';
import type {
  AffirmationItem,
  AppState,
  EstekharehEntry,
  EstekharehOutcome,
  HafezFalEntry,
  NavTab,
} from '../types';

interface CultureViewProps {
  state: AppState;
  initialSubTab?: string;
  onToggleFavAffirmation: (id: string) => void;
  onAddCustomAffirmation: (item: AffirmationItem) => void;
  onUpdateCustomAffirmation: (id: string, patch: Partial<AffirmationItem>) => void;
  onDeleteCustomAffirmation: (id: string) => void;
  onToggleSavedTip: (id: string) => void;
  onAddEstekhareh: (entry: EstekharehEntry) => void;
  onUpdateEstekhareh: (id: string, patch: Partial<EstekharehEntry>) => void;
  onDeleteEstekhareh: (id: string) => void;
  onClearEstekharehHistory: () => void;
  onAddHafezHistory: (entry: HafezFalEntry) => void;
  onUpdateHafezHistory: (id: string, patch: Partial<HafezFalEntry>) => void;
  onDeleteHafezHistory: (id: string) => void;
  onClearHafezHistory: () => void;
  onJump: (tab: NavTab, subTab?: string, preset?: string) => void;
}

type SectionTabId = 'estekhareh' | 'hafez' | 'affirmations';

const VALID_TABS: SectionTabId[] = ['estekhareh', 'hafez', 'affirmations'];

const OUTCOME_LABELS: Record<EstekharehOutcome, string> = {
  pending: 'در انتظار تصمیم',
  consulted: 'مشورت گرفتم',
  done: 'انجام شد',
  postponed: 'فعلاً دست نگه داشتم',
};

const OUTCOME_KEYS: EstekharehOutcome[] = ['pending', 'consulted', 'done', 'postponed'];
const AFFIRMATION_CATEGORIES = ['شخصی', 'آرامش', 'امید', 'قدردانی', 'عزت‌نفس'];

function getResultTone(level: EstekharehEntry['resultLevel']): {
  badge: string;
  surface: string;
  accent: string;
} {
  if (level === 'بسیار خوب') {
    return {
      badge: 'bg-[#14635C] text-white dark:bg-[#78C6B7] dark:text-[#0E1816]',
      surface: 'bg-[#F1F7F5] dark:bg-[#14231F] border-[#C6DDD6] dark:border-[#24433B]',
      accent: 'text-[#14635C] dark:text-[#78C6B7]',
    };
  }
  if (level === 'خوب') {
    return {
      badge: 'bg-[#2C7A68] text-white dark:bg-[#82C9B7] dark:text-[#0E1816]',
      surface: 'bg-[#F3F8F5] dark:bg-[#162521] border-[#CEE0D8] dark:border-[#28453D]',
      accent: 'text-[#2C7A68] dark:text-[#82C9B7]',
    };
  }
  if (level === 'میانه') {
    return {
      badge: 'bg-[#9E6A1C] text-white dark:bg-[#E3BE7A] dark:text-[#211708]',
      surface: 'bg-[#FCF6EA] dark:bg-[#272014] border-[#E8D6B4] dark:border-[#493A21]',
      accent: 'text-[#9E6A1C] dark:text-[#E3BE7A]',
    };
  }
  return {
    badge: 'bg-[#9E473C] text-white dark:bg-[#E39B90] dark:text-[#23100E]',
    surface: 'bg-[#FAF0ED] dark:bg-[#2A1B19] border-[#E5C5BE] dark:border-[#492C28]',
    accent: 'text-[#9E473C] dark:text-[#E39B90]',
  };
}

export function CultureView({
  state,
  initialSubTab,
  onToggleFavAffirmation,
  onAddCustomAffirmation,
  onUpdateCustomAffirmation,
  onDeleteCustomAffirmation,
  onToggleSavedTip,
  onAddEstekhareh,
  onUpdateEstekhareh,
  onDeleteEstekhareh,
  onClearEstekharehHistory,
  onAddHafezHistory,
  onUpdateHafezHistory,
  onDeleteHafezHistory,
  onClearHafezHistory,
  onJump,
}: CultureViewProps) {
  // Estekhareh is strictly FIRST & default inside نوای دل
  const [subTab, setSubTab] = useState<SectionTabId>(
    initialSubTab && VALID_TABS.includes(initialSubTab as SectionTabId)
      ? (initialSubTab as SectionTabId)
      : 'estekhareh',
  );

  useEffect(() => {
    if (!initialSubTab) return;
    if (VALID_TABS.includes(initialSubTab as SectionTabId)) {
      setSubTab(initialSubTab as SectionTabId);
      return;
    }
    // Graceful redirects for concepts relocated to their dedicated homes
    if (initialSubTab === 'special' || initialSubTab === 'family') {
      onJump('growth', 'family');
    } else if (initialSubTab === 'konkoor') {
      onJump('growth', 'konkoor');
    } else if (initialSubTab === 'messages') {
      onJump('manage', 'messages');
    }
  }, [initialSubTab, onJump]);

  // --- ESTEKHAREH STATE (Full CRUD + History) ---
  const [estPane, setEstPane] = useState<'draw' | 'history'>('draw');
  const [estIntention, setEstIntention] = useState('');
  const [estNoteDraft, setEstNoteDraft] = useState('');
  const [showEstNoteInput, setShowEstNoteInput] = useState(false);
  const [selectedEstId, setSelectedEstId] = useState<string | null>(
    state.estekharehHistory[0]?.id ?? null,
  );
  const [estSearch, setEstSearch] = useState('');
  const [estLevelFilter, setEstLevelFilter] = useState<
    'all' | 'fav' | EstekharehEntry['resultLevel']
  >('all');
  const [editingEstId, setEditingEstId] = useState<string | null>(null);
  const [editEstForm, setEditEstForm] = useState<{
    intention: string;
    note: string;
    outcome: EstekharehOutcome;
  }>({intention: '', note: '', outcome: 'pending'});
  const [confirmDeleteEstId, setConfirmDeleteEstId] = useState<string | null>(null);
  const [confirmClearEst, setConfirmClearEst] = useState(false);

  // --- HAFEZ STATE (Full CRUD + History) ---
  const hafezHistory = state.hafezHistory || [];
  const [hafezPane, setHafezPane] = useState<'draw' | 'history'>('draw');
  const [hafezIntention, setHafezIntention] = useState('');
  const [selectedHafezId, setSelectedHafezId] = useState<string | null>(
    hafezHistory[0]?.id ?? null,
  );
  const [hafezLoading, setHafezLoading] = useState(false);
  const [hafezSearch, setHafezSearch] = useState('');
  const [hafezFavOnly, setHafezFavOnly] = useState(false);
  const [editingHafezId, setEditingHafezId] = useState<string | null>(null);
  const [editHafezForm, setEditHafezForm] = useState<{intention: string; note: string}>({
    intention: '',
    note: '',
  });
  const [confirmDeleteHafezId, setConfirmDeleteHafezId] = useState<string | null>(null);
  const [confirmClearHafez, setConfirmClearHafez] = useState(false);

  // --- AFFIRMATIONS & TIPS STATE ---
  const [affView, setAffView] = useState<'quotes' | 'tips'>('quotes');
  const [spotlightIndex, setSpotlightIndex] = useState(0);
  const [showAddAff, setShowAddAff] = useState(false);
  const [newAffText, setNewAffText] = useState('');
  const [newAffCat, setNewAffCat] = useState('شخصی');
  const [affFilter, setAffFilter] = useState<'all' | 'fav' | 'custom'>('all');
  const [affSearch, setAffSearch] = useState('');
  const [editingAffId, setEditingAffId] = useState<string | null>(null);
  const [editAffText, setEditAffText] = useState('');
  const [editAffCat, setEditAffCat] = useState('شخصی');
  const [confirmDeleteAffId, setConfirmDeleteAffId] = useState<string | null>(null);
  const [tipFilter, setTipFilter] = useState<'all' | 'saved'>('all');

  const dailyCouplet = useMemo(() => {
    const now = new Date();
    const dayIndex = Math.floor(
      Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000,
    );
    return DAILY_COUPLETS[Math.abs(dayIndex) % DAILY_COUPLETS.length];
  }, []);

  const activeEstEntry = useMemo(() => {
    if (!selectedEstId) return null;
    return state.estekharehHistory.find((e) => e.id === selectedEstId) || null;
  }, [selectedEstId, state.estekharehHistory]);

  const activeHafezEntry = useMemo(() => {
    if (!selectedHafezId) return null;
    return hafezHistory.find((h) => h.id === selectedHafezId) || null;
  }, [selectedHafezId, hafezHistory]);

  const filteredEstHistory = useMemo(() => {
    const q = estSearch.trim().toLowerCase();
    return state.estekharehHistory.filter((item) => {
      if (estLevelFilter === 'fav' && !item.favorite) return false;
      if (
        estLevelFilter !== 'all' &&
        estLevelFilter !== 'fav' &&
        item.resultLevel !== estLevelFilter
      ) {
        return false;
      }
      if (!q) return true;
      return [item.surah, item.ayah, item.intention, item.note, item.summary]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [state.estekharehHistory, estSearch, estLevelFilter]);

  const filteredHafezHistory = useMemo(() => {
    const q = hafezSearch.trim().toLowerCase();
    return hafezHistory.filter((item) => {
      if (hafezFavOnly && !item.favorite) return false;
      if (!q) return true;
      return [item.title, item.couplet1, item.couplet2, item.intention, item.note]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [hafezHistory, hafezSearch, hafezFavOnly]);

  const hafezFavCount = useMemo(
    () => hafezHistory.filter((h) => h.favorite).length,
    [hafezHistory],
  );

  const estFavCount = useMemo(
    () => state.estekharehHistory.filter((e) => e.favorite).length,
    [state.estekharehHistory],
  );

  const allAffirmations = useMemo(
    () => [...state.customAffirmations, ...DEFAULT_AFFIRMATIONS],
    [state.customAffirmations],
  );

  const spotlightAffirmation = allAffirmations[spotlightIndex % Math.max(1, allAffirmations.length)];

  const visibleAffirmations = useMemo(() => {
    const q = affSearch.trim().toLowerCase();
    return allAffirmations.filter((a) => {
      if (affFilter === 'fav' && !state.favoriteAffirmationIds.includes(a.id)) return false;
      if (affFilter === 'custom' && !a.isCustom) return false;
      if (!q) return true;
      return a.text.toLowerCase().includes(q) || a.category.toLowerCase().includes(q);
    });
  }, [allAffirmations, affFilter, affSearch, state.favoriteAffirmationIds]);

  const visibleTips = useMemo(() => {
    if (tipFilter === 'saved') {
      return MENTAL_HEALTH_TIPS.filter((t) => state.savedTipIds.includes(t.id));
    }
    return MENTAL_HEALTH_TIPS;
  }, [tipFilter, state.savedTipIds]);

  // --- HANDLERS ---
  const handleDrawEstekhareh = () => {
    triggerHaptic('select');
    const pick = ESTEKHAREH_RECORDS[Math.floor(Math.random() * ESTEKHAREH_RECORDS.length)];
    const entry: EstekharehEntry = {
      id: createId('est'),
      surah: pick.surah,
      ayah: pick.ayah,
      arabicSnippet: pick.arabicSnippet,
      translation: pick.translation,
      pageNumber: pick.pageNumber,
      resultLevel: pick.resultLevel,
      summary: pick.summary,
      marriageAdvice: pick.marriageAdvice,
      transactionAdvice: pick.transactionAdvice,
      intention: estIntention.trim() || undefined,
      note: estNoteDraft.trim() || undefined,
      outcome: 'pending',
      favorite: false,
      createdAt: new Date().toISOString(),
    };
    onAddEstekhareh(entry);
    setSelectedEstId(entry.id);
    setEstNoteDraft('');
    setShowEstNoteInput(false);
    setEstPane('draw');
  };

  const startEditEst = (item: EstekharehEntry) => {
    setEditingEstId(item.id);
    setEditEstForm({
      intention: item.intention || '',
      note: item.note || '',
      outcome: item.outcome || 'pending',
    });
    setConfirmDeleteEstId(null);
  };

  const saveEditEst = () => {
    if (!editingEstId) return;
    triggerHaptic('light');
    onUpdateEstekhareh(editingEstId, {
      intention: editEstForm.intention.trim() || undefined,
      note: editEstForm.note.trim() || undefined,
      outcome: editEstForm.outcome,
    });
    setEditingEstId(null);
  };

  const handleDrawHafez = async () => {
    triggerHaptic('select');
    const chosen = HAFEZ_POEMS[Math.floor(Math.random() * HAFEZ_POEMS.length)];
    const id = createId('hfz');
    const intentionClean = hafezIntention.trim() || undefined;
    const entry: HafezFalEntry = {
      id,
      poemId: chosen.id,
      title: chosen.title,
      couplet1: chosen.couplet1,
      couplet2: chosen.couplet2,
      reflection: chosen.fallbackReflection,
      question: chosen.fallbackQuestion,
      microAction: chosen.fallbackMicroAction,
      intention: intentionClean,
      favorite: false,
      createdAt: new Date().toISOString(),
    };
    onAddHafezHistory(entry);
    setSelectedHafezId(id);
    setHafezPane('draw');

    if (state.settings.localOnlyMode || !navigator.onLine || !intentionClean) return;
    setHafezLoading(true);
    try {
      const res = await fetch('/api/hafez-reflect', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          title: chosen.title,
          couplet1: chosen.couplet1,
          couplet2: chosen.couplet2,
          intention: intentionClean,
        }),
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.reflection) {
        onUpdateHafezHistory(id, {
          reflection: String(data.reflection),
          question: String(data.question || chosen.fallbackQuestion),
          microAction: String(data.microAction || chosen.fallbackMicroAction),
        });
      }
    } catch {
      // keep local reflection offline
    } finally {
      setHafezLoading(false);
    }
  };

  const startEditHafez = (item: HafezFalEntry) => {
    setEditingHafezId(item.id);
    setEditHafezForm({
      intention: item.intention || '',
      note: item.note || '',
    });
    setConfirmDeleteHafezId(null);
  };

  const saveEditHafez = () => {
    if (!editingHafezId) return;
    triggerHaptic('light');
    onUpdateHafezHistory(editingHafezId, {
      intention: editHafezForm.intention.trim() || undefined,
      note: editHafezForm.note.trim() || undefined,
    });
    setEditingHafezId(null);
  };

  const handleAddAffirmation = () => {
    if (!newAffText.trim()) return;
    triggerHaptic('light');
    onAddCustomAffirmation({
      id: createId('af'),
      category: newAffCat,
      text: newAffText.trim(),
      isCustom: true,
      createdAt: new Date().toISOString(),
    });
    setNewAffText('');
    setShowAddAff(false);
  };

  const enrichEst = (item: EstekharehEntry) => {
    if (item.arabicSnippet && item.translation) {
      return {arabic: item.arabicSnippet, translation: item.translation};
    }
    const found = ESTEKHAREH_RECORDS.find(
      (r) => r.surah === item.surah && r.ayah === item.ayah,
    );
    return {
      arabic: found?.arabicSnippet || '',
      translation: found?.translation || '',
    };
  };

  const sectionTabs: Array<{
    id: SectionTabId;
    label: string;
    subtitle: string;
    icon: typeof Compass;
  }> = [
    {id: 'estekhareh', label: 'استخاره با قرآن', subtitle: 'تأمل و نیت', icon: Compass},
    {id: 'hafez', label: 'فال حافظ', subtitle: 'غزل و الهام', icon: BookOpen},
    {id: 'affirmations', label: 'جملات آرام‌بخش', subtitle: 'دلگرمی و نکات', icon: Sparkles},
  ];

  return (
    <div className="space-y-5 sm:space-y-6 animate-enter pb-4">
      {/* Editorial Sanctuary Hero Masthead */}
      <section className="relative rounded-3xl overflow-hidden border border-[#DFD3BE] dark:border-[#2C3A35]">
        <img
          src={hafezEveningImg}
          alt="دیوان حافظ و فانوس گرم شبانه برای نوای دل"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-l from-[#10201C]/92 via-[#182723]/78 to-[#221A14]/65" />

        <div className="relative z-10 px-5 py-6 sm:px-8 sm:py-8 flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="space-y-2 max-w-xl">
            <p className="text-xs font-bold tracking-wide text-[#E7C88B]">
              نوای دل · قرآن، شعر و کلام آرام
            </p>
            <h1 className="font-companion-literary text-2xl sm:text-3xl font-bold text-[#FAF6F0] leading-snug">
              جایی برای مکث، نیت و شنیدنِ صدای آرام دل
            </h1>
            <p className="text-xs sm:text-sm text-[#DFDCD4] leading-relaxed">
              استخاره با قرآن کریم، فال حافظ و جملات دلگرم‌کننده — همگی در فضایی ساده و به‌دور از شلوغی.
            </p>
          </div>

          {/* Daily poetic verse gracefully resting inside masthead */}
          <div className="lg:max-w-sm lg:text-left border-r-2 lg:border-r-0 lg:border-l-2 border-[#E3BE7A]/70 pr-3.5 lg:pr-0 lg:pl-4 space-y-1">
            <p className="font-poetic text-base sm:text-lg text-[#FFF9EE] leading-relaxed">
              «{dailyCouplet.verse}»
            </p>
            <p className="text-[11px] font-medium text-[#E7C88B]">
              بیت روز · {dailyCouplet.poet}
            </p>
          </div>
        </div>
      </section>

      {/* Pure 3-Tab Sanctuary Switcher */}
      <nav
        aria-label="بخش‌های نوای دل"
        className="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl bg-[#EFE8DC] dark:bg-[#192421] border border-[#E4DACA] dark:border-[#273632]"
      >
        {sectionTabs.map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                triggerHaptic('select');
                setSubTab(t.id);
              }}
              aria-current={active ? 'page' : undefined}
              className={`min-h-[48px] sm:min-h-[54px] px-2 sm:px-4 rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0F1715]'
                  : 'text-[#5C5347] dark:text-[#A4B3AE] hover:text-[#221F1A] dark:hover:text-[#F4EFE6]'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="text-xs sm:text-sm font-bold truncate">{t.label}</span>
            </button>
          );
        })}
      </nav>

      {/* ==================== TAB 1: ESTEKHAREH (FIRST & DEFAULT) ==================== */}
      {subTab === 'estekhareh' && (
        <div className="space-y-4">
          {/* Mobile pane toggle */}
          <div className="lg:hidden grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F2EBE0] dark:bg-[#1C2825]">
            <button
              type="button"
              onClick={() => setEstPane('draw')}
              className={`min-h-[42px] rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                estPane === 'draw'
                  ? 'bg-[#FFFDF9] dark:bg-[#141D1B] text-[#14635C] dark:text-[#78C6B7]'
                  : 'text-[#6E675C] dark:text-[#9EB0AA]'
              }`}
            >
              <Compass className="h-3.5 w-3.5" />
              <span>نیت و استخاره</span>
            </button>
            <button
              type="button"
              onClick={() => setEstPane('history')}
              className={`min-h-[42px] rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors tabular-nums ${
                estPane === 'history'
                  ? 'bg-[#FFFDF9] dark:bg-[#141D1B] text-[#14635C] dark:text-[#78C6B7]'
                  : 'text-[#6E675C] dark:text-[#9EB0AA]'
              }`}
            >
              <History className="h-3.5 w-3.5" />
              <span>تاریخچه ({toPersianDigits(state.estekharehHistory.length)})</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Primary Manuscript Stage */}
            <div
              className={`lg:col-span-7 space-y-4 ${estPane !== 'draw' ? 'hidden lg:block' : 'block'}`}
            >
              {/* Intention & Draw Card */}
              <section className="sanctuary-surface rounded-3xl p-5 sm:p-6 border border-[#E4DACA] dark:border-[#2A3B37] space-y-4">
                <div className="text-center space-y-1.5 pb-3 border-b border-[#EFE8DC] dark:border-[#24322E]">
                  <p className="font-poetic text-xl sm:text-2xl text-[#9E6A1C] dark:text-[#E3BE7A]">
                    بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
                  </p>
                  <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA]">
                    با آرامش دل نیت کن، سپس استخاره بگیر؛ این بخش برای تأمل شخصی و مشورت آگاهانه است.
                  </p>
                </div>

                <div className="space-y-2.5">
                  <label
                    htmlFor="est-intention"
                    className="block text-xs font-bold text-[#221F1A] dark:text-[#F4EFE6]"
                  >
                    نیت تو (اختیاری)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="est-intention"
                      type="text"
                      value={estIntention}
                      onChange={(e) => setEstIntention(e.target.value)}
                      placeholder="مثلاً: شروع یک کار جدید یا تصمیم مهم..."
                      className="flex-1 min-h-[46px] rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#111917] px-3.5 text-sm text-[#221F1A] dark:text-[#F4EFE6] placeholder:text-[#8A8072] focus:outline-none focus:border-[#14635C]"
                    />
                    <VoiceInputButton
                      compact
                      onTranscript={(chunk) =>
                        setEstIntention((prev) => (prev.trim() ? `${prev.trim()} ${chunk}` : chunk))
                      }
                    />
                  </div>

                  {showEstNoteInput ? (
                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor="est-note"
                          className="text-xs font-semibold text-[#5C5347] dark:text-[#A4B3AE]"
                        >
                          یادداشت یا مشورت کوتاه (اختیاری)
                        </label>
                        <VoiceInputButton
                          compact
                          onTranscript={(chunk) =>
                            setEstNoteDraft((prev) =>
                              prev.trim() ? `${prev.trim()} ${chunk}` : chunk,
                            )
                          }
                        />
                      </div>
                      <textarea
                        id="est-note"
                        rows={2}
                        value={estNoteDraft}
                        onChange={(e) => setEstNoteDraft(e.target.value)}
                        placeholder="پیش از گرفتن استخاره چه احساسی داری یا با چه کسی مشورت کرده‌ای؟"
                        className="w-full rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#111917] p-3 text-sm text-[#221F1A] dark:text-[#F4EFE6] placeholder:text-[#8A8072] resize-none focus:outline-none focus:border-[#14635C]"
                      />
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowEstNoteInput(true)}
                      className="text-xs font-semibold text-[#14635C] dark:text-[#78C6B7] hover:underline cursor-pointer"
                    >
                      + افزودن یادداشت قبل از استخاره
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleDrawEstekhareh}
                  className="w-full min-h-[48px] rounded-2xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0F1715] text-sm font-bold hover:bg-[#0F4F49] dark:hover:bg-[#8ED3C6] transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
                >
                  <Compass className="h-4 w-4" />
                  <span>{activeEstEntry ? 'استخاره جدید بگیر' : 'گرفتن استخاره'}</span>
                </button>
              </section>

              {/* Active Estekhareh Result Manuscript */}
              {activeEstEntry ? (() => {
                const tone = getResultTone(activeEstEntry.resultLevel);
                const {arabic, translation} = enrichEst(activeEstEntry);
                const isEditing = editingEstId === activeEstEntry.id;
                return (
                  <article className={`rounded-3xl p-5 sm:p-7 border space-y-5 ${tone.surface}`}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <p className="text-sm sm:text-base font-bold text-[#221F1A] dark:text-[#F4EFE6] tabular-nums">
                          سوره {activeEstEntry.surah} · آیه {activeEstEntry.ayah} · صفحه{' '}
                          {toPersianDigits(activeEstEntry.pageNumber)}
                        </p>
                        <p className="text-[11px] text-[#6E675C] dark:text-[#9EB0AA] inline-flex items-center gap-1 tabular-nums">
                          <Clock className="h-3 w-3 shrink-0" />
                          <span>{formatPersianDateTime(activeEstEntry.createdAt)}</span>
                        </p>
                      </div>
                      <span
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap ${tone.badge}`}
                      >
                        {activeEstEntry.resultLevel}
                      </span>
                    </div>

                    {activeEstEntry.intention && (
                      <p className="text-xs sm:text-sm text-[#4C5852] dark:text-[#CBD5D1] pb-3 border-b border-black/8 dark:border-white/10">
                        <strong className="text-[#221F1A] dark:text-[#F4EFE6]">نیت:</strong>{' '}
                        {activeEstEntry.intention}
                      </p>
                    )}

                    {/* Quranic Arabic Verse & Translation */}
                    {arabic && (
                      <div className="py-4 px-4 sm:px-6 rounded-2xl bg-[#FFFDF9]/85 dark:bg-[#0F1715]/70 border border-[#E6DAC7] dark:border-[#2C3A35] text-center space-y-3">
                        <p
                          dir="rtl"
                          className="font-poetic text-2xl sm:text-[1.85rem] leading-[2.15] text-[#1A201D] dark:text-[#FAF6EE]"
                        >
                          ﴿ {arabic} ﴾
                        </p>
                        {translation && (
                          <p className="text-xs sm:text-sm text-[#5C5347] dark:text-[#B9C5C1] leading-relaxed">
                            {translation}
                          </p>
                        )}
                      </div>
                    )}

                    <p className="text-sm text-[#221F1A] dark:text-[#EEF2F0] leading-relaxed">
                      {activeEstEntry.summary}
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs leading-relaxed">
                      <div className="rounded-2xl bg-[#FFFDF9]/80 dark:bg-[#0F1715]/60 p-3.5 border border-black/6 dark:border-white/8">
                        <strong className={`block mb-1 ${tone.accent}`}>ازدواج و زندگی</strong>
                        <span className="text-[#4C5852] dark:text-[#C5CFCB]">
                          {activeEstEntry.marriageAdvice}
                        </span>
                      </div>
                      <div className="rounded-2xl bg-[#FFFDF9]/80 dark:bg-[#0F1715]/60 p-3.5 border border-black/6 dark:border-white/8">
                        <strong className={`block mb-1 ${tone.accent}`}>کار و معامله</strong>
                        <span className="text-[#4C5852] dark:text-[#C5CFCB]">
                          {activeEstEntry.transactionAdvice}
                        </span>
                      </div>
                    </div>

                    {/* Inline Edit Drawer */}
                    {isEditing ? (
                      <div className="rounded-2xl bg-[#FFFDF9] dark:bg-[#0F1715] p-4 border border-[#DFD5C5] dark:border-[#2A3B37] space-y-3">
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={editEstForm.intention}
                            onChange={(e) =>
                              setEditEstForm((f) => ({...f, intention: e.target.value}))
                            }
                            placeholder="نیت این استخاره"
                            className="flex-1 min-h-[42px] rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#141D1B] px-3 text-sm"
                          />
                          <VoiceInputButton
                            compact
                            onTranscript={(chunk) =>
                              setEditEstForm((f) => ({
                                ...f,
                                intention: f.intention.trim()
                                  ? `${f.intention.trim()} ${chunk}`
                                  : chunk,
                              }))
                            }
                          />
                        </div>
                        <select
                          value={editEstForm.outcome}
                          onChange={(e) =>
                            setEditEstForm((f) => ({
                              ...f,
                              outcome: e.target.value as EstekharehOutcome,
                            }))
                          }
                          aria-label="وضعیت تصمیم"
                          className="w-full min-h-[42px] rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#141D1B] px-3 text-sm"
                        >
                          {OUTCOME_KEYS.map((k) => (
                            <option key={k} value={k}>
                              {OUTCOME_LABELS[k]}
                            </option>
                          ))}
                        </select>
                        <div className="space-y-1.5">
                          <div className="flex justify-end">
                            <VoiceInputButton
                              compact
                              onTranscript={(chunk) =>
                                setEditEstForm((f) => ({
                                  ...f,
                                  note: f.note.trim() ? `${f.note.trim()} ${chunk}` : chunk,
                                }))
                              }
                            />
                          </div>
                          <textarea
                            rows={2}
                            value={editEstForm.note}
                            onChange={(e) => setEditEstForm((f) => ({...f, note: e.target.value}))}
                            placeholder="یادداشت یا نتیجه تصمیم..."
                            className="w-full rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#141D1B] p-3 text-sm resize-none"
                          />
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={saveEditEst}
                            className="min-h-[40px] px-4 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0F1715] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>ذخیره</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingEstId(null)}
                            className="min-h-[40px] px-4 rounded-xl bg-[#EFE8DC] dark:bg-[#22302C] text-xs font-semibold cursor-pointer"
                          >
                            انصراف
                          </button>
                        </div>
                      </div>
                    ) : (
                      (activeEstEntry.note || activeEstEntry.outcome) && (
                        <div className="rounded-2xl bg-[#FFFDF9]/75 dark:bg-[#0F1715]/55 px-4 py-3 text-xs space-y-1 border border-black/5 dark:border-white/8">
                          <p className="font-bold text-[#14635C] dark:text-[#78C6B7]">
                            وضعیت تصمیم: {OUTCOME_LABELS[activeEstEntry.outcome || 'pending']}
                          </p>
                          {activeEstEntry.note && (
                            <p className="text-[#4C5852] dark:text-[#C5CFCB] leading-relaxed">
                              <strong>یادداشت:</strong> {activeEstEntry.note}
                            </p>
                          )}
                        </div>
                      )
                    )}

                    {/* Calm Action Strip */}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          onUpdateEstekhareh(activeEstEntry.id, {
                            favorite: !activeEstEntry.favorite,
                          });
                        }}
                        className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                          activeEstEntry.favorite
                            ? 'bg-[#9E6A1C] text-white dark:bg-[#E3BE7A] dark:text-[#211708]'
                            : 'bg-[#FFFDF9] dark:bg-[#1A2623] border border-[#DFD5C5] dark:border-[#2C3C37] text-[#5C5347] dark:text-[#D5DFDC]'
                        }`}
                      >
                        <Star
                          className={`h-3.5 w-3.5 ${activeEstEntry.favorite ? 'fill-current' : ''}`}
                        />
                        <span>{activeEstEntry.favorite ? 'نشان‌شده' : 'نشان‌گذاری'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => startEditEst(activeEstEntry)}
                        className="min-h-[40px] px-3.5 rounded-xl bg-[#FFFDF9] dark:bg-[#1A2623] border border-[#DFD5C5] dark:border-[#2C3C37] text-[#221F1A] dark:text-[#E4ECE9] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>ویرایش و یادداشت</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          shareInEitaa(
                            `استخاره با قرآن کریم\nسوره ${activeEstEntry.surah} آیه ${activeEstEntry.ayah} (نتیجه: ${activeEstEntry.resultLevel})\n${arabic ? `${arabic}\n` : ''}${activeEstEntry.summary}`,
                          );
                        }}
                        className="min-h-[40px] px-3.5 rounded-xl bg-[#14635C]/10 dark:bg-[#78C6B7]/15 text-[#14635C] dark:text-[#78C6B7] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Share2 className="h-3.5 w-3.5" />
                        <span>ارسال در ایتا</span>
                      </button>
                    </div>
                  </article>
                );
              })() : (
                <div className="sanctuary-surface rounded-3xl p-8 text-center space-y-2 border border-dashed border-[#DFD5C5] dark:border-[#2A3B37]">
                  <p className="font-poetic text-2xl text-[#9E6A1C] dark:text-[#E3BE7A]">
                    «أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ»
                  </p>
                  <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA] max-w-sm mx-auto leading-relaxed">
                    هر استخاره‌ای که می‌گیری با تاریخ، آیه و یادداشت‌هایت در ستون تاریخچه نگهداری می‌شود تا هر زمان خواستی مرورش کنی.
                  </p>
                </div>
              )}
            </div>

            {/* Archive Rail */}
            <aside
              className={`lg:col-span-5 sanctuary-surface rounded-3xl p-5 border border-[#E4DACA] dark:border-[#2A3B37] space-y-4 ${estPane !== 'history' ? 'hidden lg:block' : 'block'}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                    تاریخچه استخاره‌ها
                  </h2>
                  <p className="text-[11px] text-[#6E675C] dark:text-[#9EB0AA] tabular-nums mt-0.5">
                    کل: {toPersianDigits(state.estekharehHistory.length)} · نشان‌دار:{' '}
                    {toPersianDigits(estFavCount)}
                  </p>
                </div>
                {state.estekharehHistory.length > 0 && !confirmClearEst && (
                  <button
                    type="button"
                    onClick={() => setConfirmClearEst(true)}
                    className="min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold text-[#9E473C] dark:text-[#E1988E] hover:bg-[#F9ECE9] dark:hover:bg-[#311F1C] cursor-pointer"
                  >
                    پاک‌سازی
                  </button>
                )}
              </div>

              {confirmClearEst && (
                <div className="rounded-xl bg-[#FAF0ED] dark:bg-[#2B1A18] p-3 flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#7A2D23] dark:text-[#F3C5BD]">
                    همه‌ی تاریخچه حذف شود؟
                  </span>
                  <div className="flex gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onClearEstekharehHistory();
                        setSelectedEstId(null);
                        setConfirmClearEst(false);
                      }}
                      className="min-h-[30px] px-2.5 rounded-lg bg-[#B84237] text-white font-bold cursor-pointer"
                    >
                      بله
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearEst(false)}
                      className="min-h-[30px] px-2.5 rounded-lg bg-white/80 dark:bg-black/30 font-semibold cursor-pointer"
                    >
                      خیر
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-2.5">
                <div className="relative">
                  <Search className="h-4 w-4 text-[#8A8072] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={estSearch}
                    onChange={(e) => setEstSearch(e.target.value)}
                    placeholder="جست‌وجو در سوره، نیت یا یادداشت..."
                    className="w-full min-h-[42px] rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#111917] pr-9 pl-3 text-xs focus:outline-none focus:border-[#14635C]"
                  />
                </div>
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                  {(
                    [
                      {id: 'all', label: 'همه'},
                      {id: 'fav', label: 'نشان‌دار'},
                      {id: 'بسیار خوب', label: 'بسیار خوب'},
                      {id: 'خوب', label: 'خوب'},
                      {id: 'میانه', label: 'میانه'},
                      {id: 'بد', label: 'بد'},
                      {id: 'بسیار بد', label: 'بسیار بد'},
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setEstLevelFilter(f.id)}
                      className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                        estLevelFilter === f.id
                          ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0F1715]'
                          : 'bg-[#F2EBE0] dark:bg-[#1C2825] text-[#5C5347] dark:text-[#A4B3AE]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredEstHistory.length === 0 ? (
                <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA] text-center py-8">
                  {state.estekharehHistory.length === 0
                    ? 'هنوز استخاره‌ای ثبت نشده است.'
                    : 'موردی با این فیلتر پیدا نشد.'}
                </p>
              ) : (
                <div className="space-y-2.5 max-h-[540px] overflow-y-auto pl-0.5">
                  {filteredEstHistory.map((item) => {
                    const isSelected = activeEstEntry?.id === item.id;
                    const tone = getResultTone(item.resultLevel);
                    return (
                      <div
                        key={item.id}
                        className={`rounded-2xl p-3.5 border space-y-2 transition-colors ${
                          isSelected
                            ? 'bg-[#EDF5F3] dark:bg-[#172A25] border-[#14635C]/45 dark:border-[#78C6B7]/45'
                            : 'bg-[#FAF6F0] dark:bg-[#141D1B] border-[#E8DFD0] dark:border-[#24322E]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedEstId(item.id);
                            setEstPane('draw');
                          }}
                          className="w-full text-right space-y-1 cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                              {item.surah} · {item.ayah}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-bold whitespace-nowrap ${tone.badge}`}
                            >
                              {item.resultLevel}
                            </span>
                          </div>
                          {item.intention && (
                            <p className="text-xs text-[#4C5852] dark:text-[#C5CFCB] truncate">
                              نیت: {item.intention}
                            </p>
                          )}
                          <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px] text-[#7A6F61] dark:text-[#8E9E98] tabular-nums">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {formatPersianDateTime(item.createdAt)}
                            </span>
                            <span className="font-semibold text-[#14635C] dark:text-[#78C6B7]">
                              {OUTCOME_LABELS[item.outcome || 'pending']}
                            </span>
                          </div>
                        </button>

                        <div className="flex items-center justify-between pt-2 border-t border-black/6 dark:border-white/8">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic('light');
                                onUpdateEstekhareh(item.id, {favorite: !item.favorite});
                              }}
                              aria-label="نشان‌گذاری"
                              className="h-8 w-8 rounded-lg inline-flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                            >
                              <Star
                                className={`h-3.5 w-3.5 ${
                                  item.favorite
                                    ? 'fill-[#9E6A1C] text-[#9E6A1C] dark:fill-[#E3BE7A] dark:text-[#E3BE7A]'
                                    : 'text-[#7A6F61]'
                                }`}
                              />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedEstId(item.id);
                                setEstPane('draw');
                                startEditEst(item);
                              }}
                              aria-label="ویرایش"
                              className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-[#5C5347] dark:text-[#A4B3AE] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          {confirmDeleteEstId === item.id ? (
                            <div className="flex items-center gap-1.5 text-[11px]">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteEstekhareh(item.id);
                                  if (selectedEstId === item.id) setSelectedEstId(null);
                                  setConfirmDeleteEstId(null);
                                }}
                                className="min-h-[28px] px-2.5 rounded-lg bg-[#B84237] text-white font-bold cursor-pointer"
                              >
                                حذف
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteEstId(null)}
                                className="min-h-[28px] px-2 rounded-lg bg-[#EFE8DC] dark:bg-[#22302C] cursor-pointer"
                              >
                                خیر
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteEstId(item.id)}
                              aria-label="حذف"
                              className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-[#9E473C] dark:text-[#E1988E] hover:bg-[#F9ECE9] dark:hover:bg-[#311F1C] cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </aside>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: HAFEZ FAL ==================== */}
      {subTab === 'hafez' && (
        <div className="space-y-4">
          {/* Mobile pane toggle */}
          <div className="lg:hidden grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F2EBE0] dark:bg-[#1C2825]">
            <button
              type="button"
              onClick={() => setHafezPane('draw')}
              className={`min-h-[42px] rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                hafezPane === 'draw'
                  ? 'bg-[#FFFDF9] dark:bg-[#141D1B] text-[#14635C] dark:text-[#78C6B7]'
                  : 'text-[#6E675C] dark:text-[#9EB0AA]'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>گرفتن فال</span>
            </button>
            <button
              type="button"
              onClick={() => setHafezPane('history')}
              className={`min-h-[42px] rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors tabular-nums ${
                hafezPane === 'history'
                  ? 'bg-[#FFFDF9] dark:bg-[#141D1B] text-[#14635C] dark:text-[#78C6B7]'
                  : 'text-[#6E675C] dark:text-[#9EB0AA]'
              }`}
            >
              <History className="h-3.5 w-3.5" />
              <span>تاریخچه ({toPersianDigits(hafezHistory.length)})</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Primary Divan Stage */}
            <div
              className={`lg:col-span-7 space-y-4 ${hafezPane !== 'draw' ? 'hidden lg:block' : 'block'}`}
            >
              <section className="sanctuary-surface rounded-3xl p-5 sm:p-6 border border-[#E4DACA] dark:border-[#2A3B37] space-y-4">
                <div className="text-center space-y-1 pb-3 border-b border-[#EFE8DC] dark:border-[#24322E]">
                  <p className="font-poetic text-xl sm:text-2xl text-[#9E6A1C] dark:text-[#E3BE7A]">
                    ای حافظ شیرازی، تو محرم هر رازی
                  </p>
                  <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA]">
                    نیت کن و دیوان را بگشا؛ غزل همراه با تأمل و پرسشی آرام پیش رویت قرار می‌گیرد.
                  </p>
                </div>

                <div className="space-y-2.5">
                  <label
                    htmlFor="hafez-intention"
                    className="block text-xs font-bold text-[#221F1A] dark:text-[#F4EFE6]"
                  >
                    نیت تو (اختیاری)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="hafez-intention"
                      type="text"
                      value={hafezIntention}
                      onChange={(e) => setHafezIntention(e.target.value)}
                      placeholder="آنچه در دل داری را بنویس یا بگو..."
                      className="flex-1 min-h-[46px] rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#111917] px-3.5 text-sm text-[#221F1A] dark:text-[#F4EFE6] placeholder:text-[#8A8072] focus:outline-none focus:border-[#14635C]"
                    />
                    <VoiceInputButton
                      compact
                      onTranscript={(chunk) =>
                        setHafezIntention((prev) =>
                          prev.trim() ? `${prev.trim()} ${chunk}` : chunk,
                        )
                      }
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void handleDrawHafez()}
                  disabled={hafezLoading}
                  className="w-full min-h-[48px] rounded-2xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0F1715] text-sm font-bold hover:bg-[#0F4F49] dark:hover:bg-[#8ED3C6] transition-colors cursor-pointer disabled:opacity-65 inline-flex items-center justify-center gap-2"
                >
                  <BookOpen className="h-4 w-4" />
                  <span>
                    {hafezLoading
                      ? 'در حال تأمل در غزل...'
                      : activeHafezEntry
                        ? 'فال حافظ جدید'
                        : 'گشودن دیوان حافظ'}
                  </span>
                </button>
              </section>

              {activeHafezEntry ? (
                <article className="sanctuary-surface rounded-3xl p-5 sm:p-7 border border-[#E6DAC7] dark:border-[#3A3026] space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm sm:text-base font-bold text-[#9E6A1C] dark:text-[#E3BE7A]">
                        {activeHafezEntry.title}
                      </p>
                      <p className="text-[11px] text-[#6E675C] dark:text-[#9EB0AA] inline-flex items-center gap-1 tabular-nums mt-0.5">
                        <Clock className="h-3 w-3 shrink-0" />
                        <span>{formatPersianDateTime(activeHafezEntry.createdAt)}</span>
                      </p>
                    </div>
                    {activeHafezEntry.intention && (
                      <span className="text-xs font-semibold px-3 py-1 rounded-xl bg-[#F6EFE2] dark:bg-[#2A2218] text-[#7D5315] dark:text-[#E3BE7A]">
                        نیت: {activeHafezEntry.intention}
                      </span>
                    )}
                  </div>

                  {/* Framed Ghazal Couplets */}
                  <div className="font-poetic text-xl sm:text-[1.7rem] leading-[2.1] text-[#1A201D] dark:text-[#FAF6EE] text-center py-6 px-4 rounded-2xl bg-[#FAF6F0] dark:bg-[#141D1B] border border-[#E8DFD0] dark:border-[#2C3A35]">
                    <p>{activeHafezEntry.couplet1}</p>
                    <p className="mt-1">{activeHafezEntry.couplet2}</p>
                  </div>

                  <p className="text-sm text-[#3F4A46] dark:text-[#CCD6D2] leading-relaxed">
                    {activeHafezEntry.reflection}
                  </p>

                  <p className="text-sm font-semibold text-[#221F1A] dark:text-[#F4EFE6]">
                    پرسش درونی: {activeHafezEntry.question}
                  </p>

                  <div className="rounded-2xl bg-[#EDF5F3] dark:bg-[#172823] p-4 text-xs sm:text-sm text-[#14635C] dark:text-[#78C6B7] leading-relaxed border border-[#C8DED7] dark:border-[#26443C]">
                    <strong>گام کوچک امروز:</strong> {activeHafezEntry.microAction}
                  </div>

                  {editingHafezId === activeHafezEntry.id ? (
                    <div className="rounded-2xl bg-[#FAF6F0] dark:bg-[#141D1B] p-4 space-y-3 border border-[#DFD5C5] dark:border-[#2A3B37]">
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={editHafezForm.intention}
                          onChange={(e) =>
                            setEditHafezForm((f) => ({...f, intention: e.target.value}))
                          }
                          placeholder="نیت این فال"
                          className="flex-1 min-h-[42px] rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-white dark:bg-[#0F1715] px-3 text-sm"
                        />
                        <VoiceInputButton
                          compact
                          onTranscript={(chunk) =>
                            setEditHafezForm((f) => ({
                              ...f,
                              intention: f.intention.trim()
                                ? `${f.intention.trim()} ${chunk}`
                                : chunk,
                            }))
                          }
                        />
                      </div>
                      <div className="space-y-1.5">
                        <div className="flex justify-end">
                          <VoiceInputButton
                            compact
                            onTranscript={(chunk) =>
                              setEditHafezForm((f) => ({
                                ...f,
                                note: f.note.trim() ? `${f.note.trim()} ${chunk}` : chunk,
                              }))
                            }
                          />
                        </div>
                        <textarea
                          rows={2}
                          value={editHafezForm.note}
                          onChange={(e) =>
                            setEditHafezForm((f) => ({...f, note: e.target.value}))
                          }
                          placeholder="برداشت یا حس شخصی‌ات از این غزل..."
                          className="w-full rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-white dark:bg-[#0F1715] p-3 text-sm resize-none"
                        />
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={saveEditHafez}
                          className="min-h-[40px] px-4 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0F1715] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>ذخیره</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingHafezId(null)}
                          className="min-h-[40px] px-4 rounded-xl bg-[#EFE8DC] dark:bg-[#22302C] text-xs font-semibold cursor-pointer"
                        >
                          انصراف
                        </button>
                      </div>
                    </div>
                  ) : (
                    activeHafezEntry.note && (
                      <p className="text-xs sm:text-sm text-[#5C5347] dark:text-[#B4C3BD] bg-[#FAF6F0] dark:bg-[#141D1B] p-3.5 rounded-2xl border border-[#E8DFD0] dark:border-[#24322E]">
                        <strong>یادداشت من:</strong> {activeHafezEntry.note}
                      </p>
                    )
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        onUpdateHafezHistory(activeHafezEntry.id, {
                          favorite: !activeHafezEntry.favorite,
                        });
                      }}
                      className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                        activeHafezEntry.favorite
                          ? 'bg-[#9E6A1C] text-white dark:bg-[#E3BE7A] dark:text-[#211708]'
                          : 'bg-[#F2EBE0] dark:bg-[#1E2A27] text-[#5C5347] dark:text-[#D5DFDC]'
                      }`}
                    >
                      <Star
                        className={`h-3.5 w-3.5 ${activeHafezEntry.favorite ? 'fill-current' : ''}`}
                      />
                      <span>{activeHafezEntry.favorite ? 'نشان‌شده' : 'نشان‌گذاری'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => startEditHafez(activeHafezEntry)}
                      className="min-h-[40px] px-3.5 rounded-xl bg-[#F2EBE0] dark:bg-[#1E2A27] text-[#221F1A] dark:text-[#E4ECE9] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>ویرایش و یادداشت</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        shareInEitaa(
                          `فال حافظ آرامش — ${activeHafezEntry.title}\n${activeHafezEntry.couplet1}\n${activeHafezEntry.couplet2}\n\n${activeHafezEntry.reflection}`,
                        );
                      }}
                      className="min-h-[40px] px-3.5 rounded-xl bg-[#14635C]/10 dark:bg-[#78C6B7]/15 text-[#14635C] dark:text-[#78C6B7] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      <span>ارسال در ایتا</span>
                    </button>
                  </div>
                </article>
              ) : (
                <div className="sanctuary-surface rounded-3xl p-8 text-center space-y-2 border border-dashed border-[#DFD5C5] dark:border-[#2A3B37]">
                  <p className="font-poetic text-2xl text-[#9E6A1C] dark:text-[#E3BE7A]">
                    «آنچه دل در سر دارد»
                  </p>
                  <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA] max-w-sm mx-auto leading-relaxed">
                    هر فال حافظی که بگیری به‌همراه تاریخ و یادداشت‌های شخصی در تاریخچه ذخیره می‌شود.
                  </p>
                </div>
              )}
            </div>

            {/* Hafez History Rail */}
            <aside
              className={`lg:col-span-5 sanctuary-surface rounded-3xl p-5 border border-[#E4DACA] dark:border-[#2A3B37] space-y-4 ${hafezPane !== 'history' ? 'hidden lg:block' : 'block'}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                    تاریخچه فال‌های حافظ
                  </h2>
                  <p className="text-[11px] text-[#6E675C] dark:text-[#9EB0AA] tabular-nums mt-0.5">
                    کل: {toPersianDigits(hafezHistory.length)} · نشان‌دار:{' '}
                    {toPersianDigits(hafezFavCount)}
                  </p>
                </div>
                {hafezHistory.length > 0 && !confirmClearHafez && (
                  <button
                    type="button"
                    onClick={() => setConfirmClearHafez(true)}
                    className="min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold text-[#9E473C] dark:text-[#E1988E] hover:bg-[#F9ECE9] dark:hover:bg-[#311F1C] cursor-pointer"
                  >
                    پاک‌سازی
                  </button>
                )}
              </div>

              {confirmClearHafez && (
                <div className="rounded-xl bg-[#FAF0ED] dark:bg-[#2B1A18] p-3 flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#7A2D23] dark:text-[#F3C5BD]">
                    همه‌ی فال‌ها حذف شود؟
                  </span>
                  <div className="flex gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onClearHafezHistory();
                        setSelectedHafezId(null);
                        setConfirmClearHafez(false);
                      }}
                      className="min-h-[30px] px-2.5 rounded-lg bg-[#B84237] text-white font-bold cursor-pointer"
                    >
                      بله
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearHafez(false)}
                      className="min-h-[30px] px-2.5 rounded-lg bg-white/80 dark:bg-black/30 font-semibold cursor-pointer"
                    >
                      خیر
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-2.5">
                <div className="relative">
                  <Search className="h-4 w-4 text-[#8A8072] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={hafezSearch}
                    onChange={(e) => setHafezSearch(e.target.value)}
                    placeholder="جست‌وجو در غزل، نیت یا یادداشت..."
                    className="w-full min-h-[42px] rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#111917] pr-9 pl-3 text-xs focus:outline-none focus:border-[#14635C]"
                  />
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setHafezFavOnly(false)}
                    className={`min-h-[32px] px-3 rounded-lg text-[11px] font-semibold cursor-pointer ${
                      !hafezFavOnly
                        ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0F1715]'
                        : 'bg-[#F2EBE0] dark:bg-[#1C2825] text-[#5C5347] dark:text-[#A4B3AE]'
                    }`}
                  >
                    همه فال‌ها
                  </button>
                  <button
                    type="button"
                    onClick={() => setHafezFavOnly(true)}
                    className={`min-h-[32px] px-3 rounded-lg text-[11px] font-semibold cursor-pointer ${
                      hafezFavOnly
                        ? 'bg-[#9E6A1C] dark:bg-[#E3BE7A] text-white dark:text-[#211708]'
                        : 'bg-[#F2EBE0] dark:bg-[#1C2825] text-[#5C5347] dark:text-[#A4B3AE]'
                    }`}
                  >
                    نشان‌دار
                  </button>
                </div>
              </div>

              {filteredHafezHistory.length === 0 ? (
                <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA] text-center py-8">
                  {hafezHistory.length === 0
                    ? 'هنوز فالی ثبت نشده است.'
                    : 'موردی با این جست‌وجو پیدا نشد.'}
                </p>
              ) : (
                <div className="space-y-2.5 max-h-[540px] overflow-y-auto pl-0.5">
                  {filteredHafezHistory.map((item) => {
                    const isSelected = activeHafezEntry?.id === item.id;
                    return (
                      <div
                        key={item.id}
                        className={`rounded-2xl p-3.5 border space-y-2 transition-colors ${
                          isSelected
                            ? 'bg-[#F6EFE2] dark:bg-[#2A2218] border-[#9E6A1C]/40 dark:border-[#E3BE7A]/40'
                            : 'bg-[#FAF6F0] dark:bg-[#141D1B] border-[#E8DFD0] dark:border-[#24322E]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedHafezId(item.id);
                            setHafezPane('draw');
                          }}
                          className="w-full text-right space-y-1 cursor-pointer"
                        >
                          <p className="text-xs font-bold text-[#9E6A1C] dark:text-[#E3BE7A]">
                            {item.title}
                          </p>
                          <p className="font-poetic text-sm text-[#221F1A] dark:text-[#F4EFE6] truncate">
                            {item.couplet1}
                          </p>
                          {item.intention && (
                            <p className="text-[11px] text-[#5C5347] dark:text-[#C5CFCB] truncate">
                              نیت: {item.intention}
                            </p>
                          )}
                          <p className="text-[11px] text-[#7A6F61] dark:text-[#8E9E98] inline-flex items-center gap-1 tabular-nums pt-0.5">
                            <Clock className="h-3 w-3" />
                            <span>{formatPersianDateTime(item.createdAt)}</span>
                          </p>
                        </button>

                        <div className="flex items-center justify-between pt-2 border-t border-black/6 dark:border-white/8">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic('light');
                                onUpdateHafezHistory(item.id, {favorite: !item.favorite});
                              }}
                              aria-label="نشان‌گذاری"
                              className="h-8 w-8 rounded-lg inline-flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                            >
                              <Star
                                className={`h-3.5 w-3.5 ${
                                  item.favorite
                                    ? 'fill-[#9E6A1C] text-[#9E6A1C] dark:fill-[#E3BE7A] dark:text-[#E3BE7A]'
                                    : 'text-[#7A6F61]'
                                }`}
                              />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedHafezId(item.id);
                                setHafezPane('draw');
                                startEditHafez(item);
                              }}
                              aria-label="ویرایش"
                              className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-[#5C5347] dark:text-[#A4B3AE] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          {confirmDeleteHafezId === item.id ? (
                            <div className="flex items-center gap-1.5 text-[11px]">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteHafezHistory(item.id);
                                  if (selectedHafezId === item.id) setSelectedHafezId(null);
                                  setConfirmDeleteHafezId(null);
                                }}
                                className="min-h-[28px] px-2.5 rounded-lg bg-[#B84237] text-white font-bold cursor-pointer"
                              >
                                حذف
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteHafezId(null)}
                                className="min-h-[28px] px-2 rounded-lg bg-[#EFE8DC] dark:bg-[#22302C] cursor-pointer"
                              >
                                خیر
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteHafezId(item.id)}
                              aria-label="حذف"
                              className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-[#9E473C] dark:text-[#E1988E] hover:bg-[#F9ECE9] dark:hover:bg-[#311F1C] cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </aside>
          </div>
        </div>
      )}

      {/* ==================== TAB 3: AFFIRMATIONS & CALM TIPS ==================== */}
      {subTab === 'affirmations' && (
        <div className="space-y-5">
          {/* Calm Spotlight Quote */}
          {spotlightAffirmation && (
            <section className="rounded-3xl p-6 sm:p-8 bg-[#FAF6F0] dark:bg-[#16211E] border border-[#E4DACA] dark:border-[#2A3B37] text-center space-y-4">
              <p className="text-xs font-bold text-[#9E6A1C] dark:text-[#E3BE7A]">
                جمله‌ی لحظه‌ی تو · {spotlightAffirmation.category}
              </p>
              <p className="font-companion-literary text-xl sm:text-2xl text-[#1F2421] dark:text-[#F4EFE6] leading-relaxed max-w-2xl mx-auto">
                «{spotlightAffirmation.text}»
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setSpotlightIndex((i) => (i + 1) % Math.max(1, allAffirmations.length));
                  }}
                  className="min-h-[40px] px-4 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0F1715] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>جمله‌ی بعدی</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    onToggleFavAffirmation(spotlightAffirmation.id);
                  }}
                  className="min-h-[40px] px-3.5 rounded-xl bg-[#FFFDF9] dark:bg-[#1F2C28] border border-[#DFD5C5] dark:border-[#2C3C37] text-xs font-semibold text-[#5C5347] dark:text-[#D5DFDC] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Heart
                    className={`h-3.5 w-3.5 ${
                      state.favoriteAffirmationIds.includes(spotlightAffirmation.id)
                        ? 'fill-[#9E473C] text-[#9E473C]'
                        : ''
                    }`}
                  />
                  <span>
                    {state.favoriteAffirmationIds.includes(spotlightAffirmation.id)
                      ? 'ذخیره شد'
                      : 'علاقه‌مندی'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    shareInEitaa(`«${spotlightAffirmation.text}»\n— نوای دل · آرامش`);
                  }}
                  className="min-h-[40px] px-3.5 rounded-xl bg-[#FFFDF9] dark:bg-[#1F2C28] border border-[#DFD5C5] dark:border-[#2C3C37] text-xs font-semibold text-[#14635C] dark:text-[#78C6B7] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>ارسال</span>
                </button>
              </div>
            </section>
          )}

          {/* Clean Sub-Switch: Quotes vs Calm Tips */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex gap-1 p-1 rounded-xl bg-[#F2EBE0] dark:bg-[#1C2825]">
              <button
                type="button"
                onClick={() => setAffView('quotes')}
                className={`min-h-[40px] px-4 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  affView === 'quotes'
                    ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0F1715]'
                    : 'text-[#5C5347] dark:text-[#9EB0AA]'
                }`}
              >
                جملات دلگرم‌کننده ({toPersianDigits(allAffirmations.length)})
              </button>
              <button
                type="button"
                onClick={() => setAffView('tips')}
                className={`min-h-[40px] px-4 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  affView === 'tips'
                    ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0F1715]'
                    : 'text-[#5C5347] dark:text-[#9EB0AA]'
                }`}
              >
                دانستنی‌های آرام ({toPersianDigits(MENTAL_HEALTH_TIPS.length)})
              </button>
            </div>

            {affView === 'quotes' && (
              <button
                type="button"
                onClick={() => setShowAddAff((v) => !v)}
                className="min-h-[40px] px-4 rounded-xl bg-[#9E6A1C] dark:bg-[#E3BE7A] text-white dark:text-[#211708] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {showAddAff ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                <span>{showAddAff ? 'بستن فرم' : 'افزودن جمله‌ی شخصی'}</span>
              </button>
            )}
          </div>

          {affView === 'quotes' ? (
            <div className="space-y-4">
              {showAddAff && (
                <section className="sanctuary-surface rounded-3xl p-5 border border-[#E4DACA] dark:border-[#2A3B37] space-y-3">
                  <h2 className="text-sm font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                    یک جمله آرامش‌بخش برای خودت بنویس
                  </h2>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="flex-1 flex items-center gap-2">
                      <input
                        type="text"
                        value={newAffText}
                        onChange={(e) => setNewAffText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleAddAffirmation();
                        }}
                        placeholder="مثلاً: حتی قدم‌های کوچک هم مرا جلو می‌برند..."
                        className="flex-1 min-h-[44px] rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#111917] px-3.5 text-sm"
                      />
                      <VoiceInputButton
                        compact
                        onTranscript={(chunk) =>
                          setNewAffText((prev) => (prev.trim() ? `${prev.trim()} ${chunk}` : chunk))
                        }
                      />
                    </div>
                    <div className="flex gap-2">
                      <select
                        value={newAffCat}
                        onChange={(e) => setNewAffCat(e.target.value)}
                        aria-label="دسته جمله"
                        className="min-h-[44px] rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#111917] px-3 text-xs font-semibold"
                      >
                        {AFFIRMATION_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={handleAddAffirmation}
                        className="min-h-[44px] px-5 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0F1715] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Check className="h-4 w-4" />
                        <span>ثبت</span>
                      </button>
                    </div>
                  </div>
                </section>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                  {(
                    [
                      {id: 'all', label: `همه (${toPersianDigits(allAffirmations.length)})`},
                      {
                        id: 'fav',
                        label: `علاقه‌مندی (${toPersianDigits(state.favoriteAffirmationIds.length)})`,
                      },
                      {
                        id: 'custom',
                        label: `ساخته‌ی من (${toPersianDigits(state.customAffirmations.length)})`,
                      },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setAffFilter(f.id)}
                      className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer tabular-nums ${
                        affFilter === f.id
                          ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0F1715]'
                          : 'bg-[#F2EBE0] dark:bg-[#1C2825] text-[#5C5347] dark:text-[#A4B3AE]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <div className="relative sm:w-56">
                  <Search className="h-3.5 w-3.5 text-[#8A8072] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={affSearch}
                    onChange={(e) => setAffSearch(e.target.value)}
                    placeholder="جست‌وجو در جملات..."
                    className="w-full min-h-[38px] rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FFFDF9] dark:bg-[#141D1B] pr-8 pl-3 text-xs"
                  />
                </div>
              </div>

              {visibleAffirmations.length === 0 ? (
                <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA] text-center py-8 sanctuary-surface rounded-2xl">
                  جمله‌ای با این فیلتر پیدا نشد.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {visibleAffirmations.map((af) => {
                    const fav = state.favoriteAffirmationIds.includes(af.id);
                    const isEditing = editingAffId === af.id;
                    return (
                      <div
                        key={af.id}
                        className="sanctuary-surface rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3 border border-[#E8DFD0] dark:border-[#24322E]"
                      >
                        {isEditing ? (
                          <div className="space-y-2.5">
                            <textarea
                              rows={2}
                              value={editAffText}
                              onChange={(e) => setEditAffText(e.target.value)}
                              className="w-full rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#111917] p-2.5 text-sm resize-none"
                            />
                            <div className="flex items-center gap-2">
                              <select
                                value={editAffCat}
                                onChange={(e) => setEditAffCat(e.target.value)}
                                className="min-h-[36px] rounded-lg border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#111917] px-2 text-xs"
                              >
                                {AFFIRMATION_CATEGORIES.map((c) => (
                                  <option key={c} value={c}>
                                    {c}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                onClick={() => {
                                  if (!editAffText.trim()) return;
                                  onUpdateCustomAffirmation(af.id, {
                                    text: editAffText.trim(),
                                    category: editAffCat,
                                  });
                                  setEditingAffId(null);
                                }}
                                className="min-h-[36px] px-3.5 rounded-lg bg-[#14635C] text-white text-xs font-bold cursor-pointer"
                              >
                                ذخیره
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingAffId(null)}
                                className="h-9 w-9 rounded-lg inline-flex items-center justify-center bg-[#EFE8DC] dark:bg-[#22302C] cursor-pointer"
                                aria-label="انصراف"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        ) : (
                          <p className="font-companion-literary text-base leading-relaxed text-[#221F1A] dark:text-[#F4EFE6]">
                            {af.text}
                          </p>
                        )}

                        <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[#EFE8DC] dark:border-[#23322E]">
                          <span className="text-[11px] font-semibold text-[#7A6F61] dark:text-[#9EB0AA]">
                            {af.category}
                            {af.isCustom ? ' · شخصی' : ''}
                          </span>
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic('light');
                                onToggleFavAffirmation(af.id);
                              }}
                              aria-label="پسندیدن"
                              className="h-8 w-8 rounded-lg inline-flex items-center justify-center hover:bg-[#F2EBE0] dark:hover:bg-[#1E2A27] cursor-pointer"
                            >
                              <Heart
                                className={`h-4 w-4 ${
                                  fav ? 'fill-[#9E473C] text-[#9E473C]' : 'text-[#7A6F61]'
                                }`}
                              />
                            </button>
                            {af.isCustom && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingAffId(af.id);
                                    setEditAffText(af.text);
                                    setEditAffCat(af.category);
                                  }}
                                  aria-label="ویرایش جمله"
                                  className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-[#5C5347] dark:text-[#A4B3AE] hover:bg-[#F2EBE0] dark:hover:bg-[#1E2A27] cursor-pointer"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                {confirmDeleteAffId === af.id ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onDeleteCustomAffirmation(af.id);
                                      setConfirmDeleteAffId(null);
                                    }}
                                    className="min-h-[28px] px-2 rounded-lg bg-[#B84237] text-white text-[10px] font-bold cursor-pointer"
                                  >
                                    حذف؟
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteAffId(af.id)}
                                    aria-label="حذف"
                                    className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-[#9E473C] hover:bg-[#F9ECE9] dark:hover:bg-[#311F1C] cursor-pointer"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setTipFilter('all')}
                  className={`min-h-[34px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    tipFilter === 'all'
                      ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0F1715]'
                      : 'bg-[#F2EBE0] dark:bg-[#1C2825] text-[#5C5347] dark:text-[#A4B3AE]'
                  }`}
                >
                  همه دانستنی‌ها
                </button>
                <button
                  type="button"
                  onClick={() => setTipFilter('saved')}
                  className={`min-h-[34px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer tabular-nums ${
                    tipFilter === 'saved'
                      ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0F1715]'
                      : 'bg-[#F2EBE0] dark:bg-[#1C2825] text-[#5C5347] dark:text-[#A4B3AE]'
                  }`}
                >
                  ذخیره‌شده ({toPersianDigits(state.savedTipIds.length)})
                </button>
              </div>

              {visibleTips.length === 0 ? (
                <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA] py-8 text-center sanctuary-surface rounded-2xl">
                  هنوز دانستنی‌ای ذخیره نشده است.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {visibleTips.map((tip) => {
                    const saved = state.savedTipIds.includes(tip.id);
                    return (
                      <div
                        key={tip.id}
                        className="sanctuary-surface rounded-2xl p-5 space-y-2.5 border border-[#E8DFD0] dark:border-[#24322E]"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-[11px] font-semibold text-[#7A6F61] dark:text-[#9EB0AA]">
                              {tip.category} · {tip.readTime}
                            </p>
                            <h3 className="text-sm sm:text-base font-bold mt-1 text-[#221F1A] dark:text-[#F4EFE6]">
                              {tip.title}
                            </h3>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              triggerHaptic('light');
                              onToggleSavedTip(tip.id);
                            }}
                            aria-label="ذخیره دانستنی"
                            className="h-9 w-9 rounded-xl inline-flex items-center justify-center hover:bg-[#F2EBE0] dark:hover:bg-[#1E2A27] cursor-pointer shrink-0"
                          >
                            <Bookmark
                              className={`h-4 w-4 ${
                                saved
                                  ? 'fill-[#14635C] text-[#14635C] dark:fill-[#78C6B7] dark:text-[#78C6B7]'
                                  : 'text-[#7A6F61]'
                              }`}
                            />
                          </button>
                        </div>
                        <p className="text-xs sm:text-sm text-[#52605C] dark:text-[#B8C4C0] leading-relaxed">
                          {tip.summary}
                        </p>
                        <p className="text-xs font-semibold text-[#14635C] dark:text-[#78C6B7] pt-2 border-t border-[#EFE8DC] dark:border-[#24322E]">
                          تمرین کوتاه: {tip.practice}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <RelatedSectionsBar
        sectionKey={
          subTab === 'estekhareh'
            ? 'culture:estekhareh'
            : subTab === 'hafez'
              ? 'culture:hafez'
              : 'culture:affirmations'
        }
        onJump={onJump}
        showCulture={state.settings.modules.culture}
        showExperts={state.settings.modules.experts}
        showStories={state.settings.modules.stories}
      />
    </div>
  );
}
