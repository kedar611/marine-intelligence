import { useLocale } from '../i18n/LocaleProvider';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CloudLightning } from 'lucide-react';
import { getOfficialHeadline, getStormBulletins, type StormBulletin } from '../services/stormBulletins';
import { useOnlineRefresh } from '../services/useOnlineRefresh';

const CHECK_INTERVAL = 15 * 60 * 1000;
export function useStormBulletins(isOffline: boolean) {
  const { language, tr } = useLocale();
  const [data, setData] = useState<{ entries: StormBulletin[]; checkedAt: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [headlines, setHeadlines] = useState<Record<string, string>>({});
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
  useEffect(() => {
    if (isOffline || language === 'en' || !data?.entries.length) return;
    const controller = new AbortController();
    void Promise.all(data.entries.map(async (entry) => {
      try { return [entry.id, await getOfficialHeadline(entry.id, language, controller.signal)] as const; }
      catch { return [entry.id, null] as const; }
    })).then((entries) => {
      if (controller.signal.aborted) return;
      setHeadlines((known) => ({
        ...known,
        ...Object.fromEntries(entries.flatMap(([id, title]) => title ? [[`${language}:${id}`, title]] : [])),
      }));
    });
    return () => controller.abort();
  }, [data, language, isOffline]);

  const localized = data && {
    ...data,
    entries: data.entries.map((entry) => {
      const official = language === 'en' ? entry.title : headlines[`${language}:${entry.id}`];
      const category = /cyclon/i.test(entry.title) ? tr("Reported cyclone")
        : /thunderstorm/i.test(entry.title) ? tr("Reported thunderstorm")
        : /waves?|swell/i.test(entry.title) ? tr("Reported high waves")
        : /winds?|squall|gale/i.test(entry.title) ? tr("Reported strong winds")
        : tr("Official storm bulletin");
      return { ...entry, title: official ?? category, hasOfficialHeadline: Boolean(official) };
    }),
  };
  return { data: localized, failed, isOffline };
}

export type StormFeed = ReturnType<typeof useStormBulletins>;

export function StormBulletins({ feed, compact = false }: { feed: StormFeed; compact?: boolean }) {
  const { tr, locale } = useLocale();
  const { data, failed, isOffline } = feed;
  const indiaTime = new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata',
  });
  const renderEntry = (entry: StormBulletin & { hasOfficialHeadline: boolean }) => (
    <li key={entry.id} className="py-2 text-sm">
      <a href={entry.link} className="font-semibold underline">{entry.title}</a>
      <p className="mt-0.5 text-xs">{tr("Issued {0} IST", indiaTime.format(entry.issuedAt))}</p>
      {!entry.hasOfficialHeadline && <p className="mt-0.5 text-xs">{tr("Open the official notice for the full bulletin.")}</p>}
    </li>
  );
  return (
    <section aria-label={tr("Storm bulletins")} className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
      <h2 className="flex items-center gap-2 font-bold"><CloudLightning className="h-5 w-5 shrink-0" /> {tr("Storm bulletins for India")}</h2>
      <p className="mt-1 text-xs" role="status">
        {isOffline ? (data ? tr("Offline. Showing previously loaded bulletins.") : tr("Connect to check for storm bulletins."))
          : failed ? tr("The latest bulletin check failed. Check the official sources below.")
          : data ? tr("Checked {0} IST. Checks every 15 minutes while the app is open.", indiaTime.format(data.checkedAt))
          : tr("Checking official bulletins…")}
      </p>
      {data && data.entries.length > 0 && (
        <ul className="mt-3 divide-y divide-amber-200 dark:divide-amber-800">
          {data.entries.slice(0, compact ? 1 : undefined).map(renderEntry)}
        </ul>
      )}
      {compact && data && data.entries.length > 1 && (
        <details className="mt-1 text-sm">
          <summary className="cursor-pointer font-semibold">{tr("View {0} more bulletins", data.entries.length - 1)}</summary>
          <ul className="divide-y divide-amber-200 dark:divide-amber-800">{data.entries.slice(1).map(renderEntry)}</ul>
        </details>
      )}
      {data && !data.entries.length && !failed && !isOffline && (
        <p className="mt-2 text-sm">{tr("No storm bulletins found in the last 24 hours of this feed.")}</p>
      )}
      <p className="mt-2 text-xs">{tr("Confirm the affected area and validity with")} <a className="underline" href="https://sachet.ndma.gov.in/">NDMA Sachet</a>
        {' '}{tr("or")} <a className="underline" href="https://mausam.imd.gov.in/responsive/cycloneinformation.php">{tr("IMD cyclone warnings")}</a>.
      </p>
    </section>
  );
}
