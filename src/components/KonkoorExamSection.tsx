import {useState} from 'react';
import {Check, GraduationCap, HeartHandshake, RotateCcw} from 'lucide-react';
import {KONKOOR_7DAY_PLAN} from '../data/content';
import {triggerHaptic} from '../lib/eitaaSdk';
import {toPersianDigits} from '../lib/storage';

const PARENT_TIPS = [
  {
    title: 'به‌جای «چقدر خوندی؟» بپرس «الان خسته نیستی؟»',
    desc: 'پرسیدن مدام درباره ساعت مطالعه، اضطراب فرزندتان را بیشتر و تمرکزش را کمتر می‌کند.',
  },
  {
    title: 'مقایسه با بقیه را کامل کنار بگذارید',
    desc: 'گفتن درباره رتبه و تلاش فامیل یا دوستان، اعتمادبه‌نفس دانش‌آموز را می‌شکند.',
  },
  {
    title: 'استراحت و خواب را بخشی از درس خواندن بدانید',
    desc: 'خواب کمتر از ۷ ساعت، حافظه و دقت سر جلسه را به‌شدت پایین می‌آورد.',
  },
  {
    title: 'ارزش او را به نتیجه امتحان گره نزنید',
    desc: 'این جمله آرامش عمیقی می‌دهد: «هر نتیجه‌ای بگیری، ما کنارت هستیم و دوستت داریم.»',
  },
  {
    title: 'فضای خانه را آرام و بدون تنش نگه دارید',
    desc: 'بحث‌های مالی یا خانوادگی را از ساعت مطالعه و شب امتحان دور نگه دارید.',
  },
];

export function KonkoorExamSection() {
  const [konkoorDone, setKonkoorDone] = useState<number[]>(() => {
    try {
      const saved = localStorage.getItem('aramesh_konkoor_done');
      return saved ? (JSON.parse(saved) as number[]) : [];
    } catch {
      return [];
    }
  });
  const [konkoorRole, setKonkoorRole] = useState<'student' | 'parent'>('student');

  const toggleDay = (day: number) => {
    triggerHaptic('light');
    setKonkoorDone((prev) => {
      const next = prev.includes(day) ? prev.filter((x) => x !== day) : [...prev, day];
      try {
        localStorage.setItem('aramesh_konkoor_done', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const resetProgress = () => {
    triggerHaptic('light');
    setKonkoorDone([]);
    try {
      localStorage.removeItem('aramesh_konkoor_done');
    } catch {
      // ignore storage errors
    }
  };

  const progressPct = Math.round((konkoorDone.length / KONKOOR_7DAY_PLAN.length) * 100);

  return (
    <section className="sanctuary-surface rounded-3xl p-5 sm:p-6 space-y-5 border border-[#E4DACA] dark:border-[#2A3B37]">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[#14635C] dark:text-[#78C6B7]">
            <GraduationCap className="h-4 w-4" />
            <span className="text-xs font-bold">مسیر آرام ۷ روزه</span>
          </div>
          <h2 className="text-base sm:text-lg font-bold text-[#221F1A] dark:text-[#F4EFE6]">
            همراه کنکور و امتحانات
          </h2>
          {konkoorRole === 'student' && (
            <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA] tabular-nums">
              تکمیل‌شده: {toPersianDigits(konkoorDone.length)} از{' '}
              {toPersianDigits(KONKOOR_7DAY_PLAN.length)} روز ({toPersianDigits(progressPct)}٪)
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex gap-1 p-1 rounded-xl bg-[#F2EBE0] dark:bg-[#1C2825]">
            <button
              type="button"
              onClick={() => setKonkoorRole('student')}
              className={`min-h-[40px] px-3.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                konkoorRole === 'student'
                  ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                  : 'text-[#5C5347] dark:text-[#9EB0AA]'
              }`}
            >
              برای دانش‌آموز
            </button>
            <button
              type="button"
              onClick={() => setKonkoorRole('parent')}
              className={`min-h-[40px] px-3.5 rounded-lg text-xs font-bold cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
                konkoorRole === 'parent'
                  ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                  : 'text-[#5C5347] dark:text-[#9EB0AA]'
              }`}
            >
              <HeartHandshake className="h-3.5 w-3.5" />
              <span>برای والدین</span>
            </button>
          </div>
          {konkoorRole === 'student' && konkoorDone.length > 0 && (
            <button
              type="button"
              onClick={resetProgress}
              className="min-h-[40px] px-3 rounded-xl bg-[#EFE8DC] dark:bg-[#22302C] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer text-[#5C5347] dark:text-[#C5CFCB]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>شروع دوباره</span>
            </button>
          )}
        </div>
      </div>

      {konkoorRole === 'student' ? (
        <div className="space-y-4">
          <div className="h-2 rounded-full bg-[#EFE8DC] dark:bg-[#1E2B27] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#14635C] dark:bg-[#78C6B7] transition-all duration-300"
              style={{width: `${progressPct}%`}}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {KONKOOR_7DAY_PLAN.map((d) => {
              const done = konkoorDone.includes(d.day);
              return (
                <button
                  key={d.day}
                  type="button"
                  onClick={() => toggleDay(d.day)}
                  className={`text-right p-4 rounded-2xl border cursor-pointer transition-colors flex flex-col justify-between gap-3 ${
                    done
                      ? 'bg-[#EDF5F3] dark:bg-[#172A25] border-[#14635C]/40 dark:border-[#78C6B7]/40'
                      : 'bg-[#FAF6F0] dark:bg-[#141D1B] border-[#E8DFD0] dark:border-[#24322E] hover:border-[#14635C]/30'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-[#14635C] dark:text-[#78C6B7] tabular-nums">
                        روز {toPersianDigits(d.day)} · {d.title}
                      </p>
                      <span
                        className={`h-5 w-5 rounded-full inline-flex items-center justify-center shrink-0 ${
                          done
                            ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                            : 'border border-[#D5C9B6] dark:border-[#3A4B46]'
                        }`}
                      >
                        {done && <Check className="h-3 w-3" />}
                      </span>
                    </div>
                    <p
                      className={`text-xs mt-2 leading-relaxed ${
                        done
                          ? 'line-through opacity-70 text-[#5C5347] dark:text-[#9EB0AA]'
                          : 'text-[#52605C] dark:text-[#B8C4C0]'
                      }`}
                    >
                      {d.task}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {PARENT_TIPS.map((tip) => (
            <div
              key={tip.title}
              className="p-4 rounded-2xl bg-[#FAF6F0] dark:bg-[#141D1B] border border-[#E8DFD0] dark:border-[#24322E] space-y-1.5"
            >
              <p className="text-sm font-bold text-[#221F1A] dark:text-[#F4EFE6]">{tip.title}</p>
              <p className="text-xs text-[#5C5347] dark:text-[#A4B3AE] leading-relaxed">
                {tip.desc}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
