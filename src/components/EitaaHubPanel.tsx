import {useCallback, useEffect, useState} from 'react';
import {
  BellRing,
  Check,
  Compass,
  Copy,
  Download,
  ExternalLink,
  Fingerprint,
  Link2,
  Maximize2,
  Minimize2,
  Phone,
  QrCode,
  RotateCcw,
  Send,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Square,
  Vibrate,
  Volume2,
} from 'lucide-react';
import {
  buildEitaaFloatingButtonLink,
  clearEitaaEventLog,
  downloadWithEitaa,
  getEitaaWebApp,
  isInsideEitaa,
  logEitaaEvent,
  openEitaaDeepLink,
  openExternalLink,
  readEitaaClipboard,
  readEitaaEventLog,
  sendEitaaWebAppData,
  sendEitaaWelcomeMessage,
  shareInEitaa,
  showNativeAlert,
  showNativeConfirm,
  showNativePopup,
  syncEitaaChromeColors,
  triggerHaptic,
  validateInitDataOnServer,
  verifyHashOnServer,
  type EitaaEventLogItem,
  type EitaaVerifiedIdentity,
} from '../lib/eitaaSdk';
import {toPersianDigits} from '../lib/storage';

interface EitaaHubPanelProps {
  isDark: boolean;
  onShowToast: (msg: string) => void;
}

type HubSection = 'identity' | 'buttons' | 'sensors' | 'links';

