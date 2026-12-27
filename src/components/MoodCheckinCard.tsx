import {useEffect, useMemo, useState} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  CloudRain,
  CloudSun,
  Edit3,
  History,
  MapPin,
  Plus,
  RotateCcw,
  Settings2,
  Sun,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import {triggerHaptic} from '../lib/eitaaSdk';
import {
  formatExactPersianTimestamp,
  formatShortPersianTime,
  getMoodCategoryById,
  getMoodIconComponent,
  getMoodToneClasses,
  getMoodValence,
  MOOD_BODY_SIGNALS,
  MOOD_ENERGY_OPTIONS,
  MOOD_ICON_OPTIONS,
  MOOD_INTENSITY_LABELS,
  MOOD_LOCATIONS,
  MOOD_NOTE_PROMPTS,
  MOOD_TONE_STYLES,
  MOOD_VALENCE_META,
  MOOD_VALENCE_ORDER,
  useMoodCatalog,
  type MoodCategoryItem,
  type MoodIconKey,
  type MoodToneId,
} from '../lib/moodStore';
import {createId, toPersianDigits} from '../lib/storage';
import type {
  MoodEnergy,
  MoodEntry,
  MoodId,
  MoodLogDetails,
  MoodValence,
  NavTab,
  TriggerTag,
} from '../types';
import {MoodLogTimeline} from './MoodLogTimeline';
import {VoiceInputButton} from './VoiceInputButton';

const MOOD_WHISPER: Record<MoodValence, string> = {
  good: 'روشن و آرام',
  neutral: 'معمولی و ساکت',
  bad: 'سنگین و نگران',
};

const MOOD_COMFORT_LINE: Record<MoodValence, string> = {
  good: 'این حسِ خوب را با یک نفسِ عمیق نگه دار؛ امروز سهمِ تو از آرامش روشن است.',
  neutral: 'هیچ اجباری به عالی بودن نیست؛ همین لحظه‌ی آرام و بی‌هیاهو هم ارزشمند است.',
  bad: 'همین که حالت را دیدی و پذیرفتی، قدم اول برای سبک شدن را برداشته‌ای. کنارت هستیم.',
};

const MOOD_DOT_COLOR: Record<MoodValence, string> = {
  good: 'bg-[#14635C] dark:bg-[#78C6B7]',
  neutral: 'bg-[#8D8375] dark:bg-[#9BA5A0]',
  bad: 'bg-[#8D4B55] dark:bg-[#D3949D]',
};

const MOOD_SANCTUARY_STYLE: Record<
  MoodValence,
  {
    icon: typeof Sun;
    cardIdle: string;
    cardActive: string;
    chipIdle: string;
    chipActive: string;
    labelIdle: string;
    subIdle: string;
  }
> = {
  good: {
    icon: Sun,
    cardIdle:
      'bg-[#FAF6F0] dark:bg-[#16211E] border-[#E4DACA] dark:border-[#2A3B37] hover:border-[#14635C]/55 dark:hover:border-[#78C6B7]/55 hover:bg-[#F3F8F5] dark:hover:bg-[#192824]',
    cardActive:
      'bg-[#14635C] dark:bg-[#78C6B7] border-[#14635C] dark:border-[#78C6B7] text-white dark:text-[#101716]',
    chipIdle: 'bg-[#E3F2EC] dark:bg-[#18312B] text-[#14635C] dark:text-[#78C6B7]',
    chipActive: 'bg-white/18 dark:bg-[#101716]/14 text-white dark:text-[#101716]',
    labelIdle: 'text-[#14635C] dark:text-[#78C6B7]',
    subIdle: 'text-[#6A6054] dark:text-[#96AAA4]',
  },
  neutral: {
    icon: CloudSun,
    cardIdle:
      'bg-[#FAF6F0] dark:bg-[#16211E] border-[#E4DACA] dark:border-[#2A3B37] hover:border-[#8D8375]/55 dark:hover:border-[#9EB0AA]/55 hover:bg-[#F4F0E9] dark:hover:bg-[#1C2422]',
    cardActive:
      'bg-[#5F584D] dark:bg-[#A6B1AC] border-[#5F584D] dark:border-[#A6B1AC] text-white dark:text-[#101716]',
    chipIdle: 'bg-[#EFE9DD] dark:bg-[#232D2B] text-[#5F584D] dark:text-[#C4CCC8]',
    chipActive: 'bg-white/18 dark:bg-[#101716]/14 text-white dark:text-[#101716]',
    labelIdle: 'text-[#4E473D] dark:text-[#D5DBD7]',
    subIdle: 'text-[#73695C] dark:text-[#96AAA4]',
  },
  bad: {
    icon: CloudRain,
    cardIdle:
      'bg-[#FAF6F0] dark:bg-[#16211E] border-[#E4DACA] dark:border-[#2A3B37] hover:border-[#8D4B55]/50 dark:hover:border-[#D3949D]/50 hover:bg-[#F7F1F0] dark:hover:bg-[#221D1F]',
    cardActive:
      'bg-[#8D4B55] dark:bg-[#D3949D] border-[#8D4B55] dark:border-[#D3949D] text-white dark:text-[#1D1214]',
    chipIdle: 'bg-[#F4EAE7] dark:bg-[#2C2022] text-[#8D4B55] dark:text-[#E0AAB1]',
    chipActive: 'bg-white/18 dark:bg-[#1D1214]/14 text-white dark:text-[#1D1214]',
    labelIdle: 'text-[#7E3F49] dark:text-[#E5B3BA]',
    subIdle: 'text-[#73695C] dark:text-[#A4989B]',
  },
};

interface MoodCheckinCardProps {
  moods: MoodEntry[];
  hidePrivateNotes: boolean;
  onLogMood: (mood: MoodId, trigger?: TriggerTag, note?: string, details?: MoodLogDetails) => void;
  onUpdateMood: (id: string, patch: Partial<Omit<MoodEntry, 'id'>>) => void;
  onDeleteMood: (id: string) => void;
  onJump: (tab: NavTab, subTab?: string, preset?: string) => void;
}

type CheckinMode = 'simple' | 'detailed';
type ManagerTab = 'categories' | 'triggers' | 'entries';
type WizardStep = 1 | 2 | 3;
type TimeMode = 'now' | 'custom';

const TONE_KEYS: MoodToneId[] = [
  'emerald',
  'teal',
  'gold',
  'amber',
  'indigo',
  'plum',
  'rose',
  'slate',
];

function getGreeting(): string {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return 'صبح بخیر';
  if (h >= 12 && h < 17) return 'ظهر و عصر بخیر';
  if (h >= 17 && h < 22) return 'غروب بخیر';
  return 'شب بخیر';
}

