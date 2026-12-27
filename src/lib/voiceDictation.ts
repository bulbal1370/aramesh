/**
 * Shared Persian/English Web Speech API voice-to-text engine.
 * Works cleanly with React controlled inputs/textareas via native value setter
 * + bubbling `input` event so EVERY form across the app stays in sync.
 */

export type VoiceLang = 'fa-IR' | 'en-US';

export type EditableTarget = HTMLInputElement | HTMLTextAreaElement;

const IGNORED_INPUT_TYPES = new Set([
  'password',
  'date',
  'time',
  'datetime-local',
  'month',
  'week',
  'number',
  'range',
  'color',
  'checkbox',
  'radio',
  'file',
  'hidden',
  'submit',
  'reset',
  'button',
  'image',
]);

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

export interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

export function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function isVoiceDictationSupported(): boolean {
  return Boolean(getSpeechRecognitionCtor());
}

export function isEditableVoiceTarget(el: EventTarget | null): el is EditableTarget {
  if (!(el instanceof HTMLElement)) return false;
  if (el.dataset.noVoice === 'true') return false;
  if (el.closest('[data-voice-dock="true"]')) return false;

  if (el instanceof HTMLTextAreaElement) {
    return !el.readOnly && !el.disabled;
  }
  if (el instanceof HTMLInputElement) {
    const type = (el.type || 'text').toLowerCase();
    if (IGNORED_INPUT_TYPES.has(type)) return false;
    return !el.readOnly && !el.disabled;
  }
  return false;
}

/** Resolve a concise, friendly Persian label for the focused input/textarea. */
export function resolveFieldLabel(el: EditableTarget): string {
  const explicitAria = el.getAttribute('aria-label')?.trim();
  if (explicitAria) return explicitAria;

  if (el.id) {
    try {
      const labelEl = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
      const text = labelEl?.textContent?.trim();
      if (text) return text;
    } catch {
      // Ignore invalid selector
    }
  }

  const placeholder = el.placeholder?.trim();
  if (placeholder) {
    return placeholder.length > 34 ? `${placeholder.slice(0, 34)}…` : placeholder;
  }

  return el instanceof HTMLTextAreaElement ? 'متن یادداشت' : 'کادر نوشتن';
}

/** Map common safe spoken Persian punctuation phrases to symbols. */
export function formatPersianDictationText(raw: string, lang: VoiceLang): string {
  let out = raw.replace(/\s+/g, ' ').trim();
  if (!out) return '';

  if (lang === 'fa-IR') {
    out = out
      .replace(/(^|\s)خط جدید(\s|$)/g, '\n')
      .replace(/(^|\s)پاراگراف بعدی(\s|$)/g, '\n\n')
      .replace(/(^|\s)علامت سؤال(\s|$)/g, '؟ ')
      .replace(/(^|\s)علامت سوال(\s|$)/g, '؟ ')
      .replace(/(^|\s)نقطه سر خط(\s|$)/g, '.\n')
      .replace(/\s+نقطه$/g, '.')
      .replace(/\s+ویرگول(?=\s|$)/g, '،');
  }
  return out.replace(/[ \t]+\n/g, '\n').replace(/\n[ \t]+/g, '\n');
}

/**
 * Sets value on a controlled React input/textarea using the native prototype setter
 * and fires bubbling `input` & `change` events so React state always updates.
 */
export function setNativeEditableValue(
  el: EditableTarget,
  nextValue: string,
  caretPos?: number,
): void {
  const proto =
    el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
  if (descriptor?.set) {
    descriptor.set.call(el, nextValue);
  } else {
    el.value = nextValue;
  }

  el.dispatchEvent(new Event('input', {bubbles: true}));
  el.dispatchEvent(new Event('change', {bubbles: true}));

  if (typeof caretPos === 'number') {
    try {
      el.setSelectionRange(caretPos, caretPos);
    } catch {
      // Some input types (e.g. email/search on older browsers) disallow setSelectionRange
    }
  }
}

