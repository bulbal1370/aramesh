import {useState} from 'react';
import {ArrowLeft, Check, GraduationCap, HeartHandshake, Scale} from 'lucide-react';
import {GRIEF_STEPS, SKILL_LESSONS} from '../data/pathways';
import {toPersianDigits} from '../lib/storage';

interface SkillsClubProps {
  completedSkillIds: string[];
  griefStepsDone: number[];
  onToggleSkill: (skillId: string) => void;
  onToggleGriefStep: (step: number) => void;
  onOpenThoughtChecker: () => void;
}

export function SkillsClub({
  completedSkillIds,
  griefStepsDone,
  onToggleSkill,
  onToggleGriefStep,
  onOpenThoughtChecker,
}: SkillsClubProps) {
  const [section, setSection] = useState<'skills' | 'grief'>('skills');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex gap-1 p-1 rounded-xl bg-[#EBF0EC] dark:bg-[#1B2925]">
          <button
            type="button"
            onClick={() => setSection('skills')}
            className={`min-h-[40px] px-4 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              section === 'skills'
                ? 'bg-[#9E6A1C] dark:bg-[#E3BE7A] text-white dark:text-[#1D160B]'
                : 'text-[#52605C] dark:text-[#9EB0AA]'
            }`}
          >
            <GraduationCap className="h-4 w-4" />
            <span>باشگاه مهارت (۵ دقیقه‌ای)</span>
          </button>
          <button
            type="button"
            onClick={() => setSection('grief')}
            className={`min-h-[40px] px-4 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              section === 'grief'
                ? 'bg-[#2E5C8A] dark:bg-[#82B4E5] text-white dark:text-[#0E1A26]'
                : 'text-[#52605C] dark:text-[#9EB0AA]'
            }`}
          >
            <HeartHandshake className="h-4 w-4" />
            <span>سوگ و فقدان</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenThoughtChecker}
          className="min-h-[40px] px-4 rounded-xl bg-[#E3F4F0] dark:bg-[#132924] text-[#0F6B5C] dark:text-[#75C2B2] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Scale className="h-4 w-4" />
          <span>رفتن به «فکرسنج»</span>
          <ArrowLeft className="h-3.5 w-3.5" />
        </button>
      </div>

      {section === 'skills' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {SKILL_LESSONS.map((lesson) => {
            const done = completedSkillIds.includes(lesson.id);
            return (
              <div
                key={lesson.id}
                className={`sanctuary-surface rounded-3xl p-5 flex flex-col justify-between gap-4 border ${
                  done ? 'border-[#0F6B5C]/45 dark:border-[#75C2B2]/45' : 'border-transparent'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                    <span className="text-[#9E6A1C] dark:text-[#E3BE7A]">{lesson.category}</span>
                    <span className="text-[#6E7D79]">{lesson.duration}</span>
                  </div>
                  <h3 className="text-base font-bold text-[#17211F] dark:text-[#EEF2F0]">
                    {lesson.title}
                  </h3>
                  <p className="text-xs text-[#52605C] dark:text-[#9EB0AA] leading-relaxed">
                    {lesson.summary}
                  </p>
                  <div className="space-y-2 pt-2 border-t border-[#DFE6E1] dark:border-[#23332F]">
                    {lesson.steps.map((st, idx) => (
                      <p key={idx} className="text-xs leading-relaxed text-[#17211F] dark:text-[#EEF2F0]">
                        <strong className="text-[#9E6A1C] dark:text-[#E3BE7A] tabular-nums ml-1.5">
                          {toPersianDigits(idx + 1)}.
                        </strong>
                        {st}
                      </p>
                    ))}
                  </div>
                  <div className="rounded-xl bg-[#FBF2E1] dark:bg-[#2B2316] p-3 text-xs text-[#5C3D0E] dark:text-[#F6E3BE] leading-relaxed">
                    <strong>تمرین امروز:</strong> {lesson.practice}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onToggleSkill(lesson.id)}
                  className={`min-h-[42px] w-full rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    done
                      ? 'bg-[#E3F4F0] dark:bg-[#19302B] text-[#0F6B5C] dark:text-[#75C2B2]'
                      : 'bg-[#9E6A1C] dark:bg-[#E3BE7A] text-white dark:text-[#1D160B]'
                  }`}
                >
                  <Check className="h-4 w-4" />
                  <span>{done ? 'یاد گرفتم و تمرین کردم' : 'تکمیل این درس'}</span>
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="sanctuary-surface rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="space-y-1">
            <h2 className="text-base sm:text-lg font-bold text-[#17211F] dark:text-[#EEF2F0]">
              همراهی مرحله‌به‌مرحله در سوگ و فقدان
            </h2>
            <p className="text-xs sm:text-sm text-[#52605C] dark:text-[#9EB0AA] leading-relaxed">
              هیچ عجله‌ای نیست. هر گامی را که امروز توانش را داشتی بخوان و لمس کن.
            </p>
          </div>
          <div className="space-y-2.5">
            {GRIEF_STEPS.map((g) => {
              const done = griefStepsDone.includes(g.step);
              return (
                <button
                  key={g.step}
                  type="button"
                  onClick={() => onToggleGriefStep(g.step)}
                  className={`w-full text-right p-4 rounded-2xl border flex items-start gap-3 cursor-pointer transition-colors ${
                    done
                      ? 'bg-[#E8F1FA] dark:bg-[#1A2838] border-[#2E5C8A]/40'
                      : 'bg-[#F4F6F4] dark:bg-[#1B2925] border-transparent'
                  }`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold tabular-nums mt-0.5 ${
                      done
                        ? 'bg-[#2E5C8A] dark:bg-[#82B4E5] text-white dark:text-[#0E1A26]'
                        : 'bg-white dark:bg-[#141F1C] text-[#2E5C8A] dark:text-[#82B4E5]'
                    }`}
                  >
                    {done ? <Check className="h-4 w-4" /> : toPersianDigits(g.step)}
                  </span>
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-[#17211F] dark:text-[#EEF2F0]">
                      {g.title}
                    </p>
                    <p className="text-xs text-[#52605C] dark:text-[#9EB0AA] leading-relaxed">
                      {g.desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
          <p className="text-xs rounded-2xl bg-[#F6E8E5] dark:bg-[#311F1C] text-[#8C3C33] dark:text-[#F0C2BC] p-3.5 leading-relaxed">
            اگر اندوه سنگین طولانی شد یا دیگر توان ادامه کارهای ساده روز را نداشتی، گفت‌وگو با مشاور متخصص سوگ یا تماس رایگان با <strong>۱۴۸۰</strong> خیلی کمک می‌کند.
          </p>
        </div>
      )}
    </div>
  );
}
