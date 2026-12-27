import type {GentleChimeId, GentleNotificationTone} from '../types';

export const PERSIAN_WEEKDAYS_SHORT = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'] as const;
export const PERSIAN_WEEKDAYS_FULL = [
  'شنبه',
  'یک‌شنبه',
  'دوشنبه',
  'سه‌شنبه',
  'چهارشنبه',
  'پنج‌شنبه',
  'جمعه',
] as const;

export const CHIME_OPTIONS: Array<{id: GentleChimeId; label: string; desc: string}> = [
  {id: 'soft-bell', label: 'زنگ ملایم', desc: 'صدای زلال و کوتاه'},
  {id: 'tibetan', label: 'کاسه تبتی', desc: 'طنین عمیق و آرام'},
  {id: 'rain-drop', label: 'قطره آب', desc: 'لمس صوتی بسیار لطیف'},
  {id: 'none', label: 'بی‌صدا', desc: 'فقط اعلان تصویری'},
];

export const TONE_OPTIONS: Array<{id: GentleNotificationTone; label: string; desc: string}> = [
  {id: 'warm', label: 'صمیمی و گرم', desc: 'ملایم و دوستانه'},
  {id: 'short', label: 'کوتاه و ساده', desc: 'سریع و بدون حاشیه'},
  {id: 'poetic', label: 'شاعرانه و آرام', desc: 'آهنگین و دلنشین'},
];

/** Converts JS getDay() (0=Sun..6=Sat) to Persian week index (0=Sat..6=Fri). */
export function getPersianWeekdayIndex(date: Date = new Date()): number {
  const jsDay = date.getDay();
  return (jsDay + 1) % 7;
}

function parseMinutes(hhmm: string, fallback: number): number {
  const parts = (hhmm || '').split(':');
  if (parts.length !== 2) return fallback;
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return fallback;
  return h * 60 + m;
}

/** Handles overnight quiet windows like 22:30 -> 07:30 cleanly. */
export function isWithinQuietHours(
  now: Date,
  enabled: boolean,
  startHHMM: string,
  endHHMM: string,
): boolean {
  if (!enabled) return false;
  const cur = now.getHours() * 60 + now.getMinutes();
  const start = parseMinutes(startHHMM, 22 * 60 + 30);
  const end = parseMinutes(endHHMM, 7 * 60 + 30);
  if (start === end) return false;
  if (start < end) {
    return cur >= start && cur < end;
  }
  return cur >= start || cur < end;
}

export type CalmingNotificationKind =
  | 'morning'
  | 'breath'
  | 'water'
  | 'medication'
  | 'sleep'
  | 'gratitude'
  | 'custom';

