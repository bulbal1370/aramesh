import {useEffect, useMemo, useState} from 'react';
import {
  ArrowLeft,
  BookOpen,
  Heart,
  MessageCircleHeart,
  Minus,
  Moon,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Sparkles,
  Timer,
  Trash2,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import {
  BREATHING_PRESETS,
  DEFAULT_COPING_CARDS,
  GROUNDING_STEPS,
  SLEEP_STORIES,
  SOUND_PRESET_MIXES,
  SOUND_TRACKS,
} from '../data/content';
import {ambientAudio, type AudioPlaybackStatus} from '../lib/audioEngine';
import {triggerHaptic} from '../lib/eitaaSdk';
import {createId, toPersianDigits} from '../lib/storage';
import type {AppState, CozyGameState, CustomCopingCard, NavTab, SoundTrackId} from '../types';
import {CozyGamesView} from './CozyGamesView';
import {QuickFocusGames} from './QuickFocusGames';

interface SavedCustomMix {
  id: string;
  label: string;
  volumes: Partial<Record<SoundTrackId, number>>;
}

const CUSTOM_MIXES_KEY = 'aramesh_custom_mixes_v1';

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
  onJump: (tab: NavTab, subTab?: string) => void;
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
  const [subTab, setSubTab] = useState<'breath' | 'focus' | 'sound' | 'coping' | 'stories'>(
    initialSubTab === 'focus' ||
      initialSubTab === 'sound' ||
      initialSubTab === 'coping' ||
      initialSubTab === 'stories'
      ? initialSubTab
      : 'breath',
  );
  const [focusMode, setFocusMode] = useState<'cozy' | 'quick'>('cozy');

  // Breathing engine + Custom timer builder + Voice guidance
  const [presetId, setPresetId] = useState<string>(initialPresetId || BREATHING_PRESETS[0].id);
  const [useCustom, setUseCustom] = useState(false);
  const [customInhale, setCustomInhale] = useState(4);
  const [customHold, setCustomHold] = useState(2);
  const [customExhale, setCustomExhale] = useState(6);
  const [customCycles, setCustomCycles] = useState(5);
  const [voiceEnabled, setVoiceEnabled] = useState(true);

  const activePreset = useMemo(() => {
    if (useCustom) {
      const phases = [
        {label: 'نفس داخل', seconds: customInhale, instruction: 'آرام از بینی نفس بکش', scale: 1.24},
        ...(customHold > 0
          ? [{label: 'مکث کوتاه', seconds: customHold, instruction: 'نفس را آرام نگه دار', scale: 1.24}]
          : []),
        {label: 'نفس بیرون', seconds: customExhale, instruction: 'آهسته از دهان بیرون بده', scale: 0.86},
      ];
      return {
        id: 'custom',
        title: `تایمر دلخواه (${toPersianDigits(customInhale)}-${toPersianDigits(customHold)}-${toPersianDigits(customExhale)})`,
        subtitle: 'تنظیم‌شده توسط خودت',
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

  // Grounding & Coping state
  const [checkedGround, setCheckedGround] = useState<number[]>([]);
  const [checkedBody, setCheckedBody] = useState<number[]>([]);
  const [showAddCard, setShowAddCard] = useState(false);
  const [cardTitle, setCardTitle] = useState('');
  const [cardPrompt, setCardPrompt] = useState('');
  const [cardStep, setCardStep] = useState('');

  // Stories state + narrator
  const [activeStoryId, setActiveStoryId] = useState<string>(SLEEP_STORIES[0].id);
  const [storyFontLarge, setStoryFontLarge] = useState(false);
  const [storyPlaying, setStoryPlaying] = useState(false);
  const [storyPaused, setStoryPaused] = useState(false);
  const [storyRate, setStoryRate] = useState<number>(0.9);
  const [storyParaIdx, setStoryParaIdx] = useState<number>(-1);
  const [storyVoiceNotice, setStoryVoiceNotice] = useState<string>('');
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  // Custom mixes state
  const [customMixes, setCustomMixes] = useState<SavedCustomMix[]>(loadCustomMixes);
  const [newMixName, setNewMixName] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_MIXES_KEY, JSON.stringify(customMixes));
    } catch {
      // ignore storage errors
    }
  }, [customMixes]);

  useEffect(() => {
    return () => {
      ambientAudio.stopStory();
    };
  }, []);

  useEffect(() => {
    if (
      initialSubTab === 'breath' ||
      initialSubTab === 'focus' ||
      initialSubTab === 'sound' ||
      initialSubTab === 'coping' ||
      (initialSubTab === 'stories' && showStories)
    ) {
      setSubTab(initialSubTab);
    }
  }, [initialSubTab, showStories]);

  useEffect(() => {
    if (initialPresetId && BREATHING_PRESETS.some((p) => p.id === initialPresetId)) {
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

  // Reset cleanly when custom values change while stopped
  useEffect(() => {
    if (!running && useCustom) {
      setCycle(1);
      setPhaseIdx(0);
      setFinished(false);
      setSecLeft(activePreset.phases[0].seconds);
    }
  }, [customInhale, customHold, customExhale, customCycles, useCustom, running, activePreset.phases]);

  // Stop voice on unmount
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

  const handleCreateCard = () => {
    if (!cardTitle.trim() || !cardStep.trim()) return;
    onAddCopingCard({
      id: createId('cop'),
      category: 'روش شخصی من',
      title: cardTitle.trim(),
      prompt: cardPrompt.trim() || 'وقتی استرس یا کلافگی دارم',
      step: cardStep.trim(),
      isCustom: true,
    });
    setCardTitle('');
    setCardPrompt('');
    setCardStep('');
    setShowAddCard(false);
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

  const allCards = [...customCopingCards, ...DEFAULT_COPING_CARDS];
  const activeStory = SLEEP_STORIES.find((s) => s.id === activeStoryId) || SLEEP_STORIES[0];

  const tabs: Array<{
    id: 'breath' | 'focus' | 'sound' | 'coping' | 'stories';
    label: string;
    desc: string;
    icon: typeof Wind;
  }> = [
    {id: 'breath', label: 'تنفس و تایمر', desc: '۶ تمرین + صدای راهنما', icon: Wind},
    {id: 'focus', label: 'بازی و تمرکز', desc: 'گنجشک، گیاه، مرغ، صبحانه، حوض', icon: Sparkles},
    {id: 'sound', label: 'صدای طبیعت', desc: 'باران، جنگل، سماور', icon: Volume2},
    {id: 'coping', label: 'روش‌های آرام شدن', desc: 'تمرین حسی و کارت‌ها', icon: ShieldCheck},
    ...(showStories
      ? [{id: 'stories' as const, label: 'داستان خواب', desc: 'متن آرامش‌بخش شبانه', icon: Moon}]
      : []),
  ];

  const renderStepper = (
    label: string,
    val: number,
    min: number,
    max: number,
    unit: string,
    onChange: (next: number) => void,
  ) => (
    <div className="flex items-center justify-between gap-3 py-2 border-b last:border-b-0 border-[#DFE6E1] dark:border-[#23332F]">
      <span className="text-xs font-semibold text-[#17211F] dark:text-[#EEF2F0]">{label}</span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onChange(Math.max(min, val - 1))}
          disabled={val <= min || running}
          aria-label={`کم کردن ${label}`}
          className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EBF0EC] dark:bg-[#1B2925] text-[#17211F] dark:text-[#EEF2F0] disabled:opacity-40 cursor-pointer"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <span className="w-16 text-center text-xs font-bold tabular-nums text-[#0F6B5C] dark:text-[#75C2B2]">
          {toPersianDigits(val)} {unit}
        </span>
        <button
          type="button"
          onClick={() => onChange(Math.min(max, val + 1))}
          disabled={val >= max || running}
          aria-label={`زیاد کردن ${label}`}
          className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EBF0EC] dark:bg-[#1B2925] text-[#17211F] dark:text-[#EEF2F0] disabled:opacity-40 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-6 animate-enter">
      {/* Friendly Category Header */}
      <div className="rounded-3xl bg-[#E3F4F0] dark:bg-[#132924] border border-[#C6E5DC] dark:border-[#22453C] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#0F6B5C] dark:bg-[#75C2B2] text-white dark:text-[#0C1311]">
          <Wind className="h-6 w-6" />
        </span>
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#0F3F36] dark:text-[#E6F5F1]">
            بخش آرامش
          </h1>
          <p className="text-sm text-[#2C5F55] dark:text-[#A4CCC2] mt-0.5 leading-relaxed">
            هر وقت استرس داری یا خوابت نمی‌برد، از اینجا یک تمرین کوتاه تنفس یا صدای طبیعت انتخاب کن.
          </p>
        </div>
      </div>

      {/* Obvious Icon-Labeled Sub-Navigation Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`text-right p-3.5 sm:p-4 rounded-2xl border transition-all cursor-pointer flex items-center gap-3 ${
                active
                  ? 'bg-[#0F6B5C] dark:bg-[#75C2B2] border-transparent text-white dark:text-[#0C1311] shadow-sm'
                  : 'sanctuary-surface text-[#17211F] dark:text-[#EEF2F0] hover:border-[#0F6B5C]/45'
              }`}
            >
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  active
                    ? 'bg-white/20 dark:bg-black/15'
                    : 'bg-[#E3F4F0] dark:bg-[#19302B] text-[#0F6B5C] dark:text-[#75C2B2]'
                }`}
              >
                <Icon className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold truncate">{tab.label}</p>
                <p
                  className={`text-[11px] truncate mt-0.5 ${
                    active ? 'text-white/85 dark:text-[#0C1311]/75' : 'text-[#6E7D79] dark:text-[#849690]'
                  }`}
                >
                  {tab.desc}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {subTab === 'breath' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Presets + Custom timer switch */}
          <div className="lg:col-span-5 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
              {BREATHING_PRESETS.map((item) => {
                const active = !useCustom && item.id === presetId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectPreset(item.id)}
                    className={`w-full text-right p-4 rounded-2xl border cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#E3F4F0] dark:bg-[#19302B] border-[#0F6B5C] dark:border-[#75C2B2]'
                        : 'sanctuary-surface hover:border-[#0F6B5C]/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-bold text-[#17211F] dark:text-[#EEF2F0]">
                        {item.title}
                      </p>
                      <span className="text-[11px] font-semibold text-[#0F6B5C] dark:text-[#75C2B2] tabular-nums shrink-0">
                        {toPersianDigits(item.defaultCycles)} دور
                      </span>
                    </div>
                    <p className="text-xs text-[#52605C] dark:text-[#9EB0AA] mt-1">
                      {item.subtitle}
                    </p>
                  </button>
                );
              })}

              {/* Custom Timer Option */}
              <button
                type="button"
                onClick={() => {
                  ambientAudio.stopVoice();
                  setRunning(false);
                  setUseCustom(true);
                }}
                className={`w-full text-right p-4 rounded-2xl border cursor-pointer transition-colors ${
                  useCustom
                    ? 'bg-[#E3F4F0] dark:bg-[#19302B] border-[#0F6B5C] dark:border-[#75C2B2]'
                    : 'sanctuary-surface hover:border-[#0F6B5C]/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-[#17211F] dark:text-[#EEF2F0] inline-flex items-center gap-1.5">
                    <Sliders className="h-4 w-4 text-[#0F6B5C] dark:text-[#75C2B2]" />
                    <span>تنظیم تایمر دلخواه</span>
                  </p>
                  <span className="text-[11px] text-[#6E7D79] tabular-nums">سفارشی</span>
                </div>
                <p className="text-xs text-[#52605C] dark:text-[#9EB0AA] mt-1">
                  زمان دم، مکث، بازدم و تعداد دور را خودت مشخص کن
                </p>
              </button>
            </div>

            {useCustom && (
              <div className="sanctuary-surface rounded-2xl p-4 space-y-1">
                {renderStepper('نفس داخل', customInhale, 2, 10, 'ثانیه', setCustomInhale)}
                {renderStepper('مکث کوتاه', customHold, 0, 10, 'ثانیه', setCustomHold)}
                {renderStepper('نفس بیرون', customExhale, 2, 12, 'ثانیه', setCustomExhale)}
                {renderStepper('تعداد دور', customCycles, 1, 20, 'دور', setCustomCycles)}
              </div>
            )}
          </div>

          {/* Interactive Breath Circle & Voice Guidance */}
          <div className="lg:col-span-7 sanctuary-surface rounded-3xl p-6 sm:p-8 flex flex-col items-center justify-center text-center min-h-[420px]">
            <div className="w-full flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#DFE6E1] dark:border-[#23332F]">
              <div className="text-right">
                <p className="text-sm font-bold text-[#17211F] dark:text-[#EEF2F0]">
                  {activePreset.title}
                </p>
                <p className="text-xs text-[#6E7D79] dark:text-[#849690] tabular-nums">
                  دور {toPersianDigits(cycle)} از {toPersianDigits(activePreset.defaultCycles)} · باقی‌مانده {formatSec(remainingTotal)}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  const next = !voiceEnabled;
                  setVoiceEnabled(next);
                  if (!next) ambientAudio.stopVoice();
                }}
                className={`min-h-[40px] px-3.5 inline-flex items-center gap-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                  voiceEnabled
                    ? 'bg-[#E3F4F0] dark:bg-[#19302B] text-[#0F6B5C] dark:text-[#75C2B2]'
                    : 'bg-[#EBF0EC] dark:bg-[#1B2925] text-[#6E7D79]'
                }`}
              >
                {voiceEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                <span>{voiceEnabled ? 'راهنمای صوتی: روشن' : 'راهنمای صوتی: خاموش'}</span>
              </button>
            </div>

            <div className="relative flex h-60 w-60 items-center justify-center my-5">
              <div
                aria-hidden="true"
                className="absolute inset-4 rounded-full border-2 border-dashed border-[#0F6B5C]/20 dark:border-[#75C2B2]/25"
              />
              <div
                className="breath-orb h-40 w-40 rounded-full bg-[#E3F4F0] dark:bg-[#1A302B] flex flex-col items-center justify-center shadow-inner"
                style={{
                  transform: running ? `scale(${currentPhase.scale})` : 'scale(1)',
                  transitionDuration: running ? `${currentPhase.seconds * 1000}ms` : '450ms',
                }}
              >
                <span className="text-4xl font-bold text-[#0F6B5C] dark:text-[#75C2B2] tabular-nums">
                  {finished ? 'تمام' : toPersianDigits(secLeft)}
                </span>
                <span className="text-sm font-bold text-[#17211F] dark:text-[#EEF2F0] mt-1">
                  {finished ? 'آرام‌تر شدی' : currentPhase.label}
                </span>
              </div>
            </div>

            <p className="text-sm text-[#52605C] dark:text-[#9EB0AA] max-w-sm min-h-[44px] leading-relaxed">
              {finished
                ? 'آفرین! تمرین با موفقیت تمام شد و در گزارش امروزت ثبت شد.'
                : currentPhase.instruction}
            </p>

            <div className="flex flex-wrap items-center justify-center gap-2.5 mt-4">
              <button
                type="button"
                onClick={handleToggleRun}
                className="min-h-[48px] px-8 inline-flex items-center gap-2 rounded-xl bg-[#0F6B5C] dark:bg-[#75C2B2] text-white dark:text-[#0C1311] text-sm font-bold cursor-pointer hover:bg-[#0B5246] dark:hover:bg-[#8FD2C4]"
              >
                {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                <span>{running ? 'توقف موقت' : finished ? 'تکرار تمرین' : 'شروع تمرین'}</span>
              </button>
              <button
                type="button"
                onClick={handleResetBreath}
                className="min-h-[48px] px-4 inline-flex items-center gap-1.5 rounded-xl border border-[#DFE6E1] dark:border-[#23332F] text-sm text-[#52605C] dark:text-[#9EB0AA] cursor-pointer hover:bg-[#EBF0EC] dark:hover:bg-[#1B2925]"
              >
                <RotateCcw className="h-4 w-4" />
                <span>از اول</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {subTab === 'focus' && (
        <div className="space-y-5">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F2EBE0] dark:bg-[#202D2A]">
            <button
              type="button"
              onClick={() => setFocusMode('cozy')}
              className={`min-h-[40px] px-4 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                focusMode === 'cozy'
                  ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] shadow-sm'
                  : 'text-[#5C5347] dark:text-[#B6C2BC]'
              }`}
            >
              بازی‌های گرافیکی و مراقبت
            </button>
            <button
              type="button"
              onClick={() => setFocusMode('quick')}
              className={`min-h-[40px] px-4 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                focusMode === 'quick'
                  ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] shadow-sm'
                  : 'text-[#5C5347] dark:text-[#B6C2BC]'
              }`}
            >
              تمرین‌های سریع تمرکز
            </button>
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
          triggerHaptic('success');
        };

        return (
          <div className="space-y-5">
            {/* Master Audio Player Deck */}
            <div className="sanctuary-surface rounded-3xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      if (!hasActive) {
                        onApplyMix(SOUND_PRESET_MIXES[0].volumes);
                      } else if (audioStatus === 'blocked') {
                        onUnlockAudio();
                      } else {
                        onTogglePlayPause();
                      }
                    }}
                    aria-label={isPlayingNow ? 'توقف موقت پخش' : 'شروع پخش صدا'}
                    className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0C1311] cursor-pointer hover:opacity-90 transition-opacity shadow-sm"
                  >
                    {isPlayingNow ? (
                      <Pause className="h-6 w-6 fill-current" />
                    ) : (
                      <Play className="h-6 w-6 fill-current mr-0.5" />
                    )}
                  </button>

                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      {isPlayingNow && (
                        <span className="inline-flex items-end gap-[2.5px] h-3.5 shrink-0" aria-hidden="true">
                          <span className="w-[3px] h-full rounded-full bg-[#14635C] dark:bg-[#78C6B7] animate-eq-1" />
                          <span className="w-[3px] h-full rounded-full bg-[#14635C] dark:bg-[#78C6B7] animate-eq-2" />
                          <span className="w-[3px] h-full rounded-full bg-[#14635C] dark:bg-[#78C6B7] animate-eq-3" />
                        </span>
                      )}
                      <h2 className="text-base font-bold text-[#17211F] dark:text-[#EEF2F0]">
                        {!hasActive
                          ? 'فضای صوتی آماده است'
                          : audioStatus === 'blocked'
                            ? 'برای شنیدن صدا، پخش را بزن'
                            : soundPaused
                              ? 'پخش موقتاً متوقف شده'
                              : soundMuted
                                ? 'صدا بی‌صدا شده'
                                : `در حال پخش ${toPersianDigits(activeTrackIds.length)} صدا`}
                      </h2>
                    </div>
                    <p className="text-xs text-[#6E7D79] dark:text-[#849690] tabular-nums">
                      {hasActive
                        ? activeTrackIds
                            .map((id) => SOUND_TRACKS.find((t) => t.id === id)?.title)
                            .filter(Boolean)
                            .join(' · ')
                        : 'یکی از صداهای پایین را انتخاب کن تا حتی بدون اینترنت همراهت شود'}
                    </p>
                  </div>
                </div>

                {/* Master volume & actions */}
                <div className="flex flex-wrap items-center gap-3 lg:min-w-[300px]">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      onToggleMute();
                    }}
                    aria-label={soundMuted ? 'وصل صدا' : 'بی‌صدا'}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F4F6F4] dark:bg-[#1B2925] text-[#14534A] dark:text-[#75C2B2] cursor-pointer"
                  >
                    {soundMuted ? <VolumeX className="h-4.5 w-4.5" /> : <Volume2 className="h-4.5 w-4.5" />}
                  </button>
                  <div className="flex-1 min-w-[140px] flex items-center gap-2.5">
                    <span className="text-[11px] font-semibold text-[#52605C] dark:text-[#9EB0AA] whitespace-nowrap">
                      صدای کل
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round((soundMuted ? 0 : soundMasterVolume) * 100)}
                      onChange={(e) => onMasterVolumeChange(Number(e.target.value) / 100)}
                      aria-label="شدت صدای کل"
                      className="sokoon-slider flex-1"
                    />
                    <span className="text-xs font-bold tabular-nums w-9 text-left text-[#14534A] dark:text-[#75C2B2]">
                      {toPersianDigits(Math.round((soundMuted ? 0 : soundMasterVolume) * 100))}٪
                    </span>
                  </div>
                  {hasActive && (
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('soft');
                        onStopAllSounds();
                      }}
                      className="min-h-[40px] px-3.5 rounded-xl bg-[#FCECE9] dark:bg-[#311F1C] text-[#B84237] dark:text-[#E1988E] text-xs font-bold cursor-pointer"
                    >
                      قطع همه
                    </button>
                  )}
                </div>
              </div>

              {/* Presets + Sleep Timer */}
              <div className="pt-4 border-t border-[#DFE6E1] dark:border-[#23332F] flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-[#17211F] dark:text-[#EEF2F0] ml-1">
                    ترکیب آماده:
                  </span>
                  {SOUND_PRESET_MIXES.map((mix) => (
                    <button
                      key={mix.id}
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        onApplyMix(mix.volumes);
                      }}
                      className="min-h-[38px] px-3.5 rounded-xl bg-[#E3F4F0] dark:bg-[#19302B] text-xs font-semibold text-[#0F6B5C] dark:text-[#75C2B2] hover:bg-[#D1EBE4] cursor-pointer transition-colors"
                    >
                      {mix.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Timer className="h-4 w-4 text-[#6E7D79]" />
                  <span className="text-xs text-[#6E7D79]">تایمر خواب:</span>
                  {[15, 30, 45, 60].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        triggerHaptic('select');
                        onSetSleepTimer(sleepMinutesLeft === m ? null : m);
                      }}
                      className={`min-h-[36px] px-3 rounded-lg text-xs tabular-nums cursor-pointer ${
                        sleepMinutesLeft === m
                          ? 'bg-[#0F6B5C] dark:bg-[#75C2B2] text-white dark:text-[#0C1311] font-semibold'
                          : 'bg-[#F4F6F4] dark:bg-[#1B2925] text-[#52605C] dark:text-[#9EB0AA]'
                      }`}
                    >
                      {toPersianDigits(m)} دقیقه
                    </button>
                  ))}
                </div>
              </div>

              {/* Save / load custom mixes */}
              <div className="pt-3 border-t border-[#DFE6E1] dark:border-[#23332F] flex flex-col sm:flex-row sm:items-center gap-2.5">
                {hasActive && (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newMixName}
                      onChange={(e) => setNewMixName(e.target.value)}
                      placeholder="نام ترکیب دلخواه (مثلاً شب آرام)"
                      className="min-h-[38px] flex-1 sm:w-52 rounded-xl border border-[#DFE6E1] dark:border-[#23332F] bg-[#F4F6F4] dark:bg-[#0C1311] px-3 text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleSaveCurrentMix}
                      className="min-h-[38px] px-3.5 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0C1311] text-xs font-bold cursor-pointer whitespace-nowrap"
                    >
                      ذخیره ترکیب
                    </button>
                  </div>
                )}
                {customMixes.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-[#6E7D79] ml-1">ترکیب‌های من:</span>
                    {customMixes.map((cm) => (
                      <div
                        key={cm.id}
                        className="inline-flex items-center rounded-xl bg-[#F4F6F4] dark:bg-[#1B2925] overflow-hidden"
                      >
                        <button
                          type="button"
                          onClick={() => onApplyMix(cm.volumes)}
                          className="min-h-[34px] px-3 text-xs font-semibold text-[#14534A] dark:text-[#75C2B2] cursor-pointer"
                        >
                          {cm.label}
                        </button>
                        <button
                          type="button"
                          onClick={() => setCustomMixes((prev) => prev.filter((x) => x.id !== cm.id))}
                          aria-label={`حذف ${cm.label}`}
                          className="px-2 min-h-[34px] text-[#9E473C] cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Individual Track Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {SOUND_TRACKS.map((track) => {
                const vol = soundVolumes[track.id] || 0;
                const active = vol > 0;
                const playingTrack = active && isPlayingNow;
                const showImg = track.image && !brokenImages[track.id];
                return (
                  <div
                    key={track.id}
                    className={`rounded-2xl overflow-hidden border transition-all bg-white dark:bg-[#141F1C] ${
                      active
                        ? 'border-[#14635C] dark:border-[#78C6B7] shadow-sm'
                        : 'border-[#DFE6E1] dark:border-[#23332F]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        onVolumeChange(track.id, active ? 0 : 0.6);
                      }}
                      className="relative w-full h-32 block overflow-hidden cursor-pointer text-right"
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
                        className={`absolute top-2.5 left-2.5 flex h-9 w-9 items-center justify-center rounded-xl backdrop-blur-sm transition-colors ${
                          active
                            ? 'bg-[#14635C] text-white'
                            : 'bg-black/40 text-white/90'
                        }`}
                      >
                        {playingTrack ? (
                          <Pause className="h-4 w-4 fill-current" />
                        ) : (
                          <Play className="h-4 w-4 fill-current mr-0.5" />
                        )}
                      </span>
                      <div className="relative h-full p-3.5 flex flex-col justify-end text-white">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-bold">{track.title}</p>
                          {playingTrack && (
                            <span className="inline-flex items-end gap-[2px] h-3" aria-hidden="true">
                              <span className="w-[2.5px] h-full rounded-full bg-white animate-eq-1" />
                              <span className="w-[2.5px] h-full rounded-full bg-white animate-eq-2" />
                              <span className="w-[2.5px] h-full rounded-full bg-white animate-eq-3" />
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-white/85 line-clamp-1">{track.subtitle}</p>
                      </div>
                    </button>

                    <div className="p-3 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onVolumeChange(track.id, Math.max(0, Math.round((vol - 0.1) * 100) / 100))}
                        aria-label={`کم کردن صدای ${track.title}`}
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F4F6F4] dark:bg-[#1B2925] text-[#52605C] dark:text-[#9EB0AA] cursor-pointer"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={Math.round(vol * 100)}
                        onChange={(e) => onVolumeChange(track.id, Number(e.target.value) / 100)}
                        aria-label={`شدت صدای ${track.title}`}
                        className="sokoon-slider flex-1"
                      />
                      <button
                        type="button"
                        onClick={() => onVolumeChange(track.id, Math.min(1, Math.round((vol + 0.1) * 100) / 100))}
                        aria-label={`زیاد کردن صدای ${track.title}`}
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F4F6F4] dark:bg-[#1B2925] text-[#52605C] dark:text-[#9EB0AA] cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                      <span className="text-[11px] font-semibold text-[#52605C] dark:text-[#9EB0AA] tabular-nums w-8 text-left">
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

      {subTab === 'coping' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 sanctuary-surface rounded-3xl p-5 sm:p-6 space-y-3">
            <h2 className="text-base font-bold text-[#17211F] dark:text-[#EEF2F0]">
              تمرین حسی ۵-۴-۳-۲-۱ (برای آرام شدن سریع)
            </h2>
            <p className="text-xs text-[#6E7D79] dark:text-[#849690] leading-relaxed">
              وقتی اضطراب زیاد می‌شود، هر مورد را پیدا کن و رویش بزن تا حواست آرام‌تر شود.
            </p>
            <div className="space-y-2 pt-2">
              {GROUNDING_STEPS.map((st, idx) => {
                const done = checkedGround.includes(idx);
                return (
                  <button
                    key={st.count}
                    type="button"
                    onClick={() =>
                      setCheckedGround((prev) =>
                        prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx],
                      )
                    }
                    className={`w-full text-right flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                      done
                        ? 'bg-[#E3F4F0] dark:bg-[#19302B] border-[#0F6B5C]/35'
                        : 'bg-[#F4F6F4] dark:bg-[#1B2925] border-transparent'
                    }`}
                  >
                    <span className="text-base font-bold text-[#0F6B5C] dark:text-[#75C2B2] tabular-nums">
                      {toPersianDigits(st.count)}
                    </span>
                    <div className={done ? 'line-through opacity-70' : ''}>
                      <p className="text-xs font-bold text-[#17211F] dark:text-[#EEF2F0]">
                        {st.sense}
                      </p>
                      <p className="text-xs text-[#52605C] dark:text-[#9EB0AA] mt-0.5">
                        {st.prompt}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="pt-4 border-t border-[#DFE6E1] dark:border-[#23332F] space-y-2.5">
              <h3 className="text-sm font-bold text-[#17211F] dark:text-[#EEF2F0]">
                چک‌لیست ۲ دقیقه‌ای بازگشت به بدن
              </h3>
              <p className="text-xs text-[#6E7D79] dark:text-[#849690]">
                وقتی ذهن شلوغ است، این ۴ کار ساده تنش بدن را سریع‌تر پایین می‌آورد:
              </p>
              {[
                'شانه‌ها را بالا بیاور، ۳ ثانیه نگه دار و آرام پایین بینداز.',
                'فک و زبان را رها کن؛ دندان‌ها را از هم فاصله بده.',
                'کف هر دو پا را محکم روی زمین حس کن.',
                'یک جرعه آب خنک بنوش یا دست‌هایت را با آب سرد بشوی.',
              ].map((step, idx) => {
                const done = checkedBody.includes(idx);
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() =>
                      setCheckedBody((prev) =>
                        prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx],
                      )
                    }
                    className={`w-full text-right p-3 rounded-xl border text-xs leading-relaxed cursor-pointer transition-colors ${
                      done
                        ? 'bg-[#E3F4F0] dark:bg-[#19302B] border-[#0F6B5C]/35 line-through opacity-75'
                        : 'bg-[#F4F6F4] dark:bg-[#1B2925] border-transparent text-[#17211F] dark:text-[#EEF2F0]'
                    }`}
                  >
                    {toPersianDigits(idx + 1)}. {step}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#17211F] dark:text-[#EEF2F0]">
                روش‌های سریع آرام شدن
              </h2>
              <button
                type="button"
                onClick={() => setShowAddCard((s) => !s)}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-4 rounded-xl bg-[#0F6B5C] dark:bg-[#75C2B2] text-white dark:text-[#0C1311] text-xs font-semibold cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>اضافه کردن روش شخصی</span>
              </button>
            </div>

            {showAddCard && (
              <div className="sanctuary-surface rounded-2xl p-4 space-y-3">
                <input
                  type="text"
                  value={cardTitle}
                  onChange={(e) => setCardTitle(e.target.value)}
                  placeholder="مثلاً: نوشیدن چای نعنا"
                  className="w-full min-h-[44px] rounded-xl border border-[#DFE6E1] dark:border-[#23332F] bg-[#F4F6F4] dark:bg-[#0C1311] px-3 text-sm"
                />
                <input
                  type="text"
                  value={cardPrompt}
                  onChange={(e) => setCardPrompt(e.target.value)}
                  placeholder="کی به درد می‌خورد؟ (اختیاری)"
                  className="w-full min-h-[44px] rounded-xl border border-[#DFE6E1] dark:border-[#23332F] bg-[#F4F6F4] dark:bg-[#0C1311] px-3 text-sm"
                />
                <textarea
                  rows={2}
                  value={cardStep}
                  onChange={(e) => setCardStep(e.target.value)}
                  placeholder="دقیقاً چکار باید بکنی؟"
                  className="w-full rounded-xl border border-[#DFE6E1] dark:border-[#23332F] bg-[#F4F6F4] dark:bg-[#0C1311] p-3 text-sm"
                />
                <button
                  type="button"
                  onClick={handleCreateCard}
                  className="min-h-[42px] px-5 rounded-xl bg-[#0F6B5C] dark:bg-[#75C2B2] text-white dark:text-[#0C1311] text-xs font-semibold cursor-pointer"
                >
                  ذخیره
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {allCards.map((card) => (
                <div key={card.id} className="sanctuary-surface rounded-2xl p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] text-[#6E7D79] dark:text-[#849690]">
                        {card.category}
                      </p>
                      <h3 className="text-sm font-bold text-[#17211F] dark:text-[#EEF2F0] mt-0.5">
                        {card.title}
                      </h3>
                    </div>
                    {card.isCustom && (
                      <button
                        type="button"
                        onClick={() => onDeleteCopingCard(card.id)}
                        aria-label="حذف کارت"
                        className="p-2 text-[#B84237] hover:bg-[#FCECE9] dark:hover:bg-[#311F1C] rounded-lg cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-[#6E7D79] dark:text-[#849690]">{card.prompt}</p>
                  <p className="text-sm text-[#17211F] dark:text-[#EEF2F0] leading-relaxed pt-1 border-t border-[#DFE6E1] dark:border-[#23332F]">
                    {card.step}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {subTab === 'stories' && showStories && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-4 space-y-2.5">
            {SLEEP_STORIES.map((story) => {
              const active = story.id === activeStoryId;
              return (
                <button
                  key={story.id}
                  type="button"
                  onClick={() => {
                    ambientAudio.stopStory();
                    setStoryPlaying(false);
                    setStoryPaused(false);
                    setStoryParaIdx(-1);
                    setStoryVoiceNotice('');
                    setActiveStoryId(story.id);
                  }}
                  className={`w-full text-right p-4 rounded-2xl border cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#E3F4F0] dark:bg-[#19302B] border-[#0F6B5C]'
                      : 'sanctuary-surface'
                  }`}
                >
                  <p className="text-sm font-bold text-[#17211F] dark:text-[#EEF2F0]">
                    {story.title}
                  </p>
                  <p className="text-xs text-[#6E7D79] dark:text-[#849690] mt-1">
                    {story.durationLabel}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-8 sanctuary-surface rounded-3xl p-6 sm:p-8 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#DFE6E1] dark:border-[#23332F] pb-4">
              <div>
                <h2 className="font-poetic text-2xl font-bold text-[#17211F] dark:text-[#EEF2F0]">
                  {activeStory.title}
                </h2>
                <p className="text-xs text-[#6E7D79] dark:text-[#849690] mt-1">
                  {activeStory.subtitle}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setStoryFontLarge((l) => !l)}
                  className="min-h-[38px] px-3 rounded-lg bg-[#EBF0EC] dark:bg-[#1B2925] text-xs font-medium cursor-pointer"
                >
                  <BookOpen className="h-3.5 w-3.5 inline ml-1" />
                  {storyFontLarge ? 'متن عادی' : 'متن درشت'}
                </button>
                <button
                  type="button"
                  onClick={() => onApplyMix({[activeStory.recommendedSound]: 0.55})}
                  className="min-h-[38px] px-3.5 rounded-lg bg-[#0F6B5C] dark:bg-[#75C2B2] text-white dark:text-[#0C1311] text-xs font-semibold cursor-pointer"
                >
                  پخش صدای پس‌زمینه
                </button>
              </div>
            </div>

            {/* Full Story Audio Player Bar */}
            <div className="rounded-2xl bg-[#F4F6F4] dark:bg-[#1B2925] p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    if (storyPlaying && !storyPaused) {
                      ambientAudio.pauseStory();
                      setStoryPaused(true);
                      return;
                    }
                    if (storyPlaying && storyPaused) {
                      ambientAudio.resumeStory();
                      setStoryPaused(false);
                      return;
                    }
                    const ok = ambientAudio.playStoryParagraphs(
                      activeStory.paragraphs,
                      Math.max(0, storyParaIdx),
                      storyRate,
                      {
                        onIndex: (idx) => setStoryParaIdx(idx),
                        onEnd: () => {
                          setStoryPlaying(false);
                          setStoryPaused(false);
                          setStoryParaIdx(-1);
                        },
                      },
                    );
                    if (ok) {
                      setStoryPlaying(true);
                      setStoryPaused(false);
                      setStoryVoiceNotice(
                        ambientAudio.hasPersianVoice()
                          ? ''
                          : 'مرورگر این دستگاه صدای فارسی ندارد؛ صدای پس‌زمینه آرام همچنان فعال است.',
                      );
                    } else {
                      setStoryVoiceNotice('پخش صوتی متن روی این مرورگر پشتیبانی نمی‌شود.');
                    }
                  }}
                  className="min-h-[40px] px-4 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0C1311] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {storyPlaying && !storyPaused ? (
                    <>
                      <Pause className="h-4 w-4 fill-current" />
                      <span>مکث</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4 fill-current" />
                      <span>{storyPaused ? 'ادامه پخش' : 'پخش صوتی داستان'}</span>
                    </>
                  )}
                </button>

                {storyPlaying && (
                  <button
                    type="button"
                    onClick={() => {
                      ambientAudio.stopStory();
                      setStoryPlaying(false);
                      setStoryPaused(false);
                      setStoryParaIdx(-1);
                    }}
                    className="min-h-[40px] px-3 rounded-xl bg-[#FCECE9] dark:bg-[#311F1C] text-[#B84237] dark:text-[#E1988E] text-xs font-semibold cursor-pointer"
                  >
                    توقف
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-[#6E7D79] ml-1">سرعت:</span>
                {[0.75, 0.9, 1.0].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => {
                      setStoryRate(r);
                      if (storyPlaying) {
                        ambientAudio.playStoryParagraphs(
                          activeStory.paragraphs,
                          Math.max(0, storyParaIdx),
                          r,
                          {
                            onIndex: (idx) => setStoryParaIdx(idx),
                            onEnd: () => {
                              setStoryPlaying(false);
                              setStoryPaused(false);
                              setStoryParaIdx(-1);
                            },
                          },
                        );
                      }
                    }}
                    className={`min-h-[34px] px-2.5 rounded-lg tabular-nums cursor-pointer ${
                      storyRate === r
                        ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0C1311] font-bold'
                        : 'bg-white dark:bg-[#141F1C] text-[#52605C] dark:text-[#9EB0AA]'
                    }`}
                  >
                    {toPersianDigits(r)}×
                  </button>
                ))}
              </div>
            </div>

            {storyVoiceNotice && (
              <p className="text-xs text-[#9E6A1C] dark:text-[#E3BE7A] bg-[#FBF2E1] dark:bg-[#2B2316] px-3.5 py-2.5 rounded-xl">
                {storyVoiceNotice}
              </p>
            )}

            <div
              className={`space-y-4 leading-[2.1] text-[#17211F] dark:text-[#E5ECE9] ${
                storyFontLarge ? 'text-lg' : 'text-[15.5px]'
              }`}
            >
              {activeStory.paragraphs.map((p, i) => (
                <p
                  key={i}
                  onClick={() => setStoryParaIdx(i)}
                  className={`rounded-xl px-3 py-1.5 transition-colors cursor-pointer ${
                    storyParaIdx === i
                      ? 'bg-[#E3F4F0] dark:bg-[#19302B] text-[#0F6B5C] dark:text-[#BFE8DF]'
                      : ''
                  }`}
                >
                  {p}
                </p>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Helpful connected flow bar */}
      <div className="pt-2 border-t border-[#DFE6E1] dark:border-[#23332F] flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs font-medium text-[#6E7D79] dark:text-[#849690]">
          بعد از آرام شدن، شاید این بخش‌ها به دردت بخورد:
        </p>
        <div className="flex flex-wrap gap-2">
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
            onClick={() => onJump('growth', 'gratitude')}
            className="min-h-[38px] px-3.5 inline-flex items-center gap-1.5 rounded-xl bg-[#FBF2E1] dark:bg-[#2B2316] text-xs font-semibold text-[#9E6A1C] dark:text-[#E3BE7A] cursor-pointer"
          >
            <Heart className="h-3.5 w-3.5" />
            <span>ثبت شکرگزاری</span>
            <ArrowLeft className="h-3 w-3" />
          </button>
        </div>
      </div>
    </div>
  );
}
