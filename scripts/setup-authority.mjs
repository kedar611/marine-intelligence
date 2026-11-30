import { existsSync, writeFileSync } from 'node:fs';
import { randomBytes, scryptSync } from 'node:crypto';

const credentials = '.env.authority-login';
const environment = '.env.authority-production';
const id = 'coastal-authority';
if (existsSync(credentials) || existsSync(environment)) {
  console.error('Authority files already exist. Preserve them, or move both before generating a replacement.');
  process.exit(1);
}

const password = randomBytes(24).toString('base64url');
const salt = randomBytes(16);
const config = Buffer.from(JSON.stringify({
  id,
  salt: salt.toString('hex'),
  hash: scryptSync(password, salt, 32).toString('hex'),
  sessionKey: randomBytes(32).toString('hex'),
})).toString('base64url');
writeFileSync(credentials, `Login ID: ${id}\nPassword: ${password}\n`, { flag: 'wx', mode: 0o600 });
writeFileSync(environment, `SAGARMITRA_AUTHORITY_CONFIG=${config}\n`, { flag: 'wx', mode: 0o600 });
console.log('Created .env.authority-login and .env.authority-production. Keep both private.');
