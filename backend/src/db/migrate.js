require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

const MIGRATIONS_DIR = path.join(__dirname, 'migrations');

function buildPgPoolConfig(connectionString) {
  const raw = String(connectionString || '').trim();
  const isLocal = raw.includes('localhost') || raw.includes('127.0.0.1');

  // Strip sslmode query param so node-postgres ssl config handles Supabase certs cleanly
  let sanitized = raw;
  try {
    const parsed = new URL(raw);
    parsed.searchParams.delete('sslmode');
    sanitized = parsed.toString();
  } catch {
    // keep raw if not standard URL
  }

  return {
    connectionString: sanitized,
    ssl: isLocal ? false : { rejectUnauthorized: false },
    max: 15,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 15000
  };
}

async function runMigrations(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version VARCHAR(128) PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  const appliedRes = await pool.query('SELECT version FROM schema_migrations');
  const applied = new Set(appliedRes.rows.map((r) => r.version));

  const newlyApplied = [];
  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations (version) VALUES ($1)', [file]);
      await client.query('COMMIT');
      newlyApplied.push(file);
      console.log(`[Migrate] Applied migration: ${file}`);
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  return newlyApplied;
}

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error('[Migrate] ERROR: DATABASE_URL environment variable is not set.');
    process.exit(1);
  }
  const pool = new Pool(buildPgPoolConfig(process.env.DATABASE_URL));
  try {
    const applied = await runMigrations(pool);
    console.log(
      applied.length > 0
        ? `[Migrate] Completed ${applied.length} migration(s).`
        : '[Migrate] Database schema is already up to date.'
    );
  } finally {
    await pool.end();
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error('[Migrate] Failed:', err.message);
    process.exit(1);
  });
}

module.exports = { buildPgPoolConfig, runMigrations };
