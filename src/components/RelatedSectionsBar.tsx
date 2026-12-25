import {
  ArrowLeft,
  Award,
  BedDouble,
  Bell,
  BookOpen,
  Brain,
  CalendarCheck,
  CloudRain,
  Compass,
  Cpu,
  Database,
  FileText,
  FlaskConical,
  Flower2,
  Gamepad2,
  Heart,
  Home,
  LineChart,
  Lock,
  Mail,
  MessageCircleHeart,
  Moon,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Stethoscope,
  Users,
  Wind,
} from 'lucide-react';
import {
  RELATED_SECTIONS,
  type RelatedIconKey,
  type RelatedSectionItem,
  type RelatedSectionKey,
} from '../data/relatedSections';
import {triggerHaptic} from '../lib/eitaaSdk';
import type {NavTab} from '../types';

interface RelatedSectionsBarProps {
  sectionKey: RelatedSectionKey;
  title?: string;
  onJump: (tab: NavTab, subTab?: string, preset?: string) => void;
  showCulture?: boolean;
  showExperts?: boolean;
  showStories?: boolean;
}

const ICON_MAP: Record<RelatedIconKey, typeof Wind> = {
  wind: Wind,
  rain: CloudRain,
  gamepad: Gamepad2,
  moon: Moon,
  shield: ShieldCheck,
  chat: MessageCircleHeart,
  compass: Compass,
  heart: Heart,
  book: BookOpen,
  chart: LineChart,
  bed: BedDouble,
  file: FileText,
  brain: Brain,
  test: FlaskConical,
  calendar: CalendarCheck,
  award: Award,
  flower: Flower2,
  users: Users,
  sparkles: Sparkles,
  mail: Mail,
  bell: Bell,
  lock: Lock,
  database: Database,
  home: Home,
  stethoscope: Stethoscope,
  cpu: Cpu,
  smartphone: Smartphone,
};

const TONE_CLASS: Record<RelatedSectionItem['tone'], string> = {
  teal: 'bg-[#E3F4F0] dark:bg-[#19302B] text-[#0F6B5C] dark:text-[#75C2B2]',
  blue: 'bg-[#E8F1FA] dark:bg-[#1A2838] text-[#2E5C8A] dark:text-[#8EC0EE]',
  amber: 'bg-[#FBF2E1] dark:bg-[#2B2316] text-[#9E6A1C] dark:text-[#E3BE7A]',
  rose: 'bg-[#F9EBF0] dark:bg-[#2B1D23] text-[#8E445A] dark:text-[#E29EB2]',
  sage: 'bg-[#ECF2EC] dark:bg-[#1C2A21] text-[#356343] dark:text-[#8FC49E]',
  neutral: 'bg-[#ECEEEB] dark:bg-[#202926] text-[#4C5A55] dark:text-[#B4C2BC]',
};

export function RelatedSectionsBar({
  sectionKey,
  title = 'بخش‌های مرتبط پیشنهادی',
  onJump,
  showCulture = true,
  showExperts = true,
  showStories = true,
}: RelatedSectionsBarProps) {
  const rawItems = RELATED_SECTIONS[sectionKey] || [];
  const items = rawItems.filter((item) => {
    if (!showCulture && item.tab === 'culture') return false;
    if (!showExperts && item.tab === 'growth' && item.sub === 'experts') return false;
    if (!showStories && item.tab === 'calm' && item.sub === 'stories') return false;
    return true;
  });

  if (items.length === 0) return null;

  const gridCols =
    items.length >= 4
      ? 'grid-cols-2 lg:grid-cols-4'
      : items.length === 3
        ? 'grid-cols-2 sm:grid-cols-3'
        : 'grid-cols-2';

  return (
    <section
      aria-label={title}
      className="no-print pt-4 mt-1 border-t border-[#E4DACA] dark:border-[#2A3B37] space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-bold text-[#5C5347] dark:text-[#9EB0AA]">{title}</p>
        <p className="hidden sm:block text-[11px] text-[#7A6F61] dark:text-[#8B9992]">
          برای ادامه مسیر، یکی را انتخاب کن
        </p>
      </div>

      <div className={`grid ${gridCols} gap-2`}>
        {items.map((item) => {
          const Icon = ICON_MAP[item.icon] || ArrowLeft;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                triggerHaptic('select');
                onJump(item.tab, item.sub, item.preset);
              }}
              className="group min-h-[56px] text-right rounded-2xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FFFDF9] dark:bg-[#182220] hover:border-[#14635C]/45 dark:hover:border-[#78C6B7]/45 px-3 sm:px-3.5 py-2.5 transition-colors cursor-pointer flex items-center gap-2.5"
            >
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${TONE_CLASS[item.tone]}`}
              >
                <Icon className="h-[17px] w-[17px]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[12px] sm:text-[13px] font-bold text-[#221F1A] dark:text-[#F4EFE6] group-hover:text-[#14635C] dark:group-hover:text-[#78C6B7] transition-colors truncate">
                  {item.title}
                </span>
                <span className="hidden sm:block text-[11px] text-[#7A6F61] dark:text-[#8B9992] mt-0.5 leading-snug line-clamp-1">
                  {item.reason}
                </span>
              </span>
              <ArrowLeft className="hidden sm:block h-4 w-4 shrink-0 text-[#8A9994] group-hover:text-[#14635C] dark:group-hover:text-[#78C6B7] group-hover:-translate-x-0.5 transition-all" />
            </button>
          );
        })}
      </div>
    </section>
  );
}
