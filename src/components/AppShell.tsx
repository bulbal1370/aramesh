import {
  Compass,
  Gamepad2,
  Home,
  LifeBuoy,
  MessageCircleHeart,
  Moon,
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
  onJump: (tab: NavTab, sub?: string) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  onOpenSos: () => void;
  showCulture: boolean;
  showExperts: boolean;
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
  children,
}: AppShellProps) {
  const desktopNavItems: NavEntry[] = [
    {
      key: 'today',
      tab: 'today',
      label: 'امروز',
      icon: Home,
      isActive: (t) => t === 'today',
    },
    {
      key: 'calm',
      tab: 'calm',
      sub: 'breath',
      label: 'آرامش',
      icon: Wind,
      isActive: (t, s) => t === 'calm' && s !== 'focus',
    },
    {
      key: 'games',
      tab: 'calm',
      sub: 'focus',
      label: 'بازی‌ها',
      icon: Gamepad2,
      isActive: (t, s) => t === 'calm' && s === 'focus',
    },
    {
      key: 'companion',
      tab: 'companion',
      sub: 'chat',
      label: 'همراه',
      icon: MessageCircleHeart,
      isActive: (t) => t === 'companion',
    },
    {
      key: 'growth',
      tab: 'growth',
      sub: 'mood',
      label: 'رشد',
      icon: TrendingUp,
      isActive: (t, s) => t === 'growth' && s !== 'experts',
    },
    ...(showExperts
      ? [
          {
            key: 'experts',
            tab: 'growth' as NavTab,
            sub: 'experts',
            label: 'مشاوران',
            icon: Stethoscope,
            isActive: (t: NavTab, s?: string) => t === 'growth' && s === 'experts',
          },
        ]
      : []),
    ...(showCulture
      ? [
          {
            key: 'culture',
            tab: 'culture' as NavTab,
            sub: 'hafez',
            label: 'فرهنگ',
            icon: Compass,
            isActive: (t: NavTab) => t === 'culture',
          },
        ]
      : []),
  ];

  const mobileNavItems: NavEntry[] = desktopNavItems.slice(0, 5);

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
    <div className="min-h-screen flex flex-col bg-[#FAF6F0] dark:bg-[#101716] text-[#221F1A] dark:text-[#F4EFE6] pt-safe">
      {/* Single-row, 3-zone top bar (<= 56px mobile, 64px desktop) */}
      <header className="sticky top-0 z-40 h-14 md:h-16 border-b border-[#E4DACA]/90 dark:border-[#2A3B37]/90 bg-[#FAF6F0]/92 dark:bg-[#101716]/92 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-[1200px] items-center justify-between gap-3 lg:gap-6 px-4 sm:px-6 lg:px-8">
          {/* Zone 1: Single-line poetic brand wordmark */}
          <button
            type="button"
            onClick={() => selectWithHaptic('today')}
            className="font-poetic text-[1.7rem] font-bold leading-none text-[#14534A] dark:text-[#75C2B2] whitespace-nowrap shrink-0 cursor-pointer transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#14534A]"
            aria-label="صفحه اصلی آرامش"
          >
            آرامش
          </button>

          {/* Zone 2: Clean single-line desktop nav links covering core app pillars */}
          <nav
            aria-label="ناوبری اصلی"
            className="hidden md:flex items-center gap-3.5 lg:gap-6 xl:gap-7 text-[13px] lg:text-[14px] font-medium text-[#52605C] dark:text-[#9EB0AA]"
          >
            {desktopNavItems.map((item) => {
              const active = item.isActive(activeTab, activeSubTab);
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => navigateWithHaptic(item)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative py-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#14534A] ${
                    active
                      ? 'text-[#14534A] dark:text-[#75C2B2] font-semibold'
                      : 'hover:text-[#17211F] dark:hover:text-[#EEF2F0]'
                  }`}
                >
                  {item.label}
                  <span
                    aria-hidden="true"
                    className={`absolute inset-x-0 -bottom-[15px] h-[2px] rounded-full bg-[#14534A] dark:bg-[#75C2B2] transition-all duration-200 ${
                      active ? 'opacity-100 scale-x-100' : 'opacity-0 scale-x-50'
                    }`}
                  />
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Always-visible Crisis Help + Theme Switch + Manage */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('warning');
                onOpenSos();
              }}
              aria-label="کمک فوری و شماره‌های اورژانسی"
              title="کمک فوری (۱۱۵ / ۱۲۳ / ۱۴۸۰)"
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[12px] sm:text-[13px] font-bold bg-[#B84237] text-white hover:bg-[#9E352B] whitespace-nowrap shrink-0 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B84237]"
            >
              <LifeBuoy className="h-4 w-4 shrink-0" />
              <span>کمک فوری</span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                onToggleTheme();
              }}
              aria-label={isDark ? 'تغییر به حالت روشن' : 'تغییر به حالت تاریک'}
              title={isDark ? 'حالت روشن' : 'حالت تاریک'}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#DFE6E1] dark:border-[#23332F] bg-white dark:bg-[#141F1C] text-[#17211F] dark:text-[#EEF2F0] hover:border-[#14534A] dark:hover:border-[#75C2B2] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14534A]"
            >
              {isDark ? (
                <Sun className="h-[18px] w-[18px] text-[#DDB976]" />
              ) : (
                <Moon className="h-[18px] w-[18px] text-[#14534A]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => selectWithHaptic('manage')}
              aria-label="تنظیمات و مدیریت"
              title="تنظیمات و مدیریت"
              className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-xl px-2.5 lg:px-4 py-2 text-[13px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14534A] ${
                activeTab === 'manage'
                  ? 'bg-[#0E3C35] dark:bg-[#8FD2C4] text-white dark:text-[#0C1311]'
                  : 'bg-[#14534A] dark:bg-[#75C2B2] text-white dark:text-[#0C1311] hover:bg-[#0E3C35] dark:hover:bg-[#8FD2C4]'
              }`}
            >
              <SlidersHorizontal className="h-4 w-4 shrink-0" />
              <span className="hidden lg:inline">مدیریت</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main viewport canvas */}
      <main className="flex-1 w-full mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8 pt-5 sm:pt-7 pb-28 md:pb-14">
        {children}
      </main>

      {/* Quiet desktop footer */}
      <footer className="hidden md:block border-t border-[#DFE6E1] dark:border-[#23332F] py-6">
        <div className="mx-auto max-w-[1200px] px-8 flex items-center justify-between text-xs text-[#6E7D79] dark:text-[#768882]">
          <p>آرامش · فضای امن مراقبت روزانه با نگهداری کامل یادداشت‌ها روی دستگاه خودت</p>
          <p>همراه حال خوب روزانه · در شرایط سخت، اورژانس اجتماعی ۱۲۳ کنار توست</p>
        </div>
      </footer>

      {/* Spacious 5-tab mobile bottom dock (64px height, >= 48px touch targets) */}
      <nav
        aria-label="منوی موبایل"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[#DFE6E1] dark:border-[#23332F] bg-white/95 dark:bg-[#141F1C]/95 backdrop-blur-md pb-safe"
      >
        <div className="grid grid-cols-5 h-16 items-center px-1">
          {mobileNavItems.map((item) => {
            const Icon = item.icon;
            const active = item.isActive(activeTab, activeSubTab);
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => navigateWithHaptic(item)}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl mx-0.5 cursor-pointer transition-colors duration-150 ${
                  active
                    ? 'text-[#14534A] dark:text-[#75C2B2]'
                    : 'text-[#6E7D79] dark:text-[#849690]'
                }`}
              >
                <Icon className="h-[21px] w-[21px]" strokeWidth={active ? 2.3 : 1.75} />
                <span className="text-[11px] font-medium whitespace-nowrap leading-none">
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
