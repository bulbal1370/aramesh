import type {SoundTrackId} from '../types';

export type AudioPlaybackStatus = 'idle' | 'playing' | 'paused' | 'blocked';

interface WebAudioTrackNode {
  gain: GainNode;
  cleanup: () => void;
  stopTimer: number | null;
}

interface HtmlAudioTrack {
  el: HTMLAudioElement;
  objectUrl: string;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function encodeWavStereo(left: Float32Array, right: Float32Array, sampleRate: number): Blob {
  const numFrames = left.length;
  const numChannels = 2;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = numFrames * blockAlign;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    const l = Math.max(-1, Math.min(1, left[i]));
    const r = Math.max(-1, Math.min(1, right[i]));
    view.setInt16(offset, l < 0 ? l * 0x8000 : l * 0x7fff, true);
    view.setInt16(offset + 2, r < 0 ? r * 0x8000 : r * 0x7fff, true);
    offset += 4;
  }

  return new Blob([buffer], {type: 'audio/wav'});
}

// Fast deterministic PRNG for rich organic textures
function createRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Seamless crossfade between loop tail and head so loops never click
function applySeamlessCrossfade(buf: Float32Array, fadeSamples: number): void {
  const n = buf.length;
  for (let i = 0; i < fadeSamples; i++) {
    const t = i / fadeSamples;
    const wIn = Math.sin(t * Math.PI * 0.5);
    const wOut = Math.cos(t * Math.PI * 0.5);
    const head = buf[i];
    const tail = buf[n - fadeSamples + i];
    buf[i] = head * wIn + tail * wOut;
  }
}

function addBlip(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number,
  startSec: number,
  durSec: number,
  freqStart: number,
  freqEnd: number,
  amp: number,
  pan: number,
  harmonic = 0,
): void {
  const start = Math.floor(startSec * sampleRate);
  const len = Math.floor(durSec * sampleRate);
  const n = left.length;
  const gL = Math.cos(((pan + 1) * Math.PI) / 4);
  const gR = Math.sin(((pan + 1) * Math.PI) / 4);
  let phase = 0;
  for (let k = 0; k < len; k++) {
    const idx = (start + k) % n;
    const u = k / len;
    const env = Math.min(1, u * 18) * Math.pow(1 - u, 2.2);
    const freq = freqStart + (freqEnd - freqStart) * u;
    phase += (2 * Math.PI * freq) / sampleRate;
    const val = (Math.sin(phase) + harmonic * Math.sin(phase * 2.02)) * env * amp;
    left[idx] += val * gL;
    right[idx] += val * gR;
  }
}

function addNoiseBurst(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number,
  startSec: number,
  durSec: number,
  amp: number,
  pan: number,
  rng: () => number,
  sharpness = 3.2,
  toneFreq = 1800,
): void {
  const start = Math.floor(startSec * sampleRate);
  const len = Math.floor(durSec * sampleRate);
  const n = left.length;
  const gL = Math.cos(((pan + 1) * Math.PI) / 4);
  const gR = Math.sin(((pan + 1) * Math.PI) / 4);
  let phase = 0;
  for (let k = 0; k < len; k++) {
    const idx = (start + k) % n;
    const u = k / len;
    const env = Math.pow(1 - u, sharpness);
    phase += (2 * Math.PI * toneFreq) / sampleRate;
    const val = ((rng() * 2 - 1) * 0.6 + Math.sin(phase) * 0.4) * env * amp;
    left[idx] += val * gL;
    right[idx] += val * gR;
  }
}

