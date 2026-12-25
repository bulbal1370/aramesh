import {useEffect, useMemo, useRef, useState} from 'react';
import {
  BookOpen,
  CheckCircle2,
  CloudRain,
  Heart,
  Mic,
  Moon,
  Music2,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Square,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {SOUND_TRACKS} from '../data/content';
import {
  NIGHT_STORIES,
  STORY_AGE_GROUPS,
  estimateStorySeconds,
  type NightStory,
  type StoryAgeGroupId,
} from '../data/nightStories';
import {triggerHaptic} from '../lib/eitaaSdk';
import {nightStoryAudio, type NarrationMode} from '../lib/nightStoryAudio';
import {toPersianDigits} from '../lib/storage';
import type {SoundTrackId} from '../types';

const FAV_STORIES_KEY = 'aramesh_night_story_favs_v1';

function loadFavIds(): string[] {
  try {
    const raw = localStorage.getItem(FAV_STORIES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function formatTime(sec: number): string {
  const safe = Math.max(0, Math.round(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${toPersianDigits(String(m).padStart(2, '0'))}:${toPersianDigits(String(s).padStart(2, '0'))}`;
}

interface NightStoriesSectionProps {
  soundVolumes: Record<SoundTrackId, number>;
  soundPaused: boolean;
  soundMuted: boolean;
  onVolumeChange: (id: SoundTrackId, vol: number) => void;
  onApplyMix: (volumes: Partial<Record<SoundTrackId, number>>) => void;
}

export function NightStoriesSection({
  soundVolumes,
  soundPaused,
  soundMuted,
  onVolumeChange,
  onApplyMix,
}: NightStoriesSectionProps) {
  const [ageFilter, setAgeFilter] = useState<'all' | 'favs' | StoryAgeGroupId>('all');
  const [favIds, setFavIds] = useState<string[]>(loadFavIds);
  const [activeStoryId, setActiveStoryId] = useState<string>(NIGHT_STORIES[0].id);
  const [storyFontLarge, setStoryFontLarge] = useState(false);

  // Audio player state
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [paraIdx, setParaIdx] = useState(0);
  const [rate, setRate] = useState(0.9);
  const [musicEnabled, setMusicEnabled] = useState(true);
  const [musicVolume, setMusicVolume] = useState(0.5);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [hasPersianVoice, setHasPersianVoice] = useState(false);
  const [narrationMode, setNarrationMode] = useState<NarrationMode>('music-paced');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [totalSec, setTotalSec] = useState(() => estimateStorySeconds(NIGHT_STORIES[0], 0.9));
  const [sleepTimerMin, setSleepTimerMin] = useState<number | null>(null);
  const [sleepSecLeft, setSleepSecLeft] = useState<number | null>(null);
  const paraRefs = useRef<Array<HTMLParagraphElement | null>>([]);

  useEffect(() => {
    try {
      localStorage.setItem(FAV_STORIES_KEY, JSON.stringify(favIds));
    } catch {
      // ignore storage quota errors
    }
  }, [favIds]);

  // Detect browser Persian voices reliably (handles async voice list loading)
  useEffect(() => {
    const refresh = () => setHasPersianVoice(nightStoryAudio.hasPersianVoice());
    refresh();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener?.('voiceschanged', refresh);
      return () => window.speechSynthesis.removeEventListener?.('voiceschanged', refresh);
    }
    return undefined;
  }, []);

  // Stop audio cleanly on unmount
  useEffect(() => {
    return () => {
      nightStoryAudio.stopStory();
    };
  }, []);

  // Independent story sleep timer
  useEffect(() => {
    if (sleepSecLeft === null) return;
    if (sleepSecLeft <= 0) {
      nightStoryAudio.stopStory();
      setPlaying(false);
      setPaused(false);
      setSleepTimerMin(null);
      setSleepSecLeft(null);
      return;
    }
    const t = window.setTimeout(() => setSleepSecLeft((s) => (s !== null ? s - 1 : null)), 1000);
    return () => window.clearTimeout(t);
  }, [sleepSecLeft]);

  const filteredStories = useMemo(() => {
    if (ageFilter === 'all') return NIGHT_STORIES;
    if (ageFilter === 'favs') return NIGHT_STORIES.filter((s) => favIds.includes(s.id));
    return NIGHT_STORIES.filter((s) => s.ageGroup === ageFilter);
  }, [ageFilter, favIds]);

  const activeStory: NightStory =
    NIGHT_STORIES.find((s) => s.id === activeStoryId) || NIGHT_STORIES[0];

  const activeAgeMeta =
    STORY_AGE_GROUPS.find((g) => g.id === activeStory.ageGroup) || STORY_AGE_GROUPS[0];

  const recSoundMeta = SOUND_TRACKS.find((t) => t.id === activeStory.recommendedSound);
  const recSoundActive =
    (soundVolumes[activeStory.recommendedSound] || 0) > 0 && !soundPaused && !soundMuted;

  useEffect(() => {
    if (!playing) {
      setTotalSec(estimateStorySeconds(activeStory, rate));
    }
  }, [activeStory, rate, playing]);

  // Gently keep highlighted paragraph in view while playing
  useEffect(() => {
    if (!playing || paused) return;
    const el = paraRefs.current[paraIdx];
    if (el) {
      el.scrollIntoView({behavior: 'smooth', block: 'nearest'});
    }
  }, [paraIdx, playing, paused]);

  const startPlayback = (story: NightStory, startAt = 0) => {
    setCompleted(false);
    setPlaying(true);
    setPaused(false);
    setParaIdx(startAt);
    nightStoryAudio.startStory({
      paragraphs: story.paragraphs,
      startIndex: startAt,
      rate,
      musicPreset: story.musicPreset,
      musicEnabled,
      musicVolume,
      useVoice: voiceEnabled,
      callbacks: {
        onParagraphChange: (idx) => setParaIdx(idx),
        onProgress: (el, tot) => {
          setElapsedSec(el);
          setTotalSec(tot);
        },
        onModeChange: (m) => setNarrationMode(m),
        onEnd: () => {
          setPlaying(false);
          setPaused(false);
          setCompleted(true);
        },
      },
    });
  };

  const handleSelectStory = (story: NightStory, autoPlay = false) => {
    triggerHaptic('light');
    nightStoryAudio.stopStory();
    setActiveStoryId(story.id);
    setPlaying(false);
    setPaused(false);
    setCompleted(false);
    setParaIdx(0);
    setElapsedSec(0);
    setTotalSec(estimateStorySeconds(story, rate));
    if (autoPlay) {
      window.setTimeout(() => startPlayback(story, 0), 40);
    }
  };

  const handleTogglePlayPause = () => {
    triggerHaptic('light');
    if (playing && !paused) {
      nightStoryAudio.pause();
      setPaused(true);
      return;
    }
    if (playing && paused) {
      nightStoryAudio.resume();
      setPaused(false);
      return;
    }
    startPlayback(activeStory, completed ? 0 : paraIdx);
  };

  const handleStop = () => {
    triggerHaptic('soft');
    nightStoryAudio.stopStory();
    setPlaying(false);
    setPaused(false);
    setElapsedSec(0);
    setParaIdx(0);
    setCompleted(false);
  };

  const handleJumpParagraph = (idx: number) => {
    const safe = Math.max(0, Math.min(activeStory.paragraphs.length - 1, idx));
    setParaIdx(safe);
    setCompleted(false);
    if (playing) {
      nightStoryAudio.jumpToParagraph(safe);
    }
  };

  const handleToggleFav = (id: string) => {
    triggerHaptic('light');
    setFavIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleToggleMusic = () => {
    triggerHaptic('light');
    const next = !musicEnabled;
    setMusicEnabled(next);
    nightStoryAudio.toggleMusic(next, activeStory.musicPreset, musicVolume);
  };

  const handleMusicVolume = (nextVol: number) => {
    setMusicVolume(nextVol);
    if (nextVol > 0 && !musicEnabled) {
      setMusicEnabled(true);
      nightStoryAudio.toggleMusic(true, activeStory.musicPreset, nextVol);
    } else {
      nightStoryAudio.setMusicVolume(nextVol);
    }
  };

  const handleToggleVoice = () => {
    triggerHaptic('light');
    const next = !voiceEnabled;
    setVoiceEnabled(next);
    nightStoryAudio.setVoiceEnabled(next);
  };

  const handleChangeRate = (nextRate: number) => {
    setRate(nextRate);
    nightStoryAudio.setRate(nextRate);
  };

  const handleSetSleepTimer = (mins: number | null) => {
    triggerHaptic('light');
    setSleepTimerMin(mins);
    setSleepSecLeft(mins !== null ? mins * 60 : null);
  };

  const handleToggleRecommendedSound = () => {
    triggerHaptic('light');
    if (recSoundActive) {
      onVolumeChange(activeStory.recommendedSound, 0);
    } else {
      onApplyMix({[activeStory.recommendedSound]: 0.45});
    }
  };

  const handleNextStorySameAge = () => {
    const siblings = NIGHT_STORIES.filter((s) => s.ageGroup === activeStory.ageGroup);
    const curIdx = siblings.findIndex((s) => s.id === activeStory.id);
    const nextStory = siblings[(curIdx + 1) % siblings.length] || NIGHT_STORIES[0];
    handleSelectStory(nextStory, true);
  };

  const progressPct = totalSec > 0 ? Math.min(100, Math.round((elapsedSec / totalSec) * 100)) : 0;

  return (
    <div className="space-y-5">
      {/* Compact Age Category Selector */}
      <div className="sanctuary-surface rounded-2xl p-3 sm:p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs sm:text-sm font-bold text-[#221F1A] dark:text-[#F4EFE6]">
            انتخاب رده سنی داستان‌ها
          </h2>
          <span className="text-[11px] font-bold text-[#14635C] dark:text-[#78C6B7] tabular-nums whitespace-nowrap">
            {toPersianDigits(filteredStories.length)} داستان
          </span>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('select');
              setAgeFilter('all');
            }}
            className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
              ageFilter === 'all'
                ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                : 'bg-[#F2EBE0] dark:bg-[#202D2A] text-[#5C5347] dark:text-[#B6C2BC]'
            }`}
          >
            همه ({toPersianDigits(NIGHT_STORIES.length)})
          </button>

          {STORY_AGE_GROUPS.map((group) => {
            const count = NIGHT_STORIES.filter((s) => s.ageGroup === group.id).length;
            const active = ageFilter === group.id;
            return (
              <button
                key={group.id}
                type="button"
                onClick={() => {
                  triggerHaptic('select');
                  setAgeFilter(group.id);
                }}
                className={`min-h-[38px] px-3 rounded-xl text-xs font-bold cursor-pointer transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0 ${
                  active
                    ? group.activeTabClass
                    : 'bg-[#F2EBE0] dark:bg-[#202D2A] text-[#5C5347] dark:text-[#B6C2BC]'
                }`}
              >
                <span>{group.label}</span>
                <span className="opacity-75 text-[11px] font-medium tabular-nums">
                  {toPersianDigits(count)}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => {
              triggerHaptic('select');
              setAgeFilter('favs');
            }}
            className={`min-h-[38px] px-3 rounded-xl text-xs font-bold cursor-pointer transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              ageFilter === 'favs'
                ? 'bg-[#B84237] text-white'
                : 'bg-[#F2EBE0] dark:bg-[#202D2A] text-[#5C5347] dark:text-[#B6C2BC]'
            }`}
          >
            <Heart className="h-3.5 w-3.5" />
            <span>نشان‌شده ({toPersianDigits(favIds.length)})</span>
          </button>
        </div>
      </div>

      {/* Main Split View: Stories Library + Audio Player & Reader */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Library List */}
        <div className="lg:col-span-4 space-y-2.5">
          {filteredStories.length === 0 ? (
            <div className="sanctuary-surface rounded-2xl p-6 text-center space-y-2">
              <Heart className="h-6 w-6 mx-auto text-[#9E9484]" />
              <p className="text-xs font-bold text-[#4C4438] dark:text-[#C5D3CE]">
                هنوز داستانی را به علاقه‌مندی‌ها اضافه نکرده‌ای
              </p>
              <button
                type="button"
                onClick={() => setAgeFilter('all')}
                className="min-h-[38px] px-4 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0C1311] text-xs font-bold cursor-pointer"
              >
                دیدن همه‌ی داستان‌ها
              </button>
            </div>
          ) : (
            filteredStories.map((story) => {
              const active = story.id === activeStory.id;
              const isStoryPlaying = active && playing && !paused;
              const ageMeta =
                STORY_AGE_GROUPS.find((g) => g.id === story.ageGroup) || STORY_AGE_GROUPS[0];
              const isFav = favIds.includes(story.id);
              return (
                <div
                  key={story.id}
                  className={`rounded-2xl border p-3.5 transition-colors flex items-start gap-3 ${
                    active
                      ? 'bg-[#E3F4F0] dark:bg-[#19302B] border-[#0F6B5C]'
                      : 'sanctuary-surface'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectStory(story)}
                    className="flex-1 min-w-0 text-right cursor-pointer space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-block rounded-md px-2 py-0.5 text-[10px] font-bold ${ageMeta.badgeClass}`}
                      >
                        {ageMeta.label} · {ageMeta.range}
                      </span>
                      <span className="text-[11px] text-[#6E7D79] dark:text-[#96ABA5] tabular-nums">
                        {story.durationLabel}
                      </span>
                      {isStoryPlaying && (
                        <span className="inline-flex items-end gap-[2px] h-3 mr-auto" aria-hidden="true">
                          <span className="w-[2px] h-full rounded-full bg-[#14635C] dark:bg-[#78C6B7] animate-eq-1" />
                          <span className="w-[2px] h-full rounded-full bg-[#14635C] dark:bg-[#78C6B7] animate-eq-2" />
                          <span className="w-[2px] h-full rounded-full bg-[#14635C] dark:bg-[#78C6B7] animate-eq-3" />
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-extrabold text-[#17211F] dark:text-[#EEF2F0]">
                      {story.title}
                    </p>
                    <p className="text-xs text-[#6E7D79] dark:text-[#9BB0AA] line-clamp-2 leading-relaxed">
                      {story.subtitle}
                    </p>
                    <p className="text-[11px] font-semibold text-[#14635C] dark:text-[#78C6B7]">
                      {story.moodTag}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleToggleFav(story.id)}
                    aria-label={isFav ? 'حذف از علاقه‌مندی‌ها' : 'افزودن به علاقه‌مندی‌ها'}
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl cursor-pointer ${
                      isFav
                        ? 'text-[#B84237] bg-[#FCECE9] dark:bg-[#311F1C]'
                        : 'text-[#8E8475] dark:text-[#7B918B] bg-[#F2EBE0] dark:bg-[#1B2925]'
                    }`}
                  >
                    <Heart className={`h-4 w-4 ${isFav ? 'fill-current' : ''}`} />
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Active Story Audio Player + Prose Reader */}
        <div className="lg:col-span-8 sanctuary-surface rounded-3xl overflow-hidden">
          {/* Atmospheric Cover Header */}
          <div className={`bg-gradient-to-l ${activeStory.coverGradient} p-5 sm:p-7 text-white`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1.5 max-w-xl">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-white/90">
                  <span className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1 backdrop-blur-sm">
                    <Moon className="h-3.5 w-3.5" />
                    <span>
                      {activeAgeMeta.label} ({activeAgeMeta.range})
                    </span>
                  </span>
                  <span className="rounded-lg bg-white/15 px-2.5 py-1">{activeStory.moodTag}</span>
                  <span className="tabular-nums opacity-90">{activeStory.durationLabel}</span>
                </div>
                <h2 className="font-poetic text-2xl sm:text-3xl font-bold leading-snug pt-1">
                  {activeStory.title}
                </h2>
                <p className="text-xs sm:text-sm text-white/85 leading-relaxed">
                  {activeStory.subtitle}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleToggleFav(activeStory.id)}
                  aria-label="نشانه‌گذاری داستان"
                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-white cursor-pointer"
                >
                  <Heart
                    className={`h-4.5 w-4.5 ${favIds.includes(activeStory.id) ? 'fill-[#F4A29A] text-[#F4A29A]' : ''}`}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => setStoryFontLarge((l) => !l)}
                  className="min-h-[40px] px-3 rounded-xl bg-white/15 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>{storyFontLarge ? 'متن عادی' : 'متن درشت'}</span>
                </button>
              </div>
            </div>
          </div>

          <div className="p-5 sm:p-6 space-y-5">
            {/* Full Working Audio Player Deck */}
            <div className="rounded-2xl border border-[#DCE7E3] dark:border-[#243934] bg-[#F4F8F6] dark:bg-[#162420] p-4 space-y-4">
              {/* Progress bar + time */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] font-semibold text-[#52605C] dark:text-[#9BB0AA] tabular-nums">
                  <span className="inline-flex items-center gap-1.5">
                    {playing && !paused && (
                      <span className="inline-flex items-end gap-[2px] h-3" aria-hidden="true">
                        <span className="w-[2.5px] h-full rounded-full bg-[#14635C] dark:bg-[#78C6B7] animate-eq-1" />
                        <span className="w-[2.5px] h-full rounded-full bg-[#14635C] dark:bg-[#78C6B7] animate-eq-2" />
                        <span className="w-[2.5px] h-full rounded-full bg-[#14635C] dark:bg-[#78C6B7] animate-eq-3" />
                      </span>
                    )}
                    <span>
                      پاراگراف {toPersianDigits(paraIdx + 1)} از{' '}
                      {toPersianDigits(activeStory.paragraphs.length)}
                    </span>
                  </span>
                  <span>
                    {formatTime(elapsedSec)} / {formatTime(totalSec)}
                  </span>
                </div>

                {/* Clickable paragraph progress bar */}
                <div className="relative h-2 rounded-full bg-[#DCE6E2] dark:bg-[#233530] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#14635C] dark:bg-[#78C6B7] transition-all duration-300"
                    style={{width: `${progressPct}%`}}
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  {activeStory.paragraphs.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleJumpParagraph(idx)}
                      aria-label={`پرش به پاراگراف ${toPersianDigits(idx + 1)}`}
                      className={`h-2 flex-1 rounded-full cursor-pointer transition-colors ${
                        idx === paraIdx
                          ? 'bg-[#14635C] dark:bg-[#78C6B7]'
                          : idx < paraIdx
                            ? 'bg-[#14635C]/45 dark:bg-[#78C6B7]/45'
                            : 'bg-[#DCE6E2] dark:bg-[#263A34]'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {/* Transport controls */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  {/* RTL: SkipForward jumps to previous, SkipBack jumps to next */}
                  <button
                    type="button"
                    onClick={() => handleJumpParagraph(paraIdx - 1)}
                    disabled={paraIdx <= 0}
                    aria-label="پاراگراف قبلی"
                    className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#DCE6E2] dark:border-[#294039] bg-white dark:bg-[#101A17] text-[#14534A] dark:text-[#78C6B7] disabled:opacity-40 cursor-pointer"
                  >
                    <SkipForward className="h-4.5 w-4.5" />
                  </button>

                  <button
                    type="button"
                    onClick={handleTogglePlayPause}
                    className="min-h-[46px] px-5 rounded-2xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0C1311] text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer shadow-sm"
                  >
                    {playing && !paused ? (
                      <>
                        <Pause className="h-4.5 w-4.5 fill-current" />
                        <span>مکث پخش</span>
                      </>
                    ) : (
                      <>
                        <Play className="h-4.5 w-4.5 fill-current mr-0.5" />
                        <span>{paused ? 'ادامه پخش' : 'پخش صوتی داستان شب'}</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleJumpParagraph(paraIdx + 1)}
                    disabled={paraIdx >= activeStory.paragraphs.length - 1}
                    aria-label="پاراگراف بعدی"
                    className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#DCE6E2] dark:border-[#294039] bg-white dark:bg-[#101A17] text-[#14534A] dark:text-[#78C6B7] disabled:opacity-40 cursor-pointer"
                  >
                    <SkipBack className="h-4.5 w-4.5" />
                  </button>

                  {(playing || paused || elapsedSec > 0) && (
                    <button
                      type="button"
                      onClick={handleStop}
                      aria-label="توقف کامل"
                      className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#B84237]/25 bg-[#FCECE9] dark:bg-[#311F1C] text-[#9E382E] dark:text-[#E8A095] cursor-pointer"
                    >
                      <Square className="h-3.5 w-3.5 fill-current" />
                    </button>
                  )}
                </div>

                {/* Speed control */}
                <div className="flex items-center gap-1 text-xs">
                  <span className="text-[#6E7D79] dark:text-[#96ABA5] ml-1">سرعت:</span>
                  {[0.75, 0.9, 1.0, 1.15].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => handleChangeRate(r)}
                      className={`min-h-[34px] px-2.5 rounded-lg tabular-nums cursor-pointer font-semibold ${
                        rate === r
                          ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0C1311]'
                          : 'bg-white dark:bg-[#101A17] text-[#52605C] dark:text-[#9EB0AA]'
                      }`}
                    >
                      {toPersianDigits(r)}×
                    </button>
                  ))}
                </div>
              </div>

              {/* Separate Audio Layers: Lullaby | Persian Narrator | Recommended Nature Sound */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-[#DCE7E3] dark:border-[#243934]">
                {/* Lullaby music-box toggle + volume */}
                <div className="rounded-xl bg-white dark:bg-[#101A17] border border-[#DCE6E2] dark:border-[#243934] p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={handleToggleMusic}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[#17211F] dark:text-[#EEF2F0] cursor-pointer"
                    >
                      <Music2
                        className={`h-4 w-4 ${musicEnabled ? 'text-[#14635C] dark:text-[#78C6B7]' : 'text-[#8C8477]'}`}
                      />
                      <span>نغمه آرام شبانه</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleToggleMusic}
                      aria-label={musicEnabled ? 'قطع نغمه شبانه' : 'روشن کردن نغمه شبانه'}
                      className={`min-h-[28px] px-2.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                        musicEnabled
                          ? 'bg-[#E2F1EE] dark:bg-[#1B332E] text-[#145B53] dark:text-[#78C6B7]'
                          : 'bg-[#F2EBE0] dark:bg-[#202F2B] text-[#6E6456] dark:text-[#9BB0AA]'
                      }`}
                    >
                      {musicEnabled ? 'روشن' : 'خاموش'}
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    {musicEnabled ? (
                      <Volume2 className="h-3.5 w-3.5 text-[#14635C] dark:text-[#78C6B7] shrink-0" />
                    ) : (
                      <VolumeX className="h-3.5 w-3.5 text-[#8C8477] shrink-0" />
                    )}
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round((musicEnabled ? musicVolume : 0) * 100)}
                      onChange={(e) => handleMusicVolume(Number(e.target.value) / 100)}
                      aria-label="شدت نغمه آرام شبانه"
                      className="sokoon-slider w-full"
                    />
                    <span className="text-[11px] font-bold tabular-nums text-[#14635C] dark:text-[#78C6B7] w-9 text-left">
                      {toPersianDigits(Math.round((musicEnabled ? musicVolume : 0) * 100))}٪
                    </span>
                  </div>
                </div>

                {/* Voice narrator + recommended nature sound */}
                <div className="flex flex-col justify-between gap-2">
                  <button
                    type="button"
                    onClick={handleToggleVoice}
                    className={`min-h-[42px] px-3 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 cursor-pointer ${
                      voiceEnabled && hasPersianVoice
                        ? 'bg-[#E2F1EE] dark:bg-[#1B332E] border-[#14635C]/30 text-[#145B53] dark:text-[#78C6B7]'
                        : 'bg-white dark:bg-[#101A17] border-[#DCE6E2] dark:border-[#243934] text-[#4E4538] dark:text-[#C5D3CE]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Mic className="h-4 w-4" />
                      <span>صدای راوی فارسی</span>
                    </span>
                    <span className="text-[11px] font-semibold">
                      {!voiceEnabled
                        ? 'خاموش'
                        : hasPersianVoice
                          ? 'فعال روی دستگاه'
                          : 'خودکار با نغمه'}
                    </span>
                  </button>

                  {recSoundMeta && (
                    <button
                      type="button"
                      onClick={handleToggleRecommendedSound}
                      className={`min-h-[42px] px-3 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 cursor-pointer ${
                        recSoundActive
                          ? 'bg-[#14635C] dark:bg-[#78C6B7] border-transparent text-white dark:text-[#0C1311]'
                          : 'bg-white dark:bg-[#101A17] border-[#DCE6E2] dark:border-[#243934] text-[#4E4538] dark:text-[#C5D3CE]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <CloudRain className="h-4 w-4" />
                        <span>صدای طبیعت: {recSoundMeta.title}</span>
                      </span>
                      <span className="text-[11px]">{recSoundActive ? 'در حال پخش' : 'افزودن'}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Sleep Timer Row */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#DCE7E3] dark:border-[#243934]">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#4C4438] dark:text-[#C5D3CE]">
                  <Timer className="h-3.5 w-3.5 text-[#9E6A1C] dark:text-[#E3BE7A]" />
                  <span>تایمر خاموشی داستان:</span>
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    {min: null, label: 'خاموش'},
                    {min: 10, label: '۱۰ دق'},
                    {min: 15, label: '۱۵ دق'},
                    {min: 30, label: '۳۰ دق'},
                    {min: 45, label: '۴۵ دق'},
                  ].map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => handleSetSleepTimer(opt.min)}
                      className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-bold cursor-pointer tabular-nums ${
                        sleepTimerMin === opt.min
                          ? 'bg-[#9E6A1C] dark:bg-[#E3BE7A] text-white dark:text-[#1D160B]'
                          : 'bg-white dark:bg-[#101A17] text-[#52605C] dark:text-[#9EB0AA]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                  {sleepSecLeft !== null && (
                    <span className="text-[11px] font-bold text-[#9E6A1C] dark:text-[#E3BE7A] tabular-nums mr-1">
                      ({formatTime(sleepSecLeft)})
                    </span>
                  )}
                </div>
              </div>

              {/* Honest mode indicator when no Persian TTS voice exists on device */}
              {voiceEnabled && !hasPersianVoice && (
                <p className="text-[11px] leading-relaxed text-[#7E5616] dark:text-[#E3BE7A] bg-[#FBF2E1] dark:bg-[#2B2316] px-3 py-2 rounded-xl">
                  روی این مرورگر صدای راوی فارسی نصب نیست؛ بخش صوتی با{' '}
                  <strong>نغمه آرام شبانه</strong> و جابه‌جایی هوشمند پاراگراف‌ها پخش می‌شود.
                  {playing && narrationMode === 'music-paced' ? ' (در حال پخش زنده)' : ''}
                </p>
              )}
            </div>

            {/* Completed state banner */}
            {completed && (
              <div className="rounded-2xl border border-[#14635C]/30 bg-[#E2F1EE] dark:bg-[#17302A] p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-5 w-5 text-[#14635C] dark:text-[#78C6B7] shrink-0" />
                  <p className="text-xs sm:text-sm font-bold text-[#0F4942] dark:text-[#C4EAE1]">
                    داستان به پایان رسید. شب آرام و خوابی عمیق داشته باشی.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => startPlayback(activeStory, 0)}
                    className="min-h-[38px] px-3.5 rounded-xl bg-white dark:bg-[#101A17] text-xs font-bold text-[#14534A] dark:text-[#78C6B7] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>پخش دوباره</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleNextStorySameAge}
                    className="min-h-[38px] px-3.5 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0C1311] text-xs font-bold cursor-pointer"
                  >
                    داستان بعدی این گروه سنی
                  </button>
                </div>
              </div>
            )}

            {/* Story Reading Text (click any paragraph to jump playback) */}
            <div
              className={`space-y-3 leading-[2.15] text-[#17211F] dark:text-[#E5ECE9] ${
                storyFontLarge ? 'text-lg sm:text-[19px]' : 'text-[15.5px]'
              }`}
            >
              {activeStory.paragraphs.map((p, i) => {
                const isCurrent = paraIdx === i;
                return (
                  <p
                    key={i}
                    ref={(el) => {
                      paraRefs.current[i] = el;
                    }}
                    onClick={() => handleJumpParagraph(i)}
                    className={`rounded-2xl px-4 py-2.5 transition-colors cursor-pointer ${
                      isCurrent
                        ? 'bg-[#E3F4F0] dark:bg-[#19302B] text-[#0F5247] dark:text-[#C5ECE3] ring-1 ring-[#14635C]/25 dark:ring-[#78C6B7]/25'
                        : 'hover:bg-[#F5EFE6] dark:hover:bg-[#192623]'
                    }`}
                  >
                    {p}
                  </p>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