export function getGentleNotificationCopy(
  kind: CalmingNotificationKind,
  tone: GentleNotificationTone,
  customLabel?: string,
): {title: string; body: string} {
  if (kind === 'custom') {
    const label = (customLabel || 'یادآور شخصی').trim();
    if (tone === 'short') return {title: label, body: 'زمان انجام این کار رسیده است.'};
    if (tone === 'poetic') {
      return {title: label, body: 'مکثی آرام کن و با مهربانی به این قرار کوچک برس.'};
    }
    return {title: label, body: 'دوستِ خوبم، وقتش رسیده کمی برای این یادآور وقت بگذاری.'};
  }

  const copyMap: Record<
    Exclude<CalmingNotificationKind, 'custom'>,
    Record<GentleNotificationTone, {title: string; body: string}>
  > = {
    morning: {
      warm: {
        title: 'صبح بخیر، حالت چطوره؟',
        body: 'چند ثانیه مکث کن و حال امروزت را با مهربانی در بخش حالِ من ثبت کن.',
      },
      short: {title: 'ثبت حال صبحگاهی', body: 'احساس فعلی‌ات را در آرامش ثبت کن.'},
      poetic: {
        title: 'آغازی آرام برای امروز',
        body: 'پیش از شلوغی روز، نگاهی نرم به هوای دلت بینداز.',
      },
    },
    breath: {
      warm: {
        title: 'وقت یک نفس عمیق است',
        body: 'شانه‌هایت را رها کن و با سه دم و بازدم آرام دوباره به لحظه برگرد.',
      },
      short: {title: 'تنفس کوتاه', body: '۱ دقیقه مکث و تنفس آرام.'},
      poetic: {
        title: 'لحظه‌ای از هیاهو فاصله بگیر',
        body: 'دمی عمیق از آرامش بگیر و خستگی را با بازدمی نرم رها کن.',
      },
    },
    water: {
      warm: {
        title: 'نوشیدن آب و استراحت چشم',
        body: 'یک لیوان آب بنوش و چند ثانیه به دورترین نقطه نگاه کن تا چشمت آرام بگیرد.',
      },
      short: {title: 'آب و استراحت چشم', body: 'یک لیوان آب بنوش و کمی پلک بزن.'},
      poetic: {
        title: 'جرعه‌ای تازگی برای تن و نگاه',
        body: 'کمی از صفحه فاصله بگیر و با یک لیوان آب به بدنت لبخند بزن.',
      },
    },
    medication: {
      warm: {
        title: customLabel?.trim() || 'یادآور دارو / عادت روزانه',
        body: 'زمان مراقبت روزانه‌ات رسیده؛ فراموش نکن تیک آن را بزنی.',
      },
      short: {title: customLabel?.trim() || 'دارو / عادت', body: 'زمان انجام این عادت رسیده است.'},
      poetic: {
        title: customLabel?.trim() || 'مراقبت مهربانانه از خود',
        body: 'هر قدم کوچک روزانه، هدیه‌ای آرام به سلامت فردای توست.',
      },
    },
    sleep: {
      warm: {
        title: 'وقت آماده‌شدن برای خواب آرام',
        body: 'نور صفحه را کم کن و با یک داستان شب یا صدای باران به خواب نزدیک شو.',
      },
      short: {title: 'زمان استراحت شبانه', body: 'کم‌کم برای خوابی آرام آماده شو.'},
      poetic: {
        title: 'شب کم‌کم آرام می‌گیرد',
        body: 'فکرهای امروز را کنار بگذار و شب را به قصه و سکوت بسپار.',
      },
    },
    gratitude: {
      warm: {
        title: 'یک دلخوشی کوچک امروز را بنویس',
        body: 'حتی یک لبخند ساده یا یک چای گرم ارزش ثبت کردن دارد.',
      },
      short: {title: 'ثبت شکرگزاری', body: 'یک چیز خوب امروز را یادداشت کن.'},
      poetic: {
        title: 'ردّ پای روشنی در امروزت',
        body: 'پیش از پایان روز، یک لحظه دلگرم‌کننده را در دفتر دلت نگه دار.',
      },
    },
  };

  return copyMap[kind][tone];
}

/** Plays a soft synthesized chime using Web Audio API (zero external files). */
export function playGentleChime(chime: GentleChimeId): void {
  if (chime === 'none' || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (
      freq: number,
      type: OscillatorType,
      peak: number,
      duration: number,
      delay = 0,
      endFreq?: number,
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + delay);
      if (endFreq) {
        osc.frequency.exponentialRampToValueAtTime(endFreq, now + delay + duration);
      }
      gain.gain.setValueAtTime(0.0001, now + delay);
      gain.gain.linearRampToValueAtTime(peak, now + delay + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + duration + 0.05);
    };

    if (chime === 'soft-bell') {
      playTone(523.25, 'sine', 0.14, 1.4, 0);
      playTone(783.99, 'sine', 0.08, 1.6, 0.12);
    } else if (chime === 'tibetan') {
      playTone(256, 'sine', 0.16, 2.4, 0);
      playTone(512, 'triangle', 0.05, 2.0, 0.04);
      playTone(384, 'sine', 0.04, 1.9, 0.08);
    } else if (chime === 'rain-drop') {
      playTone(880, 'sine', 0.09, 0.35, 0, 420);
      playTone(1046.5, 'sine', 0.06, 0.32, 0.22, 520);
    }

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 2800);
  } catch {
    // Ignore autoplay / audio context restrictions silently
  }
}

export function canUseBrowserAlerts(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getBrowserAlertPermission(): NotificationPermission | 'unsupported' {
  if (!canUseBrowserAlerts()) return 'unsupported';
  return Notification.permission;
}

export function sendSystemNotification(title: string, body: string): void {
  if (!canUseBrowserAlerts() || Notification.permission !== 'granted') return;
  try {
    new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
      tag: `aramesh-calm-${title.slice(0, 16)}`,
    });
  } catch {
    // Ignore browser notification quirks inside iframes
  }
}
