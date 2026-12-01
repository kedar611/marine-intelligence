import { useCallback, useEffect, useRef, useState } from 'react';
import type { AuthorityAdvisory } from '../types/marine';
import { useOnlineRefresh } from './useOnlineRefresh';

export function useSharedAdvisories(online: boolean) {
  const [entries, setEntries] = useState<AuthorityAdvisory[]>([]);
  const [unavailable, setUnavailable] = useState(false);
  const request = useRef<AbortController | null>(null);
  const refresh = useCallback(() => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    void fetch('/api/advisories', { signal: controller.signal, credentials: 'omit' }).then(async (response) => {
      if (!response.ok) throw new Error('Advisory storage is unavailable.');
      const list = await response.json() as AuthorityAdvisory[];
      if (controller.signal.aborted) return;
      setEntries(list);
      setUnavailable(false);
    }).catch(() => { if (!controller.signal.aborted) setUnavailable(true); });
  }, []);
  useOnlineRefresh(online, 60_000, refresh);
  useEffect(() => () => request.current?.abort(), [online]);
  return { entries, unavailable, refresh };
}
