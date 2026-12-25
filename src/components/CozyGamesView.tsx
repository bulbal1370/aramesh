import {useMemo, useState} from 'react';
import type {MouseEvent} from 'react';
import {
  ArrowLeft,
  Bird,
  Check,
  Coffee,
  Droplets,
  Egg,
  Heart,
  RotateCcw,
  Sparkles,
  Sprout,
  Sun,
  Waves,
} from 'lucide-react';
import {ambientAudio} from '../lib/audioEngine';
import {triggerHaptic} from '../lib/eitaaSdk';
import {getTodayKey, toPersianDigits} from '../lib/storage';
import type {AppState, CozyGameState, NavTab} from '../types';

interface CozyGamesViewProps {
  state: AppState;
  chimeEnabled: boolean;
  onUpdateCozyGames: (patch: Partial<CozyGameState>, rewardPoints?: number) => void;
  onJump: (tab: NavTab, subTab?: string) => void;
}

type CozyGameId = 'sparrow' | 'plant' | 'eggs' | 'breakfast' | 'pond';
type BreakfastStyleId = 'classic' | 'nimroo' | 'honey' | 'fresh';

const GAME_IMAGES: Record<CozyGameId, string> = {
  sparrow: '/src/assets/images/game_sparrow_perch_1798131916768.jpg',
  plant: '/src/assets/images/game_plant_courtyard_1798131917158.jpg',
  eggs: '/src/assets/images/game_coop_nest_1798131917837.jpg',
  breakfast: '/src/assets/images/game_breakfast_table_1798131916188.jpg',
  pond: '/src/assets/images/game_pond_courtyard_1798132579196.jpg',
};

const PLANT_STAGES = [
  {short: 'بذر', title: 'خاک آماده', hint: 'اول یک بذر کوچک در خاک بکار.'},
  {short: 'جوانه', title: 'جوانه‌ی نازک', hint: 'کمی آب بده تا جوانه جان بگیرد.'},
  {short: 'برگ', title: 'برگ‌های سبز', hint: 'با نور آفتاب و یک دور آبیاری قد می‌کشد.'},
  {short: 'غنچه', title: 'غنچه‌های انار و یاس', hint: 'یک رسیدگی دیگر تا باز شدن شکوفه‌ها مانده.'},
  {short: 'شکوفه', title: 'درختچه‌ی پربار و شاد', hint: 'عالی شد! گیاهت با آرامش کامل شکوفا شده است.'},
] as const;

const SPARROW_MESSAGES = [
  'نفس عمیق بکش؛ همین الان که کنار منی، همه‌چیز آرام‌تر است.',
  'اگر امروز خسته‌ای، لازم نیست سریع بدوی؛ کمی روی شاخه مکث کن.',
  'صدای دلپذیر صبح برای توست؛ شانه‌هایت را پایین بیاور.',
  'قدم‌های کوچک هم تو را به جای خوبی می‌رسانند.',
  'مهربان بودن با خودت زیباترین کاری است که امروز می‌توانی بکنی.',
];

const BREAKFAST_STYLES: Array<{
  id: BreakfastStyleId;
  label: string;
  mainItemLabel: string;
  desc: string;
}> = [
  {id: 'classic', label: 'کلاسیک ایرانی', mainItemLabel: 'مربای آلبالو و کره', desc: 'چای، سنگک، پنیر و گردو، مربای آلبالو'},
  {id: 'nimroo', label: 'نیمروی گرم', mainItemLabel: 'نیمروی تازه', desc: 'چای، سنگک، پنیر و سبزی، نیمرو'},
  {id: 'honey', label: 'سرشیر و عسل', mainItemLabel: 'سرشیر و عسل', desc: 'چای، سنگک، گردو، سرشیر و عسل'},
  {id: 'fresh', label: 'سبک و تازه', mainItemLabel: 'ارده و شیره', desc: 'چای، سنگک، خیار و گوجه، ارده و شیره'},
];

const BASE_ITEMS = [
  {id: 'bread', label: 'نان سنگک تازه'},
  {id: 'tea', label: 'چای دم‌کشیده'},
  {id: 'cheese', label: 'پنیر و گردو'},
  {id: 'greens', label: 'سبزی و خیار و گوجه'},
] as const;

const JOURNEY_STEPS: Array<{id: CozyGameId; short: string}> = [
  {id: 'sparrow', short: '۱. گنجشک'},
  {id: 'plant', short: '۲. گیاه'},
  {id: 'eggs', short: '۳. تخم‌مرغ'},
  {id: 'breakfast', short: '۴. صبحانه'},
  {id: 'pond', short: '۵. حوض ماهی'},
];

