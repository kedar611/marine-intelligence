export interface StormBulletin {
  id: string;
  title: string;
  issuedAt: number;
  link: string;
}

const STORM_WORDS = /\b(?:thunderstorms?|cyclon\w*|storms?|squalls?|gales?|rough seas?|high waves?|swell surge)\b/i;
const ONE_DAY = 24 * 60 * 60 * 1000;

export async function getStormBulletins(signal: AbortSignal): Promise<StormBulletin[]> {
  const response = await fetch('/api/storm-bulletins', { signal, credentials: 'omit' });
  if (!response.ok) throw new Error('Storm bulletins are unavailable.');
  const document = new DOMParser().parseFromString(await response.text(), 'application/xml');
  if (document.documentElement.localName !== 'rss' || document.querySelector('parsererror')) {
    throw new Error('Invalid bulletin feed.');
  }

  const now = Date.now();
  const latest = new Map<string, StormBulletin>();
  for (const item of document.querySelectorAll('channel > item')) {
    const read = (tag: string) => item.querySelector(tag)?.textContent?.trim() ?? '';
    const title = read('title');
    const issuedAt = Date.parse(read('pubDate'));
    const id = read('guid');
    const url = new URL(read('link'), 'https://sachet.ndma.gov.in');
    if (!id || !STORM_WORDS.test(title) || !Number.isFinite(issuedAt) ||
        issuedAt < now - ONE_DAY || issuedAt > now + 5 * 60 * 1000 ||
        url.origin !== 'https://sachet.ndma.gov.in' || !url.pathname.endsWith('/FetchXMLFile')) continue;
    const key = title.replace(/\s+/g, ' ').toLowerCase();
    if ((latest.get(key)?.issuedAt ?? 0) < issuedAt) {
      latest.set(key, { title: title.replace(/\s+/g, ' '), id, issuedAt, link: url.href });
    }
  }
  return [...latest.values()].sort((a, b) => b.issuedAt - a.issuedAt).slice(0, 6);
}
