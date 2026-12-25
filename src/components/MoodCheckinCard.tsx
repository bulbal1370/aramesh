import {useEffect, useMemo, useState} from 'react';
import {
  ArrowLeft,
  Check,
  Edit3,
  History,
  Plus,
  RotateCcw,
  Settings2,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import {triggerHaptic} from '../lib/eitaaSdk';
import {
  MOOD_ICON_OPTIONS,
  MOOD_TONE_STYLES,
  getMoodCategoryById,
  getMoodIconComponent,
  getMoodToneClasses,
  useMoodCatalog,
  type MoodCategoryItem,
  type MoodIconKey,
  type MoodToneId,
} from '../lib/moodStore';
import {createId, formatPersianDate, toPersianDigits} from '../lib/storage';
import type {MoodEntry, MoodId, NavTab, TriggerTag} from '../types';

interface MoodCheckinCardProps {
  moods: MoodEntry[];
  hidePrivateNotes: boolean;
  onLogMood: (mood: MoodId, trigger?: TriggerTag, note?: string) => void;
  onUpdateMood: (id: string, patch: Partial<Pick<MoodEntry, 'mood' | 'trigger' | 'note'>>) => void;
  onDeleteMood: (id: string) => void;
  onJump: (tab: NavTab, subTab?: string, preset?: string) => void;
}

type ManagerTab = 'categories' | 'triggers' | 'entries';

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

  // Check-in composer state
  const [selectedMood, setSelectedMood] = useState<MoodId | null>(null);
  const [selectedTrigger, setSelectedTrigger] = useState<TriggerTag | undefined>(undefined);
  const [moodNote, setMoodNote] = useState('');
  const [loggedFeedback, setLoggedFeedback] = useState(false);

  // Full CRUD Manager modal state
  const [manageOpen, setManageOpen] = useState(false);
  const [manageTab, setManageTab] = useState<ManagerTab>('categories');

  // Category CRUD state
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catLabel, setCatLabel] = useState('');
  const [catHint, setCatHint] = useState('');
  const [catScore, setCatScore] = useState<1 | 2 | 3 | 4 | 5>(4);
  const [catTone, setCatTone] = useState<MoodToneId>('teal');
  const [catIcon, setCatIcon] = useState<MoodIconKey>('smile');
  const [confirmDeleteCatId, setConfirmDeleteCatId] = useState<string | null>(null);

  // Trigger CRUD state
  const [newTrigger, setNewTrigger] = useState('');
  const [editingTriggerIdx, setEditingTriggerIdx] = useState<number | null>(null);
  const [editingTriggerVal, setEditingTriggerVal] = useState('');

  // Logged Entries CRUD state
  const [entryFilterMood, setEntryFilterMood] = useState<string>('all');
  const [entrySearch, setEntrySearch] = useState('');
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [editEntryMood, setEditEntryMood] = useState<MoodId>('calm');
  const [editEntryTrigger, setEditEntryTrigger] = useState<string>('');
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
  const latestMood = moods[0];
  const latestCat = latestMood ? getMoodCategoryById(latestMood.mood, categories) : undefined;
  const selectedCat = selectedMood ? getMoodCategoryById(selectedMood, categories) : undefined;

  const handleSaveMood = () => {
    if (!selectedMood) return;
    triggerHaptic('success');
    onLogMood(selectedMood, selectedTrigger, moodNote.trim() || undefined);
    setLoggedFeedback(true);
    setSelectedMood(null);
    setSelectedTrigger(undefined);
    setMoodNote('');
    window.setTimeout(() => setLoggedFeedback(false), 3200);
  };

  // Gentle contextual next-step recommendation
  const rec = (() => {
    const id = latestMood?.mood;
    if (id === 'anxious' || id === 'angry')
      return {label: 'پیشنهاد برای آرام‌تر شدن: تنفس ۴-۶ (۲ دقیقه)', btn: 'شروع تنفس', tab: 'calm' as NavTab, sub: 'breath'};
    if (id === 'tired')
      return {label: 'پیشنهاد برای خستگی: استراحت یا صدای باران', btn: 'صدای طبیعت', tab: 'calm' as NavTab, sub: 'sound'};
    if (id === 'sad' || id === 'numb')
      return {label: 'پیشنهاد برای سبک‌تر شدن: درددل با همراه همدل', btn: 'شروع گفتگو', tab: 'companion' as NavTab, sub: 'chat'};
    if (id === 'grateful')
      return {label: 'پیشنهاد: حس شکرگزاری امروزت را ثبت و ماندگار کن', btn: 'ثبت شکرگزاری', tab: 'growth' as NavTab, sub: 'gratitude'};
    if (id === 'good' || id === 'happy')
      return {label: 'چه خوب! این لحظه روشن را در دفترچه روزانه نگه دار', btn: 'یادداشت روزانه', tab: 'growth' as NavTab, sub: 'journal'};
    return {label: 'پیشنهاد امروز: ثبت منظم حال برای شناخت الگوی احساسات', btn: 'دیدن روند رشد', tab: 'growth' as NavTab, sub: 'mood'};
  })();

  // Category CRUD handlers
  const resetCatForm = () => {
    setEditingCatId(null);
    setCatLabel('');
    setCatHint('');
    setCatScore(4);
    setCatTone('teal');
    setCatIcon('smile');
  };

  const handleStartEditCat = (cat: MoodCategoryItem) => {
    setEditingCatId(cat.id);
    setCatLabel(cat.label);
    setCatHint(cat.hint);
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
            ? {...c, label, hint: catHint.trim(), score: catScore, tone: catTone, icon: catIcon}
            : c,
        ),
      );
    } else {
      const next: MoodCategoryItem = {
        id: createId('moodcat'),
        label,
        hint: catHint.trim() || 'دسته‌بندی شخصی',
        score: catScore,
        tone: catTone,
        icon: catIcon,
        isDefault: false,
      };
      saveCategories([...categories, next]);
    }
    resetCatForm();
  };

  const handleDeleteCategory = (id: string) => {
    if (categories.length <= 2) return;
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
    if (selectedTrigger === removed) setSelectedTrigger(undefined);
  };

  // Entry CRUD handlers
  const filteredEntries = useMemo(() => {
    const q = entrySearch.trim().toLowerCase();
    return moods.filter((m) => {
      if (entryFilterMood !== 'all' && m.mood !== entryFilterMood) return false;
      if (!q) return true;
      const lbl = getMoodCategoryById(m.mood, categories)?.label || m.mood;
      return (
        lbl.toLowerCase().includes(q) ||
        (m.trigger || '').toLowerCase().includes(q) ||
        (m.note || '').toLowerCase().includes(q)
      );
    });
  }, [moods, entryFilterMood, entrySearch, categories]);

  const handleStartEditEntry = (entry: MoodEntry) => {
    setEditingEntryId(entry.id);
    setEditEntryMood(entry.mood);
    setEditEntryTrigger(entry.trigger || '');
    setEditEntryNote(entry.note || '');
  };

  const handleSaveEditEntry = () => {
    if (!editingEntryId) return;
    triggerHaptic('light');
    onUpdateMood(editingEntryId, {
      mood: editEntryMood,
      trigger: editEntryTrigger.trim() || undefined,
      note: editEntryNote.trim() || undefined,
    });
    setEditingEntryId(null);
  };

  return (
    <section className="sanctuary-surface rounded-3xl p-5 sm:p-6 space-y-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[#14635C] dark:text-[#78C6B7]">
            {greeting} ·{' '}
            {new Intl.DateTimeFormat('fa-IR', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
            }).format(new Date())}
          </p>
          <h2 className="text-lg sm:text-xl font-extrabold text-[var(--ink)] mt-0.5">
            الان حالت چطور است؟
          </h2>
          <p className="text-xs text-[var(--ink-muted)] mt-0.5">
            هر احساسی کاملاً مستقل است؛ دقیق‌ترین حال همین لحظه‌ات را انتخاب کن.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            triggerHaptic('light');
            setManageOpen(true);
          }}
          className="min-h-[40px] px-3.5 rounded-xl border border-[#DFD6C7] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#192522] text-xs font-bold text-[#14534A] dark:text-[#78C6B7] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <Settings2 className="h-4 w-4" />
          <span>مدیریت حال‌ها</span>
        </button>
      </div>

      {/* Expressive Independent Mood Grid */}
      <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2">
        {categories.map((cat) => {
          const Icon = getMoodIconComponent(cat.icon);
          const tone = getMoodToneClasses(cat.tone);
          const active = selectedMood === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                triggerHaptic('select');
                setSelectedMood(active ? null : cat.id);
              }}
              aria-pressed={active}
              className={`relative min-h-[76px] px-2 py-2.5 rounded-2xl border flex flex-col items-center justify-center gap-1.5 text-center transition-all cursor-pointer ${
                active
                  ? `${tone.softClass} ${tone.textClass} ${tone.borderClass} ring-2 ring-current/25 shadow-sm -translate-y-0.5`
                  : 'bg-[#FAF6F0] dark:bg-[#1B2724] border-[#ECE4D8] dark:border-[#253530] text-[#3F3930] dark:text-[#DCE6E2]'
              }`}
            >
              {active && (
                <span className="absolute top-1.5 left-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-current/15">
                  <Check className="h-2.5 w-2.5" strokeWidth={3} />
                </span>
              )}
              <span
                className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                  active ? 'bg-white/75 dark:bg-black/25' : tone.softClass
                } ${tone.textClass}`}
              >
                <Icon className="h-[18px] w-[18px]" strokeWidth={2} />
              </span>
              <span className="text-xs font-extrabold leading-tight">{cat.label}</span>
            </button>
          );
        })}
      </div>

      {/* Expanded Check-in Detail Panel */}
      {selectedMood && selectedCat && (
        <div
          className={`rounded-2xl border p-4 space-y-3.5 animate-enter ${getMoodToneClasses(selectedCat.tone).softClass} ${getMoodToneClasses(selectedCat.tone).borderClass}`}
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-extrabold text-[var(--ink)]">
                حال انتخابی: <span className={getMoodToneClasses(selectedCat.tone).textClass}>{selectedCat.label}</span>
                {selectedCat.hint && (
                  <span className="font-normal text-[var(--ink-muted)]"> · {selectedCat.hint}</span>
                )}
              </p>
              <p className="text-[11px] text-[var(--ink-muted)] mt-0.5">
                علت اصلی‌اش بیشتر چی بوده؟ (اختیاری)
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedMood(null)}
              aria-label="لغو انتخاب"
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/70 dark:bg-black/20 text-[var(--ink-secondary)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {triggers.map((tag) => {
              const active = selectedTrigger === tag;
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setSelectedTrigger(active ? undefined : tag)}
                  className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0C1311]'
                      : 'bg-white/85 dark:bg-[#141F1C] text-[var(--ink-secondary)] border border-black/5 dark:border-white/5'
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={moodNote}
              onChange={(e) => setMoodNote(e.target.value)}
              placeholder="یک توضیح کوتاه اگر دوست داری (اختیاری)..."
              className="flex-1 min-h-[44px] rounded-xl border border-[#DFD6C7] dark:border-[#2B3D38] bg-white dark:bg-[#101716] px-3.5 text-sm"
            />
            <button
              type="button"
              onClick={handleSaveMood}
              className="min-h-[44px] px-6 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0C1311] text-sm font-bold cursor-pointer whitespace-nowrap"
            >
              ثبت حال الان
            </button>
          </div>
        </div>
      )}

      {/* Footer Status & Next-step Link */}
      <div className="pt-3 border-t border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <p className="text-[var(--ink-secondary)]">
          {loggedFeedback ? (
            <span className="font-bold text-[#14635C] dark:text-[#78C6B7]">
              حالت با موفقیت ثبت شد!
            </span>
          ) : latestCat ? (
            <>
              آخرین ثبت:{' '}
              <strong className={getMoodToneClasses(latestCat.tone).textClass}>
                {latestCat.label}
              </strong>
              {latestMood.trigger ? ` (${latestMood.trigger})` : ''} · {rec.label}
            </>
          ) : (
            rec.label
          )}
        </p>
        <div className="flex items-center gap-3 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => onJump(loggedFeedback ? 'growth' : rec.tab, loggedFeedback ? 'mood' : rec.sub)}
            className="inline-flex items-center gap-1 font-bold text-[#14635C] dark:text-[#78C6B7] cursor-pointer whitespace-nowrap"
          >
            <span>{loggedFeedback ? 'دیدن نمودار رشد' : rec.btn}</span>
            <ArrowLeft className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Full CRUD Management Modal for Mood Categories, Triggers, and Logged Mood Entries */}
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
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-3 px-5 pt-5 pb-3.5 border-b border-[#EAE2D6] dark:border-[#22322E]">
              <div>
                <h3 className="text-base font-extrabold text-[#1E1B16] dark:text-[#F4EFE6]">
                  مدیریت کامل حال‌ها، علت‌ها و سوابق
                </h3>
                <p className="text-[11px] text-[#6E7D79] dark:text-[#96ABA5] mt-0.5">
                  افزودن، ویرایش، حذف و بازگردانی دسته‌بندی‌های مستقل حال و ثبت‌های گذشته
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

            {/* Sub-Tabs */}
            <div className="px-5 pt-3.5 pb-2 flex flex-wrap gap-1.5 border-b border-[#EAE2D6]/70 dark:border-[#22322E]">
              {(
                [
                  {id: 'categories', label: `دسته‌بندی حال‌ها (${toPersianDigits(categories.length)})`, icon: Settings2},
                  {id: 'triggers', label: `علت‌ها و تگ‌ها (${toPersianDigits(triggers.length)})`, icon: Tag},
                  {id: 'entries', label: `سوابق ثبت‌شده (${toPersianDigits(moods.length)})`, icon: History},
                ] as const
              ).map((t) => {
                const Icon = t.icon;
                const active = manageTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setManageTab(t.id)}
                    className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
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

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
              {/* TAB 1: MOOD CATEGORIES CRUD */}
              {manageTab === 'categories' && (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-[#DCE7E3] dark:border-[#243934] bg-[#F4F8F6] dark:bg-[#162420] p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-extrabold text-[#14534A] dark:text-[#78C6B7]">
                        {editingCatId ? 'ویرایش دسته‌بندی حال' : 'افزودن دسته‌بندی حال جدید'}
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
                        placeholder="نام حال (مثلاً: امیدوار، دل‌تنگ، مطمئن)"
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

                    {/* Score + Color + Icon pickers */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <p className="text-[11px] font-bold text-[#5C5347] dark:text-[#A9BCB6]">
                          امتیاز در نمودار روند (۱ سخت تا ۵ عالی):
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

                    <div className="space-y-1.5">
                      <p className="text-[11px] font-bold text-[#5C5347] dark:text-[#A9BCB6]">آیکون:</p>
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

                  {/* List of existing categories */}
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-[#4C4438] dark:text-[#C4D3CE]">
                      لیست حال‌های مستقل فعال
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

                  <div className="space-y-2">
                    {categories.map((cat) => {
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
                                {cat.label}{' '}
                                <span className="font-semibold text-[#6E7D79] tabular-nums">
                                  · امتیاز {toPersianDigits(cat.score)}
                                </span>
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
                                تأیید حذف
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={categories.length <= 2}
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
              )}

              {/* TAB 2: TRIGGER TAGS CRUD */}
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
                      placeholder="علت یا موضوع جدید (مثلاً: ورزش، دوست، آب‌وهوا)"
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

              {/* TAB 3: LOGGED MOOD ENTRIES CRUD */}
              {manageTab === 'entries' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="search"
                      value={entrySearch}
                      onChange={(e) => setEntrySearch(e.target.value)}
                      placeholder="جستجو در توضیح یا علت..."
                      className="min-h-[42px] rounded-xl border border-[#DFD6C7] dark:border-[#2A3B36] bg-white dark:bg-[#0E1614] px-3 text-xs"
                    />
                    <select
                      value={entryFilterMood}
                      onChange={(e) => setEntryFilterMood(e.target.value)}
                      aria-label="فیلتر بر اساس حال"
                      className="min-h-[42px] rounded-xl border border-[#DFD6C7] dark:border-[#2A3B36] bg-white dark:bg-[#0E1614] px-3 text-xs font-semibold"
                    >
                      <option value="all">همه حال‌ها</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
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
                      {filteredEntries.slice(0, 40).map((entry) => {
                        const cat = getMoodCategoryById(entry.mood, categories);
                        const tone = getMoodToneClasses(cat?.tone || 'teal');
                        const isEditing = editingEntryId === entry.id;
                        return (
                          <div
                            key={entry.id}
                            className="rounded-2xl border border-[#E6DFD3] dark:border-[#243430] bg-white dark:bg-[#16221F] p-3.5 space-y-2.5"
                          >
                            {isEditing ? (
                              <div className="space-y-2.5">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  <select
                                    value={editEntryMood}
                                    onChange={(e) => setEditEntryMood(e.target.value)}
                                    className="min-h-[40px] rounded-xl border border-[#14635C] bg-[#FAF6F0] dark:bg-[#0E1614] px-3 text-xs font-bold"
                                  >
                                    {categories.map((c) => (
                                      <option key={c.id} value={c.id}>
                                        {c.label}
                                      </option>
                                    ))}
                                  </select>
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
                                </div>
                                <input
                                  type="text"
                                  value={editEntryNote}
                                  onChange={(e) => setEditEntryNote(e.target.value)}
                                  placeholder="توضیح..."
                                  className="w-full min-h-[40px] rounded-xl border border-[#DFD6C7] dark:border-[#2A3B36] bg-[#FAF6F0] dark:bg-[#0E1614] px-3 text-xs"
                                />
                                <div className="flex gap-2">
                                  <button
                                    type="button"
                                    onClick={handleSaveEditEntry}
                                    className="min-h-[36px] px-4 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0C1311] text-xs font-bold cursor-pointer"
                                  >
                                    ذخیره تغییر
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingEntryId(null)}
                                    className="min-h-[36px] px-3 rounded-xl bg-[#F2EBE0] dark:bg-[#202F2B] text-xs cursor-pointer"
                                  >
                                    انصراف
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="flex items-start justify-between gap-2.5">
                                <div className="min-w-0 space-y-0.5">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span
                                      className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${tone.softClass} ${tone.textClass}`}
                                    >
                                      {cat?.label || entry.mood}
                                    </span>
                                    {entry.trigger && (
                                      <span className="text-[11px] font-semibold text-[#5C5347] dark:text-[#A9BCB6]">
                                        · {entry.trigger}
                                      </span>
                                    )}
                                  </div>
                                  {entry.note && !hidePrivateNotes && (
                                    <p className="text-xs text-[#3C352C] dark:text-[#D1DDD8] leading-relaxed">
                                      {entry.note}
                                    </p>
                                  )}
                                  <p className="text-[11px] text-[#7A6F61] dark:text-[#8E9F99]">
                                    {formatPersianDate(entry.createdAt)}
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
