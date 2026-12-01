import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createAdvisoryStore } from './advisoryStorage.js';

export function sqliteAdvisories(path) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const database = new DatabaseSync(path);
  database.exec('PRAGMA busy_timeout = 3000');
  return createAdvisoryStore((sql, params) => {
    const statement = database.prepare(sql);
    const bindings = Object.fromEntries(params.map((value, index) => [`$${index + 1}`, value]));
    return params.length ? statement.all(bindings) : statement.all();
  });
}
