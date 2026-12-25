import {useState} from 'react';
import {AlertTriangle, ArrowLeft, PhoneCall, RefreshCw, Sparkles, Type} from 'lucide-react';
import {COUPLE_DAILY_QUESTIONS, KIDS_EMOTION_GAME, LIFE_PATHS} from '../data/pathways';
import {toPersianDigits} from '../lib/storage';
import type {LifePathId, NavTab} from '../types';

interface PathwayPanelProps {
  activePath: LifePathId;
  largeText: boolean;
  seniorCallName: string;
  seniorCallTime: string;
  onSelectPath: (id: LifePathId) => void;
  onToggleLargeText: () => void;
  onUpdateSeniorCall: (name: string, time: string) => void;
  onJump: (tab: NavTab, subTab?: string) => void;
}

export function PathwayPanel({
  activePath,
  largeText,
  seniorCallName,
  seniorCallTime,
  onSelectPath,
  onToggleLargeText,
  onUpdateSeniorCall,
  onJump,
}: PathwayPanelProps) {
  const [coupleIdx, setCoupleIdx] = useState(() => new Date().getDate() % COUPLE_DAILY_QUESTIONS.length);
  const [kidIdx, setKidIdx] = useState(0);

  const meta = LIFE_PATHS.find((p) => p.id === activePath) || LIFE_PATHS[0];

  return (
    <section className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-[#17211F] dark:text-[#EEF2F0]">
            الان چه چیزی بیشتر ذهنت را درگیر کرده؟
          </h2>
          <p className="text-xs text-[#6E7D79] dark:text-[#849690] mt-0.5">
            مسیرت را انتخاب کن؛ هر وقت خواستی می‌توانی عوضش کنی.
          </p>
        </div>
      </div>

      {/* Horizontal / Wrapped easy-tap pathway selector */}
      <div className="flex flex-wrap gap-2">
        {LIFE_PATHS.map((p) => {
          const active = activePath === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelectPath(p.id)}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#14534A] dark:bg-[#75C2B2] border-transparent text-white dark:text-[#0C1311] shadow-sm'
                  : 'sanctuary-surface text-[#52605C] dark:text-[#9EB0AA] hover:border-[#14534A]/45'
              }`}
            >
              {p.shortLabel}
            </button>
          );
        })}
      </div>

      {/* Focused active pathway card */}
      {activePath !== 'daily' && (
        <div className={`rounded-3xl border p-5 sm:p-6 space-y-4 animate-enter ${meta.tint}`}>
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="space-y-1">
              <p className={`text-xs font-bold inline-flex items-center gap-1 ${meta.badgeColor}`}>
                <Sparkles className="h-3.5 w-3.5" />
                <span>مسیر فعال: {meta.title}</span>
              </p>
              <p className="text-xs sm:text-sm text-[#17211F] dark:text-[#EEF2F0] leading-relaxed max-w-2xl">
                {meta.subtitle}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onJump(meta.quickAction.tab, meta.quickAction.sub)}
              className="min-h-[42px] px-4 rounded-xl bg-white dark:bg-[#141F1C] border border-[#DFE6E1] dark:border-[#2A3B36] text-xs font-bold text-[#17211F] dark:text-[#EEF2F0] inline-flex items-center gap-1.5 shrink-0 cursor-pointer hover:opacity-90"
            >
              <span>{meta.quickAction.label}</span>
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {meta.tips.map((t) => (
              <div key={t.title} className="rounded-2xl bg-white/80 dark:bg-[#0C1311]/45 p-3.5 space-y-1">
                <p className="text-xs font-bold text-[#17211F] dark:text-[#EEF2F0]">{t.title}</p>
                <p className="text-xs text-[#52605C] dark:text-[#B3C4BE] leading-relaxed">{t.desc}</p>
              </div>
            ))}
          </div>

          {/* Partner tips for new moms */}
          {meta.partnerOrParentTips && (
            <div className="rounded-2xl bg-white/75 dark:bg-[#0C1311]/45 p-4 space-y-2">
              <p className={`text-xs font-bold ${meta.badgeColor}`}>{meta.partnerOrParentTitle}</p>
              <ul className="space-y-1.5 text-xs text-[#17211F] dark:text-[#EEF2F0] list-disc list-inside leading-relaxed">
                {meta.partnerOrParentTips.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Senior friendly big controls */}
          {activePath === 'senior' && (
            <div className="rounded-2xl bg-white/85 dark:bg-[#0C1311]/55 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="space-y-2 flex-1">
                <p className="text-xs font-bold text-[#9E6A1C] dark:text-[#E3BE7A] inline-flex items-center gap-1.5">
                  <PhoneCall className="h-4 w-4" />
                  یادآور تماس با عزیزان
                </p>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={seniorCallName}
                    onChange={(e) => onUpdateSeniorCall(e.target.value, seniorCallTime)}
                    placeholder="نام عزیز (مثلاً: دخترم سارا)"
                    className="min-h-[44px] flex-1 min-w-[160px] rounded-xl border border-[#DFE6E1] dark:border-[#23332F] bg-white dark:bg-[#141F1C] px-3 text-sm"
                  />
                  <input
                    type="time"
                    value={seniorCallTime}
                    onChange={(e) => onUpdateSeniorCall(seniorCallName, e.target.value)}
                    className="min-h-[44px] rounded-xl border border-[#DFE6E1] dark:border-[#23332F] bg-white dark:bg-[#141F1C] px-3 text-sm tabular-nums"
                  />
                </div>
                <p className="text-[11px] text-[#6E7D79] tabular-nums">
                  هر روز ساعت {toPersianDigits(seniorCallTime)} یادت باشد به «{seniorCallName}» یک سلام کوتاه بدهی.
                </p>
              </div>
              <button
                type="button"
                onClick={onToggleLargeText}
                className="min-h-[50px] px-6 rounded-2xl bg-[#9E6A1C] dark:bg-[#E3BE7A] text-white dark:text-[#1D160B] text-sm font-bold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
              >
                <Type className="h-5 w-5" />
                <span>{largeText ? 'خط معمولی' : 'درشت‌تر کردن خط‌ها'}</span>
              </button>
            </div>
          )}

          {/* Couples interactive daily question */}
          {activePath === 'couple' && (
            <div className="rounded-2xl bg-white/85 dark:bg-[#0C1311]/55 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <p className="text-xs font-bold text-[#8E445A] dark:text-[#E29EB2]">
                  سؤال گفت‌وگوی امروز برای شما دو نفر:
                </p>
                <p className="text-sm sm:text-base font-bold text-[#17211F] dark:text-[#EEF2F0]">
                  «{COUPLE_DAILY_QUESTIONS[coupleIdx]}»
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCoupleIdx((i) => (i + 1) % COUPLE_DAILY_QUESTIONS.length)}
                className="min-h-[40px] px-4 rounded-xl bg-[#8E445A] dark:bg-[#E29EB2] text-white dark:text-[#231017] text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>سؤال بعدی</span>
              </button>
            </div>
          )}

          {/* Kids interactive emotion story card */}
          {activePath === 'kids' && (
            <div className="rounded-2xl bg-white/85 dark:bg-[#0C1311]/55 p-4 space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {KIDS_EMOTION_GAME.map((item, idx) => (
                  <button
                    key={item.emotion}
                    type="button"
                    onClick={() => setKidIdx(idx)}
                    className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold cursor-pointer border ${
                      kidIdx === idx
                        ? `${item.color} border-current`
                        : 'bg-[#F4F6F4] dark:bg-[#1B2925] text-[#52605C] dark:text-[#9EB0AA] border-transparent'
                    }`}
                  >
                    {item.emotion}
                  </button>
                ))}
              </div>
              <div className="space-y-1.5">
                <p className="text-sm font-bold text-[#17211F] dark:text-[#EEF2F0]">
                  {KIDS_EMOTION_GAME[kidIdx].story}
                </p>
                <p className="text-xs text-[#52605C] dark:text-[#B3C4BE] leading-relaxed">
                  <strong>سؤال بازی با والدین:</strong> {KIDS_EMOTION_GAME[kidIdx].prompt}
                </p>
              </div>
            </div>
          )}

          {/* Safety warning for postpartum or grief */}
          {meta.safetyNote && (
            <div className="rounded-2xl bg-[#F6E8E5] dark:bg-[#311F1C] p-3.5 flex items-start gap-2.5 text-xs text-[#8C3C33] dark:text-[#F4C2BC] leading-relaxed">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{meta.safetyNote}</span>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
