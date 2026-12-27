import {useEffect, useMemo, useState} from 'react';
import {
  Check,
  Lock,
  Maximize2,
  Minimize2,
  Minus,
  Moon,
  Pause,
  Phone,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Timer,
  Trash2,
  Unlock,
  Video,
  Volume2,
  VolumeX,
  Wind,
  X,
} from 'lucide-react';
import {
  BREATHING_PRESETS,
  SOUND_PRESET_MIXES,
  SOUND_TRACKS,
} from '../data/content';
import {ambientAudio, type AudioPlaybackStatus} from '../lib/audioEngine';
import {
  getEitaaWebApp,
  isInsideEitaa,
  toggleEitaaFullscreen,
  toggleEitaaOrientationLock,
  toggleEitaaSpeakerMode,
  triggerHaptic,
} from '../lib/eitaaSdk';
import {createId, toPersianDigits} from '../lib/storage';
import type {AppState, CozyGameState, CustomCopingCard, NavTab, SoundTrackId} from '../types';
import {BoxBreathingGuide} from './BoxBreathingGuide';
import {CozyGamesView} from './CozyGamesView';
import {NightStoriesSection} from './NightStoriesSection';
import {QuickCalmMethodsSection} from './QuickCalmMethodsSection';
import {QuickFocusGames} from './QuickFocusGames';
import {RelatedSectionsBar} from './RelatedSectionsBar';
import {RelaxationLibrary} from './RelaxationLibrary';
import {VideoClipsView} from './VideoClipsView';
import {BellyBreathingStudio, DoubleSighStudio} from './relaxation/BreathStudios';
import {SleepSanctuaryStudio} from './relaxation/SleepSanctuaryStudio';

interface SavedCustomMix {
  id: string;
  label: string;
  volumes: Partial<Record<SoundTrackId, number>>;
}

const CUSTOM_MIXES_KEY = 'aramesh_custom_mixes_v1';

const BODY_RESET_STEPS = [
  'شانه‌ها را بالا بیاور، ۳ ثانیه نگه دار و آرام پایین بینداز.',
  'فک و زبان را رها کن؛ دندان‌ها را از هم فاصله بده.',
  'کف هر دو پا را محکم روی زمین حس کن.',
  'یک جرعه آب خنک بنوش یا دست‌ها را با آب سرد بشوی.',
];

