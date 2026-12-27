import {createId} from './storage';

export type VideoClipCategory =
  | 'آرامش و اضطراب'
  | 'خواب و ذهن'
  | 'روابط و خانواده'
  | 'مهارت‌های زندگی'
  | 'توصیه مشاور';

export const VIDEO_CLIP_CATEGORIES: VideoClipCategory[] = [
  'آرامش و اضطراب',
  'خواب و ذهن',
  'روابط و خانواده',
  'مهارت‌های زندگی',
  'توصیه مشاور',
];

export type VideoSourceType = 'aparat' | 'direct';

export interface EducationalVideoClip {
  id: string;
  title: string;
  description: string;
  presenter: string;
  category: VideoClipCategory;
  durationLabel: string;
  rawUrl: string;
  sourceType: VideoSourceType;
  aparatHash?: string;
  embedUrl: string;
  thumbnailUrl?: string;
  featured: boolean;
  published: boolean;
  createdAt: string;
  updatedAt: string;
}

const CLIPS_KEY = 'aramesh_video_clips_v1';
const WATCHED_KEY = 'aramesh_watched_clips_v1';
const BOOKMARK_KEY = 'aramesh_bookmarked_clips_v1';
const CHANGE_EVENT = 'aramesh:video-clips-changed';

export interface ParsedVideoUrl {
  ok: boolean;
  sourceType?: VideoSourceType;
  aparatHash?: string;
  embedUrl?: string;
  normalizedUrl?: string;
  error?: string;
}

/**
 * Safely parses an Aparat link, raw Aparat embed snippet, or direct https video URL.
 * Rejects javascript:, data:, or non-http(s) schemes completely.
 */
export function parseVideoUrl(input: string): ParsedVideoUrl {
  const raw = input.trim();
  if (!raw) {
    return {ok: false, error: 'لطفاً لینک ویدیو یا لینک آپارات را وارد کنید.'};
  }

  // Case 1: Aparat videohash inside iframe embed code or embed URL
  const embedHashMatch = raw.match(/videohash\/([a-zA-Z0-9_-]{3,20})/i);
  if (embedHashMatch && /aparat\.com/i.test(raw)) {
    const hash = embedHashMatch[1];
    return {
      ok: true,
      sourceType: 'aparat',
      aparatHash: hash,
      embedUrl: `https://www.aparat.com/video/video/embed/videohash/${encodeURIComponent(hash)}/vt/frame`,
      normalizedUrl: `https://www.aparat.com/v/${encodeURIComponent(hash)}`,
    };
  }

  // Case 2: Standard URL parsing
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return {ok: false, error: 'آدرس واردشده معتبر نیست. لطفاً لینک کامل (با https://) را قرار دهید.'};
  }

  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    return {ok: false, error: 'فقط لینک‌های امن https یا http مجاز هستند.'};
  }

  // Aparat page URL: https://www.aparat.com/v/HASH
  if (/(^|\.)aparat\.com$/i.test(url.hostname)) {
    const vMatch = url.pathname.match(/^\/v\/([a-zA-Z0-9_-]{3,20})\/?$/i);
    if (vMatch) {
      const hash = vMatch[1];
      return {
        ok: true,
        sourceType: 'aparat',
        aparatHash: hash,
        embedUrl: `https://www.aparat.com/video/video/embed/videohash/${encodeURIComponent(hash)}/vt/frame`,
        normalizedUrl: `https://www.aparat.com/v/${encodeURIComponent(hash)}`,
      };
    }
    return {
      ok: false,
      error: 'لینک آپارات باید به شکل https://www.aparat.com/v/کدویدیو باشد.',
    };
  }

  // Direct video URL (mp4, webm, ogg, m3u8 or generic safe https URL)
  return {
    ok: true,
    sourceType: 'direct',
    embedUrl: url.toString(),
    normalizedUrl: url.toString(),
  };
}

