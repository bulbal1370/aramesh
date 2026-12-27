import {useEffect, useState} from 'react';
import {
  Cloud,
  CloudRain,
  Coffee,
  Compass,
  Feather,
  Flame,
  Frown,
  Heart,
  Leaf,
  Meh,
  Moon,
  Smile,
  Sparkles,
  Sun,
  Users,
  Wind,
  Zap,
} from 'lucide-react';
import type {MoodEnergy, MoodEntry, MoodValence} from '../types';

export type MoodToneId =
  | 'emerald'
  | 'gold'
  | 'amber'
  | 'teal'
  | 'slate'
  | 'indigo'
  | 'rose'
  | 'plum';

export type MoodIconKey =
  | 'smile'
  | 'heart'
  | 'sun'
  | 'leaf'
  | 'coffee'
  | 'cloud'
  | 'zap'
  | 'flame'
  | 'moon'
  | 'sparkles'
  | 'frown'
  | 'meh'
  | 'rain'
  | 'users'
  | 'compass'
  | 'feather'
  | 'wind';

export interface MoodCategoryItem {
  id: string;
  label: string;
  hint: string;
  score: 1 | 2 | 3 | 4 | 5;
  valence: MoodValence;
  tone: MoodToneId;
  icon: MoodIconKey;
  isDefault?: boolean;
}

export interface MoodToneClasses {
  barClass: string;
  textClass: string;
  softClass: string;
  borderClass: string;
  hex: string;
  label: string;
}

export const MOOD_TONE_STYLES: Record<MoodToneId, MoodToneClasses> = {
  emerald: {
    label: 'سبز یشمی',
    hex: '#1F7A5C',
    barClass: 'bg-[#1F7A5C] dark:bg-[#6BC4A3]',
    textClass: 'text-[#186048] dark:text-[#7CD0B1]',
    softClass: 'bg-[#E3F3EC] dark:bg-[#172F27]',
    borderClass: 'border-[#1F7A5C]/45 dark:border-[#6BC4A3]/45',
  },
  teal: {
    label: 'فیروزه‌ای آرام',
    hex: '#14534A',
    barClass: 'bg-[#14534A] dark:bg-[#75C2B2]',
    textClass: 'text-[#14534A] dark:text-[#75C2B2]',
    softClass: 'bg-[#E3EFEB] dark:bg-[#19302B]',
    borderClass: 'border-[#14534A]/45 dark:border-[#75C2B2]/45',
  },
  gold: {
    label: 'طلایی گرم',
    hex: '#9A6B26',
    barClass: 'bg-[#9A6B26] dark:bg-[#DDB976]',
    textClass: 'text-[#8C5F20] dark:text-[#DDB976]',
    softClass: 'bg-[#F4ECDC] dark:bg-[#2B2316]',
    borderClass: 'border-[#9A6B26]/45 dark:border-[#DDB976]/45',
  },
  amber: {
    label: 'کهربایی روشن',
    hex: '#B87B1E',
    barClass: 'bg-[#B87B1E] dark:bg-[#E8BE6E]',
    textClass: 'text-[#976314] dark:text-[#EAC378]',
    softClass: 'bg-[#FAF0DB] dark:bg-[#2E2414]',
    borderClass: 'border-[#B87B1E]/45 dark:border-[#E8BE6E]/45',
  },
  indigo: {
    label: 'آبی نیلی',
    hex: '#3E5F8A',
    barClass: 'bg-[#3E5F8A] dark:bg-[#93B8E6]',
    textClass: 'text-[#314E73] dark:text-[#A0C2EC]',
    softClass: 'bg-[#E7EFF8] dark:bg-[#192636]',
    borderClass: 'border-[#3E5F8A]/45 dark:border-[#93B8E6]/45',
  },
  plum: {
    label: 'ارغوانی ملایم',
    hex: '#78436F',
    barClass: 'bg-[#78436F] dark:bg-[#D9AED2]',
    textClass: 'text-[#6A3862] dark:text-[#DFB6D9]',
    softClass: 'bg-[#F3E9F1] dark:bg-[#2B1F29]',
    borderClass: 'border-[#78436F]/45 dark:border-[#D9AED2]/45',
  },
  rose: {
    label: 'آجری ملایم',
    hex: '#A8473B',
    barClass: 'bg-[#A8473B] dark:bg-[#E49A90]',
    textClass: 'text-[#923A30] dark:text-[#E9A69D]',
    softClass: 'bg-[#F7E8E5] dark:bg-[#311F1C]',
    borderClass: 'border-[#A8473B]/45 dark:border-[#E49A90]/45',
  },
  slate: {
    label: 'خاکستری آرام',
    hex: '#54686E',
    barClass: 'bg-[#54686E] dark:bg-[#9EB4BA]',
    textClass: 'text-[#43555A] dark:text-[#ACC0C5]',
    softClass: 'bg-[#EBF0F1] dark:bg-[#1C2629]',
    borderClass: 'border-[#54686E]/45 dark:border-[#9EB4BA]/45',
  },
};