/** Inserts text cleanly at the current cursor/selection with smart spacing. */
export function insertDictationIntoTarget(
  el: EditableTarget,
  chunk: string,
): {previousValue: string; nextValue: string; caret: number} {
  const previousValue = el.value;
  let start = previousValue.length;
  let end = previousValue.length;
  try {
    if (typeof el.selectionStart === 'number' && typeof el.selectionEnd === 'number') {
      start = el.selectionStart;
      end = el.selectionEnd;
    }
  } catch {
    // Fallback to end of value
  }

  const before = previousValue.slice(0, start);
  const after = previousValue.slice(end);
  const isPunctuation = /^[.،؟!,;:)\]]/.test(chunk) || chunk.startsWith('\n');
  const needsLeadSpace =
    !isPunctuation && before.length > 0 && !/[\s(\[«]$/.test(before);
  const needsTrailSpace =
    !chunk.endsWith('\n') && after.length > 0 && !/^[\s.,،؟!:;)\]»]/.test(after);

  const inserted = `${needsLeadSpace ? ' ' : ''}${chunk}${needsTrailSpace ? ' ' : ''}`;
  const nextValue = `${before}${inserted}${after}`;
  const caret = before.length + (needsLeadSpace ? 1 : 0) + chunk.length;

  setNativeEditableValue(el, nextValue, caret);
  return {previousValue, nextValue, caret};
}

export function getPersianVoiceError(code: string): string {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'اجازه‌ی دسترسی به میکروفون داده نشده است؛ از تنظیمات مرورگر آن را فعال کن.';
    case 'audio-capture':
      return 'میکروفون روی دستگاه پیدا نشد یا در برنامه‌ی دیگری مشغول است.';
    case 'network':
      return 'برای تبدیل دقیق صدا به متن، اتصال اینترنت لازم است.';
    case 'no-speech':
      return 'صدایی شنیده نشد؛ کمی نزدیک‌تر صحبت کن و دوباره بزن.';
    case 'aborted':
      return '';
    default:
      return 'تبدیل صدا به متن موقتاً متوقف شد؛ دوباره امتحان کن.';
  }
}

export interface VoiceSessionHandle {
  stop: () => void;
  abort: () => void;
}

export function startVoiceSession(options: {
  lang: VoiceLang;
  continuous?: boolean;
  onStart?: () => void;
  onInterim?: (text: string) => void;
  onFinal?: (text: string) => void;
  onError?: (message: string, fatal: boolean) => void;
  onEnd?: () => void;
}): VoiceSessionHandle | null {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    options.onError?.(
      'تبدیل صدا به متن در این مرورگر پشتیبانی نمی‌شود. برای تجربه‌ی کامل از Chrome، Edge یا Safari جدید استفاده کن.',
      true,
    );
    return null;
  }

  let stoppedByUser = false;
  let fatalError = false;
  let rec: SpeechRecognitionLike | null = null;

  try {
    rec = new Ctor();
  } catch {
    options.onError?.('راه‌اندازی میکروفون ممکن نشد.', true);
    return null;
  }

  rec.lang = options.lang;
  rec.continuous = options.continuous ?? true;
  rec.interimResults = true;
  rec.maxAlternatives = 1;

  rec.onstart = () => {
    options.onStart?.();
  };

  rec.onresult = (event) => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i];
      const transcript = result?.[0]?.transcript || '';
      if (!transcript) continue;
      if (result.isFinal) {
        const cleaned = formatPersianDictationText(transcript, options.lang);
        if (cleaned) options.onFinal?.(cleaned);
      } else {
        interim += transcript;
      }
    }
    options.onInterim?.(interim.trim());
  };

  rec.onerror = (event) => {
    const code = event?.error || 'unknown';
    const isFatal =
      code === 'not-allowed' ||
      code === 'service-not-allowed' ||
      code === 'audio-capture' ||
      code === 'network';
    if (isFatal) fatalError = true;
    const msg = getPersianVoiceError(code);
    if (msg && !(code === 'no-speech' && options.continuous)) {
      options.onError?.(msg, isFatal);
    }
  };

  rec.onend = () => {
    options.onInterim?.('');
    if (!stoppedByUser && !fatalError && (options.continuous ?? true) && rec) {
      // Gentle auto-continue so users can pause to think mid-sentence
      try {
        rec.start();
        return;
      } catch {
        // Fall through to onEnd
      }
    }
    options.onEnd?.();
  };

  try {
    rec.start();
  } catch {
    options.onError?.('امکان شروع ضبط صدا نیست؛ صفحه را بررسی کن.', true);
    return null;
  }

  return {
    stop: () => {
      stoppedByUser = true;
      try {
        rec?.stop();
      } catch {
        // Ignore already stopped
      }
    },
    abort: () => {
      stoppedByUser = true;
      try {
        rec?.abort();
      } catch {
        // Ignore already aborted
      }
    },
  };
}
