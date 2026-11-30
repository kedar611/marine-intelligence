const FEED = 'https://sachet.ndma.gov.in/cap_public_website/rss/rss_india.xml';

export default async function stormBulletins(req, res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') {
    res.statusCode = 405;
    res.setHeader('Allow', 'GET');
    res.end('Method not allowed.');
    return;
  }
  try {
    const upstream = await fetch(FEED, { signal: AbortSignal.timeout(9000), redirect: 'error' });
    if (!upstream.ok) throw new Error('Upstream unavailable.');
    const feed = await upstream.text();
    if (feed.length > 500000 || !/^\s*(?:<\?[\s\S]*?\?>\s*)*<rss\b/i.test(feed) || !feed.includes('</rss>')) {
      throw new Error('Unexpected bulletin format.');
    }
    res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300');
    res.end(feed);
  } catch {
    res.statusCode = 502;
    res.end('The storm bulletin feed is temporarily unavailable.');
  }
}