export const MOOD_ICON_OPTIONS: Array<{key: MoodIconKey; label: string; Icon: typeof Smile}> = [
  {key: 'smile', label: 'لبخند', Icon: Smile},
  {key: 'heart', label: 'قلب', Icon: Heart},
  {key: 'sun', label: 'خورشید', Icon: Sun},
  {key: 'leaf', label: 'برگ آرام', Icon: Leaf},
  {key: 'feather', label: 'سبکی', Icon: Feather},
  {key: 'compass', label: 'امید', Icon: Compass},
  {key: 'sparkles', label: 'درخشش', Icon: Sparkles},
  {key: 'meh', label: 'خنثی', Icon: Meh},
  {key: 'coffee', label: 'استراحت', Icon: Coffee},
  {key: 'moon', label: 'شب', Icon: Moon},
  {key: 'wind', label: 'پراکندگی', Icon: Wind},
  {key: 'cloud', label: 'ابر', Icon: Cloud},
  {key: 'rain', label: 'باران', Icon: CloudRain},
  {key: 'frown', label: 'ناراحت', Icon: Frown},
  {key: 'users', label: 'تنهایی', Icon: Users},
  {key: 'zap', label: 'تنش', Icon: Zap},
  {key: 'flame', label: 'خشم', Icon: Flame},
];

export function getMoodIconComponent(key: MoodIconKey): typeof Smile {
  return MOOD_ICON_OPTIONS.find((x) => x.key === key)?.Icon || Smile;
}

export const MOOD_VALENCE_ORDER: MoodValence[] = ['good', 'neutral', 'bad'];

export const MOOD_VALENCE_META: Record<
  MoodValence,
  {
    id: MoodValence;
    label: string;
    shortDesc: string;
    promptTitle: string;
    surfaceClass: string;
    activeClass: string;
    textClass: string;
    borderClass: string;
    barClass: string;
    hex: string;
    icon: MoodIconKey;
    suggestedTriggers: string[];
  }