// 2-pole resonant bandpass helper (gives unmistakable wind/formant color)
function createBandpass(sampleRate: number, freq: number, q: number) {
  let y1 = 0, y2 = 0, x1 = 0, x2 = 0;
  const w0 = (2 * Math.PI * freq) / sampleRate;
  const alpha = Math.sin(w0) / (2 * q);
  const b0 = alpha;
  const b2 = -alpha;
  const a0 = 1 + alpha;
  const a1 = -2 * Math.cos(w0);
  const a2 = 1 - alpha;
  return (x: number) => {
    const y = (b0 * x + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    return y;
  };
}

export function generateTrackPcm(id: SoundTrackId): {
  left: Float32Array;
  right: Float32Array;
  sampleRate: number;
} {
  const sampleRate = 22050;
  const durationSec = id === 'sea' ? 8 : 6;
  const total = sampleRate * durationSec;
  const fade = Math.floor(sampleRate * 0.4);
  const left = new Float32Array(total);
  const right = new Float32Array(total);

  const seedMap: Record<SoundTrackId, number> = {
    rain: 101,
    sea: 202,
    forest: 303,
    desert: 404,
    fire: 505,
    samovar: 606,
    cafe: 707,
    metro: 808,
  };
  const rng = createRng(seedMap[id]);

  // Continuous base layer (sharply differentiated per track!)
  let pbL = 0, pbR = 0;
  let hpPrevL = 0, hpPrevR = 0;

  if (id === 'rain') {
    // Crisp high-frequency fine rain shower on leaves & water (NOT muddy brown static)
    const bpL = createBandpass(sampleRate, 2400, 0.7);
    const bpR = createBandpass(sampleRate, 2700, 0.7);
    for (let i = 0; i < total; i++) {
      const wL = rng() * 2 - 1;
      const wR = rng() * 2 - 1;
      const hpL = wL - hpPrevL * 0.85; hpPrevL = wL;
      const hpR = wR - hpPrevR * 0.85; hpPrevR = wR;
      left[i] = bpL(hpL) * 0.42;
      right[i] = bpR(hpR) * 0.42;
    }
    // 55 distinct courtyard water droplets hitting the pond!
    for (let d = 0; d < 55; d++) {
      const start = rng() * durationSec;
      const f0 = 700 + rng() * 1100;
      addBlip(left, right, sampleRate, start, 0.045 + rng() * 0.05, f0, f0 * 1.65, 0.22 + rng() * 0.16, rng() * 2 - 1);
    }
  } else if (id === 'sea') {
    // Huge unmistakable 8-second rolling Caspian wave: quiet -> roar -> retreat foam
    const bpL = createBandpass(sampleRate, 460, 0.65);
    const bpR = createBandpass(sampleRate, 520, 0.65);
    const foamL = createBandpass(sampleRate, 2100, 0.8);
    const foamR = createBandpass(sampleRate, 2400, 0.8);
    for (let i = 0; i < total; i++) {
      const cycle = (i / total) * Math.PI * 2;
      const wL = rng() * 2 - 1;
      const wR = rng() * 2 - 1;
      pbL = (pbL + 0.03 * wL) / 1.03;
      pbR = (pbR + 0.03 * wR) / 1.03;
      // Sharp surge crest around 45% of loop, gentle hush between waves
      const wave = Math.max(0, Math.sin(cycle - Math.PI * 0.35));
      const crest = Math.pow(wave, 2.2);
      const foam = Math.pow(Math.max(0, Math.sin(cycle - Math.PI * 0.7)), 3.2);
      const panShift = Math.sin(cycle) * 0.22;
      left[i] = bpL(pbL * 4.2) * (0.12 + crest * 1.15) + foamL(wL) * foam * 0.34 * (1 - panShift);
      right[i] = bpR(pbR * 4.2) * (0.12 + crest * 1.15) + foamR(wR) * foam * 0.34 * (1 + panShift);
    }
  } else if (id === 'forest') {
    // Very quiet leaf rustle + RICH Hyrcanian morning birdsong chorus!
    const bpL = createBandpass(sampleRate, 1100, 0.9);
    const bpR = createBandpass(sampleRate, 1300, 0.9);
    for (let i = 0; i < total; i++) {
      const cycle = (i / total) * Math.PI * 2;
      const sway = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(cycle));
      left[i] = bpL(rng() * 2 - 1) * 0.08 * sway;
      right[i] = bpR(rng() * 2 - 1) * 0.08 * sway;
    }
    // Distinct musical birdsong phrases throughout the 6s loop
    const phrases: Array<[number, number, number, number, number, number]> = [
      [0.35, 0.11, 2100, 2950, 0.18, -0.55],
      [0.50, 0.09, 2500, 3200, 0.16, -0.5],
      [0.64, 0.13, 2900, 2100, 0.14, -0.45],
      [1.75, 0.16, 1520, 1980, 0.16, 0.6],
      [1.98, 0.14, 1850, 1460, 0.15, 0.6],
      [3.05, 0.07, 2750, 3450, 0.14, -0.25],
      [3.16, 0.07, 2750, 3450, 0.14, -0.2],
      [3.27, 0.09, 2950, 3600, 0.16, -0.15],
      [4.55, 0.18, 1380, 1740, 0.15, 0.4],
      [4.82, 0.22, 1680, 1290, 0.16, 0.45],
    ];
    phrases.forEach(([s, d, f0, f1, a, pan]) => {
      addBlip(left, right, sampleRate, s, d, f0, f1, a, pan, 0.22);
    });
  } else if (id === 'desert') {
    // Deep nocturnal Lut desert wind + warm Persian fifth drone + distant crickets
    const bpL = createBandpass(sampleRate, 260, 3.8);
    const bpR = createBandpass(sampleRate, 310, 3.8);
    for (let i = 0; i < total; i++) {
      const t = i / sampleRate;
      const cycle = (i / total) * Math.PI * 2;
      const windEnv = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(cycle));
      // Warm harmonic night sky drone (A2 + E3 + A3)
      const drone =
        Math.sin(2 * Math.PI * 110 * t) * 0.14 +
        Math.sin(2 * Math.PI * 165 * t) * 0.095 +
        Math.sin(2 * Math.PI * 220 * t) * 0.05;
      // Soft distant desert cricket pulse at 4.1 kHz
      const cGate = Math.pow(Math.max(0, Math.sin(2 * Math.PI * 2.5 * t)), 16);
      const cricket = Math.sin(2 * Math.PI * 4120 * t) * cGate * (0.045 + 0.025 * Math.sin(cycle));
      left[i] = bpL(rng() * 2 - 1) * 0.34 * windEnv + drone * 0.85 + cricket * 0.6;
      right[i] = bpR(rng() * 2 - 1) * 0.34 * (1.1 - windEnv * 0.4) + drone * 0.85 + cricket;
    }
  } else if (id === 'fire') {
    // Quiet warm ember glow + STRONG unmistakable wood crackles & pops!
    const bpL = createBandpass(sampleRate, 180, 1.4);
    const bpR = createBandpass(sampleRate, 210, 1.4);
    for (let i = 0; i < total; i++) {
      const cycle = (i / total) * Math.PI * 2;
      const flicker = 0.65 + 0.35 * Math.sin(cycle * 5) * Math.cos(cycle * 2);
      left[i] = bpL(rng() * 2 - 1) * 0.45 * flicker;
      right[i] = bpR(rng() * 2 - 1) * 0.45 * flicker;
    }
    // 48 unmistakable crisp wooden snaps, pops & crackles
    for (let c = 0; c < 48; c++) {
      const start = rng() * durationSec;
      const sharp = 3.5 + rng() * 4;
      const bigPop = rng() < 0.25;
      addNoiseBurst(
        left,
        right,
        sampleRate,
        start,
        bigPop ? 0.055 : 0.022 + rng() * 0.025,
        bigPop ? 0.58 : 0.24 + rng() * 0.18,
        rng() * 2 - 1,
        rng,
        sharp,
        bigPop ? 1100 + rng() * 900 : 2200 + rng() * 2000,
      );
    }
  } else if (id === 'samovar') {
    // Warm copper kettle hum + gentle steam whistle + lively simmering bubbles!
    const steamL = createBandpass(sampleRate, 3200, 1.8);
    const steamR = createBandpass(sampleRate, 3500, 1.8);
    for (let i = 0; i < total; i++) {
      const t = i / sampleRate;
      const cycle = (i / total) * Math.PI * 2;
      const kettleHum =
        Math.sin(2 * Math.PI * 146.8 * t) * 0.08 +
        Math.sin(2 * Math.PI * 293.6 * t) * 0.045;
      // Very gentle airy teapot whistle shimmer
      const whistle =
        Math.sin(2 * Math.PI * 1560 * t + Math.sin(cycle * 4) * 0.5) *
        (0.022 + 0.015 * Math.sin(cycle * 2));
      const steamPulse = 0.65 + 0.35 * Math.sin(cycle * 3);
      left[i] = kettleHum + whistle * 0.8 + steamL(rng() * 2 - 1) * 0.2 * steamPulse;
      right[i] = kettleHum + whistle + steamR(rng() * 2 - 1) * 0.2 * steamPulse;
    }
    // 65 warm rising tea kettle bubbles
    for (let b = 0; b < 65; b++) {
      const start = rng() * durationSec;
      const f0 = 210 + rng() * 190;
      addBlip(left, right, sampleRate, start, 0.06 + rng() * 0.05, f0, f0 * 2.1, 0.16 + rng() * 0.12, rng() * 1.4 - 0.7);
    }
  } else if (id === 'cafe') {
    // Distinct warm café speech-formant murmur + porcelain cup & spoon clinks!
    const f1L = createBandpass(sampleRate, 480, 2.2);
    const f2L = createBandpass(sampleRate, 920, 2.6);
    const f1R = createBandpass(sampleRate, 540, 2.2);
    const f2R = createBandpass(sampleRate, 1180, 2.6);
    for (let i = 0; i < total; i++) {
      const t = i / sampleRate;
      const syllL = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(2 * Math.PI * 3.2 * t + Math.sin(t * 1.3)), 2);
      const syllR = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(2 * Math.PI * 2.6 * t + 1.1), 2);
      const wL = rng() * 2 - 1;
      const wR = rng() * 2 - 1;
      left[i] = (f1L(wL) * 0.65 + f2L(wL) * 0.35) * syllL * 0.62;
      right[i] = (f1R(wR) * 0.6 + f2R(wR) * 0.4) * syllR * 0.62;
    }
    // Delicate ceramic cup & teaspoon clinks in the café!
    const clinks = [0.65, 1.9, 2.12, 3.6, 5.05];
    clinks.forEach((s, idx) => {
      const freq = 2400 + (idx % 3) * 420;
      addBlip(left, right, sampleRate, s, 0.28, freq, freq * 0.992, 0.14, idx % 2 === 0 ? -0.4 : 0.4, 0.55);
      addBlip(left, right, sampleRate, s, 0.14, freq * 1.52, freq * 1.51, 0.08, idx % 2 === 0 ? -0.35 : 0.35);
    });
  } else {
    // 'metro': Unmistakable hypnotic sleeper train track rhythm: ta-dum ... ta-dum!
    const rumbleL = createBandpass(sampleRate, 92, 1.5);
    const rumbleR = createBandpass(sampleRate, 108, 1.5);
    for (let i = 0; i < total; i++) {
      const t = i / sampleRate;
      const chassis =
        Math.sin(2 * Math.PI * 58 * t) * 0.18 +
        Math.sin(2 * Math.PI * 87 * t) * 0.09 +
        Math.sin(2 * Math.PI * 116 * t) * 0.05;
      left[i] = chassis + rumbleL(rng() * 2 - 1) * 0.55;
      right[i] = chassis + rumbleR(rng() * 2 - 1) * 0.55;
    }
    // 4 hypnotic "ta-dum ... ta-dum" double rail-joint pairs every 1.5 seconds
    for (let p = 0; p < 4; p++) {
      const base = p * 1.5 + 0.15;
      addNoiseBurst(left, right, sampleRate, base, 0.09, 0.52, -0.1, rng, 2.8, 115);
      addNoiseBurst(left, right, sampleRate, base + 0.21, 0.11, 0.62, 0.1, rng, 2.6, 95);
    }
  }

  // Soft limiter so nothing clips
  for (let i = 0; i < total; i++) {
    left[i] = Math.tanh(left[i] * 1.05) * 0.92;
    right[i] = Math.tanh(right[i] * 1.05) * 0.92;
  }

  applySeamlessCrossfade(left, fade);
  applySeamlessCrossfade(right, fade);
  return {left, right, sampleRate};
}

