import {useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowLeft,
  CloudRain,
  Coffee,
  Flame,
  Headphones,
  MoonStar,
  Pause,
  Phone,
  Play,
  Sliders,
  Sparkles,
  Square,
  Timer,
  TrainFront,
  Trees,
  Volume2,
  VolumeX,
  Waves,
  X,
} from 'lucide-react';
import {SOUND_PRESET_MIXES, SOUND_TRACKS} from '../data/content';
import type {AudioPlaybackStatus} from '../lib/audioEngine';
import {getEitaaWebApp, triggerHaptic} from '../lib/eitaaSdk';
import {toPersianDigits} from '../lib/storage';
import type {SoundTrackId} from '../types';

interface HeaderAudioControlProps {
  volumes: Record<SoundTrackId, number>;
  masterVolume: number;
  paused: boolean;
  muted: boolean;
  audioStatus: AudioPlaybackStatus;
  sleepMinutesLeft: number | null;
  onVolumeChange: (id: SoundTrackId, val: number) => void;
  onMasterVolumeChange: (val: number) => void;
  onTogglePlayPause: () => void;
  onToggleMute: () => void;
  onUnlockAudio: () => void;
  onApplyMix: (volumes: Partial<Record<SoundTrackId, number>>) => void;
  onStopAll: () => void;
  onSetSleepTimer: (minutes: number | null) => void;
  onOpenFullMixer: () => void;
}

const TRACK_ICONS: Record<SoundTrackId, typeof CloudRain> = {
  rain: CloudRain,
  forest: Trees,
  desert: MoonStar,
  samovar: Flame,
  fire: Flame,
  sea: Waves,
  cafe: Coffee,
  metro: TrainFront,
};

const SLEEP_PRESETS: Array<{minutes: number | null; label: string}> = [
  {minutes: null, label: 'خاموش'},
  {minutes: 15, label: '۱۵ دق'},
  {minutes: 30, label: '۳۰ دق'},
  {minutes: 45, label: '۴۵ دق'},
  {minutes: 60, label: '۶۰ دق'},
];