> = {
  good: {
    id: 'good',
    label: 'خوب',
    shortDesc: 'روشن، آرام یا پرانرژی',
    promptTitle: 'خوب بودنت چه رنگی دارد؟',
    surfaceClass:
      'bg-[#EDF7F2] dark:bg-[#142620] hover:bg-[#E2F2EA] dark:hover:bg-[#193028]',
    activeClass:
      'bg-[#14635C] dark:bg-[#6BC4A3] text-white dark:text-[#0C1713] border-transparent shadow-md',
    textClass: 'text-[#14635C] dark:text-[#7CD0B1]',
    borderClass: 'border-[#14635C]/25 dark:border-[#6BC4A3]/30',
    barClass: 'bg-[#1F7A5C] dark:bg-[#6BC4A3]',
    hex: '#1F7A5C',
    icon: 'smile',
    suggestedTriggers: ['خانواده', 'پیاده‌روی', 'خواب', 'مطالعه', 'دوستان', 'موفقیت کاری', 'استراحت'],
  },
  neutral: {
    id: 'neutral',
    label: 'خنثی',
    shortDesc: 'معمولی، خسته یا آرامِ ساکت',
    promptTitle: 'این حالِ معمولی بیشتر شبیه کدام است؟',
    surfaceClass:
      'bg-[#F4F0E8] dark:bg-[#1D2527] hover:bg-[#ECE6DA] dark:hover:bg-[#232D30]',
    activeClass:
      'bg-[#4A5E63] dark:bg-[#A6B9BE] text-white dark:text-[#11191B] border-transparent shadow-md',
    textClass: 'text-[#43555A] dark:text-[#B4C6CB]',
    borderClass: 'border-[#54686E]/25 dark:border-[#9EB4BA]/30',
    barClass: 'bg-[#8B8273] dark:bg-[#9EB4BA]',
    hex: '#7C7466',
    icon: 'meh',
    suggestedTriggers: ['خواب', 'کار', 'روزمرگی', 'استراحت', 'مطالعه', 'تنهایی', 'آب‌وهوا'],
  },
  bad: {
    id: 'bad',
    label: 'بد',
    shortDesc: 'سنگین، نگران یا دلگرفته',
    promptTitle: 'الان دقیقاً چه احساسی سنگینی می‌کند؟',
    surfaceClass:
      'bg-[#FBF0ED] dark:bg-[#2A1D1B] hover:bg-[#F6E4DF] dark:hover:bg-[#33221F]',
    activeClass:
      'bg-[#A14539] dark:bg-[#E49A90] text-white dark:text-[#1B0E0C] border-transparent shadow-md',
    textClass: 'text-[#923A30] dark:text-[#E9A69D]',
    borderClass: 'border-[#A8473B]/25 dark:border-[#E49A90]/30',
    barClass: 'bg-[#B35144] dark:bg-[#E49A90]',
    hex: '#A8473B',
    icon: 'frown',
    suggestedTriggers: ['کار', 'خانواده', 'مالی', 'خواب', 'خبر', 'تنهایی', 'سلامتی', 'فشار ذهنی'],
  },
};

export const MOOD_ENERGY_OPTIONS: Array<{id: MoodEnergy; label: string; hint: string}> = [
  {id: 'low', label: 'انرژی کم', hint: 'خسته یا کند'},
  {id: 'medium', label: 'انرژی متعادل', hint: 'عادی و کافی'},
  {id: 'high', label: 'انرژی بالا', hint: 'پرتحرک یا پرتنش'},
];

export const MOOD_INTENSITY_LABELS: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: 'خیلی کم',
  2: 'کم',
  3: 'متوسط',
  4: 'زیاد',
  5: 'خیلی زیاد',
};

export const MOOD_BODY_SIGNALS: string[] = [
  'سبک و راحت',
  'شانه‌ها گرفته',
  'خستگی بدن',
  'ضربان بالا',
  'سنگینی سینه',
  'سردرد',
  'بی‌خوابی',
  'دلشوره',
  'نفس سطحی',
  'گرسنگی / تشنگی',
];

export const MOOD_LOCATIONS: string[] = [
  'خانه',
  'محل کار',
  'بیرون و خیابان',
  'مسیر / حمل‌ونقل',
  'کنار عزیزان',
  'تنها در اتاق',
  'رختخواب',
  'کلاس / دانشگاه',
];

export const MOOD_NOTE_PROMPTS: Record<MoodValence, string[]> = {
  good: ['چه چیزی این حس خوب را ساخت؟', 'دلم می‌خواهد این لحظه را یادم بماند چون...', 'قدردان هستم برای...'],
  neutral: ['الان بدنم به چه چیزی نیاز دارد؟', 'مهم‌ترین اتفاق تا این ساعت چه بود؟', 'اگر بخواهم کمی سبک‌تر شوم...'],
  bad: ['چه فکری بیشتر اذیتم می‌کند؟', 'الان چه کار کوچکی کمکم می‌کند؟', 'اگر یک دوست مهربان کنارم بود می‌گفت...'],
};

