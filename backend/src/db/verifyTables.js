require('dotenv').config();
const { Pool } = require('pg');
const { buildPgPoolConfig } = require('./migrate');

async function main() {
  const pool = new Pool(buildPgPoolConfig(process.env.DATABASE_URL));
  try {
    if (process.argv.includes('--clean-test-rooms')) {
      await pool.query('DELETE FROM rooms');
    }
    const res = await pool.query(
      "SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename"
    );
    console.log('SUPABASE TABLES:', res.rows.map((r) => r.tablename));
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
