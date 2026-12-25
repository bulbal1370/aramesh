import {useEffect, useState} from 'react';
import {
  AlertCircle,
  Bell,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  RefreshCw,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import {formatRial, formatToman} from '../lib/adminStore';
import {
  dispatchPaymentNotifications,
  shareReceiptInEitaa,
  type ChannelResultItem,
  type NotificationChannelsChoice,
} from '../lib/notificationService';
import {toPersianDigits} from '../lib/storage';
import type {SandboxGatewayId} from '../types';

export interface SandboxPaymentResult {
  status: 'success' | 'failed' | 'cancelled';
  gateway: SandboxGatewayId;
  gatewayLabel: string;
  trackingCode: string;
  authority: string;
  orderId?: string;
  cardPan?: string;
  mode?: 'zarinpal-sandbox' | 'zarinpal-production';
  amountToman: number;
  notificationItems?: ChannelResultItem[];
}

interface IranianSandboxGatewayProps {
  open: boolean;
  psychologistName: string;
  packageTitle: string;
  slot: string;
  mode: string;
  amountToman: number;
  itemKind?: 'booking' | 'companion';
  customerMobile?: string;
  merchantSubtitle?: string;
  detailRowLabel?: string;
  returnButtonLabel?: string;
  successTitle?: string;
  successDescription?: string;
  notificationChannels?: NotificationChannelsChoice;
  onBeforeRedirect?: (authority: string, orderId: string) => void;
  onClose: () => void;
  onResult: (result: SandboxPaymentResult) => void;
}

type Stage = 'requesting' | 'ready' | 'checking' | 'success' | 'failed' | 'cancelled' | 'error';

interface ZarinpalSession {
  authority: string;
  orderId: string;
  paymentUrl: string;
  gatewayLabel: string;
  mode: 'zarinpal-sandbox' | 'zarinpal-production';
}

export function IranianSandboxGateway({
  open,
  psychologistName,
  packageTitle,
  slot,
  mode,
  amountToman,
  itemKind = 'booking',
  customerMobile,
  merchantSubtitle = 'آرامش · مرکز مشاوره و سلامت روان',
  detailRowLabel = 'زمان و نوع جلسه',
  returnButtonLabel = 'بازگشت',
  successTitle = 'پرداخت در زرین‌پال تأیید شد',
  successDescription = 'رسید رسمی از سرور زرین‌پال دریافت و ثبت شد.',
  notificationChannels = {inAppAlert: true, eitaa: true, sms: true, browser: true},
  onBeforeRedirect,
  onClose,
  onResult,
}: IranianSandboxGatewayProps) {
  const [stage, setStage] = useState<Stage>('requesting');
  const [session, setSession] = useState<ZarinpalSession | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [checkNote, setCheckNote] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [lastResult, setLastResult] = useState<SandboxPaymentResult | null>(null);
  const [notifItems, setNotifItems] = useState<ChannelResultItem[]>([]);
  const [receiptText, setReceiptText] = useState('');
  const [shareToast, setShareToast] = useState<string | null>(null);

  const finalizeVerifiedPayment = async (payload: {
    status: 'success' | 'failed' | 'cancelled';
    authority: string;
    orderId: string;
    gatewayLabel: string;
    mode: 'zarinpal-sandbox' | 'zarinpal-production';
    trackingCode: string;
    cardPan?: string;
  }) => {
    const receipt = [
      `آرامش — رسید رسمی پرداخت زرین‌پال`,
      `بابت: ${psychologistName} · ${packageTitle}`,
      `${detailRowLabel}: ${slot} · ${mode}`,
      `مبلغ: ${formatToman(amountToman)}`,
      `درگاه: ${payload.gatewayLabel}`,
      ...(payload.trackingCode ? [`کد پیگیری (RefID): ${toPersianDigits(payload.trackingCode)}`] : []),
      ...(payload.cardPan ? [`کارت پرداخت‌کننده: ${payload.cardPan}`] : []),
      `شناسه سفارش: ${payload.orderId}`,
    ].join('\n');
    setReceiptText(receipt);

    let items: ChannelResultItem[] = [];
    if (payload.status === 'success') {
      const dispatch = await dispatchPaymentNotifications({
        title: 'پرداخت زرین‌پال تأیید شد',
        message: receipt,
        trackingCode: payload.trackingCode,
        mobile: customerMobile,
        channels: notificationChannels,
      });
      items = dispatch.items;
      setNotifItems(items);
    }

    const result: SandboxPaymentResult = {
      status: payload.status,
      gateway: 'zarinpal',
      gatewayLabel: payload.gatewayLabel,
      trackingCode: payload.trackingCode,
      authority: payload.authority,
      orderId: payload.orderId,
      cardPan: payload.cardPan,
      mode: payload.mode,
      amountToman,
      notificationItems: items,
    };
    setLastResult(result);
    setStage(payload.status);
    onResult(result);
  };

  const requestGatewaySession = async () => {
    setStage('requesting');
    setErrorMsg(null);
    setCheckNote(null);
    setSession(null);
    try {
      const res = await fetch('/api/payments/request', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          amountToman,
          description: `${psychologistName} - ${packageTitle}`,
          itemTitle: packageTitle,
          itemKind,
          mobile: customerMobile || '',
          callbackOrigin: window.location.origin,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        authority?: string;
        orderId?: string;
        paymentUrl?: string;
        gatewayLabel?: string;
        mode?: 'zarinpal-sandbox' | 'zarinpal-production';
        error?: string;
      } | null;

      if (!res.ok || !data?.ok || !data.authority || !data.paymentUrl) {
        throw new Error(data?.error || 'درگاه زرین‌پال شناسه پرداخت برنگرداند.');
      }

      const newSession: ZarinpalSession = {
        authority: data.authority,
        orderId: data.orderId || '',
        paymentUrl: data.paymentUrl,
        gatewayLabel: data.gatewayLabel || 'درگاه آزمایشی زرین‌پال',
        mode: data.mode || 'zarinpal-sandbox',
      };
      setSession(newSession);
      onBeforeRedirect?.(newSession.authority, newSession.orderId);
      setStage('ready');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ارتباط با درگاه زرین‌پال برقرار نشد.');
      setStage('error');
    }
  };

  const checkPaymentStatus = async (forceVerify = false) => {
    if (!session?.authority) return;
    if (forceVerify) {
      setStage('checking');
      setCheckNote(null);
    }
    try {
      const res = await fetch(
        `/api/payments/check/${encodeURIComponent(session.authority)}${forceVerify ? '?verify=1' : ''}`,
      );
      const data = (await res.json().catch(() => null)) as {
        status?: 'pending' | 'success' | 'failed' | 'cancelled';
        trackingCode?: string;
        cardPan?: string;
        gatewayLabel?: string;
        mode?: 'zarinpal-sandbox' | 'zarinpal-production';
        error?: string;
      } | null;

      if (!data?.status) {
        if (forceVerify) {
          setCheckNote('پاسخی از سرور دریافت نشد؛ دوباره امتحان کن.');
          setStage('ready');
        }
        return;
      }

      if (data.status === 'success' || data.status === 'failed' || data.status === 'cancelled') {
        await finalizeVerifiedPayment({
          status: data.status,
          authority: session.authority,
          orderId: session.orderId,
          gatewayLabel: data.gatewayLabel || session.gatewayLabel,
          mode: data.mode || session.mode,
          trackingCode: data.trackingCode || '',
          cardPan: data.cardPan,
        });
        return;
      }

      if (forceVerify) {
        setCheckNote(
          data.error || 'پرداخت هنوز در صفحه زرین‌پال تکمیل نشده است. پس از پرداخت روی دکمه زیر بزن.',
        );
        setStage('ready');
      }
    } catch {
      if (forceVerify) {
        setCheckNote('ارتباط برای استعلام پرداخت برقرار نشد.');
        setStage('ready');
      }
    }
  };

  const handleCancelPayment = async () => {
    if (session?.authority) {
      try {
        await fetch('/api/payments/verify', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({authority: session.authority, outcome: 'CANCEL'}),
        });
      } catch {
        // ignore network errors on cancel
      }
    }
    onClose();
  };

  useEffect(() => {
    if (!open) return;
    setLastResult(null);
    setNotifItems([]);
    setReceiptText('');
    setShareToast(null);
    setCopiedLink(false);
    void requestGatewaySession();
  }, [open]);

  // Poll automatically while user completes payment on sandbox.zarinpal.com / payment.zarinpal.com
  useEffect(() => {
    if (!open || stage !== 'ready' || !session?.authority) return;
    const id = window.setInterval(() => {
      void checkPaymentStatus(false);
    }, 3000);
    return () => window.clearInterval(id);
  }, [open, stage, session?.authority]);

  if (!open) return null;

  const handleCopyUrl = () => {
    if (!session?.paymentUrl) return;
    navigator.clipboard?.writeText(session.paymentUrl);
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleShareEitaa = () => {
    if (!receiptText) return;
    const ok = shareReceiptInEitaa(receiptText);
    setShareToast(ok ? 'متن رسید برای ارسال در ایتا آماده/کپی شد.' : 'متن رسید آماده است.');
    window.setTimeout(() => setShareToast(null), 3000);
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[var(--surface)] border border-[var(--border)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Real Gateway Header */}
        <div className="px-5 py-4 bg-[#E9F2EE] dark:bg-[#162623] border-b border-[var(--border)] flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[#14635C] dark:text-[#78C6B7]">
              <ShieldCheck className="h-5 w-5 shrink-0" />
              <h3 className="text-base font-bold">
                {session?.gatewayLabel || 'اتصال مستقیم به درگاه زرین‌پال'}
              </h3>
            </div>
            <p className="text-xs text-[#4F615D] dark:text-[#9DB2AC] leading-relaxed">
              {session?.mode === 'zarinpal-production'
                ? 'اتصال مستقیم به درگاه رسمی زرین‌پال (payment.zarinpal.com).'
                : 'اتصال مستقیم به درگاه رسمی آزمایشی زرین‌پال (sandbox.zarinpal.com) — بدون فرم ساختگی.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="h-9 w-9 shrink-0 rounded-xl bg-white/75 dark:bg-black/25 flex items-center justify-center text-[var(--ink)] cursor-pointer"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Order Summary */}
          <div className="rounded-2xl bg-[#FAF6F0] dark:bg-[#141D1B] border border-[var(--border)] p-4 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--ink-muted)]">پذیرنده</span>
              <span className="font-bold text-[var(--ink)]">{merchantSubtitle}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--ink-muted)]">بابت</span>
              <span className="font-semibold text-[var(--ink)] text-left">
                {psychologistName} · {packageTitle}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--ink-muted)]">{detailRowLabel}</span>
              <span className="font-semibold text-[var(--ink)] tabular-nums">
                {slot} · {mode}
              </span>
            </div>
            {session?.authority && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--ink-muted)]">کد Authority زرین‌پال</span>
                <span dir="ltr" className="font-semibold text-[var(--ink)] text-[11px] truncate max-w-[200px]">
                  {session.authority}
                </span>
              </div>
            )}
            <div className="pt-2.5 border-t border-[var(--border)] flex items-baseline justify-between gap-2">
              <span className="text-[var(--ink-muted)]">مبلغ قابل پرداخت</span>
              <div className="text-left tabular-nums">
                <p className="text-base font-bold text-[#14635C] dark:text-[#78C6B7]">
                  {formatToman(amountToman)}
                </p>
                <p className="text-[11px] text-[var(--ink-muted)]">{formatRial(amountToman)}</p>
              </div>
            </div>
          </div>

          {stage === 'requesting' && (
            <div className="py-10 text-center space-y-3">
              <RefreshCw className="h-8 w-8 mx-auto text-[#14635C] dark:text-[#78C6B7] animate-spin" />
              <p className="text-sm font-bold text-[var(--ink)]">
                در حال دریافت شناسه پرداخت واقعی از زرین‌پال...
              </p>
            </div>
          )}

          {stage === 'error' && (
            <div className="space-y-4 py-4 text-center">
              <AlertCircle className="h-11 w-11 mx-auto text-[#B84237] dark:text-[#E8A095]" />
              <p className="text-sm font-bold text-[var(--ink)]">اتصال به درگاه زرین‌پال انجام نشد</p>
              <p className="text-xs text-[var(--ink-muted)] leading-relaxed">{errorMsg}</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => void requestGatewaySession()}
                  className="min-h-[46px] rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-xs font-bold cursor-pointer"
                >
                  تلاش دوباره
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[46px] rounded-xl border border-[var(--border)] text-xs font-semibold cursor-pointer"
                >
                  بستن
                </button>
              </div>
            </div>
          )}

          {(stage === 'ready' || stage === 'checking') && session && (
            <div className="space-y-3.5">
              <div className="rounded-2xl bg-[#FBF2E1] dark:bg-[#2B2316] p-3.5 text-xs text-[#7A541B] dark:text-[#D5BC8C] leading-relaxed">
                روی دکمه زیر بزن تا وارد صفحه رسمی{' '}
                <strong>{session.mode === 'zarinpal-production' ? 'زرین‌پال' : 'سندباکس زرین‌پال'}</strong>{' '}
                شوی. پس از انجام پرداخت در سایت زرین‌پال، نتیجه به‌صورت خودکار اینجا تأیید و ثبت می‌شود.
              </div>

              <a
                href={session.paymentUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[50px] rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-sm font-bold flex items-center justify-center gap-2 hover:opacity-95"
              >
                <ExternalLink className="h-4 w-4" />
                <span>رفتن به صفحه رسمی پرداخت زرین‌پال</span>
              </a>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => void checkPaymentStatus(true)}
                  disabled={stage === 'checking'}
                  className="min-h-[44px] rounded-xl border border-[#14635C]/45 dark:border-[#78C6B7]/45 text-[#14635C] dark:text-[#78C6B7] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-55"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${stage === 'checking' ? 'animate-spin' : ''}`} />
                  <span>{stage === 'checking' ? 'در حال استعلام...' : 'بررسی و تأیید پرداخت'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="min-h-[44px] rounded-xl border border-[var(--border)] text-[var(--ink)] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copiedLink ? <Check className="h-3.5 w-3.5 text-[#14635C]" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedLink ? 'لینک کپی شد' : 'کپی لینک درگاه'}</span>
                </button>
              </div>

              {checkNote && (
                <p className="text-xs text-[#9E6A1C] dark:text-[#E3BE7A] bg-[#FBF2E1]/70 dark:bg-[#2B2316]/70 rounded-xl px-3.5 py-2.5 leading-relaxed">
                  {checkNote}
                </p>
              )}

              <button
                type="button"
                onClick={() => void handleCancelPayment()}
                className="w-full min-h-[40px] text-xs font-semibold text-[var(--ink-muted)] hover:text-[#B84237] cursor-pointer"
              >
                انصراف و بستن
              </button>
            </div>
          )}

          {stage === 'success' && lastResult && (
            <div className="space-y-4 py-1">
              <div className="text-center space-y-2">
                <CheckCircle2 className="h-12 w-12 mx-auto text-[#14635C] dark:text-[#78C6B7]" />
                <h4 className="text-lg font-bold text-[var(--ink)]">{successTitle}</h4>
                <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
                  {successDescription}
                </p>
              </div>

              <div className="rounded-2xl bg-[#E9F2EE]/75 dark:bg-[#162623] p-4 space-y-2 text-xs tabular-nums">
                <div className="flex justify-between gap-2">
                  <span className="text-[var(--ink-muted)]">کد پیگیری رسمی (RefID)</span>
                  <span dir="ltr" className="font-bold text-[var(--ink)]">
                    {toPersianDigits(lastResult.trackingCode)}
                  </span>
                </div>
                {lastResult.cardPan && (
                  <div className="flex justify-between gap-2">
                    <span className="text-[var(--ink-muted)]">کارت پرداخت‌کننده</span>
                    <span dir="ltr" className="font-semibold text-[var(--ink)]">{lastResult.cardPan}</span>
                  </div>
                )}
                {lastResult.orderId && (
                  <div className="flex justify-between gap-2">
                    <span className="text-[var(--ink-muted)]">شماره سفارش</span>
                    <span dir="ltr" className="font-semibold text-[var(--ink)]">{lastResult.orderId}</span>
                  </div>
                )}
                <div className="flex justify-between gap-2">
                  <span className="text-[var(--ink-muted)]">مبلغ</span>
                  <span className="font-bold text-[#14635C] dark:text-[#78C6B7]">
                    {formatToman(lastResult.amountToman)}
                  </span>
                </div>
              </div>

              {notifItems.length > 0 && (
                <div className="rounded-2xl border border-[var(--border)] bg-[#FAF6F0] dark:bg-[#141D1B] p-4 space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--ink)]">
                    <Bell className="h-4 w-4 text-[#14635C] dark:text-[#78C6B7]" />
                    <span>وضعیت اطلاع‌رسانی پس از پرداخت</span>
                  </div>
                  <div className="space-y-2">
                    {notifItems.map((item) => (
                      <div key={item.key} className="text-xs flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-semibold text-[var(--ink)]">{item.label}</p>
                          <p className="text-[11px] text-[var(--ink-muted)] leading-relaxed">
                            {item.detail}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-lg whitespace-nowrap ${
                            item.status === 'sent'
                              ? 'bg-[#E3EFEB] dark:bg-[#19302B] text-[#14534A] dark:text-[#75C2B2]'
                              : item.status === 'skipped'
                              ? 'bg-[#EDEAE4] dark:bg-[#222B29] text-[var(--ink-muted)]'
                              : 'bg-[#FBF2E1] dark:bg-[#2B2316] text-[#9E6A1C] dark:text-[#E3BE7A]'
                          }`}
                        >
                          {item.status === 'sent'
                            ? 'ارسال شد'
                            : item.status === 'not_configured'
                            ? 'نیاز به تنظیم سرور'
                            : item.status === 'simulated'
                            ? 'آماده ارسال'
                            : item.status === 'invalid_mobile'
                            ? 'شماره ناقص'
                            : item.status === 'denied'
                            ? 'بدون مجوز'
                            : item.status === 'failed'
                            ? 'خطا'
                            : item.status === 'unavailable'
                            ? 'در دسترس نیست'
                            : 'غیرفعال'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {shareToast && (
                <p className="text-xs font-semibold text-[#14635C] dark:text-[#78C6B7] text-center">
                  {shareToast}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleShareEitaa}
                  className="min-h-[46px] rounded-xl border border-[#14635C]/45 dark:border-[#78C6B7]/45 text-[#14635C] dark:text-[#78C6B7] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>ارسال رسید در ایتا</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[46px] rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-xs font-bold cursor-pointer"
                >
                  {returnButtonLabel}
                </button>
              </div>
            </div>
          )}

          {(stage === 'failed' || stage === 'cancelled') && lastResult && (
            <div className="space-y-4 py-2 text-center">
              <AlertCircle className="h-11 w-11 mx-auto text-[#B84237] dark:text-[#E8A095]" />
              <h4 className="text-base font-bold text-[var(--ink)]">
                {stage === 'failed' ? 'پرداخت در زرین‌پال ناموفق بود' : 'پرداخت توسط شما لغو شد'}
              </h4>
              <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
                هیچ رزرو یا اعتباری ثبت نشد. در صورت تمایل می‌توانی دوباره به درگاه متصل شوی.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => void requestGatewaySession()}
                  className="min-h-[46px] rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-xs font-bold cursor-pointer"
                >
                  تلاش دوباره
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[46px] rounded-xl border border-[var(--border)] text-[var(--ink)] text-xs font-semibold cursor-pointer"
                >
                  بازگشت
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
