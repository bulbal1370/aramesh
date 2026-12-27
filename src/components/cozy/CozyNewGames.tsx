import {useEffect, useRef, useState} from 'react';
import type {PointerEvent} from 'react';
import {
  Check,
  Cloud,
  Flame,
  Heart,
  RotateCcw,
  Send,
  Star,
  Trash2,
} from 'lucide-react';
import {ambientAudio} from '../../lib/audioEngine';
import {triggerHaptic} from '../../lib/eitaaSdk';
import {formatPersianDate, toPersianDigits} from '../../lib/storage';
import type {MoodEntry} from '../../types';

// ---------- 1. LANTERNS (فانوس‌های تنفس) ----------
export function LanternBreathGame({
  chimeEnabled,
  onComplete,
}: {
  chimeEnabled: boolean;
  onComplete: () => void;
}) {
  const TOTAL = 5;
  const [litCount, setLitCount] = useState(0);
  const [phase, setPhase] = useState<'idle' | 'inhale' | 'exhale'>('idle');
  const [secondsLeft, setSecondsLeft] = useState(0);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const runBreathCycle = () => {
    if (phase !== 'idle' || litCount >= TOTAL) return;
    triggerHaptic('soft');
    setPhase('inhale');
    setSecondsLeft(4);
    let count = 4;
    const stepInhale = () => {
      count -= 1;
      if (count > 0) {
        setSecondsLeft(count);
        timerRef.current = window.setTimeout(stepInhale, 1000);
      } else {
        setPhase('exhale');
        setSecondsLeft(6);
        let ex = 6;
        const stepExhale = () => {
          ex -= 1;
          if (ex > 0) {
            setSecondsLeft(ex);
            timerRef.current = window.setTimeout(stepExhale, 1000);
          } else {
            const next = litCount + 1;
            setLitCount(next);
            setPhase('idle');
            setSecondsLeft(0);
            if (chimeEnabled) ambientAudio.playPopSoft(520 + next * 55);
            triggerHaptic('success');
            if (next >= TOTAL) onComplete();
          }
        };
        timerRef.current = window.setTimeout(stepExhale, 1000);
      }
    };
    timerRef.current = window.setTimeout(stepInhale, 1000);
  };

  const reset = () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setLitCount(0);
    setPhase('idle');
    setSecondsLeft(0);
  };

  return (
    <div className="sanctuary-surface rounded-3xl overflow-hidden">
      <div className="relative aspect-[16/10] sm:aspect-[16/9] w-full bg-gradient-to-b from-[#13222A] via-[#1C323B] to-[#2B4342] p-5 flex flex-col justify-between overflow-hidden">
        {/* Soft stars */}
        <div className="pointer-events-none absolute inset-0 opacity-45">
          {[
            [12, 18], [26, 12], [44, 22], [63, 14], [78, 25], [88, 16], [19, 36], [71, 38],
          ].map(([x, y], i) => (
            <span
              key={i}
              className="absolute h-1.5 w-1.5 rounded-full bg-[#FFF5D6]"
              style={{left: `${x}%`, top: `${y}%`}}
            />
          ))}
        </div>

        {/* 5 Paper Lanterns */}
        <div className="relative flex-1 flex items-center justify-around gap-2 sm:gap-5 px-2">
          {Array.from({length: TOTAL}).map((_, i) => {
            const lit = i < litCount;
            const current = i === litCount && phase !== 'idle';
            return (
              <div
                key={i}
                className="flex flex-col items-center transition-transform duration-1000"
                style={{
                  transform: lit
                    ? 'translateY(-18px)'
                    : current && phase === 'inhale'
                      ? 'translateY(-10px) scale(1.08)'
                      : 'translateY(8px)',
                }}
              >
                <div className="w-[1px] h-10 bg-white/25" />
                <div
                  className={`relative w-12 h-16 sm:w-16 sm:h-20 rounded-2xl border transition-all duration-700 flex items-center justify-center ${
                    lit
                      ? 'bg-gradient-to-b from-[#FFE6A1] to-[#E69A42] border-[#FFF3C8] shadow-[0_0_28px_rgba(255,212,115,0.65)]'
                      : current
                        ? 'bg-[#D6A358]/55 border-[#FFE3A6]/80 shadow-[0_0_20px_rgba(255,212,115,0.4)]'
                        : 'bg-[#2B3E44]/75 border-white/20'
                  }`}
                >
                  <Flame
                    className={`h-5 w-5 transition-opacity duration-500 ${
                      lit || current ? 'text-[#FFF7DE] opacity-100' : 'text-white/25 opacity-60'
                    }`}
                  />
                </div>
                <span className="mt-2 text-[10px] text-[#DCE6E3]/80 tabular-nums">
                  {toPersianDigits(i + 1)}
                </span>
              </div>
            );
          })}
        </div>

        <div className="relative text-center text-xs sm:text-sm font-semibold text-[#F4EFE6]">
          {phase === 'inhale'
            ? `دم آرام از بینی… (${toPersianDigits(secondsLeft)})`
            : phase === 'exhale'
              ? `بازدم بلند و نرم… (${toPersianDigits(secondsLeft)})`
              : litCount >= TOTAL
                ? 'هر پنج فانوس با نفس‌های آرام تو روشن شدند.'
                : `فانوس‌های روشن: ${toPersianDigits(litCount)} از ${toPersianDigits(TOTAL)}`}
        </div>
      </div>

      <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs sm:text-sm text-[var(--ink-secondary)] leading-relaxed">
          با هر دور تنفس آرام (۴ ثانیه دم، ۶ ثانیه بازدم)، یک فانوس گرم روشن می‌شود. هیچ عجله‌ای نیست.
        </p>
        <div className="flex items-center gap-2 shrink-0">
          {litCount < TOTAL ? (
            <button
              type="button"
              disabled={phase !== 'idle'}
              onClick={runBreathCycle}
              className="min-h-[44px] px-5 rounded-xl bg-[#B57B1C] dark:bg-[#E5BE75] text-white dark:text-[#1D160B] text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-55"
            >
              {phase === 'idle' ? 'روشن کردن فانوس بعدی' : 'در حال تنفس…'}
            </button>
          ) : (
            <button
              type="button"
              onClick={reset}
              className="min-h-[44px] px-4 rounded-xl bg-[#F0E9DE] dark:bg-[#1B2623] text-xs font-semibold text-[var(--ink)] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              <span>دوباره</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------- 2. ZEN SAND GARDEN (باغ شن) ----------
export function ZenSandGardenGame({onComplete}: {onComplete: () => void}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPosRef = useRef<{x: number; y: number} | null>(null);
  const [strokeCount, setStrokeCount] = useState(0);

  const initSand = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#EAE0CC';
    ctx.fillRect(0, 0, w, h);

    // Subtle horizontal base rake lines
    ctx.strokeStyle = 'rgba(176, 155, 120, 0.25)';
    ctx.lineWidth = 2;
    for (let y = 16; y < h; y += 16) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Soft smooth river stones (decor)
    const stones = [
      {x: w * 0.24, y: h * 0.38, rx: 32, ry: 22, c: '#7D766B'},
      {x: w * 0.72, y: h * 0.62, rx: 40, ry: 26, c: '#6E6A63'},
      {x: w * 0.78, y: h * 0.5, rx: 18, ry: 14, c: '#8D8578'},
    ];
    stones.forEach((s) => {
      ctx.save();
      ctx.fillStyle = 'rgba(60, 50, 35, 0.16)';
      ctx.beginPath();
      ctx.ellipse(s.x + 3, s.y + 5, s.rx, s.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = s.c;
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, s.rx, s.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
    setStrokeCount(0);
  };

  useEffect(() => {
    initSand();
  }, []);

  const getPos = (e: PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return {x: 0, y: 0};
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const rakeLine = (from: {x: number; y: number}, to: {x: number; y: number}) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const offsets = [-10, 0, 10];
    ctx.lineCap = 'round';
    offsets.forEach((off) => {
      ctx.strokeStyle = 'rgba(255, 250, 240, 0.72)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(from.x, from.y + off + 1.5);
      ctx.lineTo(to.x, to.y + off + 1.5);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(155, 134, 100, 0.52)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(from.x, from.y + off);
      ctx.lineTo(to.x, to.y + off);
      ctx.stroke();
    });
  };

  return (
    <div className="sanctuary-surface rounded-3xl overflow-hidden">
      <div className="p-3 sm:p-4 bg-[#D8CBB2] dark:bg-[#23201A]">
        <canvas
          ref={canvasRef}
          width={800}
          height={420}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            drawingRef.current = true;
            lastPosRef.current = getPos(e);
            triggerHaptic('light');
          }}
          onPointerMove={(e) => {
            if (!drawingRef.current || !lastPosRef.current) return;
            const p = getPos(e);
            rakeLine(lastPosRef.current, p);
            lastPosRef.current = p;
          }}
          onPointerUp={() => {
            drawingRef.current = false;
            lastPosRef.current = null;
            setStrokeCount((c) => c + 1);
          }}
          className="w-full h-auto aspect-[16/9] rounded-2xl touch-none cursor-crosshair block"
          aria-label="بوم باغ شن برای کشیدن خطوط آرام با انگشت یا ماوس"
        />
      </div>

      <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs sm:text-sm text-[var(--ink-secondary)] leading-relaxed">
          با انگشت یا ماوس آرام روی شن خط بکش. اینجا برد و باخت یا امتیازی وجود ندارد؛ فقط لحظه‌ای حضور آرام و لطافت.
        </p>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={initSand}
            className="min-h-[42px] px-4 rounded-xl bg-[#F0E9DE] dark:bg-[#1B2623] text-xs font-semibold text-[var(--ink)] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            <span>صاف کردن شن</span>
          </button>
          <button
            type="button"
            onClick={() => {
              triggerHaptic('success');
              onComplete();
            }}
            className="min-h-[42px] px-4 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Check className="h-4 w-4" />
            <span>{strokeCount > 0 ? 'کافی است، آرام شدم' : 'پایان آرام'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------- 3. THOUGHT CLOUDS (ابرهای فکر) ----------
interface DriftingThought {
  id: number;
  text: string;
}

export function ThoughtCloudsGame({
  chimeEnabled,
  onComplete,
}: {
  chimeEnabled: boolean;
  onComplete: () => void;
}) {
  const [text, setText] = useState('');
  const [clouds, setClouds] = useState<DriftingThought[]>([]);
  const [releasedTotal, setReleasedTotal] = useState(0);

  const releaseThought = () => {
    const t = text.trim();
    if (!t) return;
    const id = Date.now();
    setClouds((prev) => [...prev, {id, text: t}]);
    setText('');
    setReleasedTotal((n) => n + 1);
    if (chimeEnabled) ambientAudio.playPopSoft(440);
    triggerHaptic('soft');
    window.setTimeout(() => {
      setClouds((prev) => prev.filter((c) => c.id !== id));
    }, 7600);
  };

  return (
    <div className="sanctuary-surface rounded-3xl overflow-hidden">
      <div className="relative aspect-[16/10] sm:aspect-[16/9] w-full bg-gradient-to-b from-[#6F9FBD] via-[#A9CBE0] to-[#EAE5D8] dark:from-[#1B3140] dark:via-[#264152] dark:to-[#1C2A27] overflow-hidden p-5 flex items-end justify-center">
        {/* Ambient drifting clouds */}
        <div className="pointer-events-none absolute top-[18%] left-0 right-0 flex justify-between opacity-35 px-10">
          <Cloud className="h-14 w-14 text-white animate-relax-cloud" />
          <Cloud className="h-10 w-10 text-white animate-relax-cloud" />
        </div>

        {/* User released thought clouds */}
        {clouds.map((c) => (
          <div
            key={c.id}
            className="pointer-events-none absolute bottom-[34%] left-1/2 -translate-x-1/2 max-w-[82%] rounded-full bg-white/92 dark:bg-[#E8F1F5]/92 px-6 py-3.5 text-center text-xs sm:text-sm font-medium text-[#2A3B47] shadow-lg animate-relax-float-away"
          >
            {c.text}
          </div>
        ))}

        <p className="relative text-center text-xs font-semibold text-[#233947] dark:text-[#DDEAEF] bg-white/60 dark:bg-black/30 backdrop-blur-sm rounded-xl px-4 py-2">
          {clouds.length > 0
            ? 'فکر را فقط تماشا کن که آرام دور می‌شود؛ تو آسمان هستی، نه ابر.'
            : 'فکر مزاحم را روی یک ابر بنویس و رفتنش را تماشا کن.'}
        </p>
      </div>

      <div className="p-5 sm:p-6 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') releaseThought();
            }}
            placeholder="چه فکری الان ذهنت را شلوغ کرده؟ (خصوصی و بدون ذخیره)"
            className="flex-1 min-h-[44px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FBF8F3] dark:bg-[#0E1514] px-3.5 text-xs sm:text-sm text-[var(--ink)]"
          />
          <button
            type="button"
            disabled={!text.trim()}
            onClick={releaseThought}
            className="min-h-[44px] px-5 rounded-xl bg-[#2E6FA8] dark:bg-[#82B4E5] text-white dark:text-[#0E1A26] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45 shrink-0"
          >
            <Send className="h-4 w-4" />
            <span>بگذار برود</span>
          </button>
        </div>

        {releasedTotal > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <p className="text-xs text-[var(--ink-secondary)] tabular-nums">
              {toPersianDigits(releasedTotal)} فکر روی ابر رها شد.
            </p>
            <button
              type="button"
              onClick={onComplete}
              className="min-h-[38px] px-4 rounded-xl bg-[#E7F1EE] dark:bg-[#19302B] text-xs font-bold text-[#14635C] dark:text-[#78C6B7] cursor-pointer"
            >
              پایان و ثبت حال بعد
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------- 4. NIGHT SKY STARS (آسمان شب) ----------
interface SkyNote {
  id: string;
  text: string;
  createdAt: string;
}
const SKY_NOTES_KEY = 'aramesh_night_sky_notes_v1';

export function NightSkyStarsGame({
  moods,
  onComplete,
}: {
  moods: MoodEntry[];
  onComplete: () => void;
}) {
  const [extraNotes, setExtraNotes] = useState<SkyNote[]>(() => {
    try {
      const raw = window.localStorage.getItem(SKY_NOTES_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [draft, setDraft] = useState('');
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  const stars = [
    ...moods.slice(0, 14).map((m) => ({
      id: m.id,
      title: formatPersianDate(m.createdAt),
      note: m.note?.trim() || 'یک لحظه صداقت و ثبت حال در امروز.',
    })),
    ...extraNotes.map((n) => ({
      id: n.id,
      title: formatPersianDate(n.createdAt),
      note: n.text,
    })),
  ].slice(0, 20);

  const addStar = () => {
    const t = draft.trim();
    if (!t) return;
    const next = [{id: `st_${Date.now()}`, text: t, createdAt: new Date().toISOString()}, ...extraNotes].slice(0, 12);
    setExtraNotes(next);
    setDraft('');
    try {
      window.localStorage.setItem(SKY_NOTES_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    triggerHaptic('success');
  };

  return (
    <div className="sanctuary-surface rounded-3xl overflow-hidden">
      <div className="relative aspect-[16/10] sm:aspect-[16/9] w-full bg-gradient-to-b from-[#0D1724] via-[#152538] to-[#1E3142] overflow-hidden p-5">
        {stars.length === 0 ? (
          <div className="h-full flex items-center justify-center text-center text-xs sm:text-sm text-[#CFDCE6] px-6 leading-relaxed">
            هر ثبت حال یا یادداشت صادقانه‌ی تو یک ستاره در این آسمان می‌سازد — چه شاد و چه غمگین.
          </div>
        ) : (
          stars.map((st, idx) => {
            const x = 10 + ((idx * 37) % 80);
            const y = 14 + ((idx * 29) % 62);
            const active = selectedIdx === idx;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => setSelectedIdx(idx)}
                style={{left: `${x}%`, top: `${y}%`}}
                aria-label={`ستاره‌ی ${toPersianDigits(idx + 1)}`}
                className="absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer p-2 group"
              >
                <Star
                  className={`transition-transform duration-200 ${
                    active
                      ? 'h-7 w-7 text-[#FFE9A6] fill-[#FFE9A6] scale-110'
                      : 'h-5 w-5 text-[#F6DFA2] fill-[#F6DFA2]/85 group-hover:scale-125'
                  }`}
                />
              </button>
            );
          })
        )}

        {selectedIdx !== null && stars[selectedIdx] && (
          <div className="absolute bottom-3 right-3 left-3 sm:left-auto sm:max-w-sm rounded-2xl bg-[#0B141F]/85 backdrop-blur-sm border border-[#FFE9A6]/30 p-3.5 text-xs text-[#F4EFE6]">
            <p className="text-[10px] text-[#FFE9A6] mb-1">{stars[selectedIdx].title}</p>
            <p className="leading-relaxed">{stars[selectedIdx].note}</p>
          </div>
        )}
      </div>

      <div className="p-5 sm:p-6 space-y-3">
        <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
          این آسمان با **بودن و ثبت حالت** پرنور می‌شود (نه فقط روزهای شاد). تاکنون{' '}
          <strong className="tabular-nums">{toPersianDigits(stars.length)} ستاره</strong> در آسمان تو روشن است.
        </p>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') addStar();
            }}
            placeholder="یک کلمه از حال امشب برای روشن کردن یک ستاره…"
            className="flex-1 min-h-[42px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FBF8F3] dark:bg-[#0E1514] px-3.5 text-xs"
          />
          <button
            type="button"
            disabled={!draft.trim()}
            onClick={addStar}
            className="min-h-[42px] px-4 rounded-xl bg-[#B57B1C] dark:bg-[#E5BE75] text-white dark:text-[#1D160B] text-xs font-bold cursor-pointer disabled:opacity-45 shrink-0"
          >
            ساخت ستاره
          </button>
          <button
            type="button"
            onClick={onComplete}
            className="min-h-[42px] px-4 rounded-xl bg-[#E7F1EE] dark:bg-[#19302B] text-xs font-bold text-[#14635C] dark:text-[#78C6B7] cursor-pointer shrink-0"
          >
            پایان آرام
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------- 5. LETTER TO A FRIEND (نامه به دوست) ----------
interface SelfLetter {
  id: string;
  body: string;
  createdAt: string;
}
const LETTERS_KEY = 'aramesh_friend_letters_v1';

export function LetterToFriendGame({onComplete}: {onComplete: () => void}) {
  const [body, setBody] = useState('');
  const [letters, setLetters] = useState<SelfLetter[]>(() => {
    try {
      const raw = window.localStorage.getItem(LETTERS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [sealed, setSealed] = useState<string | null>(null);

  const saveLetter = () => {
    const t = body.trim();
    if (!t) return;
    const entry: SelfLetter = {
      id: `lf_${Date.now()}`,
      body: t,
      createdAt: new Date().toISOString(),
    };
    const next = [entry, ...letters].slice(0, 10);
    setLetters(next);
    setSealed(t);
    setBody('');
    try {
      window.localStorage.setItem(LETTERS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    triggerHaptic('success');
    onComplete();
  };

  return (
    <div className="sanctuary-surface rounded-3xl p-5 sm:p-6 space-y-5">
      <div className="space-y-1">
        <p className="text-xs font-bold text-[#8E445A] dark:text-[#E29EB2] inline-flex items-center gap-1.5">
          <Heart className="h-4 w-4" />
          <span>تمرین شفقت و مهربانی با خود</span>
        </p>
        <h3 className="font-companion-literary text-xl font-semibold text-[var(--ink)]">
          نامه به یک دوستِ مهربان (خودت)
        </h3>
        <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
          تصور کن عزیزترین دوستت دقیقاً در همین وضعیت و با همین احساس تو روبه‌رویت نشسته. به او چه می‌گفتی؟ همان جمله‌های مهربان را برای خودت بنویس.
        </p>
      </div>

      {sealed ? (
        <div className="rounded-2xl border border-[#8E445A]/25 dark:border-[#E29EB2]/25 bg-[#FBF3F5] dark:bg-[#2A1D22] p-5 space-y-3">
          <p className="text-xs font-bold text-[#8E445A] dark:text-[#E29EB2]">
            این نامه فقط روی دستگاه خودت محفوظ ماند:
          </p>
          <p className="font-companion-soft text-[16px] text-[var(--ink)] leading-[2]">
            «{sealed}»
          </p>
          <button
            type="button"
            onClick={() => setSealed(null)}
            className="min-h-[38px] px-4 rounded-xl bg-white/80 dark:bg-[#1B1216] text-xs font-semibold text-[var(--ink)] cursor-pointer"
          >
            نوشتن یک نامه‌ی دیگر
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <textarea
            rows={4}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="دوست عزیزم، می‌دانم این روزها برایت سنگین است… اما یادت باشد که…"
            className="w-full rounded-2xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FBF8F3] dark:bg-[#0E1514] p-4 font-companion-soft text-[15px] text-[var(--ink)] leading-relaxed"
          />
          <button
            type="button"
            disabled={!body.trim()}
            onClick={saveLetter}
            className="min-h-[44px] px-5 rounded-xl bg-[#8E445A] dark:bg-[#E29EB2] text-white dark:text-[#231017] text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-45"
          >
            ارسال نامه به دلِ خودم
          </button>
        </div>
      )}

      {letters.length > 0 && (
        <div className="space-y-2 pt-3 border-t border-[var(--border)]">
          <p className="text-[11px] font-semibold text-[var(--ink-muted)]">
            نامه‌های خصوصی قبلی ({toPersianDigits(letters.length)})
          </p>
          {letters.slice(0, 3).map((l) => (
            <div
              key={l.id}
              className="rounded-xl bg-[#FAF6F0] dark:bg-[#16211E] p-3 flex items-start justify-between gap-2 text-xs"
            >
              <div className="min-w-0">
                <p className="text-[10px] text-[var(--ink-muted)] mb-0.5">
                  {formatPersianDate(l.createdAt)}
                </p>
                <p className="text-[var(--ink)] leading-relaxed">{l.body}</p>
              </div>
              <button
                type="button"
                aria-label="حذف نامه"
                onClick={() => {
                  const next = letters.filter((x) => x.id !== l.id);
                  setLetters(next);
                  try {
                    window.localStorage.setItem(LETTERS_KEY, JSON.stringify(next));
                  } catch {
                    // ignore
                  }
                }}
                className="p-1.5 text-[#9E473C] cursor-pointer shrink-0"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