export function HeaderAudioControl({
  volumes,
  masterVolume,
  paused,
  muted,
  audioStatus,
  sleepMinutesLeft,
  onVolumeChange,
  onMasterVolumeChange,
  onTogglePlayPause,
  onToggleMute,
  onUnlockAudio,
  onApplyMix,
  onStopAll,
  onSetSleepTimer,
  onOpenFullMixer,
}: HeaderAudioControlProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const activeIds = useMemo(
    () => (Object.keys(volumes) as SoundTrackId[]).filter((id) => (volumes[id] || 0) > 0),
    [volumes],
  );
  const hasActive = activeIds.length > 0;
  const isActuallyPlaying = hasActive && audioStatus === 'playing' && !paused && !muted;
  const isBlocked = audioStatus === 'blocked';

  const activePresetId = useMemo(() => {
    if (!hasActive) return null;
    for (const preset of SOUND_PRESET_MIXES) {
      const presetKeys = (Object.keys(preset.volumes) as SoundTrackId[]).filter(
        (k) => (preset.volumes[k] || 0) > 0,
      );
      if (presetKeys.length !== activeIds.length) continue;
      const matches = presetKeys.every(
        (k) => Math.abs((volumes[k] || 0) - (preset.volumes[k] || 0)) < 0.06,
      );
      if (matches) return preset.id;
    }
    return null;
  }, [activeIds, hasActive, volumes]);

  const activeSummary = useMemo(() => {
    if (!hasActive) return 'هیچ صدایی فعال نیست';
    const names = activeIds
      .slice(0, 2)
      .map((id) => SOUND_TRACKS.find((t) => t.id === id)?.title)
      .filter(Boolean)
      .join(' · ');
    return activeIds.length > 2 ? `${names} +${toPersianDigits(activeIds.length - 2)}` : names;
  }, [activeIds, hasActive]);

  const wa = getEitaaWebApp();
  const canToggleSpeaker = typeof wa?.requestToggleSpeaker === 'function';
  const isSpeaker = wa?.isSpeakerOn !== false;

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onPointerDown = (e: PointerEvent) => {
      if (!containerRef.current) return;
      if (!containerRef.current.contains(e.target as Node)) {
        // Ignore clicks on backdrop handled separately; mobile sheet lives inside containerRef
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [open]);

  const handlePrimaryPlay = () => {
    triggerHaptic('light');
    if (isBlocked) {
      onUnlockAudio();
      return;
    }
    if (!hasActive) {
      onApplyMix(SOUND_PRESET_MIXES[0].volumes);
      return;
    }
    onTogglePlayPause();
  };

  const handleToggleTrack = (id: SoundTrackId) => {
    triggerHaptic('light');
    const cur = volumes[id] || 0;
    onVolumeChange(id, cur > 0 ? 0 : 0.55);
  };

  return (
    <div ref={containerRef} className="relative shrink-0">
      {/* Strictly icon-only trigger: no visible text, no hover styles, no title tooltip */}
      <button
        type="button"
        onClick={() => {
          triggerHaptic('light');
          setOpen((prev) => !prev);
        }}
        aria-label="پخش صوت و تنظیمات صدا"
        aria-expanded={open}
        aria-haspopup="dialog"
        className={`relative flex h-10 w-10 items-center justify-center rounded-xl border shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14534A] ${
          open
            ? 'bg-[#0E3C35] dark:bg-[#8FD2C4] border-transparent text-white dark:text-[#0C1311]'
            : isActuallyPlaying
              ? 'bg-[#14635C] dark:bg-[#78C6B7] border-transparent text-white dark:text-[#0C1311]'
              : hasActive
                ? 'bg-[#E2F1EE] dark:bg-[#1B332E] border-[#14635C]/30 dark:border-[#78C6B7]/35 text-[#14534A] dark:text-[#78C6B7]'
                : 'bg-white dark:bg-[#141F1C] border-[#DFE6E1] dark:border-[#23332F] text-[#14534A] dark:text-[#75C2B2]'
        }`}
      >
        {isActuallyPlaying ? (
          <span className="inline-flex items-end gap-[2.5px] h-4" aria-hidden="true">
            <span className="w-[2.5px] h-full rounded-full bg-current animate-eq-1" />
            <span className="w-[2.5px] h-full rounded-full bg-current animate-eq-2" />
            <span className="w-[2.5px] h-full rounded-full bg-current animate-eq-3" />
          </span>
        ) : muted && hasActive ? (
          <VolumeX className="h-[18px] w-[18px]" strokeWidth={2} />
        ) : (
          <Headphones className="h-[18px] w-[18px]" strokeWidth={2} />
        )}

        {(isBlocked || sleepMinutesLeft !== null || (hasActive && paused && !muted)) && (
          <span
            aria-hidden="true"
            className={`absolute top-1.5 right-1.5 h-2 w-2 rounded-full ring-2 ring-[#FAF6F0] dark:ring-[#101716] ${
              isBlocked
                ? 'bg-[#C94A3F]'
                : sleepMinutesLeft !== null
                  ? 'bg-[#D99B38]'
                  : 'bg-[#14635C] dark:bg-[#78C6B7]'
            }`}
          />
        )}
      </button>

      {open && (
        <>
          {/* Soft backdrop for mobile sheet */}
          <div
            aria-hidden="true"
            onClick={() => setOpen(false)}
            className="sm:hidden fixed inset-0 z-[65] bg-[#0B1412]/45 backdrop-blur-[2px]"
          />

          {/* Audio Studio panel: anchored popover on desktop, bottom sheet on mobile */}
          <div
            role="dialog"
            aria-modal="false"
            aria-label="پخش صوت و تنظیمات صدا"
            dir="rtl"
            className="fixed sm:absolute inset-x-0 bottom-0 sm:inset-x-auto sm:bottom-auto sm:left-0 sm:top-[calc(100%+10px)] z-[70] w-full sm:w-[392px] max-h-[86vh] sm:max-h-[82vh] flex flex-col rounded-t-[28px] sm:rounded-3xl border border-[#DFD6C7] dark:border-[#273934] bg-[#FCF9F4] dark:bg-[#121D1A] shadow-[0_24px_64px_-18px_rgba(12,26,23,0.42)] overflow-hidden pb-safe animate-enter"
          >
            {/* Mobile drag handle */}
            <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0">
              <span className="h-1 w-10 rounded-full bg-[#CFC5B4] dark:bg-[#31453F]" />
            </div>

            {/* Header */}
            <div className="flex items-center justify-between gap-3 px-4 sm:px-5 pt-2.5 sm:pt-4 pb-3 border-b border-[#EAE2D6] dark:border-[#22322E] shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#E2F1EE] dark:bg-[#1B332E] text-[#14635C] dark:text-[#78C6B7]">
                  <Sliders className="h-[18px] w-[18px]" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-extrabold text-[#1E1B16] dark:text-[#F4EFE6] truncate">
                    پخش صوت و تنظیمات
                  </h2>
                  <p className="text-[11px] text-[#6B6255] dark:text-[#96ABA5] tabular-nums truncate">
                    {sleepMinutesLeft !== null
                      ? `تایمر خواب فعال · ${toPersianDigits(sleepMinutesLeft)} دقیقه مانده`
                      : hasActive
                        ? `${toPersianDigits(activeIds.length)} کانال فعال`
                        : 'ترکیب دلخواه صداهای آرامش'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="بستن تنظیمات صدا"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F2EBE0] dark:bg-[#1C2A26] text-[#4C4438] dark:text-[#C4D3CE] cursor-pointer"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            {/* Scrollable studio content */}
            <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-5">
              {/* Blocked audio recovery */}
              {isBlocked && (
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#C94A3F]/30 bg-[#FCECE9] dark:bg-[#311F1C] px-3.5 py-2.5">
                  <p className="text-xs font-semibold text-[#9E382E] dark:text-[#EEAEA4]">
                    مرورگر پخش صدا را متوقف کرده است
                  </p>
                  <button
                    type="button"
                    onClick={handlePrimaryPlay}
                    className="min-h-[36px] shrink-0 rounded-xl bg-[#B84237] px-3 text-[11px] font-bold text-white cursor-pointer"
                  >
                    شروع پخش
                  </button>
                </div>
              )}

              {/* Now Playing Deck + Master Volume */}
              <div className="rounded-2xl border border-[#DCE7E3] dark:border-[#243934] bg-gradient-to-br from-[#EAF3F0] via-[#F4F8F6] to-[#FAF4EA] dark:from-[#172824] dark:via-[#152320] dark:to-[#1C221F] p-4 space-y-3.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      {isActuallyPlaying ? (
                        <span className="inline-flex items-end gap-[2px] h-3.5 shrink-0" aria-hidden="true">
                          <span className="w-[2.5px] h-full rounded-full bg-[#14635C] dark:bg-[#78C6B7] animate-eq-1" />
                          <span className="w-[2.5px] h-full rounded-full bg-[#14635C] dark:bg-[#78C6B7] animate-eq-2" />
                          <span className="w-[2.5px] h-full rounded-full bg-[#14635C] dark:bg-[#78C6B7] animate-eq-3" />
                        </span>
                      ) : (
                        <Sparkles className="h-3.5 w-3.5 text-[#9E6A1C] dark:text-[#E3BE7A] shrink-0" />
                      )}
                      <span className="text-[11px] font-bold text-[#14635C] dark:text-[#78C6B7]">
                        {isActuallyPlaying
                          ? 'در حال پخش زنده'
                          : muted && hasActive
                            ? 'بی‌صدا شده'
                            : paused && hasActive
                              ? 'متوقف موقت'
                              : 'آماده پخش'}
                      </span>
                    </div>
                    <p className="text-sm font-extrabold text-[#1E1B16] dark:text-[#F4EFE6] mt-1 truncate">
                      {activeSummary}
                    </p>
                  </div>

                  {/* Primary playback controls */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={handlePrimaryPlay}
                      aria-label={!hasActive || paused || isBlocked ? 'شروع پخش' : 'توقف موقت'}
                      className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0C1311] shadow-sm cursor-pointer"
                    >
                      {!hasActive || paused || isBlocked ? (
                        <Play className="h-5 w-5 fill-current mr-0.5" />
                      ) : (
                        <Pause className="h-5 w-5 fill-current" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        onToggleMute();
                      }}
                      aria-label={muted ? 'وصل صدا' : 'بی‌صدا'}
                      className={`flex h-11 w-11 items-center justify-center rounded-2xl border cursor-pointer ${
                        muted
                          ? 'bg-[#FCECE9] dark:bg-[#311F1C] border-[#B84237]/30 text-[#9E382E] dark:text-[#E8A095]'
                          : 'bg-white/90 dark:bg-[#101A17] border-[#D8E2DE] dark:border-[#273B36] text-[#14534A] dark:text-[#78C6B7]'
                      }`}
                    >
                      {muted ? <VolumeX className="h-4.5 w-4.5" /> : <Volume2 className="h-4.5 w-4.5" />}
                    </button>

                    {canToggleSpeaker && (
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          wa?.requestToggleSpeaker?.();
                        }}
                        aria-label={isSpeaker ? 'خروجی گوشی' : 'خروجی بلندگو'}
                        className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#D8E2DE] dark:border-[#273B36] bg-white/90 dark:bg-[#101A17] text-[#14534A] dark:text-[#78C6B7] cursor-pointer"
                      >
                        {isSpeaker ? <Volume2 className="h-4.5 w-4.5" /> : <Phone className="h-4.5 w-4.5" />}
                      </button>
                    )}

                    {hasActive && (
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('soft');
                          onStopAll();
                        }}
                        aria-label="توقف کامل همه صداها"
                        className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#B84237]/25 bg-[#FCECE9]/90 dark:bg-[#311F1C] text-[#9E382E] dark:text-[#E8A095] cursor-pointer"
                      >
                        <Square className="h-3.5 w-3.5 fill-current" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Master volume slider */}
                <div className="space-y-1.5 pt-2 border-t border-[#DCE7E3]/80 dark:border-[#243934]">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#3C4B47] dark:text-[#B9CBC5]">
                      شدت صدای اصلی
                    </span>
                    <span className="font-extrabold text-[#14635C] dark:text-[#78C6B7] tabular-nums">
                      {toPersianDigits(Math.round((muted ? 0 : masterVolume) * 100))}٪
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round((muted ? 0 : masterVolume) * 100)}
                    onChange={(e) => onMasterVolumeChange(Number(e.target.value) / 100)}
                    aria-label="شدت صدای اصلی"
                    className="sokoon-slider w-full"
                  />
                </div>
              </div>

              {/* Quick preset mixes */}
              <div className="space-y-2.5">
                <p className="text-xs font-extrabold text-[#4A4236] dark:text-[#C5D3CE]">
                  ترکیب‌های آماده آرامش
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {SOUND_PRESET_MIXES.map((mix) => {
                    const active = activePresetId === mix.id;
                    return (
                      <button
                        key={mix.id}
                        type="button"
                        onClick={() => {
                          triggerHaptic('select');
                          onApplyMix(mix.volumes);
                        }}
                        className={`min-h-[44px] rounded-2xl px-3 py-2 text-xs font-bold border text-right cursor-pointer flex items-center justify-between gap-2 ${
                          active
                            ? 'bg-[#14635C] dark:bg-[#78C6B7] border-transparent text-white dark:text-[#0C1311]'
                            : 'bg-[#F5EFE6] dark:bg-[#192623] border-[#E4DACA] dark:border-[#243631] text-[#352F26] dark:text-[#DCE6E2]'
                        }`}
                      >
                        <span className="truncate">{mix.label}</span>
                        <span
                          aria-hidden="true"
                          className={`h-2 w-2 rounded-full shrink-0 ${
                            active
                              ? 'bg-white dark:bg-[#0C1311]'
                              : 'bg-[#14635C]/30 dark:bg-[#78C6B7]/35'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Sleep timer */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-extrabold text-[#4A4236] dark:text-[#C5D3CE] flex items-center gap-1.5">
                    <Timer className="h-3.5 w-3.5 text-[#9E6A1C] dark:text-[#E3BE7A]" />
                    <span>تایمر خواب خودکار</span>
                  </p>
                  {sleepMinutesLeft !== null && (
                    <span className="text-[11px] font-bold text-[#9E6A1C] dark:text-[#E3BE7A] tabular-nums">
                      {toPersianDigits(sleepMinutesLeft)} دقیقه باقی‌مانده
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {SLEEP_PRESETS.map((preset) => {
                    const isSelected =
                      preset.minutes === null
                        ? sleepMinutesLeft === null
                        : sleepMinutesLeft === preset.minutes;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          onSetSleepTimer(preset.minutes);
                        }}
                        className={`min-h-[40px] rounded-xl text-[11px] font-bold border cursor-pointer tabular-nums ${
                          isSelected
                            ? 'bg-[#9E6A1C] dark:bg-[#E3BE7A] border-transparent text-white dark:text-[#1D160B]'
                            : 'bg-[#F5EFE6] dark:bg-[#192623] border-[#E4DACA] dark:border-[#243631] text-[#4E4538] dark:text-[#C3D1CC]'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Full 8-track mixer */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-extrabold text-[#4A4236] dark:text-[#C5D3CE]">
                    میکسر کانال‌های صوتی
                  </p>
                  {hasActive && (
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('soft');
                        onStopAll();
                      }}
                      className="text-[11px] font-bold text-[#B84237] dark:text-[#E8A095] cursor-pointer"
                    >
                      خاموش کردن همه
                    </button>
                  )}
                </div>

                <div className="space-y-2">
                  {SOUND_TRACKS.map((track) => {
                    const Icon = TRACK_ICONS[track.id];
                    const value = volumes[track.id] || 0;
                    const pct = Math.round(value * 100);
                    const isOn = value > 0;
                    return (
                      <div
                        key={track.id}
                        className={`rounded-2xl border p-2.5 transition-colors ${
                          isOn
                            ? 'bg-[#EAF3F0] dark:bg-[#182B26] border-[#14635C]/30 dark:border-[#78C6B7]/35'
                            : 'bg-white/80 dark:bg-[#16221F] border-[#E8E0D4] dark:border-[#22322E]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => handleToggleTrack(track.id)}
                            aria-label={`${isOn ? 'قطع' : 'پخش'} ${track.title}`}
                            aria-pressed={isOn}
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl cursor-pointer ${
                              isOn
                                ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0C1311]'
                                : 'bg-[#F2EBE0] dark:bg-[#202F2B] text-[#5C5347] dark:text-[#9BB0AA]'
                            }`}
                          >
                            <Icon className="h-4 w-4" />
                          </button>

                          <div className="flex-1 min-w-0 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => handleToggleTrack(track.id)}
                                className="text-xs font-bold text-[#221F1A] dark:text-[#F4EFE6] truncate text-right cursor-pointer"
                              >
                                {track.title}
                              </button>
                              <span
                                className={`text-[11px] font-bold tabular-nums shrink-0 ${
                                  isOn
                                    ? 'text-[#14635C] dark:text-[#78C6B7]'
                                    : 'text-[#8A8070] dark:text-[#6F827C]'
                                }`}
                              >
                                {toPersianDigits(pct)}٪
                              </span>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={100}
                              value={pct}
                              onChange={(e) => onVolumeChange(track.id, Number(e.target.value) / 100)}
                              aria-label={`شدت صدای ${track.title}`}
                              className="sokoon-slider w-full"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Footer shortcut to full Sound Mixer view */}
            <div className="px-4 sm:px-5 py-3 border-t border-[#EAE2D6] dark:border-[#22322E] bg-[#FAF6F0]/95 dark:bg-[#101917] shrink-0">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('select');
                  setOpen(false);
                  onOpenFullMixer();
                }}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1311] text-xs font-bold cursor-pointer"
              >
                <span>باز کردن صفحه کامل صدای طبیعت</span>
                <ArrowLeft className="h-4 w-4" />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
