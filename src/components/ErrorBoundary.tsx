import {Component, type ErrorInfo, type ReactNode} from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<{children: ReactNode}, ErrorBoundaryState> {
  state: ErrorBoundaryState = {hasError: false};

  static getDerivedStateFromError(): ErrorBoundaryState {
    return {hasError: true};
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('App ErrorBoundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-dvh flex items-center justify-center bg-[#FAF6F0] dark:bg-[#101716] p-6"
        >
          <div className="max-w-sm w-full rounded-3xl bg-[#FFFDF9] dark:bg-[#182220] border border-[#E4DACA] dark:border-[#2A3B37] p-6 text-center space-y-4">
            <h1 className="text-lg font-bold text-[#221F1A] dark:text-[#F4EFE6]">
              مشکلی در نمایش صفحه پیش آمد
            </h1>
            <p className="text-sm text-[#6E675C] dark:text-[#9EB0AA] leading-relaxed">
              لطفاً یک بار صفحه را تازه کنید تا برنامه دوباره آماده شود.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full min-h-[44px] rounded-xl bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] text-sm font-bold cursor-pointer"
            >
              تازه‌سازی صفحه
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
