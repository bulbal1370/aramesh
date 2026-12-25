import {useEffect, useMemo, useState} from 'react';
import {
  Check,
  Eye,
  Grid3X3,
  Palette,
  RotateCcw,
  Shapes,
  Sparkles,
  Timer,
} from 'lucide-react';
import {ambientAudio} from '../lib/audioEngine';
import {toPersianDigits} from '../lib/storage';

interface QuickFocusGamesProps {
  chimeEnabled: boolean;
  onCompleteExercise?: () => void;
}

type ExerciseId = 'colors' | 'reverse' | 'shapes' | 'eyerest' | 'numbers';

const COLOR_TARGETS = [
  {id: 'blue', label: 'آبی', hex: '#2E6FA8', soft: 'bg-[#E6F1FA] dark:bg-[#192B3B]', text: 'text-[#1D4F7A] dark:text-[#98C7F0]'},
  {id: 'green', label: 'سبز', hex: '#1B7A5E', soft: 'bg-[#E3F4EE] dark:bg-[#152D26]', text: 'text-[#125641] dark:text-[#86D1BA]'},
  {id: 'yellow', label: 'زرد', hex: '#C4911C', soft: 'bg-[#FCF4DF] dark:bg-[#2E2614]', text: 'text-[#87610B] dark:text-[#F0CF7F]'},
  {id: 'red', label: 'قرمز', hex: '#B84237', soft: 'bg-[#FCECE9] dark:bg-[#311F1C]', text: 'text-[#8A2C23] dark:text-[#F0A69E]'},
  {id: 'white', label: 'سفید', hex: '#8F9C98', soft: 'bg-[#EFF3F1] dark:bg-[#1F2926]', text: 'text-[#42504C] dark:text-[#DCE5E2]'},
  {id: 'orange', label: 'نارنجی', hex: '#C96A29', soft: 'bg-[#FCEEE4] dark:bg-[#302218]', text: 'text-[#8C4514] dark:text-[#F2BA91]'},
] as const;

const SHAPE_TARGETS = [
  {id: 'circle', label: 'دایره', example: 'مثل ساعت، فنجان یا کلید چراغ'},
  {id: 'rect', label: 'مربع یا مستطیل', example: 'مثل کتاب، در یا قاب عکس'},
  {id: 'line', label: 'خط صاف', example: 'مثل لبه میز، پنجره یا کاشی'},
  {id: 'soft', label: 'چیز نرم', example: 'مثل بالش، لباس یا پرده'},
] as const;

