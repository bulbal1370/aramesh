import {
  Compass,
  Home,
  LifeBuoy,
  MessageCircleHeart,
  Moon,
  PlayCircle,
  SlidersHorizontal,
  Stethoscope,
  Sun,
  TrendingUp,
  Wind,
} from 'lucide-react';
import {triggerHaptic} from '../lib/eitaaSdk';
import type {NavTab} from '../types';

interface AppShellProps {
  activeTab: NavTab;
  activeSubTab?: string;
  onSelectTab: (tab: NavTab) => void;
  onJump: (tab: NavTab, sub?: string, preset?: string) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  onOpenSos: () => void;
  showCulture: boolean;
  showExperts: boolean;
  audioControl?: React.ReactNode;
  children: React.ReactNode;
}

interface NavEntry {
  key: string;
  tab: NavTab;
  sub?: string;
  label: string;
  icon: typeof Home;
  isActive: (activeTab: NavTab, activeSubTab?: string) => boolean;
}

export function AppShell({
  activeTab,
  activeSubTab,
  onSelectTab,
  onJump,
  isDark,
  onToggleTheme,
  onOpenSos,
  showCulture,
  showExperts,
  audioControl,
  children,
}: AppShellProps) {
  const desktopNavItems: NavEntry[] = [
    {
      key: 'today',
      tab: 'today',
      label: 'حال من',
      icon: Home,
      isActive: (t) => t === 'today',
    },
    {
      key: 'calm',
      tab: 'calm',
      sub: 'breath',
      label: 'آرامش',
      icon: Wind,
      isActive: (t, s) => t === 'calm' && s !== 'clips',
    },
    {
      key: 'companion',
      tab: 'companion',
      sub: 'chat',
      label: 'هم دل',
      icon: MessageCircleHeart,
      isActive: (t) => t === 'companion',
    },
    {
      key: 'growth',
      tab: 'growth',
      sub: 'mood',
      label: 'آینه درون',
      icon: TrendingUp,
      isActive: (t, s) => t === 'growth' && s !== 'experts' && s !== 'guides',
    },
    ...(showExperts
      ? [
          {
            key: 'experts',
            tab: 'growth' as NavTab,
            sub: 'experts',
            label: 'مشاوره حضوری',
            icon: Stethoscope,
            isActive: (t: NavTab, s?: string) =>
              t === 'growth' && (s === 'experts' || s === 'guides'),
          },
        ]
      : []),
    ...(showCulture
      ? [
          {
            key: 'culture',
            tab: 'culture' as NavTab,
            sub: 'estekhareh',
            label: 'نوای دل',
            icon: Compass,
            isActive: (t: NavTab) => t === 'culture',
          },
        ]
      : []),
    {
      key: 'clips',
      tab: 'calm',
      sub: 'clips',
      label: 'تماشای آرام',
      icon: PlayCircle,
      isActive: (t, s) => t === 'calm' && s === 'clips',
    },
  ];

  const mobileNavItems: NavEntry[] = desktopNavItems;

  const navigateWithHaptic = (entry: NavEntry) => {
    if (!entry.isActive(activeTab, activeSubTab)) triggerHaptic('select');
    if (entry.sub) onJump(entry.tab, entry.sub);
    else onSelectTab(entry.tab);
  };

  const selectWithHaptic = (tab: NavTab) => {
    if (tab !== activeTab) triggerHaptic('select');
    onSelectTab(tab);
  };

  return (
    <div className="min-h-dvh flex flex-col bg-[#FAF6F0] dark:bg-[#101716] text-[#221F1A] dark:text-[#F4EFE6] pt-safe">
      {/* Single-row, 3-zone top bar (56px mobile, 64px desktop) */}
      <header className="sticky top-0 z-40 h-14 md:h-16 border-b border-[#E4DACA]/90 dark:border-[#2A3B37]/90 bg-[#FAF6F0]/94 dark:bg-[#101716]/94 backdrop-blur-md px-safe">
        <div className="mx-auto flex h-full max-w-[1200px] items-center justify-between gap-2 sm:gap-4 lg:gap-6 px-3 sm:px-6 lg:px-8">
          {/* Zone 1: Single-line poetic brand wordmark */}
          <button
            type="button"
            onClick={() => selectWithHaptic('today')}
            className="font-poetic text-[1.5rem] sm:text-[1.7rem] font-bold leading-none text-[#14635C] dark:text-[#78C6B7] whitespace-nowrap shrink-0 cursor-pointer transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#14635C]"
            aria-label="صفحه اصلی آرامش"
          >
            آرامش
          </button>

          {/* Zone 2: Clean single-line desktop nav links covering core app pillars */}
          <nav
            aria-label="ناوبری اصلی"
            className="hidden md:flex items-center gap-2.5 lg:gap-4 xl:gap-5 text-[12px] lg:text-[13.5px] font-medium text-[#5C5347] dark:text-[#9EB0AA] overflow-x-auto no-scrollbar"
          >
            {desktopNavItems.map((item) => {
              const active = item.isActive(activeTab, activeSubTab);
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => navigateWithHaptic(item)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative py-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#14635C] ${
                    active
                      ? 'text-[#14635C] dark:text-[#78C6B7] font-semibold'
                      : 'hover:text-[#221F1A] dark:hover:text-[#F4EFE6]'
                  }`}
                >
                  {item.label}
                  <span
                    aria-hidden="true"
                    className={`absolute inset-x-0 -bottom-[15px] h-[2px] rounded-full bg-[#14635C] dark:bg-[#78C6B7] transition-all duration-200 ${
                      active ? 'opacity-100 scale-x-100' : 'opacity-0 scale-x-50'
                    }`}
                  />
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Icon-only Audio Player + Crisis Help + Theme Switch + Manage (no text, no hover, no title) */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {audioControl}

            <button
              type="button"
              onClick={() => {
                triggerHaptic('warning');
                onOpenSos();
              }}
              aria-label="کمک فوری و شماره‌های اورژانسی"
              className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl bg-[#B84237] text-white shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B84237]"
            >
              <LifeBuoy className="h-[18px] w-[18px] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                onToggleTheme();
              }}
              aria-label={isDark ? 'تغییر به حالت روشن' : 'تغییر به حالت تاریک'}
              className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FFFDF9] dark:bg-[#182220] text-[#221F1A] dark:text-[#F4EFE6] shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14635C]"
            >
              {isDark ? (
                <Sun className="h-[18px] w-[18px] text-[#DDB976]" />
              ) : (
                <Moon className="h-[18px] w-[18px] text-[#14635C]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => selectWithHaptic('manage')}
              aria-label="پروفایل و تنظیمات"
              className={`flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14635C] ${
                activeTab === 'manage'
                  ? 'bg-[#0E4C46] dark:bg-[#94D7CA] text-white dark:text-[#101716]'
                  : 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
              }`}
            >
              <SlidersHorizontal className="h-[18px] w-[18px] shrink-0" />
            </button>
          </div>
        </div>
      </header>

      {/* Main viewport canvas */}
      <main className="flex-1 w-full mx-auto max-w-[1200px] px-safe px-3 sm:px-6 lg:px-8 pt-3 sm:pt-6 pb-[84px] md:pb-12">
        {children}
      </main>

      {/* Quiet desktop footer */}
      <footer className="hidden md:block border-t border-[#E4DACA] dark:border-[#2A3B37] py-6">
        <div className="mx-auto max-w-[1200px] px-8 flex items-center justify-between text-xs text-[#7A6F61] dark:text-[#8B9992]">
          <p>آرامش · فضای امن مراقبت روزانه با نگهداری کامل یادداشت‌ها روی دستگاه خودت</p>
          <p>همراه حال خوب روزانه · در شرایط سخت، اورژانس اجتماعی ۱۲۳ کنار توست</p>
        </div>
      </footer>

      {/* Mobile bottom dock — all 7 tabs smoothly accessible in exact order */}
      <nav
        aria-label="منوی موبایل"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[#E4DACA]/90 dark:border-[#2A3B37]/90 bg-[#FFFDF9]/96 dark:bg-[#141D1B]/96 backdrop-blur-md pb-safe px-safe"
      >
        <div className="flex items-center h-[62px] px-1.5 gap-0.5 overflow-x-auto no-scrollbar snap-x">
          {mobileNavItems.map((item) => {
            const Icon = item.icon;
            const active = item.isActive(activeTab, activeSubTab);
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => navigateWithHaptic(item)}
                aria-current={active ? 'page' : undefined}
                className={`relative flex min-h-[48px] min-w-[68px] flex-1 shrink-0 snap-center flex-col items-center justify-center gap-1 px-1.5 rounded-xl cursor-pointer transition-colors duration-150 ${
                  active
                    ? 'text-[#14635C] dark:text-[#78C6B7]'
                    : 'text-[#7A6F61] dark:text-[#8B9992]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`absolute top-0 inset-x-3.5 h-[2px] rounded-full transition-opacity ${
                    active ? 'bg-[#14635C] dark:bg-[#78C6B7] opacity-100' : 'opacity-0'
                  }`}
                />
                <Icon className="h-[19px] w-[19px]" strokeWidth={active ? 2.25 : 1.75} />
                <span className="text-[10px] font-semibold whitespace-nowrap leading-none">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
