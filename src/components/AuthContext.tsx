import {createContext, useCallback, useContext, useEffect, useState} from 'react';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {auth, isOfflineError} from '../lib/firebase';
import {
  checkUserIsAdmin,
  fetchCloudUserProfile,
  isBootstrapAdminEmail,
  syncSignedInUser,
  updateOwnCloudProfile,
  type CloudUserRecord,
} from '../lib/userDirectory';

function buildFallbackProfile(
  firebaseUser: User,
  storagePreference: 'local' | 'server',
): CloudUserRecord {
  const nowIso = new Date().toISOString();
  const email = firebaseUser.email || '';
  return {
    uid: firebaseUser.uid,
    displayName: firebaseUser.displayName || email.split('@')[0] || 'کاربر آرامش',
    email,
    photoURL: firebaseUser.photoURL || undefined,
    role: isBootstrapAdminEmail(email, firebaseUser.emailVerified) ? 'admin' : 'user',
    status: 'active',
    storagePreference,
    createdAt: nowIso,
    updatedAt: nowIso,
    lastLoginAt: nowIso,
  };
}

interface AuthContextValue {
  user: User | null;
  profile: CloudUserRecord | null;
  authReady: boolean;
  signingIn: boolean;
  isAdmin: boolean;
  isBootstrapAdmin: boolean;
  isSuspended: boolean;
  authError: string | null;
  clearAuthError: () => void;
  signInWithGoogle: (storagePreference?: 'local' | 'server') => Promise<boolean>;
  signOutUser: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateStoragePref: (pref: 'local' | 'server') => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({children}: {children: React.ReactNode}) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<CloudUserRecord | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [needsCloudRetry, setNeedsCloudRetry] = useState(false);

  const hydrateUser = useCallback(
    async (firebaseUser: User | null, storagePreference: 'local' | 'server' = 'local') => {
      if (!firebaseUser) {
        setUser(null);
        setProfile(null);
        setIsAdmin(false);
        setNeedsCloudRetry(false);
        return;
      }
      setUser(firebaseUser);
      try {
        const [syncedProfile, adminFlag] = await Promise.all([
          syncSignedInUser(firebaseUser, storagePreference),
          checkUserIsAdmin(firebaseUser),
        ]);
        setProfile(syncedProfile);
        setIsAdmin(adminFlag && syncedProfile.status !== 'suspended');
        setAuthError(null);
        setNeedsCloudRetry(false);
      } catch (err) {
        const bootstrap = isBootstrapAdminEmail(firebaseUser.email, firebaseUser.emailVerified);
        if (isOfflineError(err)) {
          setProfile((prev) => prev || buildFallbackProfile(firebaseUser, storagePreference));
          setIsAdmin(bootstrap);
          setAuthError(null);
          setNeedsCloudRetry(true);
          return;
        }
        console.error('Failed to hydrate signed-in user:', err);
        setIsAdmin(bootstrap);
        setAuthError('دریافت اطلاعات حساب انجام نشد. لطفاً دوباره تلاش کنید.');
      }
    },
    [],
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      await hydrateUser(firebaseUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, [hydrateUser]);

  useEffect(() => {
    if (!needsCloudRetry) return;
    const onOnline = () => {
      if (auth.currentUser) {
        void hydrateUser(auth.currentUser);
      }
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [needsCloudRetry, hydrateUser]);

  const signInWithGoogle = useCallback(
    async (storagePreference: 'local' | 'server' = 'local'): Promise<boolean> => {
      setSigningIn(true);
      setAuthError(null);
      try {
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({prompt: 'select_account'});
        const cred = await signInWithPopup(auth, provider);
        await hydrateUser(cred.user, storagePreference);
        return true;
      } catch (err: unknown) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as {code?: string}).code)
            : '';
        if (code === 'auth/popup-closed-by-user') {
          setAuthError('پنجره ورود بسته شد. هر زمان آماده بودید دوباره تلاش کنید.');
        } else if (code === 'auth/popup-blocked') {
          setAuthError('مرورگر پنجره ورود را مسدود کرد. اجازه باز شدن پنجره (Popup) را بدهید.');
        } else {
          setAuthError('ورود با حساب گوگل انجام نشد. لطفاً دوباره امتحان کنید.');
        }
        return false;
      } finally {
        setSigningIn(false);
      }
    },
    [hydrateUser],
  );

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    await signOut(auth);
    setUser(null);
    setProfile(null);
    setIsAdmin(false);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!auth.currentUser) return;
    try {
      const [fresh, adminFlag] = await Promise.all([
        fetchCloudUserProfile(auth.currentUser.uid),
        checkUserIsAdmin(auth.currentUser),
      ]);
      if (fresh) setProfile(fresh);
      setIsAdmin(adminFlag && fresh?.status !== 'suspended');
    } catch (err) {
      console.error('Failed to refresh user profile:', err);
    }
  }, []);

  const updateStoragePref = useCallback(async (pref: 'local' | 'server') => {
    if (!auth.currentUser) return;
    try {
      await updateOwnCloudProfile(auth.currentUser.uid, {storagePreference: pref});
      setProfile((prev) => (prev ? {...prev, storagePreference: pref} : prev));
    } catch {
      // Keep UI responsive; local preference still applies
    }
  }, []);

  const isBootstrapAdmin = isBootstrapAdminEmail(user?.email, user?.emailVerified);
  const isSuspended = profile?.status === 'suspended';

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        authReady,
        signingIn,
        isAdmin,
        isBootstrapAdmin,
        isSuspended,
        authError,
        clearAuthError: () => setAuthError(null),
        signInWithGoogle,
        signOutUser,
        refreshProfile,
        updateStoragePref,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