function toLocalDateInput(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function toLocalTimeInput(d: Date): string {
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function combineDateAndTime(dateStr: string, timeStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = timeStr.split(':').map(Number);
  const combined = new Date(y || 2025, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0);
  if (Number.isNaN(combined.getTime())) return new Date().toISOString();
  return combined.toISOString();
}

function defaultMoodIdForValence(valence: MoodValence, categories: MoodCategoryItem[]): MoodId {
  if (valence === 'good') {
    return categories.find((c) => c.id === 'good')?.id || categories.find((c) => c.valence === 'good')?.id || 'good';
  }
  if (valence === 'neutral') {
    return categories.find((c) => c.id === 'ordinary')?.id || categories.find((c) => c.valence === 'neutral')?.id || 'tired';
  }
  return categories.find((c) => c.id === 'sad')?.id || categories.find((c) => c.valence === 'bad')?.id || 'anxious';
}

export function MoodCheckinCard({
  moods,
  hidePrivateNotes,
  onLogMood,
  onUpdateMood,
  onDeleteMood,
  onJump,
}: MoodCheckinCardProps) {
  const {categories, triggers, saveCategories, resetCategories, saveTriggers, resetTriggers} =
    useMoodCatalog();

  // Mode switch: Simple (default, zero clutter) vs Detailed (3-step opt-in)
  const [mode, setMode] = useState<CheckinMode>('simple');
  const [showTimeline, setShowTimeline] = useState(false);

  // Live clock (ticks cleanly for exact timestamp awareness)
  const [nowTick, setNowTick] = useState<Date>(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNowTick(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Detailed 3-step wizard state
  const [step, setStep] = useState<WizardStep>(1);
  const [selectedValence, setSelectedValence] = useState<MoodValence | null>(null);
  const [selectedMood, setSelectedMood] = useState<MoodId | null>(null);
  const [secondaryMoods, setSecondaryMoods] = useState<MoodId[]>([]);
  const [intensity, setIntensity] = useState<1 | 2 | 3 | 4 | 5>(3);
  const [energy, setEnergy] = useState<MoodEnergy>('medium');
  const [selectedTriggers, setSelectedTriggers] = useState<TriggerTag[]>([]);
  const [customTriggerInput, setCustomTriggerInput] = useState('');
  const [bodySignals, setBodySignals] = useState<string[]>([]);
  const [location, setLocation] = useState<string>('');
  const [moodNote, setMoodNote] = useState('');
  const [timeMode, setTimeMode] = useState<TimeMode>('now');
  const [customDate, setCustomDate] = useState(() => toLocalDateInput(new Date()));
  const [customTime, setCustomTime] = useState(() => toLocalTimeInput(new Date()));

  // Track if user clicked "افزودن جزئیات" after a 1-tap simple save (updates instead of duplicating!)
  const [enrichingEntryId, setEnrichingEntryId] = useState<string | null>(null);

  // Track hovered mood card subtly
  const [, setHoveredValence] = useState<MoodValence | null>(null);

  // Quiet confirmation state
  const [lastSaved, setLastSaved] = useState<{
    moodId: MoodId;
    valence: MoodValence;
    occurredAt: string;
    label: string;
    wasSimple: boolean;
  } | null>(null);

  // Manager modal state
  const [manageOpen, setManageOpen] = useState(false);
  const [manageTab, setManageTab] = useState<ManagerTab>('categories');

  // Category CRUD state
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catLabel, setCatLabel] = useState('');
  const [catHint, setCatHint] = useState('');
  const [catValence, setCatValence] = useState<MoodValence>('good');
  const [catScore, setCatScore] = useState<1 | 2 | 3 | 4 | 5>(4);
  const [catTone, setCatTone] = useState<MoodToneId>('teal');
  const [catIcon, setCatIcon] = useState<MoodIconKey>('smile');
  const [confirmDeleteCatId, setConfirmDeleteCatId] = useState<string | null>(null);

  // Trigger CRUD state
  const [newTrigger, setNewTrigger] = useState('');
  const [editingTriggerIdx, setEditingTriggerIdx] = useState<number | null>(null);
  const [editingTriggerVal, setEditingTriggerVal] = useState('');

  // Entry CRUD state
  const [entryFilterValence, setEntryFilterValence] = useState<'all' | MoodValence>('all');
  const [entrySearch, setEntrySearch] = useState('');
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [editEntryMood, setEditEntryMood] = useState<MoodId>('calm');
  const [editEntryValence, setEditEntryValence] = useState<MoodValence>('good');
  const [editEntryIntensity, setEditEntryIntensity] = useState<1 | 2 | 3 | 4 | 5>(3);
  const [editEntryEnergy, setEditEntryEnergy] = useState<MoodEnergy>('medium');
  const [editEntryTrigger, setEditEntryTrigger] = useState<string>('');
  const [editEntryLocation, setEditEntryLocation] = useState<string>('');
  const [editEntryDate, setEditEntryDate] = useState(() => toLocalDateInput(new Date()));
  const [editEntryTime, setEditEntryTime] = useState(() => toLocalTimeInput(new Date()));
  const [editEntryNote, setEditEntryNote] = useState('');
  const [confirmDeleteEntryId, setConfirmDeleteEntryId] = useState<string | null>(null);

  useEffect(() => {
    if (!manageOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setManageOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [manageOpen]);

  const greeting = getGreeting();

  const todayCount = useMemo(() => {
    const now = new Date();
    return moods.filter((m) => {
      const d = new Date(m.createdAt);
      return (
        d.getFullYear() === now.getFullYear() &&
        d.getMonth() === now.getMonth() &&
        d.getDate() === now.getDate()
      );
    }).length;
  }, [moods]);

  const latestMood = moods[0];
  const latestLabel = latestMood
    ? getMoodCategoryById(latestMood.mood, categories)?.label || latestMood.mood
    : null;
  const latestValence = latestMood ? getMoodValence(latestMood, categories) : null;

  const valenceCategories = useMemo(
    () => (selectedValence ? categories.filter((c) => c.valence === selectedValence) : []),
    [categories, selectedValence],
  );

  const secondaryOptions = useMemo(() => {
    if (!selectedMood) return [];
    return [
      ...valenceCategories.filter((c) => c.id !== selectedMood),
      ...categories.filter((c) => c.valence !== selectedValence && c.id !== selectedMood),
    ].slice(0, 10);
  }, [categories, valenceCategories, selectedMood, selectedValence]);

  const orderedTriggers = useMemo(() => {
    if (!selectedValence) return triggers;
    const suggested = MOOD_VALENCE_META[selectedValence].suggestedTriggers;
    const suggestedFirst = suggested.filter((s) => triggers.includes(s));
    const suggestedExtra = suggested.filter((s) => !triggers.includes(s));
    const rest = triggers.filter((t) => !suggested.includes(t));
    return Array.from(new Set([...suggestedFirst, ...suggestedExtra, ...rest]));
  }, [selectedValence, triggers]);

  const selectedCat = selectedMood ? getMoodCategoryById(selectedMood, categories) : undefined;
  const valenceMeta = selectedValence ? MOOD_VALENCE_META[selectedValence] : null;

  const previewTimestampIso = useMemo(
    () => (timeMode === 'now' ? nowTick.toISOString() : combineDateAndTime(customDate, customTime)),
    [timeMode, nowTick, customDate, customTime],
  );

  const resetDetailed = () => {
    setStep(1);
    setSelectedValence(null);
    setSelectedMood(null);
    setSecondaryMoods([]);
    setIntensity(3);
    setEnergy('medium');
    setSelectedTriggers([]);
    setCustomTriggerInput('');
    setBodySignals([]);
    setLocation('');
    setMoodNote('');
    setTimeMode('now');
    setEnrichingEntryId(null);
    const fresh = new Date();
    setCustomDate(toLocalDateInput(fresh));
    setCustomTime(toLocalTimeInput(fresh));
  };

  const switchMode = (nextMode: CheckinMode) => {
    if (nextMode === mode) return;
    triggerHaptic('select');
    setMode(nextMode);
    if (nextMode === 'simple') {
      resetDetailed();
    } else {
      setLastSaved(null);
    }
  };

  // SIMPLE MODE: Instant 1-tap save with exact live timestamp!
  const handleSimpleQuickLog = (val: MoodValence) => {
    triggerHaptic('success');
    const savedAtIso = new Date().toISOString();
    const moodId = defaultMoodIdForValence(val, categories);
    const label = MOOD_VALENCE_META[val].label;

    onLogMood(moodId, undefined, undefined, {
      valence: val,
      intensity: val === 'neutral' ? 3 : 4,
      energy: val === 'good' ? 'high' : val === 'neutral' ? 'medium' : 'low',
      createdAt: savedAtIso,
      loggedAt: savedAtIso,
    });

    setLastSaved({
      moodId,
      valence: val,
      occurredAt: savedAtIso,
      label,
      wasSimple: true,
    });
  };

  // Transition cleanly from simple confirmation into detailed mode to enrich the just-saved log
  const handleEnrichLastSimple = () => {
    if (!lastSaved) return;
    triggerHaptic('select');
    const latestMatch = moods.find((m) => m.createdAt === lastSaved.occurredAt) || moods[0];
    setEnrichingEntryId(latestMatch?.id || null);
    setSelectedValence(lastSaved.valence);
    setSelectedMood(null);
    setIntensity(lastSaved.valence === 'neutral' ? 3 : 4);
    setEnergy(lastSaved.valence === 'good' ? 'high' : lastSaved.valence === 'neutral' ? 'medium' : 'low');
    const d = new Date(lastSaved.occurredAt);
    if (!Number.isNaN(d.getTime())) {
      setCustomDate(toLocalDateInput(d));
      setCustomTime(toLocalTimeInput(d));
      setTimeMode('custom');
    }
    setLastSaved(null);
    setMode('detailed');
    setStep(2);
  };

  // DETAILED MODE handlers
  const handleChooseDetailedValence = (val: MoodValence) => {
    triggerHaptic('select');
    setLastSaved(null);
    setEnrichingEntryId(null);
    setSelectedValence(val);
    setSelectedMood(null);
    setSecondaryMoods([]);
    setIntensity(val === 'neutral' ? 3 : 4);
    setEnergy(val === 'good' ? 'high' : val === 'neutral' ? 'medium' : 'low');
    setStep(2);
  };

  const handleToggleSecondary = (id: string) => {
    triggerHaptic('light');
    setSecondaryMoods((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const handleToggleTrigger = (tag: string) => {
    triggerHaptic('light');
    setSelectedTriggers((prev) =>
      prev.includes(tag) ? prev.filter((x) => x !== tag) : [...prev, tag],
    );
  };

  const handleAddInlineTrigger = () => {
    const t = customTriggerInput.trim();
    if (!t) return;
    triggerHaptic('light');
    if (!triggers.includes(t)) saveTriggers([...triggers, t]);
    if (!selectedTriggers.includes(t)) setSelectedTriggers((prev) => [...prev, t]);
    setCustomTriggerInput('');
  };

  const handleToggleBodySignal = (sig: string) => {
    triggerHaptic('light');
    setBodySignals((prev) =>
      prev.includes(sig) ? prev.filter((x) => x !== sig) : [...prev, sig],
    );
  };

  const handleApplyTimePreset = (preset: 'now' | '15m' | '1h' | 'morning' | 'lastnight') => {
    triggerHaptic('select');
    if (preset === 'now') {
      setTimeMode('now');
      return;
    }
    const target = new Date();
    if (preset === '15m') target.setMinutes(target.getMinutes() - 15);
    else if (preset === '1h') target.setHours(target.getHours() - 1);
    else if (preset === 'morning') target.setHours(8, 30, 0, 0);
    else if (preset === 'lastnight') {
      target.setDate(target.getDate() - 1);
      target.setHours(22, 30, 0, 0);
    }
    setCustomDate(toLocalDateInput(target));
    setCustomTime(toLocalTimeInput(target));
    setTimeMode('custom');
  };

  const handleCommitDetailed = () => {
    if (!selectedValence || !selectedMood) return;
    triggerHaptic('success');
    const savedAtIso = new Date().toISOString();
    const occurredAtIso =
      timeMode === 'now' ? savedAtIso : combineDateAndTime(customDate, customTime);
    const chosenLabel = getMoodCategoryById(selectedMood, categories)?.label || selectedMood;

    if (enrichingEntryId) {
      onUpdateMood(enrichingEntryId, {
        mood: selectedMood,
        valence: selectedValence,
        secondaryMoods: secondaryMoods.length > 0 ? secondaryMoods : undefined,
        intensity,
        energy,
        bodySignals: bodySignals.length > 0 ? bodySignals : undefined,
        location: location || undefined,
        trigger: selectedTriggers[0] || undefined,
        triggers: selectedTriggers.length > 0 ? selectedTriggers : undefined,
        note: moodNote.trim() || undefined,
        createdAt: occurredAtIso,
        loggedAt: savedAtIso,
      });
    } else {
      onLogMood(selectedMood, selectedTriggers[0] || undefined, moodNote.trim() || undefined, {
        valence: selectedValence,
        secondaryMoods: secondaryMoods.length > 0 ? secondaryMoods : undefined,
        intensity,
        energy,
        bodySignals: bodySignals.length > 0 ? bodySignals : undefined,
        location: location || undefined,
        triggers: selectedTriggers.length > 0 ? selectedTriggers : undefined,
        createdAt: occurredAtIso,
        loggedAt: savedAtIso,
      });
    }

    setLastSaved({
      moodId: selectedMood,
      valence: selectedValence,
      occurredAt: occurredAtIso,
      label: chosenLabel,
      wasSimple: false,
    });
    resetDetailed();
    setMode('simple');
  };

  const getCareSuggestion = (moodId?: string, valence?: MoodValence) => {
    if (moodId === 'anxious' || moodId === 'angry' || moodId === 'stressed') {
      return {cta: 'تنفس آرام', tab: 'calm' as NavTab, sub: 'breath'};
    }
    if (moodId === 'sad' || moodId === 'lonely' || moodId === 'disappointed') {
      return {cta: 'همدل هوشمند', tab: 'companion' as NavTab, sub: 'chat'};
    }
    if (moodId === 'tired' || moodId === 'numb') {
      return {cta: 'صدای باران', tab: 'calm' as NavTab, sub: 'sound'};
    }
    if (valence === 'bad') {
      return {cta: 'حوض ماهی', tab: 'calm' as NavTab, sub: 'focus'};
    }
    return {cta: 'ثبت شکرگزاری', tab: 'growth' as NavTab, sub: 'gratitude'};
  };

  // Category CRUD handlers
  const resetCatForm = () => {
    setEditingCatId(null);
    setCatLabel('');
    setCatHint('');
    setCatValence('good');
    setCatScore(4);
    setCatTone('teal');
    setCatIcon('smile');
  };

  const handleStartEditCat = (cat: MoodCategoryItem) => {
    setEditingCatId(cat.id);
    setCatLabel(cat.label);
    setCatHint(cat.hint);
    setCatValence(cat.valence);
    setCatScore(cat.score);
    setCatTone(cat.tone);
    setCatIcon(cat.icon);
  };

  const handleSaveCategory = () => {
    const label = catLabel.trim();
    if (!label) return;
    triggerHaptic('light');
    if (editingCatId) {
      saveCategories(
        categories.map((c) =>
          c.id === editingCatId
            ? {
                ...c,
                label,
                hint: catHint.trim(),
                valence: catValence,
                score: catScore,
                tone: catTone,
                icon: catIcon,
              }
            : c,
        ),
      );
    } else {
      saveCategories([
        ...categories,
        {
          id: createId('moodcat'),
          label,
          hint: catHint.trim() || 'دسته‌بندی شخصی',
          valence: catValence,
          score: catScore,
          tone: catTone,
          icon: catIcon,
          isDefault: false,
        },
      ]);
    }
    resetCatForm();
  };

  const handleDeleteCategory = (id: string) => {
    const target = categories.find((c) => c.id === id);
    if (!target) return;
    if (categories.filter((c) => c.valence === target.valence).length <= 1) return;
    triggerHaptic('warning');
    saveCategories(categories.filter((c) => c.id !== id));
    if (selectedMood === id) setSelectedMood(null);
    setConfirmDeleteCatId(null);
    if (editingCatId === id) resetCatForm();
  };

  // Trigger CRUD handlers
  const handleAddTrigger = () => {
    const t = newTrigger.trim();
    if (!t || triggers.includes(t)) return;
    triggerHaptic('light');
    saveTriggers([...triggers, t]);
    setNewTrigger('');
  };

  const handleSaveEditTrigger = (idx: number) => {
    const t = editingTriggerVal.trim();
    if (!t) return;
    const copy = [...triggers];
    copy[idx] = t;
    saveTriggers(Array.from(new Set(copy)));
    setEditingTriggerIdx(null);
    setEditingTriggerVal('');
  };

  const handleDeleteTrigger = (idx: number) => {
    triggerHaptic('soft');
    const removed = triggers[idx];
    saveTriggers(triggers.filter((_, i) => i !== idx));
    setSelectedTriggers((prev) => prev.filter((x) => x !== removed));
  };

  // Entry CRUD handlers
  const filteredEntries = useMemo(() => {
    const q = entrySearch.trim().toLowerCase();
    return moods.filter((m) => {
      if (entryFilterValence !== 'all' && getMoodValence(m, categories) !== entryFilterValence) {
        return false;
      }
      if (!q) return true;
      const lbl = getMoodCategoryById(m.mood, categories)?.label || m.mood;
      const trigStr = (m.triggers || (m.trigger ? [m.trigger] : [])).join(' ');
      return (
        lbl.toLowerCase().includes(q) ||
        trigStr.toLowerCase().includes(q) ||
        (m.location || '').toLowerCase().includes(q) ||
        (m.note || '').toLowerCase().includes(q)
      );
    });
  }, [moods, entryFilterValence, entrySearch, categories]);

  const handleStartEditEntry = (entry: MoodEntry) => {
    const d = new Date(entry.createdAt);
    setEditingEntryId(entry.id);
    setEditEntryMood(entry.mood);
    setEditEntryValence(getMoodValence(entry, categories));
    setEditEntryIntensity(entry.intensity || 3);
    setEditEntryEnergy(entry.energy || 'medium');
    setEditEntryTrigger(
      entry.triggers && entry.triggers.length > 0 ? entry.triggers[0] : entry.trigger || '',
    );
    setEditEntryLocation(entry.location || '');
    setEditEntryDate(Number.isNaN(d.getTime()) ? toLocalDateInput(new Date()) : toLocalDateInput(d));
    setEditEntryTime(Number.isNaN(d.getTime()) ? toLocalTimeInput(new Date()) : toLocalTimeInput(d));
    setEditEntryNote(entry.note || '');
    setManageTab('entries');
    setManageOpen(true);
  };

  const handleSaveEditEntry = () => {
    if (!editingEntryId) return;
    triggerHaptic('light');
    const cleanTrigger = editEntryTrigger.trim() || undefined;
    onUpdateMood(editingEntryId, {
      mood: editEntryMood,
      valence: editEntryValence,
      intensity: editEntryIntensity,
      energy: editEntryEnergy,
      trigger: cleanTrigger,
      triggers: cleanTrigger ? [cleanTrigger] : undefined,
      location: editEntryLocation || undefined,
      createdAt: combineDateAndTime(editEntryDate, editEntryTime),
      note: editEntryNote.trim() || undefined,
    });
    setEditingEntryId(null);
  };

  return (
    <section className="sanctuary-surface rounded-3xl p-4 sm:p-6 space-y-5">
      {/* Calm Header matching editorial sanctuary grammar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold text-[#14635C] dark:text-[#78C6B7] tabular-nums inline-flex items-center gap-1.5">
            <span>{greeting}</span>
            <span aria-hidden="true" className="opacity-45">·</span>
            <span>{formatShortPersianTime(nowTick.toISOString(), true)}</span>
          </p>
          <h2 className="font-companion-literary text-xl sm:text-2xl font-bold text-[var(--ink)]">
            الان حالت چطور است؟
          </h2>
        </div>

        {/* Matching Segmented Control (same grammar as AppDirectoryGrid filter tabs) */}
        <div
          role="tablist"
          aria-label="حالت ثبت حال"
          className="inline-flex items-center gap-1 p-1 rounded-2xl bg-[#F2EBE0] dark:bg-[#1C2825] self-start sm:self-auto w-full sm:w-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'simple'}
            onClick={() => switchMode('simple')}
            className={`flex-1 sm:flex-initial min-h-[40px] px-4 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
              mode === 'simple'
                ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink)]'
            }`}
          >
            ساده
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'detailed'}
            onClick={() => switchMode('detailed')}
            className={`flex-1 sm:flex-initial min-h-[40px] px-4 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
              mode === 'detailed'
                ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink)]'
            }`}
          >
            با جزئیات
          </button>
        </div>
      </div>

      {/* MODE 1: CALM SANCTUARY 1-TAP MOOD CARDS */}
      {mode === 'simple' && (
        <div className="space-y-4 animate-enter">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
            {MOOD_VALENCE_ORDER.map((val) => {
              const meta = MOOD_VALENCE_META[val];
              const isJustSaved = lastSaved?.valence === val && lastSaved?.wasSimple;
              const style = MOOD_SANCTUARY_STYLE[val];
              const MoodIcon = style.icon;
              return (
                <button
                  key={val}
                  type="button"
                  onMouseEnter={() => setHoveredValence(val)}
                  onMouseLeave={() => setHoveredValence(null)}
                  onFocus={() => setHoveredValence(val)}
                  onBlur={() => setHoveredValence(null)}
                  onClick={() => handleSimpleQuickLog(val)}
                  className={`group min-h-[72px] sm:min-h-[84px] px-4 py-3.5 rounded-2xl border transition-colors duration-150 flex items-center justify-between sm:justify-start gap-3.5 text-right cursor-pointer active:scale-[0.99] ${
                    isJustSaved ? style.cardActive : style.cardIdle
                  }`}
                >
                  <span
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors ${
                      isJustSaved ? style.chipActive : style.chipIdle
                    }`}
                  >
                    {isJustSaved ? (
                      <Check className="h-5 w-5" strokeWidth={2.2} />
                    ) : (
                      <MoodIcon className="h-5 w-5" strokeWidth={1.85} />
                    )}
                  </span>

                  <span className="min-w-0 flex-1 space-y-0.5">
                    <span
                      className={`block font-companion-literary text-base font-bold leading-snug ${
                        isJustSaved ? 'text-current' : style.labelIdle
                      }`}
                    >
                      {isJustSaved ? `${meta.label} · ثبت شد` : meta.label}
                    </span>
                    <span
                      className={`block text-xs ${
                        isJustSaved ? 'opacity-85' : style.subIdle
                      }`}
                    >
                      {MOOD_WHISPER[val]}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          {/* Serene In-Place Confirmation Row */}
          {lastSaved ? (
            <div className="rounded-2xl bg-[#FAF6F0] dark:bg-[#16211E] border border-[#E4DACA] dark:border-[#2A3B37] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 animate-enter">
              <div className="flex items-start sm:items-center gap-3 min-w-0">
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                    MOOD_SANCTUARY_STYLE[lastSaved.valence].chipIdle
                  }`}
                >
                  {(() => {
                    const SavedIcon = MOOD_SANCTUARY_STYLE[lastSaved.valence].icon;
                    return <SavedIcon className="h-5 w-5" strokeWidth={1.85} />;
                  })()}
                </span>
                <div className="space-y-0.5 min-w-0">
                  <p className="text-xs font-bold text-[#14635C] dark:text-[#78C6B7] inline-flex items-center gap-1.5 tabular-nums">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      «{lastSaved.label}» ثبت شد · ساعت {formatShortPersianTime(lastSaved.occurredAt, true)}
                    </span>
                  </p>
                  <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
                    {MOOD_COMFORT_LINE[lastSaved.valence]}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {lastSaved.wasSimple && (
                  <button
                    type="button"
                    onClick={handleEnrichLastSimple}
                    className="min-h-[40px] px-3.5 rounded-xl bg-[#F2EBE0] dark:bg-[#1E2B27] text-xs font-bold text-[var(--ink)] border border-[#E4DACA] dark:border-[#2A3B37] cursor-pointer whitespace-nowrap hover:border-[#14635C]/45 transition-colors"
                  >
                    افزودن جزئیات
                  </button>
                )}
                {(() => {
                  const sug = getCareSuggestion(lastSaved.moodId, lastSaved.valence);
                  return (
                    <button
                      type="button"
                      onClick={() => onJump(sug.tab, sug.sub)}
                      className="min-h-[40px] px-4 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap hover:opacity-95 transition-opacity"
                    >
                      <span>{sug.cta}</span>
                      <ArrowLeft className="h-3.5 w-3.5" />
                    </button>
                  );
                })()}
              </div>
            </div>
          ) : (
            <p className="text-xs text-[var(--ink-muted)]">
              با یک لمس، حال و ساعت دقیقِ همین لحظه ثبت می‌شود. برای توضیح بیشتر می‌توانی «با جزئیات» را بزنی.
            </p>
          )}
        </div>
      )}

      {/* MODE 2: OPT-IN 3-STEP DETAILED CHECK-IN */}
      {mode === 'detailed' && (
        <div className="relative z-10 space-y-4 animate-enter">
          {/* Sleek horizontal progress bar + step controls */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold">
                {(
                  [
                    {n: 1 as WizardStep, label: 'حس کلی'},
                    {n: 2 as WizardStep, label: 'جزئیات'},
                    {n: 3 as WizardStep, label: 'زمان و یادداشت'},
                  ]
                ).map((s) => {
                  const done = step > s.n;
                  const current = step === s.n;
                  const canJump =
                    s.n === 1 ||
                    (s.n === 2 && Boolean(selectedValence)) ||
                    (s.n === 3 && Boolean(selectedMood));
                  return (
                    <button
                      key={s.n}
                      type="button"
                      disabled={!canJump}
                      onClick={() => setStep(s.n)}
                      className={`min-h-[34px] px-3 rounded-xl inline-flex items-center gap-1.5 tabular-nums cursor-pointer disabled:cursor-default transition-all ${
                        current
                          ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0C1513] shadow-sm'
                          : done
                            ? 'bg-[#E3F2EC] dark:bg-[#172F27] text-[#14635C] dark:text-[#78C6B7]'
                            : 'bg-[#F2EBE0] dark:bg-[#1D2825] text-[#7A6F61] dark:text-[#8E9F99]'
                      }`}
                    >
                      {done ? <Check className="h-3 w-3" strokeWidth={2.5} /> : <span>{toPersianDigits(s.n)}</span>}
                      <span className="whitespace-nowrap">{s.label}</span>
                    </button>
                  );
                })}
              </div>

              {step > 1 && (
                <button
                  type="button"
                  onClick={() => setStep(step === 3 ? 2 : 1)}
                  className="min-h-[34px] px-2.5 text-xs font-bold text-[#6E675C] dark:text-[#9EB0AA] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                  <span>قبلی</span>
                </button>
              )}
            </div>

            <div className="h-1.5 w-full rounded-full bg-[#EAE2D6] dark:bg-[#1F2C28] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#14635C] dark:bg-[#78C6B7] transition-all duration-300"
                style={{width: `${(step / 3) * 100}%`}}
              />
            </div>
          </div>

          {/* Step 1 in Detailed mode: Calm Sanctuary Mood Cards */}
          {step === 1 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
              {MOOD_VALENCE_ORDER.map((val) => {
                const meta = MOOD_VALENCE_META[val];
                const style = MOOD_SANCTUARY_STYLE[val];
                const MoodIcon = style.icon;
                return (
                  <button
                    key={val}
                    type="button"
                    onMouseEnter={() => setHoveredValence(val)}
                    onMouseLeave={() => setHoveredValence(null)}
                    onClick={() => handleChooseDetailedValence(val)}
                    className={`min-h-[72px] sm:min-h-[84px] px-4 py-3.5 rounded-2xl border flex items-center gap-3.5 text-right cursor-pointer transition-colors duration-150 active:scale-[0.99] ${style.cardIdle}`}
                  >
                    <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${style.chipIdle}`}>
                      <MoodIcon className="h-5 w-5" strokeWidth={1.85} />
                    </span>
                    <span className="min-w-0 flex-1 space-y-0.5">
                      <span className={`block font-companion-literary text-base font-bold ${style.labelIdle}`}>
                        {meta.label}
                      </span>
                      <span className={`block text-xs ${style.subIdle}`}>
                        {MOOD_WHISPER[val]}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Step 2 in Detailed mode: Specific emotion + intensity + energy + triggers + body */}
          {step === 2 && selectedValence && valenceMeta && (
            <div
              className={`rounded-2xl border p-4 sm:p-5 space-y-5 animate-enter ${valenceMeta.surfaceClass} ${valenceMeta.borderClass}`}
            >
              <div className="space-y-2.5">
                <p className="text-sm font-extrabold text-[var(--ink)]">
                  {enrichingEntryId
                    ? `جزئیات بیشتری به حال «${valenceMeta.label}» اضافه کن`
                    : valenceMeta.promptTitle}
                </p>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {valenceCategories.map((cat) => {
                    const Icon = getMoodIconComponent(cat.icon);
                    const tone = getMoodToneClasses(cat.tone);
                    const active = selectedMood === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          triggerHaptic('select');
                          setSelectedMood(cat.id);
                          setSecondaryMoods((prev) => prev.filter((x) => x !== cat.id));
                        }}
                        className={`min-h-[60px] p-3 rounded-2xl border flex items-center gap-2.5 text-right cursor-pointer transition-colors ${
                          active
                            ? valenceMeta.activeClass
                            : 'bg-white/85 dark:bg-[#141F1C] border-[#E8E0D4] dark:border-[#263632] text-[var(--ink)]'
                        }`}
                      >
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                            active
                              ? 'bg-white/25 dark:bg-black/20'
                              : `${tone.softClass} ${tone.textClass}`
                          }`}
                        >
                          <Icon className="h-[18px] w-[18px]" strokeWidth={2} />
                        </span>
                        <span className="text-xs sm:text-sm font-extrabold truncate">
                          {cat.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {selectedMood && (
                <div className="space-y-4 pt-4 border-t border-black/8 dark:border-white/10 animate-enter">
                  {/* Tactile Growing-Bar Intensity + Battery-Style Energy */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-[var(--ink)]">شدت احساس</span>
                        <span className={`font-bold tabular-nums ${valenceMeta.textClass}`}>
                          {toPersianDigits(intensity)}/۵ · {MOOD_INTENSITY_LABELS[intensity]}
                        </span>
                      </div>
                      <div className="grid grid-cols-5 gap-1.5 items-end pt-1">
                        {([1, 2, 3, 4, 5] as const).map((lvl) => {
                          const filled = lvl <= intensity;
                          const barH =
                            lvl === 1
                              ? 'h-3'
                              : lvl === 2
                                ? 'h-4.5'
                                : lvl === 3
                                  ? 'h-6'
                                  : lvl === 4
                                    ? 'h-7.5'
                                    : 'h-9';
                          return (
                            <button
                              key={lvl}
                              type="button"
                              aria-label={`شدت ${toPersianDigits(lvl)} از ۵`}
                              aria-pressed={intensity === lvl}
                              onClick={() => {
                                triggerHaptic('light');
                                setIntensity(lvl);
                              }}
                              className={`min-h-[54px] rounded-2xl flex flex-col items-center justify-end gap-1 pb-2 cursor-pointer transition-all ${
                                intensity === lvl
                                  ? `${valenceMeta.activeClass} shadow-sm`
                                  : 'bg-white/85 dark:bg-[#141F1C] border border-black/6 dark:border-white/8 text-[var(--ink-secondary)]'
                              }`}
                            >
                              <span
                                className={`w-3 rounded-full transition-all ${barH} ${
                                  intensity === lvl
                                    ? 'bg-white/90 dark:bg-black/35'
                                    : filled
                                      ? 'bg-[#14635C]/70 dark:bg-[#78C6B7]/70'
                                      : 'bg-black/12 dark:bg-white/15'
                                }`}
                              />
                              <span className="text-[10px] font-extrabold tabular-nums">
                                {toPersianDigits(lvl)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <span className="block text-xs font-bold text-[var(--ink)]">انرژی بدن</span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {MOOD_ENERGY_OPTIONS.map((opt, idx) => {
                          const bars = idx + 1;
                          const active = energy === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              aria-pressed={active}
                              onClick={() => {
                                triggerHaptic('light');
                                setEnergy(opt.id);
                              }}
                              className={`min-h-[54px] px-2 rounded-2xl flex flex-col items-center justify-center gap-1.5 text-xs font-bold cursor-pointer transition-all ${
                                active
                                  ? `${valenceMeta.activeClass} shadow-sm`
                                  : 'bg-white/85 dark:bg-[#141F1C] border border-black/6 dark:border-white/8 text-[var(--ink-secondary)]'
                              }`}
                            >
                              <span className="flex items-end gap-0.5 h-3.5" aria-hidden="true">
                                {[1, 2, 3].map((b) => (
                                  <span
                                    key={b}
                                    className={`w-1.5 rounded-sm ${
                                      b === 1 ? 'h-1.5' : b === 2 ? 'h-2.5' : 'h-3.5'
                                    } ${
                                      b <= bars
                                        ? active
                                          ? 'bg-white dark:bg-black/45'
                                          : 'bg-[#14635C]/75 dark:bg-[#78C6B7]/75'
                                        : active
                                          ? 'bg-white/30'
                                          : 'bg-black/12 dark:bg-white/15'
                                    }`}
                                  />
                                ))}
                              </span>
                              <span>{opt.label.replace('انرژی ', '')}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Secondary Feelings */}
                  <div className="space-y-2">
                    <span className="block text-xs font-bold text-[var(--ink)]">
                      احساس‌های همراه (اختیاری، تا ۳ مورد)
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {secondaryOptions.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => handleToggleSecondary(cat.id)}
                          className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold cursor-pointer ${
                            secondaryMoods.includes(cat.id)
                              ? 'bg-[#221F1A] dark:bg-[#F4EFE6] text-white dark:text-[#121A18]'
                              : 'bg-white/85 dark:bg-[#141F1C] border border-black/6 dark:border-white/8 text-[var(--ink-secondary)]'
                          }`}
                        >
                          {cat.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Triggers */}
                  <div className="space-y-2">
                    <span className="block text-xs font-bold text-[var(--ink)]">
                      علت یا موقعیت (چندانتخابی)
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {orderedTriggers.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => handleToggleTrigger(tag)}
                          className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold cursor-pointer ${
                            selectedTriggers.includes(tag)
                              ? valenceMeta.activeClass
                              : 'bg-white/85 dark:bg-[#141F1C] border border-black/6 dark:border-white/8 text-[var(--ink-secondary)]'
                          }`}
                        >
                          {tag}
                        </button>
                      ))}
                    </div>
                    <div className="flex gap-2 pt-0.5 max-w-xs">
                      <input
                        type="text"
                        value={customTriggerInput}
                        onChange={(e) => setCustomTriggerInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddInlineTrigger();
                          }
                        }}
                        placeholder="علت دلخواه..."
                        className="flex-1 min-h-[38px] rounded-xl border border-[#DFD6C7] dark:border-[#2B3D38] bg-white dark:bg-[#101716] px-3 text-xs"
                      />
                      <button
                        type="button"
                        disabled={!customTriggerInput.trim()}
                        onClick={handleAddInlineTrigger}
                        className="min-h-[38px] px-3 rounded-xl bg-white dark:bg-[#182420] border border-[#DFD6C7] dark:border-[#2B3D38] text-xs font-bold text-[#14635C] dark:text-[#78C6B7] cursor-pointer disabled:opacity-40"
                      >
                        افزودن
                      </button>
                    </div>
                  </div>

                  {/* Body Signals */}
                  <div className="space-y-2">
                    <span className="block text-xs font-bold text-[var(--ink)]">
                      نشانه در بدن (اختیاری)
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {MOOD_BODY_SIGNALS.map((sig) => (
                        <button
                          key={sig}
                          type="button"
                          onClick={() => handleToggleBodySignal(sig)}
                          className={`min-h-[34px] px-2.5 rounded-xl text-[11px] font-semibold cursor-pointer ${
                            bodySignals.includes(sig)
                              ? 'bg-[#221F1A] dark:bg-[#F4EFE6] text-white dark:text-[#121A18]'
                              : 'bg-white/75 dark:bg-[#141F1C] border border-black/6 dark:border-white/8 text-[var(--ink-secondary)]'
                          }`}
                        >
                          {sig}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={handleCommitDetailed}
                      className="min-h-[46px] px-5 rounded-2xl border border-[#DFD6C7] dark:border-[#2A3B37] bg-white/90 dark:bg-[#141F1C] text-xs sm:text-sm font-bold text-[#14635C] dark:text-[#78C6B7] cursor-pointer whitespace-nowrap"
                    >
                      {enrichingEntryId ? 'ذخیره همین جزئیات' : 'ثبت همین الان'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setStep(3)}
                      className={`flex-1 min-h-[46px] px-5 rounded-2xl text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer ${valenceMeta.activeClass}`}
                    >
                      <span>ادامه: زمان دقیق و یادداشت</span>
                      <ArrowLeft className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Step 3 in Detailed mode: Exact timestamp, location, note & save */}
          {step === 3 && selectedValence && valenceMeta && selectedCat && (
            <div
              className={`rounded-2xl border p-4 sm:p-5 space-y-5 animate-enter ${valenceMeta.surfaceClass} ${valenceMeta.borderClass}`}
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-extrabold text-[var(--ink)]">
                    <CalendarClock className={`h-4 w-4 ${valenceMeta.textClass}`} />
                    <span>زمان دقیق رخداد</span>
                  </span>
                  <span className="text-[11px] font-bold text-[var(--ink-secondary)]">
                    {timeMode === 'now' ? 'زنده' : 'دلخواه'}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      {id: 'now', label: 'همین الان'},
                      {id: '15m', label: '۱۵ دقیقه پیش'},
                      {id: '1h', label: '۱ ساعت پیش'},
                      {id: 'morning', label: 'صبح امروز'},
                      {id: 'lastnight', label: 'دیشب'},
                    ] as const
                  ).map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleApplyTimePreset(preset.id)}
                      className={`min-h-[36px] px-3 rounded-xl text-xs font-bold cursor-pointer ${
                        preset.id === 'now' && timeMode === 'now'
                          ? valenceMeta.activeClass
                          : 'bg-white/85 dark:bg-[#141F1C] border border-black/6 dark:border-white/8 text-[var(--ink-secondary)]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                {timeMode === 'custom' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    <input
                      type="date"
                      dir="ltr"
                      value={customDate}
                      onChange={(e) => setCustomDate(e.target.value)}
                      className="w-full min-h-[42px] rounded-xl border border-[#DFD6C7] dark:border-[#2B3D38] bg-white dark:bg-[#101716] px-3 text-sm tabular-nums"
                    />
                    <input
                      type="time"
                      dir="ltr"
                      value={customTime}
                      onChange={(e) => setCustomTime(e.target.value)}
                      className="w-full min-h-[42px] rounded-xl border border-[#DFD6C7] dark:border-[#2B3D38] bg-white dark:bg-[#101716] px-3 text-sm tabular-nums"
                    />
                  </div>
                )}

                <p className="text-xs text-[var(--ink-secondary)] tabular-nums">
                  {formatExactPersianTimestamp(previewTimestampIso, timeMode === 'now')}
                </p>
              </div>

              <div className="space-y-2 pt-3 border-t border-black/8 dark:border-white/10">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--ink)]">
                  <MapPin className="h-3.5 w-3.5 opacity-75" />
                  <span>مکان (اختیاری)</span>
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {MOOD_LOCATIONS.map((loc) => (
                    <button
                      key={loc}
                      type="button"
                      onClick={() => setLocation(location === loc ? '' : loc)}
                      className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold cursor-pointer ${
                        location === loc
                          ? valenceMeta.activeClass
                          : 'bg-white/85 dark:bg-[#141F1C] border border-black/6 dark:border-white/8 text-[var(--ink-secondary)]'
                      }`}
                    >
                      {loc}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2 pt-3 border-t border-black/8 dark:border-white/10">
                <div className="flex items-center justify-between gap-2">
                  <span className="block text-xs font-bold text-[var(--ink)]">
                    یادداشت خصوصی (اختیاری)
                  </span>
                  <VoiceInputButton
                    onTranscript={(chunk) =>
                      setMoodNote((prev) => (prev ? `${prev} ${chunk}` : chunk))
                    }
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {MOOD_NOTE_PROMPTS[selectedValence].map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() =>
                        setMoodNote((prev) => (prev ? `${prev} ${prompt}` : prompt))
                      }
                      className="min-h-[32px] px-2.5 rounded-lg bg-white/75 dark:bg-[#141F1C] text-[11px] text-[#5C5347] dark:text-[#A9BCB6] border border-black/5 dark:border-white/8 cursor-pointer"
                    >
                      + {prompt}
                    </button>
                  ))}
                </div>
                <textarea
                  rows={2}
                  value={moodNote}
                  onChange={(e) => setMoodNote(e.target.value)}
                  placeholder="اگر دوست داری چیزی از این لحظه بنویسی..."
                  className="w-full rounded-2xl border border-[#DFD6C7] dark:border-[#2B3D38] bg-white dark:bg-[#101716] p-3 text-sm"
                />
              </div>

              {/* Crisp Live Ticket Summary */}
              <div className="rounded-2xl bg-[#FAF6F0] dark:bg-[#16211E] border border-[#E4DACA] dark:border-[#2A3B37] px-4 py-3 flex items-center gap-3">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    MOOD_SANCTUARY_STYLE[selectedValence].chipIdle
                  }`}
                >
                  {(() => {
                    const TicketIcon = MOOD_SANCTUARY_STYLE[selectedValence].icon;
                    return <TicketIcon className="h-4.5 w-4.5" strokeWidth={1.85} />;
                  })()}
                </span>
                <div className="min-w-0 flex-1 text-xs space-y-0.5">
                  <p className="font-extrabold text-[var(--ink)] truncate">
                    {selectedCat.label} · شدت {toPersianDigits(intensity)}/۵
                    {location ? ` · ${location}` : ''}
                  </p>
                  <p className="text-[11px] text-[var(--ink-muted)] truncate tabular-nums">
                    {formatExactPersianTimestamp(previewTimestampIso, timeMode === 'now')}
                    {selectedTriggers.length > 0 ? ` · ${selectedTriggers.slice(0, 2).join('، ')}` : ''}
                  </p>
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="min-h-[48px] px-5 rounded-2xl border border-[#DFD6C7] dark:border-[#2A3B37] bg-white/90 dark:bg-[#141F1C] text-xs font-bold text-[var(--ink-secondary)] cursor-pointer"
                >
                  ویرایش جزئیات
                </button>
                <button
                  type="button"
                  onClick={handleCommitDetailed}
                  className={`flex-1 min-h-[48px] px-6 rounded-2xl text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer shadow-sm ${valenceMeta.activeClass}`}
                >
                  <Check className="h-4 w-4" strokeWidth={2.5} />
                  <span>{enrichingEntryId ? 'به‌روزرسانی این ثبت' : 'ثبت دقیق حال من'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Whisper-Clean Footer with Real 7-Log Mood Dots Strip */}
      <div className="relative z-10 pt-3.5 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2.5 text-[var(--ink-muted)] tabular-nums min-w-0">
          {moods.length > 0 && (
            <div className="flex items-center gap-1 shrink-0" aria-label="آخرین حال‌های ثبت‌شده">
              {moods
                .slice(0, 7)
                .reverse()
                .map((m) => (
                  <span
                    key={m.id}
                    title={`${getMoodCategoryById(m.mood, categories)?.label || m.mood}`}
                    className={`h-2.5 w-2.5 rounded-full transition-transform hover:scale-125 ${
                      MOOD_DOT_COLOR[getMoodValence(m, categories)]
                    }`}
                  />
                ))}
            </div>
          )}
          <p className="truncate">
            {moods.length > 0 && latestLabel && latestValence ? (
              <>
                امروز {toPersianDigits(todayCount)} ثبت
                <span aria-hidden="true" className="mx-1.5 opacity-45">·</span>
                آخرین:{' '}
                <span className={`font-bold ${MOOD_VALENCE_META[latestValence].textClass}`}>
                  {latestLabel}
                </span>{' '}
                ({formatShortPersianTime(latestMood.createdAt, false)})
              </>
            ) : (
              'همه‌ی ثبت‌ها خصوصی و محرمانه ذخیره می‌شوند.'
            )}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {moods.length > 0 && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setShowTimeline((v) => !v);
              }}
              className="min-h-[36px] inline-flex items-center gap-1 font-bold text-[#14635C] dark:text-[#78C6B7] cursor-pointer whitespace-nowrap"
            >
              <Clock className="h-3.5 w-3.5" />
              <span>{showTimeline ? 'بستن سوابق' : `سوابق (${toPersianDigits(moods.length)})`}</span>
              {showTimeline ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setManageTab('categories');
              setManageOpen(true);
            }}
            className="min-h-[36px] inline-flex items-center gap-1 font-semibold text-[#6E675C] dark:text-[#9EB0AA] hover:text-[var(--ink)] cursor-pointer whitespace-nowrap"
          >
            <Settings2 className="h-3.5 w-3.5" />
            <span>تنظیم حال‌ها</span>
          </button>
        </div>
      </div>

      {/* Collapsible Full Log Timeline */}
      {showTimeline && (
        <div className="animate-enter">
          <MoodLogTimeline
            moods={moods}
            categories={categories}
            hidePrivateNotes={hidePrivateNotes}
            onEditEntry={handleStartEditEntry}
            onDeleteMood={onDeleteMood}
          />
        </div>
      )}

      {/* Full CRUD Management Modal */}
      {manageOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="مدیریت دسته‌بندی حال‌ها و سوابق"
          className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div
            aria-hidden="true"
            onClick={() => setManageOpen(false)}
            className="absolute inset-0 bg-[#0B1412]/55 backdrop-blur-xs"
          />

          <div
            dir="rtl"
            className="relative z-10 w-full sm:max-w-2xl max-h-[90vh] flex flex-col rounded-t-[28px] sm:rounded-3xl border border-[#DFD6C7] dark:border-[#273934] bg-[#FCF9F4] dark:bg-[#121D1A] shadow-2xl overflow-hidden pb-safe animate-enter"
          >
            <div className="flex items-center justify-between gap-3 px-5 pt-5 pb-3.5 border-b border-[#EAE2D6] dark:border-[#22322E]">
              <div>
                <h3 className="text-base font-extrabold text-[#1E1B16] dark:text-[#F4EFE6]">
                  مدیریت حال‌ها، علت‌ها و سوابق
                </h3>
                <p className="text-[11px] text-[#6E7D79] dark:text-[#96ABA5] mt-0.5">
                  شخصی‌سازی دسته‌های خوب، خنثی و بد و ویرایش زمان دقیق ثبت‌های گذشته
                </p>
              </div>
              <button
                type="button"
                onClick={() => setManageOpen(false)}
                aria-label="بستن"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F2EBE0] dark:bg-[#1C2A26] text-[#4C4438] dark:text-[#C4D3CE] cursor-pointer"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            <div className="px-5 pt-3.5 pb-2 flex flex-wrap gap-1.5 border-b border-[#EAE2D6]/70 dark:border-[#22322E]">
              {(
                [
                  {id: 'categories', label: `حال‌ها (${toPersianDigits(categories.length)})`, icon: Settings2},
                  {id: 'triggers', label: `علت‌ها (${toPersianDigits(triggers.length)})`, icon: Tag},
                  {id: 'entries', label: `سوابق (${toPersianDigits(moods.length)})`, icon: History},
                ] as const
              ).map((t) => {
                const Icon = t.icon;
                const active = manageTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setManageTab(t.id)}
                    className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer tabular-nums ${
                      active
                        ? 'bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1311]'
                        : 'bg-[#F2EBE0] dark:bg-[#1B2925] text-[#4C4438] dark:text-[#C4D3CE]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
              {manageTab === 'categories' && (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-[#DCE7E3] dark:border-[#243934] bg-[#F4F8F6] dark:bg-[#162420] p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-extrabold text-[#14534A] dark:text-[#78C6B7]">
                        {editingCatId ? 'ویرایش حال' : 'افزودن حال جدید'}
                      </p>
                      {editingCatId && (
                        <button
                          type="button"
                          onClick={resetCatForm}
                          className="text-[11px] font-bold text-[#6E7D79] cursor-pointer"
                        >
                          انصراف از ویرایش
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        value={catLabel}
                        onChange={(e) => setCatLabel(e.target.value)}
                        placeholder="نام حال (مثلاً: دلتنگ، مطمئن)"
                        className="w-full min-h-[42px] rounded-xl border border-[#DFD6C7] dark:border-[#2A3B36] bg-white dark:bg-[#0E1614] px-3 text-sm"
                      />
                      <input
                        type="text"
                        value={catHint}
                        onChange={(e) => setCatHint(e.target.value)}
                        placeholder="توضیح کوتاه (اختیاری)"
                        className="w-full min-h-[42px] rounded-xl border border-[#DFD6C7] dark:border-[#2A3B36] bg-white dark:bg-[#0E1614] px-3 text-sm"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <p className="text-[11px] font-bold text-[#5C5347] dark:text-[#A9BCB6]">
                        زیرمجموعه‌ی کدام حس کلی باشد؟
                      </p>
                      <div className="grid grid-cols-3 gap-1.5">
                        {MOOD_VALENCE_ORDER.map((v) => (
                          <button
                            key={v}
                            type="button"
                            onClick={() => {
                              setCatValence(v);
                              if (v === 'good' && catScore < 4) setCatScore(4);
                              if (v === 'neutral') setCatScore(3);
                              if (v === 'bad' && catScore > 2) setCatScore(2);
                            }}
                            className={`min-h-[38px] rounded-xl text-xs font-bold cursor-pointer ${
                              catValence === v
                                ? MOOD_VALENCE_META[v].activeClass
                                : 'bg-white dark:bg-[#101A17] border border-[#DFD6C7] dark:border-[#273834] text-[#5C5347] dark:text-[#9BB0AA]'
                            }`}
                          >
                            {MOOD_VALENCE_META[v].label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <p className="text-[11px] font-bold text-[#5C5347] dark:text-[#A9BCB6]">
                          امتیاز در نمودار:
                        </p>
                        <div className="flex gap-1.5">
                          {([1, 2, 3, 4, 5] as const).map((sc) => (
                            <button
                              key={sc}
                              type="button"
                              onClick={() => setCatScore(sc)}
                              className={`flex-1 min-h-[36px] rounded-xl text-xs font-bold tabular-nums cursor-pointer ${
                                catScore === sc
                                  ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0C1311]'
                                  : 'bg-white dark:bg-[#101A17] text-[#5C5347] dark:text-[#9BB0AA] border border-[#DFD6C7] dark:border-[#273834]'
                              }`}
                            >
                              {toPersianDigits(sc)}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <p className="text-[11px] font-bold text-[#5C5347] dark:text-[#A9BCB6]">
                          رنگ نمایش:
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {TONE_KEYS.map((tk) => (
                            <button
                              key={tk}
                              type="button"
                              onClick={() => setCatTone(tk)}
                              aria-label={MOOD_TONE_STYLES[tk].label}
                              className={`h-8 w-8 rounded-xl border-2 cursor-pointer ${
                                catTone === tk
                                  ? 'border-[#1E1B16] dark:border-white scale-110'
                                  : 'border-transparent'
                              }`}
                              style={{backgroundColor: MOOD_TONE_STYLES[tk].hex}}
                            />
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {MOOD_ICON_OPTIONS.map(({key, label, Icon}) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setCatIcon(key)}
                          aria-label={label}
                          className={`flex h-9 w-9 items-center justify-center rounded-xl border cursor-pointer ${
                            catIcon === key
                              ? 'bg-[#14635C] dark:bg-[#78C6B7] border-transparent text-white dark:text-[#0C1311]'
                              : 'bg-white dark:bg-[#101A17] border-[#DFD6C7] dark:border-[#273834] text-[#4C4438] dark:text-[#B9CBC5]'
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={handleSaveCategory}
                      disabled={!catLabel.trim()}
                      className="min-h-[42px] px-5 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0C1311] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                    >
                      {editingCatId ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                      <span>{editingCatId ? 'ذخیره تغییرات' : 'افزودن به لیست حال‌ها'}</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-[#4C4438] dark:text-[#C4D3CE]">
                      حال‌های گروه‌بندی‌شده
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('soft');
                        resetCategories();
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#9E6A1C] dark:text-[#E3BE7A] cursor-pointer"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>بازگردانی پیش‌فرض‌ها</span>
                    </button>
                  </div>

                  <div className="space-y-4">
                    {MOOD_VALENCE_ORDER.map((v) => {
                      const groupCats = categories.filter((c) => c.valence === v);
                      return (
                        <div key={v} className="space-y-2">
                          <p className={`text-xs font-extrabold ${MOOD_VALENCE_META[v].textClass}`}>
                            {MOOD_VALENCE_META[v].label} ({toPersianDigits(groupCats.length)})
                          </p>
                          <div className="space-y-1.5">
                            {groupCats.map((cat) => {
                              const Icon = getMoodIconComponent(cat.icon);
                              const tone = getMoodToneClasses(cat.tone);
                              return (
                                <div
                                  key={cat.id}
                                  className="flex items-center justify-between gap-2.5 rounded-2xl border border-[#E6DFD3] dark:border-[#243430] bg-white dark:bg-[#16221F] p-3"
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <span
                                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${tone.softClass} ${tone.textClass}`}
                                    >
                                      <Icon className="h-4 w-4" />
                                    </span>
                                    <div className="min-w-0">
                                      <p className="text-xs font-extrabold text-[#1E1B16] dark:text-[#F4EFE6] truncate">
                                        {cat.label}
                                      </p>
                                      <p className="text-[11px] text-[#7A6F61] dark:text-[#96ABA5] truncate">
                                        {cat.hint || 'بدون توضیح'}
                                      </p>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => handleStartEditCat(cat)}
                                      aria-label={`ویرایش ${cat.label}`}
                                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F2EBE0] dark:bg-[#202F2B] text-[#14534A] dark:text-[#78C6B7] cursor-pointer"
                                    >
                                      <Edit3 className="h-3.5 w-3.5" />
                                    </button>
                                    {confirmDeleteCatId === cat.id ? (
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteCategory(cat.id)}
                                        className="min-h-[32px] px-2.5 rounded-lg bg-[#B84237] text-white text-[10px] font-bold cursor-pointer"
                                      >
                                        تأیید
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        disabled={groupCats.length <= 1}
                                        onClick={() => setConfirmDeleteCatId(cat.id)}
                                        aria-label={`حذف ${cat.label}`}
                                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FCECE9] dark:bg-[#311F1C] text-[#9E382E] dark:text-[#E8A095] disabled:opacity-35 cursor-pointer"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {manageTab === 'triggers' && (
                <div className="space-y-4">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newTrigger}
                      onChange={(e) => setNewTrigger(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleAddTrigger();
                      }}
                      placeholder="علت یا موضوع جدید..."
                      className="flex-1 min-h-[44px] rounded-xl border border-[#DFD6C7] dark:border-[#2A3B36] bg-white dark:bg-[#0E1614] px-3.5 text-sm"
                    />
                    <button
                      type="button"
                      onClick={handleAddTrigger}
                      disabled={!newTrigger.trim()}
                      className="min-h-[44px] px-4 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0C1311] text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                    >
                      <Plus className="h-4 w-4" />
                      <span>افزودن</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-[#4C4438] dark:text-[#C4D3CE]">
                      علت‌های موجود
                    </p>
                    <button
                      type="button"
                      onClick={resetTriggers}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#9E6A1C] dark:text-[#E3BE7A] cursor-pointer"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>بازگردانی پیش‌فرض‌ها</span>
                    </button>
                  </div>

                  <div className="space-y-2">
                    {triggers.map((tag, idx) => (
                      <div
                        key={`${tag}-${idx}`}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[#E6DFD3] dark:border-[#243430] bg-white dark:bg-[#16221F] px-3 py-2"
                      >
                        {editingTriggerIdx === idx ? (
                          <div className="flex-1 flex items-center gap-2">
                            <input
                              type="text"
                              value={editingTriggerVal}
                              onChange={(e) => setEditingTriggerVal(e.target.value)}
                              className="flex-1 min-h-[36px] rounded-lg border border-[#14635C] bg-[#FAF6F0] dark:bg-[#0E1614] px-2.5 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveEditTrigger(idx)}
                              className="min-h-[36px] px-3 rounded-lg bg-[#14635C] text-white text-xs font-bold cursor-pointer"
                            >
                              ثبت
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingTriggerIdx(null)}
                              className="min-h-[36px] px-2.5 rounded-lg bg-[#F2EBE0] dark:bg-[#202F2B] text-xs cursor-pointer"
                            >
                              لغو
                            </button>
                          </div>
                        ) : (
                          <>
                            <span className="text-xs font-bold text-[#221F1A] dark:text-[#EEF2F0]">
                              {tag}
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingTriggerIdx(idx);
                                  setEditingTriggerVal(tag);
                                }}
                                aria-label={`ویرایش ${tag}`}
                                className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F2EBE0] dark:bg-[#202F2B] text-[#14534A] dark:text-[#78C6B7] cursor-pointer"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteTrigger(idx)}
                                aria-label={`حذف ${tag}`}
                                className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FCECE9] dark:bg-[#311F1C] text-[#9E382E] dark:text-[#E8A095] cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {manageTab === 'entries' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="search"
                      value={entrySearch}
                      onChange={(e) => setEntrySearch(e.target.value)}
                      placeholder="جستجو در توضیح، مکان یا علت..."
                      className="min-h-[42px] rounded-xl border border-[#DFD6C7] dark:border-[#2A3B36] bg-white dark:bg-[#0E1614] px-3 text-xs"
                    />
                    <select
                      value={entryFilterValence}
                      onChange={(e) => setEntryFilterValence(e.target.value as 'all' | MoodValence)}
                      className="min-h-[42px] rounded-xl border border-[#DFD6C7] dark:border-[#2A3B36] bg-white dark:bg-[#0E1614] px-3 text-xs font-semibold"
                    >
                      <option value="all">همه (خوب / خنثی / بد)</option>
                      {MOOD_VALENCE_ORDER.map((v) => (
                        <option key={v} value={v}>
                          {MOOD_VALENCE_META[v].label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {filteredEntries.length === 0 ? (
                    <p className="py-8 text-center text-xs text-[#6E7D79] dark:text-[#96ABA5]">
                      موردی برای نمایش پیدا نشد.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {filteredEntries.slice(0, 60).map((entry) => {
                        const cat = getMoodCategoryById(entry.mood, categories);
                        const val = getMoodValence(entry, categories);
                        const isEditing = editingEntryId === entry.id;
                        return (
                          <div
                            key={entry.id}
                            className="rounded-2xl border border-[#E6DFD3] dark:border-[#243430] bg-white dark:bg-[#16221F] p-3.5 space-y-2.5"
                          >
                            {isEditing ? (
                              <div className="space-y-2.5">
                                <div className="grid grid-cols-2 gap-2">
                                  <select
                                    value={editEntryValence}
                                    onChange={(e) => {
                                      const nextVal = e.target.value as MoodValence;
                                      setEditEntryValence(nextVal);
                                      const firstInGroup = categories.find(
                                        (c) => c.valence === nextVal,
                                      );
                                      if (firstInGroup) setEditEntryMood(firstInGroup.id);
                                    }}
                                    className="min-h-[40px] rounded-xl border border-[#DFD6C7] dark:border-[#2A3B36] bg-[#FAF6F0] dark:bg-[#0E1614] px-3 text-xs font-bold"
                                  >
                                    {MOOD_VALENCE_ORDER.map((v) => (
                                      <option key={v} value={v}>
                                        {MOOD_VALENCE_META[v].label}
                                      </option>
                                    ))}
                                  </select>
                                  <select
                                    value={editEntryMood}
                                    onChange={(e) => setEditEntryMood(e.target.value)}
                                    className="min-h-[40px] rounded-xl border border-[#14635C] bg-[#FAF6F0] dark:bg-[#0E1614] px-3 text-xs font-bold"
                                  >
                                    {categories
                                      .filter((c) => c.valence === editEntryValence)
                                      .map((c) => (
                                        <option key={c.id} value={c.id}>
                                          {c.label}
                                        </option>
                                      ))}
                                  </select>
                                </div>

                                <div className="grid grid-cols-2 gap-2">
                                  <input
                                    type="date"
                                    dir="ltr"
                                    value={editEntryDate}
                                    onChange={(e) => setEditEntryDate(e.target.value)}
                                    className="min-h-[40px] rounded-xl border border-[#DFD6C7] dark:border-[#2A3B36] bg-[#FAF6F0] dark:bg-[#0E1614] px-3 text-xs tabular-nums"
                                  />
                                  <input
                                    type="time"
                                    dir="ltr"
                                    value={editEntryTime}
                                    onChange={(e) => setEditEntryTime(e.target.value)}
                                    className="min-h-[40px] rounded-xl border border-[#DFD6C7] dark:border-[#2A3B36] bg-[#FAF6F0] dark:bg-[#0E1614] px-3 text-xs tabular-nums"
                                  />
                                </div>

                                <div className="grid grid-cols-2 gap-2">
                                  <select
                                    value={editEntryIntensity}
                                    onChange={(e) =>
                                      setEditEntryIntensity(Number(e.target.value) as 1 | 2 | 3 | 4 | 5)
                                    }
                                    className="min-h-[40px] rounded-xl border border-[#DFD6C7] dark:border-[#2A3B36] bg-[#FAF6F0] dark:bg-[#0E1614] px-3 text-xs"
                                  >
                                    {([1, 2, 3, 4, 5] as const).map((sc) => (
                                      <option key={sc} value={sc}>
                                        شدت {toPersianDigits(sc)}/۵
                                      </option>
                                    ))}
                                  </select>
                                  <select
                                    value={editEntryEnergy}
                                    onChange={(e) => setEditEntryEnergy(e.target.value as MoodEnergy)}
                                    className="min-h-[40px] rounded-xl border border-[#DFD6C7] dark:border-[#2A3B36] bg-[#FAF6F0] dark:bg-[#0E1614] px-3 text-xs"
                                  >
                                    {MOOD_ENERGY_OPTIONS.map((opt) => (
                                      <option key={opt.id} value={opt.id}>
                                        {opt.label}
                                      </option>
                                    ))}
                                  </select>
                                </div>

                                <div className="grid grid-cols-2 gap-2">
                                  <select
                                    value={editEntryTrigger}
                                    onChange={(e) => setEditEntryTrigger(e.target.value)}
                                    className="min-h-[40px] rounded-xl border border-[#DFD6C7] dark:border-[#2A3B36] bg-[#FAF6F0] dark:bg-[#0E1614] px-3 text-xs"
                                  >
                                    <option value="">بدون علت</option>
                                    {triggers.map((t) => (
                                      <option key={t} value={t}>
                                        {t}
                                      </option>
                                    ))}
                                  </select>
                                  <select
                                    value={editEntryLocation}
                                    onChange={(e) => setEditEntryLocation(e.target.value)}
                                    className="min-h-[40px] rounded-xl border border-[#DFD6C7] dark:border-[#2A3B36] bg-[#FAF6F0] dark:bg-[#0E1614] px-3 text-xs"
                                  >
                                    <option value="">بدون مکان</option>
                                    {MOOD_LOCATIONS.map((loc) => (
                                      <option key={loc} value={loc}>
                                        {loc}
                                      </option>
                                    ))}
                                  </select>
                                </div>

                                <input
                                  type="text"
                                  value={editEntryNote}
                                  onChange={(e) => setEditEntryNote(e.target.value)}
                                  placeholder="یادداشت..."
                                  className="w-full min-h-[40px] rounded-xl border border-[#DFD6C7] dark:border-[#2A3B36] bg-[#FAF6F0] dark:bg-[#0E1614] px-3 text-xs"
                                />
                                <div className="flex gap-2">
                                  <button
                                    type="button"
                                    onClick={handleSaveEditEntry}
                                    className="min-h-[38px] px-4 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0C1311] text-xs font-bold cursor-pointer"
                                  >
                                    ذخیره
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingEntryId(null)}
                                    className="min-h-[38px] px-3 rounded-xl bg-[#F2EBE0] dark:bg-[#202F2B] text-xs cursor-pointer"
                                  >
                                    انصراف
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="flex items-start justify-between gap-2.5">
                                <div className="min-w-0 space-y-0.5">
                                  <p className="text-xs font-extrabold text-[#1E1B16] dark:text-[#F4EFE6]">
                                    <span>{cat?.label || entry.mood}</span>
                                    <span className={`font-bold ${MOOD_VALENCE_META[val].textClass}`}>
                                      {' '}
                                      · {MOOD_VALENCE_META[val].label}
                                    </span>
                                  </p>
                                  {entry.note && !hidePrivateNotes && (
                                    <p className="text-xs text-[#3C352C] dark:text-[#D1DDD8]">
                                      {entry.note}
                                    </p>
                                  )}
                                  <p className="text-[11px] text-[#7A6F61] dark:text-[#8E9F99] tabular-nums">
                                    {formatExactPersianTimestamp(entry.createdAt, true)}
                                  </p>
                                </div>

                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => handleStartEditEntry(entry)}
                                    aria-label="ویرایش ثبت"
                                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F2EBE0] dark:bg-[#202F2B] text-[#14534A] dark:text-[#78C6B7] cursor-pointer"
                                  >
                                    <Edit3 className="h-3.5 w-3.5" />
                                  </button>
                                  {confirmDeleteEntryId === entry.id ? (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onDeleteMood(entry.id);
                                        setConfirmDeleteEntryId(null);
                                      }}
                                      className="min-h-[32px] px-2.5 rounded-lg bg-[#B84237] text-white text-[10px] font-bold cursor-pointer"
                                    >
                                      حذف
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteEntryId(entry.id)}
                                      aria-label="حذف ثبت"
                                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FCECE9] dark:bg-[#311F1C] text-[#9E382E] dark:text-[#E8A095] cursor-pointer"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
