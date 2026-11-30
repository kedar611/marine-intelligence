import { useCallback, useEffect, useRef, useState } from 'react';
import { CloudLightning } from 'lucide-react';
import { getStormBulletins, type StormBulletin } from '../services/stormBulletins';
import { useOnlineRefresh } from '../services/useOnlineRefresh';

const CHECK_INTERVAL = 15 * 60 * 1000;
const INDIA_TIME = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata',
});

export function useStormBulletins(isOffline: boolean) {
  const [data, setData] = useState<{ entries: StormBulletin[]; checkedAt: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const request = useRef<AbortController | null>(null);
  const refresh = useCallback(() => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    void getStormBulletins(controller.signal).then((entries) => {
      if (controller.signal.aborted) return;
      setData({ entries, checkedAt: Date.now() });
      setFailed(false);
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
  }, []);
  useOnlineRefresh(!isOffline, CHECK_INTERVAL, refresh);
  useEffect(() => () => request.current?.abort(), [isOffline]);
  return { data, failed, isOffline };
}

export type StormFeed = ReturnType<typeof useStormBulletins>;

export function StormBulletins({ feed, compact = false }: { feed: StormFeed; compact?: boolean }) {
  const { data, failed, isOffline } = feed;
  const renderEntry = (entry: StormBulletin) => (
    <li key={entry.id} className="py-2 text-sm">
      <a href={entry.link} className="font-semibold underline">{entry.title}</a>
      <p className="mt-0.5 text-xs">Issued {INDIA_TIME.format(entry.issuedAt)} IST</p>
    </li>
  );
  return (
    <section aria-label="Storm bulletins" className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
      <h2 className="flex items-center gap-2 font-bold"><CloudLightning className="h-5 w-5 shrink-0" /> Storm bulletins for India</h2>
      <p className="mt-1 text-xs" role="status">
        {isOffline ? (data ? 'Offline. Showing previously loaded bulletins.' : 'Connect to check for storm bulletins.')
          : failed ? 'The latest bulletin check failed. Check the official sources below.'
          : data ? `Checked ${INDIA_TIME.format(data.checkedAt)} IST. Checks every 15 minutes while the app is open.`
          : 'Checking official bulletins…'}
      </p>
      {data && data.entries.length > 0 && (
        <ul className="mt-3 divide-y divide-amber-200 dark:divide-amber-800">
          {data.entries.slice(0, compact ? 1 : undefined).map(renderEntry)}
        </ul>
      )}
      {compact && data && data.entries.length > 1 && (
        <details className="mt-1 text-sm">
          <summary className="cursor-pointer font-semibold">View {data.entries.length - 1} more bulletins</summary>
          <ul className="divide-y divide-amber-200 dark:divide-amber-800">{data.entries.slice(1).map(renderEntry)}</ul>
        </details>
      )}
      {data && !data.entries.length && !failed && !isOffline && (
        <p className="mt-2 text-sm">No storm bulletins found in the last 24 hours of this feed.</p>
      )}
      <p className="mt-2 text-xs">
        Confirm the affected area and validity with <a className="underline" href="https://sachet.ndma.gov.in/">NDMA Sachet</a>
        {' '}or <a className="underline" href="https://mausam.imd.gov.in/responsive/cycloneinformation.php">IMD cyclone warnings</a>.
      </p>
    </section>
  );
}
