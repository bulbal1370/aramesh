import {useState} from 'react';
import {Check, CloudRain, Moon, Play, Sun, Timer} from 'lucide-react';
import {toPersianDigits} from '../lib/storage';
import type {NavTab} from '../types';

interface DailyRoutinesProps {
  rainActive: boolean;
  sleepTimerActive: boolean;
  onStartBreath: (presetId: string) => void;
  onToggleRainSound: () => void;
  onToggleSleepTimer30: () => void;
  onJump: (tab: NavTab, subTab?: string) => void;
}

const MORNING_IMG = '/src/assets/images/morning_courtyard_1798131037912.jpg';
const EVENING_IMG = '/src/assets/images/evening_lantern_1798131037758.jpg';

const MORNING_STEPS = [
  {id: 'm1', text: 'یک لیوان آب بنوش و ۳۰ ثانیه نور طبیعی یا پنجره را ببین'},
  {id: 'm2', text: '۱ دقیقه تنفس آرام برای باز شدن ذهن و سینه'},
  {id: 'm3', text: 'فقط ۱ کار مهم امروز را انتخاب کن، نه یک لیست طولانی'},
  {id: 'm4', text: 'یک چیز کوچک که امروز بابتش شکرگزاری را بنویس'},
];

const EVENING_STEPS = [
  {id: 'e1', text: 'اخبار و شبکه‌های اجتماعی را کنار بگذار (رژیم خبر)'},
  {id: 'e2', text: 'فکرها و کارهای فردا را داخل «تخلیه ذهن» بنویس'},
  {id: 'e3', text: 'چراغ را کم کن و ۲ دقیقه تنفس ۴-۷-۸ بکش'},
  {id: 'e4', text: 'صدای ملایم باران را برای خواب آرام روشن کن'},
];

