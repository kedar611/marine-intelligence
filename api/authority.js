import { authorityConfig, createSession, currentSession, sessionCookie, validCredentials } from '../server/authorityAuth.js';

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

function localRequest(req) {
  return /^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(req.headers.host ?? '');
}

function trustedOrigin(req) {
  const protocol = localRequest(req) ? 'http:' : 'https:';
  return req.headers.origin === `${protocol}//${req.headers.host}`;
}

export async function authorityHandler(req, res, configValue = process.env.SAGARMITRA_AUTHORITY_CONFIG) {
  const config = authorityConfig(configValue);
  const session = currentSession(req, config);
  if (req.method === 'GET') return send(res, 200, { configured: Boolean(config), expiresAt: session?.expiresAt ?? null });
  if (req.method !== 'POST' && req.method !== 'DELETE') {
    res.setHeader('Allow', 'GET, POST, DELETE');
    return send(res, 405, { error: 'Method not allowed.' });
  }
  if (!trustedOrigin(req)) return send(res, 403, { error: 'Open the login from the SagarMitra site.' });
  const secure = !localRequest(req);
  if (req.method === 'DELETE') {
    res.setHeader('Set-Cookie', sessionCookie('', secure));
    return send(res, 200, { expiresAt: null });
  }
  if (!config) return send(res, 503, { error: 'Authority login has not been configured on this deployment.' });
  if (!req.headers['content-type']?.startsWith('application/json')) return send(res, 415, { error: 'JSON is required.' });

  let body = req.body;
  try {
    if (body === undefined) {
      let raw = '';
      for await (const chunk of req) {
        raw += chunk.toString();
        if (raw.length > 8192) return send(res, 413, { error: 'Request is too large.' });
      }
      body = JSON.parse(raw);
    } else if (typeof body === 'string') {
      body = JSON.parse(body);
    }
  } catch {
    return send(res, 400, { error: 'Invalid request.' });
  }
  if (body?.action === 'save-demo-advisory') {
    if (!session) return send(res, 401, { error: 'Sign in as coastal authority to save an advisory.' });
    return send(res, 200, { expiresAt: session.expiresAt });
  }
  if (body?.action !== 'sign-in' || !validCredentials(config, body.id, body.password)) {
    return send(res, 401, { error: 'The login ID or password is incorrect.' });
  }

  const { token, expiresAt } = createSession(config);
  res.setHeader('Set-Cookie', sessionCookie(token, secure));
  return send(res, 200, { expiresAt });
}

export default authorityHandler;
