import {useEffect, useMemo, useState} from 'react';
import type {MouseEvent} from 'react';
import {
  ArrowLeft,
  Bird,
  Check,
  Cloud,
  Coffee,
  Droplets,
  Egg,
  Flame,
  Heart,
  RotateCcw,
  Send,
  Sparkles,
  Sprout,
  Star,
  Sun,
  Waves,
} from 'lucide-react';
import {ambientAudio} from '../lib/audioEngine';
import {useEitaaMotionParallax} from '../hooks/useEitaaMotion';
import {setEitaaVerticalSwipes, triggerHaptic} from '../lib/eitaaSdk';
import {getTodayKey, toPersianDigits} from '../lib/storage';
import {VoiceInputButton} from './VoiceInputButton';
import {CozyGentleFooter, CozyMoodCheckIn} from './cozy/CozyMoodCheckIn';
import {
  LanternBreathGame,
  NightSkyStarsGame,
  ThoughtCloudsGame,
  ZenSandGardenGame,
} from './cozy/CozyNewGames';
import type {AppState, CozyGameState, NavTab} from '../types';

interface CozyGamesViewProps {
  state: AppState;
  chimeEnabled: boolean;
  onUpdateCozyGames: (patch: Partial<CozyGameState>, rewardPoints?: number) => void;
  onJump: (tab: NavTab, subTab?: string) => void;
}

type CozyGameId =
  | 'pond'
  | 'sparrow'
  | 'plant'
  | 'eggs'
  | 'breakfast'
  | 'lanterns'
  | 'sand'
  | 'clouds'
  | 'sky';

type BreakfastStyleId = 'classic' | 'nimroo' | 'honey' | 'fresh';

const GAME_IMAGES: Partial<Record<CozyGameId, string>> = {
  sparrow: '/src/assets/images/game_sparrow_perch_1798131916768.jpg',
  plant: '/src/assets/images/game_plant_courtyard_1798131917158.jpg',
  eggs: '/src/assets/images/game_coop_nest_1798131917837.jpg',
  breakfast: '/src/assets/images/game_breakfast_table_1798131916188.jpg',
  pond: '/src/assets/images/game_pond_courtyard_1798132579196.jpg',
};

const PLANT_STAGES = [
  {short: 'بذر', title: 'خاک آماده', hint: 'با یک کار واقعی کوچک امروز، اولین جوانه را بیدار کن.'},
  {short: 'جوانه', title: 'جوانه‌ی نازک', hint: 'آفرین! حتی اگر چند روز هم نباشی، این جوانه خشک نمی‌شود.'},
  {short: 'برگ', title: 'برگ‌های سبز', hint: 'با یک قدم مهربان دیگر، شاخه‌هایش سبزتر می‌شوند.'},
  {short: 'غنچه', title: 'غنچه‌های انار و یاس', hint: 'هر کار کوچک واقعی نور بیشتری به حیاط می‌آورد.'},
  {short: 'شکوفه', title: 'درختچه‌ی شکوفه‌دار', hint: 'این شکوفه نتیجه‌ی قدم‌های واقعی و مهربانی تو با خودت است.'},
] as const;

const REAL_LIFE_ACTIONS = [
  {id: 'shower', label: 'دوش آب گرم یا شستن صورت'},
  {id: 'walk', label: 'یک پیاده‌روی کوتاه (۵ تا ۱۰ دقیقه)'},
  {id: 'water_drink', label: 'نوشیدن یک لیوان آب'},
  {id: 'tidy', label: 'مرتب کردن یک گوشه‌ی کوچک'},
  {id: 'call', label: 'یک پیام یا تماس ساده با یک دوست'},
];

const SPARROW_MESSAGES = [
  'آرام بازدم بده؛ با هر نفس نرم، شانه‌هایت سبک‌تر می‌شود.',
  'نیاز نیست تند بزنی؛ آهستگی همین لحظه به تو آرامش می‌دهد.',
  'گنجشک با ریتم آرام تو چشم‌هایش را می‌بندد و احساس امنیت می‌کند.',
  'همین مکث کوچک کنار پنجره، مهربانی واقعی با خودت است.',
];

const BREAKFAST_STYLES: Array<{
  id: BreakfastStyleId;
  label: string;
  mainItemLabel: string;
}> = [
  {id: 'classic', label: 'کلاسیک ایرانی', mainItemLabel: 'مربای آلبالو و کره'},
  {id: 'nimroo', label: 'نیمروی گرم', mainItemLabel: 'نیمروی تازه'},
  {id: 'honey', label: 'سرشیر و عسل', mainItemLabel: 'سرشیر و عسل'},
  {id: 'fresh', label: 'سبک و تازه', mainItemLabel: 'ارده و شیره'},
];

const BASE_ITEMS = [
  {id: 'bread', label: 'نان سنگک تازه'},
  {id: 'tea', label: 'چای دم‌کشیده'},
  {id: 'cheese', label: 'پنیر و گردو'},
  {id: 'greens', label: 'سبزی و خیار و گوجه'},
] as const;

const GRATITUDE_EGGS_KEY = 'aramesh_gratitude_eggs_v1';

const GAME_META: Array<{
  id: CozyGameId;
  label: string;
  goal: string;
  icon: typeof Bird;
  group: 'care' | 'new';
}> = [
  {id: 'pond', label: 'حوض ماهی', goal: 'رها کردن نگرانی', icon: Waves, group: 'care'},
  {id: 'sparrow', label: 'نوازش گنجشک', goal: 'آرام شدن با بازدم', icon: Bird, group: 'care'},
  {id: 'plant', label: 'آبیاری گیاه', goal: 'فعال‌سازی رفتاری', icon: Sprout, group: 'care'},
  {id: 'eggs', label: 'برداشتن تخم‌مرغ', goal: 'قدردانی روزانه', icon: Egg, group: 'care'},
  {id: 'breakfast', label: 'صبحانه', goal: 'مراقبت ملایم از خود', icon: Coffee, group: 'care'},
  {id: 'lanterns', label: 'فانوس‌ها', goal: 'همراهی با تنفس', icon: Flame, group: 'new'},
  {id: 'sand', label: 'باغ شن', goal: 'خطوط آرام بدون امتیاز', icon: Sparkles, group: 'new'},
  {id: 'clouds', label: 'ابرهای فکر', goal: 'رها کردن افکار', icon: Cloud, group: 'new'},
  {id: 'sky', label: 'آسمان شب', goal: 'هر ثبت حال یک ستاره', icon: Star, group: 'new'},
];

