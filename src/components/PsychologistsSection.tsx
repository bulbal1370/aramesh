import {useEffect, useMemo, useState} from 'react';
import {
  Award,
  BadgeCheck,
  Briefcase,
  Calendar,
  Clock,
  CreditCard,
  GraduationCap,
  MessageSquare,
  Phone,
  Search,
  Send,
  Star,
  Video,
  X,
} from 'lucide-react';
import {
  clearPendingZarinpalOrder,
  formatToman,
  loadAdminPsychologists,
  recordSandboxTransaction,
  resolveAmountToman,
  savePendingZarinpalOrder,
  subscribeAdminStore,
} from '../lib/adminStore';
import {
  extractEitaaUserProfile,
  normalizeIranMobile,
  requestEitaaContactPhone,
  type EitaaUserProfile,
} from '../lib/eitaaSdk';
import {createId, formatPersianDate, toPersianDigits} from '../lib/storage';
import {
  IranianSandboxGateway,
  type SandboxPaymentResult,
} from './IranianSandboxGateway';
import type {
  BookingRequest,
  PsychologistMessage,
  PsychologistProfile,
  PsychologistReview,
} from '../types';

const REVIEWS_KEY = 'aramesh_psy_reviews_v1';
const MESSAGES_KEY = 'aramesh_psy_messages_v1';

interface PsychologistsSectionProps {
  bookings: BookingRequest[];
  onAddBooking: (booking: BookingRequest) => void;
  onCancelBooking: (id: string) => void;
}

function loadUserReviews(): Record<string, PsychologistReview[]> {
  try {
    const raw = localStorage.getItem(REVIEWS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, PsychologistReview[]>) : {};
  } catch {
    return {};
  }
}

function loadMessages(): Record<string, PsychologistMessage[]> {
  try {
    const raw = localStorage.getItem(MESSAGES_KEY);
    return raw ? (JSON.parse(raw) as Record<string, PsychologistMessage[]>) : {};
  } catch {
    return {};
  }
}

const FILTER_TOPICS = [
  {id: 'all', label: 'همه تخصص‌ها'},
  {id: 'اضطراب', label: 'اضطراب و خواب'},
  {id: 'خانواده', label: 'خانواده و روابط'},
  {id: 'کنکور', label: 'کنکور و نوجوان'},
  {id: 'مالی', label: 'فشار مالی و شغلی'},
] as const;

