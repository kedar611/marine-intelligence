const FEED = 'https://sachet.ndma.gov.in/cap_public_website/rss/rss_india.xml';
const NOTICE = 'https://sachet.ndma.gov.in/cap_public_website/FetchXMLFile';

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
  const id = new URL(req.url, 'http://localhost').searchParams.get('notice');
  if (id !== null && !/^\d{8,20}$/.test(id)) {
    res.statusCode = 400;
    res.end('Invalid notice ID.');
    return;
  }
  try {
    const upstream = await fetch(id === null ? FEED : `${NOTICE}?identifier=${id}`, {
      signal: AbortSignal.timeout(9000), redirect: 'error',
    });
    if (!upstream.ok) throw new Error('Upstream unavailable.');
    const feed = await upstream.text();
    const format = id === null
      ? /^\s*(?:<\?[\s\S]*?\?>\s*)*<rss\b[\s\S]*<\/rss>/i
      : /^\s*(?:<\?[\s\S]*?\?>\s*)*<(?:cap:)?alert\b[\s\S]*<\/(?:cap:)?alert>/i;
    if (feed.length > 500000 || !format.test(feed)) {
      throw new Error('Unexpected bulletin format.');
    }
    res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300');
    res.end(feed);
  } catch {
    res.statusCode = 502;
    res.end('The storm bulletin feed is temporarily unavailable.');
  }
}
