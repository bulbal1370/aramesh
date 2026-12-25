import {useState} from 'react';
import {Check, Moon, Newspaper, RefreshCw, Sparkles, Volume2} from 'lucide-react';
import {DAILY_MICRO_STEPS} from '../data/pathways';
import {createId, toPersianDigits} from '../lib/storage';
import type {BrainDumpEntry} from '../types';

interface DailyWellbeingStripProps {
  microStepDoneToday: boolean;
  newsDietEnabled: boolean;
  newsDietNightTime: string;
  brainDumpsCount: number;
  onCompleteMicroStep: () => void;
  onToggleNewsDiet: () => void;
  onChangeNewsDietTime: (time: string) => void;
  onSaveBrainDumpAndPlay: (entry: BrainDumpEntry) => void;
}

export function DailyWellbeingStrip({
  microStepDoneToday,
  newsDietEnabled,
  newsDietNightTime,
  brainDumpsCount,
  onCompleteMicroStep,
  onToggleNewsDiet,
  onChangeNewsDietTime,
  onSaveBrainDumpAndPlay,
}: DailyWellbeingStripProps) {
  const [stepIdx, setStepIdx] = useState(() => new Date().getDate() % DAILY_MICRO_STEPS.length);
  const [showDump, setShowDump] = useState(false);
  const [worries, setWorries] = useState('');
  const [tomorrowTasks, setTomorrowTasks] = useState('');
  const [dumpSaved, setDumpSaved] = useState(false);

  const handleSaveDump = () => {
    if (!worries.trim() && !tomorrowTasks.trim()) return;
    onSaveBrainDumpAndPlay({
      id: createId('dmp'),
      worries: worries.trim(),
      tomorrowTasks: tomorrowTasks.trim(),
      createdAt: new Date().toISOString(),
    });
    setWorries('');
    setTomorrowTasks('');
    setDumpSaved(true);
    window.setTimeout(() => setDumpSaved(false), 3200);
  };

  return (
    <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      {/* 1. Micro-step today */}
      <div className="sanctuary-surface rounded-3xl p-5 flex flex-col justify-between gap-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#9E6A1C] dark:text-[#E3BE7A]">
              <Sparkles className="h-4 w-4" />
              قدم کوچک امروز (۲ دقیقه)
            </span>
            <button
              type="button"
              onClick={() => setStepIdx((i) => (i + 1) % DAILY_MICRO_STEPS.length)}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#6E7D79] hover:text-[#0F6B5C] dark:hover:text-[#75C2B2] cursor-pointer"
            >
              <RefreshCw className="h-3 w-3" />
              <span>یه کار دیگه</span>
            </button>
          </div>
          <p className="text-sm font-medium text-[#17211F] dark:text-[#EEF2F0] leading-relaxed">
            {DAILY_MICRO_STEPS[stepIdx]}
          </p>
        </div>

        <button
          type="button"
          onClick={onCompleteMicroStep}
          className={`min-h-[42px] w-full rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
            microStepDoneToday
              ? 'bg-[#E3F4F0] dark:bg-[#19302B] text-[#0F6B5C] dark:text-[#75C2B2]'
              : 'bg-[#9E6A1C] dark:bg-[#E3BE7A] text-white dark:text-[#1D160B]'
          }`}
        >
          <Check className="h-4 w-4" />
          <span>{microStepDoneToday ? 'آفرین! امروز انجامش دادی' : 'انجامش دادم'}</span>
        </button>
      </div>

      {/* 2. Bedtime Brain Dump -> Auto-play Rain */}
      <div className="sanctuary-surface rounded-3xl p-5 flex flex-col justify-between gap-3">
        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2E5C8A] dark:text-[#82B4E5]">
            <Moon className="h-4 w-4" />
            تخلیه‌ی ذهن قبل از خواب
          </span>
          <p className="text-xs text-[#52605C] dark:text-[#9EB0AA] leading-relaxed">
            فکرها و کارهای فردا را اینجا بگذار تا راحت بخوابی؛ بلافاصله صدای آرام باران پخش می‌شود.
          </p>
          {brainDumpsCount > 0 && (
            <p className="text-[11px] text-[#6E7D79] tabular-nums">
              تا الان {toPersianDigits(brainDumpsCount)} شب ذهنت را خالی کرده‌ای
            </p>
          )}
        </div>

        {showDump ? (
          <div className="space-y-2 pt-1">
            <input
              type="text"
              value={worries}
              onChange={(e) => setWorries(e.target.value)}
              placeholder="فکری که الان توی سرت می‌چرخد..."
              className="w-full min-h-[40px] rounded-xl border border-[#DFE6E1] dark:border-[#23332F] bg-[#F4F6F4] dark:bg-[#0C1311] px-3 text-xs"
            />
            <input
              type="text"
              value={tomorrowTasks}
              onChange={(e) => setTomorrowTasks(e.target.value)}
              placeholder="فقط ۱ یا ۲ کار فردا..."
              className="w-full min-h-[40px] rounded-xl border border-[#DFE6E1] dark:border-[#23332F] bg-[#F4F6F4] dark:bg-[#0C1311] px-3 text-xs"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleSaveDump}
                className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#2E5C8A] dark:bg-[#82B4E5] text-white dark:text-[#0E1A26] text-xs font-bold cursor-pointer"
              >
                <Volume2 className="h-3.5 w-3.5" />
                <span>ثبت و پخش صدا</span>
              </button>
              <button
                type="button"
                onClick={() => setShowDump(false)}
                className="min-h-[40px] px-3 rounded-xl bg-[#EBF0EC] dark:bg-[#1B2925] text-xs cursor-pointer"
              >
                بستن
              </button>
            </div>
            {dumpSaved && (
              <p className="text-[11px] font-semibold text-[#0F6B5C] dark:text-[#75C2B2]">
                ثبت شد و صدای باران شروع شد. شب بخیر!
              </p>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setShowDump(true)}
            className="min-h-[42px] w-full rounded-xl bg-[#E8F1FA] dark:bg-[#1A2838] text-[#2E5C8A] dark:text-[#98C2EB] text-xs font-bold cursor-pointer"
          >
            نوشتن فکرها + پخش صدای شب
          </button>
        )}
      </div>

      {/* 3. News Diet Reminder */}
      <div className="sanctuary-surface rounded-3xl p-5 flex flex-col justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#8E445A] dark:text-[#E29EB2]">
              <Newspaper className="h-4 w-4" />
              رژیم خبر و شبکه‌های اجتماعی
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={newsDietEnabled}
              onClick={onToggleNewsDiet}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                newsDietEnabled ? 'bg-[#8E445A] dark:bg-[#E29EB2]' : 'bg-[#D3DDD7] dark:bg-[#2B3D38]'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 rounded-full bg-white dark:bg-[#0C1311] shadow-sm transition-transform ${
                  newsDietEnabled ? '-translate-x-1' : '-translate-x-6'
                }`}
              />
            </button>
          </div>
          <p className="text-xs text-[#52605C] dark:text-[#9EB0AA] leading-relaxed">
            {newsDietEnabled
              ? `یادآور فعال است: از ساعت ${toPersianDigits(newsDietNightTime)} تا صبح، خبر و فضای مجازی را کنار بگذار.`
              : 'مخصوصاً شب‌ها، یک ساعت فاصله از خبرهای تنش‌زا کیفیت خوابت را خیلی بهتر می‌کند.'}
          </p>
        </div>

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#DFE6E1] dark:border-[#23332F]">
          <label className="text-[11px] font-medium text-[#6E7D79]" htmlFor="news-diet-time">
            ساعت شروع فاصله در شب:
          </label>
          <input
            id="news-diet-time"
            type="time"
            value={newsDietNightTime}
            onChange={(e) => onChangeNewsDietTime(e.target.value)}
            className="min-h-[36px] rounded-lg border border-[#DFE6E1] dark:border-[#23332F] bg-[#F4F6F4] dark:bg-[#0C1311] px-2 text-xs tabular-nums"
          />
        </div>
      </div>
    </section>
  );
}
