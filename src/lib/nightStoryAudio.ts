import type {NightMusicPreset} from '../data/nightStories';

export type NarrationMode = 'voice' | 'music-paced';

export interface StoryPlaybackCallbacks {
  onParagraphChange: (index: number) => void;
  onProgress: (elapsedSec: number, totalSec: number) => void;
  onModeChange: (mode: NarrationMode) => void;
  onEnd: () => void;
}

const PRESET_SCALES: Record<NightMusicPreset, number[]> = {
  // Frequencies in Hz (warm pentatonic lullaby palettes)
  lullaby: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25], // C major pentatonic
  starlight: [220.0, 261.63, 293.66, 329.63, 392.0, 440.0], // A minor pentatonic
  water: [246.94, 293.66, 329.63, 369.99, 440.0, 493.88], // B minor / serene river
  warm: [196.0, 220.0, 246.94, 293.66, 329.63, 392.0], // G major warm evening
  breeze: [261.63, 329.63, 392.0, 493.88, 523.25], // airy open intervals
  soft: [174.61, 220.0, 261.63, 293.66, 349.23, 392.0], // F warm deep calm
};

class NightStoryAudioEngine {
  private ctx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private padOscA: OscillatorNode | null = null;
  private padOscB: OscillatorNode | null = null;
  private noteTimer: number | null = null;
  private musicActive = false;
  private musicVolume = 0.45;
  private musicPreset: NightMusicPreset = 'lullaby';
  private noteStep = 0;