export function DailyRoutines({
  rainActive,
  sleepTimerActive,
  onStartBreath,
  onToggleRainSound,
  onToggleSleepTimer30,
  onJump,
}: DailyRoutinesProps) {
  const isEvening = new Date().getHours() >= 18 || new Date().getHours() < 5;
  const [activeRoutine, setActiveRoutine] = useState<'morning' | 'evening'>(
    isEvening ? 'evening' : 'morning',
  );
  const [doneMorning, setDoneMorning] = useState<string[]>([]);
  const [doneEvening, setDoneEvening] = useState<string[]>([]);
  const [imgErr, setImgErr] = useState<Record<string, boolean>>({});

  const toggle = (list: string[], id: string, setter: (next: string[]) => void) => {
    setter(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  const steps = activeRoutine === 'morning' ? MORNING_STEPS : EVENING_STEPS;
  const doneList = activeRoutine === 'morning' ? doneMorning : doneEvening;
  const setDoneList = activeRoutine === 'morning' ? setDoneMorning : setDoneEvening;
  const imgSrc = activeRoutine === 'morning' ? MORNING_IMG : EVENING_IMG;

  return (
    <section className="sanctuary-surface rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
      {/* Warm Iranian editorial illustration side */}
      <div className="lg:col-span-5 relative min-h-[200px] lg:min-h-full">
        {!imgErr[activeRoutine] ? (
          <img
            src={imgSrc}
            alt={activeRoutine === 'morning' ? 'حیاط صبحگاهی آرام ایرانی' : 'فانوس و حوض شبانه ایرانی'}
            onError={() => setImgErr((p) => ({...p, [activeRoutine]: true}))}
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <div
            className={`absolute inset-0 ${
              activeRoutine === 'morning'
                ? 'bg-gradient-to-br from-[#D4A26A] to-[#14635C]'
                : 'bg-gradient-to-br from-[#1C3A42] to-[#101716]'
            }`}
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
        <div className="relative h-full p-5 sm:p-6 flex flex-col justify-end text-white gap-2">
          <p className="text-xs font-semibold opacity-90 tabular-nums">
            روتین آماده · ۳ تا ۵ دقیقه · {toPersianDigits(doneList.length)} از {toPersianDigits(steps.length)} انجام‌شده
          </p>
          <h2 className="font-poetic text-2xl sm:text-[1.7rem] leading-snug">
            {activeRoutine === 'morning' ? 'شروع روشن و بی‌عجله‌ی صبح' : 'آرام کردن ذهن برای خواب راحت'}
          </h2>
        </div>
      </div>

      {/* Interactive checklist side */}
      <div className="lg:col-span-7 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex gap-1 p-1 rounded-xl bg-[#F2EBE0] dark:bg-[#202D2A]">
            <button
              type="button"
              onClick={() => setActiveRoutine('morning')}
              className={`min-h-[38px] px-4 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                activeRoutine === 'morning'
                  ? 'bg-[#B27122] dark:bg-[#E5B873] text-white dark:text-[#1D160B]'
                  : 'text-[#5C5347] dark:text-[#B6C2BC]'
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
              <span>روتین صبح (۳ دقیقه)</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveRoutine('evening')}
              className={`min-h-[38px] px-4 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                activeRoutine === 'evening'
                  ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                  : 'text-[#5C5347] dark:text-[#B6C2BC]'
              }`}
            >
              <Moon className="h-3.5 w-3.5" />
              <span>روتین شب (۵ دقیقه)</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {steps.map((st, idx) => {
            const done = doneList.includes(st.id);
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => toggle(doneList, st.id, setDoneList)}
                className={`text-right p-3.5 rounded-2xl border flex items-start gap-2.5 cursor-pointer transition-colors ${
                  done
                    ? 'bg-[#E2F1EE] dark:bg-[#1B332E] border-[#14635C]/40'
                    : 'bg-[#FAF6F0] dark:bg-[#202D2A] border-transparent hover:border-[#D6C8B4]'
                }`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[11px] font-bold tabular-nums mt-0.5 ${
                    done
                      ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                      : 'bg-white dark:bg-[#182220] text-[#5C5347] dark:text-[#B6C2BC]'
                  }`}
                >
                  {done ? <Check className="h-3.5 w-3.5" /> : toPersianDigits(idx + 1)}
                </span>
                <span className={`text-xs leading-relaxed ${done ? 'line-through opacity-70' : 'text-[#221F1A] dark:text-[#F4EFE6]'}`}>
                  {st.text}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          {activeRoutine === 'morning' ? (
            <>
              <button
                type="button"
                onClick={() => onStartBreath('calm-46')}
                className="min-h-[40px] px-4 rounded-xl bg-[#B27122] dark:bg-[#E5B873] text-white dark:text-[#1D160B] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="h-3.5 w-3.5" />
                <span>شروع تنفس صبحگاهی</span>
              </button>
              <button
                type="button"
                onClick={() => onJump('growth', 'gratitude')}
                className="min-h-[40px] px-4 rounded-xl bg-[#F2EBE0] dark:bg-[#202D2A] text-[#5C5347] dark:text-[#F4EFE6] text-xs font-semibold cursor-pointer"
              >
                ثبت شکرگزاری امروز
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={onToggleRainSound}
                aria-pressed={rainActive}
                className={`min-h-[40px] px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  rainActive
                    ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                    : 'bg-[#E2F1EE] dark:bg-[#1B332E] text-[#14534A] dark:text-[#78C6B7]'
                }`}
              >
                <CloudRain className="h-3.5 w-3.5" />
                <span>{rainActive ? 'قطع صدای باران' : 'پخش صدای باران'}</span>
              </button>
              <button
                type="button"
                onClick={onToggleSleepTimer30}
                aria-pressed={sleepTimerActive}
                className={`min-h-[40px] px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  sleepTimerActive
                    ? 'bg-[#9E6A1C] dark:bg-[#E3BE7A] text-white dark:text-[#1D160B]'
                    : 'bg-[#FBF2E1] dark:bg-[#2B2316] text-[#9E6A1C] dark:text-[#E3BE7A]'
                }`}
              >
                <Timer className="h-3.5 w-3.5" />
                <span>{sleepTimerActive ? 'لغو تایمر خواب' : 'تایمر خواب (۳۰ دقیقه)'}</span>
              </button>
              <button
                type="button"
                onClick={() => onStartBreath('sleep-478')}
                className="min-h-[40px] px-4 rounded-xl bg-[#F2EBE0] dark:bg-[#202D2A] text-[#5C5347] dark:text-[#F4EFE6] text-xs font-semibold cursor-pointer"
              >
                تنفس ۴-۷-۸ خواب
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
