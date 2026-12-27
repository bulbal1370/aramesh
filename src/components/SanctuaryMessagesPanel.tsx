import {useMemo, useState} from 'react';
import {Bell, Check} from 'lucide-react';
import {triggerHaptic} from '../lib/eitaaSdk';
import {toPersianDigits} from '../lib/storage';

export const SANCTUARY_ANNOUNCEMENTS = [
  {
    id: 'msg_welcome',
    date: 'خوش‌آمدگویی',
    title: 'اینجا همه‌چیز آرام و بدون عجله است',
    body: 'تمام یادداشت‌ها، صداها، بازی‌های آرامش، تاریخچه استخاره‌ها و فال‌های تو خصوصی روی همین دستگاه ذخیره می‌شوند و بدون اینترنت هم همیشه در دسترس‌اند.',
  },
  {
    id: 'msg_games',
    date: 'تازه در آرامش',
    title: 'بازی‌های آرامش ایرانی همسو با حال تو',
    body: 'نوازش گنجشک، آبیاری گیاه، برداشتن تخم‌مرغ، چیدن صبحانه‌ی دلخواه و حوض ماهی قرمز حالا با نمودار رشد و آزمون‌هایت همراه هستند.',
  },
  {
    id: 'msg_season',
    date: 'یادآور مهربانی',
    title: 'خبرها و فشارهای بیرون را محدود کن',
    body: 'اگر امروز خبرهای اقتصادی یا اجتماعی حالت را سنگین کرده، از تمرین حسی ۵-۴-۳-۲-۱ و تنفس باکس در بخش آرامش کمک بگیر.',
  },
];

interface SanctuaryMessagesPanelProps {
  readAnnouncementIds: string[];
  onToggleAnnouncementRead: (id: string) => void;
}

export function SanctuaryMessagesPanel({
  readAnnouncementIds,
  onToggleAnnouncementRead,
}: SanctuaryMessagesPanelProps) {
  const [msgFilter, setMsgFilter] = useState<'all' | 'unread'>('all');

  const unreadCount = SANCTUARY_ANNOUNCEMENTS.filter(
    (a) => !readAnnouncementIds.includes(a.id),
  ).length;

  const visibleAnnouncements = useMemo(() => {
    if (msgFilter === 'unread') {
      return SANCTUARY_ANNOUNCEMENTS.filter((m) => !readAnnouncementIds.includes(m.id));
    }
    return SANCTUARY_ANNOUNCEMENTS;
  }, [msgFilter, readAnnouncementIds]);

  return (
    <section className="sanctuary-surface rounded-3xl p-5 sm:p-6 space-y-4 border border-[#E4DACA] dark:border-[#2A3B37]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 text-[#14635C] dark:text-[#78C6B7]">
            <Bell className="h-4 w-4" />
            <span className="text-xs font-bold">اطلاعیه‌ها</span>
          </div>
          <h2 className="text-base sm:text-lg font-bold text-[#221F1A] dark:text-[#F4EFE6]">
            پیام‌های آرامش
          </h2>
          <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA] tabular-nums">
            خوانده‌نشده: {toPersianDigits(unreadCount)} از{' '}
            {toPersianDigits(SANCTUARY_ANNOUNCEMENTS.length)}
          </p>
        </div>

        <div className="inline-flex gap-1 p-1 rounded-xl bg-[#F2EBE0] dark:bg-[#1C2825]">
          <button
            type="button"
            onClick={() => setMsgFilter('all')}
            className={`min-h-[38px] px-3.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
              msgFilter === 'all'
                ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                : 'text-[#5C5347] dark:text-[#A4B3AE]'
            }`}
          >
            همه
          </button>
          <button
            type="button"
            onClick={() => setMsgFilter('unread')}
            className={`min-h-[38px] px-3.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
              msgFilter === 'unread'
                ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                : 'text-[#5C5347] dark:text-[#A4B3AE]'
            }`}
          >
            خوانده‌نشده
          </button>
        </div>
      </div>

      {visibleAnnouncements.length === 0 ? (
        <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA] text-center py-8 rounded-2xl border border-dashed border-[#DFD5C5] dark:border-[#2A3B37]">
          همه‌ی پیام‌ها را خوانده‌ای.
        </p>
      ) : (
        <div className="space-y-3">
          {visibleAnnouncements.map((msg) => {
            const isRead = readAnnouncementIds.includes(msg.id);
            return (
              <div
                key={msg.id}
                className={`rounded-2xl p-4 border space-y-1.5 transition-colors ${
                  isRead
                    ? 'bg-[#FAF6F0] dark:bg-[#141D1B] border-[#E8DFD0] dark:border-[#24322E]'
                    : 'bg-[#EDF5F3] dark:bg-[#172823] border-[#B9D8CF] dark:border-[#2C4E45]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-bold text-[#14635C] dark:text-[#78C6B7]">
                      {msg.date}
                      {!isRead ? ' · جدید' : ''}
                    </p>
                    <h3 className="text-sm font-bold text-[#221F1A] dark:text-[#F4EFE6] mt-0.5">
                      {msg.title}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      onToggleAnnouncementRead(msg.id);
                    }}
                    className={`min-h-[34px] px-3 rounded-xl text-xs font-bold cursor-pointer shrink-0 inline-flex items-center gap-1 ${
                      isRead
                        ? 'bg-[#EFE8DC] dark:bg-[#22302C] text-[#5C5347] dark:text-[#A4B3AE]'
                        : 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                    }`}
                  >
                    {isRead ? (
                      <span>خوانده‌نشده</span>
                    ) : (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>خواندم</span>
                      </>
                    )}
                  </button>
                </div>
                <p className="text-xs sm:text-sm text-[#52605C] dark:text-[#C5CFCB] leading-relaxed">
                  {msg.body}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
