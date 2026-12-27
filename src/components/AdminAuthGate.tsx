import {useState, type FormEvent} from 'react';
import {
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  LogIn,
  ShieldCheck,
  ShieldPlus,
  UserRound,
} from 'lucide-react';
import {useAdminAuth} from './AdminAuthContext';

interface AdminAuthGateProps {
  onBackToProfile: () => void;
  children: React.ReactNode;
}

export function AdminAuthGate({onBackToProfile, children}: AdminAuthGateProps) {
  const {
    ready,
    busy,
    needsSetup,
    envOverride,
    authenticated,
    error,
    clearError,
    setup,
    login,
  } = useAdminAuth();

  // First-run setup fields
  const [setupUsername, setSetupUsername] = useState('admin');
  const [setupDisplayName, setSetupDisplayName] = useState('مدیر اصلی');
  const [setupEmail, setSetupEmail] = useState('');
  const [setupPassword, setSetupPassword] = useState('');
  const [setupConfirm, setSetupConfirm] = useState('');
  const [showSetupPassword, setShowSetupPassword] = useState(false);

  // Login fields
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  const [localError, setLocalError] = useState<string | null>(null);

  if (!ready) {
    return (
      <div className="sanctuary-surface rounded-3xl p-10 flex flex-col items-center justify-center gap-3 text-center">
        <Loader2 className="h-7 w-7 animate-spin text-[#14635C] dark:text-[#78C6B7]" />
        <p className="text-sm font-medium text-[#6E675C] dark:text-[#9EB0AA]">
          در حال بررسی وضعیت ورود ادمین...
        </p>
      </div>
    );
  }

  if (authenticated) {
    return <>{children}</>;
  }

  const activeError = localError || error;

  const handleSetupSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearError();

    const username = setupUsername.trim();
    const displayName = setupDisplayName.trim();
    const email = setupEmail.trim();

    if (!/^[a-zA-Z0-9._-]{3,32}$/.test(username)) {
      setLocalError('نام کاربری باید بین ۳ تا ۳۲ حرف انگلیسی، عدد یا . _ - باشد.');
      return;
    }
    if (displayName.length < 2) {
      setLocalError('لطفاً نام نمایشی مدیر را وارد کنید.');
      return;
    }
    if (setupPassword.length < 8) {
      setLocalError('کلمه عبور باید حداقل ۸ کاراکتر باشد.');
      return;
    }
    if (setupPassword !== setupConfirm) {
      setLocalError('تکرار کلمه عبور با کلمه عبور یکسان نیست.');
      return;
    }

    const ok = await setup({
      username,
      displayName,
      email: email || undefined,
      password: setupPassword,
    });
    if (ok) {
      setSetupPassword('');
      setSetupConfirm('');
    }
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearError();

    const username = loginUsername.trim();
    if (!username || !loginPassword) {
      setLocalError('نام کاربری و کلمه عبور را وارد کنید.');
      return;
    }

    const ok = await login(username, loginPassword);
    if (ok) {
      setLoginPassword('');
    }
  };

  if (needsSetup) {
    return (
      <div className="max-w-lg mx-auto sanctuary-surface rounded-3xl p-6 sm:p-8 space-y-5">
        <div className="text-center space-y-2.5">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E3F4F0] dark:bg-[#19302B] text-[#14635C] dark:text-[#78C6B7]">
            <ShieldPlus className="h-7 w-7" />
          </span>
          <h2 className="text-lg sm:text-xl font-bold text-[#221F1A] dark:text-[#F4EFE6]">
            راه‌اندازی اولیه حساب ادمین
          </h2>
          <p className="text-xs sm:text-sm text-[#6E675C] dark:text-[#9EB0AA] leading-relaxed">
            هنوز حساب ادمین اصلی ساخته نشده است. نام کاربری و کلمه عبور خود را یک‌بار تعیین کنید تا بعداً بتوانید سایر کاربران و مدیران را تعریف و مدیریت کنید.
          </p>
        </div>

        <form onSubmit={(e) => void handleSetupSubmit(e)} className="space-y-3.5" autoComplete="off">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1.5">
              <span className="text-xs font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                نام کاربری (انگلیسی)
              </span>
              <div className="relative">
                <UserRound className="h-4 w-4 text-[#7A6F61] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  dir="ltr"
                  value={setupUsername}
                  onChange={(e) => {
                    setSetupUsername(e.target.value);
                    setLocalError(null);
                  }}
                  placeholder="admin"
                  autoComplete="username"
                  className="w-full min-h-[46px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#101716] pr-9 pl-3 text-sm text-[#221F1A] dark:text-[#F4EFE6] text-left"
                />
              </div>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                نام نمایشی
              </span>
              <input
                type="text"
                value={setupDisplayName}
                onChange={(e) => {
                  setSetupDisplayName(e.target.value);
                  setLocalError(null);
                }}
                placeholder="مدیر اصلی"
                className="w-full min-h-[46px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#101716] px-3.5 text-sm text-[#221F1A] dark:text-[#F4EFE6]"
              />
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-bold text-[#221F1A] dark:text-[#F4EFE6]">
              ایمیل (اختیاری)
            </span>
            <input
              type="email"
              dir="ltr"
              value={setupEmail}
              onChange={(e) => setSetupEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full min-h-[46px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#101716] px-3.5 text-sm text-[#221F1A] dark:text-[#F4EFE6] text-left"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-bold text-[#221F1A] dark:text-[#F4EFE6]">
              کلمه عبور (حداقل ۸ کاراکتر)
            </span>
            <div className="relative">
              <Lock className="h-4 w-4 text-[#7A6F61] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type={showSetupPassword ? 'text' : 'password'}
                dir="ltr"
                value={setupPassword}
                onChange={(e) => {
                  setSetupPassword(e.target.value);
                  setLocalError(null);
                }}
                autoComplete="new-password"
                placeholder="••••••••"
                className="w-full min-h-[46px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#101716] pr-9 pl-11 text-sm text-[#221F1A] dark:text-[#F4EFE6] text-left"
              />
              <button
                type="button"
                aria-label={showSetupPassword ? 'مخفی کردن کلمه عبور' : 'نمایش کلمه عبور'}
                onClick={() => setShowSetupPassword((v) => !v)}
                className="absolute left-2 top-1/2 -translate-y-1/2 h-9 w-9 rounded-lg flex items-center justify-center text-[#7A6F61] cursor-pointer"
              >
                {showSetupPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-bold text-[#221F1A] dark:text-[#F4EFE6]">
              تکرار کلمه عبور
            </span>
            <div className="relative">
              <KeyRound className="h-4 w-4 text-[#7A6F61] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type={showSetupPassword ? 'text' : 'password'}
                dir="ltr"
                value={setupConfirm}
                onChange={(e) => {
                  setSetupConfirm(e.target.value);
                  setLocalError(null);
                }}
                autoComplete="new-password"
                placeholder="••••••••"
                className="w-full min-h-[46px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#101716] pr-9 pl-3.5 text-sm text-[#221F1A] dark:text-[#F4EFE6] text-left"
              />
            </div>
          </label>

          {activeError && (
            <div className="rounded-2xl bg-[#F6E8E5] dark:bg-[#311F1C] text-[#9E473C] dark:text-[#E1988E] px-4 py-3 text-xs font-semibold">
              {activeError}
            </div>
          )}

          <p className="rounded-xl bg-[#F5EBD7]/70 dark:bg-[#2A2216] text-[#7D581F] dark:text-[#E3BE7A] px-3.5 py-2.5 text-[11px] leading-relaxed">
            پس از ساخت این حساب، فرم راه‌اندازی اولیه برای همیشه قفل می‌شود و ورود به داشبورد ادمین فقط با نام کاربری و کلمه عبور مجاز خواهد بود.
          </p>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="submit"
              disabled={busy}
              className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-sm font-bold cursor-pointer disabled:opacity-60"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
              <span>{busy ? 'در حال ثبت...' : 'ایجاد حساب ادمین و ورود'}</span>
            </button>
            <button
              type="button"
              onClick={onBackToProfile}
              className="min-h-[48px] px-4 inline-flex items-center justify-center gap-2 rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] text-sm font-semibold text-[#5C5347] dark:text-[#C2CFCB] cursor-pointer"
            >
              <UserRound className="h-4 w-4" />
              <span>داشبورد کاربر</span>
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto sanctuary-surface rounded-3xl p-6 sm:p-8 space-y-5">
      <div className="text-center space-y-2.5">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E3F4F0] dark:bg-[#19302B] text-[#14635C] dark:text-[#78C6B7]">
          <ShieldCheck className="h-7 w-7" />
        </span>
        <h2 className="text-lg sm:text-xl font-bold text-[#221F1A] dark:text-[#F4EFE6]">
          ورود به داشبورد ادمین
        </h2>
        <p className="text-xs sm:text-sm text-[#6E675C] dark:text-[#9EB0AA] leading-relaxed">
          برای مدیریت کاربران، تعیین ادمین‌ها، مشاوران و تعرفه‌ها، با نام کاربری و کلمه عبور مدیر وارد شوید.
        </p>
      </div>

      <form onSubmit={(e) => void handleLoginSubmit(e)} className="space-y-3.5">
        <label className="block space-y-1.5">
          <span className="text-xs font-bold text-[#221F1A] dark:text-[#F4EFE6]">
            نام کاربری
          </span>
          <div className="relative">
            <UserRound className="h-4 w-4 text-[#7A6F61] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              dir="ltr"
              value={loginUsername}
              onChange={(e) => {
                setLoginUsername(e.target.value);
                setLocalError(null);
              }}
              placeholder="admin"
              autoComplete="username"
              className="w-full min-h-[46px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#101716] pr-9 pl-3.5 text-sm text-[#221F1A] dark:text-[#F4EFE6] text-left"
            />
          </div>
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs font-bold text-[#221F1A] dark:text-[#F4EFE6]">
            کلمه عبور
          </span>
          <div className="relative">
            <Lock className="h-4 w-4 text-[#7A6F61] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type={showLoginPassword ? 'text' : 'password'}
              dir="ltr"
              value={loginPassword}
              onChange={(e) => {
                setLoginPassword(e.target.value);
                setLocalError(null);
              }}
              placeholder="••••••••"
              autoComplete="current-password"
              className="w-full min-h-[46px] rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#101716] pr-9 pl-11 text-sm text-[#221F1A] dark:text-[#F4EFE6] text-left"
            />
            <button
              type="button"
              aria-label={showLoginPassword ? 'مخفی کردن کلمه عبور' : 'نمایش کلمه عبور'}
              onClick={() => setShowLoginPassword((v) => !v)}
              className="absolute left-2 top-1/2 -translate-y-1/2 h-9 w-9 rounded-lg flex items-center justify-center text-[#7A6F61] cursor-pointer"
            >
              {showLoginPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </label>

        {envOverride && (
          <p className="rounded-xl bg-[#E8F1FA] dark:bg-[#1A2838] text-[#2E5C8A] dark:text-[#82B4E5] px-3.5 py-2 text-[11px] leading-relaxed">
            ورود ادمین اصلی از طریق تنظیمات امن سرور فعال است.
          </p>
        )}

        {activeError && (
          <div className="rounded-2xl bg-[#F6E8E5] dark:bg-[#311F1C] text-[#9E473C] dark:text-[#E1988E] px-4 py-3 text-xs font-semibold">
            {activeError}
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <button
            type="submit"
            disabled={busy}
            className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-sm font-bold cursor-pointer disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
            <span>{busy ? 'در حال بررسی...' : 'ورود به پنل ادمین'}</span>
          </button>
          <button
            type="button"
            onClick={onBackToProfile}
            className="min-h-[48px] px-4 inline-flex items-center justify-center gap-2 rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] text-sm font-semibold text-[#5C5347] dark:text-[#C2CFCB] cursor-pointer"
          >
            <UserRound className="h-4 w-4" />
            <span>داشبورد کاربر</span>
          </button>
        </div>
      </form>
    </div>
  );
}