export const DEFAULT_MOOD_CATEGORIES: MoodCategoryItem[] = [
  // خوب (Good)
  {id: 'good', label: 'خوب', hint: 'حال مساعد و متعادل', score: 5, valence: 'good', tone: 'emerald', icon: 'smile', isDefault: true},
  {id: 'calm', label: 'آرام', hint: 'بی‌دغدغه و راحت', score: 4, valence: 'good', tone: 'teal', icon: 'leaf', isDefault: true},
  {id: 'happy', label: 'شاد', hint: 'پرانرژی و خوشحال', score: 5, valence: 'good', tone: 'amber', icon: 'sun', isDefault: true},
  {id: 'grateful', label: 'شکرگزار', hint: 'قدردان و روشن‌دل', score: 5, valence: 'good', tone: 'gold', icon: 'heart', isDefault: true},
  {id: 'hopeful', label: 'امیدوار', hint: 'رو به جلو و دلگرم', score: 4, valence: 'good', tone: 'emerald', icon: 'compass', isDefault: true},
  {id: 'relieved', label: 'سبک‌بال', hint: 'رها از فشار قبلی', score: 4, valence: 'good', tone: 'teal', icon: 'feather', isDefault: true},
  {id: 'motivated', label: 'باانگیزه', hint: 'آماده شروع و حرکت', score: 5, valence: 'good', tone: 'amber', icon: 'sparkles', isDefault: true},
  // خنثی (Neutral)
  {id: 'ordinary', label: 'معمولی', hint: 'نه خوب و نه بد', score: 3, valence: 'neutral', tone: 'slate', icon: 'meh', isDefault: true},
  {id: 'tired', label: 'خسته', hint: 'نیاز به استراحت', score: 3, valence: 'neutral', tone: 'slate', icon: 'coffee', isDefault: true},
  {id: 'numb', label: 'بی‌حس', hint: 'سنگین یا بی‌تفاوت', score: 2, valence: 'neutral', tone: 'plum', icon: 'moon', isDefault: true},
  {id: 'distracted', label: 'حواس‌پرت', hint: 'پراکنده و بی‌تمرکز', score: 3, valence: 'neutral', tone: 'indigo', icon: 'wind', isDefault: true},
  {id: 'uncertain', label: 'مردد', hint: 'بین دو فکر یا انتخاب', score: 3, valence: 'neutral', tone: 'slate', icon: 'cloud', isDefault: true},
  // بد (Bad)
  {id: 'anxious', label: 'مضطرب', hint: 'ذهن شلوغ و نگران', score: 1, valence: 'bad', tone: 'rose', icon: 'zap', isDefault: true},
  {id: 'sad', label: 'غمگین', hint: 'دلگرفته و نیاز به همدلی', score: 2, valence: 'bad', tone: 'indigo', icon: 'rain', isDefault: true},
  {id: 'angry', label: 'عصبانی', hint: 'کلافه و پرفشار', score: 1, valence: 'bad', tone: 'rose', icon: 'flame', isDefault: true},
  {id: 'stressed', label: 'تحت فشار', hint: 'بار زیاد و کمبود فرصت', score: 1, valence: 'bad', tone: 'rose', icon: 'zap', isDefault: true},
  {id: 'lonely', label: 'تنها', hint: 'نیاز به هم‌صحبتی', score: 2, valence: 'bad', tone: 'plum', icon: 'users', isDefault: true},
  {id: 'disappointed', label: 'دل‌سرد', hint: 'ناامید یا خسته از انتظار', score: 2, valence: 'bad', tone: 'indigo', icon: 'frown', isDefault: true},
];

export const DEFAULT_TRIGGER_TAGS: string[] = [
  'کار',
  'خواب',
  'خانواده',
  'دوستان',
  'خبر',
  'مالی',
  'مطالعه',
  'تنهایی',
  'پیاده‌روی',
  'سلامتی',
  'فشار ذهنی',
  'استراحت',
  'روزمرگی',
  'آب‌وهوا',
];

const MOOD_CATS_KEY = 'aramesh_mood_categories_v1';
const TRIGGER_TAGS_KEY = 'aramesh_trigger_tags_v1';
const CATALOG_EVENT = 'aramesh-mood-catalog-updated';

function emitCatalogUpdate() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(CATALOG_EVENT));
  }
}

function inferValenceFromScore(score: number): MoodValence {
  if (score >= 4) return 'good';
  if (score <= 2) return 'bad';
  return 'neutral';
}

