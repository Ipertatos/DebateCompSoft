#!/usr/bin/env node
/**
 * Migration script: SQLite -> PostgreSQL
 * 
 * Usage:
 *   1. Ensure PostgreSQL is running and database exists: createdb debatecomp
 *   2. Set DATABASE_URL or PGHOST/PGUSER/PGPASSWORD/PGDATABASE
 *   3. Run: node backend/migrate-sqlite-to-postgres.cjs [path/to/debate.sqlite]
 * 
 * Default SQLite path: backend/debate.sqlite
 */
const path = require('path');
const fs = require('fs');

async function migrate() {
  const sqlitePath = process.argv[2] || path.resolve(__dirname, 'debate.sqlite');
  if (!fs.existsSync(sqlitePath)) {
    console.error('SQLite file not found:', sqlitePath);
    process.exit(1);
  }

  const sqlite3 = require('sqlite3').verbose();
  const db = require('./database.cjs');

  try {
    require('dotenv').config({ path: path.resolve(process.cwd(), '.env') });
  } catch (_) {}

  // Ensure tables exist before migrating
  console.log('Ensuring PostgreSQL tables exist...');
  await db.initDb();

  const sqlite = new sqlite3.Database(sqlitePath);

  const runSqlite = (sql, params = []) =>
    new Promise((resolve, reject) => {
      sqlite.all(sql, params, (err, rows) => {
        if (err) reject(err);
        else resolve(rows || []);
      });
    });

  const tables = [
    'competitions',
    'schools',
    'classes',
    'teams',
    'students',
    'judges',
    'rounds',
    'scores',
    'matches',
    'messages',
  ];

  const toPgCol = (name) => (name === name.toLowerCase() ? name : `"${name}"`);

  console.log('Starting migration from', sqlitePath);

  const client = await db.connect();
  try {
    for (const table of tables) {
      try {
        const rows = await runSqlite(`SELECT * FROM ${table}`);
        if (rows.length === 0) {
          console.log(`  ${table}: (empty)`);
          continue;
        }

        const columns = Object.keys(rows[0]);
        const pgCols = columns.map((c) => toPgCol(c)).join(', ');
        const placeholders = columns.map((_, i) => `$${i + 1}`).join(', ');
        const conflictClause = ' ON CONFLICT (id) DO NOTHING';
        const sql = `INSERT INTO ${table} (${pgCols}) VALUES (${placeholders})${conflictClause}`;

        let inserted = 0;
        let skipped = 0;
        for (const row of rows) {
          try {
            const values = columns.map((c) => row[c]);
            const result = await client.query(sql, values);
            if (result.rowCount > 0) inserted++;
            else skipped++;
          } catch (err) {
            if (err.code === '23503') {
              skipped++; // FK violation - orphan row
            } else {
              throw err;
            }
          }
        }

        if (table === 'scores' && rows.length > 0) {
          const maxId = Math.max(...rows.map((r) => r.id || 0), 0);
          if (maxId > 0) {
            await client.query("SELECT setval(pg_get_serial_sequence('scores', 'id'), $1)", [maxId]);
          }
        }
        console.log(`  ${table}: ${inserted} rows` + (skipped > 0 ? ` (${skipped} skipped)` : ''));
      } catch (err) {
        console.error(`  ${table}: ERROR`, err.message);
      }
    }
  } finally {
    client.release();
  }

  sqlite.close();
  await db.end();
  console.log('Migration complete.');
}

migrate().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
