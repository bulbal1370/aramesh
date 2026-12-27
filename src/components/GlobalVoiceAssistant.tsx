import {useEffect, useRef, useState} from 'react';
import {
  CornerDownLeft,
  Mic,
  MicOff,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import {triggerHaptic} from '../lib/eitaaSdk';
import {
  insertDictationIntoTarget,
  isEditableVoiceTarget,
  isVoiceDictationSupported,
  resolveFieldLabel,
  setNativeEditableValue,
  startVoiceSession,
  type EditableTarget,
  type VoiceLang,
  type VoiceSessionHandle,
} from '../lib/voiceDictation';

const LANG_STORAGE_KEY = 'aramesh_voice_lang_v1';

/**
 * Focus-aware global Persian voice-to-text assistant dock.
 * Automatically activates for ANY text input or textarea across the entire app
 * (chat, mood notes, journal, worry studio, search bars, booking & admin forms).
 */
export function GlobalVoiceAssistant() {
  const [target, setTarget] = useState<EditableTarget | null>(null);
  const [fieldLabel, setFieldLabel] = useState<string>('کادر نوشتن');
  const [isTextarea, setIsTextarea] = useState(false);
  const [dismissedForTarget, setDismissedForTarget] = useState(false);

  const [listening, setListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [undoStack, setUndoStack] = useState<string[]>([]);
  const [lang, setLang] = useState<VoiceLang>(() => {
    try {
      return window.localStorage.getItem(LANG_STORAGE_KEY) === 'en-US' ? 'en-US' : 'fa-IR';
    } catch {
      return 'fa-IR';
    }
  });
  const [supported] = useState<boolean>(() => isVoiceDictationSupported());

  const sessionRef = useRef<VoiceSessionHandle | null>(null);
  const targetRef = useRef<EditableTarget | null>(null);
  const hideTimerRef = useRef<number | null>(null);

  targetRef.current = target;

  const stopSession = () => {
    sessionRef.current?.stop();
    sessionRef.current = null;
    setListening(false);
    setInterimText('');
  };

  useEffect(() => {
    const clearHideTimer = () => {
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
    };

    const onFocusIn = (e: FocusEvent) => {
      if (isEditableVoiceTarget(e.target)) {
        clearHideTimer();
        const nextEl = e.target;
        const switchedField = nextEl !== targetRef.current;
        if (switchedField) {
          stopSession();
          setUndoStack([]);
          setErrorMsg(null);
          setDismissedForTarget(false);
        }
        setTarget(nextEl);
        setFieldLabel(resolveFieldLabel(nextEl));
        setIsTextarea(nextEl instanceof HTMLTextAreaElement);
      }
    };

    const onFocusOut = () => {
      clearHideTimer();
      hideTimerRef.current = window.setTimeout(() => {
        // Keep visible if actively listening or if focus moved inside dock or another input
        if (sessionRef.current) return;
        const active = document.activeElement;
        if (active instanceof HTMLElement && active.closest('[data-voice-dock="true"]')) return;
        if (isEditableVoiceTarget(active)) return;
        setTarget(null);
        setErrorMsg(null);
        setInterimText('');
        setUndoStack([]);
      }, 220);
    };

    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    return () => {
      clearHideTimer();
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
      sessionRef.current?.abort();
    };
  }, []);

  // Automatically dismiss if the focused element was unmounted
  useEffect(() => {
    if (!target) return;
    if (!document.body.contains(target)) {
      stopSession();
      setTarget(null);
    }
  });

  const handleToggleListening = (overrideLang?: VoiceLang) => {
    setErrorMsg(null);
    const activeTarget = targetRef.current;
    if (!activeTarget || !document.body.contains(activeTarget)) return;

    if (listening && !overrideLang) {
      triggerHaptic('light');
      stopSession();
      return;
    }

    const activeLang = overrideLang || lang;
    triggerHaptic('select');
    const handle = startVoiceSession({
      lang: activeLang,
      continuous: true,
      onStart: () => {
        setListening(true);
        setErrorMsg(null);
      },
      onInterim: (text) => setInterimText(text),
      onFinal: (chunk) => {
        const el = targetRef.current;
        if (!el || !document.body.contains(el)) return;
        const {previousValue} = insertDictationIntoTarget(el, chunk);
        setUndoStack((prev) => [...prev.slice(-9), previousValue]);
        triggerHaptic('light');
      },
      onError: (msg, fatal) => {
        setErrorMsg(msg);
        if (fatal) {
          sessionRef.current = null;
          setListening(false);
          setInterimText('');
        }
      },
      onEnd: () => {
        sessionRef.current = null;
        setListening(false);
        setInterimText('');
      },
    });

    if (handle) {
      sessionRef.current = handle;
    }
  };

  const handleToggleLang = () => {
    const next: VoiceLang = lang === 'fa-IR' ? 'en-US' : 'fa-IR';
    setLang(next);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // Ignore storage error
    }
    triggerHaptic('light');
    if (listening) {
      stopSession();
      window.setTimeout(() => handleToggleListening(next), 180);
    }
  };

  const handleInsertText = (symbol: string) => {
    const el = targetRef.current;
    if (!el || !document.body.contains(el)) return;
    triggerHaptic('light');
    const {previousValue} = insertDictationIntoTarget(el, symbol);
    setUndoStack((prev) => [...prev.slice(-9), previousValue]);
    el.focus();
  };

  const handleUndo = () => {
    const el = targetRef.current;
    if (!el || undoStack.length === 0) return;
    triggerHaptic('light');
    const prevVal = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    setNativeEditableValue(el, prevVal, prevVal.length);
    el.focus();
  };

  const handleClear = () => {
    const el = targetRef.current;
    if (!el || !el.value) return;
    triggerHaptic('soft');
    setUndoStack((prev) => [...prev.slice(-9), el.value]);
    setNativeEditableValue(el, '', 0);
    el.focus();
  };

  if (!target || dismissedForTarget) return null;

  const preventBlur = (e: React.PointerEvent | React.MouseEvent) => {
    e.preventDefault();
  };

  return (
    <div
      data-voice-dock="true"
      dir="rtl"
      role="region"
      aria-label="دستیار صوت به متن"
      className="fixed inset-x-0 bottom-[74px] md:bottom-5 z-[95] px-3 sm:px-4 pointer-events-none flex justify-center animate-enter"
    >
      <div
        className={`pointer-events-auto w-full max-w-xl rounded-3xl border shadow-[0_18px_46px_-14px_rgba(14,32,28,0.38)] backdrop-blur-xl transition-colors duration-200 overflow-hidden ${
          listening
            ? 'bg-[#FFFDF9]/96 dark:bg-[#13221E]/96 border-[#14635C]/55 dark:border-[#78C6B7]/55'
            : 'bg-[#FFFDF9]/94 dark:bg-[#15201D]/94 border-[#DFD5C5] dark:border-[#2A3B36]'
        }`}
      >
        {/* Live interim transcript / helpful error strip */}
        {(listening || interimText || errorMsg) && (
          <div className="px-4 pt-3 pb-2 border-b border-black/6 dark:border-white/8 flex items-center gap-2.5 text-xs">
            {listening && (
              <div className="flex items-center gap-[3px] h-5 shrink-0" aria-hidden="true">
                <span className="w-[3px] h-4 rounded-full bg-[#14635C] dark:bg-[#78C6B7] animate-voice-bar-1" />
                <span className="w-[3px] h-5 rounded-full bg-[#14635C] dark:bg-[#78C6B7] animate-voice-bar-2" />
                <span className="w-[3px] h-3.5 rounded-full bg-[#14635C] dark:bg-[#78C6B7] animate-voice-bar-3" />
                <span className="w-[3px] h-4.5 rounded-full bg-[#14635C] dark:bg-[#78C6B7] animate-voice-bar-4" />
              </div>
            )}

            <p
              className={`flex-1 min-w-0 truncate ${
                errorMsg
                  ? 'text-[#9E382E] dark:text-[#F0ACA2] font-semibold'
                  : 'text-[var(--ink)] font-medium'
              }`}
            >
              {errorMsg
                ? errorMsg
                : interimText
                  ? interimText
                  : lang === 'fa-IR'
                    ? 'در حال شنیدن صدای فارسی تو… آرام صحبت کن'
                    : 'Listening in English… speak naturally'}
            </p>
          </div>
        )}

        {/* Main Thumb-Friendly Control Row */}
        <div className="px-2.5 sm:px-3 py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onPointerDown={preventBlur}
              onClick={() => handleToggleListening()}
              aria-label={listening ? 'توقف تبدیل صدا به متن' : 'شروع تبدیل صدا به متن'}
              className={`relative flex h-11 min-w-[44px] px-3.5 shrink-0 items-center justify-center gap-2 rounded-2xl text-xs font-extrabold cursor-pointer transition-all active:scale-[0.95] whitespace-nowrap ${
                listening
                  ? 'bg-[#B84237] text-white shadow-sm'
                  : 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0C1513] shadow-sm hover:opacity-95'
              }`}
            >
              {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              <span>{listening ? 'توقف' : 'بگو تا بنویسم'}</span>
            </button>

            <div className="min-w-0 hidden sm:block">
              <p className="text-[11px] font-bold text-[var(--ink)] truncate max-w-[160px]">
                {fieldLabel}
              </p>
              <p className="text-[10px] text-[var(--ink-muted)] truncate">
                {supported
                  ? lang === 'fa-IR'
                    ? 'فرمان: «نقطه»، «ویرگول»، «خط جدید»'
                    : 'Dictation active in English'
                  : 'نیاز به مرورگر Chrome / Edge / Safari'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {/* Quick punctuation helpers (very handy on mobile) */}
            {isTextarea && (
              <>
                <button
                  type="button"
                  onPointerDown={preventBlur}
                  onClick={() => handleInsertText('،')}
                  title="درج ویرگول"
                  aria-label="درج ویرگول"
                  className="hidden sm:flex h-9 w-8 items-center justify-center rounded-xl bg-[#F2EBE0] dark:bg-[#1E2B27] text-sm font-bold text-[var(--ink-secondary)] hover:text-[var(--ink)] cursor-pointer"
                >
                  ،
                </button>
                <button
                  type="button"
                  onPointerDown={preventBlur}
                  onClick={() => handleInsertText('.')}
                  title="درج نقطه"
                  aria-label="درج نقطه"
                  className="hidden sm:flex h-9 w-8 items-center justify-center rounded-xl bg-[#F2EBE0] dark:bg-[#1E2B27] text-sm font-bold text-[var(--ink-secondary)] hover:text-[var(--ink)] cursor-pointer"
                >
                  .
                </button>
                <button
                  type="button"
                  onPointerDown={preventBlur}
                  onClick={() => handleInsertText('\n')}
                  title="خط جدید"
                  aria-label="خط جدید"
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F2EBE0] dark:bg-[#1E2B27] text-[var(--ink-secondary)] hover:text-[var(--ink)] cursor-pointer"
                >
                  <CornerDownLeft className="h-3.5 w-3.5" />
                </button>
              </>
            )}

            {undoStack.length > 0 && (
              <button
                type="button"
                onPointerDown={preventBlur}
                onClick={handleUndo}
                title="برگشت آخرین جمله"
                aria-label="برگشت آخرین جمله"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F2EBE0] dark:bg-[#1E2B27] text-[#14635C] dark:text-[#78C6B7] cursor-pointer"
              >
                <Undo2 className="h-3.5 w-3.5" />
              </button>
            )}

            {target.value.length > 0 && (
              <button
                type="button"
                onPointerDown={preventBlur}
                onClick={handleClear}
                title="پاک کردن متن"
                aria-label="پاک کردن متن"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F2EBE0] dark:bg-[#1E2B27] text-[#7A6F61] dark:text-[#9CB0AA] hover:text-[#B84237] cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}

            <button
              type="button"
              onPointerDown={preventBlur}
              onClick={handleToggleLang}
              title="تغییر زبان گفتار (فارسی / انگلیسی)"
              className="flex h-9 px-2.5 items-center justify-center rounded-xl bg-[#F2EBE0] dark:bg-[#1E2B27] text-[11px] font-extrabold text-[var(--ink-secondary)] hover:text-[var(--ink)] cursor-pointer whitespace-nowrap"
            >
              {lang === 'fa-IR' ? 'فا' : 'EN'}
            </button>

            <button
              type="button"
              onPointerDown={preventBlur}
              onClick={() => {
                stopSession();
                setDismissedForTarget(true);
              }}
              title="بستن نوار صوتی"
              aria-label="بستن نوار صوتی"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-[#7A6F61] dark:text-[#9CB0AA] hover:bg-[#F2EBE0] dark:hover:bg-[#1E2B27] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