export function loadMoodCategories(): MoodCategoryItem[] {
  try {
    const raw = localStorage.getItem(MOOD_CATS_KEY);
    if (!raw) return DEFAULT_MOOD_CATEGORIES;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_MOOD_CATEGORIES;
    const mapped: MoodCategoryItem[] = parsed
      .filter((x) => x && typeof x.id === 'string' && typeof x.label === 'string')
      .map((x) => {
        const score = (x.score >= 1 && x.score <= 5 ? Math.round(x.score) : 3) as 1 | 2 | 3 | 4 | 5;
        const defaultMatch = DEFAULT_MOOD_CATEGORIES.find((d) => d.id === x.id);
        const valence: MoodValence =
          x.valence === 'good' || x.valence === 'neutral' || x.valence === 'bad'
            ? x.valence
            : defaultMatch?.valence || inferValenceFromScore(score);
        return {
          id: x.id,
          label: x.label,
          hint: typeof x.hint === 'string' ? x.hint : '',
          score,
          valence,
          tone: (x.tone in MOOD_TONE_STYLES ? x.tone : 'teal') as MoodToneId,
          icon: (MOOD_ICON_OPTIONS.some((o) => o.key === x.icon) ? x.icon : 'smile') as MoodIconKey,
          isDefault: Boolean(x.isDefault),
        };
      });
    // Ensure older saved catalogs still have at least one option per valence group
    const existingIds = new Set(mapped.map((m) => m.id));
    for (const v of MOOD_VALENCE_ORDER) {
      if (!mapped.some((m) => m.valence === v)) {
        const fallback = DEFAULT_MOOD_CATEGORIES.find((d) => d.valence === v && !existingIds.has(d.id));
        if (fallback) mapped.push(fallback);
      }
    }
    return mapped;
  } catch {
    return DEFAULT_MOOD_CATEGORIES;
  }
}

