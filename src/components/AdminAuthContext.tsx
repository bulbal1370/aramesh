import {createContext, useCallback, useContext, useEffect, useState} from 'react';
import {
  clearAdminBearerToken,
  getAdminAuthStatus,
  loginAdminWithPassword,
  logoutAdminSession,
  setupInitialAdmin,
  type AdminSessionUser,
} from '../lib/adminAuthClient';

interface AdminAuthContextValue {
  ready: boolean;
  busy: boolean;
  needsSetup: boolean;
  envOverride: boolean;
  authenticated: boolean;
  currentAdmin: AdminSessionUser | null;
  error: string | null;
  clearError: () => void;
  refreshStatus: () => Promise<void>;
  setup: (payload: {
    username: string;
    displayName: string;
    email?: string;
    password: string;
  }) => Promise<boolean>;
  login: (username: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

export function AdminAuthProvider({children}: {children: React.ReactNode}) {
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [envOverride, setEnvOverride] = useState(false);
  const [currentAdmin, setCurrentAdmin] = useState<AdminSessionUser | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refreshStatus = useCallback(async () => {
    const status = await getAdminAuthStatus();
    setEnvOverride(status.envOverride);
    setNeedsSetup(status.needsSetup);
    if (status.authenticated && status.currentAdmin) {
      setCurrentAdmin(status.currentAdmin);
    } else {
      clearAdminBearerToken();
      setCurrentAdmin(null);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  const setup = useCallback(
    async (payload: {
      username: string;
      displayName: string;
      email?: string;
      password: string;
    }): Promise<boolean> => {
      setBusy(true);
      setError(null);
      try {
        const res = await setupInitialAdmin(payload);
        if (!res.ok || !res.currentAdmin) {
          setError(res.error || 'راه‌اندازی اولیه حساب ادمین ناموفق بود.');
          return false;
        }
        setCurrentAdmin(res.currentAdmin);
        setNeedsSetup(false);
        return true;
      } catch {
        setError('اتصال به سرور برقرار نشد.');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [],
  );

  const login = useCallback(async (username: string, password: string): Promise<boolean> => {
    setBusy(true);
    setError(null);
    try {
      const res = await loginAdminWithPassword(username, password);
      if (!res.ok || !res.currentAdmin) {
        setError(res.error || 'نام کاربری یا کلمه عبور نادرست است.');
        return false;
      }
      setCurrentAdmin(res.currentAdmin);
      return true;
    } catch {
      setError('اتصال به سرور برقرار نشد.');
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  const logout = useCallback(async () => {
    setBusy(true);
    try {
      await logoutAdminSession();
      setCurrentAdmin(null);
      setError(null);
      await refreshStatus();
    } finally {
      setBusy(false);
    }
  }, [refreshStatus]);

  return (
    <AdminAuthContext.Provider
      value={{
        ready,
        busy,
        needsSetup,
        envOverride,
        authenticated: Boolean(currentAdmin),
        currentAdmin,
        error,
        clearError: () => setError(null),
        refreshStatus,
        setup,
        login,
        logout,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth(): AdminAuthContextValue {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error('useAdminAuth must be used inside AdminAuthProvider');
  }
  return ctx;
}
