import {useEffect, useMemo, useState, type FormEvent} from 'react';
import {
  CheckCircle2,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Film,
  Plus,
  Star,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import {formatPersianDate, toPersianDigits} from '../lib/storage';
import {
  createVideoClipRecord,
  isSafeHttpUrl,
  loadVideoClips,
  parseVideoUrl,
  restoreDefaultVideoClips,
  saveVideoClips,
  subscribeVideoClips,
  VIDEO_CLIP_CATEGORIES,
  type EducationalVideoClip,
  type VideoClipCategory,
} from '../lib/videoClipsStore';

interface AdminVideoClipsPanelProps {
  onShowToast: (msg: string) => void;
}

export function AdminVideoClipsPanel({onShowToast}: AdminVideoClipsPanelProps) {
  const [clips, setClips] = useState<EducationalVideoClip[]>(loadVideoClips);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EducationalVideoClip | null>(null);

  const [title, setTitle] = useState('');
  const [presenter, setPresenter] = useState('');
  const [category, setCategory] = useState<VideoClipCategory>('آرامش و اضطراب');
  const [durationLabel, setDurationLabel] = useState('۵ دقیقه');
  const [rawUrl, setRawUrl] = useState('');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [description, setDescription] = useState('');
  const [featured, setFeatured] = useState(false);
  const [published, setPublished] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    return subscribeVideoClips(() => {
      setClips(loadVideoClips());
    });
  }, []);

  const parsedPreview = useMemo(
    () => (rawUrl.trim() ? parseVideoUrl(rawUrl) : null),
    [rawUrl],
  );

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setPresenter('');
    setCategory('آرامش و اضطراب');
    setDurationLabel('۵ دقیقه');
    setRawUrl('');
    setThumbnailUrl('');
    setDescription('');
    setFeatured(false);
    setPublished(true);
    setFormError(null);
  };

  const openEdit = (clip: EducationalVideoClip) => {
    setEditingId(clip.id);
    setTitle(clip.title);
    setPresenter(clip.presenter);
    setCategory(clip.category);
    setDurationLabel(clip.durationLabel);
    setRawUrl(clip.rawUrl);
    setThumbnailUrl(clip.thumbnailUrl || '');
    setDescription(clip.description);
    setFeatured(clip.featured);
    setPublished(clip.published);
    setFormError(null);
    setFormOpen(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (title.trim().length < 3) {
      setFormError('عنوان کلیپ باید حداقل ۳ حرف باشد.');
      return;
    }

    const res = createVideoClipRecord({
      title,
      description,
      presenter,
      category,
      durationLabel,
      rawUrl,
      thumbnailUrl: thumbnailUrl.trim() || undefined,
      featured,
      published,
    });

    if (!res.ok || !res.clip) {
      setFormError(res.error || 'اطلاعات لینک ویدیو معتبر نیست.');
      return;
    }

    if (editingId) {
      const next = clips.map((c) =>
        c.id === editingId
          ? {
              ...res.clip!,
              id: editingId,
              createdAt: c.createdAt,
              updatedAt: new Date().toISOString(),
            }
          : c,
      );
      saveVideoClips(next);
      setClips(next);
      onShowToast('کلیپ آموزشی با موفقیت ویرایش شد.');
    } else {
      const next = [res.clip, ...clips];
      saveVideoClips(next);
      setClips(next);
      onShowToast('کلیپ جدید اضافه و ذخیره شد.');
    }

    resetForm();
    setFormOpen(false);
  };

  const togglePublish = (clip: EducationalVideoClip) => {
    const next = clips.map((c) =>
      c.id === clip.id ? {...c, published: !c.published, updatedAt: new Date().toISOString()} : c,
    );
    saveVideoClips(next);
    setClips(next);
    onShowToast(clip.published ? 'کلیپ از دید کاربران مخفی شد.' : 'کلیپ منتشر شد.');
  };

  const toggleFeatured = (clip: EducationalVideoClip) => {
    const next = clips.map((c) =>
      c.id === clip.id ? {...c, featured: !c.featured, updatedAt: new Date().toISOString()} : c,
    );
    saveVideoClips(next);
    setClips(next);
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    const next = clips.filter((c) => c.id !== deleteTarget.id);
    saveVideoClips(next);
    setClips(next);
    setDeleteTarget(null);
    onShowToast('کلیپ حذف شد.');
  };

  return (
    <div className="space-y-5">
      <div className="sanctuary-surface rounded-3xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Video className="h-5 w-5 text-[#14635C] dark:text-[#78C6B7]" />
            <div>
              <h2 className="text-base font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                مدیریت کلیپ‌های آموزشی و مشاوره‌ای
              </h2>
              <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA] tabular-nums">
                {toPersianDigits(clips.length)} کلیپ ثبت‌شده · پشتیبانی کامل از لینک آپارات و ویدیوی مستقیم
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              if (formOpen && !editingId) {
                setFormOpen(false);
              } else {
                resetForm();
                setFormOpen(true);
              }
            }}
            className="min-h-[42px] px-4 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          >
            {formOpen && !editingId ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            <span>{formOpen && !editingId ? 'بستن فرم' : 'افزودن کلیپ جدید'}</span>
          </button>
        </div>

        {formOpen && (
          <form
            onSubmit={handleSubmit}
            className="rounded-2xl border border-[#CFE4DF] dark:border-[#26413B] bg-[#F3FAF8]/70 dark:bg-[#14221F] p-4 space-y-3.5"
          >
            <h3 className="text-sm font-bold text-[#221F1A] dark:text-[#F4EFE6]">
              {editingId ? 'ویرایش کلیپ آموزشی' : 'افزودن کلیپ آموزشی / مشاوره‌ای'}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#5C5347] dark:text-[#C2CFCB]">
                  عنوان کلیپ *
                </span>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثلاً: چطور اضطراب شبانه را آرام کنیم؟"
                  className="w-full min-h-[44px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-white dark:bg-[#101716] px-3 text-sm"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#5C5347] dark:text-[#C2CFCB]">
                  نام مدرس یا مشاور
                </span>
                <input
                  type="text"
                  value={presenter}
                  onChange={(e) => setPresenter(e.target.value)}
                  placeholder="مثلاً: دکتر مریم راد"
                  className="w-full min-h-[44px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-white dark:bg-[#101716] px-3 text-sm"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#5C5347] dark:text-[#C2CFCB]">
                  دسته‌بندی
                </span>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as VideoClipCategory)}
                  className="w-full min-h-[44px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-white dark:bg-[#101716] px-3 text-sm"
                >
                  {VIDEO_CLIP_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#5C5347] dark:text-[#C2CFCB]">
                  مدت زمان
                </span>
                <input
                  type="text"
                  value={durationLabel}
                  onChange={(e) => setDurationLabel(e.target.value)}
                  placeholder="مثلاً: ۶ دقیقه"
                  className="w-full min-h-[44px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-white dark:bg-[#101716] px-3 text-sm"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#5C5347] dark:text-[#C2CFCB]">
                لینک آپارات (یا لینک مستقیم ویدیو / کد embed آپارات) *
              </span>
              <input
                type="text"
                dir="ltr"
                value={rawUrl}
                onChange={(e) => {
                  setRawUrl(e.target.value);
                  setFormError(null);
                }}
                placeholder="https://www.aparat.com/v/XXXXX"
                className="w-full min-h-[44px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-white dark:bg-[#101716] px-3 text-xs sm:text-sm text-left"
              />
              {parsedPreview && (
                <p
                  className={`text-[11px] font-semibold mt-1 flex items-center gap-1.5 ${
                    parsedPreview.ok
                      ? 'text-[#14635C] dark:text-[#78C6B7]'
                      : 'text-[#9E473C] dark:text-[#E1988E]'
                  }`}
                >
                  {parsedPreview.ok ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        {parsedPreview.sourceType === 'aparat'
                          ? `آپارات شناسایی شد (کد: ${parsedPreview.aparatHash})`
                          : 'لینک ویدیوی مستقیم معتبر است'}
                      </span>
                    </>
                  ) : (
                    <span>{parsedPreview.error}</span>
                  )}
                </p>
              )}
            </label>

            {parsedPreview?.ok && parsedPreview.sourceType === 'aparat' && parsedPreview.embedUrl && (
              <div className="rounded-2xl overflow-hidden border border-[#E4DACA] dark:border-[#2A3B37] bg-black aspect-video max-w-md">
                <iframe
                  src={parsedPreview.embedUrl}
                  title="پیش‌نمایش آپارات"
                  allowFullScreen
                  referrerPolicy="no-referrer"
                  sandbox="allow-scripts allow-same-origin allow-presentation"
                  className="h-full w-full border-0"
                />
              </div>
            )}

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#5C5347] dark:text-[#C2CFCB]">
                لینک تصویر کاور (اختیاری)
              </span>
              <input
                type="url"
                dir="ltr"
                value={thumbnailUrl}
                onChange={(e) => setThumbnailUrl(e.target.value)}
                placeholder="https://..."
                className="w-full min-h-[42px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-white dark:bg-[#101716] px-3 text-xs text-left"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#5C5347] dark:text-[#C2CFCB]">
                توضیح کوتاه برای کاربر
              </span>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="خلاصه‌ی نکته‌هایی که کاربر در این ویدیو می‌آموزد..."
                className="w-full rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-white dark:bg-[#101716] p-3 text-sm"
              />
            </label>

            <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-[#221F1A] dark:text-[#F4EFE6]">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={published}
                  onChange={(e) => setPublished(e.target.checked)}
                  className="h-4 w-4 accent-[#14635C]"
                />
                <span>منتشرشده (نمایش به کاربران)</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={featured}
                  onChange={(e) => setFeatured(e.target.checked)}
                  className="h-4 w-4 accent-[#14635C]"
                />
                <span>نمایش در ابتدای لیست (ویژه)</span>
              </label>
            </div>

            {formError && (
              <p className="text-xs font-semibold text-[#9E473C] dark:text-[#E1988E]">
                {formError}
              </p>
            )}

            <div className="flex gap-2 pt-1">
              <button
                type="submit"
                className="min-h-[44px] px-6 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-sm font-bold cursor-pointer"
              >
                {editingId ? 'ذخیره تغییرات' : 'افزودن کلیپ'}
              </button>
              <button
                type="button"
                onClick={() => {
                  resetForm();
                  setFormOpen(false);
                }}
                className="min-h-[44px] px-4 rounded-xl bg-[#EFE8DC] dark:bg-[#22302D] text-xs font-semibold cursor-pointer"
              >
                انصراف
              </button>
            </div>
          </form>
        )}

        {/* Clips Management List */}
        {clips.length === 0 ? (
          <div className="py-10 text-center space-y-2.5 text-sm text-[#6E675C] dark:text-[#9EB0AA]">
            <Film className="h-7 w-7 mx-auto opacity-45" />
            <p className="font-semibold">هنوز کلیپی ثبت نشده است.</p>
            <p className="text-xs">
              با دکمه‌ی «افزودن کلیپ جدید»، لینک ویدیوی آپارات یا ویدیوی مستقیم خود را قرار دهید.
            </p>
            <button
              type="button"
              onClick={() => {
                setClips(restoreDefaultVideoClips());
                onShowToast('مجموعه کلیپ‌های پیش‌فرض بازگردانی شد.');
              }}
              className="mt-1 min-h-[42px] px-4 rounded-xl border border-[#14635C]/30 dark:border-[#78C6B7]/35 text-xs font-bold text-[#14635C] dark:text-[#78C6B7] cursor-pointer"
            >
              بازگردانی کلیپ‌های پیش‌فرض اساتید
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {clips.map((clip) => (
              <div
                key={clip.id}
                className="rounded-2xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FAF6F0]/70 dark:bg-[#141E1C] p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                      {clip.title}
                    </p>
                    <span className="text-[11px] text-[#7A6F61] dark:text-[#8B9992]">
                      {clip.sourceType === 'aparat' ? 'آپارات' : 'مستقیم'} · {clip.category}
                    </span>
                    {!clip.published && (
                      <span className="text-[11px] font-bold text-[#9E473C] dark:text-[#E1988E]">
                        پیش‌نویس (مخفی)
                      </span>
                    )}
                    {clip.featured && (
                      <span className="text-[11px] font-bold text-[#9A6B26] dark:text-[#E3BE7A]">
                        ویژه
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA] tabular-nums">
                    {clip.presenter} · {clip.durationLabel} · ثبت‌شده {formatPersianDate(clip.createdAt)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleFeatured(clip)}
                    aria-label="ویژه کردن"
                    className={`min-h-[38px] px-2.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                      clip.featured
                        ? 'border-[#E3BE7A] bg-[#FBF2E1] dark:bg-[#2E2416] text-[#9A6B26] dark:text-[#E3BE7A]'
                        : 'border-[#E4DACA] dark:border-[#2A3B37] text-[#6E675C] dark:text-[#9EB0AA]'
                    }`}
                  >
                    <Star className={`h-3.5 w-3.5 ${clip.featured ? 'fill-current' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => togglePublish(clip)}
                    className="min-h-[38px] px-3 rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    {clip.published ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    <span>{clip.published ? 'مخفی' : 'انتشار'}</span>
                  </button>
                  {isSafeHttpUrl(clip.rawUrl) && (
                    <a
                      href={clip.rawUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="باز کردن لینک اصلی"
                      className="min-h-[38px] min-w-[38px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] inline-flex items-center justify-center text-[#14635C] dark:text-[#78C6B7]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => openEdit(clip)}
                    className="min-h-[38px] px-3 rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>ویرایش</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(clip)}
                    aria-label="حذف کلیپ"
                    className="min-h-[38px] min-w-[38px] rounded-xl bg-[#F6E8E5] dark:bg-[#311F1C] text-[#9E473C] dark:text-[#E1988E] inline-flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Inline confirm delete */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-sm rounded-3xl bg-[#FFFDF9] dark:bg-[#182220] border border-[#E4DACA] dark:border-[#2A3B37] p-6 space-y-4">
            <h3 className="text-base font-bold text-[#221F1A] dark:text-[#F4EFE6]">
              حذف کلیپ آموزشی
            </h3>
            <p className="text-sm text-[#5C5347] dark:text-[#9EB0AA] leading-relaxed">
              آیا می‌خواهید کلیپ «{deleteTarget.title}» حذف شود؟
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={confirmDelete}
                className="flex-1 min-h-[44px] rounded-xl bg-[#9E473C] text-white text-sm font-bold cursor-pointer"
              >
                بله، حذف شود
              </button>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="flex-1 min-h-[44px] rounded-xl bg-[#EFE8DC] dark:bg-[#22302D] text-sm font-semibold cursor-pointer"
              >
                انصراف
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
