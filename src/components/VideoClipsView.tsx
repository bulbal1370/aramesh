import {useEffect, useMemo, useState} from 'react';
import {
  Bookmark,
  CheckCircle2,
  ExternalLink,
  Film,
  Play,
  Search,
  Video,
  X,
} from 'lucide-react';
import {triggerHaptic} from '../lib/eitaaSdk';
import {formatPersianDate, toPersianDigits} from '../lib/storage';
import {
  loadBookmarkedClipIds,
  loadVideoClips,
  loadWatchedClipIds,
  subscribeVideoClips,
  toggleBookmarkedClipId,
  toggleWatchedClipId,
  VIDEO_CLIP_CATEGORIES,
  type EducationalVideoClip,
  type VideoClipCategory,
} from '../lib/videoClipsStore';

type FilterTab = 'all' | 'saved' | VideoClipCategory;

interface VideoClipsViewProps {
  onOpenAdmin?: () => void;
}

export function VideoClipsView({onOpenAdmin}: VideoClipsViewProps) {
  const [clips, setClips] = useState<EducationalVideoClip[]>(loadVideoClips);
  const [watchedIds, setWatchedIds] = useState<string[]>(loadWatchedClipIds);
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>(loadBookmarkedClipIds);
  const [filter, setFilter] = useState<FilterTab>('all');
  const [query, setQuery] = useState('');
  const [activeClip, setActiveClip] = useState<EducationalVideoClip | null>(null);
  const [brokenThumbs, setBrokenThumbs] = useState<Record<string, boolean>>({});

  useEffect(() => {
    return subscribeVideoClips(() => {
      setClips(loadVideoClips());
    });
  }, []);

  useEffect(() => {
    if (!activeClip) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveClip(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeClip]);

  const publishedClips = useMemo(
    () =>
      clips
        .filter((c) => c.published)
        .sort((a, b) => Number(b.featured) - Number(a.featured)),
    [clips],
  );

  const filteredClips = useMemo(() => {
    const q = query.trim().toLowerCase();
    return publishedClips.filter((clip) => {
      if (filter === 'saved' && !bookmarkedIds.includes(clip.id)) return false;
      if (filter !== 'all' && filter !== 'saved' && clip.category !== filter) return false;
      if (!q) return true;
      return (
        clip.title.toLowerCase().includes(q) ||
        clip.description.toLowerCase().includes(q) ||
        clip.presenter.toLowerCase().includes(q)
      );
    });
  }, [publishedClips, filter, bookmarkedIds, query]);

  const handleToggleWatched = (id: string) => {
    triggerHaptic('light');
    setWatchedIds(toggleWatchedClipId(id));
  };

  const handleToggleBookmark = (id: string) => {
    triggerHaptic('light');
    setBookmarkedIds(toggleBookmarkedClipId(id));
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-[#221F1A] dark:text-[#F4EFE6]">
            تماشای آرام · کلیپ‌های آموزشی و مشاوره‌ای
          </h2>
          <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA] mt-0.5 tabular-nums">
            {publishedClips.length > 0
              ? `${toPersianDigits(publishedClips.length)} ویدیو · ${toPersianDigits(
                  watchedIds.filter((id) => publishedClips.some((c) => c.id === id)).length,
                )} مورد دیده‌شده`
              : 'مجموعه ویدیوهای کوتاه آرامش، خواب و راهنمای مشاوران (با پخش مستقیم آپارات)'}
          </p>
        </div>

        {onOpenAdmin && (
          <button
            type="button"
            onClick={onOpenAdmin}
            className="min-h-[38px] px-3.5 rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] text-xs font-bold text-[#14635C] dark:text-[#78C6B7] inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto whitespace-nowrap"
          >
            <Video className="h-3.5 w-3.5" />
            <span>مدیریت کلیپ‌ها (ادمین)</span>
          </button>
        )}
      </div>

      {/* Empty State when admin hasn't added any clips yet */}
      {publishedClips.length === 0 ? (
        <div className="sanctuary-surface rounded-3xl p-8 sm:p-10 text-center space-y-4">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E2F1EE] dark:bg-[#1B332E] text-[#14635C] dark:text-[#78C6B7]">
            <Film className="h-7 w-7" />
          </span>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h3 className="text-base font-bold text-[#221F1A] dark:text-[#F4EFE6]">
              هنوز کلیپ آموزشی ثبت نشده است
            </h3>
            <p className="text-xs sm:text-sm text-[#6E675C] dark:text-[#9EB0AA] leading-relaxed">
              مدیر سامانه می‌تواند از بخش «داشبورد ادمین ← کلیپ‌ها»، لینک ویدیوهای آپارات یا فایل‌های ویدیویی آموزشی را اضافه، دسته‌بندی و منتشر کند تا همین‌جا پخش شوند.
            </p>
          </div>
          {onOpenAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="min-h-[44px] px-5 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-xs sm:text-sm font-bold cursor-pointer"
            >
              رفتن به پنل ادمین و افزودن کلیپ
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Search + Category Filters */}
          <div className="space-y-2.5">
            <div className="relative">
              <Search className="h-4 w-4 text-[#7A6F61] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="جستجو در عنوان، توضیح یا نام مدرس..."
                className="w-full min-h-[44px] rounded-2xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FFFDF9] dark:bg-[#182220] pr-10 pl-3.5 text-sm text-[#221F1A] dark:text-[#F4EFE6]"
              />
            </div>

            <div className="flex items-center gap-1 p-1 rounded-2xl bg-[#F2EBE0] dark:bg-[#1C2825] overflow-x-auto no-scrollbar">
              {(
                [
                  {id: 'all', label: 'همه'},
                  {id: 'saved', label: 'نشان‌شده'},
                  ...VIDEO_CLIP_CATEGORIES.map((c) => ({id: c, label: c})),
                ] as Array<{id: FilterTab; label: string}>
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`min-h-[36px] px-3 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    filter === tab.id
                      ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                      : 'text-[#5C5347] dark:text-[#A4B3AE]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {filteredClips.length === 0 ? (
            <div className="sanctuary-surface rounded-2xl p-8 text-center text-xs sm:text-sm text-[#6E675C] dark:text-[#9EB0AA]">
              کلیپی با این فیلتر یا جستجو پیدا نشد.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {filteredClips.map((clip) => {
                const watched = watchedIds.includes(clip.id);
                const saved = bookmarkedIds.includes(clip.id);
                const showThumb = clip.thumbnailUrl && !brokenThumbs[clip.id];

                return (
                  <article
                    key={clip.id}
                    className="sanctuary-surface rounded-2xl overflow-hidden flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        setActiveClip(clip);
                      }}
                      className="relative aspect-video w-full bg-gradient-to-br from-[#144B45] via-[#1E635B] to-[#3B5956] flex items-center justify-center overflow-hidden cursor-pointer group"
                    >
                      {showThumb ? (
                        <img
                          src={clip.thumbnailUrl}
                          alt={clip.title}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setBrokenThumbs((prev) => ({...prev, [clip.id]: true}))
                          }
                          className="absolute inset-0 h-full w-full object-cover"
                        />
                      ) : (
                        <Film
                          aria-hidden="true"
                          className="h-12 w-12 text-white/25"
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/20 to-transparent" />
                      <span className="relative z-10 flex h-12 w-12 items-center justify-center rounded-full bg-white/90 text-[#14635C] transition-transform group-hover:scale-105">
                        <Play className="h-5 w-5 fill-current mr-0.5" />
                      </span>
                      <span className="absolute bottom-2.5 right-3 z-10 text-[11px] font-bold text-white/95 tabular-nums">
                        {clip.durationLabel} · {clip.sourceType === 'aparat' ? 'آپارات' : 'ویدیو'}
                      </span>
                    </button>

                    <div className="p-4 flex flex-col flex-1 justify-between gap-3">
                      <div className="space-y-1">
                        <p className="text-[11px] text-[#7A6F61] dark:text-[#8B9992] truncate">
                          {clip.featured ? 'ویژه · ' : ''}
                          {clip.category} · {clip.presenter}
                        </p>
                        <h3 className="text-sm font-extrabold text-[#221F1A] dark:text-[#F4EFE6] leading-snug line-clamp-2">
                          {clip.title}
                        </h3>
                        {clip.description && (
                          <p className="text-xs text-[#5C5347] dark:text-[#B6C2BC] line-clamp-2 leading-relaxed">
                            {clip.description}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#EDE6DA] dark:border-[#243430]">
                        <button
                          type="button"
                          onClick={() => handleToggleWatched(clip.id)}
                          className={`min-h-[36px] px-2.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                            watched
                              ? 'bg-[#E2F1EE] dark:bg-[#1B332E] text-[#14635C] dark:text-[#78C6B7]'
                              : 'text-[#6E675C] dark:text-[#9EB0AA]'
                          }`}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>{watched ? 'دیده‌شده' : 'ثبت مشاهده'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleBookmark(clip.id)}
                          aria-label={saved ? 'حذف از نشان‌شده‌ها' : 'نشان کردن ویدیو'}
                          className={`flex h-9 w-9 items-center justify-center rounded-lg cursor-pointer ${
                            saved
                              ? 'bg-[#FBF2E1] dark:bg-[#2E2416] text-[#9E6A1C] dark:text-[#E3BE7A]'
                              : 'bg-[#F2EBE0] dark:bg-[#202D2A] text-[#6E675C] dark:text-[#9EB0AA]'
                          }`}
                        >
                          <Bookmark className={`h-4 w-4 ${saved ? 'fill-current' : ''}`} />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Responsive Video Player Modal */}
      {activeClip && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeClip.title}
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 backdrop-blur-sm p-3 sm:p-6"
        >
          <div className="w-full max-w-3xl rounded-3xl bg-[#FFFDF9] dark:bg-[#131C1A] border border-[#E4DACA] dark:border-[#2A3B37] overflow-hidden shadow-2xl animate-enter">
            <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-[#EDE6DA] dark:border-[#243430]">
              <div className="min-w-0">
                <p className="text-[11px] text-[#7A6F61] dark:text-[#8B9992] truncate">
                  {activeClip.category} · {activeClip.presenter} · {activeClip.durationLabel}
                </p>
                <h3 className="text-sm sm:text-base font-extrabold text-[#221F1A] dark:text-[#F4EFE6] truncate">
                  {activeClip.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveClip(null)}
                aria-label="بستن پخش‌کننده"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F2EBE0] dark:bg-[#202D2A] text-[#221F1A] dark:text-[#F4EFE6] cursor-pointer"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            <div className="aspect-video w-full bg-black">
              {activeClip.sourceType === 'aparat' ? (
                <iframe
                  src={activeClip.embedUrl}
                  title={activeClip.title}
                  allowFullScreen
                  referrerPolicy="no-referrer"
                  sandbox="allow-scripts allow-same-origin allow-presentation"
                  className="h-full w-full border-0"
                />
              ) : (
                <video
                  src={activeClip.embedUrl}
                  controls
                  playsInline
                  poster={activeClip.thumbnailUrl}
                  className="h-full w-full"
                />
              )}
            </div>

            <div className="p-4 sm:p-5 space-y-3">
              {activeClip.description && (
                <p className="text-xs sm:text-sm text-[#5C5347] dark:text-[#B6C2BC] leading-relaxed">
                  {activeClip.description}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#EDE6DA] dark:border-[#243430]">
                <span className="text-[11px] text-[#7A6F61] dark:text-[#8B9992] tabular-nums">
                  منتشرشده در {formatPersianDate(activeClip.createdAt)}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleWatched(activeClip.id)}
                    className={`min-h-[38px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                      watchedIds.includes(activeClip.id)
                        ? 'bg-[#E2F1EE] dark:bg-[#1B332E] text-[#14635C] dark:text-[#78C6B7]'
                        : 'bg-[#F2EBE0] dark:bg-[#202D2A] text-[#5C5347] dark:text-[#B6C2BC]'
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>
                      {watchedIds.includes(activeClip.id) ? 'تماشا شده' : 'علامت به عنوان دیده‌شده'}
                    </span>
                  </button>
                  <a
                    href={activeClip.rawUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[38px] px-3 rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] text-xs font-bold text-[#14635C] dark:text-[#78C6B7] inline-flex items-center gap-1.5"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>{activeClip.sourceType === 'aparat' ? 'مشاهده در آپارات' : 'باز کردن لینک'}</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
