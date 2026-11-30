import { useCallback, useEffect, useState } from 'react';

interface SessionData { configured: boolean; expiresAt: number | null }
const ENDPOINT = '/api/authority';

export function useAuthoritySession() {
  const [session, setSession] = useState<SessionData | null>(null);
  const check = useCallback(async () => {
    try {
      const response = await fetch(ENDPOINT, { cache: 'no-store' });
      if (!response.ok) throw new Error('Session check failed.');
      setSession(await response.json());
    } catch {
      // An existing session remains valid until its signed expiry if the network drops.
    }
  }, []);

  useEffect(() => {
    void check();
    const refresh = () => void check();
    window.addEventListener('focus', refresh);
    window.addEventListener('online', refresh);
    return () => {
      window.removeEventListener('focus', refresh);
      window.removeEventListener('online', refresh);
    };
  }, [check]);

  const expiresAt = session?.expiresAt;
  useEffect(() => {
    if (!expiresAt) return;
    const timer = window.setTimeout(() => {
      setSession((value) => value ? { ...value, expiresAt: null } : null);
    }, Math.max(0, expiresAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [expiresAt]);

  async function signIn(id: string, password: string) {
    const response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'sign-in', id, password }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Authority sign-in failed.');
    setSession({ configured: true, expiresAt: result.expiresAt });
  }

  async function signOut() {
    const response = await fetch(ENDPOINT, { method: 'DELETE' });
    if (!response.ok) throw new Error('Could not sign out. Reconnect and try again.');
    setSession((value) => value ? { ...value, expiresAt: null } : null);
  }

  return { session, signedIn: Boolean(expiresAt && expiresAt > Date.now()), signIn, signOut, check };
}
