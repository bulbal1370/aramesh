import {useEffect, useState} from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  HeartPulse,
  Moon,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {ambientAudio} from '../../lib/audioEngine';
import {triggerHaptic} from '../../lib/eitaaSdk';
import {getTodayKey, toPersianDigits} from '../../lib/storage';

const FOREHEAD_TO_TOES = [
  {part: 'پیشانی و ابروها', cue: 'با بازدم، خطوط بین ابروها را صاف کن.'},
  {part: 'چشم‌ها و پلک‌ها', cue: 'بگذار پلک‌ها سنگین و آرام روی هم استراحت کنند.'},
  {part: 'فک و زبان', cue: 'دندان‌ها را از هم فاصله بده و زبان را شل کن.'},
  {part: 'گردن و شانه‌ها', cue: 'شانه‌ها را پایین‌تر و نزدیک‌تر به تخت رها کن.'},
  {part: 'دست‌ها و بازوها', cue: 'کف دست‌ها باز و بی‌وزن باشند.'},
  {part: 'قفسه‌ی سینه و شکم', cue: 'با هر بازدم اجازه بده سنگینی روز از تنت برود.'},
  {part: 'ران‌ها و زانوها', cue: 'پشت پاها کاملاً نرم روی سطح زیرت پخش شوند.'},
  {part: 'ساق و انگشتان پا', cue: 'گرمای آرام را تا نوک انگشتان پا حس کن.'},
];

const SHUFFLE_WORDS: Array<{word: string; letters: Array<{ch: string; ideas: string[]}>}> = [
  {
    word: 'باران',
    letters: [
      {ch: 'ب', ideas: ['بادبادک رنگی', 'باغچه نم‌خورده', 'برگ پاییزی']},
      {ch: 'ا', ideas: ['ابر پنبه‌ای', 'انار یاقوتی', 'ایوان چوبی']},
      {ch: 'ر', ideas: ['رودخانه‌ی آرام', 'رنگین‌کمان کمرنگ', 'ریگ سفید']},
      {ch: 'ا', ideas: ['آسمان غروب', 'آشیانه‌ی پرنده', 'آب زلال']},
      {ch: 'ن', ideas: ['نسیم شبانه', 'نرده‌ی چوبی', 'نرگس سفید']},
    ],
  },
  {
    word: 'دریا',
    letters: [
      {ch: 'د', ideas: ['درخت کاج', 'دشت آرام', 'دفتر کاغذی']},
      {ch: 'ر', ideas: ['روزنه‌ی نور', 'رسته‌ی گل', 'روباه خواب‌آلود']},
      {ch: 'ی', ideas: ['یاس سپید', 'ییلاق خنک', 'یادداشت کوتاه']},
      {ch: 'ا', ideas: ['آغوش پتو', 'افق آبی', 'آینه قدیمی']},
    ],
  },
  {
    word: 'آرامش',
    letters: [
      {ch: 'آ', ideas: ['آبشار آرام', 'آفتاب زمستانی', 'آسمان پرستاره']},
      {ch: 'ر', ideas: ['ریشه‌ی درخت', 'رشته مروارید', 'راه خاکی']},
      {ch: 'ا', ideas: ['استکان چای', 'اتاق روشن', 'ابر خاکستری']},
      {ch: 'م', ideas: ['ماه کامل', 'مه صبحگاهی', 'ملحفه‌ی نخی']},
      {ch: 'ش', ideas: ['شمع کوچک', 'شاخه‌ی زیتون', 'شبنم روی برگ']},
    ],
  },
];

const HABIT_ITEMS = [
  {id: 'wake', label: 'ساعت بیداری ثابت (حتی روزهای تعطیل)'},
  {id: 'dark', label: 'اتاق تاریک، آرام و کمی خنک'},
  {id: 'phone', label: 'کنار گذاشتن گوشی یک ساعت قبل از خواب'},
  {id: 'caffeine', label: 'پرهیز از چای پررنگ و قهوه از بعدازظهر'},
];

const NIGHT_HABITS_KEY = 'aramesh_sleep_habits_v1';
const NIGHT_DUMP_KEY = 'aramesh_sleep_mind_dump_v1';

