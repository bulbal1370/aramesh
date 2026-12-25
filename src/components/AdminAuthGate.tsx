import {Loader2, LogIn, LogOut, ShieldAlert, ShieldCheck, UserRound} from 'lucide-react';
import {useAuth} from './AuthContext';

interface AdminAuthGateProps {
  onBackToProfile: () => void;
  children: React.ReactNode;
}

export function AdminAuthGate({onBackToProfile, children}: AdminAuthGateProps) {
  const {
    user,
    profile,
    authReady,
    signingIn,
    isAdmin,
    isSuspended,
    authError,
    signInWithGoogle,
    signOutUser,
  } = useAuth();

  if (!authReady) {
    return (
      <div className="sanctuary-surface rounded-3xl p-10 flex flex-col items-center justify-center gap-3 text-center">
        <Loader2 className="h-7 w-7 animate-spin text-[#14635C] dark:text-[#78C6B7]" />
        <p className="text-sm font-medium text-[#6E675C] dark:text-[#9EB0AA]">
          در حال بررسی وضعیت دسترسی ادمین...
        </p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-lg mx-auto sanctuary-surface rounded-3xl p-6 sm:p-8 text-center space-y-5">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E3F4F0] dark:bg-[#19302B] text-[#14635C] dark:text-[#78C6B7]">
          <ShieldCheck className="h-7 w-7" />
        </span>
        <div className="space-y-2">
          <h2 className="text-lg sm:text-xl font-bold text-[#221F1A] dark:text-[#F4EFE6]">
            ورود به داشبورد ادمین
          </h2>
          <p className="text-xs sm:text-sm text-[#6E675C] dark:text-[#9EB0AA] leading-relaxed">
            بخش مدیریت کاربران، تعیین نقش ادمین، مشاوران و تعرفه‌ها فقط برای مدیران تأییدشده باز می‌شود. لطفاً با حساب گوگل مدیر وارد شوید.
          </p>
        </div>

        {authError && (
          <div className="rounded-2xl bg-[#F6E8E5] dark:bg-[#311F1C] text-[#9E473C] dark:text-[#E1988E] px-4 py-3 text-xs font-medium">
            {authError}
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <button
            type="button"
            disabled={signingIn}
            onClick={() => void signInWithGoogle()}
            className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-sm font-bold cursor-pointer disabled:opacity-60"
          >
            {signingIn ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <LogIn className="h-4 w-4" />
            )}
            <span>{signingIn ? 'در حال ورود...' : 'ورود با حساب گوگل'}</span>
          </button>
          <button
            type="button"
            onClick={onBackToProfile}
            className="min-h-[48px] px-4 inline-flex items-center justify-center gap-2 rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] text-sm font-semibold text-[#5C5347] dark:text-[#C2CFCB] cursor-pointer"
          >
            <UserRound className="h-4 w-4" />
            <span>بازگشت به داشبورد کاربر</span>
          </button>
        </div>
      </div>
    );
  }

  if (isSuspended || !isAdmin) {
    return (
      <div className="max-w-lg mx-auto sanctuary-surface rounded-3xl p-6 sm:p-8 text-center space-y-5">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F6E8E5] dark:bg-[#311F1C] text-[#9E473C] dark:text-[#E1988E]">
          <ShieldAlert className="h-7 w-7" />
        </span>
        <div className="space-y-2">
          <h2 className="text-lg sm:text-xl font-bold text-[#221F1A] dark:text-[#F4EFE6]">
            {isSuspended ? 'حساب کاربری شما تعلیق شده است' : 'دسترسی مخصوص مدیران'}
          </h2>
          <p className="text-xs sm:text-sm text-[#6E675C] dark:text-[#9EB0AA] leading-relaxed">
            {isSuspended
              ? 'این حساب در حال حاضر توسط مدیر غیرفعال شده است. برای فعال‌سازی مجدد با مدیر سامانه هماهنگ کنید.'
              : `شما با ایمیل ${user.email || ''} وارد شده‌اید، اما نقش ادمین برای این حساب فعال نیست. برای ورود به داشبورد ادمین، یکی از مدیران باید نقش ادمین را به حساب شما بدهد.`}
          </p>
          {profile && (
            <p className="text-xs font-medium text-[#7A6F61] dark:text-[#8B9992]">
              نقش فعلی: {profile.role === 'admin' ? 'ادمین' : 'کاربر عادی'}
            </p>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <button
            type="button"
            onClick={onBackToProfile}
            className="flex-1 min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-sm font-bold cursor-pointer"
          >
            <UserRound className="h-4 w-4" />
            <span>رفتن به داشبورد کاربر</span>
          </button>
          <button
            type="button"
            onClick={() => void signOutUser()}
            className="min-h-[46px] px-4 inline-flex items-center justify-center gap-2 rounded-xl border border-[#E4DACA] dark:border-[#2A3B37] text-sm font-semibold text-[#9E473C] dark:text-[#E1988E] cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            <span>خروج / تغییر حساب</span>
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
