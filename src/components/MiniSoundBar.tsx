import {Pause, Phone, Play, Square, Timer, Volume2, VolumeX} from 'lucide-react';
import {SOUND_TRACKS} from '../data/content';
import type {AudioPlaybackStatus} from '../lib/audioEngine';
import {getEitaaWebApp, triggerHaptic} from '../lib/eitaaSdk';
import {toPersianDigits} from '../lib/storage';
import type {SoundTrackId} from '../types';

interface MiniSoundBarProps {
  volumes: Record<SoundTrackId, number>;
  masterVolume: number;
  paused: boolean;
  muted: boolean;
  audioStatus: AudioPlaybackStatus;
  sleepMinutesLeft: number | null;
  onTogglePlayPause: () => void;
  onMasterVolumeChange: (val: number) => void;
  onToggleMute: () => void;
  onUnlockAudio: () => void;
  onStopAll: () => void;
  onOpenMixer: () => void;
}

export function MiniSoundBar({
  volumes,
  masterVolume,
  paused,
  muted,
  audioStatus,
  sleepMinutesLeft,
  onTogglePlayPause,
  onMasterVolumeChange,
  onToggleMute,
  onUnlockAudio,
  onStopAll,
  onOpenMixer,
}: MiniSoundBarProps) {
  const activeIds = (Object.keys(volumes) as SoundTrackId[]).filter((id) => volumes[id] > 0);
  if (activeIds.length === 0) return null;

  const wa = getEitaaWebApp();
  const canToggleSpeaker = typeof wa?.requestToggleSpeaker === 'function';
  const isSpeaker = wa?.isSpeakerOn !== false;
  const isActuallyPlaying = audioStatus === 'playing' && !paused && !muted;

  const label = activeIds
    .slice(0, 2)
    .map((id) => SOUND_TRACKS.find((t) => t.id === id)?.title)
    .filter(Boolean)
    .join(' · ');

  return (
    <div
      className="fixed bottom-[76px] md:bottom-5 inset-x-3 md:inset-x-auto md:left-6 z-30 flex justify-center md:justify-start pointer-events-none"
      style={{paddingBottom: 'var(--eitaa-safe-bottom, 0px)'}}
    >
      <div className="pointer-events-auto flex items-center gap-2.5 sm:gap-3 rounded-2xl border border-[#DFE6E1] dark:border-[#23332F] bg-white/95 dark:bg-[#141F1C]/95 backdrop-blur-md px-3 py-2 shadow-[0_10px_28px_-12px_rgba(20,33,31,0.3)] max-w-full">
        {/* Play / Pause primary button */}
        <button
          type="button"
          onClick={() => {
            triggerHaptic('light');
            if (audioStatus === 'blocked') onUnlockAudio();
            else onTogglePlayPause();
          }}
          aria-label={paused || audioStatus === 'blocked' ? 'پخش صدا' : 'توقف موقت صدا'}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0C1311] cursor-pointer hover:opacity-90 transition-opacity"
        >
          {paused || audioStatus === 'blocked' ? (
            <Play className="h-4.5 w-4.5 fill-current mr-0.5" />
          ) : (
            <Pause className="h-4.5 w-4.5 fill-current" />
          )}
        </button>

        {/* Track info + animated equalizer */}
        <button
          type="button"
          onClick={onOpenMixer}
          className="flex items-center gap-2 text-right min-w-0 cursor-pointer flex-1"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              {isActuallyPlaying && (
                <span className="inline-flex items-end gap-[2px] h-3 shrink-0" aria-hidden="true">
                  <span className="w-[2.5px] h-full rounded-full bg-[#14635C] dark:bg-[#78C6B7] animate-eq-1" />
                  <span className="w-[2.5px] h-full rounded-full bg-[#14635C] dark:bg-[#78C6B7] animate-eq-2" />
                  <span className="w-[2.5px] h-full rounded-full bg-[#14635C] dark:bg-[#78C6B7] animate-eq-3" />
                </span>
              )}
              <p className="text-xs font-bold text-[#17211F] dark:text-[#EEF2F0] truncate">
                {label}
                {activeIds.length > 2 ? ` +${toPersianDigits(activeIds.length - 2)}` : ''}
              </p>
            </div>
            <p className="text-[11px] text-[#6E7D79] dark:text-[#849690] tabular-nums flex items-center gap-1 mt-0.5">
              {audioStatus === 'blocked' ? (
                <span className="text-[#9E473C] dark:text-[#E1988E] font-semibold">
                  برای شروع صدا روی پخش بزن
                </span>
              ) : sleepMinutesLeft !== null ? (
                <>
                  <Timer className="h-3 w-3 shrink-0" />
                  <span>{toPersianDigits(sleepMinutesLeft)} دقیقه تا خاموشی</span>
                </>
              ) : paused ? (
                'متوقف‌شده · ادامه پخش'
              ) : muted ? (
                'بی‌صدا شده'
              ) : (
                `در حال پخش · ${toPersianDigits(Math.round(masterVolume * 100))}٪`
              )}
            </p>
          </div>
        </button>

        {/* Master volume slider (desktop/tablet) */}
        <div className="hidden sm:flex items-center gap-2 w-24 shrink-0 px-1">
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round((muted ? 0 : masterVolume) * 100)}
            onChange={(e) => onMasterVolumeChange(Number(e.target.value) / 100)}
            aria-label="صدای اصلی"
            className="sokoon-slider w-full"
          />
        </div>

        {/* Utility controls */}
        <div className="flex items-center gap-1 shrink-0 border-r border-[#DFE6E1] dark:border-[#23332F] pr-1.5">
          {canToggleSpeaker && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                wa?.requestToggleSpeaker?.();
              }}
              aria-label={isSpeaker ? 'تغییر خروجی صدا به گوشی' : 'تغییر خروجی صدا به بلندگو'}
              title={isSpeaker ? 'بلندگو فعال' : 'گوشی فعال'}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-[#14635C] dark:text-[#78C6B7] hover:bg-[#EBF0EC] dark:hover:bg-[#1B2925] cursor-pointer"
            >
              {isSpeaker ? <Volume2 className="h-4 w-4" /> : <Phone className="h-4 w-4" />}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              onToggleMute();
            }}
            aria-label={muted ? 'وصل کردن صدا' : 'بی‌صدا کردن'}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#52605C] dark:text-[#9EB0AA] hover:bg-[#EBF0EC] dark:hover:bg-[#1B2925] cursor-pointer"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => {
              triggerHaptic('soft');
              onStopAll();
            }}
            aria-label="توقف کامل پخش"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#9E473C] dark:text-[#E1988E] hover:bg-[#F6E8E5] dark:hover:bg-[#311F1C] cursor-pointer"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
          </button>
        </div>
      </div>
    </div>
  );
}
