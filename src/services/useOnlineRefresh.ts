import { useEffect } from 'react';

export function useOnlineRefresh(active: boolean, interval: number, refresh: () => void) {
  useEffect(() => {
    if (!active) return;
    let lastCheck = -Infinity;
    const check = () => {
      if (document.visibilityState === 'hidden' || Date.now() - lastCheck < interval) return;
      lastCheck = Date.now();
      refresh();
    };
    check();
    const timer = window.setInterval(check, interval);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('focus', check);
    };
  }, [active, interval, refresh]);
}
