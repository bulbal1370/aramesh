import {useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  Check,
  Clock,
  Compass,
  GraduationCap,
  Heart,
  History,
  Mail,
  Mic,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Share2,
  Sparkles,
  Square,
  Star,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {shareInEitaa, triggerHaptic} from '../lib/eitaaSdk';
import {
  ASSET_IMAGES,
  DAILY_COUPLETS,
  DEFAULT_AFFIRMATIONS,
  ESTEKHAREH_RECORDS,
  HAFEZ_POEMS,
  KONKOOR_7DAY_PLAN,
  MENTAL_HEALTH_TIPS,
  MOOD_OPTIONS,
} from '../data/content';
import {
  deleteVoiceMemory,
  listVoiceMemories,
  saveVoiceMemory,
  updateVoiceMemoryTitle,
} from '../lib/memoryAudioDb';
import {createId, formatPersianDateTime, toPersianDigits} from '../lib/storage';
import {RelatedSectionsBar} from './RelatedSectionsBar';
import type {
  AffirmationItem,
  AppState,
  EstekharehEntry,
  EstekharehOutcome,
  HafezFalEntry,
  MoodId,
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
  onUpdateFamilyMood: (memberId: string, mood: MoodId) => void;
  onAddEstekhareh: (entry: EstekharehEntry) => void;
  onUpdateEstekhareh: (id: string, patch: Partial<EstekharehEntry>) => void;
  onDeleteEstekhareh: (id: string) => void;
  onClearEstekharehHistory: () => void;
  onAddHafezHistory: (entry: HafezFalEntry) => void;
  onUpdateHafezHistory: (id: string, patch: Partial<HafezFalEntry>) => void;
  onDeleteHafezHistory: (id: string) => void;
  onClearHafezHistory: () => void;
  onToggleAnnouncementRead: (id: string) => void;
  onJump: (tab: NavTab, subTab?: string, preset?: string) => void;
}

const SANCTUARY_ANNOUNCEMENTS = [
  {
    id: 'msg_welcome',
    date: 'خوش‌آمدگویی',
    title: 'اینجا همه‌چیز آرام و بدون عجله است',
    body: 'تمام یادداشت‌ها، صداها، بازی‌های آرامش، تاریخچه استخاره‌ها و فال‌های تو خصوصی روی همین دستگاه ذخیره می‌شوند و بدون اینترنت هم همیشه در دسترس‌اند.',
  },
  {
    id: 'msg_games',
    date: 'تازه در آرامش',
    title: '۵ بازی آرامش ایرانی همسو با حال تو',
    body: 'نوازش گنجشک، آبیاری گیاه، برداشتن تخم‌مرغ، چیدن صبحانه‌ی دلخواه و حوض ماهی قرمز حالا با نمودار رشد و آزمون‌هایت همراه هستند.',
  },
  {
    id: 'msg_season',
    date: 'یادآور مهربانی',
    title: 'خبرها و فشارهای بیرون را محدود کن',
    body: 'اگر امروز خبرهای اقتصادی یا اجتماعی حالت را سنگین کرده، از تمرین حسی ۵-۴-۳-۲-۱ و تنفس باکس در بخش آرامش کمک بگیر.',
  },
];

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
} {
  if (level === 'بسیار خوب') {
    return {
      badge: 'bg-[#14635C] text-white dark:bg-[#78C6B7] dark:text-[#0E1816]',
      surface: 'bg-[#EDF5F3] dark:bg-[#142521] border-[#BFD9D2] dark:border-[#24443C]',
    };
  }
  if (level === 'خوب') {
    return {
      badge: 'bg-[#2C7A68] text-white dark:bg-[#82C9B7] dark:text-[#0E1816]',
      surface: 'bg-[#F0F7F4] dark:bg-[#162622] border-[#C9DDD6] dark:border-[#2A473E]',
    };
  }
  if (level === 'میانه') {
    return {
      badge: 'bg-[#9A6B26] text-white dark:bg-[#E2BD75] dark:text-[#211708]',
      surface: 'bg-[#FBF4E6] dark:bg-[#292013] border-[#E7D4AE] dark:border-[#4A3A20]',
    };
  }
  return {
    badge: 'bg-[#9E473C] text-white dark:bg-[#E39B90] dark:text-[#23100E]',
    surface: 'bg-[#F9ECE9] dark:bg-[#2B1A18] border-[#E4C2BC] dark:border-[#4A2B27]',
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
  onUpdateFamilyMood,
  onAddEstekhareh,
  onUpdateEstekhareh,
  onDeleteEstekhareh,
  onClearEstekharehHistory,
  onAddHafezHistory,
  onUpdateHafezHistory,
  onDeleteHafezHistory,
  onClearHafezHistory,
  onToggleAnnouncementRead,
  onJump,
}: CultureViewProps) {
  type SectionTabId = 'estekhareh' | 'hafez' | 'affirmations' | 'special' | 'konkoor' | 'messages';
  const validTabs: SectionTabId[] = [
    'estekhareh',
    'hafez',
    'affirmations',
    'special',
    'konkoor',
    'messages',
  ];

  // Estekhareh is intentionally first & default
  const [subTab, setSubTab] = useState<SectionTabId>(
    initialSubTab && validTabs.includes(initialSubTab as SectionTabId)
      ? (initialSubTab as SectionTabId)
      : 'estekhareh',
  );

  useEffect(() => {
    if (initialSubTab && validTabs.includes(initialSubTab as SectionTabId)) {
      setSubTab(initialSubTab as SectionTabId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSubTab]);

  // --- ESTEKHAREH STATE (Full CRUD + History) ---
  const [estPane, setEstPane] = useState<'draw' | 'history'>('draw');
  const [estIntention, setEstIntention] = useState('');
  const [estNoteDraft, setEstNoteDraft] = useState('');
  const [selectedEstId, setSelectedEstId] = useState<string | null>(
    state.estekharehHistory[0]?.id ?? null,
  );
  const [estSearch, setEstSearch] = useState('');
  const [estLevelFilter, setEstLevelFilter] = useState<'all' | 'fav' | EstekharehEntry['resultLevel']>('all');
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
  const [selectedHafezId, setSelectedHafezId] = useState<string | null>(hafezHistory[0]?.id ?? null);
  const [hafezLoading, setHafezLoading] = useState(false);
  const [hafezImgError, setHafezImgError] = useState(false);
  const [hafezSearch, setHafezSearch] = useState('');
  const [hafezFavOnly, setHafezFavOnly] = useState(false);
  const [editingHafezId, setEditingHafezId] = useState<string | null>(null);
  const [editHafezForm, setEditHafezForm] = useState<{intention: string; note: string}>({
    intention: '',
    note: '',
  });
  const [confirmDeleteHafezId, setConfirmDeleteHafezId] = useState<string | null>(null);
  const [confirmClearHafez, setConfirmClearHafez] = useState(false);

  // --- AFFIRMATIONS STATE (Full CRUD) ---
  const [newAffText, setNewAffText] = useState('');
  const [newAffCat, setNewAffCat] = useState('شخصی');
  const [affFilter, setAffFilter] = useState<'all' | 'fav' | 'custom'>('all');
  const [affSearch, setAffSearch] = useState('');
  const [editingAffId, setEditingAffId] = useState<string | null>(null);
  const [editAffText, setEditAffText] = useState('');
  const [editAffCat, setEditAffCat] = useState('شخصی');
  const [confirmDeleteAffId, setConfirmDeleteAffId] = useState<string | null>(null);
  const [tipFilter, setTipFilter] = useState<'all' | 'saved'>('all');

  // --- KONKOOR STATE ---
  const [konkoorDone, setKonkoorDone] = useState<number[]>([]);
  const [konkoorRole, setKonkoorRole] = useState<'student' | 'parent'>('student');

  // --- MESSAGES STATE ---
  const [msgFilter, setMsgFilter] = useState<'all' | 'unread'>('all');

  // --- VOICE MEMORIES STATE (IndexedDB Offline CRUD) ---
  const [memories, setMemories] = useState<
    Array<{id: string; title: string; url: string; createdAt: string}>
  >([]);
  const [memoryTitle, setMemoryTitle] = useState('');
  const [recording, setRecording] = useState(false);
  const [recError, setRecError] = useState<string | null>(null);
  const [recorderRef, setRecorderRef] = useState<MediaRecorder | null>(null);
  const [editingMemId, setEditingMemId] = useState<string | null>(null);
  const [editMemTitle, setEditMemTitle] = useState('');
  const [confirmDeleteMemId, setConfirmDeleteMemId] = useState<string | null>(null);
  const memoryUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    let active = true;
    void listVoiceMemories().then((rows) => {
      if (!active) return;
      const mapped = rows.map((row) => {
        const url = URL.createObjectURL(row.blob);
        memoryUrlsRef.current.push(url);
        return {id: row.id, title: row.title, url, createdAt: row.createdAt};
      });
      setMemories(mapped);
    });
    return () => {
      active = false;
      memoryUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
      memoryUrlsRef.current = [];
    };
  }, []);

  const dailyCouplet = useMemo(() => {
    const now = new Date();
    const dayIndex = Math.floor(
      Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000,
    );
    return DAILY_COUPLETS[Math.abs(dayIndex) % DAILY_COUPLETS.length];
  }, []);

  // Selected active records (stay synced if deleted)
  const activeEstEntry = useMemo(() => {
    if (!selectedEstId) return null;
    return state.estekharehHistory.find((e) => e.id === selectedEstId) || null;
  }, [selectedEstId, state.estekharehHistory]);

  const activeHafezEntry = useMemo(() => {
    if (!selectedHafezId) return null;
    return hafezHistory.find((h) => h.id === selectedHafezId) || null;
  }, [selectedHafezId, hafezHistory]);

  // Filtered Estekhareh History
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

  const estStats = useMemo(() => {
    const total = state.estekharehHistory.length;
    const fav = state.estekharehHistory.filter((e) => e.favorite).length;
    const good = state.estekharehHistory.filter(
      (e) => e.resultLevel === 'بسیار خوب' || e.resultLevel === 'خوب',
    ).length;
    return {total, fav, good};
  }, [state.estekharehHistory]);

  // Filtered Hafez History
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

  // Filtered Affirmations
  const allAffirmations = useMemo(
    () => [...state.customAffirmations, ...DEFAULT_AFFIRMATIONS],
    [state.customAffirmations],
  );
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

  const readIds = state.readAnnouncementIds || [];
  const unreadCount = SANCTUARY_ANNOUNCEMENTS.filter((a) => !readIds.includes(a.id)).length;
  const visibleAnnouncements = useMemo(() => {
    if (msgFilter === 'unread') {
      return SANCTUARY_ANNOUNCEMENTS.filter((m) => !readIds.includes(m.id));
    }
    return SANCTUARY_ANNOUNCEMENTS;
  }, [msgFilter, readIds]);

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
  };

  const handleToggleMemoryRecord = async () => {
    setRecError(null);
    if (recording && recorderRef) {
      recorderRef.stop();
      setRecording(false);
      setRecorderRef(null);
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setRecError('ضبط صدا در این مرورگر پشتیبانی نمی‌شود.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({audio: true});
      const rec = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      const pendingTitle = memoryTitle.trim();
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      rec.onstop = () => {
        const blob = new Blob(chunks, {type: 'audio/webm'});
        const url = URL.createObjectURL(blob);
        memoryUrlsRef.current.push(url);
        const createdAt = new Date().toISOString();
        const id = createId('mem');
        setMemories((prev) => {
          const title = pendingTitle || `خاطره ${toPersianDigits(prev.length + 1)}`;
          void saveVoiceMemory({id, title, blob, createdAt}).catch(() => {});
          return [{id, title, url, createdAt}, ...prev];
        });
        setMemoryTitle('');
        stream.getTracks().forEach((tr) => tr.stop());
      };
      rec.start();
      setRecorderRef(rec);
      setRecording(true);
    } catch {
      setRecError('دسترسی به میکروفون داده نشد.');
    }
  };

  const saveEditMemoryTitle = (id: string) => {
    const clean = editMemTitle.trim();
    if (!clean) return;
    setMemories((prev) => prev.map((m) => (m.id === id ? {...m, title: clean} : m)));
    void updateVoiceMemoryTitle(id, clean).catch(() => {});
    setEditingMemId(null);
    setEditMemTitle('');
  };

  // Helper: fill arabicSnippet/translation if older saved estekhareh lacks them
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

  // Tab definitions — Estekhareh strictly FIRST before Hafez
  const sectionTabs: Array<{
    id: SectionTabId;
    label: string;
    icon: typeof Compass;
  }> = [
    {id: 'estekhareh', label: 'استخاره', icon: Compass},
    {id: 'hafez', label: 'فال حافظ', icon: BookOpen},
    {id: 'affirmations', label: 'جملات و نکات', icon: Sparkles},
    {id: 'special', label: 'خانواده و خاطره', icon: Users},
    ...(state.settings.modules.konkoor
      ? [{id: 'konkoor' as const, label: 'کنکور و امتحان', icon: GraduationCap}]
      : []),
    {
      id: 'messages',
      label: unreadCount > 0 ? `پیام‌ها (${toPersianDigits(unreadCount)})` : 'پیام‌ها',
      icon: Mail,
    },
  ];

  const activeHeader = (() => {
    switch (subTab) {
      case 'estekhareh':
        return {
          title: 'استخاره با قرآن کریم',
          desc: 'تأمل معنوی با ثبت نیت، وضعیت تصمیم، یادداشت شخصی و تاریخچه کامل با زمان انجام.',
        };
      case 'hafez':
        return {
          title: 'فال حافظ و شعر روز',
          desc: 'غزل‌های دیوان حافظ همراه با یادداشت درونی و آرشیو زمان‌بندی‌شده‌ی فال‌های تو.',
        };
      case 'affirmations':
        return {
          title: 'جملات مثبت و دانستنی‌ها',
          desc: 'مدیریت کامل جملات دلگرم‌کننده شخصی و نکات کاربردی سلامت روان.',
        };
      case 'special':
        return {
          title: 'خانواده و آلبوم خاطرات صوتی',
          desc: 'ضبط و نام‌گذاری خاطرات صوتی با زمان ثبت و مرور حال نزدیکان.',
        };
      case 'konkoor':
        return {
          title: 'همراه کنکور و امتحانات',
          desc: 'برنامه هفت‌روزه آرام برای دانش‌آموز و راهنمای حمایت کم‌تنش برای والدین.',
        };
      case 'messages':
        return {
          title: 'پیام‌های آرامش',
          desc: 'یادآوری‌ها و اطلاعیه‌های کوتاه درون برنامه.',
        };
    }
  })();

  return (
    <div className="space-y-4 sm:space-y-5 animate-enter">
      {/* Compact refined header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-1 px-1">
        <div>
          <h1 className="text-lg sm:text-2xl font-bold text-[#1F2421] dark:text-[#F4EFE6]">
            {activeHeader.title}
          </h1>
          <p className="hidden sm:block text-xs text-[#6E675C] dark:text-[#9EB0AA] mt-0.5 leading-relaxed">
            {activeHeader.desc}
          </p>
        </div>
        <p className="hidden lg:block text-[11px] font-semibold text-[#14635C] dark:text-[#78C6B7]">
          نوای دل
        </p>
      </div>

      {/* Single-row scrollable segmented navigation (Estekhareh before Hafez) */}
      <nav
        aria-label="بخش‌های نوای دل"
        className="flex items-center gap-1 p-1 rounded-2xl bg-[#F2EBE0] dark:bg-[#1C2825] overflow-x-auto no-scrollbar"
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
              className={`min-h-[42px] px-3 sm:px-3.5 rounded-xl text-xs sm:text-[13px] font-bold transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 flex-1 ${
                active
                  ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                  : 'text-[#5C5347] dark:text-[#A4B3AE] hover:text-[#221F1A] dark:hover:text-[#F4EFE6]'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </nav>

      {/* ==================== TAB 1: ESTEKHAREH (FIRST) ==================== */}
      {subTab === 'estekhareh' && (
        <div className="space-y-4">
          {/* Mobile pane toggle */}
          <div className="lg:hidden grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F2EBE0] dark:bg-[#1C2825]">
            <button
              type="button"
              onClick={() => setEstPane('draw')}
              className={`min-h-[40px] rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                estPane === 'draw'
                  ? 'bg-[#FFFDF9] dark:bg-[#141D1B] text-[#14635C] dark:text-[#78C6B7] shadow-xs'
                  : 'text-[#6E675C] dark:text-[#9EB0AA]'
              }`}
            >
              <Compass className="h-3.5 w-3.5" />
              <span>استخاره و نتیجه</span>
            </button>
            <button
              type="button"
              onClick={() => setEstPane('history')}
              className={`min-h-[40px] rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors tabular-nums ${
                estPane === 'history'
                  ? 'bg-[#FFFDF9] dark:bg-[#141D1B] text-[#14635C] dark:text-[#78C6B7] shadow-xs'
                  : 'text-[#6E675C] dark:text-[#9EB0AA]'
              }`}
            >
              <History className="h-3.5 w-3.5" />
              <span>تاریخچه ({toPersianDigits(state.estekharehHistory.length)})</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Primary Sacred Ritual Stage */}
            <div
              className={`lg:col-span-7 space-y-4 ${estPane !== 'draw' ? 'hidden lg:block' : 'block'}`}
            >
              <div className="sanctuary-surface rounded-3xl p-4 sm:p-6 space-y-4 border border-[#E4DACA] dark:border-[#2A3B37]">
                <div className="text-center pb-3 border-b border-[#EFE8DC] dark:border-[#23322E] space-y-1">
                  <p className="font-poetic text-lg sm:text-xl text-[#14635C] dark:text-[#78C6B7]">
                    بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
                  </p>
                  <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA]">
                    با آرامش، نیتت را بنویس و نتیجه را همراه با یادداشت در تاریخچه نگه دار.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={estIntention}
                    onChange={(e) => setEstIntention(e.target.value)}
                    placeholder="نیت یا موضوع (مثلاً: تصمیم کاری)"
                    className="min-h-[44px] rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#111917] px-3.5 text-sm text-[#221F1A] dark:text-[#F4EFE6] placeholder:text-[#8A8072] focus:outline-none focus:border-[#14635C] dark:focus:border-[#78C6B7]"
                  />
                  <input
                    type="text"
                    value={estNoteDraft}
                    onChange={(e) => setEstNoteDraft(e.target.value)}
                    placeholder="یادداشت اولیه (اختیاری)"
                    className="min-h-[44px] rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#111917] px-3.5 text-sm text-[#221F1A] dark:text-[#F4EFE6] placeholder:text-[#8A8072] focus:outline-none focus:border-[#14635C] dark:focus:border-[#78C6B7]"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleDrawEstekhareh}
                  className="w-full min-h-[48px] rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0F1917] text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-opacity hover:opacity-92"
                >
                  <Compass className="h-4 w-4" />
                  <span>{activeEstEntry ? 'استخاره جدید' : 'گرفتن استخاره'}</span>
                </button>
              </div>

              {/* Active Result Card */}
              {activeEstEntry ? (
                (() => {
                  const tone = getResultTone(activeEstEntry.resultLevel);
                  const enriched = enrichEst(activeEstEntry);
                  const isEditingThis = editingEstId === activeEstEntry.id;
                  return (
                    <article
                      className={`rounded-3xl p-4 sm:p-6 border space-y-4 transition-colors ${tone.surface}`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="space-y-0.5">
                          <p className="text-sm font-bold text-[#221F1A] dark:text-[#F4EFE6] tabular-nums">
                            {activeEstEntry.surah} · {activeEstEntry.ayah} · صفحه{' '}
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
                          نتیجه: {activeEstEntry.resultLevel}
                        </span>
                      </div>

                      {enriched.arabic && (
                        <div className="text-center py-3 border-y border-black/8 dark:border-white/10 space-y-2">
                          <p className="font-poetic text-xl sm:text-2xl leading-[1.9] text-[#17211F] dark:text-[#F4EFE6]">
                            {enriched.arabic}
                          </p>
                          {enriched.translation && (
                            <p className="text-xs sm:text-sm text-[#52605C] dark:text-[#C5CFCB]">
                              «{enriched.translation}»
                            </p>
                          )}
                        </div>
                      )}

                      <p className="text-sm text-[#221F1A] dark:text-[#EEF2F0] leading-relaxed font-medium">
                        {activeEstEntry.summary}
                      </p>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                        <div className="p-3.5 rounded-2xl bg-white/80 dark:bg-black/25 space-y-1">
                          <p className="font-bold text-[#14635C] dark:text-[#78C6B7]">
                            ازدواج و رابطه
                          </p>
                          <p className="text-[#52605C] dark:text-[#C2CECA] leading-relaxed">
                            {activeEstEntry.marriageAdvice}
                          </p>
                        </div>
                        <div className="p-3.5 rounded-2xl bg-white/80 dark:bg-black/25 space-y-1">
                          <p className="font-bold text-[#14635C] dark:text-[#78C6B7]">
                            کار و معامله
                          </p>
                          <p className="text-[#52605C] dark:text-[#C2CECA] leading-relaxed">
                            {activeEstEntry.transactionAdvice}
                          </p>
                        </div>
                      </div>

                      {/* Editable metadata & outcome tracking */}
                      {isEditingThis ? (
                        <div className="rounded-2xl bg-white/90 dark:bg-[#141D1B] p-4 space-y-3 border border-[#DFD5C5] dark:border-[#2A3B37]">
                          <div className="space-y-2">
                            <label className="text-[11px] font-bold text-[#5C5347] dark:text-[#A4B3AE] block">
                              نیت
                            </label>
                            <input
                              type="text"
                              value={editEstForm.intention}
                              onChange={(e) =>
                                setEditEstForm((f) => ({...f, intention: e.target.value}))
                              }
                              className="w-full min-h-[40px] rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#0F1715] px-3 text-sm"
                            />
                          </div>
                          <div className="space-y-2">
                            <label className="text-[11px] font-bold text-[#5C5347] dark:text-[#A4B3AE] block">
                              وضعیت تصمیم
                            </label>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                              {OUTCOME_KEYS.map((key) => (
                                <button
                                  key={key}
                                  type="button"
                                  onClick={() => setEditEstForm((f) => ({...f, outcome: key}))}
                                  className={`min-h-[36px] px-2 rounded-lg text-[11px] font-semibold cursor-pointer ${
                                    editEstForm.outcome === key
                                      ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                                      : 'bg-[#F2EBE0] dark:bg-[#1C2825] text-[#5C5347] dark:text-[#A4B3AE]'
                                  }`}
                                >
                                  {OUTCOME_LABELS[key]}
                                </button>
                              ))}
                            </div>
                          </div>
                          <div className="space-y-2">
                            <label className="text-[11px] font-bold text-[#5C5347] dark:text-[#A4B3AE] block">
                              یادداشت شخصی / نتیجه واقعی
                            </label>
                            <textarea
                              rows={2}
                              value={editEstForm.note}
                              onChange={(e) =>
                                setEditEstForm((f) => ({...f, note: e.target.value}))
                              }
                              placeholder="مثلاً: بعد از مشورت با خانواده تصمیم گرفتم..."
                              className="w-full rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#0F1715] p-3 text-sm resize-none"
                            />
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={saveEditEst}
                              className="min-h-[38px] px-4 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Check className="h-3.5 w-3.5" />
                              <span>ذخیره تغییرات</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingEstId(null)}
                              className="min-h-[38px] px-4 rounded-xl bg-[#EFE8DC] dark:bg-[#22302C] text-xs font-semibold cursor-pointer"
                            >
                              انصراف
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="rounded-2xl bg-white/75 dark:bg-black/20 p-3.5 text-xs space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-[#5C5347] dark:text-[#B4C3BD]">
                              نیت:{' '}
                              <strong className="text-[#221F1A] dark:text-[#F4EFE6]">
                                {activeEstEntry.intention || 'بدون عنوان'}
                              </strong>
                            </span>
                            <span className="font-semibold text-[#14635C] dark:text-[#78C6B7]">
                              {OUTCOME_LABELS[activeEstEntry.outcome || 'pending']}
                            </span>
                          </div>
                          {activeEstEntry.note && (
                            <p className="text-[#52605C] dark:text-[#C5CFCB] leading-relaxed">
                              یادداشت: {activeEstEntry.note}
                            </p>
                          )}
                        </div>
                      )}

                      {/* Action bar */}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic('light');
                            onUpdateEstekhareh(activeEstEntry.id, {
                              favorite: !activeEstEntry.favorite,
                            });
                          }}
                          className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                            activeEstEntry.favorite
                              ? 'bg-[#9A6B26] text-white dark:bg-[#DDB976] dark:text-[#1F1507]'
                              : 'bg-white/85 dark:bg-black/25 text-[#5C5347] dark:text-[#D5DFDC]'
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
                          className="min-h-[38px] px-3 rounded-xl bg-white/85 dark:bg-black/25 text-[#221F1A] dark:text-[#E4ECE9] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>ویرایش و یادداشت</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic('light');
                            shareInEitaa(
                              `استخاره با قرآن — ${activeEstEntry.surah} (${activeEstEntry.ayah})\nنتیجه: ${activeEstEntry.resultLevel}\n${enriched.translation ? `«${enriched.translation}»\n` : ''}${activeEstEntry.summary}${activeEstEntry.intention ? `\nنیت: ${activeEstEntry.intention}` : ''}`,
                            );
                          }}
                          className="min-h-[38px] px-3 rounded-xl bg-white/85 dark:bg-black/25 text-[#14635C] dark:text-[#78C6B7] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Share2 className="h-3.5 w-3.5" />
                          <span>ارسال در ایتا</span>
                        </button>
                      </div>
                    </article>
                  );
                })()
              ) : (
                <div className="sanctuary-surface rounded-3xl p-8 text-center space-y-2 border border-dashed border-[#DFD5C5] dark:border-[#2A3B37]">
                  <Compass className="h-7 w-7 mx-auto text-[#14635C]/70 dark:text-[#78C6B7]/70" />
                  <p className="text-sm font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                    آماده برای یک استخاره آرام
                  </p>
                  <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA] max-w-sm mx-auto leading-relaxed">
                    این بخش برای تأمل و یادآوری آرامش در مسیر انتخاب است؛ کنار مشورت با افراد امین تصمیم بگیر.
                  </p>
                </div>
              )}
            </div>

            {/* Full CRUD History Rail */}
            <aside
              className={`lg:col-span-5 sanctuary-surface rounded-3xl p-4 sm:p-5 space-y-3.5 border border-[#E4DACA] dark:border-[#2A3B37] ${estPane !== 'history' ? 'hidden lg:block' : 'block'}`}
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                    تاریخچه استخاره‌ها
                  </h2>
                  <p className="text-[11px] text-[#6E675C] dark:text-[#9EB0AA] tabular-nums mt-0.5">
                    کل: {toPersianDigits(estStats.total)} · نشان‌دار: {toPersianDigits(estStats.fav)}{' '}
                    · نیکو: {toPersianDigits(estStats.good)}
                  </p>
                </div>
                {state.estekharehHistory.length > 0 && !confirmClearEst && (
                  <button
                    type="button"
                    onClick={() => setConfirmClearEst(true)}
                    className="min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold text-[#9E473C] dark:text-[#E1988E] hover:bg-[#F6E8E5] dark:hover:bg-[#311F1C] cursor-pointer"
                  >
                    پاک‌سازی همه
                  </button>
                )}
              </div>

              {confirmClearEst && (
                <div className="rounded-xl bg-[#F9ECE9] dark:bg-[#2B1A18] p-3 flex items-center justify-between gap-2 text-xs">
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
                      انصراف
                    </button>
                  </div>
                </div>
              )}

              {/* Search & filters */}
              <div className="space-y-2">
                <div className="relative">
                  <Search className="h-4 w-4 text-[#8A8072] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={estSearch}
                    onChange={(e) => setEstSearch(e.target.value)}
                    placeholder="جست‌وجو در سوره، نیت یا یادداشت..."
                    className="w-full min-h-[40px] rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#111917] pr-9 pl-3 text-xs focus:outline-none focus:border-[#14635C]"
                  />
                </div>
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
                  {(
                    [
                      {id: 'all', label: 'همه'},
                      {id: 'fav', label: 'نشان‌دار'},
                      {id: 'بسیار خوب', label: 'بسیار خوب'},
                      {id: 'خوب', label: 'خوب'},
                      {id: 'میانه', label: 'میانه'},
                      {id: 'بد', label: 'بد'},
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setEstLevelFilter(f.id)}
                      className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                        estLevelFilter === f.id
                          ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                          : 'bg-[#F2EBE0] dark:bg-[#1C2825] text-[#5C5347] dark:text-[#A4B3AE]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredEstHistory.length === 0 ? (
                <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA] text-center py-6">
                  {state.estekharehHistory.length === 0
                    ? 'هنوز استخاره‌ای در تاریخچه ثبت نشده است.'
                    : 'موردی با این جست‌وجو یا فیلتر پیدا نشد.'}
                </p>
              ) : (
                <div className="space-y-2.5 max-h-[540px] overflow-y-auto pl-0.5">
                  {filteredEstHistory.map((item) => {
                    const isSelected = activeEstEntry?.id === item.id;
                    const isEditing = editingEstId === item.id;
                    const tone = getResultTone(item.resultLevel);
                    return (
                      <div
                        key={item.id}
                        className={`rounded-2xl p-3.5 border transition-colors space-y-2 ${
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
                          {item.note && (
                            <p className="text-[11px] text-[#6E675C] dark:text-[#9EB0AA] line-clamp-2">
                              {item.note}
                            </p>
                          )}
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[10.5px] text-[#7A6F61] dark:text-[#8E9E98] tabular-nums">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {formatPersianDateTime(item.createdAt)}
                            </span>
                            <span className="font-semibold text-[#14635C] dark:text-[#78C6B7]">
                              {OUTCOME_LABELS[item.outcome || 'pending']}
                            </span>
                          </div>
                        </button>

                        {isEditing && estPane === 'history' && (
                          <div className="rounded-xl bg-white dark:bg-[#0F1715] p-3 space-y-2 border border-[#DFD5C5] dark:border-[#2A3B37]">
                            <input
                              type="text"
                              value={editEstForm.intention}
                              onChange={(e) =>
                                setEditEstForm((f) => ({...f, intention: e.target.value}))
                              }
                              placeholder="نیت"
                              className="w-full min-h-[36px] rounded-lg border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#141D1B] px-2.5 text-xs"
                            />
                            <select
                              value={editEstForm.outcome}
                              onChange={(e) =>
                                setEditEstForm((f) => ({
                                  ...f,
                                  outcome: e.target.value as EstekharehOutcome,
                                }))
                              }
                              className="w-full min-h-[36px] rounded-lg border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#141D1B] px-2.5 text-xs"
                            >
                              {OUTCOME_KEYS.map((k) => (
                                <option key={k} value={k}>
                                  {OUTCOME_LABELS[k]}
                                </option>
                              ))}
                            </select>
                            <textarea
                              rows={2}
                              value={editEstForm.note}
                              onChange={(e) =>
                                setEditEstForm((f) => ({...f, note: e.target.value}))
                              }
                              placeholder="یادداشت شخصی..."
                              className="w-full rounded-lg border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#141D1B] p-2 text-xs resize-none"
                            />
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                onClick={saveEditEst}
                                className="min-h-[32px] px-3 rounded-lg bg-[#14635C] text-white text-[11px] font-bold cursor-pointer"
                              >
                                ذخیره
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingEstId(null)}
                                className="min-h-[32px] px-3 rounded-lg bg-[#EFE8DC] dark:bg-[#22302C] text-[11px] font-semibold cursor-pointer"
                              >
                                انصراف
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Row CRUD controls */}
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
                                    ? 'fill-[#9A6B26] text-[#9A6B26] dark:fill-[#DDB976] dark:text-[#DDB976]'
                                    : 'text-[#7A6F61]'
                                }`}
                              />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                startEditEst(item);
                                if (window.innerWidth >= 1024) {
                                  setSelectedEstId(item.id);
                                }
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

      {/* ==================== TAB 2: HAFEZ FAL (Full CRUD + History) ==================== */}
      {subTab === 'hafez' && (
        <div className="space-y-4">
          {/* Slim Daily Couplet bar */}
          <div className="rounded-2xl px-4 py-3 bg-[#F9F2E7] dark:bg-[#231D15] border border-[#EADBC2] dark:border-[#423522] flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
            <p className="font-poetic text-base sm:text-lg text-[#221F1A] dark:text-[#F4EFE6]">
              «{dailyCouplet.verse}»
            </p>
            <span className="text-[11px] font-semibold text-[#9A6B26] dark:text-[#DDB976] whitespace-nowrap shrink-0">
              بیت روز · {dailyCouplet.poet}
            </span>
          </div>

          {/* Mobile pane toggle */}
          <div className="lg:hidden grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F2EBE0] dark:bg-[#1C2825]">
            <button
              type="button"
              onClick={() => setHafezPane('draw')}
              className={`min-h-[40px] rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                hafezPane === 'draw'
                  ? 'bg-[#FFFDF9] dark:bg-[#141D1B] text-[#8E445A] dark:text-[#E29EB2] shadow-xs'
                  : 'text-[#6E675C] dark:text-[#9EB0AA]'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>گرفتن فال</span>
            </button>
            <button
              type="button"
              onClick={() => setHafezPane('history')}
              className={`min-h-[40px] rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors tabular-nums ${
                hafezPane === 'history'
                  ? 'bg-[#FFFDF9] dark:bg-[#141D1B] text-[#8E445A] dark:text-[#E29EB2] shadow-xs'
                  : 'text-[#6E675C] dark:text-[#9EB0AA]'
              }`}
            >
              <History className="h-3.5 w-3.5" />
              <span>تاریخچه ({toPersianDigits(hafezHistory.length)})</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Primary Hafez Stage */}
            <div
              className={`lg:col-span-7 space-y-4 ${hafezPane !== 'draw' ? 'hidden lg:block' : 'block'}`}
            >
              <div className="relative rounded-3xl overflow-hidden min-h-[190px] sm:min-h-[210px] border border-[#E4DACA] dark:border-[#3A2E25]">
                {!hafezImgError ? (
                  <img
                    src={ASSET_IMAGES.hafez}
                    alt="دیوان حافظ در کنار چای گرم"
                    referrerPolicy="no-referrer"
                    onError={() => setHafezImgError(true)}
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                ) : (
                  <div className="absolute inset-0 bg-gradient-to-br from-[#6B4A34] to-[#281E17]" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/82 via-black/48 to-black/22" />
                <div className="relative h-full p-5 sm:p-6 flex flex-col justify-end gap-3 text-white">
                  <p className="font-poetic text-xl sm:text-2xl">نیت کن و دیوان حافظ را بگشا</p>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={hafezIntention}
                      onChange={(e) => setHafezIntention(e.target.value)}
                      placeholder="نیت تو (اختیاری)"
                      className="flex-1 min-h-[44px] rounded-xl bg-white/15 backdrop-blur-md border border-white/25 px-3.5 text-sm text-white placeholder:text-white/75 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void handleDrawHafez()}
                      className="min-h-[44px] px-6 rounded-xl bg-[#FAF6F0] text-[#532131] text-sm font-bold cursor-pointer hover:bg-white whitespace-nowrap"
                    >
                      {hafezLoading
                        ? 'در حال تأمل...'
                        : activeHafezEntry
                          ? 'فال جدید'
                          : 'گرفتن فال حافظ'}
                    </button>
                  </div>
                </div>
              </div>

              {activeHafezEntry ? (
                <article className="sanctuary-surface rounded-3xl p-4 sm:p-6 border border-[#E6DAC7] dark:border-[#3D2F27] space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-[#9A6B26] dark:text-[#DDB976]">
                        {activeHafezEntry.title}
                      </p>
                      <p className="text-[11px] text-[#6E675C] dark:text-[#9EB0AA] inline-flex items-center gap-1 tabular-nums mt-0.5">
                        <Clock className="h-3 w-3 shrink-0" />
                        <span>{formatPersianDateTime(activeHafezEntry.createdAt)}</span>
                      </p>
                    </div>
                    {activeHafezEntry.intention && (
                      <span className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-[#F9EBF0] dark:bg-[#2B1D23] text-[#8E445A] dark:text-[#E29EB2]">
                        نیت: {activeHafezEntry.intention}
                      </span>
                    )}
                  </div>

                  <div className="font-poetic text-xl sm:text-[1.65rem] leading-[2] text-[#1F2421] dark:text-[#F4EFE6] text-center py-4 border-y border-[#E9DFD0] dark:border-[#2E3834]">
                    <p>{activeHafezEntry.couplet1}</p>
                    <p>{activeHafezEntry.couplet2}</p>
                  </div>

                  <p className="text-sm text-[#4C5852] dark:text-[#C8D2CE] leading-relaxed">
                    {activeHafezEntry.reflection}
                  </p>
                  <p className="text-sm font-semibold text-[#1F2421] dark:text-[#F4EFE6]">
                    سؤال درونی: {activeHafezEntry.question}
                  </p>
                  <div className="rounded-2xl bg-[#EDF5F3] dark:bg-[#172823] p-3.5 text-xs text-[#14635C] dark:text-[#78C6B7] leading-relaxed">
                    <strong>گام کوچک امروز:</strong> {activeHafezEntry.microAction}
                  </div>

                  {editingHafezId === activeHafezEntry.id ? (
                    <div className="rounded-2xl bg-[#FAF6F0] dark:bg-[#141D1B] p-4 space-y-2.5 border border-[#DFD5C5] dark:border-[#2A3B37]">
                      <input
                        type="text"
                        value={editHafezForm.intention}
                        onChange={(e) =>
                          setEditHafezForm((f) => ({...f, intention: e.target.value}))
                        }
                        placeholder="نیت این فال"
                        className="w-full min-h-[40px] rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-white dark:bg-[#0F1715] px-3 text-sm"
                      />
                      <textarea
                        rows={2}
                        value={editHafezForm.note}
                        onChange={(e) => setEditHafezForm((f) => ({...f, note: e.target.value}))}
                        placeholder="برداشت یا حس شخصی‌ات از این غزل..."
                        className="w-full rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-white dark:bg-[#0F1715] p-3 text-sm resize-none"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={saveEditHafez}
                          className="min-h-[38px] px-4 rounded-xl bg-[#8E445A] dark:bg-[#E29EB2] text-white dark:text-[#231017] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>ذخیره</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingHafezId(null)}
                          className="min-h-[38px] px-4 rounded-xl bg-[#EFE8DC] dark:bg-[#22302C] text-xs font-semibold cursor-pointer"
                        >
                          انصراف
                        </button>
                      </div>
                    </div>
                  ) : (
                    activeHafezEntry.note && (
                      <p className="text-xs text-[#5C5347] dark:text-[#B4C3BD] bg-[#FAF6F0] dark:bg-[#141D1B] p-3 rounded-xl">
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
                      className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                        activeHafezEntry.favorite
                          ? 'bg-[#9A6B26] text-white dark:bg-[#DDB976] dark:text-[#1F1507]'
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
                      className="min-h-[38px] px-3 rounded-xl bg-[#F2EBE0] dark:bg-[#1E2A27] text-[#221F1A] dark:text-[#E4ECE9] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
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
                      className="min-h-[38px] px-3 rounded-xl bg-[#F9EBF0] dark:bg-[#2B1D23] text-[#8E445A] dark:text-[#E29EB2] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      <span>ارسال در ایتا</span>
                    </button>
                  </div>
                </article>
              ) : (
                <div className="sanctuary-surface rounded-3xl p-8 text-center space-y-2 border border-dashed border-[#DFD5C5] dark:border-[#2A3B37]">
                  <p className="font-poetic text-2xl text-[#9A6B26] dark:text-[#DDB976]">
                    «آنچه دل در سر دارد»
                  </p>
                  <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA] max-w-sm mx-auto leading-relaxed">
                    هر فال حافظی که بگیری به‌همراه تاریخ و ساعت دقیق در تاریخچه نگه داشته می‌شود تا بتوانی یادداشت‌هایت را کنار آن ثبت کنی.
                  </p>
                </div>
              )}
            </div>

            {/* Hafez History Rail (Full CRUD) */}
            <aside
              className={`lg:col-span-5 sanctuary-surface rounded-3xl p-4 sm:p-5 space-y-3.5 border border-[#E4DACA] dark:border-[#2A3B37] ${hafezPane !== 'history' ? 'hidden lg:block' : 'block'}`}
            >
              <div className="flex items-center justify-between gap-2">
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
                    className="min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold text-[#9E473C] dark:text-[#E1988E] hover:bg-[#F6E8E5] dark:hover:bg-[#311F1C] cursor-pointer"
                  >
                    پاک‌سازی همه
                  </button>
                )}
              </div>

              {confirmClearHafez && (
                <div className="rounded-xl bg-[#F9ECE9] dark:bg-[#2B1A18] p-3 flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#7A2D23] dark:text-[#F3C5BD]">
                    همه‌ی فال‌های ذخیره‌شده حذف شود؟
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
                      انصراف
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <div className="relative">
                  <Search className="h-4 w-4 text-[#8A8072] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={hafezSearch}
                    onChange={(e) => setHafezSearch(e.target.value)}
                    placeholder="جست‌وجو در غزل، نیت یا یادداشت..."
                    className="w-full min-h-[40px] rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#111917] pr-9 pl-3 text-xs focus:outline-none focus:border-[#8E445A]"
                  />
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setHafezFavOnly(false)}
                    className={`min-h-[32px] px-3 rounded-lg text-[11px] font-semibold cursor-pointer ${
                      !hafezFavOnly
                        ? 'bg-[#8E445A] dark:bg-[#E29EB2] text-white dark:text-[#231017]'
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
                        ? 'bg-[#9A6B26] dark:bg-[#DDB976] text-white dark:text-[#1F1507]'
                        : 'bg-[#F2EBE0] dark:bg-[#1C2825] text-[#5C5347] dark:text-[#A4B3AE]'
                    }`}
                  >
                    نشان‌دار
                  </button>
                </div>
              </div>

              {filteredHafezHistory.length === 0 ? (
                <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA] text-center py-6">
                  {hafezHistory.length === 0
                    ? 'هنوز فالی در تاریخچه ثبت نشده است.'
                    : 'موردی با این جست‌وجو پیدا نشد.'}
                </p>
              ) : (
                <div className="space-y-2.5 max-h-[540px] overflow-y-auto pl-0.5">
                  {filteredHafezHistory.map((item) => {
                    const isSelected = activeHafezEntry?.id === item.id;
                    const isEditing = editingHafezId === item.id;
                    return (
                      <div
                        key={item.id}
                        className={`rounded-2xl p-3.5 border space-y-2 transition-colors ${
                          isSelected
                            ? 'bg-[#F9EBF0] dark:bg-[#2B1D23] border-[#8E445A]/40'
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
                          <p className="text-xs font-bold text-[#9A6B26] dark:text-[#DDB976]">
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
                          {item.note && (
                            <p className="text-[11px] text-[#6E675C] dark:text-[#9EB0AA] line-clamp-2">
                              {item.note}
                            </p>
                          )}
                          <p className="text-[10.5px] text-[#7A6F61] dark:text-[#8E9E98] inline-flex items-center gap-1 tabular-nums pt-0.5">
                            <Clock className="h-3 w-3" />
                            <span>{formatPersianDateTime(item.createdAt)}</span>
                          </p>
                        </button>

                        {isEditing && hafezPane === 'history' && (
                          <div className="rounded-xl bg-white dark:bg-[#0F1715] p-3 space-y-2 border border-[#DFD5C5] dark:border-[#2A3B37]">
                            <input
                              type="text"
                              value={editHafezForm.intention}
                              onChange={(e) =>
                                setEditHafezForm((f) => ({...f, intention: e.target.value}))
                              }
                              placeholder="نیت"
                              className="w-full min-h-[36px] rounded-lg border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#141D1B] px-2.5 text-xs"
                            />
                            <textarea
                              rows={2}
                              value={editHafezForm.note}
                              onChange={(e) =>
                                setEditHafezForm((f) => ({...f, note: e.target.value}))
                              }
                              placeholder="یادداشت شخصی..."
                              className="w-full rounded-lg border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#141D1B] p-2 text-xs resize-none"
                            />
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                onClick={saveEditHafez}
                                className="min-h-[32px] px-3 rounded-lg bg-[#8E445A] text-white text-[11px] font-bold cursor-pointer"
                              >
                                ذخیره
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingHafezId(null)}
                                className="min-h-[32px] px-3 rounded-lg bg-[#EFE8DC] dark:bg-[#22302C] text-[11px] font-semibold cursor-pointer"
                              >
                                انصراف
                              </button>
                            </div>
                          </div>
                        )}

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
                                    ? 'fill-[#9A6B26] text-[#9A6B26] dark:fill-[#DDB976] dark:text-[#DDB976]'
                                    : 'text-[#7A6F61]'
                                }`}
                              />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                startEditHafez(item);
                                if (window.innerWidth >= 1024) {
                                  setSelectedHafezId(item.id);
                                }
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

      {/* ==================== TAB 3: AFFIRMATIONS & TIPS (Full CRUD) ==================== */}
      {subTab === 'affirmations' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 space-y-4">
            <div className="sanctuary-surface rounded-3xl p-4 sm:p-5 space-y-3 border border-[#E4DACA] dark:border-[#2A3B37]">
              <h2 className="text-sm sm:text-base font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                افزودن جمله دلگرم‌کننده شخصی
              </h2>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={newAffText}
                  onChange={(e) => setNewAffText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleAddAffirmation();
                  }}
                  placeholder="یک جمله آرامش‌بخش برای خودت بنویس..."
                  className="flex-1 min-h-[44px] rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#111917] px-3.5 text-sm"
                />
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
                    aria-label="افزودن جمله"
                    className="min-h-[44px] px-4 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                    <span className="hidden sm:inline text-xs">ثبت</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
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
                        ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                        : 'bg-[#F2EBE0] dark:bg-[#1C2825] text-[#5C5347] dark:text-[#A4B3AE]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <input
                type="search"
                value={affSearch}
                onChange={(e) => setAffSearch(e.target.value)}
                placeholder="جست‌وجو..."
                className="min-h-[36px] sm:w-44 rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FFFDF9] dark:bg-[#141D1B] px-3 text-xs"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {visibleAffirmations.map((af) => {
                const fav = state.favoriteAffirmationIds.includes(af.id);
                const isEditing = editingAffId === af.id;
                return (
                  <div
                    key={af.id}
                    className="sanctuary-surface rounded-2xl p-4 flex flex-col justify-between gap-3 border border-[#E8DFD0] dark:border-[#24322E]"
                  >
                    {isEditing ? (
                      <div className="space-y-2">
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
                            className="min-h-[34px] rounded-lg border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#111917] px-2 text-xs"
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
                            className="min-h-[34px] px-3 rounded-lg bg-[#14635C] text-white text-xs font-bold cursor-pointer"
                          >
                            ذخیره
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingAffId(null)}
                            className="h-8 w-8 rounded-lg inline-flex items-center justify-center bg-[#EFE8DC] dark:bg-[#22302C] cursor-pointer"
                            aria-label="انصراف"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm leading-relaxed text-[#221F1A] dark:text-[#F4EFE6]">
                        {af.text}
                      </p>
                    )}

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#EFE8DC] dark:border-[#23322E]">
                      <div className="min-w-0">
                        <span className="text-[11px] font-semibold text-[#6E675C] dark:text-[#9EB0AA]">
                          {af.category}
                        </span>
                        {af.createdAt && (
                          <p className="text-[10px] text-[#8A8072] tabular-nums truncate">
                            {formatPersianDateTime(af.createdAt)}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onToggleFavAffirmation(af.id)}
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
          </div>

          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm sm:text-base font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                دانستنی‌های کاربردی
              </h2>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => setTipFilter('all')}
                  className={`min-h-[30px] px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                    tipFilter === 'all'
                      ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                      : 'bg-[#F2EBE0] dark:bg-[#1C2825] text-[#5C5347] dark:text-[#A4B3AE]'
                  }`}
                >
                  همه
                </button>
                <button
                  type="button"
                  onClick={() => setTipFilter('saved')}
                  className={`min-h-[30px] px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer tabular-nums ${
                    tipFilter === 'saved'
                      ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                      : 'bg-[#F2EBE0] dark:bg-[#1C2825] text-[#5C5347] dark:text-[#A4B3AE]'
                  }`}
                >
                  ذخیره‌شده ({toPersianDigits(state.savedTipIds.length)})
                </button>
              </div>
            </div>
            {visibleTips.length === 0 ? (
              <p className="text-xs text-[#6E675C] py-4 text-center sanctuary-surface rounded-2xl">
                هنوز دانستنی‌ای ذخیره نشده است.
              </p>
            ) : (
              visibleTips.map((tip) => {
                const saved = state.savedTipIds.includes(tip.id);
                return (
                  <div
                    key={tip.id}
                    className="sanctuary-surface rounded-2xl p-4 space-y-2 border border-[#E8DFD0] dark:border-[#24322E]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] text-[#6E675C] dark:text-[#9EB0AA]">
                          {tip.category} · {tip.readTime}
                        </p>
                        <h3 className="text-sm font-bold mt-0.5 text-[#221F1A] dark:text-[#F4EFE6]">
                          {tip.title}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleSavedTip(tip.id)}
                        aria-label="ذخیره دانستنی"
                        className="p-2 cursor-pointer"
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
                    <p className="text-xs text-[#52605C] dark:text-[#9EB0AA] leading-relaxed">
                      {tip.summary}
                    </p>
                    <p className="text-xs text-[#14635C] dark:text-[#78C6B7]">
                      تمرین: {tip.practice}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ==================== TAB 4: FAMILY & VOICE MEMORIES (No settings toggles!) ==================== */}
      {subTab === 'special' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Offline Voice Memory Album with Full CRUD */}
          <div className="lg:col-span-7 sanctuary-surface rounded-3xl p-4 sm:p-6 space-y-4 border border-[#E4DACA] dark:border-[#2A3B37]">
            <div>
              <h2 className="text-base font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                آلبوم خاطرات صوتی ({toPersianDigits(memories.length)})
              </h2>
              <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA] mt-1 leading-relaxed">
                بدون نیاز به تایپ، خاطره‌ای را با صدای خودت ضبط کن، ویرایش کن و با زمان ثبت نگه دار. فایل‌ها کاملاً محلی روی دستگاه می‌مانند.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={memoryTitle}
                onChange={(e) => setMemoryTitle(e.target.value)}
                placeholder="عنوان کوتاه خاطره (اختیاری)"
                className="flex-1 min-h-[44px] rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#111917] px-3.5 text-sm"
              />
              <button
                type="button"
                onClick={() => void handleToggleMemoryRecord()}
                className={`min-h-[44px] px-5 inline-flex items-center justify-center gap-2 rounded-xl text-sm font-bold cursor-pointer ${
                  recording
                    ? 'bg-[#B84237] text-white'
                    : 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                }`}
              >
                {recording ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                <span>{recording ? 'توقف و ذخیره' : 'ضبط خاطره'}</span>
              </button>
            </div>
            {recError && <p className="text-xs text-[#B84237]">{recError}</p>}

            {memories.length === 0 ? (
              <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA] text-center py-6 rounded-2xl border border-dashed border-[#DFD5C5] dark:border-[#2A3B37]">
                هنوز خاطره‌ی صوتی ضبط نشده است.
              </p>
            ) : (
              <div className="space-y-3">
                {memories.map((mem) => (
                  <div
                    key={mem.id}
                    className="p-3.5 rounded-2xl bg-[#FAF6F0] dark:bg-[#141D1B] border border-[#E8DFD0] dark:border-[#24322E] space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      {editingMemId === mem.id ? (
                        <div className="flex-1 flex items-center gap-1.5">
                          <input
                            type="text"
                            value={editMemTitle}
                            onChange={(e) => setEditMemTitle(e.target.value)}
                            className="flex-1 min-h-[34px] rounded-lg border border-[#DFD5C5] dark:border-[#2A3B37] bg-white dark:bg-[#0F1715] px-2.5 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => saveEditMemoryTitle(mem.id)}
                            className="min-h-[34px] px-2.5 rounded-lg bg-[#14635C] text-white text-[11px] font-bold cursor-pointer"
                          >
                            ذخیره
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingMemId(null)}
                            className="h-8 w-8 rounded-lg inline-flex items-center justify-center bg-[#EFE8DC] dark:bg-[#22302C] cursor-pointer"
                            aria-label="انصراف"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#221F1A] dark:text-[#F4EFE6] truncate">
                            {mem.title}
                          </p>
                          <p className="text-[11px] text-[#7A6F61] dark:text-[#8E9E98] inline-flex items-center gap-1 tabular-nums mt-0.5">
                            <Clock className="h-3 w-3" />
                            <span>{formatPersianDateTime(mem.createdAt)}</span>
                          </p>
                        </div>
                      )}

                      {editingMemId !== mem.id && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMemId(mem.id);
                              setEditMemTitle(mem.title);
                            }}
                            aria-label="ویرایش عنوان خاطره"
                            className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-[#5C5347] dark:text-[#A4B3AE] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          {confirmDeleteMemId === mem.id ? (
                            <div className="flex items-center gap-1 text-[11px]">
                              <button
                                type="button"
                                onClick={() => {
                                  URL.revokeObjectURL(mem.url);
                                  setMemories((prev) => prev.filter((x) => x.id !== mem.id));
                                  void deleteVoiceMemory(mem.id).catch(() => {});
                                  setConfirmDeleteMemId(null);
                                }}
                                className="min-h-[28px] px-2 rounded-lg bg-[#B84237] text-white font-bold cursor-pointer"
                              >
                                حذف
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteMemId(null)}
                                className="min-h-[28px] px-2 rounded-lg bg-[#EFE8DC] dark:bg-[#22302C] cursor-pointer"
                              >
                                خیر
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteMemId(mem.id)}
                              aria-label="حذف خاطره"
                              className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-[#9E473C] hover:bg-[#F9ECE9] dark:hover:bg-[#311F1C] cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                    <audio controls src={mem.url} className="w-full h-9" />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Family Circle */}
          {state.settings.modules.family && (
            <div className="lg:col-span-5 sanctuary-surface rounded-3xl p-4 sm:p-6 space-y-4 border border-[#E4DACA] dark:border-[#2A3B37]">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                    حلقه حال خانواده
                  </h2>
                  <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA] mt-0.5">
                    ثبت آرام وضعیت روزانه نزدیکان
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onJump('manage', 'content')}
                  className="text-[11px] font-bold text-[#14635C] dark:text-[#78C6B7] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 mt-0.5"
                >
                  <span>مدیریت اعضا</span>
                  <ArrowLeft className="h-3 w-3" />
                </button>
              </div>
              <div className="space-y-2.5">
                {state.familyMembers.map((mem) => (
                  <div
                    key={mem.id}
                    className="p-3.5 rounded-2xl bg-[#FAF6F0] dark:bg-[#141D1B] border border-[#E8DFD0] dark:border-[#24322E] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                        {mem.name}{' '}
                        <span className="text-xs font-normal text-[#6E675C] dark:text-[#9EB0AA]">
                          ({mem.role})
                        </span>
                      </p>
                      {mem.updatedAt && (
                        <span className="text-[10px] text-[#8A8072] tabular-nums">
                          {formatPersianDateTime(mem.updatedAt)}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {MOOD_OPTIONS.slice(0, 4).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => onUpdateFamilyMood(mem.id, m.id)}
                          className={`min-h-[34px] px-2.5 rounded-lg text-[11px] cursor-pointer ${
                            mem.mood === m.id
                              ? `${m.softClass} ${m.textClass} font-bold`
                              : 'bg-white dark:bg-[#1D2825] text-[#6E675C] dark:text-[#A4B3AE]'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 5: KONKOOR & EXAMS ==================== */}
      {subTab === 'konkoor' && state.settings.modules.konkoor && (
        <div className="sanctuary-surface rounded-3xl p-4 sm:p-6 space-y-4 border border-[#E4DACA] dark:border-[#2A3B37]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <h2 className="text-base font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                همراه کنکور و امتحانات
              </h2>
              {konkoorRole === 'student' && (
                <p className="text-[11px] text-[#6E675C] dark:text-[#9EB0AA] tabular-nums">
                  تکمیل‌شده: {toPersianDigits(konkoorDone.length)} از{' '}
                  {toPersianDigits(KONKOOR_7DAY_PLAN.length)} روز
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex gap-1 p-1 rounded-xl bg-[#F2EBE0] dark:bg-[#1C2825]">
                <button
                  type="button"
                  onClick={() => setKonkoorRole('student')}
                  className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    konkoorRole === 'student'
                      ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                      : 'text-[#5C5347] dark:text-[#9EB0AA]'
                  }`}
                >
                  برای دانش‌آموز
                </button>
                <button
                  type="button"
                  onClick={() => setKonkoorRole('parent')}
                  className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    konkoorRole === 'parent'
                      ? 'bg-[#8E445A] dark:bg-[#E29EB2] text-white dark:text-[#231017]'
                      : 'text-[#5C5347] dark:text-[#9EB0AA]'
                  }`}
                >
                  برای والدین
                </button>
              </div>
              {konkoorRole === 'student' && konkoorDone.length > 0 && (
                <button
                  type="button"
                  onClick={() => setKonkoorDone([])}
                  className="min-h-[38px] px-3 rounded-xl bg-[#EFE8DC] dark:bg-[#22302C] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>شروع دوباره</span>
                </button>
              )}
            </div>
          </div>

          {konkoorRole === 'student' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {KONKOOR_7DAY_PLAN.map((d) => {
                const done = konkoorDone.includes(d.day);
                return (
                  <button
                    key={d.day}
                    type="button"
                    onClick={() =>
                      setKonkoorDone((prev) =>
                        prev.includes(d.day) ? prev.filter((x) => x !== d.day) : [...prev, d.day],
                      )
                    }
                    className={`text-right p-4 rounded-2xl border cursor-pointer transition-colors ${
                      done
                        ? 'bg-[#EDF5F3] dark:bg-[#172A25] border-[#14635C]/40'
                        : 'bg-[#FAF6F0] dark:bg-[#141D1B] border-[#E8DFD0] dark:border-[#24322E]'
                    }`}
                  >
                    <p className="text-xs font-bold text-[#14635C] dark:text-[#78C6B7]">
                      روز {toPersianDigits(d.day)} · {d.title}
                    </p>
                    <p
                      className={`text-xs mt-1.5 leading-relaxed ${
                        done
                          ? 'line-through opacity-70'
                          : 'text-[#52605C] dark:text-[#9EB0AA]'
                      }`}
                    >
                      {d.task}
                    </p>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[
                {
                  title: 'به‌جای «چقدر خوندی؟» بپرس «الان خسته نیستی؟»',
                  desc: 'پرسیدن مدام درباره ساعت مطالعه، اضطراب فرزندتان را بیشتر و تمرکزش را کمتر می‌کند.',
                },
                {
                  title: 'مقایسه با بقیه را کامل کنار بگذارید',
                  desc: 'گفتن درباره رتبه و تلاش فامیل یا دوستان، اعتمادبه‌نفس دانش‌آموز را می‌شکند.',
                },
                {
                  title: 'استراحت و خواب را بخشی از درس خواندن بدانید',
                  desc: 'خواب کمتر از ۷ ساعت، حافظه و دقت سر جلسه را به‌شدت پایین می‌آورد.',
                },
                {
                  title: 'ارزش او را به نتیجه امتحان گره نزنید',
                  desc: 'این جمله آرامش عمیقی می‌دهد: «هر نتیجه‌ای بگیری، ما کنارت هستیم و دوستت داریم.»',
                },
                {
                  title: 'فضای خانه را آرام و بدون تنش نگه دارید',
                  desc: 'بحث‌های مالی یا خانوادگی را از ساعت مطالعه و شب امتحان دور نگه دارید.',
                },
              ].map((tip) => (
                <div
                  key={tip.title}
                  className="p-4 rounded-2xl bg-[#F9EBF0] dark:bg-[#2B1D23] space-y-1"
                >
                  <p className="text-xs font-bold text-[#532131] dark:text-[#F6DCE4]">
                    {tip.title}
                  </p>
                  <p className="text-xs text-[#76384B] dark:text-[#D9B1BE] leading-relaxed">
                    {tip.desc}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 6: MESSAGES ==================== */}
      {subTab === 'messages' && (
        <div className="sanctuary-surface rounded-3xl p-4 sm:p-6 space-y-4 border border-[#E4DACA] dark:border-[#2A3B37]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                پیام‌های آرامش
              </h2>
              <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA] mt-0.5 tabular-nums">
                خوانده‌نشده: {toPersianDigits(unreadCount)} از{' '}
                {toPersianDigits(SANCTUARY_ANNOUNCEMENTS.length)}
              </p>
            </div>
            <div className="inline-flex gap-1 p-1 rounded-xl bg-[#F2EBE0] dark:bg-[#1C2825]">
              <button
                type="button"
                onClick={() => setMsgFilter('all')}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                  msgFilter === 'all'
                    ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                    : 'text-[#5C5347] dark:text-[#A4B3AE]'
                }`}
              >
                همه
              </button>
              <button
                type="button"
                onClick={() => setMsgFilter('unread')}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                  msgFilter === 'unread'
                    ? 'bg-[#8E445A] dark:bg-[#E29EB2] text-white dark:text-[#231017]'
                    : 'text-[#5C5347] dark:text-[#A4B3AE]'
                }`}
              >
                خوانده‌نشده
              </button>
            </div>
          </div>

          {visibleAnnouncements.length === 0 ? (
            <p className="text-xs text-[#6E675C] text-center py-6">
              همه‌ی پیام‌ها را خوانده‌ای.
            </p>
          ) : (
            <div className="space-y-3">
              {visibleAnnouncements.map((msg) => {
                const isRead = readIds.includes(msg.id);
                return (
                  <div
                    key={msg.id}
                    className={`rounded-2xl p-4 border space-y-1.5 transition-colors ${
                      isRead
                        ? 'bg-[#FAF6F0] dark:bg-[#141D1B] border-[#E8DFD0] dark:border-[#24322E]'
                        : 'bg-[#F9EBF0] dark:bg-[#2B1D23] border-[#EBCBD6] dark:border-[#4B2F3B]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-semibold text-[#8E445A] dark:text-[#E29EB2]">
                          {msg.date}
                          {!isRead ? ' · جدید' : ''}
                        </p>
                        <h3 className="text-sm font-bold text-[#221F1A] dark:text-[#F4EFE6] mt-0.5">
                          {msg.title}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleAnnouncementRead(msg.id)}
                        className={`min-h-[32px] px-3 rounded-lg text-[11px] font-bold cursor-pointer shrink-0 ${
                          isRead
                            ? 'bg-[#EFE8DC] dark:bg-[#22302C] text-[#5C5347] dark:text-[#A4B3AE]'
                            : 'bg-[#8E445A] dark:bg-[#E29EB2] text-white dark:text-[#231017]'
                        }`}
                      >
                        {isRead ? 'خوانده‌نشده' : 'خواندم'}
                      </button>
                    </div>
                    <p className="text-xs sm:text-sm text-[#52605C] dark:text-[#C5CFCB] leading-relaxed">
                      {msg.body}
                    </p>
                  </div>
                );
              })}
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
              : subTab === 'affirmations'
                ? 'culture:affirmations'
                : subTab === 'special'
                  ? 'culture:family'
                  : subTab === 'konkoor'
                    ? 'culture:konkoor'
                    : 'culture:messages'
        }
        onJump={onJump}
        showCulture={state.settings.modules.culture}
        showExperts={state.settings.modules.experts}
        showStories={state.settings.modules.stories}
      />
    </div>
  );
}
