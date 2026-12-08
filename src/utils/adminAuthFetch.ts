import { auth } from '../firebase';

const DEV_KEY_STORAGE = '__luz_dev_admin_key';

export function getStoredDevAdminKey(): string {
  if (typeof window === 'undefined') return '';
  try {
    return sessionStorage.getItem(DEV_KEY_STORAGE) || '';
  } catch {
    return '';
  }
}

export function setStoredDevAdminKey(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    if (key.trim()) {
      sessionStorage.setItem(DEV_KEY_STORAGE, key.trim());
    } else {
      sessionStorage.removeItem(DEV_KEY_STORAGE);
    }
  } catch {
    // Ignore storage error
  }
}

export function clearStoredDevAdminKey(): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.removeItem(DEV_KEY_STORAGE);
  } catch {
    // Ignore
  }
}

export async function getAdminAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};
  const devKey = getStoredDevAdminKey();
  if (devKey) {
    headers['x-admin-key'] = devKey;
  }

  try {
    if (auth.currentUser) {
      const idToken = await auth.currentUser.getIdToken();
      if (idToken) {
        headers['Authorization'] = `Bearer ${idToken}`;
      }
    }
  } catch {
    // Ignore token lookup error
  }

  return headers;
}

export async function adminFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const authHeaders = await getAdminAuthHeaders();
  const mergedHeaders: Record<string, string> = {
    ...authHeaders,
    ...((init.headers as Record<string, string>) || {})
  };
  return fetch(input, {
    ...init,
    headers: mergedHeaders
  });
}

export async function verifyDeveloperAdminAccess(explicitKey?: string): Promise<boolean> {
  try {
    const authHeaders = await getAdminAuthHeaders();
    const res = await fetch('/api/admin/auth/verify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders
      },
      body: JSON.stringify({
        ...(explicitKey ? { adminKey: explicitKey } : {})
      })
    });
    const data = await res.json();
    return Boolean(data?.authorized);
  } catch {
    return false;
  }
}
