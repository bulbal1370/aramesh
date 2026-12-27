import {useState} from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Grid3x3,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Stethoscope,
} from 'lucide-react';
import {
  CLINICAL_SPECIALIST_TESTS,
  RAVEN_MATRIX_PUZZLES,
  type RavenPuzzle,
} from '../data/psychTestsExtra';
import {toPersianDigits} from '../lib/storage';
import {triggerHaptic} from '../lib/eitaaSdk';

interface StarterBundleCardProps {
  completedIds: Set<string>;
  onStartTest: (testId: string) => void;
}

const STARTER_ITEMS = [
  {id: 'big5', title: 'پنج عامل بزرگ (NEO)', hint: 'شخصیت با پشتوانه‌ی علمی قوی'},
  {id: 'via', title: 'نقاط قوت منش (VIA)', hint: 'شناخت توانمندی‌های درونی'},
  {id: 'attachment', title: 'سبک دلبستگی (ECR-R)', hint: 'الگوی تو در روابط نزدیک'},
];

export function StarterBundleCard({completedIds, onStartTest}: StarterBundleCardProps) {
  const doneCount = STARTER_ITEMS.filter((i) => completedIds.has(i.id)).length;

  return (
    <section className="sanctuary-surface rounded-3xl p-5 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="space-y-1 max-w-2xl">
          <p className="text-xs font-semibold text-[#14534A] dark:text-[#75C2B2] inline-flex items-center gap-1.5">
            <Compass className="h-4 w-4" />
            <span>پیشنهاد شروع برای خودشناسی عمیق</span>
          </p>
          <h3 className="font-companion-literary text-lg sm:text-xl font-semibold text-[#221F1A] dark:text-[#F4EFE6]">
            ترکیب سه‌گانه‌ی پنج عامل بزرگ، VIA و سبک دلبستگی
          </h3>
          <p className="text-xs text-[#5C5347] dark:text-[#A4B3AE] leading-relaxed">
            نتیجه‌ی آزمون‌ها را توصیفی از گرایش‌های فعلی خود بدان، نه برچسبی قطعی. برای شروع، این سه آزمون علمی کنار هم تصویری متعادل از شخصیت، توانمندی‌ها و روابطت می‌سازند.
          </p>
        </div>
        <p className="text-xs font-semibold text-[#7A6F61] dark:text-[#8E9F99] tabular-nums shrink-0">
          {toPersianDigits(doneCount)} از {toPersianDigits(STARTER_ITEMS.length)} تکمیل شده
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {STARTER_ITEMS.map((item) => {
          const done = completedIds.has(item.id);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                triggerHaptic('select');
                onStartTest(item.id);
              }}
              className={`min-h-[68px] text-right rounded-2xl p-4 border transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                done
                  ? 'border-[#14534A]/35 dark:border-[#75C2B2]/35 bg-[#E7F1EE]/70 dark:bg-[#19302B]/70'
                  : 'border-[#E4DACA] dark:border-[#2A3B37] bg-[#FAF6F0]/80 dark:bg-[#16211E] hover:border-[#14534A]/50 dark:hover:border-[#75C2B2]/50'
              }`}
            >
              <div className="min-w-0 space-y-0.5">
                <p className="text-sm font-bold text-[#221F1A] dark:text-[#F4EFE6] truncate">
                  {item.title}
                </p>
                <p className="text-[11px] text-[#6E7D79] dark:text-[#8E9F99] truncate">
                  {item.hint}
                </p>
              </div>
              <span
                className={`h-8 w-8 rounded-full inline-flex items-center justify-center shrink-0 ${
                  done
                    ? 'bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1412]'
                    : 'bg-[#F0E9DE] dark:bg-[#22302C] text-[#14534A] dark:text-[#75C2B2]'
                }`}
              >
                {done ? <Check className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

type RavenCell = RavenPuzzle['cells'][number];

function RavenShapeGlyph({
  shape,
  fill,
  cx,
  cy,
  size,
  rotate = 0,
  uid,
}: {
  shape: RavenCell['shape'];
  fill: RavenCell['fill'];
  cx: number;
  cy: number;
  size: number;
  rotate?: number;
  uid: string;
}) {
  const half = size / 2;
  const clipId = `raven-half-${uid}`;

  const renderGeom = (props: React.SVGProps<SVGElement>) => {
    if (shape === 'circle') {
      return <circle cx={cx} cy={cy} r={half} {...(props as React.SVGProps<SVGCircleElement>)} />;
    }
    if (shape === 'square') {
      return (
        <rect
          x={cx - half}
          y={cy - half}
          width={size}
          height={size}
          rx={2}
          {...(props as React.SVGProps<SVGRectElement>)}
        />
      );
    }
    if (shape === 'triangle') {
      const pts = `${cx},${cy - half} ${cx - half},${cy + half * 0.85} ${cx + half},${cy + half * 0.85}`;
      return <polygon points={pts} {...(props as React.SVGProps<SVGPolygonElement>)} />;
    }
    const pts = `${cx},${cy - half} ${cx + half},${cy} ${cx},${cy + half} ${cx - half},${cy}`;
    return <polygon points={pts} {...(props as React.SVGProps<SVGPolygonElement>)} />;
  };

  const transform = rotate ? `rotate(${rotate} ${cx} ${cy})` : undefined;

  return (
    <g transform={transform}>
      {fill === 'half' && (
        <defs>
          <clipPath id={clipId}>
            <rect x={cx - half - 2} y={cy - half - 2} width={half + 2} height={size + 4} />
          </clipPath>
        </defs>
      )}
      {renderGeom({
        fill: fill === 'solid' ? 'currentColor' : 'none',
        stroke: 'currentColor',
        strokeWidth: 2.2,
        strokeLinejoin: 'round',
      })}
      {fill === 'half' &&
        renderGeom({
          fill: 'currentColor',
          stroke: 'none',
          clipPath: `url(#${clipId})`,
        })}
    </g>
  );
}

function RavenCellGraphic({cell, uid}: {cell: RavenCell; uid: string}) {
  const positions: Array<[number, number]> =
    cell.count === 1
      ? [[40, 40]]
      : cell.count === 2
        ? [
            [25, 40],
            [55, 40],
          ]
        : [
            [40, 23],
            [24, 54],
            [56, 54],
          ];
  const size = cell.count === 1 ? 34 : cell.count === 2 ? 22 : 19;

  return (
    <svg
      viewBox="0 0 80 80"
      className="w-full h-full max-w-[68px] max-h-[68px] text-[#14534A] dark:text-[#75C2B2]"
      aria-hidden="true"
    >
      {positions.map(([cx, cy], idx) => (
        <RavenShapeGlyph
          key={idx}
          shape={cell.shape}
          fill={cell.fill}
          cx={cx}
          cy={cy}
          size={size}
          rotate={cell.rotate}
          uid={`${uid}-${idx}`}
        />
      ))}
    </svg>
  );
}

export function RavenVisualChallenge() {
  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [showSummary, setShowSummary] = useState(false);

  const puzzle = RAVEN_MATRIX_PUZZLES[puzzleIdx];
  const selected = answers[puzzle.id];
  const isAnswered = selected !== undefined;
  const isCorrect = selected === puzzle.answerIdx;

  const answeredCount = RAVEN_MATRIX_PUZZLES.filter((p) => answers[p.id] !== undefined).length;
  const correctCount = RAVEN_MATRIX_PUZZLES.filter((p) => answers[p.id] === p.answerIdx).length;

  const handleSelect = (optIdx: number) => {
    setAnswers((prev) => ({...prev, [puzzle.id]: optIdx}));
    if (optIdx === puzzle.answerIdx) triggerHaptic('success');
    else triggerHaptic('light');
  };

  const handleReset = () => {
    setAnswers({});
    setPuzzleIdx(0);
    setShowSummary(false);
    triggerHaptic('select');
  };

  return (
    <section className="sanctuary-surface rounded-3xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="space-y-1 max-w-2xl">
          <p className="text-xs font-semibold text-[#2E5C8A] dark:text-[#8EC0EE] inline-flex items-center gap-1.5">
            <Grid3x3 className="h-4 w-4" />
            <span>تمرین دیداری و استدلال الگو · الهام‌گرفته از ریون</span>
          </p>
          <h3 className="font-companion-literary text-lg sm:text-xl font-semibold text-[#221F1A] dark:text-[#F4EFE6]">
            چالش ماتریس‌های تصویری ({toPersianDigits(RAVEN_MATRIX_PUZZLES.length)} معما)
          </h3>
          <p className="text-xs text-[#6E7D79] dark:text-[#8E9F99] leading-relaxed">
            این تمرین برای سرگرمی ذهنی و آشنایی با منطق ماتریس‌های ریون طراحی شده و آزمون رسمی یا سنجش قطعی بهره هوشی (IQ) نیست.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <span className="text-xs font-semibold text-[#7A6F61] dark:text-[#8E9F99] tabular-nums">
            درست: {toPersianDigits(correctCount)} از {toPersianDigits(RAVEN_MATRIX_PUZZLES.length)}
          </span>
          {answeredCount > 0 && (
            <button
              type="button"
              onClick={handleReset}
              className="min-h-[38px] px-3 rounded-xl bg-[#F0E9DE] dark:bg-[#1B2623] text-xs font-semibold text-[#4C443A] dark:text-[#C5D1CC] inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>از نو</span>
            </button>
          )}
        </div>
      </div>

      {showSummary ? (
        <div className="rounded-2xl bg-[#FAF6F0] dark:bg-[#16211E] border border-[#E4DACA] dark:border-[#2A3B37] p-6 text-center space-y-3">
          <Sparkles className="h-7 w-7 text-[#14534A] dark:text-[#75C2B2] mx-auto" />
          <p className="text-base font-bold text-[#221F1A] dark:text-[#F4EFE6] tabular-nums">
            {toPersianDigits(correctCount)} پاسخ درست از {toPersianDigits(RAVEN_MATRIX_PUZZLES.length)} معما
          </p>
          <p className="text-xs text-[#5C5347] dark:text-[#A4B3AE] max-w-md mx-auto leading-relaxed">
            {correctCount >= 5
              ? 'الگوهای تعداد، پرشدگی و چرخش را بسیار دقیق تشخیص دادی. آفرین به تمرکزت!'
              : correctCount >= 3
                ? 'شروع خیلی خوبی بود! می‌توانی با مرور توضیح هر معما، الگوی سه‌تایی را دوباره امتحان کنی.'
                : 'این معماها فقط برای بازی و آشنایی ذهنی هستند؛ با یک مرور آرام خیلی سریع‌تر الگوی هر ردیف به چشمت می‌آید.'}
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowSummary(false)}
              className="min-h-[42px] px-4 rounded-xl bg-[#F0E9DE] dark:bg-[#1B2623] text-xs font-semibold text-[#221F1A] dark:text-[#F4EFE6] cursor-pointer"
            >
              مرور معماها
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="min-h-[42px] px-4 rounded-xl bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1412] text-xs font-semibold cursor-pointer"
            >
              شروع دوباره
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* 3x3 Matrix */}
          <div className="lg:col-span-6 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[#221F1A] dark:text-[#F4EFE6]">{puzzle.title}</span>
              <span className="text-[#7A6F61] dark:text-[#8E9F99] tabular-nums">
                معمای {toPersianDigits(puzzleIdx + 1)} از {toPersianDigits(RAVEN_MATRIX_PUZZLES.length)}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 sm:gap-2.5 p-3 rounded-2xl bg-[#FAF6F0] dark:bg-[#141F1C] border border-[#E4DACA] dark:border-[#2A3B37]">
              {puzzle.cells.map((cell, idx) => (
                <div
                  key={idx}
                  className="aspect-square rounded-xl bg-white dark:bg-[#1B2724] border border-[#E4DACA] dark:border-[#2A3B37] flex items-center justify-center p-2"
                >
                  <RavenCellGraphic cell={cell} uid={`p${puzzle.id}-c${idx}`} />
                </div>
              ))}
              <div
                className={`aspect-square rounded-xl border-2 border-dashed flex items-center justify-center p-2 transition-colors ${
                  isAnswered
                    ? isCorrect
                      ? 'border-[#14534A] dark:border-[#75C2B2] bg-[#E7F1EE] dark:bg-[#19302B]'
                      : 'border-[#9E473C] dark:border-[#E1988E] bg-[#F7EAE7] dark:bg-[#311F1C]'
                    : 'border-[#C7B9A4] dark:border-[#3A4D48] bg-[#F5EFE6] dark:bg-[#182220]'
                }`}
              >
                {isAnswered ? (
                  <RavenCellGraphic
                    cell={puzzle.options[selected]}
                    uid={`p${puzzle.id}-sel`}
                  />
                ) : (
                  <span className="text-2xl font-bold text-[#7A6F61] dark:text-[#8E9F99]">؟</span>
                )}
              </div>
            </div>
          </div>

          {/* Options + feedback */}
          <div className="lg:col-span-6 space-y-4">
            <p className="text-xs text-[#5C5347] dark:text-[#A4B3AE]">
              کدام گزینه جای علامت «؟» را در ردیف سوم کامل می‌کند؟
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2.5">
              {puzzle.options.map((opt, idx) => {
                const picked = selected === idx;
                const rightOpt = idx === puzzle.answerIdx;
                let borderCls =
                  'border-[#E4DACA] dark:border-[#2A3B37] bg-white dark:bg-[#182220] hover:border-[#14534A]/60 dark:hover:border-[#75C2B2]/60';
                if (isAnswered) {
                  if (rightOpt) {
                    borderCls =
                      'border-[#14534A] dark:border-[#75C2B2] bg-[#E7F1EE] dark:bg-[#19302B]';
                  } else if (picked) {
                    borderCls =
                      'border-[#9E473C] dark:border-[#E1988E] bg-[#F7EAE7] dark:bg-[#311F1C]';
                  }
                }
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSelect(idx)}
                    aria-label={`گزینه ${toPersianDigits(idx + 1)}`}
                    className={`min-h-[88px] rounded-2xl border-2 p-2.5 flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${borderCls}`}
                  >
                    <div className="w-12 h-12 flex items-center justify-center">
                      <RavenCellGraphic cell={opt} uid={`p${puzzle.id}-o${idx}`} />
                    </div>
                    <span className="text-[11px] font-semibold text-[#5C5347] dark:text-[#A4B3AE] tabular-nums">
                      گزینه {toPersianDigits(idx + 1)}
                    </span>
                  </button>
                );
              })}
            </div>

            {isAnswered && (
              <div
                className={`rounded-2xl p-4 text-xs leading-relaxed ${
                  isCorrect
                    ? 'bg-[#E7F1EE] dark:bg-[#19302B] text-[#14534A] dark:text-[#A7E2D5]'
                    : 'bg-[#F7EAE7] dark:bg-[#311F1C] text-[#7A352C] dark:text-[#EBC2BC]'
                }`}
              >
                <p className="font-bold mb-1">
                  {isCorrect ? 'دقیق و درست!' : `پاسخ درست: گزینه ${toPersianDigits(puzzle.answerIdx + 1)}`}
                </p>
                <p>{puzzle.explanation}</p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-1.5">
                {RAVEN_MATRIX_PUZZLES.map((p, idx) => {
                  const ans = answers[p.id];
                  const active = idx === puzzleIdx;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPuzzleIdx(idx)}
                      aria-label={`رفتن به معمای ${toPersianDigits(idx + 1)}`}
                      className={`h-8 w-8 rounded-lg text-xs font-semibold tabular-nums cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1412]'
                          : ans === p.answerIdx
                            ? 'bg-[#E7F1EE] dark:bg-[#19302B] text-[#14534A] dark:text-[#75C2B2]'
                            : ans !== undefined
                              ? 'bg-[#F7EAE7] dark:bg-[#311F1C] text-[#9E473C] dark:text-[#E1988E]'
                              : 'bg-[#F0E9DE] dark:bg-[#1B2623] text-[#5C5347] dark:text-[#A4B3AE]'
                      }`}
                    >
                      {toPersianDigits(idx + 1)}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={puzzleIdx === 0}
                  onClick={() => setPuzzleIdx((i) => Math.max(0, i - 1))}
                  className="min-h-[40px] px-3 rounded-xl bg-[#F0E9DE] dark:bg-[#1B2623] text-xs font-semibold text-[#4C443A] dark:text-[#C5D1CC] disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronRight className="h-4 w-4" />
                  <span>قبلی</span>
                </button>
                {puzzleIdx < RAVEN_MATRIX_PUZZLES.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setPuzzleIdx((i) => Math.min(RAVEN_MATRIX_PUZZLES.length - 1, i + 1))}
                    className="min-h-[40px] px-3.5 rounded-xl bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1412] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>بعدی</span>
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowSummary(true)}
                    className="min-h-[40px] px-3.5 rounded-xl bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1412] text-xs font-semibold cursor-pointer"
                  >
                    جمع‌بندی
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

interface ClinicalSpecialistCardsProps {
  onOpenExperts: () => void;
}

export function ClinicalSpecialistCards({onOpenExperts}: ClinicalSpecialistCardsProps) {
  return (
    <section className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 px-1">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[#8C5F20] dark:text-[#DDB976] inline-flex items-center gap-1.5">
            <ShieldAlert className="h-4 w-4" />
            <span>آزمون‌های تخصصی و نیازمند تفسیر متخصص</span>
          </p>
          <h3 className="font-companion-literary text-lg sm:text-xl font-semibold text-[#221F1A] dark:text-[#F4EFE6]">
            MMPI، میلون (MCMI) و هوش وکسلر (WAIS)
          </h3>
          <p className="text-xs text-[#6E7D79] dark:text-[#8E9F99] max-w-2xl leading-relaxed">
            این ابزارها بالینی و تخصصی‌اند؛ اجرای خودکار یا تفسیر غیرحرفه‌ای آن‌ها علمی نیست. در اینجا فقط با کاربرد هرکدام آشنا می‌شوی.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenExperts}
          className="min-h-[42px] px-4 rounded-xl bg-[#F0E9DE] dark:bg-[#1B2623] text-xs font-semibold text-[#14534A] dark:text-[#75C2B2] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap self-start sm:self-auto"
        >
          <Stethoscope className="h-4 w-4" />
          <span>مشورت با متخصص</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {CLINICAL_SPECIALIST_TESTS.map((item) => (
          <article
            key={item.id}
            className="sanctuary-surface rounded-3xl p-5 flex flex-col justify-between gap-4"
          >
            <div className="space-y-2">
              <p className="text-[11px] text-[#7A6F61] dark:text-[#8E9F99]">
                {item.group} · {item.code}
              </p>
              <h4 className="text-base font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                {item.title}
              </h4>
              <p className="text-xs text-[#5C5347] dark:text-[#A4B3AE] leading-relaxed">
                {item.summary}
              </p>
              <ul className="space-y-1 pt-1 text-[11px] text-[#6E7D79] dark:text-[#8E9F99]">
                {item.measures.map((m, idx) => (
                  <li key={idx}>• {m}</li>
                ))}
              </ul>
            </div>

            <p className="pt-3 border-t border-[#ECE3D5] dark:border-[#263530] text-[11px] text-[#8C5F20] dark:text-[#DDB976] leading-relaxed">
              {item.whySpecialistOnly}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}