export function CozyGamesView({
  state,
  chimeEnabled,
  onUpdateCozyGames,
  onJump,
}: CozyGamesViewProps) {
  const cozy = state.cozyGames;
  const todayKey = getTodayKey();
  const [activeGame, setActiveGame] = useState<CozyGameId>('sparrow');
  const [imgFailed, setImgFailed] = useState<Record<string, boolean>>({});

  // Sparrow interactive states
  const [petAnimating, setPetAnimating] = useState(false);
  const [sparrowHearts, setSparrowHearts] = useState<number[]>([]);
  const [sparrowMsgIdx, setSparrowMsgIdx] = useState(0);

  // Plant interactive states
  const [waterSplashKey, setWaterSplashKey] = useState(0);
  const [sunGlow, setSunGlow] = useState(false);

  // Hen & Eggs interactive states
  const [henStep, setHenStep] = useState<'resting' | 'fed' | 'revealed'>('resting');
  const [eggCollectedIds, setEggCollectedIds] = useState<number[]>([]);
  const [henHappy, setHenHappy] = useState(false);
  const [henHeartKey, setHenHeartKey] = useState(0);

  // Breakfast interactive states
  const [breakfastStyle, setBreakfastStyle] = useState<BreakfastStyleId>(
    (cozy.favoriteBreakfast as BreakfastStyleId) || 'classic',
  );
  const [placedItems, setPlacedItems] = useState<string[]>([]);
  const [breakfastDone, setBreakfastDone] = useState(false);
  const [teaSipKey, setTeaSipKey] = useState(0);

  // Courtyard Pond & Goldfish interactive states
  const [fishTarget, setFishTarget] = useState<{x: number; y: number}>({x: 52, y: 54});
  const [ripples, setRipples] = useState<Array<{id: number; x: number; y: number}>>([]);
  const [flakes, setFlakes] = useState<Array<{id: number; x: number; y: number}>>([]);
  const [petals, setPetals] = useState<Array<{id: number; x: number; y: number; rot: number}>>([
    {id: 1, x: 24, y: 36, rot: 14},
    {id: 2, x: 76, y: 66, rot: -22},
  ]);

  const journeyDoneIds = cozy.journeyDate === todayKey ? cozy.journeyDoneIds || [] : [];

  const markJourneyDone = (stepId: CozyGameId, basePatch: Partial<CozyGameState>, rewardPoints = 0) => {
    const nextDone = journeyDoneIds.includes(stepId)
      ? journeyDoneIds
      : [...journeyDoneIds, stepId];
    onUpdateCozyGames(
      {
        ...basePatch,
        journeyDate: todayKey,
        journeyDoneIds: nextDone,
      },
      rewardPoints + (!journeyDoneIds.includes(stepId) ? 3 : 0),
    );
  };

  // Real connection to Growth Chart, Mood Trend & Assessments (GAD-7 / PHQ-9)
  const wellnessSummary = useMemo(() => {
    const moodScoreMap: Record<string, number> = {
      grateful: 5,
      calm: 4,
      tired: 2,
      anxious: 2,
      numb: 1,
    };
    const recent3 = state.moods.slice(0, 3);
    const prev3 = state.moods.slice(3, 6);
    const avgRecent = recent3.length
      ? recent3.reduce((s, m) => s + (moodScoreMap[m.mood] || 3), 0) / recent3.length
      : 3;
    const avgPrev = prev3.length
      ? prev3.reduce((s, m) => s + (moodScoreMap[m.mood] || 3), 0) / prev3.length
      : avgRecent;
    const improving = recent3.length >= 2 && prev3.length >= 1 && avgRecent > avgPrev;

    const score =
      state.moods.length * 2 +
      state.breathingSessions * 3 +
      state.screenings.length * 5 +
      state.gratitude.length * 2 +
      state.diary.length;

    const unlockedStage = Math.min(4, Math.floor(score / 6));
    const latestMood = state.moods[0]?.mood;
    const latestScreening = state.screenings[0];

    const atmosphere: 'sunny' | 'gentle' | 'twilight' =
      latestMood === 'anxious' || latestMood === 'tired' || latestMood === 'numb'
        ? 'twilight'
        : improving || latestMood === 'grateful' || latestMood === 'calm'
          ? 'sunny'
          : 'gentle';

    const atmosphereLabel =
      atmosphere === 'sunny'
        ? 'نور آفتابی (همسو با حال خوب یا روبه‌رشدت)'
        : atmosphere === 'twilight'
          ? 'نور گرم عصرگاهی (آرام‌بخش برای لحظه‌های خستگی یا نگرانی)'
          : 'نور ملایم حیاط';

    const moodNote =
      latestMood === 'anxious'
        ? 'نور بازی‌ها برای کم کردن دلشوره ملایم‌تر و گرم‌تر شده است'
        : latestMood === 'tired'
          ? 'چند لمس ساده و بی‌عجله برای تازه شدن حال'
          : improving
            ? 'نمودار حالت رو به بهتر شدن است؛ شکوفه‌ها و دوست جدید گنجشک فعال شدند'
            : latestMood === 'grateful'
              ? 'حال خوبت را با آبیاری، صبحانه یا یک گلبرگ روی حوض جشن بگیر'
              : 'با ثبت حال، تنفس یا آزمون‌ها، نور و جزئیات بازی‌ها بیشتر رشد می‌کنند';

    return {
      score,
      unlockedStage,
      latestScreening,
      atmosphere,
      atmosphereLabel,
      moodNote,
      friendBirdUnlocked: score >= 8 || cozy.sparrowPets >= 8,
    };
  }, [state.moods, state.breathingSessions, state.screenings, state.gratitude, state.diary, cozy.sparrowPets]);

  const atmosphereOverlay =
    wellnessSummary.atmosphere === 'sunny'
      ? 'bg-gradient-to-bl from-[#FBE29D]/22 via-transparent to-transparent'
      : wellnessSummary.atmosphere === 'twilight'
        ? 'bg-gradient-to-t from-[#1E2B33]/35 via-[#D4975A]/12 to-[#1D3540]/20'
        : 'bg-transparent';

  const currentStageIdx = Math.max(0, Math.min(4, cozy.plantStage));
  const currentPlantStage = PLANT_STAGES[currentStageIdx];
  const canGrowFromWellness = wellnessSummary.unlockedStage > currentStageIdx;
  const sparrowTrustLabel =
    cozy.sparrowPets >= 12 ? 'صمیمی و شاد' : cozy.sparrowPets >= 4 ? 'آرام و راحت' : 'تازه‌وارد و خجالتی';

  // Handlers
  const handlePetSparrow = () => {
    triggerHaptic('soft');
    if (chimeEnabled) ambientAudio.playSparrowChirp();
    const nextPets = cozy.sparrowPets + 1;
    const id = Date.now() + Math.floor(Math.random() * 100);
    setPetAnimating(true);
    setSparrowHearts((prev) => [...prev.slice(-4), id]);
    setSparrowMsgIdx(nextPets % SPARROW_MESSAGES.length);
    markJourneyDone('sparrow', {sparrowPets: nextPets}, nextPets % 3 === 0 ? 4 : 0);
    window.setTimeout(() => setPetAnimating(false), 650);
    window.setTimeout(() => {
      setSparrowHearts((prev) => prev.filter((x) => x !== id));
    }, 1150);
  };

  const handlePlantCare = (action: 'seed' | 'water' | 'sun' | 'bloom' | 'reset') => {
    if (action === 'reset') {
      triggerHaptic('light');
      onUpdateCozyGames({plantStage: 0});
      return;
    }
    if (action === 'water') {
      triggerHaptic('light');
      if (chimeEnabled) ambientAudio.playWaterDrop();
      setWaterSplashKey((k) => k + 1);
      const nextStage = Math.min(4, currentStageIdx + 1);
      markJourneyDone(
        'plant',
        {plantWaterCount: cozy.plantWaterCount + 1, plantStage: nextStage},
        nextStage > currentStageIdx ? 6 : 2,
      );
      return;
    }
    if (action === 'sun') {
      triggerHaptic('soft');
      if (chimeEnabled) ambientAudio.playPopSoft(640);
      setSunGlow(true);
      const nextStage = Math.min(4, currentStageIdx + 1);
      markJourneyDone('plant', {plantStage: nextStage}, nextStage > currentStageIdx ? 6 : 2);
      window.setTimeout(() => setSunGlow(false), 1200);
      return;
    }
    if (action === 'bloom') {
      triggerHaptic('success');
      if (chimeEnabled) ambientAudio.playPopSoft(700);
      markJourneyDone('plant', {plantStage: wellnessSummary.unlockedStage}, 8);
      return;
    }
    triggerHaptic('light');
    if (chimeEnabled) ambientAudio.playPopSoft(480);
    markJourneyDone('plant', {plantStage: 1}, 4);
  };

  const handleFeedHen = () => {
    triggerHaptic('soft');
    if (chimeEnabled) ambientAudio.playHenCluck();
    setHenStep('fed');
    setHenHappy(true);
    window.setTimeout(() => setHenHappy(false), 700);
  };

  const handlePetHen = () => {
    triggerHaptic('soft');
    if (chimeEnabled) ambientAudio.playHenCluck();
    setHenHappy(true);
    setHenHeartKey((k) => k + 1);
    setHenStep('revealed');
    window.setTimeout(() => setHenHappy(false), 700);
  };

  const handleCollectEgg = (eggId: number) => {
    if (eggCollectedIds.includes(eggId)) return;
    if (chimeEnabled) ambientAudio.playPopSoft(520 + eggId * 55);
    const next = [...eggCollectedIds, eggId];
    triggerHaptic(next.length === 3 ? 'success' : 'light');
    setEggCollectedIds(next);
    markJourneyDone(
      'eggs',
      {eggsCollected: cozy.eggsCollected + 1},
      next.length === 3 ? 8 : 2,
    );
  };

  const handleResetHen = () => {
    setHenStep('resting');
    setEggCollectedIds([]);
  };

  const activeStyle = BREAKFAST_STYLES.find((s) => s.id === breakfastStyle) || BREAKFAST_STYLES[0];
  const allBreakfastItems = [...BASE_ITEMS, {id: 'main', label: activeStyle.mainItemLabel}];

  const handlePlaceBreakfastItem = (itemId: string) => {
    if (placedItems.includes(itemId)) return;
    if (chimeEnabled) ambientAudio.playPopSoft(itemId === 'tea' ? 680 : 510);
    const next = [...placedItems, itemId];
    triggerHaptic(next.length === allBreakfastItems.length ? 'success' : 'light');
    setPlacedItems(next);
    if (next.length === allBreakfastItems.length) {
      setBreakfastDone(true);
      markJourneyDone(
        'breakfast',
        {breakfastsMade: cozy.breakfastsMade + 1, favoriteBreakfast: breakfastStyle},
        10,
      );
    }
  };

  const handleSipTea = () => {
    triggerHaptic('soft');
    if (chimeEnabled) ambientAudio.playGentleChime(588);
    setTeaSipKey((k) => k + 1);
  };

  const handleRestartBreakfast = () => {
    setPlacedItems([]);
    setBreakfastDone(false);
  };

  const triggerRipple = (x: number, y: number) => {
    const id = Date.now() + Math.floor(Math.random() * 999);
    setRipples((prev) => [...prev.slice(-4), {id, x, y}]);
    setFishTarget({
      x: Math.max(22, Math.min(78, x)),
      y: Math.max(28, Math.min(74, y)),
    });
    window.setTimeout(() => {
      setRipples((prev) => prev.filter((r) => r.id !== id));
    }, 1150);
  };

  const handlePondClick = (e: MouseEvent<HTMLDivElement>) => {
    triggerHaptic('soft');
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    if (chimeEnabled) ambientAudio.playWaterRipple();
    triggerRipple(x, y);
  };

  const handleFeedFish = () => {
    triggerHaptic('light');
    if (chimeEnabled) ambientAudio.playWaterRipple();
    const tx = 35 + Math.random() * 30;
    const ty = 38 + Math.random() * 24;
    const newFlakes = [0, 1, 2, 3].map((idx) => ({
      id: Date.now() + idx,
      x: tx + (Math.random() - 0.5) * 14,
      y: ty + (Math.random() - 0.5) * 10,
    }));
    setFlakes((prev) => [...prev.slice(-6), ...newFlakes]);
    triggerRipple(tx, ty);
    markJourneyDone('pond', {pondFeeds: (cozy.pondFeeds || 0) + 1}, 4);
    window.setTimeout(() => {
      setFlakes((prev) => prev.filter((f) => !newFlakes.some((nf) => nf.id === f.id)));
    }, 4500);
  };

  const handleDropPetal = () => {
    triggerHaptic('soft');
    if (chimeEnabled) ambientAudio.playPopSoft(640);
    const px = 22 + Math.random() * 56;
    const py = 28 + Math.random() * 44;
    setPetals((prev) => [...prev.slice(-7), {id: Date.now(), x: px, y: py, rot: Math.round(Math.random() * 360)}]);
    triggerRipple(px, py);
    markJourneyDone('pond', {petalsDropped: (cozy.petalsDropped || 0) + 1}, 2);
  };

  const gameTabs: Array<{
    id: CozyGameId;
    label: string;
    desc: string;
    icon: typeof Bird;
  }> = [
    {id: 'sparrow', label: 'نوازش گنجشک', desc: `${toPersianDigits(cozy.sparrowPets)} بار نوازش`, icon: Bird},
    {id: 'plant', label: 'رشد و آبیاری گیاه', desc: currentPlantStage.title, icon: Sprout},
    {id: 'eggs', label: 'برداشتن تخم‌مرغ', desc: `${toPersianDigits(cozy.eggsCollected)} عدد در سبد`, icon: Egg},
    {id: 'breakfast', label: 'صبحانه‌ی دلخواه', desc: `${toPersianDigits(cozy.breakfastsMade)} سفره`, icon: Coffee},
    {id: 'pond', label: 'حوض و ماهی قرمز', desc: `${toPersianDigits(cozy.pondFeeds || 0)} بار غذا`, icon: Waves},
  ];

  return (
    <div className="space-y-5">
      {/* Unboxed Growth Chart & Assessment Connection Header */}
      <div className="space-y-3 pb-4 border-b border-[var(--border)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[var(--ink)]">
              بازی‌های گرافیکی و مراقبت آرام
            </h2>
            <p className="text-xs text-[var(--ink-secondary)] mt-0.5 leading-relaxed">
              {wellnessSummary.moodNote}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onJump('growth', 'mood')}
              className="min-h-[36px] px-3 inline-flex items-center gap-1 rounded-xl bg-[#FBF2E1] dark:bg-[#2B2316] text-xs font-semibold text-[#9E6A1C] dark:text-[#E3BE7A] cursor-pointer whitespace-nowrap"
            >
              <span>نمودار رشد</span>
              <ArrowLeft className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => onJump('growth', 'tests')}
              className="min-h-[36px] px-3 inline-flex items-center gap-1 rounded-xl bg-[#E2F1EE] dark:bg-[#1B332E] text-xs font-semibold text-[#14635C] dark:text-[#78C6B7] cursor-pointer whitespace-nowrap"
            >
              <span>آزمون‌ها</span>
              <ArrowLeft className="h-3 w-3" />
            </button>
          </div>
        </div>

        {/* Dynamic mood/growth metrics line */}
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--ink-muted)] tabular-nums">
          <span>امتیاز رشد بازی‌ها: {toPersianDigits(wellnessSummary.score)}</span>
          <span aria-hidden="true">·</span>
          <span>تنفس: {toPersianDigits(state.breathingSessions)}</span>
          <span aria-hidden="true">·</span>
          <span>آزمون‌ها: {toPersianDigits(state.screenings.length)}</span>
          {wellnessSummary.latestScreening && (
            <>
              <span aria-hidden="true">·</span>
              <span>آخرین آزمون: {wellnessSummary.latestScreening.severity}</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span>فضای نور: {wellnessSummary.atmosphereLabel}</span>
        </div>

        {/* Guided 5-step Daily Calming Ritual */}
        <div className="pt-1 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold text-[var(--ink-secondary)] ml-1 tabular-nums">
            مسیر مرحله‌ای امروز ({toPersianDigits(journeyDoneIds.length)}/۵):
          </span>
          {JOURNEY_STEPS.map((st) => {
            const done = journeyDoneIds.includes(st.id);
            const active = activeGame === st.id;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => setActiveGame(st.id)}
                className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                  done
                    ? 'bg-[#E2F1EE] dark:bg-[#1B332E] text-[#14635C] dark:text-[#78C6B7]'
                    : active
                      ? 'bg-[#221F1A] dark:bg-[#F4EFE6] text-white dark:text-[#101716]'
                      : 'bg-[#F2EBE0] dark:bg-[#202D2A] text-[var(--ink-secondary)]'
                }`}
              >
                {done && <Check className="h-3 w-3" />}
                <span>{st.short}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Game Selector Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
        {gameTabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeGame === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveGame(tab.id)}
              className={`min-h-[60px] text-right p-3 rounded-2xl border transition-colors cursor-pointer flex items-center gap-2.5 ${
                active
                  ? 'bg-[#14635C] dark:bg-[#78C6B7] border-transparent text-white dark:text-[#101716]'
                  : 'sanctuary-surface text-[var(--ink)] hover:border-[#14635C]/45'
              }`}
            >
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                  active
                    ? 'bg-white/20 dark:bg-black/15'
                    : 'bg-[#E2F1EE] dark:bg-[#1B332E] text-[#14635C] dark:text-[#78C6B7]'
                }`}
              >
                <Icon className="h-4.5 w-4.5" />
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-bold truncate whitespace-nowrap">
                  {tab.label}
                </span>
                <span
                  className={`block text-[11px] truncate mt-0.5 tabular-nums ${
                    active ? 'text-white/85 dark:text-[#101716]/75' : 'text-[var(--ink-muted)]'
                  }`}
                >
                  {tab.desc}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Scene 1: Sparrow Petting (with growth-unlocked second friend bird!) */}
      {activeGame === 'sparrow' && (
        <div className="sanctuary-surface rounded-3xl overflow-hidden">
          <div className="relative aspect-[16/10] sm:aspect-[16/9] w-full overflow-hidden bg-gradient-to-br from-[#D7ECE6] to-[#F3E6D1]">
            {!imgFailed.sparrow && (
              <img
                src={GAME_IMAGES.sparrow}
                alt="پنجره آفتابی حیاط ایرانی با شاخه چوبی برای گنجشک"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed((p) => ({...p, sparrow: true}))}
                className="absolute inset-0 h-full w-full object-cover"
              />
            )}
            <div className={`absolute inset-0 pointer-events-none transition-colors duration-700 ${atmosphereOverlay}`} />
            <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent pointer-events-none" />

            {/* Growth-unlocked small second friendly sparrow */}
            {wellnessSummary.friendBirdUnlocked && (
              <div
                className="pointer-events-none absolute left-[24%] sm:left-[28%] bottom-[31%] sm:bottom-[34%] animate-cozy-pop"
                title="دوست تازه‌ی گنجشک (بازشده با رشد حال تو)"
              >
                <svg viewBox="0 0 120 100" className="w-20 h-16 sm:w-28 sm:h-24 drop-shadow-md animate-cozy-bob">
                  <g stroke="#7A5233" strokeWidth="3" strokeLinecap="round">
                    <line x1="52" y1="74" x2="50" y2="88" />
                    <line x1="68" y1="74" x2="70" y2="88" />
                  </g>
                  <path d="M28 60 L10 46 L18 65 L32 69 Z" fill="#63452E" />
                  <ellipse cx="60" cy="58" rx="28" ry="22" fill="#F8EFE0" />
                  <path d="M35 54 C38 30, 72 26, 86 44 C78 56, 56 62, 35 54 Z" fill="#8C735B" />
                  <circle cx="80" cy="39" r="15" fill="#7D6249" />
                  <ellipse cx="84" cy="43" rx="9" ry="7" fill="#F8EFE0" />
                  <polygon points="94,38 106,42 94,46" fill="#E3AA47" />
                  <circle cx="86" cy="37" r="2.7" fill="#2B2118" />
                </svg>
              </div>
            )}

            {/* Main Interactive Sparrow */}
            <button
              type="button"
              onClick={handlePetSparrow}
              aria-label="نوازش گنجشک"
              className="absolute left-[50%] sm:left-[56%] bottom-[26%] sm:bottom-[30%] -translate-x-1/2 cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/80 rounded-full p-2"
            >
              {sparrowHearts.map((hid, idx) => (
                <span
                  key={hid}
                  className="pointer-events-none absolute -top-4 text-[#D95B50] animate-cozy-float"
                  style={{left: `${22 + (idx % 3) * 26}%`}}
                >
                  <Heart className="h-6 w-6 fill-[#E06458]" />
                </span>
              ))}

              <svg
                viewBox="0 0 180 150"
                className={`w-36 h-32 sm:w-48 sm:h-40 drop-shadow-md transition-transform duration-200 ${
                  petAnimating ? 'scale-105 -translate-y-1.5' : 'animate-cozy-bob'
                }`}
              >
                <g stroke="#8A5E3B" strokeWidth="4" strokeLinecap="round">
                  <line x1="80" y1="114" x2="78" y2="132" />
                  <line x1="102" y1="114" x2="104" y2="132" />
                </g>
                <path
                  d="M44 92 L12 68 L22 96 L46 104 Z"
                  fill="#6D4B33"
                  style={{
                    transformOrigin: '46px 96px',
                    transform: petAnimating ? 'rotate(-10deg)' : 'rotate(0deg)',
                    transition: 'transform 180ms ease',
                  }}
                />
                <ellipse cx="92" cy="88" rx="44" ry="34" fill="#F6EBDC" />
                <path d="M52 80 C56 42, 108 36, 128 64 C118 82, 86 92, 52 80 Z" fill="#9A6842" />
                <path
                  d="M58 84 C68 62, 104 60, 114 82 C100 98, 72 102, 58 84 Z"
                  fill="#7D5031"
                  style={{
                    transformOrigin: '86px 76px',
                    transform: petAnimating ? 'rotate(-12deg) translateY(-4px)' : 'rotate(0deg)',
                    transition: 'transform 180ms ease',
                  }}
                />
                <path d="M68 86 Q86 78 104 84" stroke="#C89E74" strokeWidth="2.5" fill="none" strokeLinecap="round" />
                <circle cx="122" cy="56" r="24" fill="#8C5936" />
                <ellipse cx="128" cy="61" rx="14" ry="11" fill="#F6EBDC" />
                <circle cx="125" cy="66" r="4.5" fill="#E69A8D" fillOpacity={petAnimating ? '0.9' : '0.45'} />
                <polygon points="142,54 160,60 142,66" fill="#E0A545" />
                {petAnimating ? (
                  <path d="M124 53 Q130 47 136 53" stroke="#2B2118" strokeWidth="3.2" fill="none" strokeLinecap="round" />
                ) : (
                  <>
                    <circle cx="131" cy="53" r="4" fill="#2B2118" />
                    <circle cx="132.5" cy="51.5" r="1.4" fill="#FFFFFF" />
                  </>
                )}
              </svg>
            </button>

            <div className="absolute bottom-3 right-3 left-3 sm:left-auto flex items-center gap-2 text-xs text-white bg-black/50 backdrop-blur-sm rounded-xl px-3.5 py-2">
              <span>حالت گنجشک: {sparrowTrustLabel}</span>
              {wellnessSummary.friendBirdUnlocked && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>دوست تازه‌اش هم آمده</span>
                </>
              )}
            </div>
          </div>

          <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1 max-w-xl">
              <p className="text-xs font-semibold text-[#14635C] dark:text-[#78C6B7]">
                پیام آرام گنجشک
              </p>
              <p className="text-sm sm:text-base font-medium text-[var(--ink)] leading-relaxed">
                «{SPARROW_MESSAGES[sparrowMsgIdx]}»
              </p>
            </div>
            <button
              type="button"
              onClick={handlePetSparrow}
              className="min-h-[46px] px-6 inline-flex items-center justify-center gap-2 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-sm font-bold cursor-pointer whitespace-nowrap shrink-0 hover:bg-[#0E4C46]"
            >
              <Heart className="h-4 w-4" />
              <span>نوازش آرام</span>
            </button>
          </div>
        </div>
      )}

      {/* Scene 2: Planting & Growing Courtyard Plant */}
      {activeGame === 'plant' && (
        <div className="sanctuary-surface rounded-3xl overflow-hidden">
          <div className="relative aspect-[16/10] sm:aspect-[16/9] w-full overflow-hidden bg-gradient-to-br from-[#F0E3CE] to-[#D4E4D8]">
            {!imgFailed.plant && (
              <img
                src={GAME_IMAGES.plant}
                alt="گلدان سفالی در حیاط آفتابی ایرانی"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed((p) => ({...p, plant: true}))}
                className="absolute inset-0 h-full w-full object-cover"
              />
            )}
            <div className={`absolute inset-0 pointer-events-none transition-colors duration-700 ${atmosphereOverlay}`} />

            {sunGlow && (
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-bl from-[#F8D97A]/50 via-[#F8D97A]/18 to-transparent pointer-events-none animate-enter"
              />
            )}

            {waterSplashKey > 0 && (
              <div
                key={waterSplashKey}
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 -translate-x-1/2 top-[22%] w-32 h-28 flex justify-around"
              >
                {[0, 1, 2, 3, 4].map((d) => (
                  <span
                    key={d}
                    className="h-4 w-2.5 rounded-full bg-[#4AA9B8] animate-cozy-drop"
                    style={{animationDelay: `${d * 90}ms`}}
                  />
                ))}
              </div>
            )}

            <div className="pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-[39%] sm:bottom-[41%] w-48 sm:w-64 h-44 sm:h-56 flex items-end justify-center">
              <svg viewBox="0 0 220 220" className="w-full h-full drop-shadow-sm">
                {currentStageIdx === 0 && (
                  <g className="animate-cozy-pop">
                    <ellipse cx="110" cy="198" rx="18" ry="6" fill="#6F4C30" />
                    <ellipse cx="110" cy="192" rx="7" ry="5" fill="#C9A25E" />
                  </g>
                )}
                {currentStageIdx >= 1 && (
                  <g className="animate-cozy-pop">
                    <path
                      d={
                        currentStageIdx === 1
                          ? 'M110 202 Q108 176 110 156'
                          : currentStageIdx === 2
                            ? 'M110 202 Q105 162 112 118'
                            : 'M110 202 Q104 150 112 86'
                      }
                      stroke="#3B7A4A"
                      strokeWidth={currentStageIdx >= 3 ? '9' : '6'}
                      strokeLinecap="round"
                      fill="none"
                    />
                    <path d="M110 162 Q86 146 76 164 Q94 176 110 162 Z" fill="#59A364" />
                    <path d="M110 160 Q134 142 146 160 Q126 174 110 160 Z" fill="#4B9155" />
                  </g>
                )}
                {currentStageIdx >= 2 && (
                  <g className="animate-cozy-pop">
                    <path d="M108 142 Q80 120 66 106" stroke="#3B7A4A" strokeWidth="5" strokeLinecap="round" fill="none" />
                    <path d="M112 132 Q142 112 158 98" stroke="#3B7A4A" strokeWidth="5" strokeLinecap="round" fill="none" />
                    <ellipse cx="64" cy="104" rx="18" ry="10" transform="rotate(-25 64 104)" fill="#4B9155" />
                    <ellipse cx="82" cy="118" rx="16" ry="9" transform="rotate(-15 82 118)" fill="#63AE6D" />
                    <ellipse cx="158" cy="96" rx="19" ry="10" transform="rotate(24 158 96)" fill="#4B9155" />
                    <ellipse cx="138" cy="112" rx="16" ry="9" transform="rotate(14 138 112)" fill="#63AE6D" />
                    <ellipse cx="110" cy="110" rx="17" ry="10" fill="#59A364" />
                  </g>
                )}
                {currentStageIdx >= 3 && (
                  <g className="animate-cozy-pop">
                    <path d="M110 100 Q84 74 78 58" stroke="#3B7A4A" strokeWidth="4" strokeLinecap="round" fill="none" />
                    <path d="M112 96 Q138 70 144 56" stroke="#3B7A4A" strokeWidth="4" strokeLinecap="round" fill="none" />
                    <circle cx="110" cy="76" r="24" fill="#3D834B" />
                    <circle cx="80" cy="74" r="18" fill="#4E965A" />
                    <circle cx="140" cy="74" r="18" fill="#4E965A" />
                    <circle cx="98" cy="54" r="6" fill="#E39E8C" />
                    <circle cx="128" cy="60" r="6" fill="#E39E8C" />
                  </g>
                )}
                {currentStageIdx >= 4 && (
                  <g className="animate-cozy-pop">
                    <circle cx="110" cy="62" r="10" fill="#D1493A" />
                    <circle cx="74" cy="82" r="8.5" fill="#C94133" />
                    <circle cx="144" cy="80" r="8.5" fill="#C94133" />
                    <circle cx="92" cy="50" r="6.5" fill="#FFF9F0" />
                    <circle cx="128" cy="48" r="6.5" fill="#FFF9F0" />
                    <circle cx="112" cy="90" r="6" fill="#FFF9F0" />
                    <circle cx="62" cy="100" r="5.5" fill="#FFF9F0" />
                    <circle cx="158" cy="94" r="5.5" fill="#FFF9F0" />
                  </g>
                )}
              </svg>
            </div>

            <div className="absolute bottom-3 right-3 text-xs text-white bg-black/55 backdrop-blur-sm rounded-xl px-3.5 py-2 tabular-nums">
              مرحله {toPersianDigits(currentStageIdx + 1)} از ۵ · {currentPlantStage.title}
            </div>
          </div>

          <div className="p-5 sm:p-6 space-y-4">
            {/* Visual 5-Stage Growth Bar */}
            <div className="grid grid-cols-5 gap-1.5">
              {PLANT_STAGES.map((st, idx) => (
                <div key={st.short} className="space-y-1 text-center">
                  <div
                    className={`h-2 rounded-full transition-colors ${
                      idx <= currentStageIdx
                        ? 'bg-[#14635C] dark:bg-[#78C6B7]'
                        : 'bg-[#E4DACA] dark:bg-[#2A3B37]'
                    }`}
                  />
                  <span
                    className={`block text-[10px] font-semibold ${
                      idx === currentStageIdx
                        ? 'text-[#14635C] dark:text-[#78C6B7]'
                        : 'text-[var(--ink-muted)]'
                    }`}
                  >
                    {st.short}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <p className="text-sm font-medium text-[var(--ink)]">{currentPlantStage.hint}</p>
              <p className="text-xs text-[var(--ink-muted)] tabular-nums">
                دفعات آبیاری: {toPersianDigits(cozy.plantWaterCount)}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {currentStageIdx === 0 && (
                <button
                  type="button"
                  onClick={() => handlePlantCare('seed')}
                  className="min-h-[44px] px-5 inline-flex items-center gap-2 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-xs sm:text-sm font-bold cursor-pointer"
                >
                  <Sprout className="h-4 w-4" />
                  <span>کاشت بذر</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => handlePlantCare('water')}
                className="min-h-[44px] px-5 inline-flex items-center gap-2 rounded-xl bg-[#2E6FA8] dark:bg-[#82B4E5] text-white dark:text-[#0E1A26] text-xs sm:text-sm font-bold cursor-pointer"
              >
                <Droplets className="h-4 w-4" />
                <span>آبیاری گیاه</span>
              </button>
              <button
                type="button"
                onClick={() => handlePlantCare('sun')}
                className="min-h-[44px] px-5 inline-flex items-center gap-2 rounded-xl bg-[#B57B1C] dark:bg-[#E5BE75] text-white dark:text-[#1D160B] text-xs sm:text-sm font-bold cursor-pointer"
              >
                <Sun className="h-4 w-4" />
                <span>نور آفتاب</span>
              </button>
              {canGrowFromWellness && (
                <button
                  type="button"
                  onClick={() => handlePlantCare('bloom')}
                  className="min-h-[44px] px-5 inline-flex items-center gap-1.5 rounded-xl bg-[#8E445A] dark:bg-[#E29EB2] text-white dark:text-[#231017] text-xs sm:text-sm font-bold cursor-pointer"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>رشد با نمودار و آزمون</span>
                </button>
              )}
              {currentStageIdx >= 4 && (
                <button
                  type="button"
                  onClick={() => handlePlantCare('reset')}
                  className="min-h-[44px] px-4 inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] text-xs sm:text-sm text-[var(--ink-secondary)] cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>کاشت گیاه جدید</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Scene 3: Gathering Warm Eggs from Under the Hen (with wicker basket!) */}
      {activeGame === 'eggs' && (
        <div className="sanctuary-surface rounded-3xl overflow-hidden">
          <div className="relative aspect-[16/10] sm:aspect-[16/9] w-full overflow-hidden bg-gradient-to-br from-[#F2E0BE] to-[#D9C7A1]">
            {!imgFailed.eggs && (
              <img
                src={GAME_IMAGES.eggs}
                alt="لانه‌ی گرم و پرکاه مرغ محلی"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed((p) => ({...p, eggs: true}))}
                className="absolute inset-0 h-full w-full object-cover"
              />
            )}
            <div className={`absolute inset-0 pointer-events-none transition-colors duration-700 ${atmosphereOverlay}`} />

            {/* Woven Basket in bottom-left filling visually with collected eggs */}
            <div className="pointer-events-none absolute left-3 sm:left-5 bottom-3 sm:bottom-5 w-20 sm:w-28 drop-shadow-md">
              <svg viewBox="0 0 110 86" className="w-full h-auto">
                {eggCollectedIds.slice(0, 3).map((eid, idx) => (
                  <ellipse
                    key={eid}
                    cx={36 + idx * 19}
                    cy={idx === 1 ? 30 : 35}
                    rx="11"
                    ry="14"
                    fill="#FBF2E4"
                    stroke="#D1B58B"
                    strokeWidth="2"
                  />
                ))}
                <path d="M18 42 Q55 34 92 42 L82 78 Q55 83 28 78 Z" fill="#C49152" stroke="#8C602D" strokeWidth="2.5" />
                <path d="M22 52 Q55 46 88 52 M24 63 Q55 58 86 63 M27 72 Q55 68 83 72" stroke="#9B6E36" strokeWidth="2" fill="none" />
                <path d="M16 42 Q55 36 94 42" stroke="#7A5224" strokeWidth="5" strokeLinecap="round" fill="none" />
              </svg>
            </div>

            {henStep !== 'resting' && (
              <div className="pointer-events-none absolute left-[28%] bottom-[24%] flex gap-2 animate-cozy-pop">
                {[0, 1, 2, 3, 4].map((g) => (
                  <span key={g} className="h-2 w-3.5 rounded-full bg-[#DFB14B] border border-[#9E7524]/40 rotate-12" />
                ))}
              </div>
            )}

            {henStep === 'revealed' && (
              <div className="absolute left-1/2 -translate-x-1/2 bottom-[25%] sm:bottom-[26%] flex items-end gap-2 sm:gap-3 z-10">
                {[1, 2, 3].map((eggId) => {
                  const collected = eggCollectedIds.includes(eggId);
                  if (collected) return null;
                  return (
                    <button
                      key={eggId}
                      type="button"
                      onClick={() => handleCollectEgg(eggId)}
                      aria-label={`برداشتن تخم‌مرغ ${toPersianDigits(eggId)}`}
                      className="cursor-pointer transition-transform hover:-translate-y-1.5 active:scale-95 animate-cozy-pop focus-visible:outline-none"
                    >
                      <svg viewBox="0 0 60 76" className="w-12 h-14 sm:w-16 sm:h-20 drop-shadow-md">
                        <ellipse cx="30" cy="40" rx="22" ry="28" fill="#FBF2E4" stroke="#D5BC96" strokeWidth="2" />
                        <ellipse cx="23" cy="28" rx="6" ry="9" fill="#FFFFFF" fillOpacity="0.6" transform="rotate(-18 23 28)" />
                        <circle cx="38" cy="46" r="2.2" fill="#CFA97F" />
                        <circle cx="28" cy="54" r="1.8" fill="#CFA97F" />
                      </svg>
                    </button>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              onClick={henStep === 'resting' ? handleFeedHen : handlePetHen}
              aria-label="تعامل با مرغ محلی"
              className={`absolute bottom-[24%] sm:bottom-[26%] cursor-pointer transition-all duration-500 ease-out focus-visible:outline-none ${
                henStep === 'revealed'
                  ? 'left-[64%] sm:left-[66%] -translate-x-1/2 scale-90'
                  : 'left-1/2 -translate-x-1/2 scale-100'
              }`}
            >
              {henHeartKey > 0 && (
                <span key={henHeartKey} className="pointer-events-none absolute -top-4 left-1/2 -translate-x-1/2 animate-cozy-float">
                  <Heart className="h-6 w-6 text-[#D95B50] fill-[#E06458]" />
                </span>
              )}
              <svg
                viewBox="0 0 200 165"
                className={`w-40 h-32 sm:w-52 sm:h-44 drop-shadow-lg ${
                  henHappy ? 'scale-105' : 'animate-cozy-bob'
                }`}
              >
                <path d="M116 42 C116 24, 130 24, 132 36 C138 22, 150 28, 146 42 C154 34, 162 42, 152 50 Z" fill="#C84638" />
                <path d="M52 96 L20 64 L32 104 L52 114 Z" fill="#C99A63" />
                <path d="M46 102 L14 88 L36 116 Z" fill="#A67442" />
                <ellipse cx="102" cy="106" rx="64" ry="44" fill="#FBF0DC" />
                <path d="M66 102 C78 76, 122 80, 128 112 C112 132, 74 128, 66 102 Z" fill="#EAD4B0" stroke="#D3B587" strokeWidth="2" />
                <circle cx="136" cy="68" r="28" fill="#FBF0DC" />
                <circle cx="160" cy="76" r="6" fill="#C84638" />
                <polygon points="159,64 180,70 159,76" fill="#E39D36" />
                <circle cx="143" cy="76" r="5" fill="#E89D90" fillOpacity="0.5" />
                {henHappy || henStep === 'revealed' ? (
                  <path d="M138 64 Q144 58 150 64" stroke="#2B2118" strokeWidth="3.2" fill="none" strokeLinecap="round" />
                ) : (
                  <>
                    <circle cx="144" cy="63" r="4.2" fill="#2B2118" />
                    <circle cx="145.5" cy="61.5" r="1.4" fill="#FFFFFF" />
                  </>
                )}
              </svg>
            </button>

            <div className="absolute bottom-3 right-3 text-xs text-white bg-black/55 backdrop-blur-sm rounded-xl px-3.5 py-2 tabular-nums">
              سبد این دور: {toPersianDigits(eggCollectedIds.length)} از ۳
            </div>
          </div>

          <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[#9E6A1C] dark:text-[#E3BE7A]">
                {henStep === 'resting'
                  ? 'قدم ۱: اول کمی دانه بریز'
                  : henStep === 'fed'
                    ? 'قدم ۲: مرغ را آرام نوازش کن تا کنار برود'
                    : eggCollectedIds.length < 3
                      ? 'قدم ۳: روی هر تخم‌مرغ تازه بزن تا داخل سبد برود'
                      : 'آفرین! هر سه تخم‌مرغ تازه را برداشتی'}
              </p>
              <p className="text-sm text-[var(--ink-secondary)]">
                {eggCollectedIds.length === 3
                  ? 'الان می‌توانی با همین تخم‌مرغ‌های تازه، صبحانه‌ی دلخواهت را بچینی!'
                  : 'این بازی با حوصله و بدون عجله انجام می‌شود.'}
              </p>
            </div>

            <div className="flex flex-wrap gap-2 shrink-0">
              {henStep === 'resting' && (
                <button
                  type="button"
                  onClick={handleFeedHen}
                  className="min-h-[44px] px-5 rounded-xl bg-[#B57B1C] dark:bg-[#E5BE75] text-white dark:text-[#1D160B] text-sm font-bold cursor-pointer"
                >
                  دانه دادن به مرغ
                </button>
              )}
              {henStep === 'fed' && (
                <button
                  type="button"
                  onClick={handlePetHen}
                  className="min-h-[44px] px-5 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-sm font-bold cursor-pointer"
                >
                  نوازش آرام مرغ
                </button>
              )}
              {henStep === 'revealed' && eggCollectedIds.length === 3 && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setBreakfastStyle('nimroo');
                      setActiveGame('breakfast');
                    }}
                    className="min-h-[44px] px-5 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-xs sm:text-sm font-bold cursor-pointer"
                  >
                    چیدن صبحانه با این تخم‌مرغ‌ها
                  </button>
                  <button
                    type="button"
                    onClick={handleResetHen}
                    className="min-h-[44px] px-4 inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] text-xs sm:text-sm cursor-pointer"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>دور جدید</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Scene 4: Preparing Favorite Iranian Breakfast (with tea sip!) */}
      {activeGame === 'breakfast' && (
        <div className="sanctuary-surface rounded-3xl overflow-hidden">
          <div className="relative aspect-[16/10] sm:aspect-[16/9] w-full overflow-hidden bg-gradient-to-br from-[#DFC59F] to-[#B78F64]">
            {!imgFailed.breakfast && (
              <img
                src={GAME_IMAGES.breakfast}
                alt="سفره‌ی صبحانه‌ی چوبی ایرانی با حاشیه‌ی فیروزه‌ای"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed((p) => ({...p, breakfast: true}))}
                className="absolute inset-0 h-full w-full object-cover"
              />
            )}
            <div className={`absolute inset-0 pointer-events-none transition-colors duration-700 ${atmosphereOverlay}`} />

            {placedItems.includes('bread') && (
              <svg viewBox="0 0 180 110" className="absolute left-[18%] sm:left-[22%] top-[44%] w-28 sm:w-44 drop-shadow-md animate-cozy-pop">
                <ellipse cx="90" cy="58" rx="76" ry="38" fill="#D59A54" stroke="#9F672C" strokeWidth="3" />
                <ellipse cx="90" cy="54" rx="64" ry="28" fill="#E3AE69" />
                {[38, 62, 88, 114, 138, 52, 78, 104, 128].map((x, idx) => (
                  <circle key={idx} cx={x} cy={idx > 4 ? 62 : 46} r="3" fill="#FFF3D4" />
                ))}
              </svg>
            )}

            {placedItems.includes('cheese') && (
              <svg viewBox="0 0 120 96" className="absolute left-[42%] top-[52%] w-20 sm:w-32 drop-shadow-md animate-cozy-pop">
                <ellipse cx="60" cy="54" rx="50" ry="30" fill="#FFFDF9" stroke="#2D7E8A" strokeWidth="4" />
                <rect x="30" y="34" width="38" height="28" rx="4" fill="#F8F6F0" stroke="#DDD6C9" strokeWidth="2" />
                <ellipse cx="82" cy="52" rx="12" ry="9" fill="#8C5932" />
                <ellipse cx="82" cy="52" rx="8" ry="5" fill="#B57E4F" />
              </svg>
            )}

            {placedItems.includes('greens') && (
              <svg viewBox="0 0 120 90" className="absolute right-[18%] sm:right-[22%] top-[48%] w-20 sm:w-28 drop-shadow-md animate-cozy-pop">
                <ellipse cx="60" cy="50" rx="48" ry="28" fill="#FFFDF9" stroke="#2D7E8A" strokeWidth="3.5" />
                <circle cx="42" cy="46" r="11" fill="#D84C3F" />
                <circle cx="62" cy="42" r="10" fill="#5CA35A" />
                <circle cx="76" cy="54" r="9" fill="#46894A" />
                <circle cx="52" cy="58" r="8" fill="#77B96F" />
              </svg>
            )}

            {placedItems.includes('main') && (
              <svg viewBox="0 0 130 100" className="absolute left-[34%] top-[28%] w-24 sm:w-36 drop-shadow-md animate-cozy-pop">
                {breakfastStyle === 'nimroo' ? (
                  <>
                    <ellipse cx="65" cy="52" rx="52" ry="34" fill="#3E3A37" />
                    <ellipse cx="65" cy="50" rx="45" ry="28" fill="#57524E" />
                    <path d="M36 52 Q36 30 66 32 Q94 34 92 56 Q82 72 56 68 Q34 64 36 52 Z" fill="#FFFDF7" />
                    <circle cx="56" cy="48" r="11" fill="#F2A922" />
                    <circle cx="76" cy="53" r="10" fill="#F2A922" />
                  </>
                ) : breakfastStyle === 'honey' ? (
                  <>
                    <ellipse cx="65" cy="52" rx="48" ry="30" fill="#FFFDF9" stroke="#C9973E" strokeWidth="4" />
                    <ellipse cx="52" cy="48" rx="22" ry="15" fill="#FDF6E7" />
                    <ellipse cx="78" cy="52" rx="18" ry="13" fill="#D89226" />
                  </>
                ) : breakfastStyle === 'classic' ? (
                  <>
                    <ellipse cx="65" cy="52" rx="48" ry="30" fill="#FFFDF9" stroke="#9B2D38" strokeWidth="3.5" />
                    <ellipse cx="54" cy="50" rx="20" ry="14" fill="#9E2B37" />
                    <circle cx="48" cy="47" r="5" fill="#6F1721" />
                    <circle cx="60" cy="53" r="4.5" fill="#6F1721" />
                    <rect x="74" y="42" width="18" height="14" rx="3" fill="#F7DC7E" />
                  </>
                ) : (
                  <>
                    <ellipse cx="65" cy="52" rx="48" ry="30" fill="#FFFDF9" stroke="#A66D3B" strokeWidth="3.5" />
                    <ellipse cx="65" cy="50" rx="30" ry="18" fill="#C99B62" />
                    <path d="M44 48 Q64 38 84 52" stroke="#683520" strokeWidth="5" strokeLinecap="round" fill="none" />
                  </>
                )}
              </svg>
            )}

            {placedItems.includes('tea') && (
              <div key={teaSipKey} className="absolute right-[26%] sm:right-[28%] top-[24%] w-16 sm:w-20 animate-cozy-pop">
                <div aria-hidden="true" className="flex justify-center gap-1.5 mb-0.5">
                  <span className="h-5 w-1.5 rounded-full bg-white/75 animate-cozy-steam" />
                  <span className="h-6 w-1.5 rounded-full bg-white/75 animate-cozy-steam" style={{animationDelay: '450ms'}} />
                </div>
                <svg viewBox="0 0 70 86" className="w-full h-auto drop-shadow-md">
                  <ellipse cx="35" cy="74" rx="30" ry="9" fill="#FFFDF9" stroke="#9B2D38" strokeWidth="2.5" />
                  <path
                    d="M20 20 L50 20 C46 38, 44 44, 48 68 L22 68 C26 44, 24 38, 20 20 Z"
                    fill="#A63420"
                    fillOpacity="0.88"
                    stroke="#FFFDF9"
                    strokeWidth="2.5"
                  />
                  <ellipse cx="35" cy="20" rx="15" ry="4" fill="#D45A32" stroke="#FFFDF9" strokeWidth="1.5" />
                </svg>
              </div>
            )}

            <div className="absolute bottom-3 right-3 text-xs text-white bg-black/55 backdrop-blur-sm rounded-xl px-3.5 py-2 tabular-nums">
              {toPersianDigits(placedItems.length)} از {toPersianDigits(allBreakfastItems.length)} مورد روی سفره
            </div>
          </div>

          <div className="p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center gap-1.5">
              {BREAKFAST_STYLES.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => {
                    setBreakfastStyle(st.id);
                    setPlacedItems([]);
                    setBreakfastDone(false);
                  }}
                  className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                    breakfastStyle === st.id
                      ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                      : 'bg-[#F2EBE0] dark:bg-[#202D2A] text-[var(--ink-secondary)]'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            {breakfastDone ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl bg-[#E2F1EE] dark:bg-[#1B332E] p-4">
                <div>
                  <p className="text-sm font-bold text-[#14635C] dark:text-[#78C6B7]">
                    نوش جان! سفره‌ی «{activeStyle.label}» آماده شد
                  </p>
                  <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
                    {teaSipKey > 0
                      ? 'یک جرعه چای گرم با آرامش — روزت به گرمی این لحظه باشد.'
                      : 'امیدوارم امروزت به گرمی یک فنجان چای تازه و به آرامی این صبحانه باشد.'}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleSipTea}
                    className="min-h-[42px] px-4 inline-flex items-center gap-1.5 rounded-xl bg-[#9E6A1C] dark:bg-[#E3BE7A] text-white dark:text-[#1D160B] text-xs font-bold cursor-pointer"
                  >
                    <Coffee className="h-4 w-4" />
                    <span>یک جرعه چای</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleRestartBreakfast}
                    className="min-h-[42px] px-4 inline-flex items-center gap-1.5 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-xs font-bold cursor-pointer"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>چیدن دوباره</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {allBreakfastItems.map((item) => {
                  const placed = placedItems.includes(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handlePlaceBreakfastItem(item.id)}
                      disabled={placed}
                      className={`min-h-[44px] px-4 rounded-xl text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
                        placed
                          ? 'bg-[#E2F1EE] dark:bg-[#1B332E] border-transparent text-[#14635C] dark:text-[#78C6B7] opacity-70 cursor-default'
                          : 'sanctuary-surface text-[var(--ink)] hover:border-[#14635C]'
                      }`}
                    >
                      {placed ? `روی سفره: ${item.label}` : `+ گذاشتن ${item.label}`}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Scene 5: Interactive Turquoise Courtyard Pond & Red Goldfish */}
      {activeGame === 'pond' && (
        <div className="sanctuary-surface rounded-3xl overflow-hidden">
          <div
            onClick={handlePondClick}
            role="button"
            tabIndex={0}
            aria-label="روی آب حوض بزن تا موج آرام و ماهی‌ها حرکت کنند"
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                if (chimeEnabled) ambientAudio.playWaterRipple();
                triggerRipple(50, 52);
              }
            }}
            className="relative aspect-[16/10] sm:aspect-[16/9] w-full overflow-hidden bg-gradient-to-br from-[#2B8A91] to-[#14534A] cursor-pointer"
          >
            {!imgFailed.pond && (
              <img
                src={GAME_IMAGES.pond}
                alt="حوض فیروزه‌ای حیاط ایرانی"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed((p) => ({...p, pond: true}))}
                className="absolute inset-0 h-full w-full object-cover"
              />
            )}
            <div className={`absolute inset-0 pointer-events-none transition-colors duration-700 ${atmosphereOverlay}`} />

            {/* Concentric ripples */}
            {ripples.map((r) => (
              <span
                key={r.id}
                aria-hidden="true"
                className="pointer-events-none absolute w-14 h-14 rounded-full border-2 border-white/75 animate-cozy-ripple"
                style={{left: `${r.x}%`, top: `${r.y}%`}}
              />
            ))}

            {/* Floating golden fish flakes */}
            {flakes.map((fl) => (
              <span
                key={fl.id}
                aria-hidden="true"
                className="pointer-events-none absolute h-2 w-2 rounded-full bg-[#F2C357] border border-[#9E6A1C]/40 animate-cozy-pop"
                style={{left: `${fl.x}%`, top: `${fl.y}%`}}
              />
            ))}

            {/* Floating white jasmine petals */}
            {petals.map((pt) => (
              <span
                key={pt.id}
                aria-hidden="true"
                className="pointer-events-none absolute animate-cozy-bob"
                style={{left: `${pt.x}%`, top: `${pt.y}%`}}
              >
                <svg viewBox="0 0 28 28" className="w-6 h-6 drop-shadow-sm" style={{transform: `rotate(${pt.rot}deg)`}}>
                  {[0, 72, 144, 216, 288].map((deg) => (
                    <ellipse
                      key={deg}
                      cx="14"
                      cy="8"
                      rx="3.4"
                      ry="6.5"
                      fill="#FFFBF2"
                      transform={`rotate(${deg} 14 14)`}
                    />
                  ))}
                  <circle cx="14" cy="14" r="2.6" fill="#E8C25D" />
                </svg>
              </span>
            ))}

            {/* 3 Animated Red Goldfish smoothly gliding toward taps/food */}
            {[
              {id: 'f1', ox: -6, oy: -4, size: 'w-14 sm:w-16', body: '#E55A3C', fin: '#F59B69', dur: '1600ms'},
              {id: 'f2', ox: 8, oy: 7, size: 'w-12 sm:w-14', body: '#D94330', fin: '#F48A5E', dur: '2100ms'},
              {id: 'f3', ox: -10, oy: 9, size: 'w-11 sm:w-12', body: '#EA782E', fin: '#F7C178', dur: '2500ms'},
            ].map((fish) => (
              <div
                key={fish.id}
                aria-hidden="true"
                className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 ${fish.size}`}
                style={{
                  left: `${Math.max(20, Math.min(80, fishTarget.x + fish.ox))}%`,
                  top: `${Math.max(26, Math.min(76, fishTarget.y + fish.oy))}%`,
                  transition: `left ${fish.dur} cubic-bezier(0.22, 1, 0.36, 1), top ${fish.dur} cubic-bezier(0.22, 1, 0.36, 1)`,
                }}
              >
                <svg viewBox="0 0 90 48" className="w-full h-auto drop-shadow-sm animate-cozy-bob">
                  <path d="M22 24 L4 10 L10 24 L4 38 Z" fill={fish.fin} />
                  <path d="M40 16 Q50 4 58 18 Z" fill={fish.fin} />
                  <path d="M40 32 Q50 44 58 30 Z" fill={fish.fin} />
                  <ellipse cx="48" cy="24" rx="28" ry="12" fill={fish.body} />
                  <ellipse cx="52" cy="20" rx="14" ry="4" fill="#FFFFFF" fillOpacity="0.24" />
                  <circle cx="67" cy="20" r="2.2" fill="#2B2118" />
                </svg>
              </div>
            ))}

            <div className="pointer-events-none absolute bottom-3 right-3 text-xs text-white bg-black/50 backdrop-blur-sm rounded-xl px-3.5 py-2 tabular-nums">
              روی آب بزن · {toPersianDigits(cozy.pondFeeds || 0)} بار دانه · {toPersianDigits(petals.length)} گل یاس
            </div>
          </div>

          <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[#14635C] dark:text-[#78C6B7]">
                مکث کنار حوض فیروزه‌ای
              </p>
              <p className="text-sm text-[var(--ink-secondary)]">
                هر جا روی آب بزنی موج آرامی می‌زند و ماهی‌های قرمز آهسته سمت دستت می‌آیند.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <button
                type="button"
                onClick={handleFeedFish}
                className="min-h-[44px] px-5 rounded-xl bg-[#B57B1C] dark:bg-[#E5BE75] text-white dark:text-[#1D160B] text-xs sm:text-sm font-bold cursor-pointer"
              >
                پاشیدن دانه ماهی
              </button>
              <button
                type="button"
                onClick={handleDropPetal}
                className="min-h-[44px] px-5 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-xs sm:text-sm font-bold cursor-pointer"
              >
                شناور کردن گلبرگ یاس
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
