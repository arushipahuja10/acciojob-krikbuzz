import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import { pool, closeDb } from '../config/db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export async function runMigrations(): Promise<void> {
  const localSchema = path.resolve(__dirname, 'schema.sql');
  const srcSchema = path.resolve(__dirname, '../../src/db/schema.sql');
  const schemaPath = fsSync.existsSync(localSchema) ? localSchema : srcSchema;
  const sql = await fs.readFile(schemaPath, 'utf8');
  await pool.query(sql);

  // Seed always-live demo match plus concurrent live matches
  await pool.query(
    `INSERT INTO matches (id, title, team_a, team_b, team_a_short, team_b_short, overs_limit, status, current_innings, cycle)
     VALUES
       ('demo', 'Royal Challengers vs Mumbai Mavericks — Live T20', 'Royal Challengers', 'Mumbai Mavericks', 'RCB', 'MMV', 20, 'live', 1, 1),
       ('ind-aus', 'India vs Australia — 2nd T20I', 'India', 'Australia', 'IND', 'AUS', 20, 'live', 1, 1),
       ('eng-sa', 'England vs South Africa — Super 8', 'England', 'South Africa', 'ENG', 'SA', 20, 'live', 1, 1)
     ON CONFLICT (id) DO NOTHING;`
  );

  // Seed demo fan & admin test users for local/contract testing
  const demoPassHash = await bcrypt.hash('password123', 10);
  await pool.query(
    `INSERT INTO users (email, name, password_hash, role)
     VALUES
       ('fan@krikbuzz.live', 'Demo Fan', $1, 'fan'),
       ('admin@krikbuzz.live', 'Match Admin', $1, 'admin')
     ON CONFLICT (email) DO NOTHING;`,
    [demoPassHash]
  );
}

// Allow running directly via `npm run migrate`
const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  runMigrations()
    .then(() => {
      console.log('[db] Migrations and seed complete.');
      return closeDb();
    })
    .catch((err) => {
      console.error('[db] Migration failed:', err);
      process.exit(1);
    });
}