export function isSafeHttpUrl(raw?: string): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw.trim());
    if (u.protocol === 'https:' || u.protocol === 'http:') return u.toString();
    return null;
  } catch {
    return null;
  }
}

function buildAparatClip(input: {
  id: string;
  hash: string;
  title: string;
  description: string;
  presenter: string;
  category: VideoClipCategory;
  durationLabel: string;
  thumbnailUrl: string;
  featured?: boolean;
  createdAt: string;
}): EducationalVideoClip {
  return {
    id: input.id,
    title: input.title,
    description: input.description,
    presenter: input.presenter,
    category: input.category,
    durationLabel: input.durationLabel,
    rawUrl: `https://www.aparat.com/v/${input.hash}`,
    sourceType: 'aparat',
    aparatHash: input.hash,
    embedUrl: `https://www.aparat.com/video/video/embed/videohash/${input.hash}/vt/frame`,
    thumbnailUrl: input.thumbnailUrl,
    featured: Boolean(input.featured),
    published: true,
    createdAt: input.createdAt,
    updatedAt: input.createdAt,
  };
}

export const DEFAULT_VIDEO_CLIPS: EducationalVideoClip[] = [
  buildAparatClip({
    id: 'default-anousheh-calm',
    hash: 'q51n630',
    title: 'سخنان آرامش‌بخش دکتر انوشه برای روزهای پرشتاب',
    description:
      'گفتاری کوتاه، گرم و دلنشین درباره‌ی رها کردن فشارهای ذهنی و بازگشت به آرامش درون.',
    presenter: 'دکتر محمود انوشه',
    category: 'آرامش و اضطراب',
    durationLabel: '۳ دقیقه',
    thumbnailUrl:
      'https://static.cdn.asset.aparat.com/avt/30056981-9666-l__8658.jpg?width=900&quality=90&secret=SN8wmjJASCsOwt_i8B3a0Q',
    featured: true,
    createdAt: '2025-11-12T10:00:00.000Z',
  }),
  buildAparatClip({
    id: 'default-holakouee-meditation',
    hash: 'UKZmd',
    title: 'مدیتیشن یا مراقبه و آرامش مغز',
    description:
      'نگاه علمی و کاربردی به تأثیر مراقبه و حضور ذهن بر آرام کردن سیستم عصبی و کاهش تنش.',
    presenter: 'دکتر فرهنگ هلاکویی',
    category: 'خواب و ذهن',
    durationLabel: '۱۳ دقیقه',
    thumbnailUrl:
      'https://static.cdn.asset.aparat.com/avt/5639829-8990-l__1456.jpg?width=900&quality=90&secret=zdXG3kQ3M_nEPp2fUZ3omQ',
    featured: true,
    createdAt: '2025-11-11T10:00:00.000Z',
  }),
  buildAparatClip({
    id: 'default-davoodinezhad-waswas',
    hash: 'l419le5',
    title: 'درمان وسواس و آرام کردن افکار مزاحم',
    description:
      'توضیح روشن و صمیمی درباره‌ی شکل‌گیری وسواس فکری و عملی و گام‌های نخستین برای مدیریت آن.',
    presenter: 'دکتر مسلم داودی‌نژاد',
    category: 'آرامش و اضطراب',
    durationLabel: '۸ دقیقه',
    thumbnailUrl:
      'https://static.cdn.asset.aparat.com/avt/9875092-1585-l__1252.jpg?width=900&quality=90&secret=0ZJm6jr9_TQHvmSIxQEgWA',
    createdAt: '2025-11-10T10:00:00.000Z',
  }),
  buildAparatClip({
    id: 'default-davoodinezhad-spouse',
    hash: 'v94q865',
    title: 'تسخیر قلب همسر و صمیمیت در زندگی مشترک',
    description:
      'نکته‌های کاربردی برای گفت‌وگوی محترمانه، درک متقابل و گرم نگه داشتن رابطه‌ی عاطفی.',
    presenter: 'دکتر مسلم داودی‌نژاد',
    category: 'روابط و خانواده',
    durationLabel: '۱۰ دقیقه',
    thumbnailUrl:
      'https://static.cdn.asset.aparat.com/avt/31943433-3817-l__4317.jpg?width=900&quality=90&secret=DL8MPA2ExOzX4pD2Wec1WA',
    createdAt: '2025-11-09T10:00:00.000Z',
  }),
  buildAparatClip({
    id: 'default-rouhbakhsh-selfcontrol',
    hash: 'q65484m',
    title: 'مهارت خودکنترلی (قسمت اول)',
    description:
      'نشست جامع آموزشی درباره‌ی مدیریت هیجان‌ها، کنترل خشم و تصمیم‌گیری آگاهانه در لحظه‌های دشوار.',
    presenter: 'سید کاظم روح‌بخش',
    category: 'مهارت‌های زندگی',
    durationLabel: '۴۵ دقیقه',
    thumbnailUrl:
      'https://static.cdn.asset.aparat.com/avt/16002652-5601-l__7160.jpg?width=900&quality=90&secret=9JNKBJgLPnFHE3aR7TO2jQ',
    createdAt: '2025-11-08T10:00:00.000Z',
  }),
  buildAparatClip({
    id: 'default-rouhbakhsh-intro',
    hash: 'g08bdk5',
    title: 'آشنایی با مهارت خودکنترلی در زندگی روزمره',
    description:
      'مرور کوتاه و انگیزشی بر اهمیت خویشتن‌داری و مدیریت واکنش‌های روزانه در خانه و محل کار.',
    presenter: 'سید کاظم روح‌بخش',
    category: 'مهارت‌های زندگی',
    durationLabel: '۴ دقیقه',
    thumbnailUrl:
      'https://static.cdn.asset.aparat.com/avt/46456626-4256-l__2749.jpg?width=900&quality=90&secret=72jNrZkR4YkT4jS6YBrYow',
    createdAt: '2025-11-07T10:00:00.000Z',
  }),
  buildAparatClip({
    id: 'default-davoodinezhad-patience',
    hash: 'phn023i',
    title: 'اگر فنر صبرت در زندگی در برود، چه کار می‌کنی؟',
    description:
      'پیشنهادهای سریع و واقع‌بینانه برای وقتی که خستگی و فشار ذهنی آستانه‌ی تحمل را پایین می‌آورد.',
    presenter: 'دکتر مسلم داودی‌نژاد',
    category: 'مهارت‌های زندگی',
    durationLabel: '۳ دقیقه',
    thumbnailUrl:
      'https://static.cdn.asset.aparat.com/avt/74754043-5339-l__3120.jpg?width=900&quality=90&secret=obAapNDy-2SADzjLCgmgbg',
    createdAt: '2025-11-06T10:00:00.000Z',
  }),
  buildAparatClip({
    id: 'default-davoodinezhad-self',
    hash: 'oxhcl7i',
    title: 'خودشناسی؛ کلید همه چیز',
    description:
      'چرا شناخت نیازها، احساس‌ها و الگوهای رفتاری خودمان مهم‌ترین سرمایه‌ی آرامش روان است.',
    presenter: 'دکتر مسلم داودی‌نژاد',
    category: 'توصیه مشاور',
    durationLabel: '۲ دقیقه',
    thumbnailUrl:
      'https://static.cdn.asset.aparat.com/avt/63533282-9450-l__4482.jpg?width=900&quality=90&secret=GCGTeV1cF-Fie4sPl-2JAg',
    createdAt: '2025-11-05T10:00:00.000Z',
  }),
  buildAparatClip({
    id: 'default-sahebi-balance',
    hash: 'q55wieu',
    title: 'تعادل زندگی در عصر بی‌تعادلی (تئوری انتخاب)',
    description:
      'نگاهی الهام‌بخش به ایجاد تعادل میان نیازهای پنج‌گانه و رابطه‌های نزدیک بر اساس تئوری انتخاب.',
    presenter: 'دکتر علی صاحبی',
    category: 'روابط و خانواده',
    durationLabel: '۴ دقیقه',
    thumbnailUrl:
      'https://static.cdn.asset.aparat.com/avt/54365801-7222-l__1801.jpg?width=900&quality=90&secret=m_YKLoWCEXIfl--APTca6Q',
    createdAt: '2025-11-04T10:00:00.000Z',
  }),
  buildAparatClip({
    id: 'default-mokri-happiness',
    hash: 'd06j59j',
    title: 'شادکامی و افسردگی (قسمت اول)',
    description:
      'بررسی علمی ریشه‌های افت خلق و عوامل واقعی که به بازیابی شادکامی و انگیزه کمک می‌کنند.',
    presenter: 'دکتر آذرخش مکری',
    category: 'توصیه مشاور',
    durationLabel: '۶۰ دقیقه',
    thumbnailUrl:
      'https://static.cdn.asset.aparat.com/avt/8530728-5165-l__6706.jpg?width=900&quality=90&secret=30M-hFaGJ7GmPpohOT6R2g',
    createdAt: '2025-11-03T10:00:00.000Z',
  }),
  buildAparatClip({
    id: 'default-mokri-coping',
    hash: 'o22c4v6',
    title: 'بهترین راه مواجهه با افسردگی و سرخوردگی',
    description:
      'پاسخی کوتاه و امیدوارکننده درباره‌ی شیوه‌ی درست برخورد با دوره‌های غم و ناامیدی.',
    presenter: 'دکتر آذرخش مکری',
    category: 'آرامش و اضطراب',
    durationLabel: '۲ دقیقه',
    thumbnailUrl:
      'https://static.cdn.asset.aparat.com/avt/12943940-5429-l__1081.jpg?width=900&quality=90&secret=Dp7UFW2lyLGgKRElmcLqmg',
    createdAt: '2025-11-02T10:00:00.000Z',
  }),
  buildAparatClip({
    id: 'default-sargolzaei-mind',
    hash: 'f575m6k',
    title: 'سفسطه و خطاهای ذهنی در تفکر روزمره',
    description:
      'شناخت خطاهای شناختی و تله‌های فکری که بدون آنکه متوجه شویم، اضطراب و سوءتفاهم می‌سازند.',
    presenter: 'دکتر محمدرضا سرگلزایی',
    category: 'خواب و ذهن',
    durationLabel: '۵۱ دقیقه',
    thumbnailUrl:
      'https://static.cdn.asset.aparat.com/avt/14352992-3071-l__6982.jpg?width=900&quality=90&secret=wqJm_0PRPthuUm1cby97ww',
    createdAt: '2025-11-01T10:00:00.000Z',
  }),
  buildAparatClip({
    id: 'default-holakouee-peace',
    hash: 'x89908n',
    title: 'تعریف آرامش، خوشبختی و هدف',
    description:
      'تبیین تفاوت آرامش پایدار با آسایش گذرا و نقش معنا و هدف در سلامت روان.',
    presenter: 'دکتر فرهنگ هلاکویی',
    category: 'توصیه مشاور',
    durationLabel: '۱۱ دقیقه',
    thumbnailUrl:
      'https://static.cdn.asset.aparat.com/avt/4696972-7456-l__2562.jpg?width=900&quality=90&secret=OwF9_DQH9BfYrRwp53HKCQ',
    createdAt: '2025-10-30T10:00:00.000Z',
  }),
  buildAparatClip({
    id: 'default-anousheh-tips',
    hash: 'b46ym91',
    title: 'نکته‌هایی کوتاه برای رسیدن به آرامش',
    description:
      'چند توصیه‌ی ساده و فوری که می‌توانید هر روز در میانهٔ کار و دغدغه به کار ببرید.',
    presenter: 'دکتر محمود انوشه',
    category: 'آرامش و اضطراب',
    durationLabel: '۲ دقیقه',
    thumbnailUrl:
      'https://static.cdn.asset.aparat.com/avt/56440690-4111-l__5277.jpg?width=900&quality=90&secret=WCOXoo-iDv9OF98hRoRYXw',
    createdAt: '2025-10-29T10:00:00.000Z',
  }),
];

