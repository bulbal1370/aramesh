import {useEffect, useState} from 'react';
import {Delete, Fingerprint, Lock} from 'lucide-react';
import {getEitaaWebApp, triggerHaptic} from '../lib/eitaaSdk';
import {toPersianDigits} from '../lib/storage';

interface AppLockGateProps {
  expectedPin: string;
  onUnlock: () => void;
}

export function AppLockGate({expectedPin, onUnlock}: AppLockGateProps) {
  const [entry, setEntry] = useState('');
  const [error, setError] = useState(false);
  const [bioReady, setBioReady] = useState(false);

  useEffect(() => {
    const bm = getEitaaWebApp()?.BiometricManager;
    if (!bm) return;
    try {
      bm.init(() => {
        setBioReady(Boolean(bm.isBiometricAvailable));
      });
    } catch {
      setBioReady(false);
    }
  }, []);

  const handleBiometricUnlock = () => {
    const bm = getEitaaWebApp()?.BiometricManager;
    if (!bm) return;
    const runAuth = () => {
      bm.authenticate({reason: 'باز کردن قفل حریم خصوصی آرامش'}, (ok) => {
        if (ok) {
          triggerHaptic('success');
          onUnlock();
        } else {
          triggerHaptic('error');
        }
      });
    };
    if (!bm.isAccessGranted) {
      bm.requestAccess({reason: 'دسترسی به اثر انگشت برای باز کردن قفل آرامش'}, (granted) => {
        if (granted) runAuth();
      });
    } else {
      runAuth();
    }
  };

  const handleDigit = (d: string) => {
    if (entry.length >= 4) return;
    triggerHaptic('light');
    setError(false);
    const next = entry + d;
    setEntry(next);
    if (next.length === 4) {
      if (next === expectedPin) {
        triggerHaptic('success');
        window.setTimeout(() => onUnlock(), 120);
      } else {
        triggerHaptic('error');
        setError(true);
        window.setTimeout(() => setEntry(''), 400);
      }
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F4F6F4] dark:bg-[#0C1311] p-4">
      <div className="w-full max-w-xs sanctuary-surface rounded-3xl p-6 sm:p-7 text-center space-y-6">
        <div className="space-y-2">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E3F4F0] dark:bg-[#19302B] text-[#0F6B5C] dark:text-[#75C2B2]">
            <Lock className="h-6 w-6" />
          </span>
          <h1 className="text-lg font-bold text-[#17211F] dark:text-[#EEF2F0]">
            قفل حریم خصوصی آرامش
          </h1>
          <p className="text-xs text-[#6E7D79] dark:text-[#849690]">
            رمز ۴ رقمی خودت را وارد کن{bioReady ? ' یا با اثر انگشت باز کن' : ' (بدون نیاز به شماره تلفن)'}
          </p>
        </div>

        <div className="flex justify-center gap-3" dir="ltr">
          {[0, 1, 2, 3].map((i) => (
            <span
              key={i}
              className={`h-4 w-4 rounded-full transition-colors ${
                error
                  ? 'bg-[#B84237]'
                  : i < entry.length
                    ? 'bg-[#0F6B5C] dark:bg-[#75C2B2]'
                    : 'bg-[#DCE4DF] dark:bg-[#283B35]'
              }`}
            />
          ))}
        </div>

        {error && (
          <p className="text-xs font-semibold text-[#B84237] -mt-3">
            رمز اشتباه بود، دوباره امتحان کن.
          </p>
        )}

        <div className="grid grid-cols-3 gap-2.5" dir="ltr">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => handleDigit(d)}
              className="h-14 rounded-2xl bg-[#F4F6F4] dark:bg-[#1B2925] text-lg font-bold text-[#17211F] dark:text-[#EEF2F0] hover:bg-[#E3F4F0] dark:hover:bg-[#243A33] cursor-pointer tabular-nums"
            >
              {toPersianDigits(d)}
            </button>
          ))}
          {bioReady ? (
            <button
              type="button"
              onClick={handleBiometricUnlock}
              aria-label="باز کردن با اثر انگشت"
              title="ورود با اثر انگشت ایتا"
              className="h-14 rounded-2xl bg-[#E3F4F0] dark:bg-[#19302B] flex items-center justify-center text-[#0F6B5C] dark:text-[#75C2B2] cursor-pointer"
            >
              <Fingerprint className="h-6 w-6" />
            </button>
          ) : (
            <div />
          )}
          <button
            type="button"
            onClick={() => handleDigit('0')}
            className="h-14 rounded-2xl bg-[#F4F6F4] dark:bg-[#1B2925] text-lg font-bold text-[#17211F] dark:text-[#EEF2F0] hover:bg-[#E3F4F0] dark:hover:bg-[#243A33] cursor-pointer tabular-nums"
          >
            ۰
          </button>
          <button
            type="button"
            onClick={() => {
              triggerHaptic('soft');
              setError(false);
              setEntry((e) => e.slice(0, -1));
            }}
            aria-label="پاک کردن"
            className="h-14 rounded-2xl bg-[#F4F6F4] dark:bg-[#1B2925] flex items-center justify-center text-[#52605C] dark:text-[#9EB0AA] cursor-pointer"
          >
            <Delete className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
