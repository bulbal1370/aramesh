import type {AppState} from '../types';

export interface VaultStatusResponse {
  ok: boolean;
  exists: boolean;
  updatedAt?: string;
  sizeBytes?: number;
}

export async function checkServerVaultStatus(storageKey: string): Promise<VaultStatusResponse> {
  const key = storageKey.trim();
  if (!key) return {ok: false, exists: false};
  try {
    const res = await fetch(`/api/user-vault/${encodeURIComponent(key)}/status`);
    if (!res.ok) return {ok: false, exists: false};
    return (await res.json()) as VaultStatusResponse;
  } catch {
    return {ok: false, exists: false};
  }
}

export async function saveStateToServerVault(
  storageKey: string,
  state: AppState,
): Promise<{ok: boolean; updatedAt?: string; sizeBytes?: number; error?: string}> {
  const key = storageKey.trim();
  if (!key) return {ok: false, error: 'کد همگام‌سازی معتبر نیست.'};
  try {
    const res = await fetch(`/api/user-vault/${encodeURIComponent(key)}`, {
      method: 'PUT',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({state}),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {ok: false, error: String(data?.error || 'خطا در ذخیره اطلاعات در سامانه.')};
    }
    return {
      ok: true,
      updatedAt: String(data.updatedAt || new Date().toISOString()),
      sizeBytes: Number(data.sizeBytes || 0),
    };
  } catch {
    return {ok: false, error: 'اتصال به سامانه برقرار نشد.'};
  }
}

export async function loadStateFromServerVault(
  storageKey: string,
): Promise<{ok: boolean; state?: AppState; updatedAt?: string; error?: string}> {
  const key = storageKey.trim();
  if (!key) return {ok: false, error: 'کد همگام‌سازی معتبر نیست.'};
  try {
    const res = await fetch(`/api/user-vault/${encodeURIComponent(key)}`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {ok: false, error: String(data?.error || 'داده‌ای با این کد در سامانه یافت نشد.')};
    }
    return {
      ok: true,
      state: data.state as AppState,
      updatedAt: String(data.updatedAt || ''),
    };
  } catch {
    return {ok: false, error: 'اتصال به سامانه برقرار نشد.'};
  }
}

export async function deleteServerVault(
  storageKey: string,
): Promise<{ok: boolean; error?: string}> {
  const key = storageKey.trim();
  if (!key) return {ok: false, error: 'کد همگام‌سازی معتبر نیست.'};
  try {
    const res = await fetch(`/api/user-vault/${encodeURIComponent(key)}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      return {ok: false, error: 'حذف داده از سامانه ناموفق بود.'};
    }
    return {ok: true};
  } catch {
    return {ok: false, error: 'اتصال به سامانه برقرار نشد.'};
  }
}
