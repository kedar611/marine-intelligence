import { postgresAdvisories } from '../server/advisoryStorage.js';
import { authorityConfig, currentSession } from '../server/authorityAuth.js';

const cells = ['A1', 'A2', 'B1', 'B2', 'B3', 'C1', 'C2', 'D2'];
const severities = new Set(['ADVISORY', 'WARNING', 'EMERGENCY']);
let productionStore;

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

function advisoryFrom(body) {
  if (typeof body?.id !== 'string' || !/^ADV-[0-9a-f-]{36}$/i.test(body.id)
      || typeof body.title !== 'string' || typeof body.message !== 'string'
      || !severities.has(body.severity) || !Array.isArray(body.affectedCells)
      || body.affectedCells.length < 1 || body.affectedCells.length > cells.length
      || !body.affectedCells.every((cell) => cells.includes(cell))) return null;
  const title = body.title.trim();
  const message = body.message.trim();
  if (!title || title.length > 120 || !message || message.length > 1500) return null;
  const affectedCells = [...new Set(body.affectedCells)];
  return {
    id: body.id, title, message, affectedCells, severity: body.severity,
    issuedBy: 'Authority exercise',
    targetRegion: affectedCells.length === cells.length ? 'All grids' : affectedCells.join(', '),
    timestamp: new Date().toISOString(), active: true,
  };
}

export async function advisoryHandler(req, res, { store, config } = {}) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return send(res, 405, { error: 'Method not allowed.' });
  }
  let advisory;
  if (req.method === 'POST') {
    const host = req.headers.host ?? '';
    const protocol = /^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host) ? 'http' : 'https';
    if (!host || req.headers.origin !== `${protocol}://${host}`) return send(res, 403, { error: 'Invalid origin.' });
    if (!currentSession(req, authorityConfig(config ?? process.env.SAGARMITRA_AUTHORITY_CONFIG))) {
      return send(res, 401, { error: 'Sign in as coastal authority to save an advisory.' });
    }
    if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] ?? '')) return send(res, 415, { error: 'JSON is required.' });
    try {
      let body = req.body;
      if (body === undefined) {
        body = '';
        for await (const chunk of req) {
          body += chunk.toString();
          if (body.length > 8192) return send(res, 413, { error: 'Request is too large.' });
        }
      }
      advisory = advisoryFrom(typeof body === 'string' ? JSON.parse(body) : body);
    } catch { return send(res, 400, { error: 'Invalid request.' }); }
    if (!advisory) return send(res, 400, { error: 'Invalid advisory.' });
  }
  try {
    const storage = store ?? (productionStore ??= postgresAdvisories(process.env.DATABASE_URL));
    if (!storage) return send(res, 503, { error: 'Advisory storage is not configured.' });
    return advisory
      ? send(res, 201, await storage.save(advisory))
      : send(res, 200, await storage.list());
  } catch {
    return send(res, 503, { error: 'Advisory storage is unavailable.' });
  }
}

export default (req, res) => advisoryHandler(req, res);
