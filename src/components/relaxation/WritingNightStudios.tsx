import {useEffect, useMemo, useState} from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {GOOD_THINGS_IDEAS} from '../../data/relaxationCatalog';
import {ambientAudio} from '../../lib/audioEngine';
import {triggerHaptic} from '../../lib/eitaaSdk';
import {
  loadThreeGoodThings,
  loadWorryTimeConfig,
  loadWorryWriteSessions,
  saveThreeGoodThings,
  saveWorryTimeConfig,
  saveWorryWriteSessions,
  type ThreeGoodThingsEntry,
  type WorryTimeConfig,
  type WorryWriteSession,
} from '../../lib/relaxationStore';
import {
  createId,
  formatPersianDate,
  formatPersianDateTime,
  getTodayKey,
  toPersianDigits,
} from '../../lib/storage';

function formatClock(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${toPersianDigits(String(m).padStart(2, '0'))}:${toPersianDigits(String(s).padStart(2, '0'))}`;
}

/**
 * 6. Free-Write -> Control Sort -> One Small Step (۵ تا ۱۰ دقیقه)
 */
export function WorryWriteStudio({
  onComplete,
}: {
  onComplete: (durationSec: number) => void;
}) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [minutes, setMinutes] = useState<5 | 10>(5);
  const [secLeft, setSecLeft] = useState(300);
  const [running, setRunning] = useState(false);

  const [rawDump, setRawDump] = useState('');
  const [itemDraft, setItemDraft] = useState('');
  const [inControl, setInControl] = useState<string[]>([]);
  const [outOfControl, setOutOfControl] = useState<string[]>([]);
  const [chosenFocus, setChosenFocus] = useState('');
  const [smallStep, setSmallStep] = useState('');
  const [sessions, setSessions] = useState<WorryWriteSession[]>(loadWorryWriteSessions);

  useEffect(() => {
    if (!running || secLeft <= 0) return;
    const t = window.setTimeout(() => setSecLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [running, secLeft]);

  const addSplitItem = (bucket: 'in' | 'out') => {
    const trimmed = itemDraft.trim();
    if (!trimmed) return;
    if (bucket === 'in') {
      setInControl((prev) => [...prev, trimmed]);
      if (!chosenFocus) setChosenFocus(trimmed);
    } else {
      setOutOfControl((prev) => [...prev, trimmed]);
    }
    setItemDraft('');
    triggerHaptic('light');
  };

  const handleSaveSession = () => {
    if (!rawDump.trim() && inControl.length === 0 && !smallStep.trim()) return;
    const entry: WorryWriteSession = {
      id: createId('ww'),
      rawDump: rawDump.trim(),
      inControl,
      outOfControl,
      chosenFocus: chosenFocus || inControl[0] || '',
      smallStep: smallStep.trim(),
      durationSec: Math.max(60, minutes * 60 - secLeft),
      createdAt: new Date().toISOString(),
    };
    const next = [entry, ...sessions];
    setSessions(next);
    saveWorryWriteSessions(next);
    setRawDump('');
    setInControl([]);
    setOutOfControl([]);
    setChosenFocus('');
    setSmallStep('');
    setStep(1);
    setRunning(false);
    setSecLeft(minutes * 60);
    triggerHaptic('success');
    onComplete(entry.durationSec);
  };

  const deleteSession = (id: string) => {
    const next = sessions.filter((s) => s.id !== id);
    setSessions(next);
    saveWorryWriteSessions(next);
  };

  return (
    <div className="space-y-4">
      {/* 3-step indicator */}
      <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#F2EBE0] dark:bg-[#1C2825]">
        {[
          {n: 1 as const, label: '۱. نوشتن آزاد'},
          {n: 2 as const, label: '۲. تفکیک کنترل'},
          {n: 3 as const, label: '۳. یک قدم کوچک'},
        ].map((t) => (
          <button
            key={t.n}
            type="button"
            onClick={() => setStep(t.n)}
            className={`min-h-[38px] rounded-lg text-xs font-bold cursor-pointer ${
              step === t.n
                ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                : 'text-[#5C5347] dark:text-[#A4B3AE]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {step === 1 && (
        <div className="space-y-3 animate-enter">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {([5, 10] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  disabled={running}
                  onClick={() => {
                    setMinutes(m);
                    setSecLeft(m * 60);
                  }}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-bold tabular-nums cursor-pointer disabled:opacity-50 ${
                    minutes === m
                      ? 'bg-[#E2F1EE] dark:bg-[#1B332E] text-[#14635C] dark:text-[#78C6B7]'
                      : 'bg-[#F2EBE0] dark:bg-[#202D2A] text-[#5C5347] dark:text-[#B6C2BC]'
                  }`}
                >
                  {toPersianDigits(m)} دقیقه
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold tabular-nums text-[#14635C] dark:text-[#78C6B7]">
                {formatClock(secLeft)}
              </span>
              <button
                type="button"
                onClick={() => setRunning((r) => !r)}
                className="min-h-[34px] px-3 rounded-lg bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{running ? 'توقف' : 'تایمر'}</span>
              </button>
            </div>
          </div>

          <textarea
            rows={5}
            value={rawDump}
            onChange={(e) => setRawDump(e.target.value)}
            placeholder="نگرانی‌هایت را بدون سانسور و بدون قضاوت این‌جا بنویس... هیچ‌کس جز خودت این متن را نمی‌بیند."
            className="w-full rounded-2xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#101716] p-4 text-sm leading-relaxed text-[#221F1A] dark:text-[#F4EFE6]"
          />

          <button
            type="button"
            onClick={() => setStep(2)}
            className="w-full min-h-[46px] rounded-2xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-sm font-bold cursor-pointer"
          >
            ادامه به تفکیک کنترل من / خارج از کنترل
          </button>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-3 animate-enter">
          <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA] leading-relaxed">
            هر نگرانی را جداگانه وارد کن و مشخص کن در کنترل توست یا نه.
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={itemDraft}
              onChange={(e) => setItemDraft(e.target.value)}
              placeholder="مثلاً: آماده کردن فایل فردا..."
              className="flex-1 min-h-[44px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#101716] px-3.5 text-sm"
            />
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => addSplitItem('in')}
                className="flex-1 sm:flex-none min-h-[44px] px-3.5 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-xs font-bold whitespace-nowrap cursor-pointer"
              >
                در کنترل من
              </button>
              <button
                type="button"
                onClick={() => addSplitItem('out')}
                className="flex-1 sm:flex-none min-h-[44px] px-3.5 rounded-xl bg-[#F2EBE0] dark:bg-[#202D2A] text-[#5C5347] dark:text-[#B6C2BC] text-xs font-bold whitespace-nowrap cursor-pointer"
              >
                خارج از کنترل
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-2xl bg-[#E2F1EE]/65 dark:bg-[#172C28] p-3.5 space-y-2">
              <p className="text-xs font-bold text-[#14635C] dark:text-[#78C6B7]">
                در کنترل من ({toPersianDigits(inControl.length)})
              </p>
              {inControl.length === 0 ? (
                <p className="text-[11px] text-[#6E675C] dark:text-[#9EB0AA]">
                  موردی اضافه نشده است.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {inControl.map((txt, idx) => (
                    <li
                      key={`${txt}-${idx}`}
                      className="flex items-center justify-between gap-2 text-xs text-[#221F1A] dark:text-[#F4EFE6] bg-white/75 dark:bg-[#101716]/60 rounded-lg px-2.5 py-2"
                    >
                      <span>{txt}</span>
                      <button
                        type="button"
                        onClick={() => setInControl((p) => p.filter((_, i) => i !== idx))}
                        className="text-[#9E473C] cursor-pointer"
                        aria-label="حذف"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-2xl bg-[#F2EBE0]/75 dark:bg-[#1C2523] p-3.5 space-y-2">
              <p className="text-xs font-bold text-[#5C5347] dark:text-[#B6C2BC]">
                خارج از کنترل من ({toPersianDigits(outOfControl.length)})
              </p>
              {outOfControl.length === 0 ? (
                <p className="text-[11px] text-[#6E675C] dark:text-[#9EB0AA]">
                  این موارد را فقط مشاهده و رها کن.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {outOfControl.map((txt, idx) => (
                    <li
                      key={`${txt}-${idx}`}
                      className="flex items-center justify-between gap-2 text-xs text-[#5C5347] dark:text-[#B6C2BC] bg-white/70 dark:bg-[#101716]/50 rounded-lg px-2.5 py-2"
                    >
                      <span className="line-through opacity-80">{txt}</span>
                      <button
                        type="button"
                        onClick={() => setOutOfControl((p) => p.filter((_, i) => i !== idx))}
                        className="text-[#9E473C] cursor-pointer"
                        aria-label="حذف"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setStep(3)}
            className="w-full min-h-[46px] rounded-2xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-sm font-bold cursor-pointer"
          >
            ادامه به انتخاب یک قدم کوچک
          </button>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-3 animate-enter">
          {inControl.length > 0 && (
            <label className="block space-y-1">
              <span className="text-xs font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                انتخاب یک مورد قابل‌کنترل:
              </span>
              <select
                value={chosenFocus}
                onChange={(e) => setChosenFocus(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#101716] px-3 text-sm"
              >
                {inControl.map((txt, idx) => (
                  <option key={idx} value={txt}>
                    {txt}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="block space-y-1">
            <span className="text-xs font-bold text-[#221F1A] dark:text-[#F4EFE6]">
              یک قدم خیلی کوچک که الان یا فردا می‌توانی برداری:
            </span>
            <textarea
              rows={3}
              value={smallStep}
              onChange={(e) => setSmallStep(e.target.value)}
              placeholder="مثلاً: فقط ۱۰ دقیقه یادداشت‌برداری کنم یا یک پیام کوتاه بفرستم..."
              className="w-full rounded-2xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#101716] p-3.5 text-sm"
            />
          </label>
          <button
            type="button"
            onClick={handleSaveSession}
            className="w-full min-h-[48px] rounded-2xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-sm font-bold cursor-pointer"
          >
            ذخیره این نشست و سبک کردن ذهن
          </button>
        </div>
      )}

      {/* History */}
      {sessions.length > 0 && (
        <div className="pt-3 border-t border-[#EDE6DA] dark:border-[#243430] space-y-2">
          <p className="text-xs font-bold text-[#5C5347] dark:text-[#B6C2BC]">
            سابقه‌ی نوشته‌های اخیر ({toPersianDigits(sessions.length)})
          </p>
          <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
            {sessions.map((s) => (
              <div
                key={s.id}
                className="rounded-xl bg-[#FAF6F0] dark:bg-[#131C1A] border border-[#EDE6DA] dark:border-[#243430] p-3 space-y-1 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-[#7A6F61] dark:text-[#8B9992] tabular-nums">
                    {formatPersianDateTime(s.createdAt)}
                  </span>
                  <button
                    type="button"
                    onClick={() => deleteSession(s.id)}
                    aria-label="حذف"
                    className="text-[#9E473C] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                {s.smallStep && (
                  <p className="font-bold text-[#14635C] dark:text-[#78C6B7]">
                    قدم کوچک: {s.smallStep}
                  </p>
                )}
                {s.rawDump && (
                  <p className="text-[#5C5347] dark:text-[#B6C2BC] line-clamp-2">{s.rawDump}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * 5 (Part 2). Daily 15-min Worry Time Scheduler & Parking Inbox
 */
export function WorryTimeStudio({
  defaultChimeEnabled,
  onComplete,
}: {
  defaultChimeEnabled: boolean;
  onComplete: (durationSec: number) => void;
}) {
  const [config, setConfig] = useState<WorryTimeConfig>(loadWorryTimeConfig);
  const [draftWorry, setDraftWorry] = useState('');
  const [sessionActive, setSessionActive] = useState(false);
  const [secLeft, setSecLeft] = useState(15 * 60);

  const updateConfig = (next: WorryTimeConfig) => {
    setConfig(next);
    saveWorryTimeConfig(next);
  };

  useEffect(() => {
    if (!sessionActive) return;
    if (secLeft <= 0) {
      setSessionActive(false);
      if (defaultChimeEnabled) ambientAudio.playGentleChime(528);
      triggerHaptic('success');
      onComplete(15 * 60);
      return;
    }
    const t = window.setTimeout(() => setSecLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [sessionActive, secLeft, defaultChimeEnabled, onComplete]);

  const hourNum = Number(config.timeHHMM.split(':')[0] || 17);
  const isNearBedtime = hourNum >= 22 || hourNum <= 4;

  const countdownLabel = useMemo(() => {
    const [h, m] = config.timeHHMM.split(':').map(Number);
    const now = new Date();
    const target = new Date();
    target.setHours(h || 17, m || 30, 0, 0);
    if (target.getTime() <= now.getTime()) target.setDate(target.getDate() + 1);
    const diffMin = Math.round((target.getTime() - now.getTime()) / 60000);
    const hrs = Math.floor(diffMin / 60);
    const mins = diffMin % 60;
    if (hrs === 0) return `${toPersianDigits(mins)} دقیقه دیگر`;
    return `${toPersianDigits(hrs)} ساعت و ${toPersianDigits(mins)} دقیقه دیگر`;
  }, [config.timeHHMM]);

  const addParked = () => {
    const trimmed = draftWorry.trim();
    if (!trimmed) return;
    const next = {
      ...config,
      parked: [
        {id: createId('pw'), text: trimmed, createdAt: new Date().toISOString(), resolved: false},
        ...config.parked,
      ],
    };
    updateConfig(next);
    setDraftWorry('');
    triggerHaptic('light');
  };

  return (
    <div className="space-y-4">
      {/* Schedule picker */}
      <div className="rounded-2xl bg-[#FAF6F0] dark:bg-[#131C1A] border border-[#E4DACA] dark:border-[#2A3B37] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-[#14635C] dark:text-[#78C6B7]" />
            <div>
              <p className="text-sm font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                زمان روزانه‌ی ۱۵ دقیقه‌ای نگرانی
              </p>
              <p className="text-[11px] text-[#7A6F61] dark:text-[#8B9992] tabular-nums">
                نوبت بعدی: {countdownLabel}
              </p>
            </div>
          </div>
          <input
            type="time"
            dir="ltr"
            value={config.timeHHMM}
            onChange={(e) => updateConfig({...config, timeHHMM: e.target.value, enabled: true})}
            className="min-h-[42px] px-3 rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-white dark:bg-[#101716] text-sm font-bold tabular-nums"
          />
        </div>

        {isNearBedtime && (
          <div className="flex items-start gap-2 rounded-xl bg-[#F6E8E5] dark:bg-[#311F1C] px-3 py-2 text-[11px] font-semibold text-[#9E473C] dark:text-[#E1988E]">
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
            <span>بهتر است زمان نگرانی نزدیک ساعت خواب نباشد (مثلاً ۱۷ تا ۱۹ عصر را انتخاب کن).</span>
          </div>
        )}
      </div>

      {/* 15-min Timer */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#E2F1EE]/75 dark:bg-[#172C28] px-4 py-3">
        <div>
          <p className="text-xs font-bold text-[#14635C] dark:text-[#78C6B7]">
            جلسه‌ی ۱۵ دقیقه‌ای بررسی نگرانی‌ها
          </p>
          <p className="text-xl font-extrabold tabular-nums text-[#221F1A] dark:text-[#F4EFE6]">
            {formatClock(secLeft)}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSessionActive((v) => !v)}
            className="min-h-[42px] px-4 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {sessionActive ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            <span>{sessionActive ? 'مکث' : 'شروع ۱۵ دقیقه'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setSessionActive(false);
              setSecLeft(15 * 60);
            }}
            aria-label="بازنشانی"
            className="flex h-[42px] w-[42px] items-center justify-center rounded-xl bg-white/80 dark:bg-[#101716] text-[#5C5347] dark:text-[#B6C2BC] cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Park incoming worry */}
      <div className="flex gap-2">
        <input
          type="text"
          value={draftWorry}
          onChange={(e) => setDraftWorry(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addParked();
            }
          }}
          placeholder="اگر الان نگرانی آمد، یادداشت و به ساعت مقرّر موکول کن..."
          className="flex-1 min-h-[46px] rounded-2xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#101716] px-3.5 text-sm"
        />
        <button
          type="button"
          onClick={addParked}
          className="min-h-[46px] px-4 rounded-2xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>موکول</span>
        </button>
      </div>

      {/* Parked list */}
      <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
        {config.parked.length === 0 ? (
          <p className="text-xs text-[#7A6F61] dark:text-[#8B9992] text-center py-4">
            هنوز نگرانی‌ای به ساعت {toPersianDigits(config.timeHHMM)} موکول نشده است.
          </p>
        ) : (
          config.parked.map((item) => (
            <div
              key={item.id}
              className="rounded-xl bg-[#FAF6F0] dark:bg-[#131C1A] border border-[#EDE6DA] dark:border-[#243430] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
            >
              <button
                type="button"
                onClick={() => {
                  const next = {
                    ...config,
                    parked: config.parked.map((p) =>
                      p.id === item.id ? {...p, resolved: !p.resolved} : p,
                    ),
                  };
                  updateConfig(next);
                }}
                className={`flex items-center gap-2 text-right flex-1 cursor-pointer ${
                  item.resolved ? 'line-through opacity-55' : ''
                }`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${
                    item.resolved
                      ? 'bg-[#14635C] text-white'
                      : 'bg-[#F2EBE0] dark:bg-[#202D2A] text-transparent'
                  }`}
                >
                  <Check className="h-3.5 w-3.5" />
                </span>
                <span className="text-[#221F1A] dark:text-[#F4EFE6]">{item.text}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  updateConfig({
                    ...config,
                    parked: config.parked.filter((p) => p.id !== item.id),
                  })
                }
                aria-label="حذف"
                className="text-[#9E473C] cursor-pointer shrink-0"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

/**
 * 6 (Part 2). Three Good Things Nightly Log (سه اتفاق خوب)
 */
export function ThreeGoodThingsStudio({
  onComplete,
}: {
  onComplete: (durationSec: number) => void;
}) {
  const [entries, setEntries] = useState<ThreeGoodThingsEntry[]>(loadThreeGoodThings);
  const [items, setItems] = useState<[string, string, string]>(['', '', '']);
  const [whyGood, setWhyGood] = useState('');
  const [savedBanner, setSavedBanner] = useState(false);

  const fillIdea = (idea: string) => {
    const emptyIdx = items.findIndex((x) => !x.trim());
    if (emptyIdx === -1) return;
    const copy: [string, string, string] = [...items] as [string, string, string];
    copy[emptyIdx] = idea;
    setItems(copy);
    triggerHaptic('light');
  };

  const handleSave = () => {
    if (!items.some((x) => x.trim())) return;
    const entry: ThreeGoodThingsEntry = {
      id: createId('tgt'),
      dateKey: getTodayKey(),
      items: [items[0].trim(), items[1].trim(), items[2].trim()],
      whyGood: whyGood.trim(),
      createdAt: new Date().toISOString(),
    };
    const next = [entry, ...entries];
    setEntries(next);
    saveThreeGoodThings(next);
    setItems(['', '', '']);
    setWhyGood('');
    setSavedBanner(true);
    triggerHaptic('success');
    onComplete(120);
    window.setTimeout(() => setSavedBanner(false), 3000);
  };

  const deleteEntry = (id: string) => {
    const next = entries.filter((e) => e.id !== id);
    setEntries(next);
    saveThreeGoodThings(next);
  };

  return (
    <div className="space-y-4">
      <div className="space-y-2.5">
        {[0, 1, 2].map((idx) => (
          <div key={idx} className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FBF2E1] dark:bg-[#2E2416] text-sm font-bold text-[#9E6A1C] dark:text-[#E3BE7A] tabular-nums">
              {toPersianDigits(idx + 1)}
            </span>
            <input
              type="text"
              value={items[idx]}
              onChange={(e) => {
                const copy: [string, string, string] = [...items] as [string, string, string];
                copy[idx] = e.target.value;
                setItems(copy);
              }}
              placeholder={
                idx === 0
                  ? 'مثلاً: یک فنجان چای دلچسب...'
                  : idx === 1
                    ? 'یک اتفاق کوچک خوب دیگر...'
                    : 'یک چیز ساده که باعث لبخند شد...'
              }
              className="flex-1 min-h-[46px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#101716] px-3.5 text-sm"
            />
          </div>
        ))}
      </div>

      {/* Inspiration hints */}
      <div className="space-y-1.5">
        <p className="text-[11px] font-semibold text-[#7A6F61] dark:text-[#8B9992]">
          ایده‌ی کوچک (برای پر کردن جای خالی بزن):
        </p>
        <div className="flex flex-wrap gap-1.5">
          {GOOD_THINGS_IDEAS.map((idea) => (
            <button
              key={idea}
              type="button"
              onClick={() => fillIdea(idea)}
              className="min-h-[32px] px-2.5 rounded-lg bg-[#F2EBE0] dark:bg-[#202D2A] text-[11px] font-medium text-[#5C5347] dark:text-[#B6C2BC] cursor-pointer hover:text-[#14635C]"
            >
              + {idea}
            </button>
          ))}
        </div>
      </div>

      <input
        type="text"
        value={whyGood}
        onChange={(e) => setWhyGood(e.target.value)}
        placeholder="چرا این لحظه‌ها برایت خوب بود؟ (اختیاری)"
        className="w-full min-h-[44px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#101716] px-3.5 text-xs sm:text-sm"
      />

      <button
        type="button"
        onClick={handleSave}
        disabled={!items.some((x) => x.trim())}
        className="w-full min-h-[48px] rounded-2xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
      >
        <Sparkles className="h-4 w-4" />
        <span>ثبت سه اتفاق خوب امشب</span>
      </button>

      {savedBanner && (
        <div className="rounded-xl bg-[#E2F1EE] dark:bg-[#1B332E] px-3.5 py-2.5 text-xs font-bold text-[#14635C] dark:text-[#78C6B7] flex items-center gap-1.5">
          <CheckCircle2 className="h-4 w-4" />
          <span>ثبت شد! شب آرامی داشته باشی.</span>
        </div>
      )}

      {/* History */}
      {entries.length > 0 && (
        <div className="pt-3 border-t border-[#EDE6DA] dark:border-[#243430] space-y-2">
          <p className="text-xs font-bold text-[#5C5347] dark:text-[#B6C2BC] tabular-nums">
            خاطرات خوب ثبت‌شده ({toPersianDigits(entries.length)} شب)
          </p>
          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {entries.map((entry) => (
              <div
                key={entry.id}
                className="rounded-xl bg-[#FAF6F0] dark:bg-[#131C1A] border border-[#EDE6DA] dark:border-[#243430] p-3 space-y-1.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-[#9E6A1C] dark:text-[#E3BE7A] tabular-nums">
                    {formatPersianDate(entry.createdAt)}
                  </span>
                  <button
                    type="button"
                    onClick={() => deleteEntry(entry.id)}
                    aria-label="حذف"
                    className="text-[#9E473C] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <ul className="space-y-0.5 text-[#221F1A] dark:text-[#F4EFE6]">
                  {entry.items.filter(Boolean).map((it, idx) => (
                    <li key={idx}>• {it}</li>
                  ))}
                </ul>
                {entry.whyGood && (
                  <p className="text-[11px] text-[#6E675C] dark:text-[#9EB0AA]">{entry.whyGood}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
