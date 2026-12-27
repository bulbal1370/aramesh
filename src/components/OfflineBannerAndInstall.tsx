import {useEffect, useState} from 'react';
import {Download, WifiOff} from 'lucide-react';
import {getEitaaWebApp, isInsideEitaa, logEitaaEvent, triggerHaptic} from '../lib/eitaaSdk';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{outcome: 'accepted' | 'dismissed'; platform: string}>;
}

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const on = () => setIsOnline(true);
    const off = () => setIsOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  return isOnline;
}

export function OfflineBanner() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 md:bottom-5 left-4 right-4 sm:right-auto z-50 flex items-center gap-2 rounded-2xl bg-[#9E6A1C] text-white px-4 py-2.5 text-xs font-semibold shadow-lg"
    >
      <WifiOff className="h-4 w-4 shrink-0" />
      <span>حالت بدون اینترنت: تنفس، صداهای طبیعت، تمرکز و دفترچه کاملاً کار می‌کنند.</span>
    </div>
  );
}

export function PWAInstallButton() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as {standalone?: boolean}).standalone === true;
    setIsInstalled(standalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const wa = getEitaaWebApp();
    if (wa && isInsideEitaa() && typeof wa.checkHomeScreenStatus === 'function') {
      try {
        wa.checkHomeScreenStatus((status) => {
          if (status === 'added') setIsInstalled(true);
        });
      } catch {
        // ignore unsupported client
      }
    }

    const handleBefore = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBefore);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBefore);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  if (isInstalled) {
    return (
      <p className="text-xs font-medium text-[#0F6B5C] dark:text-[#75C2B2]">
        برنامه روی دستگاه شما نصب شده است و بدون اینترنت هم باز می‌شود.
      </p>
    );
  }

  const handleInstall = async () => {
    const wa = getEitaaWebApp();
    if (wa && isInsideEitaa() && typeof wa.addToHomeScreen === 'function') {
      try {
        triggerHaptic('select');
        wa.addToHomeScreen();
        logEitaaEvent('addToHomeScreen', 'pwa_button');
        return;
      } catch {
        // fall through to standard browser prompt
      }
    }
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const {outcome} = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setIsInstalled(true);
        setDeferredPrompt(null);
      }
      return;
    }
    setShowIOSGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleInstall()}
        className="w-full min-h-[44px] px-4 inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F6B5C] dark:bg-[#75C2B2] text-white dark:text-[#0C1311] text-xs font-bold cursor-pointer"
      >
        <Download className="h-4 w-4" />
        <span>نصب آرامش روی صفحه اصلی گوشی</span>
      </button>

      {showIOSGuide && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#141F1C] border border-[#DFE6E1] dark:border-[#23332F] p-6 space-y-4">
            <h3 className="text-base font-bold text-[#17211F] dark:text-[#EEF2F0]">
              راهنمای نصب روی گوشی
            </h3>
            <p className="text-sm text-[#52605C] dark:text-[#9EB0AA] leading-relaxed">
              {isIOS
                ? 'در مرورگر Safari دکمه اشتراک‌گذاری (Share) را بزن و گزینه «Add to Home Screen» را انتخاب کن.'
                : 'از منوی سه نقطه بالای مرورگر، گزینه «نصب برنامه» یا «Add to Home screen» را انتخاب کن تا آرامش بدون اینترنت هم باز شود.'}
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full min-h-[42px] rounded-xl bg-[#0F6B5C] dark:bg-[#75C2B2] text-white dark:text-[#0C1311] text-sm font-semibold cursor-pointer"
            >
              متوجه شدم
            </button>
          </div>
        </div>
      )}
    </>
  );
}