export function CozyGamesView({
  state,
  chimeEnabled,
  onUpdateCozyGames,
  onJump,
}: CozyGamesViewProps) {
  const cozy = state.cozyGames;
  const todayKey = getTodayKey();
  // Default to the pond worry-release game as requested
  const [activeGame, setActiveGame] = useState<CozyGameId>('pond');
  const pondParallax = useEitaaMotionParallax(activeGame === 'pond');

  // Keep Eitaa vertical swipes disabled while playing interactive courtyard games
  useEffect(() => {
    setEitaaVerticalSwipes(false);
    return () => {
      setEitaaVerticalSwipes(true);
    };
  }, []);
  const [imgFailed, setImgFailed] = useState<Record<string, boolean>>({});
  const [endedMap, setEndedMap] = useState<Partial<Record<CozyGameId, boolean>>>({});

  const markEnded = (id: CozyGameId) => {
    setEndedMap((prev) => ({...prev, [id]: true}));
  };
  const resetEnded = (id: CozyGameId) => {
    setEndedMap((prev) => ({...prev, [id]: false}));
  };

  // Pond worry-release + fish feeding state
  const [fishTarget, setFishTarget] = useState<{x: number; y: number}>({x: 52, y: 54});
  const [ripples, setRipples] = useState<Array<{id: number; x: number; y: number}>>([]);
  const [fishFoods, setFishFoods] = useState<Array<{id: number; x: number; y: number}>>([]);
  const [worryInput, setWorryInput] = useState('');
  const [floatingWorries, setFloatingWorries] = useState<Array<{id: number; text: string; x: number; y: number}>>([]);
  const [releasedWorryCount, setReleasedWorryCount] = useState(0);
  const [petals, setPetals] = useState<Array<{id: number; x: number; y: number; rot: number}>>([
    {id: 1, x: 24, y: 36, rot: 14},
    {id: 2, x: 76, y: 66, rot: -22},
  ]);

  // Sparrow exhale-synced state (4 gentle exhale strokes -> eyes peacefully close)
  const SPARROW_CALM_TARGET = 4;
  const [sparrowCalmSteps, setSparrowCalmSteps] = useState(0);
  const [petAnimating, setPetAnimating] = useState(false);
  const [sparrowHearts, setSparrowHearts] = useState<number[]>([]);
  const sparrowAsleep = sparrowCalmSteps >= SPARROW_CALM_TARGET;

  // Plant state: plant seed -> sunlight -> water -> bloom -> replant (+ optional real-life steps)
  const [seedPlanted, setSeedPlanted] = useState<boolean>(
    () => cozy.plantStage > 0 || cozy.plantWaterCount > 0,
  );
  const [seedDropKey, setSeedDropKey] = useState(0);
  const [waterSplashKey, setWaterSplashKey] = useState(0);
  const [isPouring, setIsPouring] = useState(false);
  const [sunGlow, setSunGlow] = useState(false);
  const [sunBoostCount, setSunBoostCount] = useState(0);
  const [plantPulse, setPlantPulse] = useState(false);
  const [customAction, setCustomAction] = useState('');
  const [doneRealActions, setDoneRealActions] = useState<string[]>([]);

  // Eggs state: pet hen -> sits on nest & lays 3 eggs -> pet hen again -> steps aside -> pick eggs one by one -> go eat breakfast
  const loadEggDayState = () => {
    try {
      const raw = window.localStorage.getItem(GRATITUDE_EGGS_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed?.date === todayKey) {
        const notes: string[] = Array.isArray(parsed.notes)
          ? parsed.notes.slice(0, 3).map((x: unknown) => (typeof x === 'string' ? x : ''))
          : ['', '', ''];
        while (notes.length < 3) notes.push('');
        const collected: number[] = Array.isArray(parsed.collected)
          ? parsed.collected.filter((n: unknown) => typeof n === 'number' && n >= 0 && n <= 2)
          : notes
              .map((n, i) => (n.trim() ? i : -1))
              .filter((i) => i >= 0);
        const henStage: 'idle' | 'onNest' | 'aside' =
          parsed.henStage === 'onNest' || parsed.henStage === 'aside' || parsed.henStage === 'idle'
            ? parsed.henStage
            : collected.length > 0
              ? 'aside'
              : 'idle';
        const laid: number[] = henStage === 'idle' ? [] : [0, 1, 2];
        return {collected, laid, notes, henStage};
      }
    } catch {
      // ignore
    }
    return {collected: [] as number[], laid: [] as number[], notes: ['', '', ''], henStage: 'idle' as const};
  };
  const [initialEggs] = useState(loadEggDayState);
  const [henStage, setHenStage] = useState<'idle' | 'onNest' | 'aside'>(initialEggs.henStage);
  const [laidEggs, setLaidEggs] = useState<number[]>(initialEggs.laid);
  const [collectedEggs, setCollectedEggs] = useState<number[]>(initialEggs.collected);
  const [eggNotes, setEggNotes] = useState<string[]>(initialEggs.notes);
  const [activeEggSlot, setActiveEggSlot] = useState<number | null>(null);
  const [eggDraft, setEggDraft] = useState('');
  const [eggHopIdx, setEggHopIdx] = useState<number | null>(null);
  const [eggGlints, setEggGlints] = useState<number[]>([]);
  const [henHappy, setHenHappy] = useState(false);
  const [henHearts, setHenHearts] = useState<number[]>([]);
  const [henStatusHint, setHenStatusHint] = useState('');
  const [eggsBroughtToBreakfast, setEggsBroughtToBreakfast] = useState(false);

  const persistEggs = (
    nextCollected: number[],
    nextNotes: string[],
    nextLaid: number[] = laidEggs,
    nextHenStage: 'idle' | 'onNest' | 'aside' = henStage,
  ) => {
    try {
      window.localStorage.setItem(
        GRATITUDE_EGGS_KEY,
        JSON.stringify({
          date: todayKey,
          collected: nextCollected,
          laid: nextLaid,
          henStage: nextHenStage,
          notes: nextNotes,
        }),
      );
    } catch {
      // ignore
    }
  };

  // Breakfast gentle morning ritual state (zero scoring + drinkable steaming tea)
  const [breakfastStyle, setBreakfastStyle] = useState<BreakfastStyleId>(
    (cozy.favoriteBreakfast as BreakfastStyleId) || 'classic',
  );
  const [placedItems, setPlacedItems] = useState<string[]>([]);
  const [breakfastDone, setBreakfastDone] = useState(false);
  const [teaSipKey, setTeaSipKey] = useState(0);
  const [teaSips, setTeaSips] = useState(0);

  const journeyDoneIds = cozy.journeyDate === todayKey ? cozy.journeyDoneIds || [] : [];

  const markCarePresence = (stepId: CozyGameId, basePatch: Partial<CozyGameState>) => {
    const nextDone = journeyDoneIds.includes(stepId)
      ? journeyDoneIds
      : [...journeyDoneIds, stepId];
    onUpdateCozyGames(
      {
        ...basePatch,
        journeyDate: todayKey,
        journeyDoneIds: nextDone,
      },
      !journeyDoneIds.includes(stepId) ? 2 : 0,
    );
  };

  // Growth & soft light reflect ONLY participation/care, NEVER test severity/scores!
  const wellnessSummary = useMemo(() => {
    const participationCount =
      state.moods.length +
      state.breathingSessions +
      state.screenings.length + // Only doing a test counts, never its result!
      state.gratitude.length +
      state.diary.length;

    const latestMood = state.moods[0]?.mood;
    const atmosphere: 'sunny' | 'gentle' | 'twilight' =
      latestMood === 'anxious' || latestMood === 'tired' || latestMood === 'numb'
        ? 'twilight'
        : latestMood === 'grateful' || latestMood === 'calm'
          ? 'sunny'
          : 'gentle';

    return {
      participationCount,
      atmosphere,
      atmosphereLabel:
        atmosphere === 'sunny'
          ? 'نور ملایم آفتابی'
          : atmosphere === 'twilight'
            ? 'نور گرم عصرگاهی'
            : 'نور آرام حیاط',
      friendBirdUnlocked: participationCount >= 6 || sparrowCalmSteps >= 2,
    };
  }, [state.moods, state.breathingSessions, state.screenings.length, state.gratitude.length, state.diary.length, sparrowCalmSteps]);

  const atmosphereOverlay =
    wellnessSummary.atmosphere === 'sunny'
      ? 'bg-gradient-to-bl from-[#FBE29D]/20 via-transparent to-transparent'
      : wellnessSummary.atmosphere === 'twilight'
        ? 'bg-gradient-to-t from-[#1E2B33]/35 via-[#D4975A]/12 to-[#1D3540]/20'
        : 'bg-transparent';

  const currentStageIdx = Math.max(0, Math.min(4, cozy.plantStage));
  const currentPlantStage = PLANT_STAGES[currentStageIdx];

  const activeStyle = BREAKFAST_STYLES.find((b) => b.id === breakfastStyle) || BREAKFAST_STYLES[0];
  const allBreakfastItems = [
    ...BASE_ITEMS,
    {id: 'main', label: activeStyle.mainItemLabel},
  ];
  const activeMeta = GAME_META.find((g) => g.id === activeGame) || GAME_META[0];

  // ---------- HANDLERS ----------
  const triggerRipple = (x: number, y: number) => {
    const id = Date.now() + Math.floor(Math.random() * 100);
    setRipples((prev) => [...prev.slice(-4), {id, x, y}]);
    setFishTarget({x: Math.max(20, Math.min(80, x)), y: Math.max(24, Math.min(76, y))});
    window.setTimeout(() => {
      setRipples((prev) => prev.filter((r) => r.id !== id));
    }, 1250);
  };

  const handlePondClick = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    if (chimeEnabled) ambientAudio.playWaterRipple();
    triggerHaptic('light');
    triggerRipple(x, y);
  };

  const handleReleaseWorry = () => {
    const t = worryInput.trim();
    if (!t) return;
    const id = Date.now();
    const x = 32 + Math.random() * 36;
    const y = 38 + Math.random() * 24;
    setFloatingWorries((prev) => [...prev, {id, text: t, x, y}]);
    setWorryInput('');
    setReleasedWorryCount((n) => n + 1);
    if (chimeEnabled) ambientAudio.playWaterRipple();
    triggerHaptic('soft');
    triggerRipple(x, y);
    markCarePresence('pond', {pondFeeds: (cozy.pondFeeds || 0) + 1});

    window.setTimeout(() => {
      setFloatingWorries((prev) => prev.filter((w) => w.id !== id));
    }, 4400);
  };

  const handleDropPetal = () => {
    if (chimeEnabled) ambientAudio.playPopSoft(580);
    triggerHaptic('soft');
    const id = Date.now();
    const x = 22 + Math.random() * 56;
    const y = 30 + Math.random() * 44;
    setPetals((prev) => [...prev.slice(-6), {id, x, y, rot: Math.round(Math.random() * 60 - 30)}]);
    triggerRipple(x, y);
  };

  const handleFeedFish = () => {
    if (chimeEnabled) ambientAudio.playPopSoft(510);
    triggerHaptic('light');
    const cx = 30 + Math.random() * 40;
    const cy = 36 + Math.random() * 28;
    const now = Date.now();
    const newPellets = Array.from({length: 5}, (_, i) => ({
      id: now + i,
      x: cx + (Math.random() * 14 - 7),
      y: cy + (Math.random() * 10 - 5),
    }));
    setFishFoods((prev) => [...prev.slice(-6), ...newPellets]);
    triggerRipple(cx, cy);
    markCarePresence('pond', {pondFeeds: (cozy.pondFeeds || 0) + 1});
    window.setTimeout(() => {
      setFishFoods((prev) => prev.filter((p) => !newPellets.some((np) => np.id === p.id)));
    }, 3600);
  };

  const handleExhalePetSparrow = () => {
    if (sparrowAsleep) return;
    triggerHaptic('soft');
    if (chimeEnabled) ambientAudio.playSparrowChirp();
    const next = Math.min(SPARROW_CALM_TARGET, sparrowCalmSteps + 1);
    const id = Date.now();
    setPetAnimating(true);
    setSparrowCalmSteps(next);
    setSparrowHearts((prev) => [...prev.slice(-3), id]);
    markCarePresence('sparrow', {sparrowPets: cozy.sparrowPets + 1});
    window.setTimeout(() => setPetAnimating(false), 1200);
    window.setTimeout(() => {
      setSparrowHearts((prev) => prev.filter((x) => x !== id));
    }, 1150);
    if (next >= SPARROW_CALM_TARGET) {
      markEnded('sparrow');
    }
  };

  const triggerWaterEffect = (bonusSun = false) => {
    triggerHaptic('light');
    if (chimeEnabled) ambientAudio.playWaterDrop();
    setWaterSplashKey((k) => k + 1);
    setIsPouring(true);
    setPlantPulse(true);
    if (bonusSun) setSunGlow(true);
    window.setTimeout(() => setIsPouring(false), 1200);
    window.setTimeout(() => setPlantPulse(false), 520);
    if (bonusSun) window.setTimeout(() => setSunGlow(false), 1400);
  };

  const handlePlantSeed = () => {
    triggerHaptic('light');
    if (chimeEnabled) ambientAudio.playPopSoft(480);
    setSeedPlanted(true);
    setSeedDropKey((k) => k + 1);
    setPlantPulse(true);
    window.setTimeout(() => setPlantPulse(false), 500);
    markCarePresence('plant', {plantStage: 0});
  };

  const handleQuickWaterPlant = () => {
    if (!seedPlanted) {
      handlePlantSeed();
      return;
    }
    triggerWaterEffect(false);
    const nextStage = Math.min(4, currentStageIdx + 1);
    markCarePresence('plant', {
      plantWaterCount: cozy.plantWaterCount + 1,
      plantStage: nextStage,
    });
    if (nextStage >= 4) {
      markEnded('plant');
    }
  };

  const handleWarmSun = () => {
    triggerHaptic('soft');
    if (chimeEnabled) ambientAudio.playGentleChime(588);
    setSunGlow(true);
    setSunBoostCount((c) => c + 1);
    window.setTimeout(() => setSunGlow(false), 1600);
    if (seedPlanted && currentStageIdx < 4) {
      const nextStage = Math.min(4, currentStageIdx + 1);
      markCarePresence('plant', {plantStage: nextStage});
      if (nextStage >= 4) markEnded('plant');
    }
  };

  const handleReplantFresh = () => {
    triggerHaptic('select');
    if (chimeEnabled) ambientAudio.playPopSoft(520);
    resetEnded('plant');
    setSeedPlanted(false);
    onUpdateCozyGames({plantStage: 0});
  };

  const handleRealActionWater = (label: string) => {
    if (!label.trim()) return;
    if (!seedPlanted) setSeedPlanted(true);
    triggerWaterEffect(true);
    setDoneRealActions((prev) => (prev.includes(label) ? prev : [...prev, label]));
    const nextStage = Math.min(4, currentStageIdx + 1);
    markCarePresence('plant', {
      plantWaterCount: cozy.plantWaterCount + 1,
      plantStage: nextStage,
    });
    if (nextStage >= 4 || doneRealActions.length >= 1) {
      markEnded('plant');
    }
  };

  const spawnHenHeart = () => {
    const id = Date.now() + Math.floor(Math.random() * 100);
    setHenHearts((prev) => [...prev.slice(-3), id]);
    window.setTimeout(() => {
      setHenHearts((prev) => prev.filter((h) => h !== id));
    }, 1150);
  };

  const handlePetHen = () => {
    setHenHappy(true);
    spawnHenHeart();
    if (chimeEnabled) ambientAudio.playHenCluck();

    if (henStage === 'idle') {
      // Step 1: Pet hen -> she walks onto the nest and lays 3 warm eggs!
      const nextLaid = [0, 1, 2];
      setHenStage('onNest');
      setLaidEggs(nextLaid);
      setHenStatusHint('مرغ رفت روی لانه و تخم گذاشت! دوباره نازش کن تا برود کنار.');
      persistEggs(collectedEggs, eggNotes, nextLaid, 'onNest');
      triggerHaptic('light');
      const glintId = Date.now();
      setEggGlints((prev) => [...prev.slice(-3), glintId]);
      window.setTimeout(() => setEggGlints((prev) => prev.filter((id) => id !== glintId)), 1100);
    } else if (henStage === 'onNest') {
      // Step 2: Pet hen again -> she happily steps aside so eggs can be picked one by one!
      setHenStage('aside');
      setHenStatusHint('آفرین! مرغ رفت کنار؛ حالا تخم‌مرغ‌ها را دونه دونه بردار.');
      persistEggs(collectedEggs, eggNotes, laidEggs, 'aside');
      triggerHaptic('soft');
    } else {
      // Already aside — gentle happy pet
      triggerHaptic('soft');
      setHenStatusHint(
        collectedEggs.length < 3
          ? 'مرغ با خوشحالی کنار نشسته؛ تخم‌مرغ‌ها را دونه دونه بردار.'
          : 'مرغ خیلی خوشحال است! می‌توانی بروی صبحانه بخوری.',
      );
    }
    window.setTimeout(() => setHenHappy(false), 1200);
  };

  const handleCollectEgg = (slotIdx: number) => {
    if (henStage !== 'aside') {
      handlePetHen();
      return;
    }
    if (!laidEggs.includes(slotIdx)) return;
    if (collectedEggs.includes(slotIdx)) {
      setActiveEggSlot(slotIdx);
      setEggDraft(eggNotes[slotIdx] || '');
      return;
    }
    const nextCollected = [...collectedEggs, slotIdx].sort((a, b) => a - b);
    const glintId = Date.now() + slotIdx;
    setCollectedEggs(nextCollected);
    setEggHopIdx(slotIdx);
    setEggGlints((prev) => [...prev.slice(-3), glintId]);
    setHenHappy(true);
    setHenStatusHint(
      nextCollected.length >= 3
        ? 'همه‌ی تخم‌مرغ‌ها جمع شد! حالا برو صبحانه بخور.'
        : `تخم‌مرغ ${toPersianDigits(nextCollected.length)} برداشته شد؛ بعدی را هم بردار.`,
    );
    persistEggs(nextCollected, eggNotes, laidEggs, 'aside');

    if (chimeEnabled) {
      ambientAudio.playPopSoft(520 + nextCollected.length * 70);
    }
    triggerHaptic(nextCollected.length >= 3 ? 'success' : 'light');

    markCarePresence('eggs', {eggsCollected: cozy.eggsCollected + 1});
    if (nextCollected.length >= 3) {
      markEnded('eggs');
    }
    window.setTimeout(() => setEggHopIdx((cur) => (cur === slotIdx ? null : cur)), 500);
    window.setTimeout(() => setEggGlints((prev) => prev.filter((id) => id !== glintId)), 1100);
    window.setTimeout(() => setHenHappy(false), 1200);
  };

  const handleRefillNest = () => {
    triggerHaptic('select');
    if (chimeEnabled) ambientAudio.playPopSoft(490);
    setHenStage('idle');
    setLaidEggs([]);
    setCollectedEggs([]);
    setActiveEggSlot(null);
    setEggDraft('');
    setHenStatusHint('');
    resetEnded('eggs');
    persistEggs([], eggNotes, [], 'idle');
  };

  const handleCarryEggsToBreakfast = () => {
    triggerHaptic('select');
    if (chimeEnabled) ambientAudio.playPopSoft(590);
    setEggsBroughtToBreakfast(true);
    setBreakfastStyle('nimroo');
    setPlacedItems([]);
    setBreakfastDone(false);
    setTeaSips(0);
    setActiveGame('breakfast');
  };

  const handleSaveEggNote = (targetIdx?: number) => {
    const t = eggDraft.trim();
    if (!t) return;
    const idx =
      typeof targetIdx === 'number'
        ? targetIdx
        : activeEggSlot !== null
          ? activeEggSlot
          : [0, 1, 2].find((i) => !eggNotes[i]?.trim()) ?? 0;

    const nextNotes = [...eggNotes];
    nextNotes[idx] = t;
    const nextLaid = laidEggs.length === 3 ? laidEggs : [0, 1, 2];
    const nextHenStage: 'idle' | 'onNest' | 'aside' = 'aside';
    const alreadyCollected = collectedEggs.includes(idx);
    const nextCollected = alreadyCollected
      ? collectedEggs
      : [...collectedEggs, idx].sort((a, b) => a - b);

    setEggNotes(nextNotes);
    setHenStage(nextHenStage);
    setLaidEggs(nextLaid);
    setCollectedEggs(nextCollected);
    setEggDraft('');
    setActiveEggSlot(null);
    setHenHappy(true);
    persistEggs(nextCollected, nextNotes, nextLaid, nextHenStage);

    if (chimeEnabled) ambientAudio.playPopSoft(560 + idx * 55);
    triggerHaptic(nextCollected.length >= 3 ? 'success' : 'light');

    if (!alreadyCollected) {
      markCarePresence('eggs', {eggsCollected: cozy.eggsCollected + 1});
    }
    if (nextCollected.length >= 3) {
      markEnded('eggs');
    }
    window.setTimeout(() => setHenHappy(false), 1200);
  };

  const handlePlaceBreakfastItem = (itemId: string) => {
    if (placedItems.includes(itemId)) return;
    if (chimeEnabled) ambientAudio.playPopSoft(480 + placedItems.length * 55);
    triggerHaptic('light');
    if (itemId === 'tea') setTeaSips(0);
    const next = [...placedItems, itemId];
    setPlacedItems(next);
    if (next.length >= allBreakfastItems.length) {
      setBreakfastDone(true);
      markCarePresence('breakfast', {
        breakfastsMade: cozy.breakfastsMade + 1,
        favoriteBreakfast: breakfastStyle,
      });
      markEnded('breakfast');
    }
  };

  const handleSipTea = () => {
    if (!placedItems.includes('tea')) {
      handlePlaceBreakfastItem('tea');
      return;
    }
    if (teaSips >= 3) {
      setTeaSips(0);
      setTeaSipKey((k) => k + 1);
      if (chimeEnabled) ambientAudio.playWaterDrop();
      triggerHaptic('light');
      return;
    }
    const nextSips = teaSips + 1;
    setTeaSips(nextSips);
    setTeaSipKey((k) => k + 1);
    if (chimeEnabled) ambientAudio.playGentleChime(580 + nextSips * 45);
    triggerHaptic('soft');
  };

  return (
    <div className="space-y-5">
      {/* Calm, punishment-free header */}
      <div className="space-y-2.5 pb-4 border-b border-[var(--border)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[var(--ink)]">
              فضای مراقبت و بازی‌های آرام‌بخش
            </h2>
            <p className="text-xs text-[var(--ink-secondary)] mt-0.5 leading-relaxed">
              هر بازی یک هدف روانی مشخص و پایان آرام دارد؛ اینجا تنبیه، خشک شدن گیاه یا اجبار روزانه وجود ندارد.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onJump('growth', 'mood')}
              className="min-h-[36px] px-3 inline-flex items-center gap-1 rounded-xl bg-[#FBF2E1] dark:bg-[#2B2316] text-xs font-semibold text-[#9E6A1C] dark:text-[#E3BE7A] cursor-pointer whitespace-nowrap"
            >
              <span>آسمان و روند حال</span>
              <ArrowLeft className="h-3 w-3" />
            </button>
          </div>
        </div>
        <p className="text-[11px] text-[var(--ink-muted)]">
          فضای نور: {wellnessSummary.atmosphereLabel} · رشد صحنه فقط با حضور و مراقبت تو بیشتر می‌شود، نه با نتیجه‌ی آزمون‌ها.
        </p>
      </div>

      {/* 9 Games Selector (5 classic caring + 4 mindful) */}
      <div className="space-y-2.5">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 gap-2">
          {GAME_META.map((tab) => {
            const Icon = tab.icon;
            const active = activeGame === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveGame(tab.id);
                  triggerHaptic('select');
                }}
                className={`min-h-[58px] text-right p-2.5 sm:p-3 rounded-2xl border transition-colors cursor-pointer flex items-center gap-2 ${
                  active
                    ? 'bg-[#14635C] dark:bg-[#78C6B7] border-transparent text-white dark:text-[#101716]'
                    : 'sanctuary-surface text-[var(--ink)] hover:border-[#14635C]/45'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-bold truncate">{tab.label}</span>
                  <span
                    className={`block text-[10px] truncate mt-0.5 ${
                      active ? 'opacity-90' : 'text-[var(--ink-muted)]'
                    }`}
                  >
                    {tab.goal}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Before / After 1-5 Mood Check-in */}
      <CozyMoodCheckIn
        gameId={activeGame}
        gameTitle={activeMeta.label}
        goalLabel={activeMeta.goal}
        sessionEnded={!!endedMap[activeGame]}
        onRestartSession={() => {
          resetEnded(activeGame);
          if (activeGame === 'sparrow') setSparrowCalmSteps(0);
          if (activeGame === 'eggs') {
            handleRefillNest();
            return;
          }
          if (activeGame === 'plant') {
            handleReplantFresh();
            return;
          }
          if (activeGame === 'breakfast') {
            setPlacedItems([]);
            setBreakfastDone(false);
          }
          if (activeGame === 'pond') setReleasedWorryCount(0);
        }}
      />

      {/* ---------- 1. FEATURED: POND & WORRY RELEASE ---------- */}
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
                className="absolute inset-0 h-full w-full object-cover transition-transform duration-150 ease-out"
                style={
                  pondParallax.active
                    ? {transform: `scale(1.06) translate3d(${pondParallax.x}px, ${pondParallax.y}px, 0)`}
                    : undefined
                }
              />
            )}
            <div className={`absolute inset-0 pointer-events-none transition-colors duration-700 ${atmosphereOverlay}`} />

            {/* Concentric ripples */}
            {ripples.map((r) => (
              <span
                key={r.id}
                aria-hidden="true"
                className="pointer-events-none absolute w-16 h-16 rounded-full border-2 border-white/80 animate-cozy-ripple"
                style={{left: `${r.x}%`, top: `${r.y}%`}}
              />
            ))}

            {/* Floating worry text gently dissolving as water ripple */}
            {floatingWorries.map((w) => (
              <div
                key={w.id}
                aria-live="polite"
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 max-w-[75%] rounded-full bg-white/88 px-5 py-2.5 text-center text-xs sm:text-sm font-medium text-[#14534A] shadow-lg transition-all duration-[4000ms] opacity-0 scale-125"
                style={{
                  left: `${w.x}%`,
                  top: `${w.y}%`,
                  animation: 'cozy-pop-in 300ms ease, relax-float-away 4.2s ease-out forwards',
                }}
              >
                {w.text}
              </div>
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

            {/* Floating golden fish food pellets */}
            {fishFoods.map((food) => (
              <span
                key={food.id}
                aria-hidden="true"
                className="pointer-events-none absolute w-2.5 h-2.5 rounded-full bg-[#F2C15A] ring-2 ring-white/60 shadow-sm animate-cozy-bob"
                style={{left: `${food.x}%`, top: `${food.y}%`}}
              />
            ))}

            {/* Animated Red Goldfish */}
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

            <div className="pointer-events-none absolute top-3 left-3 text-[11px] font-semibold text-white bg-black/45 backdrop-blur-sm rounded-xl px-3 py-1.5 tabular-nums">
              دانه دادن: {toPersianDigits(cozy.pondFeeds || 0)}
            </div>
            <div className="pointer-events-none absolute bottom-3 right-3 text-xs text-white bg-black/50 backdrop-blur-sm rounded-xl px-3.5 py-2">
              {fishFoods.length > 0
                ? 'ماهی‌ها با ذوق سمت دانه می‌آیند'
                : releasedWorryCount > 0
                  ? 'نگرانی مثل موج روی آب حل و آرام شد'
                  : 'روی آب بزن، دانه بریز یا نگرانی‌ات را به موج بسپار'}
            </div>
          </div>

          <div className="p-5 sm:p-6 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleFeedFish}
                className="min-h-[42px] px-4 rounded-xl bg-[#B57B1C] dark:bg-[#E5BE75] text-white dark:text-[#1D160B] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer active:scale-[0.98]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>دانه دادن به ماهی‌ها</span>
              </button>
              <button
                type="button"
                onClick={handleDropPetal}
                className="min-h-[42px] px-3.5 rounded-xl bg-[#F2EBE0] dark:bg-[#1B2623] text-xs font-semibold text-[var(--ink)] cursor-pointer"
              >
                شناور کردن گلبرگ یاس
              </button>
              {releasedWorryCount > 0 && (
                <button
                  type="button"
                  onClick={() => markEnded('pond')}
                  className="min-h-[42px] px-4 rounded-xl bg-[#E7F1EE] dark:bg-[#19302B] text-xs font-bold text-[#14635C] dark:text-[#78C6B7] cursor-pointer"
                >
                  پایان این رهاسازی
                </button>
              )}
            </div>

            <div className="pt-3 border-t border-[var(--border)] flex flex-col sm:flex-row gap-2">
              <div className="flex-1 flex items-center gap-1.5">
                <input
                  type="text"
                  value={worryInput}
                  onChange={(e) => setWorryInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleReleaseWorry();
                  }}
                  placeholder="یا نگرانی‌ات را کوتاه بنویس تا مثل موج در آب محو شود…"
                  className="flex-1 min-h-[44px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FBF8F3] dark:bg-[#0E1514] px-3.5 text-xs sm:text-sm text-[var(--ink)]"
                />
                <VoiceInputButton
                  compact
                  label="گفتن نگرانی"
                  onTranscript={(chunk) =>
                    setWorryInput((prev) => (prev ? `${prev} ${chunk}` : chunk))
                  }
                />
              </div>
              <button
                type="button"
                disabled={!worryInput.trim()}
                onClick={handleReleaseWorry}
                className="min-h-[44px] px-5 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45 shrink-0"
              >
                <Send className="h-4 w-4" />
                <span>بسپار به آب</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------- 2. SPARROW (EXHALE-SYNCED CALMING) ---------- */}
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

            {wellnessSummary.friendBirdUnlocked && (
              <div className="pointer-events-none absolute left-[24%] sm:left-[28%] bottom-[31%] sm:bottom-[34%] animate-cozy-pop">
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
                  {sparrowAsleep ? (
                    <path d="M81 37 Q86 33 91 37" stroke="#2B2118" strokeWidth="2.4" fill="none" strokeLinecap="round" />
                  ) : (
                    <circle cx="86" cy="37" r="2.7" fill="#2B2118" />
                  )}
                </svg>
              </div>
            )}

            <button
              type="button"
              onClick={handleExhalePetSparrow}
              aria-label="نوازش آهسته‌ی گنجشک همراه بازدم"
              className="absolute left-[50%] sm:left-[56%] bottom-[26%] sm:bottom-[30%] -translate-x-1/2 cursor-pointer rounded-full p-2"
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
                className={`w-36 h-32 sm:w-48 sm:h-40 drop-shadow-md transition-transform duration-500 ${
                  petAnimating ? 'scale-105 -translate-y-1' : 'animate-cozy-bob'
                }`}
              >
                <g stroke="#8A5E3B" strokeWidth="4" strokeLinecap="round">
                  <line x1="80" y1="114" x2="78" y2="132" />
                  <line x1="102" y1="114" x2="104" y2="132" />
                </g>
                <path d="M44 92 L12 68 L22 96 L46 104 Z" fill="#6D4B33" />
                <ellipse cx="92" cy="88" rx="44" ry="34" fill="#F6EBDC" />
                <path d="M52 80 C56 42, 108 36, 128 64 C118 82, 86 92, 52 80 Z" fill="#9A6842" />
                <path d="M58 84 C68 62, 104 60, 114 82 C100 98, 72 102, 58 84 Z" fill="#7D5031" />
                <circle cx="122" cy="56" r="24" fill="#8C5936" />
                <ellipse cx="128" cy="61" rx="14" ry="11" fill="#F6EBDC" />
                <circle cx="125" cy="66" r="4.5" fill="#E69A8D" fillOpacity={sparrowAsleep || petAnimating ? '0.9' : '0.45'} />
                <polygon points="142,54 160,60 142,66" fill="#E0A545" />
                {sparrowAsleep || petAnimating ? (
                  <path d="M124 53 Q130 47 136 53" stroke="#2B2118" strokeWidth="3.2" fill="none" strokeLinecap="round" />
                ) : (
                  <>
                    <circle cx="131" cy="53" r="4" fill="#2B2118" />
                    <circle cx="132.5" cy="51.5" r="1.4" fill="#FFFFFF" />
                  </>
                )}
              </svg>
            </button>

            <div className="absolute bottom-3 right-3 text-xs text-white bg-black/50 backdrop-blur-sm rounded-xl px-3.5 py-2 tabular-nums">
              {sparrowAsleep
                ? 'گنجشک در آرامش چشم‌هایش را بست'
                : `ریتم آرامش: ${toPersianDigits(sparrowCalmSteps)} از ${toPersianDigits(SPARROW_CALM_TARGET)} بازدم`}
            </div>
          </div>

          <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-sm text-[var(--ink)] leading-relaxed max-w-xl">
              {sparrowAsleep
                ? 'آفرین، چهار بازدم آرام با هم کشیدیم و گنجشک آسوده به خواب رفت.'
                : SPARROW_MESSAGES[Math.min(sparrowCalmSteps, SPARROW_MESSAGES.length - 1)]}
            </p>
            <button
              type="button"
              disabled={sparrowAsleep}
              onClick={handleExhalePetSparrow}
              className="min-h-[44px] px-5 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-45 shrink-0"
            >
              {sparrowAsleep ? 'در حال استراحت' : 'بازدم و نوازش آرام'}
            </button>
          </div>
        </div>
      )}

      {/* ---------- 3. PLANT (CLASSIC 1-TAP WATERING + OPTIONAL REAL-LIFE STEPS) ---------- */}
      {activeGame === 'plant' && (
        <div className="sanctuary-surface rounded-3xl overflow-hidden">
          <div
            onClick={handleQuickWaterPlant}
            role="button"
            tabIndex={0}
            aria-label="روی گلدان بزن تا گیاه با آبپاش آبیاری شود"
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleQuickWaterPlant();
              }
            }}
            className="relative aspect-[16/10] sm:aspect-[16/9] w-full overflow-hidden bg-gradient-to-br from-[#F0E3CE] to-[#D4E4D8] cursor-pointer group"
          >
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
              <div className="absolute inset-0 bg-gradient-to-bl from-[#F8D97A]/50 via-[#F8D97A]/18 to-transparent pointer-events-none animate-enter" />
            )}

            {/* Tilt Watering Can Animation */}
            {isPouring && (
              <div
                key={`can-${waterSplashKey}`}
                aria-hidden="true"
                className="pointer-events-none absolute left-[52%] top-[10%] sm:top-[12%] w-20 h-20 sm:w-24 sm:h-24 animate-cozy-can-tilt z-10"
              >
                <svg viewBox="0 0 110 90" className="w-full h-full drop-shadow-md">
                  <path
                    d="M36 42 L10 56 L14 63 L40 50 Z"
                    fill="#3E7C84"
                  />
                  <ellipse cx="10" cy="60" rx="5" ry="7" transform="rotate(-24 10 60)" fill="#2B5D64" />
                  <path
                    d="M66 30 C82 26, 92 40, 82 54 C76 62, 66 60, 66 54"
                    fill="none"
                    stroke="#2B5D64"
                    strokeWidth="6"
                    strokeLinecap="round"
                  />
                  <rect x="34" y="34" width="38" height="36" rx="8" fill="#4E939C" />
                  <rect x="38" y="29" width="30" height="7" rx="3.5" fill="#6BB1B9" />
                  <rect x="34" y="47" width="38" height="5" fill="#E3BE7A" fillOpacity="0.65" />
                </svg>
              </div>
            )}

            {/* Pouring water drops */}
            {waterSplashKey > 0 && (
              <div
                key={waterSplashKey}
                className="pointer-events-none absolute left-1/2 -translate-x-1/2 top-[24%] w-32 h-28 flex justify-around"
              >
                {[0, 1, 2, 3, 4].map((d) => (
                  <span
                    key={d}
                    className="h-4 w-2.5 rounded-full bg-[#4AA9B8] animate-cozy-drop"
                    style={{animationDelay: `${d * 85}ms`}}
                  />
                ))}
              </div>
            )}

            {/* Falling golden seed animation */}
            {seedDropKey > 0 && (
              <div
                key={`seed-${seedDropKey}`}
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 -translate-x-1/2 top-[34%] animate-cozy-drop"
              >
                <span className="block h-3.5 w-3 rounded-full bg-[#D9A74A] ring-2 ring-[#FFF3D1]" />
              </div>
            )}

            {/* Plant SVG */}
            <div
              className={`pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-[39%] sm:bottom-[41%] w-48 sm:w-64 h-44 sm:h-56 flex items-end justify-center transition-transform duration-300 ${
                plantPulse ? 'scale-105' : 'group-hover:scale-[1.02]'
              }`}
            >
              <svg viewBox="0 0 220 220" className="w-full h-full drop-shadow-sm">
                {!seedPlanted && (
                  <g>
                    <ellipse cx="110" cy="198" rx="22" ry="7" fill="#6F4C30" />
                    <ellipse cx="110" cy="196" rx="14" ry="4" fill="#5A3C24" />
                  </g>
                )}
                {seedPlanted && currentStageIdx === 0 && (
                  <g>
                    <ellipse cx="110" cy="198" rx="20" ry="6.5" fill="#6F4C30" />
                    <ellipse cx="110" cy="191" rx="8" ry="5.5" fill="#C9A25E" stroke="#9A7234" strokeWidth="1.5" />
                  </g>
                )}
                {seedPlanted && currentStageIdx >= 1 && (
                  <g>
                    <path
                      d={currentStageIdx === 1 ? 'M110 202 Q108 176 110 156' : currentStageIdx === 2 ? 'M110 202 Q105 162 112 118' : 'M110 202 Q104 150 112 86'}
                      stroke="#3B7A4A"
                      strokeWidth={currentStageIdx >= 3 ? '9' : '6'}
                      strokeLinecap="round"
                      fill="none"
                    />
                    <path d="M110 162 Q86 146 76 164 Q94 176 110 162 Z" fill="#59A364" />
                    <path d="M110 160 Q134 142 146 160 Q126 174 110 160 Z" fill="#4B9155" />
                  </g>
                )}
                {seedPlanted && currentStageIdx >= 2 && (
                  <g>
                    <ellipse cx="64" cy="104" rx="18" ry="10" transform="rotate(-25 64 104)" fill="#4B9155" />
                    <ellipse cx="158" cy="96" rx="19" ry="10" transform="rotate(24 158 96)" fill="#4B9155" />
                    <ellipse cx="110" cy="110" rx="17" ry="10" fill="#59A364" />
                  </g>
                )}
                {seedPlanted && currentStageIdx >= 3 && (
                  <g>
                    <circle cx="110" cy="76" r="24" fill="#3D834B" />
                    <circle cx="80" cy="74" r="18" fill="#4E965A" />
                    <circle cx="140" cy="74" r="18" fill="#4E965A" />
                    <circle cx="98" cy="54" r="6" fill="#E39E8C" />
                    <circle cx="128" cy="60" r="6" fill="#E39E8C" />
                  </g>
                )}
                {seedPlanted && currentStageIdx >= 4 && (
                  <g>
                    <circle cx="110" cy="62" r="10" fill="#D1493A" />
                    <circle cx="74" cy="82" r="8.5" fill="#C94133" />
                    <circle cx="144" cy="80" r="8.5" fill="#C94133" />
                    <circle cx="92" cy="50" r="6.5" fill="#FFF9F0" />
                    <circle cx="128" cy="48" r="6.5" fill="#FFF9F0" />
                  </g>
                )}
              </svg>
            </div>

            <div className="pointer-events-none absolute top-3 left-3 text-[11px] font-semibold text-white bg-black/45 backdrop-blur-sm rounded-xl px-3 py-1.5 tabular-nums">
              آبیاری: {toPersianDigits(cozy.plantWaterCount)} · نور: {toPersianDigits(sunBoostCount)}
            </div>
            <div className="pointer-events-none absolute bottom-3 right-3 text-xs text-white bg-black/55 backdrop-blur-sm rounded-xl px-3.5 py-2">
              {!seedPlanted
                ? 'گلدان آماده است · بزن تا بذر تازه بکاری'
                : `${currentPlantStage.title} · روی گلدان بزن تا آب بگیرد · هرگز خشک نمی‌شود`}
            </div>
          </div>

          <div className="p-5 sm:p-6 space-y-5">
            {/* Classic tactile controls: plant seed -> sunlight -> water */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <p className="text-sm font-semibold text-[var(--ink)]">
                  {!seedPlanted
                    ? 'اول یک بذر کوچک در خاک بکار، بعد با آب و آفتاب رشدش بده.'
                    : currentPlantStage.hint}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {!seedPlanted ? (
                    <button
                      type="button"
                      onClick={handlePlantSeed}
                      className="min-h-[44px] px-5 rounded-xl bg-[#B57B1C] dark:bg-[#E5BE75] text-white dark:text-[#1D160B] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer active:scale-[0.98]"
                    >
                      <Sprout className="h-4 w-4" />
                      <span>کاشتن بذر</span>
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={handleWarmSun}
                        className="min-h-[44px] px-3.5 rounded-xl bg-[#FBF2E1] dark:bg-[#2B2316] text-xs font-bold text-[#9E6A1C] dark:text-[#E3BE7A] inline-flex items-center gap-1.5 cursor-pointer active:scale-[0.98]"
                      >
                        <Sun className="h-4 w-4" />
                        <span>نور آفتاب</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleQuickWaterPlant}
                        className="min-h-[44px] px-5 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer active:scale-[0.98]"
                      >
                        <Droplets className="h-4 w-4" />
                        <span>آبیاری با آبپاش</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* 5-Stage Visual Growth Strip */}
              <div className="grid grid-cols-5 gap-1.5" aria-label="مراحل رشد گیاه">
                {PLANT_STAGES.map((st, idx) => {
                  const reached = idx <= currentStageIdx;
                  const current = idx === currentStageIdx;
                  return (
                    <div
                      key={st.short}
                      className={`rounded-xl py-2 px-1 text-center transition-colors ${
                        current
                          ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                          : reached
                            ? 'bg-[#E2F1EE] dark:bg-[#1B332E] text-[#14635C] dark:text-[#78C6B7]'
                            : 'bg-[#F4EEE4] dark:bg-[#1A2421] text-[var(--ink-muted)]'
                      }`}
                    >
                      <span className="block text-[11px] font-bold">{st.short}</span>
                    </div>
                  );
                })}
              </div>

              {/* Full Bloom Celebration + Replant */}
              {currentStageIdx >= 4 && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#E2F1EE] dark:bg-[#1B332E] p-3.5">
                  <p className="text-xs sm:text-sm font-semibold text-[#14635C] dark:text-[#8CD4C5]">
                    درختچه‌ات کامل شکوفه داد! می‌توانی همین‌طور لذت ببری یا یک نهال تازه بکاری.
                  </p>
                  <button
                    type="button"
                    onClick={handleReplantFresh}
                    className="min-h-[40px] px-4 rounded-xl bg-white/90 dark:bg-[#10201C] text-xs font-bold text-[#14635C] dark:text-[#78C6B7] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>کاشت نهال تازه</span>
                  </button>
                </div>
              )}
            </div>

            {/* Optional mindful bonus: real-life behavioral activation actions */}
            <div className="pt-4 border-t border-[var(--border)] space-y-3">
              <div>
                <p className="text-xs font-bold text-[var(--ink)]">
                  قدم واقعی امروز (اختیاری)
                </p>
                <p className="text-[11px] text-[var(--ink-secondary)] mt-0.5">
                  اگر امروز یک کار کوچک برای خودت انجام دادی، با آن به گیاه آب و آفتاب اضافه بده:
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {REAL_LIFE_ACTIONS.map((act) => {
                  const done = doneRealActions.includes(act.label);
                  return (
                    <button
                      key={act.id}
                      type="button"
                      onClick={() => handleRealActionWater(act.label)}
                      className={`min-h-[42px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                        done
                          ? 'bg-[#E2F1EE] dark:bg-[#1B332E] text-[#14635C] dark:text-[#78C6B7]'
                          : 'bg-[#F2EBE0] dark:bg-[#202D2A] text-[var(--ink)] hover:opacity-90'
                      }`}
                    >
                      {done ? <Check className="h-3.5 w-3.5" /> : <Droplets className="h-3.5 w-3.5 text-[#2E6FA8] dark:text-[#82B4E5]" />}
                      <span>{act.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <div className="flex-1 flex items-center gap-1.5">
                  <input
                    type="text"
                    value={customAction}
                    onChange={(e) => setCustomAction(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && customAction.trim()) {
                        handleRealActionWater(customAction.trim());
                        setCustomAction('');
                      }
                    }}
                    placeholder="یا یک کار کوچک دیگر که خودت انجام دادی…"
                    className="flex-1 min-h-[44px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FBF8F3] dark:bg-[#0E1514] px-3.5 text-xs text-[var(--ink)]"
                  />
                  <VoiceInputButton
                    compact
                    label="گفتن کار امروز"
                    onTranscript={(chunk) =>
                      setCustomAction((prev) => (prev ? `${prev} ${chunk}` : chunk))
                    }
                  />
                </div>
                <button
                  type="button"
                  disabled={!customAction.trim()}
                  onClick={() => {
                    handleRealActionWater(customAction.trim());
                    setCustomAction('');
                  }}
                  className="min-h-[44px] px-4 rounded-xl bg-[#2E6FA8] dark:bg-[#82B4E5] text-white dark:text-[#0E1A26] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45 shrink-0"
                >
                  <Droplets className="h-4 w-4" />
                  <span>آبیاری با این قدم</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ---------- 4. EGGS (CLASSIC 1-TAP COLLECTING + OPTIONAL GRATITUDE NOTES) ---------- */}
      {activeGame === 'eggs' && (
        <div className="sanctuary-surface rounded-3xl overflow-hidden">
          <div className="relative aspect-[16/10] sm:aspect-[16/9] w-full overflow-hidden bg-gradient-to-br from-[#F2DEC0] to-[#CFA678]">
            {!imgFailed.eggs && (
              <img
                src={GAME_IMAGES.eggs}
                alt="لانه گرم مرغ محلی"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed((p) => ({...p, eggs: true}))}
                className="absolute inset-0 h-full w-full object-cover"
              />
            )}
            <div className={`absolute inset-0 pointer-events-none transition-colors duration-700 ${atmosphereOverlay}`} />

            {/* Subtle glint hearts when collecting an egg */}
            {eggGlints.map((gid, i) => (
              <span
                key={gid}
                aria-hidden="true"
                className="pointer-events-none absolute top-[44%] text-[#FFF6DC] animate-cozy-float"
                style={{left: `${34 + (i % 3) * 16}%`}}
              >
                <Sparkles className="h-6 w-6 drop-shadow-md" />
              </span>
            ))}

            {/* 3 Nest Eggs in the center straw nest — revealed clearly when the hen steps aside */}
            <div className="absolute left-1/2 -translate-x-1/2 bottom-[21%] sm:bottom-[23%] flex items-end justify-center gap-3.5 sm:gap-6 px-2 z-10">
              {[0, 1, 2].map((idx) => {
                const laid = laidEggs.includes(idx);
                const collected = collectedEggs.includes(idx);
                const revealed = henStage === 'aside' && laid;
                const hopping = eggHopIdx === idx;
                const hasNote = !!eggNotes[idx]?.trim();
                if (!laid) return null;
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={henStage !== 'aside'}
                    onClick={() => handleCollectEgg(idx)}
                    aria-label={
                      henStage !== 'aside'
                        ? 'اول مرغ را ناز کن تا کنار برود'
                        : collected
                          ? `تخم‌مرغ ${toPersianDigits(idx + 1)} در سبد است؛ برای افزودن یادداشت قدردانی بزن`
                          : `برداشتن تخم‌مرغ ${toPersianDigits(idx + 1)} و گذاشتن در سبد`
                    }
                    className={`flex flex-col items-center transition-all duration-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-white rounded-full p-1 ${
                      hopping ? 'animate-cozy-egg-hop' : ''
                    } ${
                      !revealed
                        ? 'opacity-30 scale-75 pointer-events-none'
                        : collected
                          ? 'opacity-35 scale-90 translate-y-2 cursor-pointer'
                          : 'opacity-100 scale-100 hover:-translate-y-1.5 active:scale-95 animate-cozy-bob cursor-pointer'
                    }`}
                  >
                    <svg viewBox="0 0 60 76" className="w-12 h-[60px] sm:w-16 sm:h-[80px] drop-shadow-md">
                      <ellipse
                        cx="30"
                        cy="40"
                        rx="22"
                        ry="28"
                        fill={collected ? '#E6DAC6' : '#FFF7E8'}
                        stroke={collected ? '#BFA88B' : hasNote ? '#B57B1C' : '#D5A96A'}
                        strokeWidth="2.5"
                      />
                      {!collected && (
                        <>
                          <ellipse cx="22" cy="28" rx="6" ry="10" transform="rotate(-18 22 28)" fill="#FFFFFF" fillOpacity="0.6" />
                          {hasNote && <circle cx="30" cy="46" r="4.5" fill="#E3BE7A" />}
                        </>
                      )}
                    </svg>
                    {revealed && !collected && (
                      <span className="mt-0.5 text-[10px] font-bold text-white bg-black/50 backdrop-blur-sm px-2 py-0.5 rounded-full">
                        بردار
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Cozy Local Hen: idle (beside nest) -> pet -> onNest (lays eggs) -> pet -> aside (reveals eggs) */}
            <button
              type="button"
              onClick={handlePetHen}
              aria-label={
                henStage === 'idle'
                  ? 'ناز کردن مرغ تا برود روی لانه و تخم بگذارد'
                  : henStage === 'onNest'
                    ? 'ناز کردن مرغ تا برود کنار و تخم‌مرغ‌ها پیدا شوند'
                    : 'ناز کردن دوباره‌ی مرغ مهربان'
              }
              className={`absolute bottom-[20%] sm:bottom-[22%] cursor-pointer rounded-full p-1 transition-all duration-700 ease-out focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                henStage === 'onNest'
                  ? 'left-1/2 -translate-x-1/2 scale-105 z-20'
                  : henStage === 'aside'
                    ? 'left-[5%] sm:left-[10%] translate-x-0 scale-90 z-20'
                    : 'left-[10%] sm:left-[16%] translate-x-0 scale-100 z-20'
              } ${henHappy ? '-translate-y-2' : 'animate-cozy-bob hover:scale-105'}`}
            >
              {/* Floating hearts when petting the hen */}
              {henHearts.map((hid, idx) => (
                <span
                  key={hid}
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-4 text-[#D95B50] animate-cozy-float"
                  style={{left: `${24 + (idx % 3) * 24}%`}}
                >
                  <Heart className="h-5 w-5 fill-[#E06458]" />
                </span>
              ))}

              <svg viewBox="0 0 150 135" className="w-28 h-24 sm:w-40 sm:h-36 drop-shadow-md">
                {/* Tail feathers */}
                <path d="M36 74 C14 58, 12 36, 28 34 C26 48, 36 58, 44 66 Z" fill="#9E5634" />
                <path d="M34 80 C12 72, 8 54, 22 48 C24 60, 32 68, 42 74 Z" fill="#C47443" />
                {/* Plump body */}
                <ellipse cx="74" cy="84" rx="42" ry="32" fill="#FBF3E4" stroke="#E0CCB0" strokeWidth="2" />
                {/* Cozy wing */}
                <path
                  d={henHappy ? 'M54 78 C66 56, 94 58, 96 80 C82 94, 62 94, 54 78 Z' : 'M50 84 C62 66, 90 66, 92 86 C78 98, 60 98, 50 84 Z'}
                  fill="#D9915B"
                />
                {/* Head & neck */}
                <circle cx="102" cy="52" r="21" fill="#FBF3E4" />
                {/* Red comb */}
                <path d="M90 34 C92 22, 102 22, 103 31 C107 21, 117 24, 114 35 Z" fill="#C94133" />
                {/* Beak & wattle */}
                <polygon points="120,49 135,54 120,59" fill="#E3AA47" />
                <ellipse cx="118" cy="61" rx="4" ry="5.5" fill="#C94133" />
                {/* Eye */}
                {henHappy ? (
                  <path d="M104 49 Q109 44 114 49" stroke="#2B2118" strokeWidth="2.8" fill="none" strokeLinecap="round" />
                ) : (
                  <>
                    <circle cx="109" cy="49" r="3.4" fill="#2B2118" />
                    <circle cx="110.2" cy="47.8" r="1.2" fill="#FFFFFF" />
                  </>
                )}
                {/* Rosy cheek */}
                <circle cx="106" cy="58" r="4" fill="#E89A8A" fillOpacity={henHappy ? '0.9' : '0.45'} />
              </svg>
              <span className="block -mt-1 text-[10px] font-bold text-white bg-black/55 backdrop-blur-sm px-2.5 py-0.5 rounded-full whitespace-nowrap">
                {henStage === 'idle'
                  ? 'ناز کن برود لانه'
                  : henStage === 'onNest'
                    ? 'ناز کن برود کنار'
                    : 'ناز کردن مرغ'}
              </span>
            </button>

            <div className="pointer-events-none absolute top-3 left-3 text-[11px] font-semibold text-white bg-black/45 backdrop-blur-sm rounded-xl px-3 py-1.5 tabular-nums">
              مجموع کل: {toPersianDigits(cozy.eggsCollected)}
            </div>
            <div className="pointer-events-none absolute bottom-3 right-3 text-xs text-white bg-black/55 backdrop-blur-sm rounded-xl px-3.5 py-2 tabular-nums">
              {henStatusHint
                ? henStatusHint
                : henStage === 'idle'
                  ? 'مرغ را ناز کن تا برود تخم بگذارد'
                  : henStage === 'onNest'
                    ? 'دوباره نازش کن تا از روی تخم‌ها کنار برود'
                    : `سبد امروز: ${toPersianDigits(collectedEggs.length)} از ۳`}
            </div>
          </div>

          <div className="p-5 sm:p-6 space-y-5">
            {/* Step-by-step gentle guide + actions + breakfast bridge */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <p className="text-sm font-semibold text-[var(--ink)]">
                  {henStage === 'idle'
                    ? 'قدم اول: مرغ را ناز کن تا با خیال راحت برود روی لانه و تخم بگذارد.'
                    : henStage === 'onNest'
                      ? 'قدم دوم: دوباره مرغ را ناز کن تا برود کنار و تخم‌مرغ‌های گرم پیدا شوند.'
                      : collectedEggs.length < 3
                        ? 'قدم سوم: حالا تخم‌مرغ‌ها را دونه دونه بردار و در سبد بگذار.'
                        : 'آفرین! هر سه تخم‌مرغ تازه جمع شد؛ حالا برو یک صبحانه‌ی گرم بخور.'}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {henStage !== 'aside' && (
                    <button
                      type="button"
                      onClick={handlePetHen}
                      className="min-h-[42px] px-4 rounded-xl bg-[#B57B1C] dark:bg-[#E5BE75] text-white dark:text-[#1D160B] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 active:scale-[0.98]"
                    >
                      <Heart className="h-3.5 w-3.5" />
                      <span>{henStage === 'idle' ? 'ناز کردن مرغ' : 'ناز کردن تا کنار برود'}</span>
                    </button>
                  )}
                  {collectedEggs.length > 0 && (
                    <button
                      type="button"
                      onClick={handleCarryEggsToBreakfast}
                      className="min-h-[42px] px-4 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 active:scale-[0.98]"
                    >
                      <Coffee className="h-3.5 w-3.5" />
                      <span>برو صبحانه بخور</span>
                    </button>
                  )}
                  {henStage === 'aside' && collectedEggs.length >= 3 && (
                    <button
                      type="button"
                      onClick={handleRefillNest}
                      className="min-h-[42px] px-3.5 rounded-xl bg-[#F2EBE0] dark:bg-[#202D2A] text-xs font-bold text-[var(--ink)] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>شروع دوباره</span>
                    </button>
                  )}
                </div>
              </div>

              {/* 3-Step Visual Journey Strip */}
              <div className="grid grid-cols-3 gap-1.5 text-center text-[11px] font-bold">
                <div
                  className={`rounded-xl py-2 px-2 ${
                    henStage === 'idle'
                      ? 'bg-[#B57B1C] text-white'
                      : 'bg-[#E2F1EE] dark:bg-[#1B332E] text-[#14635C] dark:text-[#78C6B7]'
                  }`}
                >
                  ۱. ناز و تخم‌گذاری
                </div>
                <div
                  className={`rounded-xl py-2 px-2 ${
                    henStage === 'onNest'
                      ? 'bg-[#B57B1C] text-white'
                      : henStage === 'aside'
                        ? 'bg-[#E2F1EE] dark:bg-[#1B332E] text-[#14635C] dark:text-[#78C6B7]'
                        : 'bg-[#F4EEE4] dark:bg-[#1A2421] text-[var(--ink-muted)]'
                  }`}
                >
                  ۲. ناز تا کنار برود
                </div>
                <div
                  className={`rounded-xl py-2 px-2 ${
                    henStage === 'aside'
                      ? collectedEggs.length >= 3
                        ? 'bg-[#14635C] text-white'
                        : 'bg-[#B57B1C] text-white'
                      : 'bg-[#F4EEE4] dark:bg-[#1A2421] text-[var(--ink-muted)]'
                  }`}
                >
                  ۳. برداشتن و صبحانه
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {[0, 1, 2].map((idx) => {
                  const collected = collectedEggs.includes(idx);
                  const note = eggNotes[idx]?.trim() || '';
                  const isEditing = activeEggSlot === idx;
                  const readyToPick = henStage === 'aside' && !collected;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        if (henStage !== 'aside') {
                          handlePetHen();
                        } else if (!collected) {
                          handleCollectEgg(idx);
                        } else {
                          setActiveEggSlot(isEditing ? null : idx);
                          setEggDraft(note);
                        }
                      }}
                      className={`min-h-[68px] text-right rounded-2xl p-3 border transition-colors cursor-pointer flex items-start gap-2.5 ${
                        isEditing
                          ? 'bg-[#FBF2E1] dark:bg-[#2B2316] border-[#B57B1C]'
                          : collected
                            ? 'bg-[#FAF6F0] dark:bg-[#192420] border-[#E6DAC6] dark:border-[#2B3A35]'
                            : readyToPick
                              ? 'bg-[#FFF9ED] dark:bg-[#262015] border-[#D5A96A]'
                              : 'bg-[#F4EEE4]/65 dark:bg-[#141C19] border-dashed border-[#D3C3AA] dark:border-[#2E3C37]'
                      }`}
                    >
                      <span
                        className={`mt-0.5 h-8 w-8 rounded-full flex items-center justify-center shrink-0 ${
                          collected
                            ? 'bg-[#FFF7E8] border border-[#D5A96A] text-[#9E6A1C]'
                            : 'bg-black/5 dark:bg-white/5 text-[var(--ink-muted)]'
                        }`}
                      >
                        <Egg className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs font-bold text-[var(--ink)] tabular-nums">
                          تخم‌مرغ {toPersianDigits(idx + 1)} ·{' '}
                          {henStage === 'idle'
                            ? 'منتظر ناز'
                            : henStage === 'onNest'
                              ? 'زیر مرغ'
                              : collected
                                ? 'در سبد'
                                : 'آماده برداشتن'}
                        </span>
                        <span className="block text-[11px] text-[var(--ink-secondary)] mt-0.5 leading-snug">
                          {note
                            ? note
                            : henStage !== 'aside'
                              ? 'مرغ را ناز کن'
                              : collected
                                ? 'برای افزودن قدردانی (اختیاری) بزن'
                                : 'بزن تا در سبد بیفتد'}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Optional daily gratitude note attached to eggs */}
            <div className="pt-4 border-t border-[var(--border)] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-[var(--ink)]">
                  {activeEggSlot !== null
                    ? `یادداشت قدردانی برای تخم‌مرغ ${toPersianDigits(activeEggSlot + 1)} (اختیاری)`
                    : 'اتفاق خوب امروز (اختیاری)'}
                </p>
                {activeEggSlot !== null && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveEggSlot(null);
                      setEggDraft('');
                    }}
                    className="text-[11px] font-semibold text-[var(--ink-muted)] cursor-pointer"
                  >
                    انصراف
                  </button>
                )}
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="flex-1 flex items-center gap-1.5">
                  <input
                    type="text"
                    value={eggDraft}
                    onChange={(e) => setEggDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSaveEggNote();
                    }}
                    placeholder="یک اتفاق کوچک خوب امروز (مثلاً یک چای گرم یا یک لبخند)…"
                    className="flex-1 min-h-[44px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FBF8F3] dark:bg-[#0E1514] px-3.5 text-xs sm:text-sm text-[var(--ink)]"
                  />
                  <VoiceInputButton
                    compact
                    label="گفتن قدردانی"
                    onTranscript={(chunk) =>
                      setEggDraft((prev) => (prev ? `${prev} ${chunk}` : chunk))
                    }
                  />
                </div>
                <button
                  type="button"
                  disabled={!eggDraft.trim()}
                  onClick={() => handleSaveEggNote()}
                  className="min-h-[44px] px-5 rounded-xl bg-[#B57B1C] dark:bg-[#E5BE75] text-white dark:text-[#1D160B] text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-45 shrink-0"
                >
                  ثبت روی تخم‌مرغ
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ---------- 5. BREAKFAST (GENTLE SELF-CARE, NO SCORING) ---------- */}
      {activeGame === 'breakfast' && (
        <div className="sanctuary-surface rounded-3xl overflow-hidden">
          <div className="relative aspect-[16/10] sm:aspect-[16/9] w-full overflow-hidden bg-gradient-to-br from-[#DFC59F] to-[#B78F64]">
            {!imgFailed.breakfast && (
              <img
                src={GAME_IMAGES.breakfast}
                alt="سفره‌ی صبحانه‌ی چوبی ایرانی"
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
              </svg>
            )}
            {placedItems.includes('cheese') && (
              <svg viewBox="0 0 120 96" className="absolute left-[42%] top-[52%] w-20 sm:w-32 drop-shadow-md animate-cozy-pop">
                <ellipse cx="60" cy="54" rx="50" ry="30" fill="#FFFDF9" stroke="#2D7E8A" strokeWidth="4" />
                <rect x="30" y="34" width="38" height="28" rx="4" fill="#F8F6F0" stroke="#DDD6C9" strokeWidth="2" />
              </svg>
            )}
            {placedItems.includes('greens') && (
              <svg viewBox="0 0 120 90" className="absolute right-[18%] sm:right-[22%] top-[48%] w-20 sm:w-28 drop-shadow-md animate-cozy-pop">
                <ellipse cx="60" cy="50" rx="48" ry="28" fill="#FFFDF9" stroke="#2D7E8A" strokeWidth="3.5" />
                <circle cx="42" cy="46" r="11" fill="#D84C3F" />
                <circle cx="62" cy="42" r="10" fill="#5CA35A" />
              </svg>
            )}
            {placedItems.includes('main') && (
              <svg viewBox="0 0 130 100" className="absolute left-[34%] top-[28%] w-24 sm:w-36 drop-shadow-md animate-cozy-pop">
                <ellipse cx="65" cy="52" rx="48" ry="30" fill="#FFFDF9" stroke="#C9973E" strokeWidth="4" />
                <circle cx="65" cy="50" r="14" fill="#E3A83B" />
              </svg>
            )}
            {placedItems.includes('tea') && (
              <button
                type="button"
                key={teaSipKey}
                onClick={handleSipTea}
                aria-label={teaSips >= 3 ? 'چای تمام شد؛ برای ریختن چای تازه بزن' : 'نوشیدن یک جرعه چای'}
                className="absolute right-[24%] sm:right-[26%] top-[20%] w-20 sm:w-24 cursor-pointer animate-cozy-pop focus:outline-none focus-visible:ring-2 focus-visible:ring-white rounded-full"
              >
                {/* Animated steam wisps while tea has liquid */}
                {teaSips < 3 && (
                  <span aria-hidden="true" className="pointer-events-none flex justify-center gap-1.5 mb-0.5">
                    <span className="h-4 w-1 rounded-full bg-white/75 animate-cozy-steam" />
                    <span className="h-5 w-1 rounded-full bg-white/80 animate-cozy-steam" style={{animationDelay: '500ms'}} />
                    <span className="h-3.5 w-1 rounded-full bg-white/70 animate-cozy-steam" style={{animationDelay: '1000ms'}} />
                  </span>
                )}
                <svg viewBox="0 0 70 86" className="w-16 sm:w-20 mx-auto h-auto drop-shadow-md">
                  <ellipse cx="35" cy="74" rx="30" ry="9" fill="#FFFDF9" stroke="#9B2D38" strokeWidth="2.5" />
                  <path d="M20 20 L50 20 C46 38, 44 44, 48 68 L22 68 C26 44, 24 38, 20 20 Z" fill="#FFFDF9" fillOpacity="0.28" stroke="#FFFDF9" strokeWidth="2.5" />
                  {teaSips < 3 && (
                    <path
                      d={
                        teaSips === 0
                          ? 'M22 26 L48 26 C45 40, 44 45, 47 67 L23 67 C26 45, 25 40, 22 26 Z'
                          : teaSips === 1
                            ? 'M23.5 40 L46.5 40 C44.5 48, 44 52, 47 67 L23 67 C26 52, 25.5 48, 23.5 40 Z'
                            : 'M24 54 L46 54 C45.5 60, 46 62, 47 67 L23 67 C24 62, 24.5 60, 24 54 Z'
                      }
                      fill="#A63420"
                      fillOpacity="0.9"
                    />
                  )}
                </svg>
                <span className="block text-[10px] font-bold text-white bg-black/50 backdrop-blur-sm rounded-full px-2 py-0.5 mt-0.5">
                  {teaSips >= 3 ? 'چای تازه' : 'بنوش'}
                </span>
              </button>
            )}

            <div className="pointer-events-none absolute top-3 left-3 text-[11px] font-semibold text-white bg-black/45 backdrop-blur-sm rounded-xl px-3 py-1.5 tabular-nums">
              {eggsBroughtToBreakfast
                ? 'با تخم‌مرغ تازه‌ی مرغدانی'
                : `صبحانه‌های چیده‌شده: ${toPersianDigits(cozy.breakfastsMade)}`}
            </div>
            <div className="pointer-events-none absolute bottom-3 right-3 text-xs text-white bg-black/55 backdrop-blur-sm rounded-xl px-3.5 py-2">
              {placedItems.includes('tea') && teaSips > 0 && teaSips < 3
                ? `جرعه‌ی ${toPersianDigits(teaSips)} از ۳ · گوارای وجود`
                : placedItems.includes('tea') && teaSips >= 3
                  ? 'چای تمام شد · روی استکان بزن تا تازه بریزی'
                  : 'میز را بچین و یک استکان چای داغ بنوش'}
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
                    setTeaSips(0);
                  }}
                  className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold cursor-pointer ${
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
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#E2F1EE] dark:bg-[#1B332E] p-4">
                <p className="text-xs sm:text-sm font-medium text-[#14635C] dark:text-[#8CD4C5]">
                  {teaSips >= 3
                    ? 'نوش جان! یک چای داغ تازه هم هست اگر هنوز هوس کردی.'
                    : 'سفره آماده است؛ روی استکان چای بزن و با آرامش بنوش.'}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSipTea}
                    className="min-h-[40px] px-4 rounded-xl bg-[#A63420] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Coffee className="h-3.5 w-3.5" />
                    <span>{teaSips >= 3 ? 'چای تازه بریز' : 'نوشیدن چای'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTeaSipKey((k) => k + 1);
                      setTeaSips(0);
                      setPlacedItems([]);
                      setBreakfastDone(false);
                    }}
                    className="min-h-[40px] px-4 rounded-xl bg-white/85 dark:bg-[#10201C] text-xs font-bold text-[#14635C] dark:text-[#78C6B7] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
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
                      className={`min-h-[42px] px-4 rounded-xl text-xs font-semibold border cursor-pointer ${
                        placed
                          ? 'bg-[#E2F1EE] dark:bg-[#1B332E] border-transparent text-[#14635C] dark:text-[#78C6B7] opacity-75'
                          : 'sanctuary-surface text-[var(--ink)] hover:border-[#14635C]'
                      }`}
                    >
                      {placed ? `روی سفره: ${item.label}` : `+ ${item.label}`}
                    </button>
                  );
                })}
                {placedItems.includes('tea') && (
                  <button
                    type="button"
                    onClick={handleSipTea}
                    className="min-h-[42px] px-4 rounded-xl bg-[#A63420] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Coffee className="h-3.5 w-3.5" />
                    <span>{teaSips >= 3 ? 'چای تازه بریز' : 'نوشیدن چای'}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ---------- 6–9: FOUR NEW CALMING GAMES ---------- */}
      {activeGame === 'lanterns' && (
        <LanternBreathGame
          chimeEnabled={chimeEnabled}
          onComplete={() => {
            markCarePresence('lanterns', {});
            markEnded('lanterns');
          }}
        />
      )}
      {activeGame === 'sand' && (
        <ZenSandGardenGame
          onComplete={() => {
            markCarePresence('sand', {});
            markEnded('sand');
          }}
        />
      )}
      {activeGame === 'clouds' && (
        <ThoughtCloudsGame
          chimeEnabled={chimeEnabled}
          onComplete={() => {
            markCarePresence('clouds', {});
            markEnded('clouds');
          }}
        />
      )}
      {activeGame === 'sky' && (
        <NightSkyStarsGame
          moods={state.moods}
          onComplete={() => {
            markCarePresence('sky', {});
            markEnded('sky');
          }}
        />
      )}

      <CozyGentleFooter onOpenEmergency={() => onJump('calm', 'coping')} />
    </div>
  );
}
