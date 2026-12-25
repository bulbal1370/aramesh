import {
  maskIranMobile,
  recordNotificationLog,
  type NotificationDispatchLog,
} from './adminStore';
import {
  getEitaaWebApp,
  shareInEitaa,
  showNativePopup,
} from './eitaaSdk';

export interface NotificationChannelsChoice {
  inAppAlert: boolean;
  eitaa: boolean;
  sms: boolean;
  browser: boolean;
}

export interface ChannelResultItem {
  key: 'inAppAlert' | 'eitaa' | 'sms' | 'browser';
  label: string;
  status: 'sent' | 'simulated' | 'not_configured' | 'invalid_mobile' | 'failed' | 'skipped' | 'unavailable' | 'denied';
  detail: string;
}

export interface DispatchOutcome {
  log: NotificationDispatchLog;
  items: ChannelResultItem[];
}

export async function dispatchPaymentNotifications(params: {
  title: string;
  message: string;
  trackingCode: string;
  mobile?: string;
  channels: NotificationChannelsChoice;
}): Promise<DispatchOutcome> {
  const {title, message, trackingCode, mobile, channels} = params;
  const wa = getEitaaWebApp();
  const initData = wa?.initData || '';

  // 1. Server-side dispatch (Eitaa Bot API + Kavenegar SMS)
  let eitaaStatus: ChannelResultItem['status'] = channels.eitaa ? 'simulated' : 'skipped';
  let eitaaDetail = channels.eitaa
    ? 'آماده ارسال با دکمه اشتراک در ایتا'
    : 'توسط کاربر غیرفعال شده است';
  let smsStatus: ChannelResultItem['status'] = channels.sms ? 'simulated' : 'skipped';
  let smsDetail = channels.sms
    ? 'در حال آماده‌سازی پیامک آزمایشی'
    : 'توسط کاربر غیرفعال شده است';

  if (channels.eitaa || channels.sms) {
    try {
      const res = await fetch('/api/notifications/dispatch', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          message,
          mobile: mobile || '',
          initData,
          channels: {eitaa: channels.eitaa, sms: channels.sms},
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        channels?: {
          eitaa?: {status?: ChannelResultItem['status']; detail?: string};
          sms?: {status?: ChannelResultItem['status']; detail?: string};
        };
      } | null;
      if (data?.channels?.eitaa && channels.eitaa) {
        eitaaStatus = data.channels.eitaa.status || 'simulated';
        eitaaDetail = data.channels.eitaa.detail || eitaaDetail;
      }
      if (data?.channels?.sms && channels.sms) {
        smsStatus = data.channels.sms.status || 'simulated';
        smsDetail = data.channels.sms.detail || smsDetail;
      }
    } catch {
      if (channels.eitaa) {
        eitaaStatus = 'failed';
        eitaaDetail = 'ارتباط با سرور برای ارسال پیام ایتا برقرار نشد.';
      }
      if (channels.sms) {
        smsStatus = 'failed';
        smsDetail = 'ارتباط با سرور برای ارسال پیامک برقرار نشد.';
      }
    }
  }

  // 2. Native Eitaa Popup / Alert (when running inside Eitaa Mini App)
  const popupShown = showNativePopup({
    title,
    message: message.slice(0, 250),
    buttons: [{id: 'ok', type: 'ok', text: 'متوجه شدم'}],
  });

  // 3. Browser Web Notification (optional, non-blocking)
  let browserStatus: 'sent' | 'unavailable' | 'denied' = 'unavailable';
  let browserDetail = 'مرورگر از اعلان دسکتاپ/موبایل پشتیبانی نمی‌کند.';
  if (channels.browser && typeof window !== 'undefined' && 'Notification' in window) {
    try {
      let perm = Notification.permission;
      if (perm === 'default') {
        perm = await Notification.requestPermission();
      }
      if (perm === 'granted') {
        new Notification(title, {body: message.slice(0, 180)});
        browserStatus = 'sent';
        browserDetail = 'اعلان مرورگر نمایش داده شد.';
      } else {
        browserStatus = 'denied';
        browserDetail = 'مجوز اعلان در مرورگر فعال نیست.';
      }
    } catch {
      browserStatus = 'unavailable';
    }
  } else if (!channels.browser) {
    browserDetail = 'اعلان مرورگر انتخاب نشده است.';
  }

  const log = recordNotificationLog({
    title,
    message,
    trackingCode,
    mobileMasked: maskIranMobile(mobile) || undefined,
    channels: {
      inAppAlert: 'sent',
      eitaa:
        eitaaStatus === 'sent' ||
        eitaaStatus === 'simulated' ||
        eitaaStatus === 'not_configured' ||
        eitaaStatus === 'failed' ||
        eitaaStatus === 'skipped'
          ? eitaaStatus
          : 'simulated',
      sms:
        smsStatus === 'sent' ||
        smsStatus === 'simulated' ||
        smsStatus === 'invalid_mobile' ||
        smsStatus === 'not_configured' ||
        smsStatus === 'failed' ||
        smsStatus === 'skipped'
          ? smsStatus
          : 'simulated',
      browser: browserStatus,
    },
  });

  const items: ChannelResultItem[] = [
    {
      key: 'inAppAlert',
      label: popupShown ? 'آلرت داخل ایتا و برنامه' : 'آلرت داخل برنامه',
      status: 'sent',
      detail: popupShown
        ? 'پاپ‌آپ رسمی ایتا و اعلان داخلی برنامه نمایش داده شد.'
        : 'رسید در اعلان داخل برنامه و بخش رزروها ثبت شد.',
    },
    {
      key: 'eitaa',
      label: 'پیام در ایتا',
      status: eitaaStatus,
      detail: eitaaDetail,
    },
    {
      key: 'sms',
      label: 'پیامک (SMS)',
      status: smsStatus,
      detail: smsDetail,
    },
    {
      key: 'browser',
      label: 'اعلان مرورگر / گوشی',
      status: browserStatus,
      detail: browserDetail,
    },
  ];

  return {log, items};
}

export function shareReceiptInEitaa(text: string): boolean {
  return Boolean(shareInEitaa(text));
}