  // Story narration state
  private paragraphs: string[] = [];
  private paraIdx = 0;
  private rate = 0.9;
  private useVoice = true;
  private active = false;
  private paused = false;
  private mode: NarrationMode = 'music-paced';
  private callbacks: StoryPlaybackCallbacks | null = null;
  private advanceTimer: number | null = null;
  private progressTimer: number | null = null;
  private totalDurationSec = 60;
  private elapsedSec = 0;
  private lastTickMs = 0;
  private paraElapsedMs = 0;
  private paraTargetMs = 8000;
  private cachedPersianVoice: SpeechSynthesisVoice | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public getPersianVoice(): SpeechSynthesisVoice | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    try {
      const voices = window.speechSynthesis.getVoices();
      const hit =
        voices.find(
          (v) =>
            v.lang.toLowerCase().startsWith('fa') ||
            v.name.toLowerCase().includes('persian') ||
            v.name.toLowerCase().includes('farsi'),
        ) || null;
      this.cachedPersianVoice = hit;
      return hit;
    } catch {
      return this.cachedPersianVoice;
    }
  }

  public hasPersianVoice(): boolean {
    return Boolean(this.getPersianVoice());
  }

  public setMusicVolume(vol: number): void {
    this.musicVolume = Math.max(0, Math.min(1, vol));
    if (this.musicGain && this.ctx && this.musicActive) {
      const target = Math.max(0.0001, this.musicVolume * 0.22);
      this.musicGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.musicGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.12);
    }
  }

  public startLullaby(preset: NightMusicPreset, volume?: number): void {
    this.musicPreset = preset;
    if (typeof volume === 'number') this.musicVolume = Math.max(0, Math.min(1, volume));
    this.stopLullaby();

    const ctx = this.ensureContext();
    if (!ctx) return;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(
      Math.max(0.0002, this.musicVolume * 0.22),
      ctx.currentTime + 1.2,
    );

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(980, ctx.currentTime);
    filter.Q.setValueAtTime(0.7, ctx.currentTime);

    filter.connect(gain);
    gain.connect(ctx.destination);

    const scale = PRESET_SCALES[preset] || PRESET_SCALES.lullaby;
    const baseFreq = scale[0] * 0.5;

    // Gentle warm harmonic breathing pad
    const oscA = ctx.createOscillator();
    oscA.type = 'sine';
    oscA.frequency.setValueAtTime(baseFreq, ctx.currentTime);
    const padGainA = ctx.createGain();
    padGainA.gain.setValueAtTime(0.32, ctx.currentTime);
    oscA.connect(padGainA);
    padGainA.connect(filter);

    const oscB = ctx.createOscillator();
    oscB.type = 'triangle';
    oscB.frequency.setValueAtTime(baseFreq * 1.5, ctx.currentTime); // warm fifth
    const padGainB = ctx.createGain();
    padGainB.gain.setValueAtTime(0.11, ctx.currentTime);
    oscB.connect(padGainB);
    padGainB.connect(filter);

    oscA.start();
    oscB.start();

    this.musicGain = gain;
    this.padOscA = oscA;
    this.padOscB = oscB;
    this.musicActive = true;
    this.noteStep = 0;

    // Soft music-box / harp melody pattern
    const scheduleNextNote = () => {
      if (!this.musicActive || !this.ctx || !this.musicGain) return;
      const now = this.ctx.currentTime;
      const pattern = [0, 2, 4, 3, 1, 3, 2, 0, 5, 4, 2, 1];
      const noteFreq = scale[pattern[this.noteStep % pattern.length] % scale.length];
      this.noteStep += 1;

      const noteOsc = this.ctx.createOscillator();
      const noteEnv = this.ctx.createGain();
      noteOsc.type = 'sine';
      noteOsc.frequency.setValueAtTime(noteFreq, now);

      noteEnv.gain.setValueAtTime(0.0001, now);
      noteEnv.gain.exponentialRampToValueAtTime(0.45, now + 0.08);
      noteEnv.gain.exponentialRampToValueAtTime(0.0001, now + 3.4);

      noteOsc.connect(noteEnv);
      noteEnv.connect(this.musicGain);
      noteOsc.start(now);
      noteOsc.stop(now + 3.6);

      // Gentle occasional low octave pulse for deeper calm
      if (this.noteStep % 4 === 1) {
        const bellOsc = this.ctx.createOscillator();
        const bellEnv = this.ctx.createGain();
        bellOsc.type = 'triangle';
        bellOsc.frequency.setValueAtTime(noteFreq * 0.5, now);
        bellEnv.gain.setValueAtTime(0.0001, now);
        bellEnv.gain.exponentialRampToValueAtTime(0.18, now + 0.14);
        bellEnv.gain.exponentialRampToValueAtTime(0.0001, now + 4.2);
        bellOsc.connect(bellEnv);
        bellEnv.connect(this.musicGain);
        bellOsc.start(now);
        bellOsc.stop(now + 4.4);
      }

      const delayMs = preset === 'lullaby' ? 2400 : preset === 'water' ? 2100 : 2800;
      this.noteTimer = window.setTimeout(scheduleNextNote, delayMs + Math.random() * 550);
    };

    scheduleNextNote();
  }

  public stopLullaby(): void {
    this.musicActive = false;
    if (this.noteTimer !== null) {
      window.clearTimeout(this.noteTimer);
      this.noteTimer = null;
    }
    const oscA = this.padOscA;
    const oscB = this.padOscB;
    const gain = this.musicGain;
    this.padOscA = null;
    this.padOscB = null;
    this.musicGain = null;

    if (gain && this.ctx) {
      const now = this.ctx.currentTime;
      try {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
      } catch {
        // ignore audio state race
      }
      window.setTimeout(() => {
        try {
          oscA?.stop();
          oscB?.stop();
          oscA?.disconnect();
          oscB?.disconnect();
          gain.disconnect();
        } catch {
          // ignore
        }
      }, 500);
    }
  }

  public playTransitionChime(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const scale = PRESET_SCALES[this.musicPreset] || PRESET_SCALES.lullaby;
    const freq = scale[Math.min(2, scale.length - 1)];
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.02, this.musicVolume * 0.14), now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.8);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 1.9);
  }

  private estimateParagraphMs(text: string): number {
    const words = text.trim().split(/\s+/).filter(Boolean).length;
    // Calm bedside reading speed ~110 words/min scaled by user rate
    const baseMs = Math.max(5500, Math.round((words / 110) * 60_000));
    return Math.round(baseMs / Math.max(0.55, this.rate));
  }

  private computeTotalSec(paragraphs: string[]): number {
    return Math.max(
      10,
      Math.round(paragraphs.reduce((acc, p) => acc + this.estimateParagraphMs(p), 0) / 1000),
    );
  }

  private computeElapsedBefore(index: number): number {
    let ms = 0;
    for (let i = 0; i < Math.min(index, this.paragraphs.length); i += 1) {
      ms += this.estimateParagraphMs(this.paragraphs[i]);
    }
    return ms / 1000;
  }

  private clearTimers(): void {
    if (this.advanceTimer !== null) {
      window.clearTimeout(this.advanceTimer);
      this.advanceTimer = null;
    }
    if (this.progressTimer !== null) {
      window.clearInterval(this.progressTimer);
      this.progressTimer = null;
    }
  }

  private cancelSpeech(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }

  public startStory(options: {
    paragraphs: string[];
    startIndex: number;
    rate: number;
    musicPreset: NightMusicPreset;
    musicEnabled: boolean;
    musicVolume: number;
    useVoice: boolean;
    callbacks: StoryPlaybackCallbacks;
  }): void {
    this.stopStory();
    this.paragraphs = options.paragraphs.filter((p) => p.trim().length > 0);
    if (this.paragraphs.length === 0) return;

    this.paraIdx = Math.max(0, Math.min(this.paragraphs.length - 1, options.startIndex));
    this.rate = options.rate;
    this.useVoice = options.useVoice;
    this.musicPreset = options.musicPreset;
    this.musicVolume = options.musicVolume;
    this.callbacks = options.callbacks;
    this.active = true;
    this.paused = false;
    this.totalDurationSec = this.computeTotalSec(this.paragraphs);
    this.elapsedSec = this.computeElapsedBefore(this.paraIdx);

    if (options.musicEnabled) {
      this.startLullaby(options.musicPreset, options.musicVolume);
    }

    const persianVoice = this.useVoice ? this.getPersianVoice() : null;
    this.mode = persianVoice ? 'voice' : 'music-paced';
    this.callbacks.onModeChange(this.mode);

    this.startProgressTicker();
    this.playCurrentParagraph();
  }

  private startProgressTicker(): void {
    this.lastTickMs = Date.now();
    if (this.progressTimer !== null) window.clearInterval(this.progressTimer);
    this.progressTimer = window.setInterval(() => {
      if (!this.active || this.paused) {
        this.lastTickMs = Date.now();
        return;
      }
      const now = Date.now();
      const dt = (now - this.lastTickMs) / 1000;
      this.lastTickMs = now;
      this.elapsedSec = Math.min(this.totalDurationSec, this.elapsedSec + dt);
      this.callbacks?.onProgress(this.elapsedSec, this.totalDurationSec);
    }, 250);
  }

  private playCurrentParagraph(): void {
    if (!this.active || this.paused) return;
    if (this.paraIdx >= this.paragraphs.length) {
      this.finishStory();
      return;
    }

    const text = this.paragraphs[this.paraIdx];
    this.callbacks?.onParagraphChange(this.paraIdx);
    this.paraTargetMs = this.estimateParagraphMs(text);
    this.paraElapsedMs = 0;

    if (this.mode === 'voice') {
      const voice = this.getPersianVoice();
      if (!voice || typeof window === 'undefined' || !('speechSynthesis' in window)) {
        this.mode = 'music-paced';
        this.callbacks?.onModeChange('music-paced');
      } else {
        this.cancelSpeech();
        try {
          const utter = new SpeechSynthesisUtterance(text);
          utter.lang = 'fa-IR';
          utter.voice = voice;
          utter.rate = this.rate;
          utter.pitch = 0.94;
          utter.onend = () => {
            if (!this.active || this.paused) return;
            this.paraIdx += 1;
            this.advanceTimer = window.setTimeout(() => this.playCurrentParagraph(), 550);
          };
          utter.onerror = () => {
            if (!this.active || this.paused) return;
            // Seamlessly fall back to timed lullaby narration instead of going silent
            this.mode = 'music-paced';
            this.callbacks?.onModeChange('music-paced');
            this.scheduleTimedAdvance(this.paraTargetMs);
          };
          window.speechSynthesis.speak(utter);
          return;
        } catch {
          this.mode = 'music-paced';
          this.callbacks?.onModeChange('music-paced');
        }
      }
    }

    // Music-paced rhythmic story mode (100% reliable on every browser/device)
    this.playTransitionChime();
    this.scheduleTimedAdvance(this.paraTargetMs);
  }

  private scheduleTimedAdvance(waitMs: number): void {
    if (this.advanceTimer !== null) window.clearTimeout(this.advanceTimer);
    const startedAt = Date.now();
    this.advanceTimer = window.setTimeout(() => {
      if (!this.active || this.paused) {
        this.paraElapsedMs += Date.now() - startedAt;
        return;
      }
      this.paraIdx += 1;
      this.paraElapsedMs = 0;
      this.elapsedSec = Math.min(this.totalDurationSec, this.computeElapsedBefore(this.paraIdx));
      this.callbacks?.onProgress(this.elapsedSec, this.totalDurationSec);
      this.playCurrentParagraph();
    }, Math.max(400, waitMs));
  }

  public pause(): void {
    if (!this.active || this.paused) return;
    this.paused = true;
    this.clearTimers();
    if (this.mode === 'voice') {
      try {
        window.speechSynthesis.pause();
      } catch {
        this.cancelSpeech();
      }
    }
    if (this.musicGain && this.ctx && this.musicActive) {
      this.musicGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.2);
    }
  }

  public resume(): void {
    if (!this.active || !this.paused) return;
    this.paused = false;
    this.lastTickMs = Date.now();
    this.startProgressTicker();

    if (this.musicGain && this.ctx && this.musicActive) {
      this.musicGain.gain.setTargetAtTime(
        Math.max(0.0002, this.musicVolume * 0.22),
        this.ctx.currentTime,
        0.3,
      );
    }

    if (this.mode === 'voice') {
      try {
        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
          return;
        }
      } catch {
        // fallback below
      }
      this.playCurrentParagraph();
      return;
    }

    this.scheduleTimedAdvance(Math.max(1200, this.paraTargetMs - this.paraElapsedMs));
  }

  public jumpToParagraph(index: number): void {
    if (!this.active) return;
    this.clearTimers();
    this.cancelSpeech();
    this.paraIdx = Math.max(0, Math.min(this.paragraphs.length - 1, index));
    this.elapsedSec = this.computeElapsedBefore(this.paraIdx);
    this.callbacks?.onProgress(this.elapsedSec, this.totalDurationSec);
    if (!this.paused) {
      this.startProgressTicker();
      this.playCurrentParagraph();
    } else {
      this.callbacks?.onParagraphChange(this.paraIdx);
    }
  }

  public setRate(newRate: number): void {
    this.rate = newRate;
    if (!this.active) return;
    this.totalDurationSec = this.computeTotalSec(this.paragraphs);
    this.elapsedSec = this.computeElapsedBefore(this.paraIdx);
    this.callbacks?.onProgress(this.elapsedSec, this.totalDurationSec);
    if (!this.paused) {
      this.clearTimers();
      this.cancelSpeech();
      this.startProgressTicker();
      this.playCurrentParagraph();
    }
  }

  public toggleMusic(enabled: boolean, preset: NightMusicPreset, volume: number): void {
    this.musicPreset = preset;
    this.musicVolume = volume;
    if (enabled && (!this.paused || !this.active)) {
      if (!this.musicActive) this.startLullaby(preset, volume);
      else this.setMusicVolume(volume);
    } else if (!enabled) {
      this.stopLullaby();
    }
  }

  public setVoiceEnabled(enabled: boolean): void {
    this.useVoice = enabled;
    if (!this.active) return;
    const persianVoice = enabled ? this.getPersianVoice() : null;
    const nextMode: NarrationMode = persianVoice ? 'voice' : 'music-paced';
    if (nextMode !== this.mode) {
      this.clearTimers();
      this.cancelSpeech();
      this.mode = nextMode;
      this.callbacks?.onModeChange(this.mode);
      if (!this.paused) {
        this.startProgressTicker();
        this.playCurrentParagraph();
      }
    }
  }

  private finishStory(): void {
    this.clearTimers();
    this.cancelSpeech();
    this.active = false;
    this.paused = false;
    this.stopLullaby();
    this.callbacks?.onProgress(this.totalDurationSec, this.totalDurationSec);
    this.callbacks?.onEnd();
  }

  public stopStory(): void {
    this.active = false;
    this.paused = false;
    this.clearTimers();
    this.cancelSpeech();
    this.stopLullaby();
  }
}

export const nightStoryAudio = new NightStoryAudioEngine();
