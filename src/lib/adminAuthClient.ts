export type ManagedUserRole = 'super_admin' | 'admin' | 'user';
export type ManagedUserStatus = 'active' | 'suspended';

export interface AdminSessionUser {
  id: string;
  username: string;
  displayName: string;
  email: string;
  role: 'super_admin' | 'admin';
  isEnvAdmin: boolean;
}

export interface ManagedUserAccount {
  id: string;
  username: string;
  displayName: string;
  email: string;
  role: ManagedUserRole;
  status: ManagedUserStatus;
  storagePreference: 'local' | 'server';
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string;
}

export type ServerAuditAction =
  | 'setup_super_admin'
  | 'create_user'
  | 'promote_admin'
  | 'demote_admin'
  | 'suspend_user'
  | 'activate_user'
  | 'reset_password'
  | 'change_own_password'
  | 'update_profile'
  | 'delete_user';

export interface ServerAuditEntry {
  id: string;
  actorUsername: string;
  action: ServerAuditAction;
  targetUsername: string;
  detail?: string;
  createdAt: string;
}

export interface AdminAuthStatusResponse {
  ok: boolean;
  envOverride: boolean;
  needsSetup: boolean;
  authenticated: boolean;
  currentAdmin: AdminSessionUser | null;
}

// Held strictly in JS memory — never stored in localStorage or sessionStorage.
let memoryBearerToken = '';

export function setAdminBearerToken(token: string): void {
  memoryBearerToken = token;
}

export function clearAdminBearerToken(): void {
  memoryBearerToken = '';
}

function authHeaders(): Record<string, string> {
  const headers: Record<string, string> = {'Content-Type': 'application/json'};
  if (memoryBearerToken) {
    headers.Authorization = `Bearer ${memoryBearerToken}`;
  }
  return headers;
}

async function parseJsonSafe<T>(res: Response): Promise<T & {ok?: boolean; error?: string}> {
  return (await res.json().catch(() => ({}))) as T & {ok?: boolean; error?: string};
}

export async function getAdminAuthStatus(): Promise<AdminAuthStatusResponse> {
  try {
    const res = await fetch('/api/admin-auth/status', {headers: authHeaders()});
    const data = await parseJsonSafe<AdminAuthStatusResponse>(res);
    if (!res.ok) {
      return {ok: false, envOverride: false, needsSetup: false, authenticated: false, currentAdmin: null};
    }
    return {
      ok: true,
      envOverride: Boolean(data.envOverride),
      needsSetup: Boolean(data.needsSetup),
      authenticated: Boolean(data.authenticated),
      currentAdmin: data.currentAdmin || null,
    };
  } catch {
    return {ok: false, envOverride: false, needsSetup: false, authenticated: false, currentAdmin: null};
  }
}

export async function setupInitialAdmin(payload: {
  username: string;
  displayName: string;
  email?: string;
  password: string;
}): Promise<{ok: boolean; currentAdmin?: AdminSessionUser; error?: string}> {
  const res = await fetch('/api/admin-auth/setup', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(payload),
  });
  const data = await parseJsonSafe<{token?: string; currentAdmin?: AdminSessionUser}>(res);
  if (!res.ok || !data.token || !data.currentAdmin) {
    return {ok: false, error: data.error || 'راه‌اندازی اولیه انجام نشد.'};
  }
  setAdminBearerToken(data.token);
  return {ok: true, currentAdmin: data.currentAdmin};
}

export async function loginAdminWithPassword(
  username: string,
  password: string,
): Promise<{ok: boolean; currentAdmin?: AdminSessionUser; error?: string}> {
  const res = await fetch('/api/admin-auth/login', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({username, password}),
  });
  const data = await parseJsonSafe<{token?: string; currentAdmin?: AdminSessionUser}>(res);
  if (!res.ok || !data.token || !data.currentAdmin) {
    return {ok: false, error: data.error || 'نام کاربری یا کلمه عبور نادرست است.'};
  }
  setAdminBearerToken(data.token);
  return {ok: true, currentAdmin: data.currentAdmin};
}

export async function logoutAdminSession(): Promise<void> {
  try {
    await fetch('/api/admin-auth/logout', {
      method: 'POST',
      headers: authHeaders(),
    });
  } finally {
    clearAdminBearerToken();
  }
}

export async function changeOwnAdminPassword(
  currentPassword: string,
  newPassword: string,
): Promise<{ok: boolean; error?: string}> {
  const res = await fetch('/api/admin-auth/change-password', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({currentPassword, newPassword}),
  });
  const data = await parseJsonSafe<{ok: boolean}>(res);
  if (!res.ok) return {ok: false, error: data.error || 'تغییر رمز عبور انجام نشد.'};
  return {ok: true};
}

export async function fetchManagedUsers(): Promise<{
  ok: boolean;
  users: ManagedUserAccount[];
  auditLogs: ServerAuditEntry[];
  error?: string;
}> {
  const res = await fetch('/api/admin-users', {headers: authHeaders()});
  const data = await parseJsonSafe<{
    users?: ManagedUserAccount[];
    auditLogs?: ServerAuditEntry[];
  }>(res);
  if (!res.ok) {
    return {
      ok: false,
      users: [],
      auditLogs: [],
      error: data.error || 'دریافت فهرست کاربران ناموفق بود.',
    };
  }
  return {
    ok: true,
    users: Array.isArray(data.users) ? data.users : [],
    auditLogs: Array.isArray(data.auditLogs) ? data.auditLogs : [],
  };
}

export async function createManagedUser(payload: {
  username: string;
  displayName: string;
  email?: string;
  password: string;
  role: 'admin' | 'user';
  storagePreference?: 'local' | 'server';
}): Promise<{ok: boolean; user?: ManagedUserAccount; error?: string}> {
  const res = await fetch('/api/admin-users', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(payload),
  });
  const data = await parseJsonSafe<{user?: ManagedUserAccount}>(res);
  if (!res.ok || !data.user) {
    return {ok: false, error: data.error || 'ایجاد حساب جدید انجام نشد.'};
  }
  return {ok: true, user: data.user};
}

export async function updateManagedUser(
  id: string,
  patch: {
    displayName?: string;
    email?: string;
    role?: 'admin' | 'user';
    status?: ManagedUserStatus;
    storagePreference?: 'local' | 'server';
    newPassword?: string;
  },
): Promise<{ok: boolean; user?: ManagedUserAccount; error?: string}> {
  const res = await fetch(`/api/admin-users/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: authHeaders(),
    body: JSON.stringify(patch),
  });
  const data = await parseJsonSafe<{user?: ManagedUserAccount}>(res);
  if (!res.ok || !data.user) {
    return {ok: false, error: data.error || 'ویرایش حساب انجام نشد.'};
  }
  return {ok: true, user: data.user};
}

export async function deleteManagedUser(
  id: string,
): Promise<{ok: boolean; error?: string}> {
  const res = await fetch(`/api/admin-users/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  const data = await parseJsonSafe<{ok: boolean}>(res);
  if (!res.ok) {
    return {ok: false, error: data.error || 'حذف حساب انجام نشد.'};
  }
  return {ok: true};
}