export function saveMoodCategories(list: MoodCategoryItem[]): void {
  try {
    localStorage.setItem(MOOD_CATS_KEY, JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
  emitCatalogUpdate();
}

export function resetMoodCategories(): MoodCategoryItem[] {
  saveMoodCategories(DEFAULT_MOOD_CATEGORIES);
  return DEFAULT_MOOD_CATEGORIES;
}

export function loadTriggerTags(): string[] {
  try {
    const raw = localStorage.getItem(TRIGGER_TAGS_KEY);
    if (!raw) return DEFAULT_TRIGGER_TAGS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_TRIGGER_TAGS;
    return parsed.filter((x): x is string => typeof x === 'string' && x.trim().length > 0);
  } catch {
    return DEFAULT_TRIGGER_TAGS;
  }
}

export function saveTriggerTags(list: string[]): void {
  try {
    localStorage.setItem(TRIGGER_TAGS_KEY, JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
  emitCatalogUpdate();
}

export function resetTriggerTags(): string[] {
  saveTriggerTags(DEFAULT_TRIGGER_TAGS);
  return DEFAULT_TRIGGER_TAGS;
}

export function getMoodCategoryById(
  id: string,
  categories?: MoodCategoryItem[],
): MoodCategoryItem | undefined {
  const list = categories || loadMoodCategories();
  return list.find((c) => c.id === id) || DEFAULT_MOOD_CATEGORIES.find((c) => c.id === id);
}

export function getMoodScore(id: string, categories?: MoodCategoryItem[]): number {
  return getMoodCategoryById(id, categories)?.score ?? 3;
}

export function getMoodLabel(id: string, categories?: MoodCategoryItem[]): string {
  return getMoodCategoryById(id, categories)?.label || id;
}

export function getMoodToneClasses(tone: MoodToneId): MoodToneClasses {
  return MOOD_TONE_STYLES[tone] || MOOD_TONE_STYLES.teal;
}

export function getMoodColorHex(id: string, categories?: MoodCategoryItem[]): string {
  const cat = getMoodCategoryById(id, categories);
  return getMoodToneClasses(cat?.tone || 'teal').hex;
}

export function getMoodValence(entry: Pick<MoodEntry, 'mood' | 'valence'>, categories?: MoodCategoryItem[]): MoodValence {
  if (entry.valence === 'good' || entry.valence === 'neutral' || entry.valence === 'bad') {
    return entry.valence;
  }
  const cat = getMoodCategoryById(entry.mood, categories);
  return cat?.valence || inferValenceFromScore(cat?.score ?? 3);
}

export function formatExactPersianTimestamp(iso: string, includeSeconds = true): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    const datePart = new Intl.DateTimeFormat('fa-IR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(d);
    const timePart = new Intl.DateTimeFormat('fa-IR', {
      hour: '2-digit',
      minute: '2-digit',
      ...(includeSeconds ? {second: '2-digit'} : {}),
      hour12: false,
    }).format(d);
    return `${datePart} · ساعت ${timePart}`;
  } catch {
    return iso;
  }
}

export function formatShortPersianTime(iso: string, includeSeconds = false): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return new Intl.DateTimeFormat('fa-IR', {
      hour: '2-digit',
      minute: '2-digit',
      ...(includeSeconds ? {second: '2-digit'} : {}),
      hour12: false,
    }).format(d);
  } catch {
    return '';
  }
}

export function getDayBucketLabel(iso: string): string {
  try {
    const d = new Date(iso);
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startOfTarget = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const diffDays = Math.round((startOfToday - startOfTarget) / 86400000);
    if (diffDays === 0) return 'امروز';
    if (diffDays === 1) return 'دیروز';
    return new Intl.DateTimeFormat('fa-IR', {weekday: 'long', day: 'numeric', month: 'long'}).format(d);
  } catch {
    return iso;
  }
}

export function buildMoodLogCsv(entries: MoodEntry[], categories: MoodCategoryItem[]): string {
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const header = [
    'تاریخ و ساعت رخداد (ISO)',
    'تاریخ و ساعت فارسی',
    'حس کلی',
    'احساس اصلی',
    'احساس‌های همراه',
    'شدت (۱ تا ۵)',
    'سطح انرژی',
    'علت‌ها',
    'نشانه‌های بدنی',
    'مکان / شرایط',
    'یادداشت',
    'زمان ثبت در سامانه (ISO)',
  ].map(esc);

  const energyLabel = (e?: MoodEnergy) =>
    e === 'low' ? 'کم' : e === 'medium' ? 'متعادل' : e === 'high' ? 'بالا' : '';

  const rows = entries.map((m) => {
    const val = getMoodValence(m, categories);
    const primary = getMoodCategoryById(m.mood, categories)?.label || m.mood;
    const secondary = (m.secondaryMoods || [])
      .map((id) => getMoodCategoryById(id, categories)?.label || id)
      .join(' / ');
    const triggerList =
      m.triggers && m.triggers.length > 0 ? m.triggers.join(' / ') : m.trigger || '';
    return [
      m.createdAt,
      formatExactPersianTimestamp(m.createdAt, true),
      MOOD_VALENCE_META[val].label,
      primary,
      secondary,
      m.intensity ?? '',
      energyLabel(m.energy),
      triggerList,
      (m.bodySignals || []).join(' / '),
      m.location || '',
      m.note || '',
      m.loggedAt || m.createdAt,
    ]
      .map(esc)
      .join(',');
  });

  return '\uFEFF' + [header.join(','), ...rows].join('\n');
}

export function useMoodCatalog() {
  const [categories, setCategories] = useState<MoodCategoryItem[]>(loadMoodCategories);
  const [triggers, setTriggers] = useState<string[]>(loadTriggerTags);

  useEffect(() => {
    const sync = () => {
      setCategories(loadMoodCategories());
      setTriggers(loadTriggerTags());
    };
    window.addEventListener(CATALOG_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(CATALOG_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return {
    categories,
    triggers,
    saveCategories: (next: MoodCategoryItem[]) => {
      setCategories(next);
      saveMoodCategories(next);
    },
    resetCategories: () => {
      const def = resetMoodCategories();
      setCategories(def);
    },
    saveTriggers: (next: string[]) => {
      setTriggers(next);
      saveTriggerTags(next);
    },
    resetTriggers: () => {
      const def = resetTriggerTags();
      setTriggers(def);
    },
  };
}
