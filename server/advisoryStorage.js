import { neon } from '@neondatabase/serverless';

export const advisorySchema = `
  CREATE TABLE IF NOT EXISTS demo_advisories (
    id TEXT PRIMARY KEY,
    created_at TEXT NOT NULL,
    payload TEXT NOT NULL
  )
`;

export function createAdvisoryStore(query) {
  let ready;
  function initialize() {
    ready ??= Promise.resolve().then(() => query(advisorySchema, [])).catch((error) => {
      ready = undefined;
      throw error;
    });
    return ready;
  }
  return {
    async list() {
      await initialize();
      const rows = await query('SELECT payload FROM demo_advisories ORDER BY created_at DESC, id DESC LIMIT 50', []);
      return rows.map(({ payload }) => JSON.parse(payload));
    },
    async save(advisory) {
      await initialize();
      const [row] = await query(
        'INSERT INTO demo_advisories (id, created_at, payload) VALUES ($1, $2, $3) ON CONFLICT (id) DO NOTHING RETURNING payload',
        [advisory.id, advisory.timestamp, JSON.stringify(advisory)],
      );
      if (row) return JSON.parse(row.payload);
      const [existing] = await query('SELECT payload FROM demo_advisories WHERE id = $1', [advisory.id]);
      return JSON.parse(existing.payload);
    },
  };
}

export function postgresAdvisories(url) {
  if (!url) return null;
  const sql = neon(url);
  return createAdvisoryStore((statement, params) => sql.query(statement, params, {
    fetchOptions: { signal: AbortSignal.timeout(7000) },
  }));
}
