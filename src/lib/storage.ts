import type {AppState, SoundTrackId} from '../types';

export const STORAGE_KEY = 'sokoon_app_state_v1';

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toPersianDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)] ?? d);
}

export function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatPersianDate(isoOrDate: string): string {
  try {
    const date = new Date(isoOrDate);
    return new Intl.DateTimeFormat('fa-IR', {
      month: 'long',
      day: 'numeric',
    }).format(date);
  } catch {
    return isoOrDate;
  }
}

export function formatPersianTime(iso: string): string {
  try {
    const date = new Date(iso);
    return new Intl.DateTimeFormat('fa-IR', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return '';
  }
}

export function formatPersianDateTime(iso: string): string {
  try {
    const date = new Date(iso);
    const datePart = new Intl.DateTimeFormat('fa-IR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(date);
    const timePart = new Intl.DateTimeFormat('fa-IR', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
    return `${datePart} · ساعت ${timePart}`;
  } catch {
    return iso;
  }
}

export function createId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export const ZERO_VOLUMES: Record<SoundTrackId, number> = {
  rain: 0,
  forest: 0,
  desert: 0,
  sea: 0,
  fire: 0,
  samovar: 0,
  cafe: 0,
  metro: 0,
};

export const DEFAULT_COMPANION_PREFS = {
  companionName: 'همدل',
  userNickname: '',
  fontStyle: 'soft' as const,
  fontSize: 'large' as const,
  replyLength: 'balanced' as const,
  ambiance: 'linen' as const,
  autoReadReplies: false,
  showQuickTopics: true,
  showSafetyNote: true,
  defaultMode: 'default' as const,
};

export function createSyncCode(): string {
  const part = () => Math.random().toString(36).slice(2, 6);
  return `arm-${part()}-${part()}-${part()}`;
}

export const DEFAULT_USER_PROFILE = {
  displayName: '',
  email: '',
  bio: '',
  avatarColor: 'pine' as const,
  storageMode: 'local' as const,
  storageKey: '',
  lastSyncedAt: '',
};

export const DEFAULT_REMINDER_PREFS = {
  quietHoursEnabled: true,
  quietHoursStart: '22:30',
  quietHoursEnd: '07:30',
  activeDays: [0, 1, 2, 3, 4, 5, 6],
  deliveryChannel: 'both' as const,
  gentleTone: 'warm' as const,
  chimeSound: 'soft-bell' as const,
  snoozeMinutes: 15 as const,
  sleepPrepEnabled: false,
  sleepPrepTime: '22:00',
  waterPauseEnabled: false,
  waterPauseIntervalHours: 2 as const,
  customReminders: [],
};

export const DEFAULT_APP_STATE: AppState = {
  moods: [],
  sleep: [],
  diary: [],
  gratitude: [],
  worryItems: [],
  futureLetters: [],
  brainDumps: [],
  completedSkillIds: [],
  griefStepsDone: [],
  cbt: [],
  screenings: [],
  discoveryResults: [],
  chat: [],
  estekharehHistory: [],
  hafezHistory: [],
  customCopingCards: [],
  customAffirmations: [],
  favoriteAffirmationIds: [],
  savedTipIds: [],
  readAnnouncementIds: [],
  wellnessPlan: null,
  courseProgress: {},
  bookings: [],
  familyMembers: [
    {id: 'fam_me', name: 'من', role: 'خودم', mood: 'calm', updatedAt: new Date().toISOString()},
    {id: 'fam_mom', name: 'مادر', role: 'مادر', mood: 'calm', updatedAt: new Date().toISOString()},
    {id: 'fam_dad', name: 'پدر', role: 'پدر', mood: 'tired', updatedAt: new Date().toISOString()},
  ],
  pet: {
    name: 'گنجشک آرامش',
    points: 10,
    streakDays: 1,
    lastActiveDate: getTodayKey(),
    equippedAccessory: 'none',
    unlockedAccessories: ['none'],
  },
  cozyGames: {
    sparrowPets: 0,
    plantStage: 0,
    plantWaterCount: 0,
    eggsCollected: 0,
    breakfastsMade: 0,
    favoriteBreakfast: 'classic',
    pondFeeds: 0,
    petalsDropped: 0,
    journeyDate: '',
    journeyDoneIds: [],
  },
  breathingSessions: 0,
  alive: {
    count: 0,
    lastDate: '',
  },
  settings: {
    theme: 'light',
    largeText: false,
    localOnlyMode: false,
    shareMoodMemory: true,
    hidePrivateNotes: false,
    appLockPin: '',
    worryTime: '18:30',
    activePath: 'daily',
    newsDietEnabled: false,
    newsDietNightTime: '22:00',
    seniorCallName: 'یکی از عزیزانم',
    seniorCallTime: '18:00',
    microStepDoneDate: '',
    defaultPersona: 'kind-friend',
    breathChime: true,
    morningReminderEnabled: false,
    morningReminderTime: '08:30',
    breathReminderEnabled: false,
    breathIntervalHours: 3,
    gratitudeReminderEnabled: false,
    gratitudeReminderTime: '21:00',
    gratitudeBrowserNotify: false,
    gratitudeReminderLastDate: '',
    gratitudeReminderSnoozeUntil: 0,
    medicationLabel: 'ویتامین یا داروی روزانه',
    medicationTime: '21:00',
    medicationTakenDate: '',
    companionPrefs: DEFAULT_COMPANION_PREFS,
    profile: DEFAULT_USER_PROFILE,
    reminderPrefs: DEFAULT_REMINDER_PREFS,
    modules: {
      culture: true,
      pet: true,
      family: true,
      konkoor: true,
      medicationReminder: true,
      aliveCheck: true,
      stories: true,
      experts: true,
    },
  },
};

export function loadAppState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_APP_STATE;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    return {
      ...DEFAULT_APP_STATE,
      ...parsed,
      hafezHistory: Array.isArray(parsed.hafezHistory) ? parsed.hafezHistory : [],
      pet: {
        ...DEFAULT_APP_STATE.pet,
        ...(parsed.pet || {}),
      },
      cozyGames: {
        ...DEFAULT_APP_STATE.cozyGames,
        ...(parsed.cozyGames || {}),
      },
      alive: {
        ...DEFAULT_APP_STATE.alive,
        ...(parsed.alive || {}),
      },
      settings: {
        ...DEFAULT_APP_STATE.settings,
        ...(parsed.settings || {}),
        companionPrefs: {
          ...DEFAULT_COMPANION_PREFS,
          ...(parsed.settings?.companionPrefs || {}),
        },
        profile: {
          ...DEFAULT_USER_PROFILE,
          ...(parsed.settings?.profile || {}),
        },
        reminderPrefs: {
          ...DEFAULT_REMINDER_PREFS,
          ...(parsed.settings?.reminderPrefs || {}),
          activeDays: Array.isArray(parsed.settings?.reminderPrefs?.activeDays)
            ? parsed.settings!.reminderPrefs!.activeDays
            : DEFAULT_REMINDER_PREFS.activeDays,
          customReminders: Array.isArray(parsed.settings?.reminderPrefs?.customReminders)
            ? parsed.settings!.reminderPrefs!.customReminders
            : [],
        },
        modules: {
          ...DEFAULT_APP_STATE.settings.modules,
          ...(parsed.settings?.modules || {}),
        },
      },
    };
  } catch {
    return DEFAULT_APP_STATE;
  }
}

export function saveAppState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors gracefully
  }
}

export function calculateSleepHours(bedtime: string, wakeTime: string): number {
  const [bh, bm] = bedtime.split(':').map(Number);
  const [wh, wm] = wakeTime.split(':').map(Number);
  if ([bh, bm, wh, wm].some((n) => Number.isNaN(n))) return 0;
  let startMin = bh * 60 + bm;
  let endMin = wh * 60 + wm;
  if (endMin <= startMin) endMin += 24 * 60;
  return Math.round(((endMin - startMin) / 60) * 10) / 10;
}

export function downloadJsonFile(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], {type: 'application/json;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
