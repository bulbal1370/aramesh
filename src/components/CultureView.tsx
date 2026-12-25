import {useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  Compass,
  Heart,
  Mail,
  MessageCircleHeart,
  Mic,
  Plus,
  Share2,
  Sparkles,
  Square,
  Trash2,
  Users,
  Wind,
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
import {deleteVoiceMemory, listVoiceMemories, saveVoiceMemory} from '../lib/memoryAudioDb';
import {createId, formatPersianDate, toPersianDigits} from '../lib/storage';
import type {
  AffirmationItem,
  AppState,
  EstekharehEntry,
  HafezPoem,
  MoodId,
  NavTab,
} from '../types';

interface CultureViewProps {
  state: AppState;
  initialSubTab?: string;
  onToggleFavAffirmation: (id: string) => void;
  onAddCustomAffirmation: (item: AffirmationItem) => void;
  onDeleteCustomAffirmation: (id: string) => void;
  onToggleSavedTip: (id: string) => void;
  onUpdateFamilyMood: (memberId: string, mood: MoodId) => void;
  onAddEstekhareh: (entry: EstekharehEntry) => void;
  onMarkAnnouncementRead: (id: string) => void;
  onToggleLargeText: () => void;
  onJump: (tab: NavTab, subTab?: string) => void;
}

const SANCTUARY_ANNOUNCEMENTS = [
  {
    id: 'msg_welcome',
    date: 'خوش‌آمدگویی',
    title: 'اینجا همه‌چیز آرام و بدون عجله است',
    body: 'تمام یادداشت‌ها، صداها، بازی‌های آرامش و گفتگوهای تو خصوصی روی همین دستگاه ذخیره می‌شوند و بدون اینترنت هم همیشه در دسترس‌اند.',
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
    body: 'اگر امروز خبرهای اقتصادی یا اجتماعی حالت را سنگین کرده، از چک‌لیست ۲ دقیقه‌ای بازگشت به بدن و تنفس ۴-۶ کمک بگیر.',
  },
];

export function CultureView({
  state,
  initialSubTab,
  onToggleFavAffirmation,
  onAddCustomAffirmation,
  onDeleteCustomAffirmation,
  onToggleSavedTip,
  onUpdateFamilyMood,
  onAddEstekhareh,
  onMarkAnnouncementRead,
  onToggleLargeText,
  onJump,
}: CultureViewProps) {
  type CultureTabId = 'hafez' | 'estekhareh' | 'affirmations' | 'special' | 'messages';
  const validCultureTabs: CultureTabId[] = ['hafez', 'estekhareh', 'affirmations', 'special', 'messages'];
  const [subTab, setSubTab] = useState<CultureTabId>(
    initialSubTab && validCultureTabs.includes(initialSubTab as CultureTabId)
      ? (initialSubTab as CultureTabId)
      : 'hafez',
  );

  useEffect(() => {
    if (initialSubTab && validCultureTabs.includes(initialSubTab as CultureTabId)) {
      setSubTab(initialSubTab as CultureTabId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSubTab]);
  const [estIntention, setEstIntention] = useState('');
  const [estResult, setEstResult] = useState<(typeof ESTEKHAREH_RECORDS)[number] | null>(null);

  // Hafez
  const [hafezIntention, setHafezIntention] = useState('');
  const [poem, setPoem] = useState<HafezPoem | null>(null);
  const [hafezReflection, setHafezReflection] = useState<{
    reflection: string;
    question: string;
    microAction: string;
  } | null>(null);
  const [hafezLoading, setHafezLoading] = useState(false);
  const [hafezImgError, setHafezImgError] = useState(false);

  const dailyCouplet = useMemo(() => {
    const now = new Date();
    const dayIndex = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000);
    return DAILY_COUPLETS[Math.abs(dayIndex) % DAILY_COUPLETS.length];
  }, []);

  // Affirmations
  const [newAffText, setNewAffText] = useState('');
  const [showOnlyFavs, setShowOnlyFavs] = useState(false);

  // Konkoor checklist & student/parent toggle
  const [konkoorDone, setKonkoorDone] = useState<number[]>([]);
  const [konkoorRole, setKonkoorRole] = useState<'student' | 'parent'>('student');

  // Senior Voice Memory Album (persisted offline in IndexedDB)
  const [memories, setMemories] = useState<Array<{id: string; title: string; url: string; createdAt: string}>>([]);
  const [memoryTitle, setMemoryTitle] = useState('');
  const [recording, setRecording] = useState(false);
  const [recError, setRecError] = useState<string | null>(null);
  const [recorderRef, setRecorderRef] = useState<MediaRecorder | null>(null);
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

  const handleDrawHafez = async () => {
    const chosen = HAFEZ_POEMS[Math.floor(Math.random() * HAFEZ_POEMS.length)];
    setPoem(chosen);
    setHafezReflection({
      reflection: chosen.fallbackReflection,
      question: chosen.fallbackQuestion,
      microAction: chosen.fallbackMicroAction,
    });

    if (state.settings.localOnlyMode || !navigator.onLine || !hafezIntention.trim()) return;
    setHafezLoading(true);
    try {
      const res = await fetch('/api/hafez-reflect', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          title: chosen.title,
          couplet1: chosen.couplet1,
          couplet2: chosen.couplet2,
          intention: hafezIntention,
        }),
      });
      const data = await res.json();
      if (!res.ok) return;
      setHafezReflection(data);
    } catch {
      // Silently keep local poetic reflection when offline
    } finally {
      setHafezLoading(false);
    }
  };

  const handleAddAffirmation = () => {
    if (!newAffText.trim()) return;
    onAddCustomAffirmation({
      id: createId('af'),
      category: 'شخصی',
      text: newAffText.trim(),
      isCustom: true,
    });
    setNewAffText('');
  };

  const allAffirmations = [...state.customAffirmations, ...DEFAULT_AFFIRMATIONS];
  const visibleAffirmations = showOnlyFavs
    ? allAffirmations.filter((a) => state.favoriteAffirmationIds.includes(a.id))
    : allAffirmations;

  const readIds = state.readAnnouncementIds || [];
  const unreadCount = SANCTUARY_ANNOUNCEMENTS.filter((a) => !readIds.includes(a.id)).length;

  const handleDrawEstekhareh = () => {
    const pick = ESTEKHAREH_RECORDS[Math.floor(Math.random() * ESTEKHAREH_RECORDS.length)];
    setEstResult(pick);
    onAddEstekhareh({
      id: createId('est'),
      surah: pick.surah,
      ayah: pick.ayah,
      pageNumber: pick.pageNumber,
      resultLevel: pick.resultLevel,
      summary: pick.summary,
      marriageAdvice: pick.marriageAdvice,
      transactionAdvice: pick.transactionAdvice,
      intention: estIntention.trim() || undefined,
      createdAt: new Date().toISOString(),
    });
  };

  const cultureTabs: Array<{
    id: 'hafez' | 'estekhareh' | 'affirmations' | 'special' | 'messages';
    label: string;
    desc: string;
    icon: typeof Sparkles;
  }> = [
    {id: 'hafez', label: 'فال حافظ', desc: 'شعر و برداشت امروز', icon: BookOpen},
    {id: 'estekhareh', label: 'استخاره', desc: 'قرآن کریم و تاریخچه', icon: Compass},
    {id: 'affirmations', label: 'جملات و نکات', desc: 'انرژی خوب و دانستنی', icon: Sparkles},
    {id: 'special', label: 'حالت‌های ویژه', desc: 'خانواده، کنکور، متن درشت', icon: Users},
    {
      id: 'messages',
      label: unreadCount > 0 ? `پیام‌ها (${toPersianDigits(unreadCount)})` : 'پیام‌ها',
      desc: 'اطلاعیه و یادآور آرامش',
      icon: Mail,
    },
  ];

  return (
    <div className="space-y-6 animate-enter">
      {/* Friendly Rose/Plum Category Header */}
      <div className="rounded-3xl bg-[#F9EBF0] dark:bg-[#2B1D23] border border-[#EBCBD6] dark:border-[#4B2F3B] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#8E445A] dark:bg-[#E29EB2] text-white dark:text-[#231017]">
          <Sparkles className="h-6 w-6" />
        </span>
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#532131] dark:text-[#F6DCE4]">
            فرهنگ و حال خوب
          </h1>
          <p className="text-sm text-[#76384B] dark:text-[#D9B1BE] mt-0.5 leading-relaxed">
            فال حافظ، استخاره، جملات مثبت، پیام‌های آرامش و امکانات ویژه خانواده و امتحانات.
          </p>
        </div>
      </div>

      {/* Obvious Icon-Labeled Sub-Navigation Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
        {cultureTabs.map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`text-right p-3.5 sm:p-4 rounded-2xl border transition-all cursor-pointer flex items-center gap-3 ${
                active
                  ? 'bg-[#8E445A] dark:bg-[#E29EB2] border-transparent text-white dark:text-[#231017] shadow-sm'
                  : 'sanctuary-surface text-[#17211F] dark:text-[#EEF2F0] hover:border-[#8E445A]/45'
              }`}
            >
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  active
                    ? 'bg-white/20 dark:bg-black/15'
                    : 'bg-[#F9EBF0] dark:bg-[#2B1D23] text-[#8E445A] dark:text-[#E29EB2]'
                }`}
              >
                <Icon className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold leading-tight">{t.label}</span>
                <span
                  className={`block text-[11px] mt-0.5 truncate ${
                    active ? 'text-white/85 dark:text-[#231017]/75' : 'text-[#6E7D79] dark:text-[#849690]'
                  }`}
                >
                  {t.desc}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {subTab === 'hafez' && (
        <div className="space-y-5">
          {/* Daily Couplet Banner */}
          <div className="sanctuary-surface rounded-3xl p-5 sm:p-6 border border-[#EBCBD6] dark:border-[#4B2F3B] bg-[#FFFDF9] dark:bg-[#1E1719] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-[11px] font-bold text-[#8E445A] dark:text-[#E29EB2]">
                یک بیت برای امروز · {dailyCouplet.poet}
              </p>
              <p className="font-poetic text-xl sm:text-2xl text-[#17211F] dark:text-[#EEF2F0] leading-relaxed">
                {dailyCouplet.verse}
              </p>
              <p className="text-xs sm:text-sm text-[#52605C] dark:text-[#9EB0AA] leading-relaxed">
                {dailyCouplet.note}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-5 relative rounded-3xl overflow-hidden min-h-[260px] border border-[#DFE6E1] dark:border-[#23332F]">
            {!hafezImgError ? (
              <img
                src={ASSET_IMAGES.hafez}
                alt="دیوان حافظ در کنار چای گرم"
                referrerPolicy="no-referrer"
                onError={() => setHafezImgError(true)}
                className="absolute inset-0 h-full w-full object-cover"
              />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-[#6B5434] to-[#262018]" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent" />
            <div className="relative h-full p-6 flex flex-col justify-end gap-3 text-white">
              <p className="font-poetic text-2xl">نیت کن و فال حافظ بگیر</p>
              <input
                type="text"
                value={hafezIntention}
                onChange={(e) => setHafezIntention(e.target.value)}
                placeholder="نیت تو (اختیاری، برای تفسیر دقیق‌تر)"
                className="w-full min-h-[44px] rounded-xl bg-white/15 backdrop-blur-md border border-white/25 px-3.5 text-sm text-white placeholder:text-white/70 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => void handleDrawHafez()}
                className="min-h-[46px] rounded-xl bg-white text-[#17211F] text-sm font-bold cursor-pointer hover:bg-[#F4ECDC]"
              >
                {hafezLoading ? 'در حال نوشتن تفسیر...' : poem ? 'فال دوباره' : 'گرفتن فال حافظ'}
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 sanctuary-surface rounded-3xl p-6 sm:p-8 flex flex-col justify-center">
            {poem && hafezReflection ? (
              <div className="space-y-5">
                <p className="text-xs font-semibold text-[#9A6B26] dark:text-[#DDB976]">
                  {poem.title}
                </p>
                <div className="font-poetic text-2xl sm:text-[1.75rem] leading-[2] text-[#17211F] dark:text-[#EEF2F0] text-center py-4 border-y border-[#DFE6E1] dark:border-[#23332F]">
                  <p>{poem.couplet1}</p>
                  <p>{poem.couplet2}</p>
                </div>
                <p className="text-sm text-[#52605C] dark:text-[#9EB0AA] leading-relaxed">
                  {hafezReflection.reflection}
                </p>
                <p className="text-sm font-medium text-[#17211F] dark:text-[#EEF2F0]">
                  سؤال درونی: {hafezReflection.question}
                </p>
                <div className="rounded-2xl bg-[#E3EFEB] dark:bg-[#19302B] p-4 text-xs text-[#14534A] dark:text-[#75C2B2]">
                  <strong>گام کوچک امروز:</strong> {hafezReflection.microAction}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    shareInEitaa(
                      `فال حافظ آرامش — ${poem.title}\n${poem.couplet1}\n${poem.couplet2}\n\n${hafezReflection.reflection}`,
                    );
                  }}
                  className="min-h-[40px] px-4 rounded-xl bg-[#F4F6F4] dark:bg-[#1B2925] text-[#14534A] dark:text-[#75C2B2] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#E3EFEB] dark:hover:bg-[#233A35]"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  ارسال این فال در ایتا
                </button>
              </div>
            ) : (
              <div className="text-center space-y-2 py-8">
                <p className="font-poetic text-2xl text-[#9A6B26] dark:text-[#DDB976]">
                  «آنچه دل در سر دارد»
                </p>
                <p className="text-sm text-[#6E7D79] max-w-sm mx-auto leading-relaxed">
                  این بخش برای الهام و خودآگاهی روان‌شناختی طراحی شده است، نه پیشگویی.
                </p>
              </div>
            )}
          </div>
          </div>
        </div>
      )}

      {subTab === 'affirmations' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold">جملات مثبت و تأکید آرام</h2>
              <button
                type="button"
                onClick={() => setShowOnlyFavs((f) => !f)}
                className={`min-h-[36px] px-3 rounded-xl text-xs font-medium cursor-pointer ${
                  showOnlyFavs
                    ? 'bg-[#F6E8E5] dark:bg-[#311F1C] text-[#9E473C]'
                    : 'bg-[#EBF0EC] dark:bg-[#1B2925] text-[#52605C]'
                }`}
              >
                {showOnlyFavs ? 'نمایش همه' : 'فقط علاقه‌مندی‌ها'}
              </button>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={newAffText}
                onChange={(e) => setNewAffText(e.target.value)}
                placeholder="جمله دلخواه خودت را اضافه کن..."
                className="flex-1 min-h-[44px] rounded-xl border border-[#DFE6E1] dark:border-[#23332F] bg-white dark:bg-[#141F1C] px-3.5 text-sm"
              />
              <button
                type="button"
                onClick={handleAddAffirmation}
                className="min-h-[44px] px-4 rounded-xl bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1311] cursor-pointer"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {visibleAffirmations.map((af) => {
                const fav = state.favoriteAffirmationIds.includes(af.id);
                return (
                  <div key={af.id} className="sanctuary-surface rounded-2xl p-4 flex flex-col justify-between gap-3">
                    <p className="text-sm leading-relaxed">{af.text}</p>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-[#6E7D79]">{af.category}</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onToggleFavAffirmation(af.id)}
                          aria-label="پسندیدن"
                          className="p-2 rounded-lg hover:bg-[#EBF0EC] dark:hover:bg-[#1B2925] cursor-pointer"
                        >
                          <Heart
                            className={`h-4 w-4 ${
                              fav ? 'fill-[#9E473C] text-[#9E473C]' : 'text-[#6E7D79]'
                            }`}
                          />
                        </button>
                        {af.isCustom && (
                          <button
                            type="button"
                            onClick={() => onDeleteCustomAffirmation(af.id)}
                            aria-label="حذف"
                            className="p-2 text-[#9E473C] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-3">
            <h2 className="text-base font-bold">دانستنی‌های کاربردی</h2>
            {MENTAL_HEALTH_TIPS.map((tip) => {
              const saved = state.savedTipIds.includes(tip.id);
              return (
                <div key={tip.id} className="sanctuary-surface rounded-2xl p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] text-[#6E7D79]">
                        {tip.category} · {tip.readTime}
                      </p>
                      <h3 className="text-sm font-bold mt-0.5">{tip.title}</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleSavedTip(tip.id)}
                      aria-label="ذخیره دانستنی"
                      className="p-2 cursor-pointer"
                    >
                      <Bookmark
                        className={`h-4 w-4 ${
                          saved ? 'fill-[#14534A] text-[#14534A] dark:fill-[#75C2B2] dark:text-[#75C2B2]' : 'text-[#6E7D79]'
                        }`}
                      />
                    </button>
                  </div>
                  <p className="text-xs text-[#52605C] dark:text-[#9EB0AA] leading-relaxed">
                    {tip.summary}
                  </p>
                  <p className="text-xs text-[#14534A] dark:text-[#75C2B2]">
                    تمرین: {tip.practice}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {subTab === 'special' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          {/* Senior friendly toggle */}
          <div className="sanctuary-surface rounded-3xl p-6 space-y-3">
            <h2 className="text-base font-bold">حالت خوانایی آسان (سالمندان)</h2>
            <p className="text-sm text-[#52605C] dark:text-[#9EB0AA] leading-relaxed">
              اندازه نوشته‌های کل اپلیکیشن را بزرگ‌تر و خواناتر می‌کند تا چشم کمتر خسته شود.
            </p>
            <button
              type="button"
              onClick={onToggleLargeText}
              className="min-h-[46px] px-6 rounded-xl bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1311] text-sm font-semibold cursor-pointer"
            >
              {state.settings.largeText ? 'بازگشت به اندازه معمولی' : 'فعال‌سازی نوشته‌های درشت'}
            </button>
          </div>

          {/* Senior Voice Memory Album */}
          <div className="sanctuary-surface rounded-3xl p-6 space-y-3">
            <h2 className="text-base font-bold">آلبوم خاطرات صوتی</h2>
            <p className="text-xs text-[#6E7D79] dark:text-[#849690] leading-relaxed">
              یک خاطره یا حرف دلنشین را بدون نیاز به تایپ ضبط کن و هر وقت خواستی دوباره بشنو. (فایل‌ها در همین مرورگر نگه داشته می‌شوند و جایی آپلود نمی‌شوند.)
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={memoryTitle}
                onChange={(e) => setMemoryTitle(e.target.value)}
                placeholder="نام کوتاه خاطره (اختیاری)"
                className="flex-1 min-h-[44px] rounded-xl border border-[#DFE6E1] dark:border-[#23332F] bg-[#F4F6F4] dark:bg-[#0C1311] px-3 text-sm"
              />
              <button
                type="button"
                onClick={() => void handleToggleMemoryRecord()}
                className={`min-h-[44px] px-5 inline-flex items-center justify-center gap-2 rounded-xl text-sm font-bold cursor-pointer ${
                  recording
                    ? 'bg-[#B84237] text-white'
                    : 'bg-[#8E445A] dark:bg-[#E29EB2] text-white dark:text-[#231017]'
                }`}
              >
                {recording ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                <span>{recording ? 'توقف ضبط' : 'شروع ضبط صدا'}</span>
              </button>
            </div>
            {recError && <p className="text-xs text-[#B84237]">{recError}</p>}
            {memories.length > 0 && (
              <div className="space-y-2.5 pt-2">
                {memories.map((mem) => (
                  <div key={mem.id} className="p-3 rounded-xl bg-[#F4F6F4] dark:bg-[#1B2925] space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold">{mem.title}</p>
                      <button
                        type="button"
                        onClick={() => {
                          URL.revokeObjectURL(mem.url);
                          setMemories((prev) => prev.filter((x) => x.id !== mem.id));
                          void deleteVoiceMemory(mem.id).catch(() => {});
                        }}
                        aria-label="حذف خاطره"
                        className="p-1 text-[#B84237] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <audio controls src={mem.url} className="w-full h-9" />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Family Circle */}
          {state.settings.modules.family && (
            <div className="sanctuary-surface rounded-3xl p-6 space-y-3">
              <h2 className="text-base font-bold">حلقه حال خانواده</h2>
              <p className="text-xs text-[#6E7D79]">
                افراد خانواده را می‌توانید در بخش «مدیریت ← محتوای شخصی» اضافه یا حذف کنید.
              </p>
              <div className="space-y-2.5">
                {state.familyMembers.map((mem) => (
                  <div
                    key={mem.id}
                    className="p-3 rounded-xl bg-[#F4F6F4] dark:bg-[#1B2925] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <p className="text-sm font-semibold">
                      {mem.name}{' '}
                      <span className="text-xs font-normal text-[#6E7D79]">({mem.role})</span>
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {MOOD_OPTIONS.slice(0, 4).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => onUpdateFamilyMood(mem.id, m.id)}
                          className={`min-h-[32px] px-2.5 rounded-lg text-[11px] cursor-pointer ${
                            mem.mood === m.id
                              ? `${m.softClass} ${m.textClass} font-bold`
                              : 'bg-white dark:bg-[#141F1C] text-[#6E7D79]'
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

          {/* Konkoor focus plan & Parent low-pressure tips */}
          {state.settings.modules.konkoor && (
            <div className="lg:col-span-2 sanctuary-surface rounded-3xl p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="text-base font-bold">همراه کنکور و امتحانات</h2>
                <div className="inline-flex gap-1 p-1 rounded-xl bg-[#EBF0EC] dark:bg-[#1B2925] self-start">
                  <button
                    type="button"
                    onClick={() => setKonkoorRole('student')}
                    className={`min-h-[38px] px-4 rounded-lg text-xs font-semibold cursor-pointer ${
                      konkoorRole === 'student'
                        ? 'bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1311]'
                        : 'text-[#52605C] dark:text-[#9EB0AA]'
                    }`}
                  >
                    برای دانش‌آموز
                  </button>
                  <button
                    type="button"
                    onClick={() => setKonkoorRole('parent')}
                    className={`min-h-[38px] px-4 rounded-lg text-xs font-semibold cursor-pointer ${
                      konkoorRole === 'parent'
                        ? 'bg-[#8E445A] dark:bg-[#E29EB2] text-white dark:text-[#231017]'
                        : 'text-[#52605C] dark:text-[#9EB0AA]'
                    }`}
                  >
                    برای والدین (فشار کمتر)
                  </button>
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
                            ? 'bg-[#E3EFEB] dark:bg-[#19302B] border-[#14534A]/40'
                            : 'bg-[#F4F6F4] dark:bg-[#1B2925] border-transparent'
                        }`}
                      >
                        <p className="text-xs font-bold text-[#14534A] dark:text-[#75C2B2]">
                          روز {toPersianDigits(d.day)} · {d.title}
                        </p>
                        <p className={`text-xs mt-1.5 leading-relaxed ${done ? 'line-through opacity-70' : 'text-[#52605C] dark:text-[#9EB0AA]'}`}>
                          {d.task}
                        </p>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {[
                    {title: 'به‌جای «چقدر خوندی؟» بپرس «الان خسته نیستی؟»', desc: 'پرسیدن مدام درباره ساعت مطالعه، اضطراب فرزندتان را بیشتر و تمرکزش را کمتر می‌کند.'},
                    {title: 'مقایسه با بقیه را کامل کنار بگذارید', desc: 'گفتن درباره رتبه و تلاش فامیل یا دوستان، اعتمادبه‌نفس دانش‌آموز را می‌شکند.'},
                    {title: 'استراحت و خواب را بخشی از درس خواندن بدانید', desc: 'خواب کمتر از ۷ ساعت، حافظه و دقت سر جلسه را به‌شدت پایین می‌آورد.'},
                    {title: 'ارزش او را به نتیجه امتحان گره نزنید', desc: 'این جمله آرامش عمیقی می‌دهد: «هر نتیجه‌ای بگیری، ما کنارت هستیم و دوستت داریم.»'},
                    {title: 'فضای خانه را آرام و بدون تنش نگه دارید', desc: 'بحث‌های مالی یا خانوادگی را از ساعت مطالعه و شب امتحان دور نگه دارید.'},
                  ].map((tip) => (
                    <div key={tip.title} className="p-4 rounded-2xl bg-[#F9EBF0] dark:bg-[#2B1D23] space-y-1">
                      <p className="text-xs font-bold text-[#532131] dark:text-[#F6DCE4]">{tip.title}</p>
                      <p className="text-xs text-[#76384B] dark:text-[#D9B1BE] leading-relaxed">{tip.desc}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
      {subTab === 'estekhareh' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 sanctuary-surface rounded-3xl p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#17211F] dark:text-[#EEF2F0]">
                استخاره با قرآن کریم
              </h2>
              <p className="text-xs text-[#6E7D79] dark:text-[#849690] mt-1 leading-relaxed">
                با آرامش و مشورت تصمیم بگیر؛ این بخش فقط برای تأمل و یادآوری آرامش در مسیر انتخاب است.
              </p>
            </div>
            <input
              type="text"
              value={estIntention}
              onChange={(e) => setEstIntention(e.target.value)}
              placeholder="نیتت را کوتاه بنویس (اختیاری)..."
              className="w-full min-h-[44px] rounded-xl border border-[#DFE6E1] dark:border-[#23332F] bg-[#F4F6F4] dark:bg-[#0C1311] px-3.5 text-sm"
            />
            <button
              type="button"
              onClick={handleDrawEstekhareh}
              className="w-full sm:w-auto min-h-[46px] px-7 rounded-xl bg-[#8E445A] dark:bg-[#E29EB2] text-white dark:text-[#231017] text-sm font-bold cursor-pointer"
            >
              گرفتن استخاره
            </button>

            {estResult && (
              <div className="rounded-2xl bg-[#F9EBF0] dark:bg-[#2B1D23] p-5 space-y-3 border border-[#EBCBD6] dark:border-[#4B2F3B]">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-[#8E445A] dark:text-[#E29EB2]">
                    {estResult.surah} · {estResult.ayah} · صفحه {toPersianDigits(estResult.pageNumber)}
                  </span>
                  <span className="font-bold text-[#532131] dark:text-[#F6DCE4]">
                    نتیجه: {estResult.resultLevel}
                  </span>
                </div>
                <p className="font-poetic text-xl leading-relaxed text-[#17211F] dark:text-[#EEF2F0]">
                  {estResult.arabicSnippet}
                </p>
                <p className="text-sm text-[#52605C] dark:text-[#C5CFCB]">
                  «{estResult.translation}»
                </p>
                <p className="text-xs sm:text-sm font-medium text-[#17211F] dark:text-[#EEF2F0] pt-2 border-t border-[#EBCBD6] dark:border-[#4B2F3B]">
                  {estResult.summary}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <div className="p-3 rounded-xl bg-white/75 dark:bg-black/20">
                    <p className="font-bold text-[#8E445A] dark:text-[#E29EB2]">ازدواج و رابطه</p>
                    <p className="mt-1 text-[#52605C] dark:text-[#B6C2BC]">{estResult.marriageAdvice}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-white/75 dark:bg-black/20">
                    <p className="font-bold text-[#8E445A] dark:text-[#E29EB2]">کار و معامله</p>
                    <p className="mt-1 text-[#52605C] dark:text-[#B6C2BC]">{estResult.transactionAdvice}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    shareInEitaa(
                      `استخاره با قرآن — ${estResult.surah} (${estResult.ayah})\nنتیجه: ${estResult.resultLevel}\n«${estResult.translation}»\n${estResult.summary}`,
                    );
                  }}
                  className="min-h-[40px] px-4 rounded-xl bg-white/85 dark:bg-black/30 text-[#8E445A] dark:text-[#E29EB2] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  اشتراک نتیجه در ایتا
                </button>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 sanctuary-surface rounded-3xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#17211F] dark:text-[#EEF2F0]">
              تاریخچه استخاره‌های اخیر ({toPersianDigits(state.estekharehHistory.length)})
            </h3>
            {state.estekharehHistory.length === 0 ? (
              <p className="text-xs text-[#6E7D79] py-4">هنوز استخاره‌ای ثبت نشده است.</p>
            ) : (
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {state.estekharehHistory.slice(0, 12).map((h) => (
                  <div key={h.id} className="p-3 rounded-xl bg-[#F4F6F4] dark:bg-[#1B2925] text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2 font-bold">
                      <span>{h.surah} · {h.ayah}</span>
                      <span className="text-[#8E445A] dark:text-[#E29EB2]">{h.resultLevel}</span>
                    </div>
                    {h.intention && <p className="text-[#52605C] dark:text-[#B6C2BC]">نیت: {h.intention}</p>}
                    <p className="text-[#6E7D79] text-[11px]">{formatPersianDate(h.createdAt)}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === 'messages' && (
        <div className="sanctuary-surface rounded-3xl p-5 sm:p-6 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#17211F] dark:text-[#EEF2F0]">
                پیام‌های آرامش
              </h2>
              <p className="text-xs text-[#6E7D79] mt-0.5">
                یادآورها و خبرهای کوتاه برنامه برای حال بهتر
              </p>
            </div>
          </div>
          <div className="space-y-3">
            {SANCTUARY_ANNOUNCEMENTS.map((msg) => {
              const isRead = readIds.includes(msg.id);
              return (
                <div
                  key={msg.id}
                  className={`rounded-2xl p-4 border space-y-1.5 transition-colors ${
                    isRead
                      ? 'bg-[#F4F6F4] dark:bg-[#1B2925] border-transparent'
                      : 'bg-[#F9EBF0] dark:bg-[#2B1D23] border-[#EBCBD6] dark:border-[#4B2F3B]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-semibold text-[#8E445A] dark:text-[#E29EB2]">
                        {msg.date}{!isRead ? ' · جدید' : ''}
                      </p>
                      <h3 className="text-sm font-bold text-[#17211F] dark:text-[#EEF2F0] mt-0.5">
                        {msg.title}
                      </h3>
                    </div>
                    {!isRead && (
                      <button
                        type="button"
                        onClick={() => onMarkAnnouncementRead(msg.id)}
                        className="min-h-[32px] px-3 rounded-lg bg-[#8E445A] dark:bg-[#E29EB2] text-white dark:text-[#231017] text-[11px] font-bold cursor-pointer shrink-0"
                      >
                        خواندم
                      </button>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm text-[#52605C] dark:text-[#B6C2BC] leading-relaxed">
                    {msg.body}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Helpful connected flow bar */}
      <div className="pt-2 border-t border-[#DFE6E1] dark:border-[#23332F] flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs font-medium text-[#6E7D79] dark:text-[#849690]">
          دوست داری حس الانت را جایی ثبت کنی یا با کسی حرف بزنی؟
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onJump('growth', 'gratitude')}
            className="min-h-[38px] px-3.5 inline-flex items-center gap-1.5 rounded-xl bg-[#FBF2E1] dark:bg-[#2B2316] text-xs font-semibold text-[#9E6A1C] dark:text-[#E3BE7A] cursor-pointer"
          >
            <Heart className="h-3.5 w-3.5" />
            <span>ثبت شکرگزاری</span>
            <ArrowLeft className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => onJump('companion', 'chat')}
            className="min-h-[38px] px-3.5 inline-flex items-center gap-1.5 rounded-xl bg-[#E8F1FA] dark:bg-[#1A2838] text-xs font-semibold text-[#2E5C8A] dark:text-[#98C2EB] cursor-pointer"
          >
            <MessageCircleHeart className="h-3.5 w-3.5" />
            <span>درددل با همراه</span>
            <ArrowLeft className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => onJump('calm', 'breath')}
            className="min-h-[38px] px-3.5 inline-flex items-center gap-1.5 rounded-xl bg-[#E3F4F0] dark:bg-[#132924] text-xs font-semibold text-[#0F6B5C] dark:text-[#75C2B2] cursor-pointer"
          >
            <Wind className="h-3.5 w-3.5" />
            <span>تنفس آرام</span>
            <ArrowLeft className="h-3 w-3" />
          </button>
        </div>
      </div>
    </div>
  );
}
