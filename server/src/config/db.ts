import pg from 'pg';
import { env } from './env.js';

const { Pool } = pg;

function sanitizeDbUrl(raw: string): string {
  return raw
    .trim()
    .replace(/^psql\s+/i, '')
    .replace(/^['"]|['"]$/g, '')
    .trim();
}

const dbUrl = sanitizeDbUrl(env.DATABASE_URL);

const needsSsl =
  dbUrl.includes('sslmode=require') ||
  dbUrl.includes('sslmode=verify') ||
  dbUrl.includes('ssl=true') ||
  dbUrl.includes('.render.com') ||
  dbUrl.includes('neon.tech') ||
  dbUrl.includes('supabase.') ||
  dbUrl.includes('rlwy.net') ||
  dbUrl.includes('amazonaws.com');

export let lastDbError: string | null = null;

export const pool = new Pool({
  connectionString: dbUrl,
  ...(needsSsl ? { ssl: { rejectUnauthorized: false } } : {}),
  max: 20,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 8_000,
});

pool.on('error', (err) => {
  lastDbError = err.message;
  console.error('[db] Unexpected idle client error:', err.message);
});

export async function checkDbHealth(): Promise<boolean> {
  try {
    await pool.query('SELECT 1');
    lastDbError = null;
    return true;
  } catch (err) {
    lastDbError = err instanceof Error ? err.message : String(err);
    console.error('[db] Connection check failed:', lastDbError);
    return false;
  }
}

export async function closeDb(): Promise<void> {
  await pool.end();
}