function shuffleNumbers(): number[] {
  const arr = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function QuickFocusGames({
  chimeEnabled,
  onCompleteExercise,
}: QuickFocusGamesProps) {
  const [active, setActive] = useState<ExerciseId>('colors');

  // 1) Color counting game
  const [colorIdx, setColorIdx] = useState(0);
  const [colorCount, setColorCount] = useState(0);
  const currentColor = COLOR_TARGETS[colorIdx];

  // 2) Reverse calm countdown (10 -> 0)
  const [revStart, setRevStart] = useState<10 | 20>(10);
  const [revVal, setRevVal] = useState(10);

  // 3) Shape finder
  const [foundShapes, setFoundShapes] = useState<string[]>([]);

  // 4) 20-second eye rest
  const [eyeRunning, setEyeRunning] = useState(false);
  const [eyeSec, setEyeSec] = useState(20);
  const [eyeDone, setEyeDone] = useState(false);

  // 5) 1-9 gentle tap grid
  const [gridNums, setGridNums] = useState<number[]>(() => shuffleNumbers());
  const [nextExpected, setNextExpected] = useState(1);

  useEffect(() => {
    if (!eyeRunning) return;
    const t = window.setTimeout(() => {
      if (eyeSec > 1) {
        setEyeSec((s) => s - 1);
      } else {
        setEyeRunning(false);
        setEyeDone(true);
        if (chimeEnabled) ambientAudio.playGentleChime(528);
        onCompleteExercise?.();
      }
    }, 1000);
    return () => window.clearTimeout(t);
  }, [eyeRunning, eyeSec, chimeEnabled, onCompleteExercise]);

  const exerciseCards: Array<{
    id: ExerciseId;
    title: string;
    subtitle: string;
    icon: typeof Palette;
  }> = useMemo(
    () => [
      {id: 'colors', title: 'شمارش رنگ‌ها', subtitle: '۵ چیز هم‌رنگ پیدا کن', icon: Palette},
      {id: 'shapes', title: 'پیدا کردن شکل‌ها', subtitle: '۴ شکل ساده دور و برت', icon: Shapes},
      {id: 'numbers', title: 'لمس ۱ تا ۹', subtitle: 'بازی کوتاه برای تمرکز', icon: Grid3X3},
      {id: 'reverse', title: 'شمارش برعکس', subtitle: 'آرام از ۱۰ تا ۰ بشمار', icon: Timer},
      {id: 'eyerest', title: 'استراحت چشم', subtitle: 'فقط ۲۰ ثانیه نگاه به دور', icon: Eye},
    ],
    [],
  );

  const playTick = (freq = 480) => {
    if (chimeEnabled) ambientAudio.playGentleChime(freq);
  };

  const handleCountColor = () => {
    if (colorCount >= 5) return;
    const next = colorCount + 1;
    setColorCount(next);
    if (next === 5) {
      playTick(560);
      onCompleteExercise?.();
    } else {
      playTick(430 + next * 18);
    }
  };

  const handleNextColor = () => {
    setColorIdx((i) => (i + 1) % COLOR_TARGETS.length);
    setColorCount(0);
  };

  const handleToggleShape = (id: string) => {
    setFoundShapes((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      const next = [...prev, id];
      if (next.length === SHAPE_TARGETS.length) {
        playTick(560);
        onCompleteExercise?.();
      } else {
        playTick(460);
      }
      return next;
    });
  };

  const handleTapNumber = (num: number) => {
    if (num !== nextExpected) return;
    if (num === 9) {
      setNextExpected(10);
      playTick(580);
      onCompleteExercise?.();
    } else {
      setNextExpected(num + 1);
      playTick(400 + num * 18);
    }
  };

  const handleReverseTap = () => {
    if (revVal <= 0) return;
    const next = revVal - 1;
    setRevVal(next);
    if (next === 0) {
      playTick(528);
      onCompleteExercise?.();
    } else {
      playTick(420);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Selector list */}
      <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
        {exerciseCards.map((item) => {
          const Icon = item.icon;
          const isActive = active === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActive(item.id)}
              className={`w-full text-right p-4 rounded-2xl border flex items-center gap-3 cursor-pointer transition-colors ${
                isActive
                  ? 'bg-[#E3F4F0] dark:bg-[#19302B] border-[#0F6B5C] dark:border-[#75C2B2]'
                  : 'sanctuary-surface hover:border-[#0F6B5C]/40'
              }`}
            >
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  isActive
                    ? 'bg-[#0F6B5C] dark:bg-[#75C2B2] text-white dark:text-[#0C1311]'
                    : 'bg-[#EBF0EC] dark:bg-[#1B2925] text-[#0F6B5C] dark:text-[#75C2B2]'
                }`}
              >
                <Icon className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#17211F] dark:text-[#EEF2F0]">
                  {item.title}
                </p>
                <p className="text-xs text-[#6E7D79] dark:text-[#849690] mt-0.5">
                  {item.subtitle}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Interactive simple exercise canvas */}
      <div className="lg:col-span-7 sanctuary-surface rounded-3xl p-6 sm:p-8 min-h-[380px] flex flex-col justify-between gap-6">
        {active === 'colors' && (
          <>
            <div className="text-center space-y-2">
              <h2 className="text-lg font-bold text-[#17211F] dark:text-[#EEF2F0]">
                شمارش اشیاء رنگی اطراف
              </h2>
              <p className="text-sm text-[#52605C] dark:text-[#9EB0AA] leading-relaxed">
                سرت را بالا بیاور و دورت را نگاه کن. هر وقت یک چیز به این رنگ دیدی، روی دایره بزن!
              </p>
            </div>

            <div className="flex flex-col items-center gap-5">
              <div className={`inline-flex items-center gap-2.5 px-5 py-2.5 rounded-2xl ${currentColor.soft}`}>
                <span
                  className="h-5 w-5 rounded-full border border-black/15"
                  style={{backgroundColor: currentColor.hex}}
                />
                <span className={`text-base font-bold ${currentColor.text}`}>
                  رنگ: {currentColor.label}
                </span>
              </div>

              <button
                type="button"
                onClick={handleCountColor}
                disabled={colorCount >= 5}
                className="h-36 w-36 rounded-full border-4 flex flex-col items-center justify-center transition-transform active:scale-95 cursor-pointer disabled:cursor-default shadow-sm"
                style={{
                  borderColor: currentColor.hex,
                  backgroundColor: colorCount >= 5 ? `${currentColor.hex}22` : undefined,
                }}
              >
                {colorCount >= 5 ? (
                  <>
                    <Sparkles className="h-7 w-7 text-[#0F6B5C] dark:text-[#75C2B2]" />
                    <span className="text-sm font-bold text-[#0F6B5C] dark:text-[#75C2B2] mt-1">
                      آفرین! ۵ تا شد
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-4xl font-bold tabular-nums text-[#17211F] dark:text-[#EEF2F0]">
                      {toPersianDigits(colorCount)} / ۵
                    </span>
                    <span className="text-xs text-[#6E7D79] mt-1">پیدا کردم</span>
                  </>
                )}
              </button>

              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((dot) => (
                  <span
                    key={dot}
                    className="h-3 w-8 rounded-full transition-colors"
                    style={{
                      backgroundColor: dot <= colorCount ? currentColor.hex : 'rgba(120,140,132,0.22)',
                    }}
                  />
                ))}
              </div>
            </div>

            <div className="flex flex-wrap justify-center gap-2.5">
              <button
                type="button"
                onClick={handleNextColor}
                className="min-h-[44px] px-6 rounded-xl bg-[#0F6B5C] dark:bg-[#75C2B2] text-white dark:text-[#0C1311] text-sm font-semibold cursor-pointer"
              >
                رنگ بعدی
              </button>
              <button
                type="button"
                onClick={() => setColorCount(0)}
                className="min-h-[44px] px-4 inline-flex items-center gap-1.5 rounded-xl border border-[#DFE6E1] dark:border-[#23332F] text-sm text-[#52605C] dark:text-[#9EB0AA] cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                <span>از صفر</span>
              </button>
            </div>
          </>
        )}

        {active === 'shapes' && (
          <>
            <div className="text-center space-y-2">
              <h2 className="text-lg font-bold text-[#17211F] dark:text-[#EEF2F0]">
                پیدا کردن شکل‌های ساده اطراف
              </h2>
              <p className="text-sm text-[#52605C] dark:text-[#9EB0AA]">
                این ۴ شکل را در اتاق یا اطرافت پیدا کن و رویشان بزن تا تیک بخورند.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {SHAPE_TARGETS.map((sh) => {
                const done = foundShapes.includes(sh.id);
                return (
                  <button
                    key={sh.id}
                    type="button"
                    onClick={() => handleToggleShape(sh.id)}
                    className={`p-4 rounded-2xl border text-right flex items-start justify-between gap-3 cursor-pointer transition-colors ${
                      done
                        ? 'bg-[#E3F4F0] dark:bg-[#19302B] border-[#0F6B5C]'
                        : 'bg-[#F4F6F4] dark:bg-[#1B2925] border-transparent hover:border-[#0F6B5C]/40'
                    }`}
                  >
                    <div>
                      <p className="text-sm font-bold text-[#17211F] dark:text-[#EEF2F0]">
                        {sh.label}
                      </p>
                      <p className="text-xs text-[#6E7D79] dark:text-[#849690] mt-1">
                        {sh.example}
                      </p>
                    </div>
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                        done
                          ? 'bg-[#0F6B5C] dark:bg-[#75C2B2] text-white dark:text-[#0C1311]'
                          : 'border border-[#C9D3CE] dark:border-[#30433E]'
                      }`}
                    >
                      {done && <Check className="h-4 w-4" />}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-semibold text-[#0F6B5C] dark:text-[#75C2B2]">
                {foundShapes.length === SHAPE_TARGETS.length
                  ? 'عالی! هر ۴ شکل را پیدا کردی و ذهنت آرام‌تر شد.'
                  : `${toPersianDigits(foundShapes.length)} از ۴ شکل پیدا شد`}
              </p>
              <button
                type="button"
                onClick={() => setFoundShapes([])}
                className="min-h-[40px] px-4 rounded-xl border border-[#DFE6E1] dark:border-[#23332F] text-xs font-semibold cursor-pointer"
              >
                پاک کردن تیک‌ها
              </button>
            </div>
          </>
        )}

        {active === 'numbers' && (
          <>
            <div className="text-center space-y-2">
              <h2 className="text-lg font-bold text-[#17211F] dark:text-[#EEF2F0]">
                لمس آرام عددها از ۱ تا ۹
              </h2>
              <p className="text-sm text-[#52605C] dark:text-[#9EB0AA]">
                {nextExpected > 9
                  ? 'آفرین! با حوصله همه عددها را پیدا کردی.'
                  : `الان عدد «${toPersianDigits(nextExpected)}» را پیدا کن و بزن.`}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3 max-w-xs mx-auto w-full">
              {gridNums.map((num) => {
                const cleared = num < nextExpected;
                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() => handleTapNumber(num)}
                    disabled={cleared}
                    className={`h-16 sm:h-20 rounded-2xl text-2xl font-bold tabular-nums transition-all cursor-pointer ${
                      cleared
                        ? 'bg-[#E3F4F0] dark:bg-[#19302B] text-[#0F6B5C]/45 dark:text-[#75C2B2]/45 scale-95 cursor-default'
                        : 'bg-[#F4F6F4] dark:bg-[#1B2925] text-[#17211F] dark:text-[#EEF2F0] hover:bg-[#E3F4F0] dark:hover:bg-[#19302B] border border-[#DFE6E1] dark:border-[#23332F]'
                    }`}
                  >
                    {cleared ? <Check className="h-6 w-6 mx-auto" /> : toPersianDigits(num)}
                  </button>
                );
              })}
            </div>

            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => {
                  setGridNums(shuffleNumbers());
                  setNextExpected(1);
                }}
                className="min-h-[44px] px-6 inline-flex items-center gap-1.5 rounded-xl bg-[#0F6B5C] dark:bg-[#75C2B2] text-white dark:text-[#0C1311] text-sm font-semibold cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                <span>چینش جدید</span>
              </button>
            </div>
          </>
        )}

        {active === 'reverse' && (
          <>
            <div className="text-center space-y-2">
              <h2 className="text-lg font-bold text-[#17211F] dark:text-[#EEF2F0]">
                شمارش برعکس آرام
              </h2>
              <p className="text-sm text-[#52605C] dark:text-[#9EB0AA]">
                هر بار یک نفس آرام بکش و برای رفتن به عدد قبلی روی دایره بزن.
              </p>
            </div>

            <div className="flex flex-col items-center gap-5">
              <div className="inline-flex gap-2 p-1 rounded-xl bg-[#EBF0EC] dark:bg-[#1B2925]">
                {([10, 20] as const).map((start) => (
                  <button
                    key={start}
                    type="button"
                    onClick={() => {
                      setRevStart(start);
                      setRevVal(start);
                    }}
                    className={`min-h-[36px] px-4 rounded-lg text-xs font-semibold tabular-nums cursor-pointer ${
                      revStart === start
                        ? 'bg-[#0F6B5C] dark:bg-[#75C2B2] text-white dark:text-[#0C1311]'
                        : 'text-[#52605C] dark:text-[#9EB0AA]'
                    }`}
                  >
                    از {toPersianDigits(start)} تا ۰
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleReverseTap}
                disabled={revVal === 0}
                className="h-40 w-40 rounded-full bg-[#E3F4F0] dark:bg-[#19302B] border-2 border-[#0F6B5C]/40 dark:border-[#75C2B2]/40 flex flex-col items-center justify-center transition-transform active:scale-95 cursor-pointer disabled:cursor-default"
              >
                <span className="text-5xl font-bold tabular-nums text-[#0F6B5C] dark:text-[#75C2B2]">
                  {toPersianDigits(revVal)}
                </span>
                <span className="text-xs font-medium text-[#52605C] dark:text-[#9EB0AA] mt-2">
                  {revVal === 0 ? 'تمام شد، حالت چطوره؟' : 'بزن تا یکی کم شود'}
                </span>
              </button>
            </div>

            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => setRevVal(revStart)}
                className="min-h-[44px] px-5 inline-flex items-center gap-1.5 rounded-xl border border-[#DFE6E1] dark:border-[#23332F] text-sm text-[#52605C] dark:text-[#9EB0AA] cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                <span>شروع دوباره</span>
              </button>
            </div>
          </>
        )}

        {active === 'eyerest' && (
          <>
            <div className="text-center space-y-2">
              <h2 className="text-lg font-bold text-[#17211F] dark:text-[#EEF2F0]">
                استراحت ۲۰ ثانیه‌ای چشم و ذهن
              </h2>
              <p className="text-sm text-[#52605C] dark:text-[#9EB0AA] leading-relaxed">
                شروع را بزن، نگاهت را از صفحه بردار و ۲۰ ثانیه به یک جای دورتر (مثل پنجره یا دیوار مقابل) خیره شو.
              </p>
            </div>

            <div className="flex flex-col items-center gap-4">
              <div className="h-36 w-36 rounded-full bg-[#E3F4F0] dark:bg-[#19302B] flex flex-col items-center justify-center border-2 border-[#0F6B5C]/30 dark:border-[#75C2B2]/30">
                <span className="text-4xl font-bold tabular-nums text-[#0F6B5C] dark:text-[#75C2B2]">
                  {eyeDone ? 'تمام' : toPersianDigits(eyeSec)}
                </span>
                <span className="text-xs text-[#6E7D79] mt-1">
                  {eyeDone ? 'چشم‌ها تازه شد' : 'ثانیه'}
                </span>
              </div>
            </div>

            <div className="flex justify-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  if (eyeDone) {
                    setEyeSec(20);
                    setEyeDone(false);
                    setEyeRunning(true);
                  } else {
                    setEyeRunning((r) => !r);
                  }
                }}
                className="min-h-[46px] px-7 rounded-xl bg-[#0F6B5C] dark:bg-[#75C2B2] text-white dark:text-[#0C1311] text-sm font-bold cursor-pointer"
              >
                {eyeRunning ? 'توقف' : eyeDone ? 'تکرار دوباره' : 'شروع ۲۰ ثانیه'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setEyeRunning(false);
                  setEyeDone(false);
                  setEyeSec(20);
                }}
                className="min-h-[46px] px-4 rounded-xl border border-[#DFE6E1] dark:border-[#23332F] text-sm cursor-pointer"
              >
                از اول
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
