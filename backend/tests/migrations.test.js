const assert = require('assert');
const { buildPgPoolConfig, runMigrations } = require('../src/db/migrate');

async function run() {
  // 1. Verify SSL & sslmode sanitization for Supabase URI
  const supaCfg = buildPgPoolConfig(
    'postgresql://postgres.abc:secret@aws-0-ap-south-1.pooler.supabase.com:6543/postgres?sslmode=require'
  );
  assert.strictEqual(supaCfg.ssl.rejectUnauthorized, false);
  assert(!supaCfg.connectionString.includes('sslmode='), 'sslmode should be stripped cleanly');

  const localCfg = buildPgPoolConfig('postgresql://postgres:pass@localhost:5432/auction');
  assert.strictEqual(localCfg.ssl, false);

  // 2. Verify idempotent migration runner with mock pool
  const queries = [];
  const appliedVersions = new Set();
  const mockClient = {
    async query(sql, params) {
      queries.push(sql);
      if (sql.startsWith('INSERT INTO schema_migrations')) {
        appliedVersions.add(params[0]);
      }
      return { rows: [] };
    },
    release() {}
  };
  const mockPool = {
    async query(sql) {
      if (sql.startsWith('SELECT version FROM schema_migrations')) {
        return { rows: Array.from(appliedVersions).map((v) => ({ version: v })) };
      }
      return { rows: [] };
    },
    async connect() {
      return mockClient;
    }
  };

  const firstRun = await runMigrations(mockPool);
  assert.deepStrictEqual(firstRun, ['001_initial_schema.sql']);
  assert(queries.some((q) => q.includes('CREATE TABLE IF NOT EXISTS rooms')));
  assert(queries.some((q) => q.includes('CREATE TABLE IF NOT EXISTS final_rankings')));

  const secondRun = await runMigrations(mockPool);
  assert.deepStrictEqual(secondRun, [], 'Second migration run must be a no-op');

  console.log('MIGRATIONS & SUPABASE POOL CONFIG TEST PASSED');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
