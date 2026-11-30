import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const COOKIE = 'sagarmitra_authority';
const SESSION_SECONDS = 8 * 60 * 60;

export function authorityConfig(value) {
  try {
    const config = JSON.parse(Buffer.from(value ?? '', 'base64url').toString());
    if (typeof config.id !== 'string' || !config.id || !/^[a-f0-9]{32}$/.test(config.salt) ||
        !/^[a-f0-9]{64}$/.test(config.hash) || !/^[a-f0-9]{64}$/.test(config.sessionKey)) return null;
    return config;
  } catch {
    return null;
  }
}

function signature(payload, config) {
  return createHmac('sha256', Buffer.from(config.sessionKey, 'hex')).update(payload).digest();
}

export function createSession(config) {
  const expiresAt = Date.now() + SESSION_SECONDS * 1000;
  const payload = `${expiresAt}.${randomBytes(16).toString('hex')}`;
  const token = `${payload}.${signature(payload, config).toString('base64url')}`;
  return { expiresAt, token };
}

export function currentSession(req, config) {
  const cookie = (req.headers.cookie ?? '').split(';').map((part) => part.trim())
    .find((part) => part.startsWith(COOKIE + '='));
  const token = cookie?.slice(COOKIE.length + 1);
  const match = token && /^(\d{13}\.[a-f0-9]{32})\.([A-Za-z0-9_-]{43})$/.exec(token);
  if (!match || !config) return null;
  const supplied = Buffer.from(match[2], 'base64url');
  const expected = signature(match[1], config);
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return null;
  const expiresAt = Number(match[1].split('.')[0]);
  return expiresAt > Date.now() ? { expiresAt } : null;
}

export function validCredentials(config, id, password) {
  if (typeof id !== 'string' || typeof password !== 'string' || id.length > 80 || password.length > 256) return false;
  const given = scryptSync(password, Buffer.from(config.salt, 'hex'), 32);
  return timingSafeEqual(given, Buffer.from(config.hash, 'hex')) && id.trim() === config.id;
}

export function sessionCookie(token, secure) {
  return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${token ? SESSION_SECONDS : 0}${secure ? '; Secure' : ''}`;
}