function loadCustomMixes(): SavedCustomMix[] {
  try {
    const raw = localStorage.getItem(CUSTOM_MIXES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

interface CalmViewProps {
  state: AppState;
  initialSubTab?: string;
  initialPresetId?: string;
  showStories: boolean;
  chimeEnabled: boolean;
  soundVolumes: Record<SoundTrackId, number>;
  soundMasterVolume: number;
  soundPaused: boolean;
  soundMuted: boolean;
  audioStatus: AudioPlaybackStatus;
  sleepMinutesLeft: number | null;
  customCopingCards: CustomCopingCard[];
  onVolumeChange: (id: SoundTrackId, vol: number) => void;
  onMasterVolumeChange: (vol: number) => void;
  onTogglePlayPause: () => void;
  onToggleMute: () => void;
  onUnlockAudio: () => void;
  onApplyMix: (volumes: Partial<Record<SoundTrackId, number>>) => void;
  onStopAllSounds: () => void;
  onSetSleepTimer: (mins: number | null) => void;
  onCompleteBreath: () => void;
  onUpdateCozyGames: (patch: Partial<CozyGameState>, rewardPoints?: number) => void;
  onAddCopingCard: (card: CustomCopingCard) => void;
  onDeleteCopingCard: (id: string) => void;
  onJump: (tab: NavTab, subTab?: string, preset?: string) => void;
}

function formatSec(total: number): string {
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${toPersianDigits(String(m).padStart(2, '0'))}:${toPersianDigits(String(s).padStart(2, '0'))}`;
}

export function CalmView({
  state,
  initialSubTab,
  initialPresetId,
  showStories,
  chimeEnabled,
  soundVolumes,
  soundMasterVolume,
  soundPaused,
  soundMuted,
  audioStatus,
  sleepMinutesLeft,
  customCopingCards,
  onVolumeChange,
  onMasterVolumeChange,
  onTogglePlayPause,
  onToggleMute,
  onUnlockAudio,
  onApplyMix,
  onStopAllSounds,
  onSetSleepTimer,
  onCompleteBreath,
  onUpdateCozyGames,
  onAddCopingCard,
  onDeleteCopingCard,
  onJump,
}: CalmViewProps) {
  const [subTab, setSubTab] = useState<'breath' | 'focus' | 'sound' | 'coping' | 'sleep' | 'clips' | 'stories'>(
    initialSubTab === 'focus' ||
      initialSubTab === 'sound' ||
      initialSubTab === 'coping' ||
      initialSubTab === 'sleep' ||
      initialSubTab === 'clips' ||
      (initialSubTab === 'stories' && showStories)
      ? initialSubTab
      : 'breath',
  );
  const [focusMode, setFocusMode] = useState<'cozy' | 'quick'>('cozy');
  const [copingPane, setCopingPane] = useState<'library' | 'methods' | 'body'>('library');

  // Breathing engine + collapsible custom settings
  const [breathMode, setBreathMode] = useState<'box' | 'belly' | 'sigh' | 'presets'>(
    initialPresetId === 'calm-46'
      ? 'belly'
      : initialPresetId && initialPresetId !== 'box-4444'
        ? 'presets'
        : 'box',
  );
  const [presetId, setPresetId] = useState<string>(initialPresetId || BREATHING_PRESETS[0].id);
  const [useCustom, setUseCustom] = useState(false);
  const [customDrawerOpen, setCustomDrawerOpen] = useState(false);
  const [customInhale, setCustomInhale] = useState(4);
  const [customHold, setCustomHold] = useState(2);
  const [customExhale, setCustomExhale] = useState(6);
  const [customCycles, setCustomCycles] = useState(5);
  const [voiceEnabled, setVoiceEnabled] = useState(true);

  const activePreset = useMemo(() => {
    if (useCustom) {
      const phases = [
        {label: 'نفس داخل', seconds: customInhale, instruction: 'آرام از بینی نفس بکش', scale: 1.22},
        ...(customHold > 0
          ? [{label: 'مکث کوتاه', seconds: customHold, instruction: 'نفس را آرام نگه دار', scale: 1.22}]
          : []),
        {label: 'نفس بیرون', seconds: customExhale, instruction: 'آهسته از دهان بیرون بده', scale: 0.86},
      ];
      return {
        id: 'custom',
        title: `دلخواه (${toPersianDigits(customInhale)}-${toPersianDigits(customHold)}-${toPersianDigits(customExhale)})`,
        subtitle: 'تنظیم‌شده توسط تو',
        defaultCycles: customCycles,
        phases,
      };
    }
    return BREATHING_PRESETS.find((p) => p.id === presetId) || BREATHING_PRESETS[0];
  }, [useCustom, customInhale, customHold, customExhale, customCycles, presetId]);

  const [running, setRunning] = useState(false);
  const [cycle, setCycle] = useState(1);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [secLeft, setSecLeft] = useState(activePreset.phases[0].seconds);
  const [finished, setFinished] = useState(false);

  // Coping interactive checklist
  const [checkedBody, setCheckedBody] = useState<number[]>([]);

  // Sound view popovers
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [customMixes, setCustomMixes] = useState<SavedCustomMix[]>(loadCustomMixes);
  const [newMixName, setNewMixName] = useState('');
  const [showSaveMix, setShowSaveMix] = useState(false);
  const [showSleepPicker, setShowSleepPicker] = useState(false);
  const [eitaaTick, setEitaaTick] = useState(0);
  const inEitaa = isInsideEitaa();
  const eitaaWa = inEitaa ? getEitaaWebApp() : null;

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_MIXES_KEY, JSON.stringify(customMixes));
    } catch {
      // ignore storage errors
    }
  }, [customMixes]);

  useEffect(() => {
    if (
      initialSubTab === 'breath' ||
      initialSubTab === 'focus' ||
      initialSubTab === 'sound' ||
      initialSubTab === 'coping' ||
      initialSubTab === 'sleep' ||
      initialSubTab === 'clips' ||
      (initialSubTab === 'stories' && showStories)
    ) {
      setSubTab(initialSubTab);
    }
  }, [initialSubTab, showStories]);

  useEffect(() => {
    if (initialPresetId === 'box-4444') {
      setBreathMode('box');
      setRunning(false);
      return;
    }
    if (initialPresetId && BREATHING_PRESETS.some((p) => p.id === initialPresetId)) {
      setBreathMode('presets');
      setUseCustom(false);
      setPresetId(initialPresetId);
      const next = BREATHING_PRESETS.find((p) => p.id === initialPresetId)!;
      setRunning(false);
      setFinished(false);
      setCycle(1);
      setPhaseIdx(0);
      setSecLeft(next.phases[0].seconds);
    }
  }, [initialPresetId]);

  useEffect(() => {
    if (!running && useCustom) {
      setCycle(1);
      setPhaseIdx(0);
      setFinished(false);
      setSecLeft(activePreset.phases[0].seconds);
    }
  }, [customInhale, customHold, customExhale, customCycles, useCustom, running, activePreset.phases]);

  useEffect(() => {
    return () => {
      ambientAudio.stopVoice();
    };
  }, []);

  const announcePhase = (label: string, idx: number) => {
    if (chimeEnabled) ambientAudio.playGentleChime(idx === 0 ? 528 : idx === 1 ? 460 : 396);
    if (voiceEnabled) ambientAudio.speakGuide(label);
  };

  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(() => {
      if (secLeft > 1) {
        setSecLeft((s) => s - 1);
        return;
      }
      const nextPhase = phaseIdx + 1;
      if (nextPhase < activePreset.phases.length) {
        setPhaseIdx(nextPhase);
        setSecLeft(activePreset.phases[nextPhase].seconds);
        announcePhase(activePreset.phases[nextPhase].label, nextPhase);
      } else if (cycle < activePreset.defaultCycles) {
        setCycle((c) => c + 1);
        setPhaseIdx(0);
        setSecLeft(activePreset.phases[0].seconds);
        announcePhase(activePreset.phases[0].label, 0);
      } else {
        setRunning(false);
        setFinished(true);
        if (chimeEnabled) ambientAudio.playGentleChime(432);
        if (voiceEnabled) ambientAudio.speakGuide('آفرین، تمرین تمام شد');
        onCompleteBreath();
      }
    }, 1000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, secLeft, phaseIdx, cycle, activePreset, chimeEnabled, voiceEnabled]);

  const handleSelectPreset = (id: string) => {
    const next = BREATHING_PRESETS.find((p) => p.id === id);
    if (!next) return;
    ambientAudio.stopVoice();
    setUseCustom(false);
    setCustomDrawerOpen(false);
    setPresetId(id);
    setRunning(false);
    setFinished(false);
    setCycle(1);
    setPhaseIdx(0);
    setSecLeft(next.phases[0].seconds);
  };

  const handleResetBreath = () => {
    ambientAudio.stopVoice();
    setRunning(false);
    setFinished(false);
    setCycle(1);
    setPhaseIdx(0);
    setSecLeft(activePreset.phases[0].seconds);
  };

  const handleToggleRun = () => {
    if (running) {
      ambientAudio.stopVoice();
      setRunning(false);
      return;
    }
    if (finished) {
      setCycle(1);
      setPhaseIdx(0);
      setSecLeft(activePreset.phases[0].seconds);
      setFinished(false);
      announcePhase(activePreset.phases[0].label, 0);
    } else if (cycle === 1 && phaseIdx === 0 && secLeft === activePreset.phases[0].seconds) {
      announcePhase(activePreset.phases[0].label, 0);
    }
    setRunning(true);
  };

  const currentPhase = activePreset.phases[phaseIdx] || activePreset.phases[0];
  const cycleSeconds = activePreset.phases.reduce((s, p) => s + p.seconds, 0);
  const elapsedInCycle =
    activePreset.phases.slice(0, phaseIdx).reduce((s, p) => s + p.seconds, 0) +
    (currentPhase.seconds - secLeft);
  const remainingTotal = Math.max(
    0,
    finished ? 0 : (activePreset.defaultCycles - cycle + 1) * cycleSeconds - elapsedInCycle,
  );

  const tabs: Array<{
    id: 'breath' | 'sound' | 'coping' | 'sleep' | 'clips' | 'focus' | 'stories';
    label: string;
    icon: typeof Wind;
  }> = [
    {id: 'breath', label: 'تنفس', icon: Wind},
    {id: 'sound', label: 'صداها', icon: Volume2},
    {id: 'coping', label: 'آرام‌سازی', icon: ShieldCheck},
    {id: 'sleep', label: 'خواب', icon: Moon},
    {id: 'clips', label: 'تماشای آرام', icon: Video},
    {id: 'focus', label: 'باغ مراقبت', icon: Sparkles},
    ...(showStories ? [{id: 'stories' as const, label: 'داستان شب', icon: Moon}] : []),
  ];

  const renderStepper = (
    label: string,
    val: number,
    min: number,
    max: number,
    unit: string,
    onChange: (next: number) => void,
  ) => (
    <div className="flex items-center justify-between gap-2 py-1.5">
      <span className="text-xs font-semibold text-[#221F1A] dark:text-[#F4EFE6]">{label}</span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onChange(Math.max(min, val - 1))}
          disabled={val <= min || running}
          aria-label={`کم کردن ${label}`}
          className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FFFDF9] dark:bg-[#182220] text-[#221F1A] dark:text-[#F4EFE6] disabled:opacity-40 cursor-pointer"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <span className="w-14 text-center text-xs font-bold tabular-nums text-[#14635C] dark:text-[#78C6B7]">
          {toPersianDigits(val)} {unit}
        </span>
        <button
          type="button"
          onClick={() => onChange(Math.min(max, val + 1))}
          disabled={val >= max || running}
          aria-label={`زیاد کردن ${label}`}
          className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FFFDF9] dark:bg-[#182220] text-[#221F1A] dark:text-[#F4EFE6] disabled:opacity-40 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-3.5 sm:space-y-4 animate-enter max-w-[960px] mx-auto">
      {/* Compact Single-Row Navigation Bar (replaces tall banner + 5 oversized cards) */}
      <nav
        aria-label="ابزارهای آرامش"
        className="flex items-center gap-1 p-1 rounded-2xl bg-[#F2EBE0] dark:bg-[#1C2825] overflow-x-auto no-scrollbar"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                if (tab.id !== subTab) triggerHaptic('select');
                setSubTab(tab.id);
              }}
              aria-current={active ? 'page' : undefined}
              className={`min-h-[42px] px-3 sm:px-4 rounded-xl text-xs sm:text-[13px] font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 flex-1 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                  : 'text-[#5C5347] dark:text-[#A4B3AE] hover:text-[#221F1A] dark:hover:text-[#F4EFE6]'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Compact Eitaa native controls (fullscreen, orientation lock, speaker/earpiece) */}
      {inEitaa && (subTab === 'breath' || subTab === 'sound' || subTab === 'sleep' || subTab === 'clips') && (
        <div
          key={eitaaTick}
          className="flex items-center justify-end gap-1.5 flex-wrap"
        >
          <button
            type="button"
            onClick={() => {
              toggleEitaaFullscreen();
              setEitaaTick((t) => t + 1);
            }}
            className="min-h-[34px] px-2.5 rounded-xl bg-[#EFE8DC] dark:bg-[#1C2825] text-[11px] font-semibold text-[#5C5347] dark:text-[#A4B3AE] inline-flex items-center gap-1 cursor-pointer"
          >
            {eitaaWa?.isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            <span>{eitaaWa?.isFullscreen ? 'خروج تمام‌صفحه' : 'تمام‌صفحه'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              toggleEitaaOrientationLock();
              setEitaaTick((t) => t + 1);
            }}
            className="min-h-[34px] px-2.5 rounded-xl bg-[#EFE8DC] dark:bg-[#1C2825] text-[11px] font-semibold text-[#5C5347] dark:text-[#A4B3AE] inline-flex items-center gap-1 cursor-pointer"
          >
            {eitaaWa?.isOrientationLocked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
            <span>{eitaaWa?.isOrientationLocked ? 'چرخش قفل' : 'قفل چرخش'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              toggleEitaaSpeakerMode();
              setEitaaTick((t) => t + 1);
            }}
            className="min-h-[34px] px-2.5 rounded-xl bg-[#EFE8DC] dark:bg-[#1C2825] text-[11px] font-semibold text-[#5C5347] dark:text-[#A4B3AE] inline-flex items-center gap-1 cursor-pointer"
          >
            {eitaaWa?.isSpeakerOn === false ? <Phone className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            <span>{eitaaWa?.isSpeakerOn === false ? 'حالت گوشی' : 'بلندگو'}</span>
          </button>
        </div>
      )}

      {/* ==================== TAB 1: BREATHING (ZERO-SCROLL FOCUS STAGE) ==================== */}
      {subTab === 'breath' && (
        <div className="space-y-3">
          <div className="flex items-center justify-center">
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#EFE8DC] dark:bg-[#1A2522] overflow-x-auto no-scrollbar max-w-full">
              {[
                {id: 'box' as const, label: 'باکس جعبه‌ای'},
                {id: 'belly' as const, label: 'تنفس شکمی (۵ دق)'},
                {id: 'sigh' as const, label: 'آه دوتایی'},
                {id: 'presets' as const, label: 'الگوها و دلخواه'},
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    ambientAudio.stopVoice();
                    setRunning(false);
                    setBreathMode(m.id);
                  }}
                  className={`min-h-[36px] px-3 sm:px-3.5 rounded-lg text-xs font-bold cursor-pointer transition-colors whitespace-nowrap ${
                    breathMode === m.id
                      ? 'bg-[#FFFDF9] dark:bg-[#273834] text-[#14635C] dark:text-[#78C6B7]'
                      : 'text-[#7A6F61] dark:text-[#9EB0AA]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {breathMode === 'box' ? (
            <BoxBreathingGuide
              defaultChimeEnabled={chimeEnabled}
              onCompleteBreath={onCompleteBreath}
            />
          ) : breathMode === 'belly' ? (
            <div className="sanctuary-surface rounded-3xl p-4 sm:p-6">
              <BellyBreathingStudio
                defaultChimeEnabled={chimeEnabled}
                onComplete={() => onCompleteBreath()}
              />
            </div>
          ) : breathMode === 'sigh' ? (
            <div className="sanctuary-surface rounded-3xl p-4 sm:p-6">
              <DoubleSighStudio
                defaultChimeEnabled={chimeEnabled}
                onComplete={() => onCompleteBreath()}
              />
            </div>
          ) : (
            <div className="space-y-3">
              {/* Single-row scrollable preset selector */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {BREATHING_PRESETS.map((item) => {
                  const active = !useCustom && item.id === presetId;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectPreset(item.id)}
                      className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                        active
                          ? 'bg-[#14635C] dark:bg-[#78C6B7] border-transparent text-white dark:text-[#101716]'
                          : 'bg-[#FFFDF9] dark:bg-[#182220] border-[#E4DACA] dark:border-[#2A3B37] text-[#5C5347] dark:text-[#B6C2BC]'
                      }`}
                    >
                      {item.title}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    ambientAudio.stopVoice();
                    setRunning(false);
                    setUseCustom(true);
                    setCustomDrawerOpen((v) => !v);
                  }}
                  className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer border transition-colors ${
                    useCustom
                      ? 'bg-[#14635C] dark:bg-[#78C6B7] border-transparent text-white dark:text-[#101716]'
                      : 'bg-[#FFFDF9] dark:bg-[#182220] border-[#E4DACA] dark:border-[#2A3B37] text-[#5C5347] dark:text-[#B6C2BC]'
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>دلخواه</span>
                </button>
              </div>

              {/* Centered Zen Breath Orb */}
              <div className="sanctuary-surface rounded-3xl p-4 sm:p-6 flex flex-col items-center text-center">
                <div className="w-full flex items-center justify-between gap-2 pb-3 border-b border-[#EDE6DA] dark:border-[#243430]">
                  <p className="text-xs text-[#7A6F61] dark:text-[#8B9992] tabular-nums truncate">
                    <span className="font-bold text-[#14635C] dark:text-[#78C6B7]">
                      دور {toPersianDigits(cycle)}/{toPersianDigits(activePreset.defaultCycles)}
                    </span>
                    {' · '}
                    {formatSec(remainingTotal)}
                  </p>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        const next = !voiceEnabled;
                        setVoiceEnabled(next);
                        if (!next) ambientAudio.stopVoice();
                      }}
                      aria-label={voiceEnabled ? 'خاموش کردن صوت راهنما' : 'روشن کردن صوت راهنما'}
                      className={`flex h-9 w-9 items-center justify-center rounded-xl cursor-pointer transition-colors ${
                        voiceEnabled
                          ? 'bg-[#E2F1EE] dark:bg-[#1B332E] text-[#14635C] dark:text-[#78C6B7]'
                          : 'bg-[#F2EBE0] dark:bg-[#202D2A] text-[#7A6F61] dark:text-[#8B9992]'
                      }`}
                    >
                      {voiceEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                    </button>
                    {useCustom && (
                      <button
                        type="button"
                        onClick={() => setCustomDrawerOpen((v) => !v)}
                        aria-label="تنظیم تایمر دلخواه"
                        className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F2EBE0] dark:bg-[#202D2A] text-[#5C5347] dark:text-[#B6C2BC] cursor-pointer"
                      >
                        {customDrawerOpen ? (
                          <X className="h-4 w-4" />
                        ) : (
                          <SlidersHorizontal className="h-4 w-4" />
                        )}
                      </button>
                    )}
                  </div>
                </div>

                {useCustom && customDrawerOpen && (
                  <div className="w-full mt-3 rounded-2xl bg-[#F2EBE0]/80 dark:bg-[#202D2A] px-4 py-2.5 divide-y divide-[#E4DACA] dark:divide-[#2A3B37] animate-enter">
                    {renderStepper('دم', customInhale, 2, 10, 'ثانیه', setCustomInhale)}
                    {renderStepper('مکث', customHold, 0, 10, 'ثانیه', setCustomHold)}
                    {renderStepper('بازدم', customExhale, 2, 12, 'ثانیه', setCustomExhale)}
                    {renderStepper('دور', customCycles, 1, 20, 'دور', setCustomCycles)}
                  </div>
                )}

                <div className="relative flex h-52 w-52 sm:h-60 sm:w-60 items-center justify-center my-3 sm:my-4">
                  <div
                    aria-hidden="true"
                    className={`breath-glow-halo absolute inset-3 rounded-full bg-[#14635C]/12 dark:bg-[#78C6B7]/14 blur-xl pointer-events-none ${
                      !running && !finished ? 'animate-breath-ring' : ''
                    }`}
                    style={{
                      transform: running ? `scale(${currentPhase.scale * 1.12})` : 'scale(0.95)',
                      opacity: running ? (currentPhase.scale > 1 ? 0.85 : 0.35) : 0.5,
                      transitionDuration: running ? `${currentPhase.seconds * 1000}ms` : '650ms',
                    }}
                  />
                  <div
                    aria-hidden="true"
                    className="breath-glow-halo absolute inset-4 rounded-full border border-dashed border-[#14635C]/25 dark:border-[#78C6B7]/25 pointer-events-none"
                    style={{
                      transform: running ? `scale(${currentPhase.scale * 1.04})` : 'scale(1)',
                      transitionDuration: running ? `${currentPhase.seconds * 1000}ms` : '650ms',
                    }}
                  />
                  <div
                    className={`breath-orb h-36 w-36 rounded-full bg-[#E2F1EE] dark:bg-[#1B332E] flex flex-col items-center justify-center border border-[#14635C]/20 dark:border-[#78C6B7]/25 ${
                      !running && !finished ? 'animate-breath-idle' : ''
                    }`}
                    style={{
                      transform: running ? `scale(${currentPhase.scale})` : 'scale(1)',
                      boxShadow: running
                        ? `0 14px 36px -14px rgba(20, 99, 92, ${currentPhase.scale > 1 ? '0.42' : '0.18'})`
                        : '0 8px 24px -16px rgba(20, 99, 92, 0.22)',
                      transitionDuration: running ? `${currentPhase.seconds * 1000}ms` : '650ms',
                    }}
                  >
                    <span className="text-4xl font-bold text-[#14635C] dark:text-[#78C6B7] tabular-nums leading-none">
                      {finished ? 'تمام' : toPersianDigits(secLeft)}
                    </span>
                    <span
                      key={finished ? 'preset-done' : currentPhase.label}
                      className="animate-breath-phase text-xs sm:text-sm font-bold text-[#221F1A] dark:text-[#F4EFE6] mt-2"
                    >
                      {finished ? 'آرام‌تر شدی' : currentPhase.label}
                    </span>
                  </div>
                </div>

                <p
                  key={finished ? 'done-msg' : currentPhase.instruction}
                  className="animate-breath-phase text-xs sm:text-sm text-[#5C5347] dark:text-[#B6C2BC] max-w-sm leading-relaxed"
                >
                  {finished
                    ? 'آفرین! تمرین تمام شد و در گزارش امروز ثبت شد.'
                    : currentPhase.instruction}
                </p>

                <div className="flex items-center justify-center gap-2.5 mt-4 w-full max-w-xs">
                  <button
                    type="button"
                    onClick={handleToggleRun}
                    className="flex-1 min-h-[48px] px-6 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-sm font-bold cursor-pointer hover:bg-[#0E4C46] dark:hover:bg-[#94D7CA] transition-colors"
                  >
                    {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                    <span>{running ? 'توقف' : finished ? 'تکرار' : 'شروع تمرین'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleResetBreath}
                    aria-label="شروع از اول"
                    className="flex h-[48px] w-[48px] shrink-0 items-center justify-center rounded-2xl bg-[#F2EBE0] dark:bg-[#202D2A] text-[#5C5347] dark:text-[#B6C2BC] cursor-pointer"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 2: AMBIENT SOUND MIXER ==================== */}
      {subTab === 'sound' && (() => {
        const activeTrackIds = (Object.keys(soundVolumes) as SoundTrackId[]).filter(
          (id) => (soundVolumes[id] || 0) > 0,
        );
        const hasActive = activeTrackIds.length > 0;
        const isPlayingNow = hasActive && audioStatus === 'playing' && !soundPaused && !soundMuted;

        const handleSaveCurrentMix = () => {
          if (!hasActive) return;
          const label = newMixName.trim() || `ترکیب ${toPersianDigits(customMixes.length + 1)}`;
          const snapshot: Partial<Record<SoundTrackId, number>> = {};
          activeTrackIds.forEach((id) => {
            snapshot[id] = soundVolumes[id];
          });
          setCustomMixes((prev) => [{id: createId('mix'), label, volumes: snapshot}, ...prev].slice(0, 8));
          setNewMixName('');
          setShowSaveMix(false);
          triggerHaptic('success');
        };

        return (
          <div className="space-y-3">
            {/* Compact Master Playback Deck */}
            <div className="sanctuary-surface rounded-3xl p-3.5 sm:p-4 space-y-3">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    if (!hasActive) onApplyMix(SOUND_PRESET_MIXES[0].volumes);
                    else if (audioStatus === 'blocked') onUnlockAudio();
                    else onTogglePlayPause();
                  }}
                  aria-label={isPlayingNow ? 'توقف موقت' : 'پخش صدا'}
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] cursor-pointer"
                >
                  {isPlayingNow ? (
                    <Pause className="h-5 w-5 fill-current" />
                  ) : (
                    <Play className="h-5 w-5 fill-current mr-0.5" />
                  )}
                </button>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-bold text-[#221F1A] dark:text-[#F4EFE6] truncate">
                      {!hasActive
                        ? 'یک صدا انتخاب کن'
                        : audioStatus === 'blocked'
                          ? 'برای شنیدن، پخش را بزن'
                          : soundPaused
                            ? 'متوقف شده'
                            : soundMuted
                              ? 'بی‌صدا'
                              : activeTrackIds
                                  .slice(0, 2)
                                  .map((id) => SOUND_TRACKS.find((t) => t.id === id)?.title)
                                  .filter(Boolean)
                                  .join(' · ')}
                    </p>
                    {activeTrackIds.length > 2 && isPlayingNow && (
                      <span className="text-[11px] font-bold text-[#14635C] dark:text-[#78C6B7] shrink-0">
                        +{toPersianDigits(activeTrackIds.length - 2)}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 mt-1.5">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round((soundMuted ? 0 : soundMasterVolume) * 100)}
                      onChange={(e) => onMasterVolumeChange(Number(e.target.value) / 100)}
                      aria-label="صدای کل"
                      className="sokoon-slider flex-1"
                    />
                    <span className="text-[11px] font-bold tabular-nums w-8 text-left text-[#14635C] dark:text-[#78C6B7]">
                      {toPersianDigits(Math.round((soundMuted ? 0 : soundMasterVolume) * 100))}٪
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowSleepPicker((v) => !v)}
                    aria-label="تایمر خواب"
                    className={`flex h-9 px-2.5 items-center justify-center gap-1 rounded-xl text-xs font-bold cursor-pointer tabular-nums ${
                      sleepMinutesLeft !== null || showSleepPicker
                        ? 'bg-[#FBF2E1] dark:bg-[#2B2316] text-[#9E6A1C] dark:text-[#E3BE7A]'
                        : 'bg-[#F2EBE0] dark:bg-[#202D2A] text-[#5C5347] dark:text-[#B6C2BC]'
                    }`}
                  >
                    <Timer className="h-4 w-4" />
                    {sleepMinutesLeft !== null && <span>{toPersianDigits(sleepMinutesLeft)}</span>}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      onToggleMute();
                    }}
                    aria-label={soundMuted ? 'وصل صدا' : 'بی‌صدا'}
                    className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F2EBE0] dark:bg-[#202D2A] text-[#5C5347] dark:text-[#B6C2BC] cursor-pointer"
                  >
                    {soundMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                  </button>
                  {hasActive && (
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('soft');
                        onStopAllSounds();
                      }}
                      aria-label="قطع همه"
                      className="flex h-9 px-2.5 items-center justify-center rounded-xl bg-[#FCECE9] dark:bg-[#311F1C] text-[#B84237] dark:text-[#E1988E] text-[11px] font-bold cursor-pointer"
                    >
                      قطع
                    </button>
                  )}
                </div>
              </div>

              {/* Collapsible sleep timer row */}
              {showSleepPicker && (
                <div className="flex items-center gap-1.5 pt-2.5 border-t border-[#EDE6DA] dark:border-[#243430] overflow-x-auto no-scrollbar animate-enter">
                  <span className="text-[11px] font-semibold text-[#7A6F61] dark:text-[#8B9992] whitespace-nowrap ml-1">
                    خاموشی خودکار:
                  </span>
                  {[null, 15, 30, 45, 60].map((m) => (
                    <button
                      key={m ?? 'off'}
                      type="button"
                      onClick={() => {
                        triggerHaptic('select');
                        onSetSleepTimer(m);
                        setShowSleepPicker(false);
                      }}
                      className={`min-h-[34px] px-3 rounded-lg text-xs tabular-nums whitespace-nowrap cursor-pointer ${
                        sleepMinutesLeft === m
                          ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] font-bold'
                          : 'bg-[#F2EBE0] dark:bg-[#202D2A] text-[#5C5347] dark:text-[#B6C2BC]'
                      }`}
                    >
                      {m === null ? 'خاموش' : `${toPersianDigits(m)} دق`}
                    </button>
                  ))}
                </div>
              )}

              {/* One-line scrollable preset mixes + optional custom save toggle */}
              <div className="flex items-center gap-1.5 pt-2.5 border-t border-[#EDE6DA] dark:border-[#243430] overflow-x-auto no-scrollbar">
                {SOUND_PRESET_MIXES.map((mix) => (
                  <button
                    key={mix.id}
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      onApplyMix(mix.volumes);
                    }}
                    className="min-h-[34px] px-3 rounded-xl bg-[#E2F1EE] dark:bg-[#1B332E] text-xs font-semibold text-[#14635C] dark:text-[#78C6B7] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {mix.label}
                  </button>
                ))}
                {customMixes.map((cm) => (
                  <span
                    key={cm.id}
                    className="inline-flex items-center rounded-xl bg-[#F2EBE0] dark:bg-[#202D2A] shrink-0 overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => onApplyMix(cm.volumes)}
                      className="min-h-[34px] px-3 text-xs font-semibold text-[#221F1A] dark:text-[#F4EFE6] whitespace-nowrap cursor-pointer"
                    >
                      {cm.label}
                    </button>
                    <button
                      type="button"
                      onClick={() => setCustomMixes((prev) => prev.filter((x) => x.id !== cm.id))}
                      aria-label={`حذف ${cm.label}`}
                      className="px-1.5 min-h-[34px] text-[#B84237] cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </span>
                ))}
                {hasActive && (
                  <button
                    type="button"
                    onClick={() => setShowSaveMix((v) => !v)}
                    className="min-h-[34px] px-3 rounded-xl border border-dashed border-[#14635C]/45 dark:border-[#78C6B7]/45 text-[11px] font-bold text-[#14635C] dark:text-[#78C6B7] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    + ذخیره ترکیب
                  </button>
                )}
              </div>

              {showSaveMix && hasActive && (
                <div className="flex gap-2 pt-2 animate-enter">
                  <input
                    type="text"
                    value={newMixName}
                    onChange={(e) => setNewMixName(e.target.value)}
                    placeholder="نام ترکیب (مثلاً: شب آرام)"
                    className="flex-1 min-h-[40px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#101716] px-3 text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleSaveCurrentMix}
                    className="min-h-[40px] px-4 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    ذخیره
                  </button>
                </div>
              )}
            </div>

            {/* Compact 2-col Mobile / 4-col Desktop Sound Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
              {SOUND_TRACKS.map((track) => {
                const vol = soundVolumes[track.id] || 0;
                const active = vol > 0;
                const playingTrack = active && isPlayingNow;
                const showImg = track.image && !brokenImages[track.id];
                return (
                  <div
                    key={track.id}
                    className={`rounded-2xl overflow-hidden border transition-colors bg-[#FFFDF9] dark:bg-[#182220] ${
                      active
                        ? 'border-[#14635C] dark:border-[#78C6B7]'
                        : 'border-[#E4DACA] dark:border-[#2A3B37]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        onVolumeChange(track.id, active ? 0 : 0.6);
                      }}
                      className="relative w-full h-24 sm:h-28 block overflow-hidden cursor-pointer text-right"
                    >
                      {showImg ? (
                        <img
                          src={track.image}
                          alt={track.title}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setBrokenImages((prev) => ({...prev, [track.id]: true}))
                          }
                          className="absolute inset-0 h-full w-full object-cover"
                        />
                      ) : (
                        <div className={`absolute inset-0 bg-gradient-to-br ${track.tone}`} />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/78 via-black/28 to-transparent" />
                      <span
                        className={`absolute top-2 left-2 flex h-8 w-8 items-center justify-center rounded-xl backdrop-blur-sm ${
                          active ? 'bg-[#14635C] text-white' : 'bg-black/40 text-white/90'
                        }`}
                      >
                        {playingTrack ? (
                          <Pause className="h-3.5 w-3.5 fill-current" />
                        ) : (
                          <Play className="h-3.5 w-3.5 fill-current mr-0.5" />
                        )}
                      </span>
                      <div className="relative h-full p-2.5 sm:p-3 flex flex-col justify-end text-white">
                        <div className="flex items-center justify-between gap-1">
                          <p className="text-xs sm:text-sm font-bold truncate">{track.title}</p>
                          {playingTrack && (
                            <span className="inline-flex items-end gap-[2px] h-3 shrink-0" aria-hidden="true">
                              <span className="w-[2px] h-full rounded-full bg-white animate-eq-1" />
                              <span className="w-[2px] h-full rounded-full bg-white animate-eq-2" />
                              <span className="w-[2px] h-full rounded-full bg-white animate-eq-3" />
                            </span>
                          )}
                        </div>
                      </div>
                    </button>

                    <div className="px-2.5 py-2 flex items-center gap-2">
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={Math.round(vol * 100)}
                        onChange={(e) => onVolumeChange(track.id, Number(e.target.value) / 100)}
                        aria-label={`شدت صدای ${track.title}`}
                        className="sokoon-slider flex-1"
                      />
                      <span className="text-[11px] font-bold text-[#7A6F61] dark:text-[#8B9992] tabular-nums w-8 text-left">
                        {toPersianDigits(Math.round(vol * 100))}٪
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* ==================== TAB 3: QUICK COPING (5-4-3-2-1 INCLUDED IN QUICK METHODS) ==================== */}
      {subTab === 'coping' && (
        <div className="space-y-3">
          <div className="flex items-center justify-center">
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#EFE8DC] dark:bg-[#1A2522] overflow-x-auto no-scrollbar max-w-full">
              <button
                type="button"
                onClick={() => setCopingPane('library')}
                className={`min-h-[36px] px-3.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                  copingPane === 'library'
                    ? 'bg-[#FFFDF9] dark:bg-[#273834] text-[#14635C] dark:text-[#78C6B7]'
                    : 'text-[#7A6F61] dark:text-[#9EB0AA]'
                }`}
              >
                تمرین‌های تخصصی (۱۳)
              </button>
              <button
                type="button"
                onClick={() => setCopingPane('methods')}
                className={`min-h-[36px] px-3.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                  copingPane === 'methods'
                    ? 'bg-[#FFFDF9] dark:bg-[#273834] text-[#14635C] dark:text-[#78C6B7]'
                    : 'text-[#7A6F61] dark:text-[#9EB0AA]'
                }`}
              >
                روش‌های سریع و شخصی
              </button>
              <button
                type="button"
                onClick={() => setCopingPane('body')}
                className={`min-h-[36px] px-3.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                  copingPane === 'body'
                    ? 'bg-[#FFFDF9] dark:bg-[#273834] text-[#14635C] dark:text-[#78C6B7]'
                    : 'text-[#7A6F61] dark:text-[#9EB0AA]'
                }`}
              >
                بازگشت به بدن (۲ دق)
              </button>
            </div>
          </div>

          {copingPane === 'library' && (
            <RelaxationLibrary
              defaultChimeEnabled={chimeEnabled}
              onApplyMix={onApplyMix}
              onCompleteSession={onCompleteBreath}
              onOpenQuickMethods={() => setCopingPane('methods')}
            />
          )}

          {copingPane === 'methods' && (
            <QuickCalmMethodsSection
              customCopingCards={customCopingCards}
              onAddCopingCard={onAddCopingCard}
              onDeleteCopingCard={onDeleteCopingCard}
              onJump={onJump}
            />
          )}

          {copingPane === 'body' && (
            <div className="sanctuary-surface rounded-3xl p-4 sm:p-6 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                    چک‌لیست ۲ دقیقه‌ای بازگشت به بدن
                  </h2>
                  <p className="text-xs text-[#7A6F61] dark:text-[#8B9992] mt-0.5">
                    چهار قدم ساده برای پایین آوردن سریع تنش بدنی
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs font-bold text-[#14635C] dark:text-[#78C6B7] tabular-nums">
                    {toPersianDigits(checkedBody.length)}/{toPersianDigits(BODY_RESET_STEPS.length)}
                  </span>
                  {checkedBody.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setCheckedBody([])}
                      aria-label="بازنشانی"
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F2EBE0] dark:bg-[#202D2A] text-[#5C5347] dark:text-[#B6C2BC] cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="h-1.5 rounded-full bg-[#F2EBE0] dark:bg-[#202D2A] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#14635C] dark:bg-[#78C6B7] transition-all duration-300"
                  style={{width: `${(checkedBody.length / BODY_RESET_STEPS.length) * 100}%`}}
                />
              </div>

              <div className="space-y-2 pt-1">
                {BODY_RESET_STEPS.map((step, idx) => {
                  const done = checkedBody.includes(idx);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        setCheckedBody((prev) =>
                          prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx],
                        );
                      }}
                      className={`w-full min-h-[54px] text-right flex items-center gap-3 p-3.5 rounded-2xl border text-xs sm:text-sm leading-relaxed cursor-pointer transition-colors ${
                        done
                          ? 'bg-[#E2F1EE] dark:bg-[#1B332E] border-[#14635C]/30 line-through opacity-70 text-[#221F1A] dark:text-[#F4EFE6]'
                          : 'bg-[#FAF6F0] dark:bg-[#131C1A] border-[#EDE6DA] dark:border-[#243430] text-[#221F1A] dark:text-[#F4EFE6]'
                      }`}
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#FFFDF9] dark:bg-[#182220] text-xs font-bold text-[#14635C] dark:text-[#78C6B7] tabular-nums">
                        {done ? <Check className="h-4 w-4" /> : toPersianDigits(idx + 1)}
                      </span>
                      <span>{step}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 4: FOCUS & COZY GAMES ==================== */}
      {subTab === 'focus' && (
        <div className="space-y-3">
          <div className="flex items-center justify-center">
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#EFE8DC] dark:bg-[#1A2522]">
              <button
                type="button"
                onClick={() => setFocusMode('cozy')}
                className={`min-h-[36px] px-4 rounded-lg text-xs font-bold cursor-pointer transition-colors whitespace-nowrap ${
                  focusMode === 'cozy'
                    ? 'bg-[#FFFDF9] dark:bg-[#273834] text-[#14635C] dark:text-[#78C6B7]'
                    : 'text-[#7A6F61] dark:text-[#9EB0AA]'
                }`}
              >
                بازی‌های مراقبت آرام
              </button>
              <button
                type="button"
                onClick={() => setFocusMode('quick')}
                className={`min-h-[36px] px-4 rounded-lg text-xs font-bold cursor-pointer transition-colors whitespace-nowrap ${
                  focusMode === 'quick'
                    ? 'bg-[#FFFDF9] dark:bg-[#273834] text-[#14635C] dark:text-[#78C6B7]'
                    : 'text-[#7A6F61] dark:text-[#9EB0AA]'
                }`}
              >
                مکث و حضور ذهن
              </button>
            </div>
          </div>

          {focusMode === 'cozy' ? (
            <CozyGamesView
              state={state}
              chimeEnabled={chimeEnabled}
              onUpdateCozyGames={onUpdateCozyGames}
              onJump={onJump}
            />
          ) : (
            <QuickFocusGames chimeEnabled={chimeEnabled} onCompleteExercise={onCompleteBreath} />
          )}
        </div>
      )}

      {/* ==================== TAB: SLEEP SANCTUARY ==================== */}
      {subTab === 'sleep' && (
        <SleepSanctuaryStudio
          defaultChimeEnabled={chimeEnabled}
          onCompleteSession={onCompleteBreath}
        />
      )}

      {/* ==================== TAB: EDUCATIONAL & COUNSELING VIDEO CLIPS ==================== */}
      {subTab === 'clips' && (
        <VideoClipsView onOpenAdmin={() => onJump('manage', 'admin')} />
      )}

      {/* ==================== TAB 5: NIGHT STORIES ==================== */}
      {subTab === 'stories' && showStories && (
        <NightStoriesSection
          soundVolumes={soundVolumes}
          soundPaused={soundPaused}
          soundMuted={soundMuted}
          onVolumeChange={onVolumeChange}
          onApplyMix={onApplyMix}
        />
      )}

      <RelatedSectionsBar
        sectionKey={
          subTab === 'breath'
            ? 'calm:breath'
            : subTab === 'focus'
              ? 'calm:focus'
              : subTab === 'sound'
                ? 'calm:sound'
                : subTab === 'coping'
                  ? 'calm:coping'
                  : 'calm:stories'
        }
        onJump={onJump}
        showCulture={state.settings.modules.culture}
        showExperts={state.settings.modules.experts}
        showStories={showStories}
      />
    </div>
  );
}