export function EitaaHubPanel({isDark, onShowToast}: EitaaHubPanelProps) {
  const [section, setSection] = useState<HubSection>('identity');
  const [inside, setInside] = useState(() => isInsideEitaa());
  const [, setTick] = useState(0);
  const refresh = useCallback(() => setTick((t) => t + 1), []);

  // Server validation states
  const [serverTokenConfigured, setServerTokenConfigured] = useState<boolean | null>(null);
  const [verifiedIdentity, setVerifiedIdentity] = useState<EitaaVerifiedIdentity | null>(null);
  const [validationMsg, setValidationMsg] = useState('');
  const [verifyMsg, setVerifyMsg] = useState('');
  const [welcomeMsg, setWelcomeMsg] = useState('');

  // Permissions & home screen
  const [homeStatus, setHomeStatus] = useState('نامشخص');
  const [writeAccessStatus, setWriteAccessStatus] = useState('نامشخص');
  const [contactStatus, setContactStatus] = useState('');

  // BiometricManager state
  const [bioState, setBioState] = useState({
    inited: false,
    available: false,
    requested: false,
    granted: false,
    tokenSaved: false,
    deviceId: '',
    statusText: '',
  });

  // Buttons customization
  const [mainBtnText, setMainBtnText] = useState('شروع یک دقیقه آرامش');
  const [mainBtnColor, setMainBtnColor] = useState('#14635C');
  const [mainBtnShine, setMainBtnShine] = useState(true);
  const [secBtnText, setSecBtnText] = useState('اشتراک در ایتا');
  const [secBtnPos, setSecBtnPos] = useState<'left' | 'right' | 'top' | 'bottom'>('bottom');
  const [minVersionCheck, setMinVersionCheck] = useState('1.6');

  // Sensors live state
  const [accOn, setAccOn] = useState(false);
  const [oriOn, setOriOn] = useState(false);
  const [gyroOn, setGyroOn] = useState(false);
  const [accVals, setAccVals] = useState({x: 0, y: 0, z: 0});
  const [oriVals, setOriVals] = useState({alpha: 0, beta: 0, gamma: 0, absolute: false});
  const [gyroVals, setGyroVals] = useState({x: 0, y: 0, z: 0});

  // Links, ShareText, FloatingButton & Events
  const [customLink, setCustomLink] = useState('https://developer.eitaa.com/docs');
  const [shareText, setShareText] = useState('این برنامک آرامش بخش حال و احوال من رو خیلی بهتر کرده، امتحانش کن:');
  const [shareUrl, setShareUrl] = useState(typeof window !== 'undefined' ? window.location.origin : '');
  const [floatUser, setFloatUser] = useState('aramesh_app');
  const [floatShort, setFloatShort] = useState('calm');
  const [floatStartParam, setFloatStartParam] = useState('games');
  const [floatBtnLabel, setFloatBtnLabel] = useState('شروع آرامش');
  const [copiedLink, setCopiedLink] = useState(false);
  const [qrResult, setQrResult] = useState('');
  const [clipboardText, setClipboardText] = useState('');
  const [sendDataPayload, setSendDataPayload] = useState(
    '{"type":"aramesh_checkin","mood":"آرام","note":"تمرین تنفس انجام شد"}',
  );
  const [sendDataResult, setSendDataResult] = useState('');
  const [events, setEvents] = useState<EitaaEventLogItem[]>(() => readEitaaEventLog());

  const wa = getEitaaWebApp();
  const user = wa?.initDataUnsafe?.user;
  const initUnsafe = wa?.initDataUnsafe;

  useEffect(() => {
    setInside(isInsideEitaa());
    fetch('/api/health')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setServerTokenConfigured(Boolean(d.eitaaTokenConfigured));
      })
      .catch(() => {});

    const curWa = getEitaaWebApp();
    if (curWa?.checkHomeScreenStatus) {
      try {
        curWa.checkHomeScreenStatus((st) => setHomeStatus(String(st || 'unknown')));
      } catch {
        // ignore
      }
    }
    if (curWa?.BiometricManager) {
      try {
        curWa.BiometricManager.init(() => {
          const bm = curWa.BiometricManager;
          if (!bm) return;
          setBioState({
            inited: bm.isInited,
            available: bm.isBiometricAvailable,
            requested: bm.isAccessRequested,
            granted: bm.isAccessGranted,
            tokenSaved: bm.isBiometricTokenSaved,
            deviceId: bm.deviceId || '',
            statusText: bm.isBiometricAvailable
              ? 'اثر انگشت روی این دستگاه آماده است.'
              : 'اثر انگشت روی این پلتفرم/نسخه فعال نیست (ویژه اندروید ایتا v1.6+).',
          });
        });
      } catch {
        // ignore
      }
    }
  }, []);

  // Poll active sensors cleanly while mounted on sensors tab
  useEffect(() => {
    if (!accOn && !oriOn && !gyroOn) return;
    const id = window.setInterval(() => {
      const app = getEitaaWebApp();
      if (accOn && app?.Accelerometer) {
        setAccVals({
          x: Number(app.Accelerometer.x || 0),
          y: Number(app.Accelerometer.y || 0),
          z: Number(app.Accelerometer.z || 0),
        });
      }
      if (oriOn && app?.DeviceOrientation) {
        setOriVals({
          alpha: Number(app.DeviceOrientation.alpha || 0),
          beta: Number(app.DeviceOrientation.beta || 0),
          gamma: Number(app.DeviceOrientation.gamma || 0),
          absolute: Boolean(app.DeviceOrientation.absolute),
        });
      }
      if (gyroOn && app?.Gyroscope) {
        setGyroVals({
          x: Number(app.Gyroscope.x || 0),
          y: Number(app.Gyroscope.y || 0),
          z: Number(app.Gyroscope.z || 0),
        });
      }
    }, 150);
    return () => window.clearInterval(id);
  }, [accOn, oriOn, gyroOn]);

  // Stop sensors on unmount for battery hygiene
  useEffect(() => {
    return () => {
      const app = getEitaaWebApp();
      try {
        app?.Accelerometer?.stop();
        app?.DeviceOrientation?.stop();
        app?.Gyroscope?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

  const refreshEvents = () => setEvents(readEitaaEventLog());
  const pushAndShow = (evt: string, detail: string, msg: string) => {
    setEvents(logEitaaEvent(evt, detail));
    onShowToast(msg);
  };

  const handleValidateInitData = async () => {
    const raw = wa?.initData || '';
    if (!raw) {
      setValidationMsg('در مرورگر عادی initData امضاشده ارسال نمی‌شود؛ این بررسی داخل ایتا فعال می‌شود.');
      return;
    }
    const res = await validateInitDataOnServer(raw);
    setVerifiedIdentity({
      verified: Boolean(res.valid),
      configured: Boolean(res.configured),
      expired: res.expired,
      authDate: res.authDate,
      userId: res.userId,
      firstName: res.user?.firstName,
      lastName: res.user?.lastName,
      languageCode: res.user?.languageCode,
      allowsWriteToPm: res.user?.allowsWriteToPm,
      chatType: res.chatType,
      startParam: res.startParam,
      reason: res.reason,
    });
    if (!res.configured) {
      setValidationMsg('توکن EITAA_BOT_TOKEN هنوز روی سرور تنظیم نشده است.');
    } else if (res.valid) {
      setValidationMsg(
        `امضای initData با HMAC-SHA256 سمت سرور تأیید شد${res.user?.firstName ? ` (${res.user.firstName})` : ''}.`,
      );
      triggerHaptic('success');
    } else {
      setValidationMsg(`تأیید نشد (${res.reason || 'نامعتبر'}).`);
      triggerHaptic('error');
    }
    refreshEvents();
  };

  const handleVerifyHash = async () => {
    const hash = wa?.initDataUnsafe?.hash || '';
    if (!hash) {
      setVerifyMsg('مقدار hash فقط هنگام باز شدن برنامک داخل ایتا وجود دارد.');
      return;
    }
    const res = await verifyHashOnServer(hash);
    if (!res.configured) {
      setVerifyMsg('توکن EITAA_BOT_TOKEN روی سرور تنظیم نشده است.');
    } else if (res.valid) {
      setVerifyMsg('هش یک‌بارمصرف توسط سرور ایتایار تأیید شد.');
      triggerHaptic('success');
    } else {
      setVerifyMsg('هش تأیید نشد یا مهلت ۱ دقیقه‌ای آن تمام شده است.');
      triggerHaptic('warning');
    }
  };

  const handleSendWelcome = async () => {
    const raw = wa?.initData || '';
    const chatId = wa?.initDataUnsafe?.user?.id || 0;
    if (!raw || !chatId) {
      setWelcomeMsg('ارسال پیام خوش‌آمدگویی نیاز به باز شدن برنامک داخل ایتا و داشتن مجوز پیام دارد.');
      return;
    }
    const res = await sendEitaaWelcomeMessage({
      initData: raw,
      chatId,
      text: 'سلام! به **آرامش** خوش آمدی. هر وقت خواستی نفس بکشی یا درددل کنی کنارت هستیم.',
    });
    if (!res.configured) setWelcomeMsg('توکن EITAA_BOT_TOKEN هنوز روی سرور تنظیم نشده است.');
    else if (res.ok) setWelcomeMsg('پیام خوش‌آمدگویی با موفقیت ارسال شد.');
    else setWelcomeMsg(`ارسال انجام نشد (${res.reason || 'نیاز به مجوز کاربر'}).`);
  };

  const toggleSensor = (kind: 'acc' | 'ori' | 'gyro') => {
    const app = getEitaaWebApp();
    if (kind === 'acc') {
      if (!app?.Accelerometer) {
        onShowToast('شتاب‌سنج ایتا روی این مرورگر در دسترس نیست.');
        return;
      }
      if (accOn) {
        app.Accelerometer.stop(() => setAccOn(false));
        pushAndShow('accelerometer', 'stopped', 'شتاب‌سنج متوقف شد.');
      } else {
        app.Accelerometer.start({refresh_rate: 200}, (ok) => {
          setAccOn(Boolean(ok));
          pushAndShow('accelerometer', ok ? 'started' : 'denied', ok ? 'شتاب‌سنج فعال شد.' : 'دسترسی شتاب‌سنج برقرار نشد.');
        });
      }
    } else if (kind === 'ori') {
      if (!app?.DeviceOrientation) {
        onShowToast('سنسور جهت‌گیری ایتا روی این مرورگر در دسترس نیست.');
        return;
      }
      if (oriOn) {
        app.DeviceOrientation.stop(() => setOriOn(false));
        pushAndShow('deviceOrientation', 'stopped', 'جهت‌گیری متوقف شد.');
      } else {
        app.DeviceOrientation.start({refresh_rate: 200, need_absolute: true}, (ok) => {
          setOriOn(Boolean(ok));
          pushAndShow('deviceOrientation', ok ? 'started' : 'denied', ok ? 'سنسور جهت‌گیری فعال شد.' : 'امکان فعال‌سازی نبود.');
        });
      }
    } else {
      if (!app?.Gyroscope) {
        onShowToast('ژیروسکوپ ایتا روی این مرورگر در دسترس نیست.');
        return;
      }
      if (gyroOn) {
        app.Gyroscope.stop(() => setGyroOn(false));
        pushAndShow('gyroscope', 'stopped', 'ژیروسکوپ متوقف شد.');
      } else {
        app.Gyroscope.start({refresh_rate: 200}, (ok) => {
          setGyroOn(Boolean(ok));
          pushAndShow('gyroscope', ok ? 'started' : 'denied', ok ? 'ژیروسکوپ فعال شد.' : 'امکان فعال‌سازی نبود.');
        });
      }
    }
  };

  const floatingLink = buildEitaaFloatingButtonLink({
    username: floatUser,
    shortName: floatShort,
    startParam: floatStartParam,
    buttonText: floatBtnLabel,
  });

  const safeInset = wa?.safeAreaInset || {top: 0, bottom: 0, left: 0, right: 0};
  const contentSafe = wa?.contentSafeAreaInset || {top: 0, bottom: 0, left: 0, right: 0};
  const themeParams = wa?.themeParams || {};
  const themeEntries = Object.entries(themeParams).filter(([, v]) => Boolean(v));

  const subTabs: Array<{id: HubSection; label: string; icon: typeof ShieldCheck}> = [
    {id: 'identity', label: 'هویت و امنیت', icon: ShieldCheck},
    {id: 'buttons', label: 'دکمه‌ها و نمایش', icon: Smartphone},
    {id: 'sensors', label: 'سنسورها و لمس', icon: Compass},
    {id: 'links', label: 'لینک، پاپ‌آپ و رویداد', icon: Link2},
  ];

  const versionOk = wa?.isVersionAtLeast ? wa.isVersionAtLeast(minVersionCheck) : false;
  const sendDataBytes = new TextEncoder().encode(sendDataPayload).length;
  const publishChecks = [
    {label: 'سازگار با iframe وب ایتا (DisplayOnWeb)', ok: true},
    {label: 'ورود بدون اجبار به شماره تلفن', ok: true},
    {label: 'دکمه بازگشت و تنظیمات خودکار', ok: true},
    {label: 'نشانگر ناحیه امن (SafeArea CSS)', ok: true},
    {label: 'اصالت‌سنجی initData در سرور', ok: Boolean(verifiedIdentity?.verified || serverTokenConfigured)},
  ];

  return (
    <div className="space-y-5">
      {/* Summary Header Card */}
      <div className="sanctuary-surface rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-base sm:text-lg font-bold text-[var(--ink)] flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-[#14635C] dark:text-[#78C6B7]" />
            مرکز یکپارچه‌سازی ایتا (JsSDK کامل)
          </h2>
          <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
            {inside
              ? `متصل به برنامک ایتا · پلتفرم ${wa?.platform || 'نامشخص'} · نسخه کیت ${wa?.version || 'نامشخص'}`
              : 'در مرورگر عادی باز شده است؛ قابلیت‌های لمسی، اشتراک‌گذاری، لینک‌ها و دکمه شیشه‌ای آماده هستند و امکانات بومی ایتا هنگام باز شدن داخل پیام‌رسان ایتا خودکار فعال می‌شوند.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs tabular-nums shrink-0">
          <span className="px-3 py-1.5 rounded-xl bg-[#E2F1EE] dark:bg-[#1B332E] text-[#14635C] dark:text-[#78C6B7] font-semibold">
            {inside ? 'محیط ایتا فعال' : 'حالت وب / PWA'}
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-[#F2EBE0] dark:bg-[#202D2A] text-[var(--ink-secondary)] font-semibold">
            توکن سرور: {serverTokenConfigured === null ? '...' : serverTokenConfigured ? 'تنظیم شده' : 'اختیاری (غیرفعال)'}
          </span>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {subTabs.map((t) => {
          const Icon = t.icon;
          const active = section === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                triggerHaptic('select');
                setSection(t.id);
              }}
              className={`min-h-[44px] px-3.5 rounded-2xl border text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                active
                  ? 'bg-[#14635C] dark:bg-[#78C6B7] border-transparent text-white dark:text-[#0C1311]'
                  : 'sanctuary-surface text-[var(--ink)] hover:border-[#14635C]/45'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. IDENTITY, USER, SECURITY, PERMISSIONS & BIOMETRICS */}
      {section === 'identity' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* User & Init Data */}
          <div className="lg:col-span-6 sanctuary-surface rounded-3xl p-5 sm:p-6 space-y-4">
            <h3 className="text-sm sm:text-base font-bold">اطلاعات کاربر و هویتی (InitData)</h3>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              {[
                {k: 'نام کاربر', v: user ? `${user.first_name} ${user.last_name || ''}`.trim() : 'کاربر مهمان'},
                {k: 'شناسه کاربر', v: user?.id ? toPersianDigits(user.id) : 'ندارد'},
                {k: 'زبان', v: user?.language_code || 'fa'},
                {k: 'اجازه پیام مستقیم', v: user?.allows_write_to_pm ? 'داده شده' : 'ندارد / نامشخص'},
                {k: 'نوع گفتگو (chat_type)', v: initUnsafe?.chat_type || 'مستقیم'},
                {k: 'پارامتر شروع (start_param)', v: initUnsafe?.start_param || 'خالی'},
                {k: 'شناسه جلسه (query_id)', v: initUnsafe?.query_id ? `${initUnsafe.query_id.slice(0, 10)}…` : 'ندارد'},
                {k: 'شناسه دستگاه (device_id)', v: initUnsafe?.device_id ? `${initUnsafe.device_id.slice(0, 10)}…` : 'ندارد'},
                {k: 'زمان احراز (auth_date)', v: initUnsafe?.auth_date ? new Date(initUnsafe.auth_date * 1000).toLocaleString('fa-IR') : 'ندارد'},
                {k: 'امضای hash', v: initUnsafe?.hash ? `${initUnsafe.hash.slice(0, 10)}…` : 'ندارد'},
              ].map((row) => (
                <div key={row.k} className="p-2.5 rounded-xl bg-[#F4F6F4] dark:bg-[#1B2925] space-y-0.5">
                  <span className="block text-[11px] text-[var(--ink-muted)]">{row.k}</span>
                  <strong className="block truncate tabular-nums">{row.v}</strong>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={handleValidateInitData}
                className="min-h-[42px] px-4 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0C1311] text-xs font-bold cursor-pointer"
              >
                اصالت‌سنجی initData (HMAC سرور)
              </button>
              <button
                type="button"
                onClick={handleVerifyHash}
                className="min-h-[42px] px-4 rounded-xl bg-[#E2F1EE] dark:bg-[#1B332E] text-[#14635C] dark:text-[#78C6B7] text-xs font-bold cursor-pointer"
              >
                تأیید یک‌بارمصرف hash
              </button>
              <button
                type="button"
                onClick={handleSendWelcome}
                className="min-h-[42px] px-4 rounded-xl border border-[var(--border)] text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
              >
                <BellRing className="h-3.5 w-3.5" />
                ارسال پیام خوش‌آمد
              </button>
            </div>
            {(validationMsg || verifyMsg || welcomeMsg) && (
              <div className="rounded-2xl bg-[#FBF2E1] dark:bg-[#2B2316] text-[#7D5211] dark:text-[#E3BE7A] p-3 text-xs space-y-1 leading-relaxed">
                {validationMsg && <p>{validationMsg}</p>}
                {verifyMsg && <p>{verifyMsg}</p>}
                {welcomeMsg && <p>{welcomeMsg}</p>}
              </div>
            )}

            {verifiedIdentity?.verified && (
              <div className="rounded-2xl bg-[#E2F1EE] dark:bg-[#1B332E] text-[#14635C] dark:text-[#78C6B7] p-3 text-xs space-y-1">
                <p className="font-bold">هویت تأییدشده توسط سرور (HMAC-SHA256)</p>
                <p>
                  {verifiedIdentity.firstName || 'کاربر'} {verifiedIdentity.lastName || ''} · شناسه{' '}
                  {verifiedIdentity.userId ? toPersianDigits(verifiedIdentity.userId) : '—'} · نوع گفتگو:{' '}
                  {verifiedIdentity.chatType || 'مستقیم'}
                </p>
              </div>
            )}

            {/* Publishing Requirements & DisplayOnWeb checklist */}
            <div className="pt-2 border-t border-[var(--border)] space-y-2">
              <p className="text-xs font-bold">چک‌لیست انتشار ایتا و نمایش در وب (DisplayOnWeb)</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                {publishChecks.map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center gap-2 p-2.5 rounded-xl bg-[#F4F6F4] dark:bg-[#1B2925]"
                  >
                    <Check
                      className={`h-3.5 w-3.5 shrink-0 ${
                        item.ok ? 'text-[#14635C] dark:text-[#78C6B7]' : 'text-[var(--ink-muted)]'
                      }`}
                    />
                    <span className={item.ok ? 'text-[var(--ink)] font-medium' : 'text-[var(--ink-muted)]'}>
                      {item.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Security, Permissions & Biometrics */}
          <div className="lg:col-span-6 space-y-5">
            <div className="sanctuary-surface rounded-3xl p-5 sm:p-6 space-y-3">
              <h3 className="text-sm sm:text-base font-bold">اطلاعات امنیتی و مجوزها</h3>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="p-3 rounded-xl bg-[#F4F6F4] dark:bg-[#1B2925]">
                  <span className="text-[var(--ink-muted)] block">محافظت از اسکرین‌شات</span>
                  <strong>{wa?.isWindowSecureEnabled ? 'فعال' : 'غیرفعال'}</strong>
                </div>
                <div className="p-3 rounded-xl bg-[#F4F6F4] dark:bg-[#1B2925]">
                  <span className="text-[var(--ink-muted)] block">تأیید پیش از بستن</span>
                  <strong>{wa?.isClosingConfirmationEnabled ? 'فعال' : 'غیرفعال'}</strong>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (wa?.isWindowSecureEnabled) {
                      wa.disableWindowSecure?.();
                      pushAndShow('windowSecure', 'disabled', 'محافظت اسکرین‌شات غیرفعال شد.');
                    } else {
                      wa?.enableWindowSecure?.();
                      pushAndShow('windowSecure', 'enabled', inside ? 'محافظت اسکرین‌شات فعال شد.' : 'در اندروید ایتا فعال می‌شود.');
                    }
                    refresh();
                  }}
                  className="min-h-[40px] px-3.5 rounded-xl bg-[#E2F1EE] dark:bg-[#1B332E] text-[#14635C] dark:text-[#78C6B7] text-xs font-bold cursor-pointer"
                >
                  {wa?.isWindowSecureEnabled ? 'غیرفعال کردن ضد اسکرین‌شات' : 'فعال کردن ضد اسکرین‌شات'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (wa?.isClosingConfirmationEnabled) {
                      wa.disableClosingConfirmation();
                      pushAndShow('closingConfirm', 'disabled', 'تأیید هنگام بستن خاموش شد.');
                    } else {
                      wa?.enableClosingConfirmation();
                      pushAndShow('closingConfirm', 'enabled', inside ? 'تأیید هنگام بستن فعال شد.' : 'در ایتا فعال می‌شود.');
                    }
                    refresh();
                  }}
                  className="min-h-[40px] px-3.5 rounded-xl border border-[var(--border)] text-xs font-semibold cursor-pointer"
                >
                  تغییر تأیید بستن
                </button>
              </div>
              <div className="pt-2 border-t border-[var(--border)] flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (!wa?.requestWriteAccess) {
                      setWriteAccessStatus('فقط داخل ایتا در دسترس است.');
                      return;
                    }
                    wa.requestWriteAccess((granted) => {
                      setWriteAccessStatus(granted ? 'مجوز ارسال پیام تأیید شد.' : 'مجوز ارسال پیام رد شد.');
                      pushAndShow('requestWriteAccess', String(granted), granted ? 'دسترسی پیام تأیید شد.' : 'دسترسی پیام رد شد.');
                    });
                  }}
                  className="min-h-[40px] px-3.5 rounded-xl bg-[#F4F6F4] dark:bg-[#1B2925] text-xs font-semibold cursor-pointer"
                >
                  درخواست مجوز ارسال پیام ({writeAccessStatus})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!wa?.requestContact) {
                      setContactStatus('اختیاری · فقط داخل ایتا در دسترس است.');
                      return;
                    }
                    wa.requestContact((shared) => {
                      setContactStatus(shared ? 'شماره تماس با رضایت شما دریافت شد.' : 'درخواست اشتراک شماره رد شد.');
                      pushAndShow('requestContact', String(shared), shared ? 'شماره به اشتراک گذاشته شد.' : 'لغو شد.');
                    });
                  }}
                  className="min-h-[40px] px-3.5 rounded-xl bg-[#F4F6F4] dark:bg-[#1B2925] text-xs font-semibold cursor-pointer"
                >
                  درخواست اختیاری تماس
                </button>
              </div>
              {contactStatus && <p className="text-[11px] text-[var(--ink-muted)]">{contactStatus}</p>}
              <p className="text-[11px] text-[var(--ink-muted)]">
                مطابق الزامات انتشار ایتا، ورود کاربر هرگز وابسته به شماره تلفن نیست و این دکمه فقط اختیاری است.
              </p>
            </div>

            {/* BiometricManager */}
            <div className="sanctuary-surface rounded-3xl p-5 sm:p-6 space-y-3">
              <div className="flex items-center gap-2">
                <Fingerprint className="h-5 w-5 text-[#14635C] dark:text-[#78C6B7]" />
                <h3 className="text-sm sm:text-base font-bold">مدیریت اثر انگشت (BiometricManager)</h3>
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="p-2.5 rounded-xl bg-[#F4F6F4] dark:bg-[#1B2925]">
                  <span className="text-[var(--ink-muted)] block text-[11px]">مقداردهی</span>
                  <strong>{bioState.inited ? 'آماده' : 'خیر'}</strong>
                </div>
                <div className="p-2.5 rounded-xl bg-[#F4F6F4] dark:bg-[#1B2925]">
                  <span className="text-[var(--ink-muted)] block text-[11px]">در دسترس</span>
                  <strong>{bioState.available ? 'بله' : 'خیر'}</strong>
                </div>
                <div className="p-2.5 rounded-xl bg-[#F4F6F4] dark:bg-[#1B2925]">
                  <span className="text-[var(--ink-muted)] block text-[11px]">مجوز</span>
                  <strong>{bioState.granted ? 'تأیید شده' : 'ندارد'}</strong>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const bm = getEitaaWebApp()?.BiometricManager;
                    if (!bm) {
                      onShowToast('اثر انگشت فقط در اندروید ایتا v1.6+ فعال است.');
                      return;
                    }
                    bm.requestAccess({reason: 'برای قفل امن یادداشت‌های آرامش'}, (granted) => {
                      setBioState((p) => ({...p, requested: true, granted, statusText: granted ? 'دسترسی اثر انگشت تأیید شد.' : 'دسترسی رد شد.'}));
                      pushAndShow('biometric.requestAccess', String(granted), granted ? 'دسترسی تأیید شد.' : 'رد شد.');
                    });
                  }}
                  className="min-h-[40px] px-3.5 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0C1311] text-xs font-bold cursor-pointer"
                >
                  درخواست دسترسی
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const bm = getEitaaWebApp()?.BiometricManager;
                    if (!bm) {
                      onShowToast('اثر انگشت روی این دستگاه در دسترس نیست.');
                      return;
                    }
                    bm.authenticate({reason: 'تأیید هویت برای آرامش'}, (ok) => {
                      triggerHaptic(ok ? 'success' : 'error');
                      setBioState((p) => ({...p, statusText: ok ? 'احراز هویت با موفقیت انجام شد.' : 'احراز هویت انجام نشد.'}));
                      pushAndShow('biometric.authenticate', String(ok), ok ? 'تأیید شد.' : 'ناموفق.');
                    });
                  }}
                  className="min-h-[40px] px-3.5 rounded-xl bg-[#E2F1EE] dark:bg-[#1B332E] text-[#14635C] dark:text-[#78C6B7] text-xs font-bold cursor-pointer"
                >
                  تست اثر انگشت
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const bm = getEitaaWebApp()?.BiometricManager;
                    if (!bm) return;
                    bm.updateBiometricToken(`aramesh_${Date.now()}`, (ok) => {
                      setBioState((p) => ({...p, tokenSaved: ok, statusText: ok ? 'توکن امن روی دستگاه ذخیره شد.' : 'ذخیره توکن ناموفق بود.'}));
                    });
                  }}
                  className="min-h-[40px] px-3.5 rounded-xl border border-[var(--border)] text-xs font-semibold cursor-pointer"
                >
                  ذخیره توکن
                </button>
                <button
                  type="button"
                  onClick={() => getEitaaWebApp()?.BiometricManager?.openSettings()}
                  className="min-h-[40px] px-3.5 rounded-xl border border-[var(--border)] text-xs font-semibold cursor-pointer"
                >
                  تنظیمات دستگاه
                </button>
              </div>
              {bioState.statusText && <p className="text-[11px] text-[var(--ink-muted)]">{bioState.statusText}</p>}
            </div>
          </div>
        </div>
      )}

      {/* 2. BUTTONS, SYSTEM, DISPLAY, COLORS, AUDIO MODE & SAFE AREA */}
      {section === 'buttons' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* System / Version / Display / Audio / Safe Area */}
          <div className="lg:col-span-6 sanctuary-surface rounded-3xl p-5 sm:p-6 space-y-4">
            <h3 className="text-sm sm:text-base font-bold">سیستم، نسخه، ناحیه امن و مدیریت نمایش</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs tabular-nums">
              {[
                {k: 'پلتفرم', v: wa?.platform || 'web'},
                {k: 'نسخه کیت', v: wa?.version || 'standalone'},
                {k: 'طرح رنگ', v: wa?.colorScheme || (isDark ? 'dark' : 'light')},
                {k: 'ارتفاع فعلی', v: `${Math.round(wa?.viewportHeight || (typeof window !== 'undefined' ? window.innerHeight : 0))}px`},
                {k: 'ارتفاع پایدار', v: `${Math.round(wa?.viewportStableHeight || (typeof window !== 'undefined' ? window.innerHeight : 0))}px`},
                {k: 'گسترش‌یافته', v: wa?.isExpanded ? 'بله' : 'عادی'},
                {k: 'وضعیت فعال (isActive)', v: wa?.isActive === false ? 'پس‌زمینه' : 'فعال'},
                {k: 'قفل چرخش', v: wa?.isOrientationLocked ? 'بله' : 'خیر'},
                {k: 'سوایپ عمودی', v: wa?.isVerticalSwipesEnabled === false ? 'غیرفعال' : 'فعال'},
                {k: 'حالت صدا', v: wa?.isSpeakerOn === false ? 'گوشی' : 'بلندگو'},
                {k: 'صفحه اصلی', v: homeStatus},
                {k: 'امن بالا/پایین', v: `${safeInset.top} / ${safeInset.bottom}px`},
                {k: 'امن محتوا', v: `${contentSafe.top} / ${contentSafe.bottom}px`},
              ].map((item) => (
                <div key={item.k} className="p-2.5 rounded-xl bg-[#F4F6F4] dark:bg-[#1B2925]">
                  <span className="block text-[10px] text-[var(--ink-muted)]">{item.k}</span>
                  <strong className="block mt-0.5 truncate">{item.v}</strong>
                </div>
              ))}
            </div>

            {/* Version check */}
            <div className="flex items-center gap-2 pt-1 text-xs">
              <span className="text-[var(--ink-secondary)]">بررسی نسخه ≥</span>
              <input
                type="text"
                value={minVersionCheck}
                onChange={(e) => setMinVersionCheck(e.target.value)}
                className="w-20 min-h-[38px] rounded-xl border border-[var(--border)] bg-[#F4F6F4] dark:bg-[#0C1311] px-2 text-center tabular-nums"
              />
              <span className="font-bold text-[#14635C] dark:text-[#78C6B7]">
                {wa?.isVersionAtLeast ? (versionOk ? 'پشتیبانی می‌شود' : 'قدیمی‌تر') : 'خارج از ایتا'}
              </span>
            </div>

            {/* Display & Audio Mode controls */}
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  wa?.expand();
                  pushAndShow('expand', 'called', 'درخواست گسترش پنجره ارسال شد.');
                  refresh();
                }}
                className="min-h-[40px] px-3 rounded-xl bg-[#E2F1EE] dark:bg-[#1B332E] text-[#14635C] dark:text-[#78C6B7] text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                گسترش (expand)
              </button>
              <button
                type="button"
                onClick={() => {
                  if (wa?.isFullscreen) wa.exitFullscreen?.();
                  else wa?.requestFullscreen?.();
                  pushAndShow('fullscreen', wa?.isFullscreen ? 'exit' : 'request', 'حالت تمام‌صفحه به‌روزرسانی شد.');
                  refresh();
                }}
                className="min-h-[40px] px-3 rounded-xl border border-[var(--border)] text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
              >
                {wa?.isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                تمام‌صفحه
              </button>
              <button
                type="button"
                onClick={() => {
                  if (wa?.isOrientationLocked) wa.unlockOrientation?.();
                  else wa?.lockOrientation?.();
                  pushAndShow('orientation', wa?.isOrientationLocked ? 'unlock' : 'lock', 'قفل چرخش صفحه تغییر کرد.');
                  refresh();
                }}
                className="min-h-[40px] px-3 rounded-xl border border-[var(--border)] text-xs font-semibold cursor-pointer"
              >
                {wa?.isOrientationLocked ? 'آزادسازی چرخش' : 'قفل چرخش'}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (wa?.isVerticalSwipesEnabled === false) wa.enableVerticalSwipes?.();
                  else wa?.disableVerticalSwipes?.();
                  pushAndShow('verticalSwipes', 'toggled', 'حالت سوایپ عمودی تغییر کرد.');
                  refresh();
                }}
                className="min-h-[40px] px-3 rounded-xl border border-[var(--border)] text-xs font-semibold cursor-pointer"
              >
                تغییر سوایپ عمودی
              </button>
              <button
                type="button"
                onClick={() => {
                  wa?.requestToggleSpeaker?.();
                  pushAndShow('toggleSpeaker', 'called', inside ? 'خروجی صدا جابه‌جا شد.' : 'ویژه برنامک ایتا.');
                  refresh();
                }}
                className="min-h-[40px] px-3 rounded-xl bg-[#F4F6F4] dark:bg-[#1B2925] text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
              >
                {wa?.isSpeakerOn === false ? <Phone className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                تغییر بلندگو / گوشی
              </button>
              <button
                type="button"
                onClick={() => {
                  wa?.addToHomeScreen?.();
                  pushAndShow('addToHomeScreen', 'called', inside ? 'درخواست افزودن به صفحه اصلی ارسال شد.' : 'از دکمه نصب PWA بالا استفاده کنید.');
                }}
                className="min-h-[40px] px-3 rounded-xl border border-[var(--border)] text-xs font-semibold cursor-pointer"
              >
                افزودن به صفحه اصلی
              </button>
              <button
                type="button"
                onClick={() => {
                  syncEitaaChromeColors(isDark);
                  pushAndShow('colors', isDark ? 'dark' : 'light', 'رنگ هدر، پس‌زمینه و نوار پایین با تم هماهنگ شد.');
                }}
                className="min-h-[40px] px-3 rounded-xl border border-[var(--border)] text-xs font-semibold cursor-pointer"
              >
                همگام‌سازی رنگ‌ها با تم
              </button>
            </div>

            {/* Live ThemeParams */}
            <div className="pt-2 border-t border-[var(--border)] space-y-2">
              <h4 className="text-xs font-bold">اطلاعات تم ایتا (themeParams)</h4>
              {themeEntries.length === 0 ? (
                <p className="text-[11px] text-[var(--ink-muted)]">
                  در مرورگر عادی رنگ‌های پیش‌فرض آرامش (فیروزه‌ای و کرم شنی) فعال هستند.
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {themeEntries.map(([key, val]) => (
                    <div key={key} className="flex items-center gap-2 p-2 rounded-xl bg-[#F4F6F4] dark:bg-[#1B2925] text-[11px]">
                      <span
                        className="h-5 w-5 rounded-md border border-black/15 shrink-0"
                        style={{backgroundColor: String(val)}}
                      />
                      <span className="truncate font-mono">{key}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Native Buttons Control (MainButton, SecondaryButton, BackButton, SettingsButton) */}
          <div className="lg:col-span-6 sanctuary-surface rounded-3xl p-5 sm:p-6 space-y-4">
            <h3 className="text-sm sm:text-base font-bold">تنظیمات دکمه‌های بومی ایتا</h3>

            {/* MainButton */}
            <div className="p-4 rounded-2xl bg-[#F4F6F4] dark:bg-[#1B2925] space-y-3">
              <p className="text-xs font-bold">دکمه اصلی (MainButton)</p>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={mainBtnText}
                  onChange={(e) => setMainBtnText(e.target.value)}
                  className="flex-1 min-w-[160px] min-h-[40px] rounded-xl border border-[var(--border)] bg-white dark:bg-[#0C1311] px-3 text-xs"
                />
                <input
                  type="color"
                  value={mainBtnColor}
                  onChange={(e) => setMainBtnColor(e.target.value)}
                  aria-label="رنگ دکمه اصلی"
                  className="h-10 w-12 rounded-xl border border-[var(--border)] cursor-pointer"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={mainBtnShine}
                  onChange={(e) => setMainBtnShine(e.target.checked)}
                  className="accent-[#14635C]"
                />
                افکت درخشش (has_shine_effect)
              </label>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    wa?.MainButton?.setParams({
                      text: mainBtnText,
                      color: mainBtnColor,
                      text_color: '#FFFFFF',
                      is_visible: true,
                      is_active: true,
                      has_shine_effect: mainBtnShine,
                    });
                    wa?.MainButton?.show();
                    pushAndShow('MainButton.show', mainBtnText, 'دکمه اصلی تنظیم و نمایش داده شد.');
                  }}
                  className="min-h-[38px] px-3.5 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0C1311] text-xs font-bold cursor-pointer"
                >
                  نمایش / اعمال
                </button>
                <button
                  type="button"
                  onClick={() => {
                    wa?.MainButton?.showProgress(true);
                    pushAndShow('MainButton.progress', 'on', 'نشانگر بارگذاری دکمه فعال شد.');
                  }}
                  className="min-h-[38px] px-3 rounded-xl border border-[var(--border)] text-xs font-semibold cursor-pointer"
                >
                  در حال انجام
                </button>
                <button
                  type="button"
                  onClick={() => {
                    wa?.MainButton?.hideProgress();
                    wa?.MainButton?.hide();
                    pushAndShow('MainButton.hide', '', 'دکمه اصلی مخفی شد.');
                  }}
                  className="min-h-[38px] px-3 rounded-xl border border-[var(--border)] text-xs font-semibold cursor-pointer"
                >
                  مخفی کردن
                </button>
              </div>
            </div>

            {/* SecondaryButton */}
            <div className="p-4 rounded-2xl bg-[#F4F6F4] dark:bg-[#1B2925] space-y-3">
              <p className="text-xs font-bold">دکمه ثانویه (SecondaryButton)</p>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={secBtnText}
                  onChange={(e) => setSecBtnText(e.target.value)}
                  className="flex-1 min-w-[150px] min-h-[40px] rounded-xl border border-[var(--border)] bg-white dark:bg-[#0C1311] px-3 text-xs"
                />
                <select
                  value={secBtnPos}
                  onChange={(e) => setSecBtnPos(e.target.value as 'left' | 'right' | 'top' | 'bottom')}
                  className="min-h-[40px] rounded-xl border border-[var(--border)] bg-white dark:bg-[#0C1311] px-2.5 text-xs"
                >
                  <option value="bottom">پایین</option>
                  <option value="top">بالا</option>
                  <option value="right">راست</option>
                  <option value="left">چپ</option>
                </select>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    wa?.SecondaryButton?.setParams({
                      text: secBtnText,
                      position: secBtnPos,
                      is_visible: true,
                      is_active: true,
                    });
                    wa?.SecondaryButton?.show();
                    pushAndShow('SecondaryButton.show', `${secBtnText} (${secBtnPos})`, 'دکمه ثانویه نمایش داده شد.');
                  }}
                  className="min-h-[38px] px-3.5 rounded-xl bg-[#E2F1EE] dark:bg-[#1B332E] text-[#14635C] dark:text-[#78C6B7] text-xs font-bold cursor-pointer"
                >
                  نمایش دکمه ثانویه
                </button>
                <button
                  type="button"
                  onClick={() => {
                    wa?.SecondaryButton?.hide();
                    pushAndShow('SecondaryButton.hide', '', 'دکمه ثانویه مخفی شد.');
                  }}
                  className="min-h-[38px] px-3 rounded-xl border border-[var(--border)] text-xs font-semibold cursor-pointer"
                >
                  مخفی کردن
                </button>
              </div>
            </div>

            {/* BackButton & SettingsButton */}
            <div className="p-4 rounded-2xl bg-[#F4F6F4] dark:bg-[#1B2925] space-y-2.5">
              <p className="text-xs font-bold">دکمه بازگشت (BackButton) و دکمه تنظیمات (SettingsButton)</p>
              <p className="text-[11px] text-[var(--ink-muted)] leading-relaxed">
                دکمه بازگشت به‌صورت خودکار در تمام صفحات داخلی نمایش داده می‌شود و شما را به صفحه‌ی «امروز» برمی‌گرداند. دکمه تنظیمات در منوی ایتا مستقیم همین بخش را باز می‌کند.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    wa?.BackButton?.show();
                    pushAndShow('BackButton.show', '', 'دکمه بازگشت نمایش داده شد.');
                  }}
                  className="min-h-[38px] px-3 rounded-xl border border-[var(--border)] text-xs font-semibold cursor-pointer"
                >
                  نمایش بازگشت
                </button>
                <button
                  type="button"
                  onClick={() => {
                    wa?.SettingsButton?.show();
                    pushAndShow('SettingsButton.show', '', 'دکمه تنظیمات فعال است.');
                  }}
                  className="min-h-[38px] px-3 rounded-xl border border-[var(--border)] text-xs font-semibold cursor-pointer"
                >
                  نمایش تنظیمات
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. SENSORS & HAPTIC FEEDBACK */}
      {section === 'sensors' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 sanctuary-surface rounded-3xl p-5 sm:p-6 space-y-4">
            <h3 className="text-sm sm:text-base font-bold">سنسورهای حرکتی (شتاب‌سنج، جهت‌گیری، ژیروسکوپ)</h3>
            <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
              در بازی‌های آرامش‌بخش (مثل حوض ماهی قرمز) با کج کردن گوشی، حرکت آرام آب و نور حیاط هم‌سو با دست شما تغییر می‌کند.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Accelerometer */}
              <div className="p-4 rounded-2xl bg-[#F4F6F4] dark:bg-[#1B2925] space-y-3">
                <div className="flex items-center justify-between">
                  <strong className="text-xs">شتاب‌سنج</strong>
                  <span className="text-[11px] text-[var(--ink-muted)]">{accOn ? 'روشن' : 'خاموش'}</span>
                </div>
                <div className="text-[11px] space-y-1 tabular-nums font-mono">
                  <p>X: {accVals.x.toFixed(2)}</p>
                  <p>Y: {accVals.y.toFixed(2)}</p>
                  <p>Z: {accVals.z.toFixed(2)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleSensor('acc')}
                  className={`w-full min-h-[38px] rounded-xl text-xs font-bold cursor-pointer ${
                    accOn ? 'bg-[#9E473C] text-white' : 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0C1311]'
                  }`}
                >
                  {accOn ? 'توقف' : 'شروع'}
                </button>
              </div>

              {/* DeviceOrientation */}
              <div className="p-4 rounded-2xl bg-[#F4F6F4] dark:bg-[#1B2925] space-y-3">
                <div className="flex items-center justify-between">
                  <strong className="text-xs">جهت‌گیری</strong>
                  <span className="text-[11px] text-[var(--ink-muted)]">{oriOn ? 'روشن' : 'خاموش'}</span>
                </div>
                <div className="text-[11px] space-y-1 tabular-nums font-mono">
                  <p>α: {oriVals.alpha.toFixed(2)}</p>
                  <p>β: {oriVals.beta.toFixed(2)}</p>
                  <p>γ: {oriVals.gamma.toFixed(2)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleSensor('ori')}
                  className={`w-full min-h-[38px] rounded-xl text-xs font-bold cursor-pointer ${
                    oriOn ? 'bg-[#9E473C] text-white' : 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0C1311]'
                  }`}
                >
                  {oriOn ? 'توقف' : 'شروع'}
                </button>
              </div>

              {/* Gyroscope */}
              <div className="p-4 rounded-2xl bg-[#F4F6F4] dark:bg-[#1B2925] space-y-3">
                <div className="flex items-center justify-between">
                  <strong className="text-xs">ژیروسکوپ</strong>
                  <span className="text-[11px] text-[var(--ink-muted)]">{gyroOn ? 'روشن' : 'خاموش'}</span>
                </div>
                <div className="text-[11px] space-y-1 tabular-nums font-mono">
                  <p>X: {gyroVals.x.toFixed(2)}</p>
                  <p>Y: {gyroVals.y.toFixed(2)}</p>
                  <p>Z: {gyroVals.z.toFixed(2)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleSensor('gyro')}
                  className={`w-full min-h-[38px] rounded-xl text-xs font-bold cursor-pointer ${
                    gyroOn ? 'bg-[#9E473C] text-white' : 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0C1311]'
                  }`}
                >
                  {gyroOn ? 'توقف' : 'شروع'}
                </button>
              </div>
            </div>
          </div>

          {/* HapticFeedback */}
          <div className="lg:col-span-5 sanctuary-surface rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Vibrate className="h-5 w-5 text-[#14635C] dark:text-[#78C6B7]" />
              <h3 className="text-sm sm:text-base font-bold">مدیریت بازخورد لمسی (Haptic)</h3>
            </div>
            <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
              در جابه‌جایی تب‌ها، تمرین‌های بازی آرامش و قفل حریم خصوصی از بازخورد لمسی ملایم استفاده می‌شود. اینجا هم می‌توانی شدت‌ها را تست کنی:
            </p>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  {id: 'light', label: 'سبک'},
                  {id: 'medium', label: 'متوسط'},
                  {id: 'heavy', label: 'قوی'},
                  {id: 'soft', label: 'نرم'},
                  {id: 'rigid', label: 'محکم'},
                  {id: 'select', label: 'تغییر انتخاب'},
                  {id: 'success', label: 'موفقیت'},
                  {id: 'warning', label: 'هشدار'},
                  {id: 'error', label: 'خطا'},
                ] as const
              ).map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic(h.id);
                    pushAndShow('HapticFeedback', h.id, `لرزش «${h.label}» اجرا شد.`);
                  }}
                  className="min-h-[42px] rounded-xl bg-[#F4F6F4] dark:bg-[#1B2925] hover:bg-[#E2F1EE] dark:hover:bg-[#1B332E] text-xs font-semibold cursor-pointer transition-colors"
                >
                  {h.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 4. POPUPS, LINKS, DOWNLOAD, SHARE, FLOATING BUTTON & EVENTS */}
      {section === 'links' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Popups & QR */}
          <div className="lg:col-span-6 space-y-5">
            <div className="sanctuary-surface rounded-3xl p-5 sm:p-6 space-y-3">
              <h3 className="text-sm sm:text-base font-bold">مدیریت پاپ‌آپ‌ها و اسکنر QR</h3>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const shown = showNativeAlert('یک نفس آرام بکش؛ همه‌چیز قدم‌به‌قدم درست می‌شود.');
                    if (!shown) onShowToast('یک نفس آرام بکش؛ همه‌چیز قدم‌به‌قدم درست می‌شود.');
                  }}
                  className="min-h-[40px] px-3.5 rounded-xl bg-[#E2F1EE] dark:bg-[#1B332E] text-[#14635C] dark:text-[#78C6B7] text-xs font-bold cursor-pointer"
                >
                  نمایش Alert بومی
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const shown = showNativeConfirm('آیا مایلید یک دقیقه آرامش را شروع کنید؟', (ok) =>
                      pushAndShow('showConfirm', String(ok), ok ? 'تأیید شد.' : 'لغو شد.'),
                    );
                    if (!shown) onShowToast('این پاپ‌آپ بومی داخل ایتا نمایش داده می‌شود.');
                  }}
                  className="min-h-[40px] px-3.5 rounded-xl border border-[var(--border)] text-xs font-semibold cursor-pointer"
                >
                  نمایش Confirm
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const shown = showNativePopup(
                      {
                        title: 'انتخاب گام بعدی',
                        message: 'الان کدام بخش بیشتر به حالت کمک می‌کند؟',
                        buttons: [
                          {id: 'breath', type: 'default', text: 'تنفس آرام'},
                          {id: 'games', type: 'default', text: 'بازی‌های آرامش'},
                          {type: 'cancel'},
                        ],
                      },
                      (btnId) => pushAndShow('showPopup', btnId || 'close', `گزینه انتخاب‌شده: ${btnId || 'بستن'}`),
                    );
                    if (!shown) onShowToast('پاپ‌آپ چندگزینه‌ای ویژه برنامک ایتا است.');
                  }}
                  className="min-h-[40px] px-3.5 rounded-xl border border-[var(--border)] text-xs font-semibold cursor-pointer"
                >
                  پاپ‌آپ چنددکمه‌ای
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!wa?.showScanQrPopup) {
                      onShowToast('اسکنر QR بومی داخل ایتا فعال می‌شود.');
                      return;
                    }
                    wa.showScanQrPopup({text: 'کد QR را روبه‌روی دوربین قرار دهید'}, (text) => {
                      setQrResult(text);
                      pushAndShow('qrTextReceived', text, 'کد QR خوانده شد.');
                      return true;
                    });
                  }}
                  className="min-h-[40px] px-3.5 rounded-xl bg-[#F4F6F4] dark:bg-[#1B2925] text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <QrCode className="h-3.5 w-3.5" />
                  اسکن QR
                </button>
                <button
                  type="button"
                  onClick={() => {
                    readEitaaClipboard((text, source) => {
                      if (!text) {
                        onShowToast('کلیپ‌بورد خالی است یا اجازه خواندن داده نشد.');
                        return;
                      }
                      setClipboardText(text);
                      pushAndShow('readTextFromClipboard', source, 'متن از کلیپ‌بورد خوانده شد.');
                    });
                  }}
                  className="min-h-[40px] px-3.5 rounded-xl bg-[#F4F6F4] dark:bg-[#1B2925] text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Copy className="h-3.5 w-3.5" />
                  خواندن کلیپ‌بورد
                </button>
              </div>
              {qrResult && <p className="text-xs font-mono bg-[#F4F6F4] dark:bg-[#1B2925] p-2.5 rounded-xl break-all">{qrResult}</p>}
              {clipboardText && (
                <div className="text-xs bg-[#F4F6F4] dark:bg-[#1B2925] p-2.5 rounded-xl break-words">
                  <span className="block text-[10px] text-[var(--ink-muted)] mb-1">متن خوانده‌شده از کلیپ‌بورد:</span>
                  {clipboardText}
                </div>
              )}
            </div>

            {/* SendData (max 4096 bytes) */}
            <div className="sanctuary-surface rounded-3xl p-5 sm:p-6 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm sm:text-base font-bold">ارسال داده به ایتا (sendData)</h3>
                <span
                  className={`text-[11px] tabular-nums font-semibold ${
                    sendDataBytes > 4096 ? 'text-[#9E473C]' : 'text-[var(--ink-muted)]'
                  }`}
                >
                  {toPersianDigits(sendDataBytes)} / ۴۰۹۶ بایت
                </span>
              </div>
              <textarea
                rows={2}
                value={sendDataPayload}
                onChange={(e) => setSendDataPayload(e.target.value)}
                dir="ltr"
                className="w-full rounded-xl border border-[var(--border)] bg-[#F4F6F4] dark:bg-[#0C1311] p-2.5 text-xs font-mono"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={sendDataBytes === 0 || sendDataBytes > 4096}
                  onClick={() => {
                    const res = sendEitaaWebAppData(sendDataPayload);
                    if (res.sent) {
                      setSendDataResult(`با موفقیت ارسال شد (${toPersianDigits(res.bytes)} بایت).`);
                    } else if (res.reason === 'too_large') {
                      setSendDataResult('حجم داده از ۴۰۹۶ بایت بیشتر است.');
                    } else if (res.reason === 'not_in_eitaa') {
                      setSendDataResult('ارسال sendData فقط هنگام باز شدن برنامک داخل ایتا فعال می‌شود.');
                    } else {
                      setSendDataResult('امکان ارسال وجود نداشت.');
                    }
                    refreshEvents();
                  }}
                  className="min-h-[40px] px-4 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0C1311] text-xs font-bold cursor-pointer disabled:opacity-45 inline-flex items-center gap-1.5"
                >
                  <Send className="h-3.5 w-3.5" />
                  ارسال داده (sendData)
                </button>
              </div>
              {sendDataResult && <p className="text-[11px] text-[var(--ink-muted)]">{sendDataResult}</p>}
            </div>

            {/* Links, Download & ShareText */}
            <div className="sanctuary-surface rounded-3xl p-5 sm:p-6 space-y-3">
              <h3 className="text-sm sm:text-base font-bold">مدیریت لینک، دانلود و اشتراک‌گذاری متن در ایتا</h3>
              <input
                type="url"
                value={customLink}
                onChange={(e) => setCustomLink(e.target.value)}
                dir="ltr"
                className="w-full min-h-[40px] rounded-xl border border-[var(--border)] bg-[#F4F6F4] dark:bg-[#0C1311] px-3 text-xs"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => openExternalLink(customLink, {try_instant_view: true})}
                  className="min-h-[38px] px-3 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0C1311] text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  باز کردن لینک (Instant View)
                </button>
                <button
                  type="button"
                  onClick={() => openExternalLink(customLink, {try_browser: true})}
                  className="min-h-[38px] px-3 rounded-xl border border-[var(--border)] text-xs font-semibold cursor-pointer"
                >
                  باز در مرورگر
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadWithEitaa(
                      `${window.location.origin}/icon.svg`,
                      'aramesh-icon.svg',
                    )
                  }
                  className="min-h-[38px] px-3 rounded-xl border border-[var(--border)] text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Download className="h-3.5 w-3.5" />
                  تست دانلود فایل
                </button>
              </div>

              <div className="pt-2 border-t border-[var(--border)] space-y-2">
                <textarea
                  rows={2}
                  value={shareText}
                  onChange={(e) => setShareText(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[#F4F6F4] dark:bg-[#0C1311] p-2.5 text-xs"
                />
                <input
                  type="url"
                  value={shareUrl}
                  onChange={(e) => setShareUrl(e.target.value)}
                  dir="ltr"
                  placeholder="آدرس لینک همراه (اختیاری)"
                  className="w-full min-h-[38px] rounded-xl border border-[var(--border)] bg-[#F4F6F4] dark:bg-[#0C1311] px-3 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    const shared = shareInEitaa(shareText, shareUrl);
                    onShowToast(shared ? 'پنجره اشتراک‌گذاری ایتا باز شد.' : 'متن در حافظه کپی شد.');
                    refreshEvents();
                  }}
                  className="min-h-[40px] px-4 rounded-xl bg-[#E2F1EE] dark:bg-[#1B332E] text-[#14635C] dark:text-[#78C6B7] text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  اشتراک متن در ایتا (ShareText)
                </button>
              </div>
            </div>
          </div>

          {/* FloatingButton Link Builder & Live Event Log */}
          <div className="lg:col-span-6 space-y-5">
            <div className="sanctuary-surface rounded-3xl p-5 sm:p-6 space-y-3">
              <h3 className="text-sm sm:text-base font-bold">سازنده لینک دکمه شیشه‌ای و start_param</h3>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <input
                  type="text"
                  value={floatUser}
                  onChange={(e) => setFloatUser(e.target.value)}
                  placeholder="نام کاربری برنامه"
                  dir="ltr"
                  className="min-h-[38px] rounded-xl border border-[var(--border)] bg-[#F4F6F4] dark:bg-[#0C1311] px-3"
                />
                <input
                  type="text"
                  value={floatShort}
                  onChange={(e) => setFloatShort(e.target.value)}
                  placeholder="نام کوتاه برنامک"
                  dir="ltr"
                  className="min-h-[38px] rounded-xl border border-[var(--border)] bg-[#F4F6F4] dark:bg-[#0C1311] px-3"
                />
                <select
                  value={floatStartParam}
                  onChange={(e) => setFloatStartParam(e.target.value)}
                  className="min-h-[38px] rounded-xl border border-[var(--border)] bg-[#F4F6F4] dark:bg-[#0C1311] px-2.5"
                >
                  <option value="games">بازی‌های آرامش (games)</option>
                  <option value="breath">تنفس (breath)</option>
                  <option value="companion">همدل هوشمند (chat)</option>
                  <option value="mood">دماسنج حال (mood)</option>
                  <option value="worry">صندوقچه نگرانی (worry)</option>
                  <option value="experts">روان‌شناسان (experts)</option>
                  <option value="estekhareh">استخاره (estekhareh)</option>
                  <option value="hafez">فال حافظ (hafez)</option>
                </select>
                <input
                  type="text"
                  value={floatBtnLabel}
                  onChange={(e) => setFloatBtnLabel(e.target.value)}
                  placeholder="متن دکمه شیشه‌ای"
                  className="min-h-[38px] rounded-xl border border-[var(--border)] bg-[#F4F6F4] dark:bg-[#0C1311] px-3"
                />
              </div>
              <div className="p-3 rounded-xl bg-[#F4F6F4] dark:bg-[#1B2925] font-mono text-[11px] break-all" dir="ltr">
                {floatingLink}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(floatingLink).catch(() => {});
                    setCopiedLink(true);
                    window.setTimeout(() => setCopiedLink(false), 1800);
                    onShowToast('لینک دکمه شیشه‌ای کپی شد.');
                  }}
                  className="min-h-[38px] px-3.5 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#0C1311] text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                >
                  {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  کپی لینک
                </button>
                <button
                  type="button"
                  onClick={() => openEitaaDeepLink(floatingLink)}
                  className="min-h-[38px] px-3.5 rounded-xl border border-[var(--border)] text-xs font-semibold cursor-pointer"
                >
                  باز کردن لینک در ایتا
                </button>
              </div>
            </div>

            <div className="sanctuary-surface rounded-3xl p-5 sm:p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm sm:text-base font-bold">رویدادهای دریافتی (onEvent)</h3>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={refreshEvents}
                    aria-label="تازه‌سازی رویدادها"
                    className="h-8 w-8 rounded-lg bg-[#F4F6F4] dark:bg-[#1B2925] flex items-center justify-center cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      clearEitaaEventLog();
                      setEvents([]);
                    }}
                    aria-label="پاک کردن رویدادها"
                    className="h-8 w-8 rounded-lg bg-[#F6E8E5] dark:bg-[#311F1C] text-[#9E473C] flex items-center justify-center cursor-pointer"
                  >
                    <Square className="h-3 w-3 fill-current" />
                  </button>
                </div>
              </div>
              {events.length === 0 ? (
                <p className="text-xs text-[var(--ink-muted)]">
                  هنوز رویدادی ثبت نشده است؛ تغییر تم، دکمه‌ها، سنسورها یا لینک‌ها اینجا نمایش داده می‌شوند.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                  {events.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#F4F6F4] dark:bg-[#1B2925] text-[11px]"
                    >
                      <div className="min-w-0">
                        <strong className="font-mono text-[#14635C] dark:text-[#78C6B7]">{ev.event}</strong>
                        {ev.detail && <span className="text-[var(--ink-muted)] mr-1.5 break-all">{ev.detail}</span>}
                      </div>
                      <span className="shrink-0 tabular-nums text-[var(--ink-muted)]">{ev.at}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