function generateTrackWavUrl(id: SoundTrackId): string {
  const {left, right, sampleRate} = generateTrackPcm(id);
  const blob = encodeWavStereo(left, right, sampleRate);
  return URL.createObjectURL(blob);
}

class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private webTracks: Partial<Record<SoundTrackId, WebAudioTrackNode>> = {};
  private htmlTracks: Partial<Record<SoundTrackId, HtmlAudioTrack>> = {};
  private volumes: Partial<Record<SoundTrackId, number>> = {};
  private muted = false;
  private paused = false;
  private masterVolume = 0.85;
  private blocked = false;
  private statusListeners = new Set<(status: AudioPlaybackStatus) => void>();

  // Story narrator state
  private storyChunks: string[] = [];
  private storyIdx = 0;
  private storyRate = 0.9;
  private storyActive = false;
  private storyPaused = false;
  private storyCallbacks: {
    onIndex?: (idx: number) => void;
    onEnd?: () => void;
  } = {};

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
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getEffectiveGain(trackVol: number): number {
    if (this.muted || this.paused) return 0;
    return clamp01(trackVol) * clamp01(this.masterVolume);
  }

  private hasActiveVolumes(): boolean {
    return Object.values(this.volumes).some((v) => (v || 0) > 0);
  }

  public getStatus(): AudioPlaybackStatus {
    if (!this.hasActiveVolumes()) return 'idle';
    if (this.blocked) return 'blocked';
    if (this.paused) return 'paused';
    return 'playing';
  }

  public subscribeStatus(listener: (status: AudioPlaybackStatus) => void): () => void {
    this.statusListeners.add(listener);
    listener(this.getStatus());
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  private emitStatus(): void {
    const st = this.getStatus();
    this.statusListeners.forEach((fn) => fn(st));
  }

  private getOrCreateHtmlTrack(id: SoundTrackId): HtmlAudioTrack | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    const existing = this.htmlTracks[id];
    if (existing) return existing;
    try {
      const objectUrl = generateTrackWavUrl(id);
      const el = new Audio(objectUrl);
      el.loop = true;
      el.preload = 'auto';
      el.setAttribute('playsinline', '');
      el.volume = 0;
      const track: HtmlAudioTrack = {el, objectUrl};
      this.htmlTracks[id] = track;
      return track;
    } catch {
      return null;
    }
  }

  private createNoiseBuffer(ctx: AudioContext, type: 'pink' | 'brown'): AudioBuffer {
    const bufferSize = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const out = buffer.getChannelData(0);
    if (type === 'pink') {
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029;
        b1 = 0.985 * b1 + w * 0.032;
        b2 = 0.950 * b2 + w * 0.048;
        out[i] = (b0 + b1 + b2 + w * 0.09) * 0.55;
      }
    } else {
      let last = 0;
      for (let i = 0; i < bufferSize; i++) {
        const w = Math.random() * 2 - 1;
        out[i] = (last + 0.022 * w) / 1.022;
        last = out[i];
        out[i] *= 2.4;
      }
    }
    return buffer;
  }

  private startWebAudioFallback(id: SoundTrackId, gainLevel: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    let node = this.webTracks[id];
    if (node?.stopTimer) {
      window.clearTimeout(node.stopTimer);
      node.stopTimer = null;
    }
    if (!node) {
      const masterGain = ctx.createGain();
      masterGain.gain.value = 0;
      masterGain.connect(ctx.destination);
      const src = ctx.createBufferSource();
      const useBrown = id === 'sea' || id === 'desert' || id === 'fire' || id === 'metro';
      src.buffer = this.createNoiseBuffer(ctx, useBrown ? 'brown' : 'pink');
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = useBrown ? 'lowpass' : 'bandpass';
      filter.frequency.value = id === 'metro' ? 180 : id === 'desert' ? 280 : id === 'fire' ? 350 : id === 'sea' ? 480 : 1200;
      src.connect(filter);
      filter.connect(masterGain);
      src.start();
      node = {
        gain: masterGain,
        stopTimer: null,
        cleanup: () => {
          try { src.stop(); } catch {}
          src.disconnect();
          filter.disconnect();
          masterGain.disconnect();
        },
      };
      this.webTracks[id] = node;
    }
    node.gain.gain.setTargetAtTime(gainLevel * 0.42, ctx.currentTime, 0.08);
  }

  private stopWebAudioTrack(id: SoundTrackId): void {
    const node = this.webTracks[id];
    if (!node || !this.ctx) return;
    if (node.stopTimer) {
      window.clearTimeout(node.stopTimer);
    }
    node.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
    node.stopTimer = window.setTimeout(() => {
      if (this.webTracks[id] === node) {
        node.cleanup();
        delete this.webTracks[id];
      }
    }, 350);
  }

  private applyTrackPlayback(id: SoundTrackId): void {
    const trackVol = clamp01(this.volumes[id] || 0);
    const effective = this.getEffectiveGain(trackVol);
    const htmlTrack = this.htmlTracks[id];

    if (trackVol === 0) {
      if (htmlTrack) {
        try {
          htmlTrack.el.volume = 0;
          htmlTrack.el.pause();
        } catch {}
      }
      this.stopWebAudioTrack(id);
      return;
    }

    const ensured = htmlTrack ?? this.getOrCreateHtmlTrack(id);
    if (ensured) {
      ensured.el.muted = this.muted;
      ensured.el.volume = Math.max(0, Math.min(1, effective));
      if (this.paused) {
        try { ensured.el.pause(); } catch {}
        this.stopWebAudioTrack(id);
        return;
      }
      if (ensured.el.paused) {
        const playPromise = ensured.el.play();
        if (playPromise && typeof playPromise.then === 'function') {
          playPromise
            .then(() => {
              this.blocked = false;
              this.stopWebAudioTrack(id);
              this.emitStatus();
            })
            .catch(() => {
              // Fallback to Web Audio if HTMLAudio play() is rejected
              this.blocked = true;
              this.startWebAudioFallback(id, effective);
              this.emitStatus();
            });
        }
      } else {
        this.blocked = false;
      }
      return;
    }

    // No HTMLAudio available — use Web Audio fallback
    if (this.paused) this.stopWebAudioTrack(id);
    else this.startWebAudioFallback(id, effective);
  }

  public setTrackVolume(id: SoundTrackId, volume: number): void {
    const clamped = clamp01(volume);
    this.volumes[id] = clamped;
    if (clamped > 0 && this.paused) {
      this.paused = false;
    }
    this.applyTrackPlayback(id);
    this.emitStatus();
  }

  public applyMix(volumes: Record<SoundTrackId, number>): void {
    this.paused = false;
    this.muted = false;
    this.blocked = false;
    (Object.keys(volumes) as SoundTrackId[]).forEach((id) => {
      this.volumes[id] = clamp01(volumes[id] || 0);
      this.applyTrackPlayback(id);
    });
    this.emitStatus();
  }

  public setMasterVolume(volume: number): void {
    this.masterVolume = clamp01(volume);
    (Object.keys(this.volumes) as SoundTrackId[]).forEach((id) => {
      if ((this.volumes[id] || 0) > 0) {
        this.applyTrackPlayback(id);
      }
    });
    this.emitStatus();
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (!paused) this.blocked = false;
    (Object.keys(this.volumes) as SoundTrackId[]).forEach((id) => {
      if ((this.volumes[id] || 0) > 0) {
        this.applyTrackPlayback(id);
      }
    });
    this.emitStatus();
  }

  public unlockAndResume(): void {
    this.paused = false;
    this.blocked = false;
    this.ensureContext();
    (Object.keys(this.volumes) as SoundTrackId[]).forEach((id) => {
      if ((this.volumes[id] || 0) > 0) {
        this.applyTrackPlayback(id);
      }
    });
    this.emitStatus();
  }

  public setMuted(muted: boolean, currentVolumes: Record<SoundTrackId, number>): void {
    this.muted = muted;
    (Object.keys(currentVolumes) as SoundTrackId[]).forEach((id) => {
      this.volumes[id] = clamp01(currentVolumes[id] || 0);
      if ((this.volumes[id] || 0) > 0) {
        this.applyTrackPlayback(id);
      }
    });
    this.emitStatus();
  }

  public stopAll(): void {
    this.paused = false;
    this.blocked = false;
    (Object.keys(this.volumes) as SoundTrackId[]).forEach((id) => {
      this.volumes[id] = 0;
      this.applyTrackPlayback(id);
    });
    this.emitStatus();
  }

  public playGentleChime(frequency = 528): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(frequency, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.4);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 1.45);
  }

  // Paragraph-aware Persian TTS story narrator
  public hasPersianVoice(): boolean {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
    const voices = window.speechSynthesis.getVoices();
    return voices.some(
      (v) => v.lang.toLowerCase().startsWith('fa') || v.name.toLowerCase().includes('persian'),
    );
  }

  public playStoryParagraphs(
    paragraphs: string[],
    startIndex: number,
    rate: number,
    callbacks: {onIndex?: (idx: number) => void; onEnd?: () => void},
  ): boolean {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
    this.stopStory();
    this.storyChunks = paragraphs.filter((p) => p.trim().length > 0);
    if (this.storyChunks.length === 0) return false;
    this.storyIdx = Math.max(0, Math.min(this.storyChunks.length - 1, startIndex));
    this.storyRate = rate;
    this.storyCallbacks = callbacks;
    this.storyActive = true;
    this.storyPaused = false;
    this.speakCurrentStoryChunk();
    return true;
  }

  private speakCurrentStoryChunk(): void {
    if (!this.storyActive || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (this.storyIdx >= this.storyChunks.length) {
      this.storyActive = false;
      this.storyCallbacks.onEnd?.();
      return;
    }
    const text = this.storyChunks[this.storyIdx];
    this.storyCallbacks.onIndex?.(this.storyIdx);
    try {
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'fa-IR';
      utter.rate = this.storyRate;
      utter.pitch = 0.98;
      const voices = window.speechSynthesis.getVoices();
      const persianVoice = voices.find(
        (v) => v.lang.toLowerCase().startsWith('fa') || v.name.toLowerCase().includes('persian'),
      );
      if (persianVoice) utter.voice = persianVoice;
      utter.onend = () => {
        if (!this.storyActive || this.storyPaused) return;
        this.storyIdx += 1;
        window.setTimeout(() => this.speakCurrentStoryChunk(), 380);
      };
      utter.onerror = () => {
        if (!this.storyActive) return;
        this.storyActive = false;
        this.storyCallbacks.onEnd?.();
      };
      window.speechSynthesis.speak(utter);
    } catch {
      this.storyActive = false;
      this.storyCallbacks.onEnd?.();
    }
  }

  public pauseStory(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    this.storyPaused = true;
    try { window.speechSynthesis.pause(); } catch {}
  }

  public resumeStory(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    this.storyPaused = false;
    try { window.speechSynthesis.resume(); } catch {}
  }

  public stopStory(): void {
    this.storyActive = false;
    this.storyPaused = false;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try { window.speechSynthesis.cancel(); } catch {}
  }

  public speakGuide(text: string): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'fa-IR';
      utter.rate = 0.9;
      utter.pitch = 1.0;
      const voices = window.speechSynthesis.getVoices();
      const persianVoice = voices.find(
        (v) => v.lang.toLowerCase().startsWith('fa') || v.name.toLowerCase().includes('persian'),
      );
      if (persianVoice) utter.voice = persianVoice;
      window.speechSynthesis.speak(utter);
    } catch {
      // gracefully ignore speech errors on unsupported browsers
    }
  }

  public stopVoice(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }

  public syncMediaSession(
    activeTitle: string | null,
    isPausedOrMuted: boolean,
    handlers: {
      onPlay: () => void;
      onPause: () => void;
      onStop: () => void;
    },
  ): void {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      const ms = navigator.mediaSession;
      if (!activeTitle) {
        ms.playbackState = 'none';
        ms.metadata = null;
        return;
      }
      if (typeof MediaMetadata !== 'undefined') {
        ms.metadata = new MediaMetadata({
          title: activeTitle,
          artist: 'آرامش · پخش‌کننده صوتی',
          album: 'آرامش و خواب',
        });
      }
      ms.playbackState = isPausedOrMuted ? 'paused' : 'playing';
      ms.setActionHandler('play', handlers.onPlay);
      ms.setActionHandler('pause', handlers.onPause);
      ms.setActionHandler('stop', handlers.onStop);
    } catch {
      // gracefully ignore browsers that restrict MediaSession
    }
  }

  public playSparrowChirp(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [
      {start: 0, from: 1320, to: 1860, dur: 0.09},
      {start: 0.11, from: 1620, to: 2180, dur: 0.12},
    ];
    notes.forEach((n) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.from, now + n.start);
      osc.frequency.exponentialRampToValueAtTime(n.to, now + n.start + n.dur);
      gain.gain.setValueAtTime(0.0001, now + n.start);
      gain.gain.exponentialRampToValueAtTime(0.06, now + n.start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur + 0.02);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.start);
      osc.stop(now + n.start + n.dur + 0.03);
    });
  }

  public playWaterDrop(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.14].forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const base = idx === 0 ? 480 : 620;
      osc.frequency.setValueAtTime(base, now + offset);
      osc.frequency.exponentialRampToValueAtTime(base * 1.9, now + offset + 0.09);
      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.07, now + offset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.15);
    });
  }

  public playHenCluck(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.12].forEach((offset) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(340, now + offset);
      osc.frequency.exponentialRampToValueAtTime(210, now + offset + 0.08);
      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.055, now + offset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.1);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.11);
    });
  }

  public playPopSoft(freq = 560): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.25, now + 0.08);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.06, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playWaterRipple(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [
      {offset: 0, freq: 390, to: 680},
      {offset: 0.09, freq: 520, to: 790},
    ].forEach((n) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.freq, now + n.offset);
      osc.frequency.exponentialRampToValueAtTime(n.to, now + n.offset + 0.14);
      gain.gain.setValueAtTime(0.0001, now + n.offset);
      gain.gain.exponentialRampToValueAtTime(0.055, now + n.offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + n.offset + 0.34);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.offset);
      osc.stop(now + n.offset + 0.36);
    });
  }
}

export const ambientAudio = new AmbientAudioEngine();