function loadNightHabits(): string[] {
  try {
    const raw = localStorage.getItem(NIGHT_HABITS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as {date?: string; ids?: string[]};
    return parsed.date === getTodayKey() && Array.isArray(parsed.ids) ? parsed.ids : [];
  } catch {
    return [];
  }
}

function loadNightDump(): {worries: string; tomorrow: string} {
  try {
    const raw = localStorage.getItem(NIGHT_DUMP_KEY);
    if (!raw) return {worries: '', tomorrow: ''};
    const p = JSON.parse(raw) as {worries?: string; tomorrow?: string};
    return {worries: String(p.worries || ''), tomorrow: String(p.tomorrow || '')};
  } catch {
    return {worries: '', tomorrow: ''};
  }
}

export function SleepSanctuaryStudio({
  defaultChimeEnabled,
  onCompleteSession,
}: {
  defaultChimeEnabled: boolean;
  onCompleteSession: () => void;
}) {
  const [pane, setPane] = useState<'sleep' | 'busy' | 'pain'>('sleep');

  // 4-7-8 breathing with gentle no-hold fallback
  const [gentleMode, setGentleMode] = useState(false);
  const [breathRunning, setBreathRunning] = useState(false);
  const [breathRound, setBreathRound] = useState(1);
  const [breathPhase, setBreathPhase] = useState<0 | 1 | 2>(0); // 0 inhale, 1 hold, 2 exhale
  const [breathSecLeft, setBreathSecLeft] = useState(4);
  const [breathDone, setBreathDone] = useState(false);

  // Forehead-to-toes release
  const [releaseIdx, setReleaseIdx] = useState(0);

  // 20-min awake rule quiet mode
  const [awakeMode, setAwakeMode] = useState(false);

  // Cognitive shuffle word game
  const [wordIdx, setWordIdx] = useState(0);
  const [letterIdx, setLetterIdx] = useState(0);

  // Pre-sleep mind dump
  const [dump, setDump] = useState(loadNightDump);
  const [dumpSaved, setDumpSaved] = useState(false);

  // Helpful sleep habits
  const [habitsDone, setHabitsDone] = useState<string[]>(loadNightHabits);

  const phases = gentleMode
    ? [
        {label: 'دم نرم از بینی', sec: 4, cue: 'آرام از بینی نفس بکش.'},
        {label: 'بازدم کمی طولانی‌تر', sec: 6, cue: 'بازدم نرم و بی‌فشار از دهان.'},
      ]
    : [
        {label: 'دم آرام', sec: 4, cue: '۴ ثانیه آرام از بینی دم بگیر.'},
        {label: 'نگه‌داشتن نرم', sec: 7, cue: '۷ ثانیه بی‌فشار نگه دار.'},
        {label: 'بازدم طولانی', sec: 8, cue: '۸ ثانیه آهسته تا پایان بیرون بده.'},
      ];
  const safePhaseIdx = breathPhase % phases.length;
  const activePhase = phases[safePhaseIdx];

  useEffect(() => {
    if (!breathRunning || breathDone) return;
    const t = window.setTimeout(() => {
      if (breathSecLeft > 1) {
        setBreathSecLeft((s) => s - 1);
        return;
      }
      if (safePhaseIdx < phases.length - 1) {
        const nextIdx = (safePhaseIdx + 1) as 0 | 1 | 2;
        setBreathPhase(nextIdx);
        setBreathSecLeft(phases[nextIdx].sec);
        if (defaultChimeEnabled) ambientAudio.playGentleChime(396);
      } else if (breathRound < 4) {
        setBreathRound((r) => r + 1);
        setBreathPhase(0);
        setBreathSecLeft(phases[0].sec);
        if (defaultChimeEnabled) ambientAudio.playGentleChime(432);
      } else {
        setBreathRunning(false);
        setBreathDone(true);
        if (defaultChimeEnabled) ambientAudio.playGentleChime(528);
        triggerHaptic('success');
        onCompleteSession();
      }
    }, 1000);
    return () => window.clearTimeout(t);
  }, [breathRunning, breathDone, breathSecLeft, safePhaseIdx, phases, breathRound, defaultChimeEnabled, onCompleteSession]);

  const resetBreath = () => {
    setBreathRunning(false);
    setBreathDone(false);
    setBreathRound(1);
    setBreathPhase(0);
    setBreathSecLeft(phases[0].sec);
  };

  const toggleHabit = (id: string) => {
    triggerHaptic('light');
    setHabitsDone((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem(NIGHT_HABITS_KEY, JSON.stringify({date: getTodayKey(), ids: next}));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const saveDump = () => {
    try {
      localStorage.setItem(NIGHT_DUMP_KEY, JSON.stringify(dump));
    } catch {
      // ignore
    }
    setDumpSaved(true);
    triggerHaptic('success');
    onCompleteSession();
    window.setTimeout(() => setDumpSaved(false), 2600);
  };

  const currentShuffle = SHUFFLE_WORDS[wordIdx];
  const currentLetter = currentShuffle.letters[letterIdx % currentShuffle.letters.length];

  return (
    <div className="space-y-4">
      {/* Pane Selector */}
      <div className="flex items-center justify-center">
        <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-[#EFE8DC] dark:bg-[#1A2522] overflow-x-auto no-scrollbar max-w-full">
          {[
            {id: 'sleep' as const, label: 'برای به خواب رفتن'},
            {id: 'busy' as const, label: 'وقتی ذهن مشغول است'},
            {id: 'pain' as const, label: 'درد یا بیماری'},
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPane(tab.id)}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                pane === tab.id
                  ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                  : 'text-[#6E675C] dark:text-[#9EB0AA]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* PANE 1: FALLING ASLEEP */}
      {pane === 'sleep' && (
        <div className="space-y-4 animate-enter">
          {/* 4-7-8 Breathing Card (Dark Night-Friendly) */}
          <div className="rounded-3xl bg-[#111E1C] dark:bg-[#0D1615] border border-[#243B37] text-[#F4EFE6] p-5 sm:p-6 space-y-4 text-center">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#9EB0AA]">
              <span className="inline-flex items-center gap-1.5 font-bold text-[#78C6B7]">
                <Moon className="h-4 w-4" />
                <span>{gentleMode ? 'بازدم طولانی‌تر (نسخه‌ی نرم)' : 'تنفس ۴-۷-۸ خواب'}</span>
              </span>
              <span className="tabular-nums">
                دور {toPersianDigits(breathRound)} از ۴
              </span>
            </div>

            <div className="flex flex-col items-center py-2">
              <div
                className={`h-32 w-32 rounded-full bg-[#1C3833] border border-[#78C6B7]/35 flex flex-col items-center justify-center transition-transform duration-700 ${
                  breathRunning && safePhaseIdx === 0
                    ? 'scale-110'
                    : breathRunning && safePhaseIdx === phases.length - 1
                      ? 'scale-90'
                      : 'scale-100'
                }`}
              >
                {breathDone ? (
                  <>
                    <CheckCircle2 className="h-8 w-8 text-[#78C6B7]" />
                    <span className="text-xs font-bold mt-1">شب بخیر</span>
                  </>
                ) : (
                  <>
                    <span className="text-4xl font-bold tabular-nums text-[#78C6B7] leading-none">
                      {toPersianDigits(breathSecLeft)}
                    </span>
                    <span className="text-xs font-bold text-[#E6ECE9] mt-1.5">
                      {activePhase.label}
                    </span>
                  </>
                )}
              </div>
              <p className="text-xs sm:text-sm text-[#BDD0CC] mt-3 max-w-sm leading-relaxed">
                {breathDone
                  ? 'چهار دور کامل شد. حالا چشم‌ها را ببند و آرامش را حس کن.'
                  : activePhase.cue}
              </p>
            </div>

            <button
              type="button"
              disabled={breathRunning}
              onClick={() => {
                const next = !gentleMode;
                setGentleMode(next);
                setBreathRunning(false);
                setBreathDone(false);
                setBreathRound(1);
                setBreathPhase(0);
                setBreathSecLeft(next ? 4 : 4);
              }}
              className="text-[11px] font-semibold text-[#E3BE7A] hover:underline cursor-pointer disabled:opacity-45"
            >
              {gentleMode
                ? 'بازگشت به ریتم کامل ۴-۷-۸'
                : 'تنگی نفس یا سرگیجه داری؟ فقط بازدم را طولانی‌تر کن'}
            </button>

            <div className="flex items-center justify-center gap-2 max-w-xs mx-auto">
              <button
                type="button"
                onClick={() => {
                  if (breathDone) resetBreath();
                  setBreathRunning((r) => !r);
                }}
                className="flex-1 min-h-[46px] rounded-2xl bg-[#78C6B7] text-[#0D1615] text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {breathRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                <span>{breathRunning ? 'توقف' : breathDone ? 'تکرار' : 'شروع ۴ دور'}</span>
              </button>
              <button
                type="button"
                onClick={resetBreath}
                aria-label="بازنشانی"
                className="flex h-[46px] w-[46px] items-center justify-center rounded-2xl bg-[#1C2C29] text-[#BDD0CC] cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Forehead-to-toes release stepper */}
          <div className="sanctuary-surface rounded-3xl p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm sm:text-base font-extrabold text-[#221F1A] dark:text-[#F4EFE6]">
                رها کردن بدن (از پیشانی تا انگشتان پا)
              </h3>
              <span className="text-xs font-bold text-[#14635C] dark:text-[#78C6B7] tabular-nums">
                {toPersianDigits(releaseIdx + 1)}/{toPersianDigits(FOREHEAD_TO_TOES.length)}
              </span>
            </div>
            <div className="rounded-2xl bg-[#FAF6F0] dark:bg-[#131C1A] border border-[#EDE6DA] dark:border-[#243430] p-4 space-y-1">
              <p className="text-sm font-bold text-[#14635C] dark:text-[#78C6B7]">
                {FOREHEAD_TO_TOES[releaseIdx].part}
              </p>
              <p className="text-xs sm:text-sm text-[#221F1A] dark:text-[#F4EFE6] leading-relaxed">
                {FOREHEAD_TO_TOES[releaseIdx].cue}
              </p>
            </div>
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={releaseIdx === 0}
                onClick={() => setReleaseIdx((i) => Math.max(0, i - 1))}
                className="min-h-[40px] px-4 rounded-xl bg-[#F2EBE0] dark:bg-[#202D2A] text-xs font-bold cursor-pointer disabled:opacity-40"
              >
                قبلی
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  if (releaseIdx < FOREHEAD_TO_TOES.length - 1) setReleaseIdx((i) => i + 1);
                  else {
                    setReleaseIdx(0);
                    onCompleteSession();
                  }
                }}
                className="min-h-[40px] px-5 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-xs font-bold cursor-pointer"
              >
                {releaseIdx < FOREHEAD_TO_TOES.length - 1 ? 'قسمت بعد (با بازدم)' : 'پایان و بازگشت به اول'}
              </button>
            </div>
          </div>

          {/* 20-minute awake rule */}
          <div className="sanctuary-surface rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                اگر بعد از حدود ۲۰ دقیقه خوابتان نبرد
              </h3>
              <p className="text-xs text-[#5C5347] dark:text-[#B6C2BC] leading-relaxed">
                از تخت بلند شوید، در نور کم یک کار آرام انجام دهید و وقتی خواب‌آلود شدید برگردید. به ساعت نگاه نکنید.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAwakeMode((v) => !v)}
              className="min-h-[42px] px-4 rounded-xl bg-[#E2F1EE] dark:bg-[#1B332E] text-xs font-bold text-[#14635C] dark:text-[#78C6B7] whitespace-nowrap cursor-pointer shrink-0"
            >
              {awakeMode ? 'بستن صفحه‌ی آرام' : 'صفحه‌ی تاریک (بدون ساعت)'}
            </button>
          </div>

          {awakeMode && (
            <div className="fixed inset-0 z-[95] bg-[#0B1211] text-[#D8E2DE] flex flex-col items-center justify-center p-6 text-center space-y-6">
              <Moon className="h-10 w-10 text-[#78C6B7] animate-relax-wave" />
              <div className="space-y-2 max-w-sm">
                <p className="text-lg font-bold">هیچ عجله‌ای نیست؛ ساعت پنهان است</p>
                <p className="text-sm text-[#9EB0AA] leading-relaxed">
                  در نور کم، یک کار ساده مثل ورق زدن کتاب آرام یا نوشیدن یک جرعه آب انجام بده. هر وقت پلک‌هایت سنگین شد، به تخت برگرد.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAwakeMode(false)}
                className="min-h-[46px] px-6 rounded-2xl bg-[#1D3530] text-[#78C6B7] text-sm font-bold cursor-pointer"
              >
                بازگشت به برنامه
              </button>
            </div>
          )}
        </div>
      )}

      {/* PANE 2: BUSY MIND (WORD GAME + BRAIN DUMP) */}
      {pane === 'busy' && (
        <div className="space-y-4 animate-enter">
          {/* Cognitive Shuffle Word Game */}
          <div className="sanctuary-surface rounded-3xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm sm:text-base font-extrabold text-[#221F1A] dark:text-[#F4EFE6]">
                  بازی کلمات برای خواب (تخلیه‌ی ذهن شلوغ)
                </h3>
                <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA] mt-0.5">
                  برای هر حرف یک کلمه، چند کلمه‌ی بی‌ربط بساز و تصویرش را آرام در ذهنت ببین.
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F2EBE0] dark:bg-[#202D2A]">
                {SHUFFLE_WORDS.map((w, idx) => (
                  <button
                    key={w.word}
                    type="button"
                    onClick={() => {
                      setWordIdx(idx);
                      setLetterIdx(0);
                    }}
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-bold cursor-pointer ${
                      wordIdx === idx
                        ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                        : 'text-[#5C5347] dark:text-[#B6C2BC]'
                    }`}
                  >
                    {w.word}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl bg-[#FAF6F0] dark:bg-[#131C1A] border border-[#E4DACA] dark:border-[#2A3B37] p-5 text-center space-y-3">
              <p className="text-xs text-[#7A6F61] dark:text-[#8B9992]">حرف فعلی:</p>
              <p className="text-5xl font-extrabold text-[#14635C] dark:text-[#78C6B7]">
                {currentLetter.ch}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                {currentLetter.ideas.map((idea) => (
                  <span
                    key={idea}
                    className="rounded-xl bg-[#E2F1EE] dark:bg-[#1B332E] text-[#14534A] dark:text-[#A8DFD4] px-3.5 py-2 text-xs sm:text-sm font-semibold"
                  >
                    {idea}
                  </span>
                ))}
              </div>
              <p className="text-[11px] text-[#7A6F61] dark:text-[#8B9992]">
                یک تصویر ساده از هرکدام در ذهنت بساز، بعد به حرف بعدی برو.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setLetterIdx((i) => (i + 1) % currentShuffle.letters.length);
              }}
              className="w-full min-h-[46px] rounded-2xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              <span>حرف بعدی از «{currentShuffle.word}»</span>
            </button>
          </div>

          {/* Pre-sleep brain dump */}
          <div className="sanctuary-surface rounded-3xl p-5 space-y-3">
            <h3 className="text-sm sm:text-base font-extrabold text-[#221F1A] dark:text-[#F4EFE6]">
              تخلیه‌ی ذهن پیش از خواب
            </h3>
            <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA]">
              نگرانی‌ها و کارهای فردا را این‌جا بگذار تا مغزت مطمئن شود فراموش نمی‌شوند.
            </p>
            <textarea
              rows={3}
              value={dump.worries}
              onChange={(e) => setDump({...dump, worries: e.target.value})}
              placeholder="نگرانی‌هایی که الان در سرم می‌چرخند..."
              className="w-full rounded-2xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#101716] p-3 text-sm"
            />
            <textarea
              rows={2}
              value={dump.tomorrow}
              onChange={(e) => setDump({...dump, tomorrow: e.target.value})}
              placeholder="کارهای مهم فردا (فقط یادآوری کوتاه)..."
              className="w-full rounded-2xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#101716] p-3 text-sm"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={saveDump}
                className="flex-1 min-h-[44px] rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-xs sm:text-sm font-bold cursor-pointer"
              >
                {dumpSaved ? 'ذخیره شد · خیال ذهنت راحت!' : 'ذخیره و سپردن به فردا'}
              </button>
              {(dump.worries || dump.tomorrow) && (
                <button
                  type="button"
                  onClick={() => {
                    setDump({worries: '', tomorrow: ''});
                    try {
                      localStorage.removeItem(NIGHT_DUMP_KEY);
                    } catch {
                      // ignore
                    }
                  }}
                  aria-label="پاک کردن"
                  className="flex h-[44px] w-[44px] items-center justify-center rounded-xl bg-[#F6E8E5] dark:bg-[#311F1C] text-[#9E473C] cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* PANE 3: PAIN OR ILLNESS */}
      {pane === 'pain' && (
        <div className="space-y-3 animate-enter">
          {[
            {
              title: 'وضعیت بدن و بالش',
              body: 'به پهلو، یک بالش بین زانوها بگذارید و به پشت، زیر زانوها. برای سرفه، گرفتگی بینی یا ترش کردن معده، بالاتنه را کمی بالاتر ببرید.',
            },
            {
              title: 'گرمای ملایم (کمپرس ولرم)',
              body: 'کمپرس ولرم می‌تواند گرفتگی و درد عضلانی را کمتر کند. روی تورم تازه، التهاب یا پوست بی‌حس گرما نگذارید.',
            },
            {
              title: 'ایمنی مصرف دارو',
              body: 'مسکن را فقط طبق دستور پزشک یا برچسب مصرف کنید. قرص خواب یا داروی گیاهی را بدون مشورت اضافه نکنید، چون ممکن است با داروهای دیگر تداخل داشته باشد.',
            },
          ].map((card) => (
            <div
              key={card.title}
              className="sanctuary-surface rounded-2xl p-4 sm:p-5 space-y-1.5"
            >
              <div className="flex items-center gap-2 text-[#14635C] dark:text-[#78C6B7]">
                <HeartPulse className="h-4 w-4 shrink-0" />
                <h3 className="text-sm font-extrabold text-[#221F1A] dark:text-[#F4EFE6]">
                  {card.title}
                </h3>
              </div>
              <p className="text-xs sm:text-sm text-[#5C5347] dark:text-[#B6C2BC] leading-relaxed">
                {card.body}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Always-accessible Helpful Sleep Habits */}
      <div className="sanctuary-surface rounded-3xl p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-[#221F1A] dark:text-[#F4EFE6]">
            عادت‌های کمک‌کننده‌ی امشب
          </h3>
          <span className="text-xs font-bold text-[#14635C] dark:text-[#78C6B7] tabular-nums">
            {toPersianDigits(habitsDone.length)}/{toPersianDigits(HABIT_ITEMS.length)}
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {HABIT_ITEMS.map((item) => {
            const done = habitsDone.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => toggleHabit(item.id)}
                className={`min-h-[48px] px-3.5 py-2.5 rounded-2xl border text-right text-xs font-semibold flex items-center gap-2.5 cursor-pointer transition-colors ${
                  done
                    ? 'bg-[#E2F1EE] dark:bg-[#1B332E] border-[#14635C]/30 text-[#14534A] dark:text-[#A8DFD4]'
                    : 'bg-[#FAF6F0] dark:bg-[#131C1A] border-[#EDE6DA] dark:border-[#243430] text-[#221F1A] dark:text-[#F4EFE6]'
                }`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${
                    done
                      ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0D1615]'
                      : 'bg-white dark:bg-[#182220] text-transparent border border-[#DFD6C7] dark:border-[#2A3B37]'
                  }`}
                >
                  <Check className="h-3.5 w-3.5" />
                </span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Clear Safety & Emergency Notice */}
      <div className="rounded-2xl border border-[#E7C2BA] dark:border-[#4B2C27] bg-[#FCECE9]/75 dark:bg-[#2A1B18] p-4 space-y-1.5 text-xs text-[#7E3026] dark:text-[#F0B4AA] leading-relaxed">
        <div className="flex items-center gap-2 font-bold">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>تذکر مهم سلامتی</span>
        </div>
        <p>
          این برنامه نمی‌تواند علت درد یا بی‌خوابی را تشخیص دهد. اگر بی‌خوابی دست‌کم سه شب در هفته و بیش از سه ماه ادامه داشت، یا درد مرتب بیدارتان می‌کند، به پزشک مراجعه کنید.
        </p>
        <p className="font-bold flex items-start gap-1.5 pt-0.5">
          <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            درد قفسه‌ی سینه، تنگی نفس شدید یا درد ناگهانی و بسیار شدید اورژانسی است (در ایران با اورژانس ۱۱۵ تماس بگیرید).
          </span>
        </p>
      </div>
    </div>
  );
}