export function PsychologistsSection({
  bookings,
  onAddBooking,
  onCancelBooking,
}: PsychologistsSectionProps) {
  const [search, setSearch] = useState('');
  const [topic, setTopic] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'rating' | 'experience' | 'price'>('rating');

  const [psychologists, setPsychologists] = useState<PsychologistProfile[]>(() =>
    loadAdminPsychologists(),
  );
  const [userReviews, setUserReviews] = useState<Record<string, PsychologistReview[]>>(loadUserReviews);
  const [messagesMap, setMessagesMap] = useState<Record<string, PsychologistMessage[]>>(loadMessages);

  // Active expert modal state
  const [activePsy, setActivePsy] = useState<PsychologistProfile | null>(null);
  const [modalTab, setModalTab] = useState<'resume' | 'reviews' | 'book' | 'chat'>('resume');

  // Booking form & sandbox gateway state
  const [selectedPkgId, setSelectedPkgId] = useState('');
  const [bookingSlot, setBookingSlot] = useState('');
  const [bookingMode, setBookingMode] = useState<'تصویری' | 'صوتی' | 'متنی'>('تصویری');
  const [bookingNote, setBookingNote] = useState('');
  const [eitaaProfile, setEitaaProfile] = useState<EitaaUserProfile>(() =>
    extractEitaaUserProfile(),
  );
  const [customerName, setCustomerName] = useState(() => extractEitaaUserProfile().fullName);
  const [customerMobile, setCustomerMobile] = useState(() => extractEitaaUserProfile().phoneNumber);
  const [eitaaContactStatus, setEitaaContactStatus] = useState<string | null>(null);
  const [notifyEitaa, setNotifyEitaa] = useState(true);
  const [notifySms, setNotifySms] = useState(true);
  const [notifyBrowser, setNotifyBrowser] = useState(true);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [bookingDoneMsg, setBookingDoneMsg] = useState<string | null>(null);
  const [gatewayOpen, setGatewayOpen] = useState(false);

  useEffect(() => {
    const sync = () => setPsychologists(loadAdminPsychologists());
    return subscribeAdminStore(sync);
  }, []);

  // Review form state
  const [newRating, setNewRating] = useState(5);
  const [newAuthor, setNewAuthor] = useState('');
  const [newTopic, setNewTopic] = useState('');
  const [newComment, setNewComment] = useState('');
  const [reviewSaved, setReviewSaved] = useState(false);

  // Chat state
  const [chatDraft, setChatDraft] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(REVIEWS_KEY, JSON.stringify(userReviews));
    } catch {
      // ignore
    }
  }, [userReviews]);

  useEffect(() => {
    try {
      localStorage.setItem(MESSAGES_KEY, JSON.stringify(messagesMap));
    } catch {
      // ignore
    }
  }, [messagesMap]);

  const getCombinedReviews = (psy: PsychologistProfile): PsychologistReview[] => [
    ...(userReviews[psy.id] || []),
    ...(psy.initialReviews || []),
  ];

  const getLiveRating = (psy: PsychologistProfile): {avg: number; count: number} => {
    const added = userReviews[psy.id] || [];
    const baseAvg = psy.rating || 4.8;
    const baseCount = psy.reviewCount || 0;
    if (added.length === 0) return {avg: baseAvg, count: baseCount};
    const totalSum = baseAvg * baseCount + added.reduce((s, r) => s + r.rating, 0);
    const totalCount = baseCount + added.length;
    return {avg: Math.round((totalSum / totalCount) * 10) / 10, count: totalCount};
  };

  const openExpert = (
    psy: PsychologistProfile,
    tab: 'resume' | 'reviews' | 'book' | 'chat',
  ) => {
    const freshEitaa = extractEitaaUserProfile();
    setEitaaProfile(freshEitaa);
    setActivePsy(psy);
    setModalTab(tab);
    setBookingSlot(psy.availableSlots[0] || '');
    setSelectedPkgId(psy.packages?.[1]?.id || psy.packages?.[0]?.id || '');
    setBookingNote('');
    setBookingError(null);
    setEitaaContactStatus(null);
    setCustomerName((prev) => prev.trim() || freshEitaa.fullName);
    setCustomerMobile((prev) => prev.trim() || freshEitaa.phoneNumber);
    setBookingDoneMsg(null);
    setReviewSaved(false);
  };

  const handleRequestEitaaPhone = () => {
    setEitaaContactStatus(null);
    requestEitaaContactPhone((res) => {
      if (!res.supported) {
        setEitaaContactStatus('در این محیط دریافت خودکار شماره از ایتا در دسترس نیست؛ لطفاً شماره را دستی وارد کن.');
        return;
      }
      if (!res.shared) {
        setEitaaContactStatus('شماره به اشتراک گذاشته نشد؛ می‌توانی دستی وارد کنی.');
        return;
      }
      if (res.phone) {
        setCustomerMobile(res.phone);
        setEitaaContactStatus('شماره موبایل با موفقیت از ایتا دریافت شد.');
      } else {
        setEitaaContactStatus('درخواست ارسال شد، اما شماره‌ای برنگشت؛ لطفاً دستی وارد کن.');
      }
      if (res.fullName && !customerName.trim()) {
        setCustomerName(res.fullName);
      }
    });
  };

  const filteredList = useMemo(() => {
    const q = search.trim();
    const list = psychologists.filter((p) => {
      if (p.active === false) return false;
      const matchTopic =
        topic === 'all' ||
        p.focusTags.some((t) => t.includes(topic)) ||
        p.specialty.includes(topic);
      const matchQuery =
        !q ||
        p.name.includes(q) ||
        p.specialty.includes(q) ||
        p.title.includes(q) ||
        p.focusTags.some((t) => t.includes(q));
      return matchTopic && matchQuery;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'rating') return getLiveRating(b).avg - getLiveRating(a).avg;
      if (sortBy === 'experience') return b.experienceYears - a.experienceYears;
      return (a.feeValue || 999) - (b.feeValue || 999);
    });
  }, [psychologists, search, topic, sortBy, userReviews]);

  const activeSelectedPkg = activePsy?.packages?.find((x) => x.id === selectedPkgId);
  const activeAmountToman = activePsy
    ? resolveAmountToman(
        activeSelectedPkg?.priceLabel || activePsy.feeLabel,
        activeSelectedPkg?.priceValue ?? activePsy.feeValue,
      )
    : 0;

  const handleConfirmBooking = () => {
    if (!activePsy || !bookingSlot) {
      setBookingError('لطفاً یکی از زمان‌های خالی جلسه را انتخاب کن.');
      return;
    }
    if (!customerName.trim()) {
      setBookingError('نام و نام خانوادگی از ایتا دریافت نشد؛ لطفاً دستی وارد کن.');
      return;
    }
    const cleanMobile = normalizeIranMobile(customerMobile);
    if (notifySms && cleanMobile && !/^09\d{9}$/.test(cleanMobile)) {
      setBookingError('شماره موبایل را به شکل صحیح ۱۱ رقمی (با شروع ۰۹) وارد کن، یا تیک پیامک را بردار.');
      return;
    }
    if (notifySms && !cleanMobile) {
      setBookingError('برای اطلاع‌رسانی پیامکی، شماره موبایل ۱۱ رقمی را از ایتا دریافت کن یا دستی وارد کن.');
      return;
    }
    setCustomerMobile(cleanMobile);
    setBookingError(null);
    setBookingDoneMsg(null);
    setGatewayOpen(true);
  };

  const handleGatewayResult = (result: SandboxPaymentResult) => {
    clearPendingZarinpalOrder();
    if (!activePsy) return;
    const pkgTitle = activeSelectedPkg?.title || 'یک جلسه کامل';
    const feeLabel = activeSelectedPkg?.priceLabel || activePsy.feeLabel;

    if (result.status === 'success') {
      const bookingId = createId('bkg');
      recordSandboxTransaction({
        bookingId,
        psychologistId: activePsy.id,
        psychologistName: activePsy.name,
        packageTitle: pkgTitle,
        amountToman: result.amountToman,
        gateway: result.gateway,
        gatewayLabel: result.gatewayLabel,
        status: 'success',
        trackingCode: result.trackingCode,
        authority: result.authority,
      });
      onAddBooking({
        id: bookingId,
        psychologistId: activePsy.id,
        psychologistName: activePsy.name,
        specialty: activePsy.specialty,
        slot: bookingSlot,
        mode: bookingMode,
        packageTitle: pkgTitle,
        feeLabel,
        amountToman: result.amountToman,
        trackingCode: result.trackingCode,
        gatewayLabel: result.gatewayLabel,
        paymentStatus: 'پرداخت موفق (آزمایشی)',
        note: bookingNote.trim(),
        status: 'در انتظار تأیید',
        createdAt: new Date().toISOString(),
      });
      setBookingDoneMsg(
        `رزرو و پرداخت آزمایشی با کد پیگیری ${toPersianDigits(result.trackingCode)} ثبت شد (بدون کسر وجه واقعی).`,
      );
      setBookingNote('');
      return;
    }

    recordSandboxTransaction({
      psychologistId: activePsy.id,
      psychologistName: activePsy.name,
      packageTitle: pkgTitle,
      amountToman: result.amountToman,
      gateway: result.gateway,
      gatewayLabel: result.gatewayLabel,
      status: result.status,
      trackingCode: result.trackingCode,
      authority: result.authority,
    });
    setBookingDoneMsg(
      result.status === 'failed'
        ? 'پرداخت آزمایشی ناموفق بود و رزروی ثبت نشد.'
        : 'پرداخت آزمایشی لغو شد؛ می‌توانید هر زمان دوباره تلاش کنید.',
    );
  };

  const handleSubmitReview = () => {
    if (!activePsy || !newComment.trim()) return;
    const rev: PsychologistReview = {
      id: createId('rev'),
      author: newAuthor.trim() || 'مراجع‌کننده',
      rating: newRating,
      date: formatPersianDate(new Date().toISOString()),
      topic: newTopic.trim() || activePsy.focusTags[0] || 'مشاوره',
      comment: newComment.trim(),
    };
    setUserReviews((prev) => ({
      ...prev,
      [activePsy.id]: [rev, ...(prev[activePsy.id] || [])],
    }));
    setNewAuthor('');
    setNewTopic('');
    setNewComment('');
    setNewRating(5);
    setReviewSaved(true);
    window.setTimeout(() => setReviewSaved(false), 3000);
  };

  const handleSendMessage = () => {
    if (!activePsy || !chatDraft.trim()) return;
    const now = new Date().toISOString();
    const userMsg: PsychologistMessage = {
      id: createId('pm'),
      psychologistId: activePsy.id,
      sender: 'user',
      text: chatDraft.trim(),
      createdAt: now,
    };
    const autoAck: PsychologistMessage = {
      id: createId('pm'),
      psychologistId: activePsy.id,
      sender: 'expert',
      text: `پیام شما ثبت شد. ${activePsy.name} معمولاً با ${activePsy.responseTime || 'پاسخ‌گویی کوتاه'} به پرسش‌های پیش از جلسه پاسخ می‌دهد. (پیام نمایشی در نسخه آفلاین)`,
      createdAt: now,
    };
    setMessagesMap((prev) => ({
      ...prev,
      [activePsy.id]: [...(prev[activePsy.id] || []), userMsg, autoAck],
    }));
    setChatDraft('');
  };

  return (
    <div className="space-y-6">
      {/* Header banner noting paid professional consultation */}
      <div className="rounded-3xl bg-[#FBF2E1] dark:bg-[#2B2316] border border-[#EAD6B0] dark:border-[#493A21] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-bold text-[#9E6A1C] dark:text-[#E3BE7A]">
            مشاوره تخصصی با تعرفه شفاف (بخش غیررایگان)
          </p>
          <h2 className="text-lg sm:text-xl font-bold text-[#5C3D0E] dark:text-[#F6E3BE]">
            روان‌شناسان و مشاوران تاییدشده
          </h2>
          <p className="text-xs sm:text-sm text-[#7A541B] dark:text-[#D5BC8C] leading-relaxed">
            رزومه، سوابق تحصیلی، امتیاز و نظرات واقعی مراجعین را ببین، قبل از رزرو پیام بفرست و جلسه تصویری، صوتی یا متنی انتخاب کن.
          </p>
        </div>
        <div className="text-xs text-[#7A541B] dark:text-[#D5BC8C] shrink-0 space-y-1">
          <p className="inline-flex items-center gap-1.5 font-semibold">
            <BadgeCheck className="h-4 w-4 text-[#14635C] dark:text-[#78C6B7]" />
            <span>کد نظام روان‌شناسی قابل بررسی</span>
          </p>
          <p className="tabular-nums opacity-85">پرداخت فعلاً آزمایشی است · مبلغی کسر نمی‌شود</p>
        </div>
      </div>

      {/* Search, filter & sort */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-[#7A6F61] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجوی نام مشاور یا موضوع (مثل اضطراب، زوجین، مالی)..."
              className="w-full min-h-[44px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-white dark:bg-[#182220] pr-10 pl-3.5 text-sm"
            />
          </div>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'rating' | 'experience' | 'price')}
            aria-label="مرتب‌سازی روان‌شناسان"
            className="min-h-[44px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-white dark:bg-[#182220] px-3.5 text-xs sm:text-sm font-semibold text-[var(--ink)]"
          >
            <option value="rating">مرتب‌سازی: بالاترین امتیاز</option>
            <option value="experience">مرتب‌سازی: سابقه بیشتر</option>
            <option value="price">مرتب‌سازی: کمترین تعرفه</option>
          </select>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {FILTER_TOPICS.map((ft) => (
            <button
              key={ft.id}
              type="button"
              onClick={() => setTopic(ft.id)}
              className={`min-h-[36px] px-3.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                topic === ft.id
                  ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                  : 'bg-[#F2EBE0] dark:bg-[#202D2A] text-[var(--ink-secondary)]'
              }`}
            >
              {ft.label}
            </button>
          ))}
        </div>
      </div>

      {/* Experts Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredList.map((psy) => {
          const stats = getLiveRating(psy);
          const initials = psy.name
            .replace(/^دکتر\s+/, '')
            .split(' ')
            .map((w) => w[0])
            .slice(0, 2)
            .join('');
          const msgCount = (messagesMap[psy.id] || []).length;

          return (
            <article
              key={psy.id}
              className="sanctuary-surface rounded-3xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#E2F1EE] dark:bg-[#1B332E] text-sm font-bold text-[#14635C] dark:text-[#78C6B7]">
                      {initials}
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-[var(--ink)] flex items-center gap-1.5 truncate">
                        <span>{psy.name}</span>
                        <BadgeCheck className="h-4 w-4 text-[#14635C] dark:text-[#78C6B7] shrink-0" />
                      </h3>
                      <p className="text-xs text-[var(--ink-muted)] truncate">
                        {psy.title} · {psy.licenseCode}
                      </p>
                    </div>
                  </div>
                  <div className="text-left shrink-0 tabular-nums">
                    <p className="inline-flex items-center gap-1 text-sm font-bold text-[#9E6A1C] dark:text-[#E3BE7A]">
                      <Star className="h-4 w-4 fill-[#E3A93A] text-[#E3A93A]" />
                      <span>{toPersianDigits(stats.avg)}</span>
                    </p>
                    <p className="text-[11px] text-[var(--ink-muted)]">
                      {toPersianDigits(stats.count)} نظر
                    </p>
                  </div>
                </div>

                <p className="text-xs font-bold text-[#14635C] dark:text-[#78C6B7]">
                  {psy.specialty}
                </p>
                <p className="text-xs sm:text-sm text-[var(--ink-secondary)] leading-relaxed">
                  {psy.bio}
                </p>

                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-[var(--ink-muted)] tabular-nums pt-1 border-t border-[var(--border)]">
                  <span>{toPersianDigits(psy.experienceYears)} سال سابقه</span>
                  <span aria-hidden="true">·</span>
                  <span>{toPersianDigits(psy.completedSessions || 0)} جلسه</span>
                  <span aria-hidden="true">·</span>
                  <span>{psy.city}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-bold text-[var(--ink)]">
                    از {psy.packages?.[0]?.priceLabel || psy.feeLabel}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => openExpert(psy, 'resume')}
                  className="min-h-[42px] px-2 rounded-xl border border-[var(--border)] text-xs font-semibold text-[var(--ink)] cursor-pointer hover:border-[#14635C]/50 whitespace-nowrap"
                >
                  رزومه و نظرات
                </button>
                <button
                  type="button"
                  onClick={() => openExpert(psy, 'chat')}
                  className="min-h-[42px] px-2 rounded-xl bg-[#E8F1FA] dark:bg-[#1A2838] text-xs font-semibold text-[#2E5C8A] dark:text-[#98C2EB] cursor-pointer whitespace-nowrap"
                >
                  {msgCount > 0 ? `پیام‌ها (${toPersianDigits(msgCount)})` : 'ارسال پیام'}
                </button>
                <button
                  type="button"
                  onClick={() => openExpert(psy, 'book')}
                  className="min-h-[42px] px-2 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  رزرو جلسه
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {/* My Bookings / Paid Requests */}
      {bookings.length > 0 && (
        <div className="sanctuary-surface rounded-3xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-[var(--ink)]">
            درخواست‌ها و رزروهای مشاوره من ({toPersianDigits(bookings.length)})
          </h3>
          <div className="space-y-2.5">
            {bookings.map((b) => (
              <div
                key={b.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3.5 rounded-2xl bg-[#F2EBE0]/65 dark:bg-[#202D2A]"
              >
                <div className="text-xs space-y-1">
                  <p className="font-bold text-[var(--ink)]">
                    {b.psychologistName} · {b.packageTitle || 'یک جلسه کامل'} · {b.mode}
                  </p>
                  <p className="text-[var(--ink-muted)] tabular-nums">
                    زمان: {b.slot}
                    {b.feeLabel ? ` · مبلغ: ${b.feeLabel}` : ''}
                    {b.paymentStatus ? ` · ${b.paymentStatus}` : ''}
                  </p>
                  {(b.trackingCode || b.gatewayLabel) && (
                    <p className="text-[11px] text-[var(--ink-muted)] tabular-nums">
                      {b.gatewayLabel ? `${b.gatewayLabel}` : ''}
                      {b.trackingCode ? ` · کد پیگیری: ${toPersianDigits(b.trackingCode)}` : ''}
                    </p>
                  )}
                  <p className="text-[#14635C] dark:text-[#78C6B7] font-semibold">
                    وضعیت: {b.status}
                  </p>
                </div>
                {b.status !== 'لغو شده' && (
                  <button
                    type="button"
                    onClick={() => onCancelBooking(b.id)}
                    className="self-start sm:self-center text-xs font-semibold text-[#B84237] px-3 py-1.5 rounded-lg hover:bg-[#FCECE9] dark:hover:bg-[#311F1C] cursor-pointer"
                  >
                    لغو درخواست
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Full Expert Modal (Resume / Ratings & Reviews / Booking & Payment / Direct Chat) */}
      {activePsy && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setActivePsy(null)}
        >
          <div
            className="w-full sm:max-w-2xl max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[var(--surface)] border border-[var(--border)] p-5 sm:p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-[var(--border)]">
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-[var(--ink)] flex items-center gap-1.5">
                  <span>{activePsy.name}</span>
                  <BadgeCheck className="h-4.5 w-4.5 text-[#14635C] dark:text-[#78C6B7]" />
                </h3>
                <p className="text-xs text-[var(--ink-muted)] tabular-nums">
                  {activePsy.title} · {activePsy.licenseCode} · امتیاز{' '}
                  {toPersianDigits(getLiveRating(activePsy).avg)} از ۵ (
                  {toPersianDigits(getLiveRating(activePsy).count)} نظر)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActivePsy(null)}
                aria-label="بستن"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F2EBE0] dark:bg-[#202D2A] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Modal Tabs */}
            <div className="grid grid-cols-4 gap-1.5 p-1 rounded-xl bg-[#F2EBE0] dark:bg-[#202D2A]">
              {(
                [
                  {id: 'resume', label: 'رزومه'},
                  {id: 'reviews', label: 'نظرات'},
                  {id: 'chat', label: 'پیام'},
                  {id: 'book', label: 'رزرو و تعرفه'},
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setModalTab(t.id)}
                  className={`min-h-[38px] rounded-lg text-xs font-bold cursor-pointer transition-colors whitespace-nowrap ${
                    modalTab === t.id
                      ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                      : 'text-[var(--ink-secondary)]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Tab 1: Full CV / Resume */}
            {modalTab === 'resume' && (
              <div className="space-y-4">
                <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">
                  {activePsy.bio}
                </p>
                <div className="grid grid-cols-3 gap-2.5 text-center tabular-nums">
                  <div className="rounded-2xl bg-[#F2EBE0]/60 dark:bg-[#202D2A] p-3">
                    <p className="text-lg font-bold text-[#14635C] dark:text-[#78C6B7]">
                      {toPersianDigits(activePsy.experienceYears)} سال
                    </p>
                    <p className="text-[11px] text-[var(--ink-muted)]">سابقه کار</p>
                  </div>
                  <div className="rounded-2xl bg-[#F2EBE0]/60 dark:bg-[#202D2A] p-3">
                    <p className="text-lg font-bold text-[#9E6A1C] dark:text-[#E3BE7A]">
                      {toPersianDigits(getLiveRating(activePsy).avg)}
                    </p>
                    <p className="text-[11px] text-[var(--ink-muted)]">امتیاز مراجعین</p>
                  </div>
                  <div className="rounded-2xl bg-[#F2EBE0]/60 dark:bg-[#202D2A] p-3">
                    <p className="text-lg font-bold text-[var(--ink)]">
                      {toPersianDigits(activePsy.completedSessions || 0)}
                    </p>
                    <p className="text-[11px] text-[var(--ink-muted)]">جلسه موفق</p>
                  </div>
                </div>

                {activePsy.education && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-bold text-[#14635C] dark:text-[#78C6B7] flex items-center gap-1.5">
                      <GraduationCap className="h-4 w-4" />
                      <span>تحصیلات و مدارک</span>
                    </h4>
                    <ul className="space-y-1.5 text-xs sm:text-sm text-[var(--ink-secondary)]">
                      {activePsy.education.map((ed, i) => (
                        <li key={i} className="p-2.5 rounded-xl bg-[#F2EBE0]/45 dark:bg-[#202D2A]">
                          {ed}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {activePsy.workHistory && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-bold text-[#9E6A1C] dark:text-[#E3BE7A] flex items-center gap-1.5">
                      <Briefcase className="h-4 w-4" />
                      <span>سوابق حرفه‌ای</span>
                    </h4>
                    <ul className="space-y-1.5 text-xs sm:text-sm text-[var(--ink-secondary)]">
                      {activePsy.workHistory.map((wh, i) => (
                        <li key={i} className="p-2.5 rounded-xl bg-[#F2EBE0]/45 dark:bg-[#202D2A]">
                          {wh}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {activePsy.approaches && (
                  <div className="space-y-1.5">
                    <h4 className="text-xs font-bold text-[var(--ink)] flex items-center gap-1.5">
                      <Award className="h-4 w-4 text-[#14635C] dark:text-[#78C6B7]" />
                      <span>رویکردهای درمانی</span>
                    </h4>
                    <p className="text-xs sm:text-sm text-[var(--ink-secondary)]">
                      {activePsy.approaches.join(' · ')}
                      {activePsy.languages ? ` · زبان: ${activePsy.languages.join('، ')}` : ''}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Tab 2: Ratings & Reviews + Submit New Review */}
            {modalTab === 'reviews' && (
              <div className="space-y-5">
                <div className="rounded-2xl bg-[#FBF2E1] dark:bg-[#2B2316] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs text-[#7A541B] dark:text-[#D5BC8C]">میانگین امتیاز مراجعین</p>
                    <p className="text-2xl font-bold text-[#5C3D0E] dark:text-[#F6E3BE] tabular-nums inline-flex items-center gap-1.5">
                      <Star className="h-5 w-5 fill-[#E3A93A] text-[#E3A93A]" />
                      <span>{toPersianDigits(getLiveRating(activePsy).avg)} از ۵</span>
                    </p>
                  </div>
                  <p className="text-xs text-[#7A541B] dark:text-[#D5BC8C] tabular-nums">
                    بر اساس {toPersianDigits(getLiveRating(activePsy).count)} دیدگاه ثبت‌شده
                  </p>
                </div>

                {/* Add Review Form */}
                <div className="rounded-2xl border border-[var(--border)] p-4 space-y-3">
                  <h4 className="text-xs font-bold text-[var(--ink)]">ثبت امتیاز و نظر شما</h4>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setNewRating(star)}
                        aria-label={`امتیاز ${toPersianDigits(star)}`}
                        className="p-1 cursor-pointer"
                      >
                        <Star
                          className={`h-6 w-6 ${
                            star <= newRating
                              ? 'fill-[#E3A93A] text-[#E3A93A]'
                              : 'text-[#C8C0B2] dark:text-[#3A4A46]'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={newAuthor}
                      onChange={(e) => setNewAuthor(e.target.value)}
                      placeholder="نام یا حروف اول (اختیاری)"
                      className="min-h-[40px] rounded-xl border border-[var(--border)] bg-[#FAF6F0] dark:bg-[#101716] px-3 text-xs"
                    />
                    <input
                      type="text"
                      value={newTopic}
                      onChange={(e) => setNewTopic(e.target.value)}
                      placeholder="موضوع جلسه (مثل اضطراب)"
                      className="min-h-[40px] rounded-xl border border-[var(--border)] bg-[#FAF6F0] dark:bg-[#101716] px-3 text-xs"
                    />
                  </div>
                  <textarea
                    rows={2}
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    placeholder="تجربه‌ات را کوتاه و واقعی بنویس..."
                    className="w-full rounded-xl border border-[var(--border)] bg-[#FAF6F0] dark:bg-[#101716] p-3 text-xs"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={handleSubmitReview}
                      disabled={!newComment.trim()}
                      className="min-h-[40px] px-5 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-xs font-bold cursor-pointer disabled:opacity-45"
                    >
                      ثبت دیدگاه
                    </button>
                    {reviewSaved && (
                      <span className="text-xs font-semibold text-[#14635C] dark:text-[#78C6B7]">
                        دیدگاه شما ذخیره شد.
                      </span>
                    )}
                  </div>
                </div>

                {/* Reviews List */}
                <div className="space-y-2.5">
                  {getCombinedReviews(activePsy).map((rev) => (
                    <div
                      key={rev.id}
                      className="p-4 rounded-2xl bg-[#F2EBE0]/55 dark:bg-[#202D2A] space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-[var(--ink)]">
                          {rev.author} · {rev.topic}
                        </span>
                        <span className="inline-flex items-center gap-0.5 text-[#9E6A1C] dark:text-[#E3BE7A] tabular-nums">
                          <Star className="h-3.5 w-3.5 fill-[#E3A93A] text-[#E3A93A]" />
                          {toPersianDigits(rev.rating)}
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-[var(--ink-secondary)] leading-relaxed">
                        {rev.comment}
                      </p>
                      <p className="text-[11px] text-[var(--ink-muted)]">{rev.date}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Tab 3: Direct Message before booking */}
            {modalTab === 'chat' && (
              <div className="space-y-3">
                <p className="text-xs text-[var(--ink-muted)] flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5" />
                  <span>{activePsy.responseTime || 'پاسخ‌گویی کوتاه'}</span>
                </p>
                <div className="min-h-[200px] max-h-[300px] overflow-y-auto rounded-2xl bg-[#FAF6F0] dark:bg-[#101716] border border-[var(--border)] p-4 space-y-2.5">
                  {(messagesMap[activePsy.id] || []).length === 0 ? (
                    <p className="text-xs text-[var(--ink-muted)] text-center py-10">
                      قبل از رزرو، اگر درباره هزینه، شیوه جلسات یا تخصص سؤال داری همین‌جا بپرس.
                    </p>
                  ) : (
                    (messagesMap[activePsy.id] || []).map((m) => (
                      <div
                        key={m.id}
                        className={`flex ${m.sender === 'user' ? 'justify-start' : 'justify-end'}`}
                      >
                        <div
                          className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                            m.sender === 'user'
                              ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                              : 'bg-[#F2EBE0] dark:bg-[#202D2A] text-[var(--ink)]'
                          }`}
                        >
                          {m.text}
                        </div>
                      </div>
                    ))
                  )}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={chatDraft}
                    onChange={(e) => setChatDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSendMessage();
                    }}
                    placeholder="سؤال کوتاهت را بنویس..."
                    className="flex-1 min-h-[44px] rounded-xl border border-[var(--border)] bg-[#FAF6F0] dark:bg-[#101716] px-3.5 text-sm"
                  />
                  <button
                    type="button"
                    onClick={handleSendMessage}
                    disabled={!chatDraft.trim()}
                    aria-label="ارسال پیام"
                    className="min-h-[44px] px-4 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] cursor-pointer disabled:opacity-45"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Tab 4: Packages, Scheduling & Paid Session Flow */}
            {modalTab === 'book' && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <p className="text-xs font-bold text-[var(--ink)]">۱. انتخاب پکیج و تعرفه</p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {(activePsy.packages || []).map((pkg) => {
                      const active = selectedPkgId === pkg.id;
                      return (
                        <button
                          key={pkg.id}
                          type="button"
                          onClick={() => setSelectedPkgId(pkg.id)}
                          className={`p-3 rounded-2xl border text-right cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#E2F1EE] dark:bg-[#1B332E] border-[#14635C] dark:border-[#78C6B7]'
                              : 'bg-[#FAF6F0] dark:bg-[#101716] border-[var(--border)]'
                          }`}
                        >
                          <p className="text-xs font-bold text-[var(--ink)]">{pkg.title}</p>
                          <p className="text-[11px] text-[var(--ink-muted)] mt-0.5 tabular-nums">
                            {toPersianDigits(pkg.sessions)} جلسه · {toPersianDigits(pkg.durationMinutes)} دقیقه
                          </p>
                          <p className="text-xs font-bold text-[#14635C] dark:text-[#78C6B7] mt-1.5 tabular-nums">
                            {pkg.priceLabel}
                          </p>
                          {pkg.note && (
                            <p className="text-[10px] text-[#9E6A1C] dark:text-[#E3BE7A] mt-0.5">
                              {pkg.note}
                            </p>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-bold text-[var(--ink)] flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5" />
                    <span>۲. انتخاب زمان آزاد</span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {activePsy.availableSlots.map((sl) => (
                      <button
                        key={sl}
                        type="button"
                        onClick={() => setBookingSlot(sl)}
                        className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold cursor-pointer tabular-nums ${
                          bookingSlot === sl
                            ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                            : 'bg-[#F2EBE0] dark:bg-[#202D2A] text-[var(--ink-secondary)]'
                        }`}
                      >
                        {sl}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-bold text-[var(--ink)]">۳. روش برگزاری جلسه</p>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        {id: 'تصویری', icon: Video},
                        {id: 'صوتی', icon: Phone},
                        {id: 'متنی', icon: MessageSquare},
                      ] as const
                    ).map((m) => {
                      const Icon = m.icon;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setBookingMode(m.id)}
                          className={`min-h-[42px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                            bookingMode === m.id
                              ? 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716]'
                              : 'bg-[#F2EBE0] dark:bg-[#202D2A] text-[var(--ink-secondary)]'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          <span>{m.id}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[#FAF6F0]/75 dark:bg-[#141D1B] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[var(--ink)]">
                      ۴. اطلاعات تماس و اطلاع‌رسانی پس از پرداخت
                    </p>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-lg whitespace-nowrap ${
                        eitaaProfile.inEitaa && eitaaProfile.fullName
                          ? 'bg-[#E3EFEB] dark:bg-[#19302B] text-[#14534A] dark:text-[#75C2B2]'
                          : 'bg-[#F2EBE0] dark:bg-[#222B29] text-[var(--ink-muted)]'
                      }`}
                    >
                      {eitaaProfile.inEitaa && eitaaProfile.fullName
                        ? `دریافت‌شده از ایتا${eitaaProfile.id ? ` · ${toPersianDigits(eitaaProfile.id)}` : ''}`
                        : 'ورود دستی اطلاعات'}
                    </span>
                  </div>

                  {!eitaaProfile.inEitaa && (
                    <p className="text-[11px] text-[var(--ink-muted)] leading-relaxed">
                      چون خارج از مینی‌اپ ایتا هستی، اطلاعات کاربری به‌صورت خودکار دریافت نشد؛ لطفاً نام و شماره موبایلت را دستی وارد کن.
                    </p>
                  )}

                  {eitaaProfile.inEitaa && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#E9F2EE]/80 dark:bg-[#162623] px-3 py-2 text-[11px]">
                      <span className="text-[#14534A] dark:text-[#78C6B7]">
                        {eitaaProfile.fullName
                          ? `نام از ایتا دریافت شد: ${eitaaProfile.fullName}`
                          : 'در حال استفاده در ایتا هستی؛ در صورت نیاز دستی تکمیل کن.'}
                      </span>
                      {!customerMobile && (
                        <button
                          type="button"
                          onClick={handleRequestEitaaPhone}
                          className="font-bold text-[#14534A] dark:text-[#78C6B7] underline underline-offset-4 cursor-pointer whitespace-nowrap"
                        >
                          دریافت شماره از ایتا
                        </button>
                      )}
                    </div>
                  )}

                  {eitaaContactStatus && (
                    <p className="text-[11px] text-[#7A541B] dark:text-[#E0B972]">{eitaaContactStatus}</p>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="نام و نام خانوادگی *"
                      className="w-full min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm"
                    />
                    <input
                      type="tel"
                      inputMode="numeric"
                      dir="ltr"
                      value={customerMobile}
                      onChange={(e) => setCustomerMobile(normalizeIranMobile(e.target.value))}
                      placeholder="09123456789"
                      className="w-full min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm text-center tabular-nums"
                    />
                  </div>
                  <input
                    type="text"
                    value={bookingNote}
                    onChange={(e) => setBookingNote(e.target.value)}
                    placeholder="موضوع کوتاه جلسه (اختیاری)"
                    className="w-full min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-xs">
                    <label className="flex items-center gap-2 cursor-pointer text-[var(--ink)]">
                      <input
                        type="checkbox"
                        checked={notifyEitaa}
                        onChange={(e) => setNotifyEitaa(e.target.checked)}
                        className="h-4 w-4 accent-[#14635C]"
                      />
                      <span>اطلاع در ایتا</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer text-[var(--ink)]">
                      <input
                        type="checkbox"
                        checked={notifySms}
                        onChange={(e) => setNotifySms(e.target.checked)}
                        className="h-4 w-4 accent-[#14635C]"
                      />
                      <span>پیامک تأیید</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer text-[var(--ink)]">
                      <input
                        type="checkbox"
                        checked={notifyBrowser}
                        onChange={(e) => setNotifyBrowser(e.target.checked)}
                        className="h-4 w-4 accent-[#14635C]"
                      />
                      <span>آلرت و اعلان</span>
                    </label>
                  </div>
                </div>

                <div className="rounded-2xl bg-[#FBF2E1] dark:bg-[#2B2316] p-3.5 text-xs text-[#7A541B] dark:text-[#D5BC8C] flex items-start gap-2">
                  <CreditCard className="h-4 w-4 shrink-0 mt-0.5" />
                  <p className="leading-relaxed">
                    مبلغ انتخاب‌شده:{' '}
                    <strong className="tabular-nums">{formatToman(activeAmountToman)}</strong> · با زدن دکمه زیر مستقیماً به{' '}
                    <strong>درگاه رسمی زرین‌پال</strong> متصل می‌شوی و پس از پرداخت، رسید در ایتا، آلرت و پیامک اطلاع‌رسانی می‌شود.
                  </p>
                </div>

                {bookingError && (
                  <p className="text-xs font-semibold text-[#B84237] dark:text-[#E8A095]">
                    {bookingError}
                  </p>
                )}

                <button
                  type="button"
                  onClick={handleConfirmBooking}
                  disabled={!bookingSlot}
                  className="w-full min-h-[48px] rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-sm font-bold cursor-pointer disabled:opacity-45"
                >
                  اتصال مستقیم به درگاه زرین‌پال
                </button>

                {bookingDoneMsg && (
                  <p className="text-xs font-semibold text-[#14635C] dark:text-[#78C6B7] text-center">
                    {bookingDoneMsg}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {activePsy && (
        <IranianSandboxGateway
          open={gatewayOpen}
          psychologistName={activePsy.name}
          packageTitle={activeSelectedPkg?.title || 'یک جلسه کامل'}
          slot={bookingSlot}
          mode={bookingMode}
          amountToman={activeAmountToman}
          itemKind="booking"
          customerMobile={customerMobile}
          notificationChannels={{
            inAppAlert: true,
            eitaa: notifyEitaa,
            sms: notifySms,
            browser: notifyBrowser,
          }}
          onBeforeRedirect={(authority, orderId) =>
            savePendingZarinpalOrder({
              authority,
              orderId,
              kind: 'booking',
              amountToman: activeAmountToman,
              mobile: customerMobile,
              booking: {
                psychologistId: activePsy.id,
                psychologistName: activePsy.name,
                specialty: activePsy.specialty,
                slot: bookingSlot,
                mode: bookingMode,
                packageTitle: activeSelectedPkg?.title || 'یک جلسه کامل',
                feeLabel: activeSelectedPkg?.priceLabel || activePsy.feeLabel,
                note: bookingNote.trim(),
              },
            })
          }
          onClose={() => setGatewayOpen(false)}
          onResult={handleGatewayResult}
        />
      )}
    </div>
  );
}
