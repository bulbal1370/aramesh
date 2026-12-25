import {useEffect, useState} from 'react';
import {
  Cloud,
  Coffee,
  Flame,
  Heart,
  Leaf,
  Moon,
  Smile,
  Sparkles,
  Sun,
  Zap,
} from 'lucide-react';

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
  | 'sparkles';

export interface MoodCategoryItem {
  id: string;
  label: string;
  hint: string;
  score: 1 | 2 | 3 | 4 | 5;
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
  {key: 'coffee', label: 'استراحت', Icon: Coffee},
  {key: 'cloud', label: 'ابر', Icon: Cloud},
  {key: 'zap', label: 'تنش', Icon: Zap},
  {key: 'flame', label: 'خشم', Icon: Flame},
  {key: 'moon', label: 'شب', Icon: Moon},
  {key: 'sparkles', label: 'درخشش', Icon: Sparkles},
];

export function getMoodIconComponent(key: MoodIconKey): typeof Smile {
  return MOOD_ICON_OPTIONS.find((x) => x.key === key)?.Icon || Smile;
}

export const DEFAULT_MOOD_CATEGORIES: MoodCategoryItem[] = [
  {id: 'good', label: 'خوب', hint: 'حال مساعد و متعادل', score: 5, tone: 'emerald', icon: 'smile', isDefault: true},
  {id: 'grateful', label: 'شکرگزار', hint: 'قدردان و روشن‌دل', score: 5, tone: 'gold', icon: 'heart', isDefault: true},
  {id: 'happy', label: 'شاد', hint: 'پرانرژی و خوشحال', score: 5, tone: 'amber', icon: 'sun', isDefault: true},
  {id: 'calm', label: 'آرام', hint: 'بی‌دغدغه و راحت', score: 4, tone: 'teal', icon: 'leaf', isDefault: true},
  {id: 'tired', label: 'خسته', hint: 'نیاز به استراحت', score: 3, tone: 'slate', icon: 'coffee', isDefault: true},
  {id: 'sad', label: 'غمگین', hint: 'دلگرفته و نیاز به همدلی', score: 2, tone: 'indigo', icon: 'cloud', isDefault: true},
  {id: 'numb', label: 'بی‌حس', hint: 'سنگین یا کم‌انرژی', score: 2, tone: 'plum', icon: 'moon', isDefault: true},
  {id: 'anxious', label: 'مضطرب', hint: 'ذهن شلوغ و نگران', score: 1, tone: 'rose', icon: 'zap', isDefault: true},
  {id: 'angry', label: 'عصبانی', hint: 'کلافه و پرفشار', score: 1, tone: 'rose', icon: 'flame', isDefault: true},
];

export const DEFAULT_TRIGGER_TAGS: string[] = [
  'کار',
  'خواب',
  'خانواده',
  'خبر',
  'مالی',
  'مطالعه',
  'تنهایی',
  'پیاده‌روی',
];

const MOOD_CATS_KEY = 'aramesh_mood_categories_v1';
const TRIGGER_TAGS_KEY = 'aramesh_trigger_tags_v1';
const CATALOG_EVENT = 'aramesh-mood-catalog-updated';

function emitCatalogUpdate() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(CATALOG_EVENT));
  }
}

export function loadMoodCategories(): MoodCategoryItem[] {
  try {
    const raw = localStorage.getItem(MOOD_CATS_KEY);
    if (!raw) return DEFAULT_MOOD_CATEGORIES;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_MOOD_CATEGORIES;
    return parsed
      .filter((x) => x && typeof x.id === 'string' && typeof x.label === 'string')
      .map((x) => ({
        id: x.id,
        label: x.label,
        hint: typeof x.hint === 'string' ? x.hint : '',
        score: (x.score >= 1 && x.score <= 5 ? Math.round(x.score) : 3) as 1 | 2 | 3 | 4 | 5,
        tone: (x.tone in MOOD_TONE_STYLES ? x.tone : 'teal') as MoodToneId,
        icon: (MOOD_ICON_OPTIONS.some((o) => o.key === x.icon) ? x.icon : 'smile') as MoodIconKey,
        isDefault: Boolean(x.isDefault),
      }));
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