export function loadVideoClips(): EducationalVideoClip[] {
  try {
    const raw = localStorage.getItem(CLIPS_KEY);
    if (raw === null) return DEFAULT_VIDEO_CLIPS.map((clip) => ({...clip}));
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? (parsed as EducationalVideoClip[])
      : DEFAULT_VIDEO_CLIPS.map((clip) => ({...clip}));
  } catch {
    return DEFAULT_VIDEO_CLIPS.map((clip) => ({...clip}));
  }
}

export function saveVideoClips(list: EducationalVideoClip[]): void {
  try {
    localStorage.setItem(CLIPS_KEY, JSON.stringify(list));
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT));
  } catch {
    // ignore storage errors
  }
}

export function restoreDefaultVideoClips(): EducationalVideoClip[] {
  const defaults = DEFAULT_VIDEO_CLIPS.map((clip) => ({...clip}));
  saveVideoClips(defaults);
  return defaults;
}

export function subscribeVideoClips(cb: () => void): () => void {
  const handler = () => cb();
  window.addEventListener(CHANGE_EVENT, handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener(CHANGE_EVENT, handler);
    window.removeEventListener('storage', handler);
  };
}

export function createVideoClipRecord(input: {
  title: string;
  description: string;
  presenter: string;
  category: VideoClipCategory;
  durationLabel: string;
  rawUrl: string;
  thumbnailUrl?: string;
  featured?: boolean;
  published?: boolean;
}): {ok: boolean; clip?: EducationalVideoClip; error?: string} {
  const parsed = parseVideoUrl(input.rawUrl);
  if (!parsed.ok || !parsed.embedUrl || !parsed.sourceType) {
    return {ok: false, error: parsed.error || 'لینک ویدیو معتبر نیست.'};
  }
  const now = new Date().toISOString();
  const safeThumb = isSafeHttpUrl(input.thumbnailUrl) || undefined;
  const clip: EducationalVideoClip = {
    id: createId('clip'),
    title: input.title.trim(),
    description: input.description.trim(),
    presenter: input.presenter.trim() || 'تیم آموزشی آرامش',
    category: input.category,
    durationLabel: input.durationLabel.trim() || '۵ دقیقه',
    rawUrl: parsed.normalizedUrl || input.rawUrl.trim(),
    sourceType: parsed.sourceType,
    aparatHash: parsed.aparatHash,
    embedUrl: parsed.embedUrl,
    thumbnailUrl: safeThumb,
    featured: Boolean(input.featured),
    published: input.published !== false,
    createdAt: now,
    updatedAt: now,
  };
  return {ok: true, clip};
}

function readIdSet(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function loadWatchedClipIds(): string[] {
  return readIdSet(WATCHED_KEY);
}

export function toggleWatchedClipId(id: string): string[] {
  const curr = readIdSet(WATCHED_KEY);
  const next = curr.includes(id) ? curr.filter((x) => x !== id) : [...curr, id];
  try {
    localStorage.setItem(WATCHED_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function loadBookmarkedClipIds(): string[] {
  return readIdSet(BOOKMARK_KEY);
}

export function toggleBookmarkedClipId(id: string): string[] {
  const curr = readIdSet(BOOKMARK_KEY);
  const next = curr.includes(id) ? curr.filter((x) => x !== id) : [...curr, id];
  try {
    localStorage.setItem(BOOKMARK_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}
