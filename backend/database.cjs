const { Pool } = require('pg');
const path = require('path');

// Load .env if present (optional - for local dev)
try {
  require('dotenv').config({ path: path.resolve(process.cwd(), '.env') });
} catch (_) {
  // dotenv not installed - use env vars directly
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  // Or use individual vars if DATABASE_URL not set:
  host: process.env.PGHOST || 'localhost',
  port: parseInt(process.env.PGPORT || '5432', 10),
  user: process.env.PGUSER || 'postgres',
  password: process.env.PGPASSWORD || 'postgres',
  database: process.env.PGDATABASE || 'debatecomp',
  options: '-c search_path=debate,public',
});

pool.on('connect', () => {
  console.log('Connected to PostgreSQL database.');
});

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL client error:', err);
});

async function runCreateTable(client, sql) {
  try {
    await client.query(sql);
  } catch (err) {
    if (err.code === '42710') return; // type/object already exists
    throw err;
  }
}

async function initDb() {
  const client = await pool.connect();
  try {
    await client.query('CREATE SCHEMA IF NOT EXISTS debate');
    // Competitions
    await runCreateTable(client, `
      CREATE TABLE IF NOT EXISTS competitions (
        id TEXT PRIMARY KEY,
        name TEXT,
        date TEXT,
        status TEXT,
        level TEXT,
        type TEXT
      )
    `);
    await addColumnIfNotExists(client, 'competitions', 'level', 'TEXT');
    await addColumnIfNotExists(client, 'competitions', 'type', 'TEXT');

    // Schools
    await runCreateTable(client, `
      CREATE TABLE IF NOT EXISTS schools (
        id TEXT PRIMARY KEY,
        name TEXT,
        "competitionId" TEXT
      )
    `);
    await addColumnIfNotExists(client, 'schools', 'competitionId', 'TEXT');

    // Classes (Rooms)
    await runCreateTable(client, `
      CREATE TABLE IF NOT EXISTS classes (
        id TEXT PRIMARY KEY,
        name TEXT,
        "competitionId" TEXT
      )
    `);
    await addColumnIfNotExists(client, 'classes', 'competitionId', 'TEXT');

    // Teams
    await runCreateTable(client, `
      CREATE TABLE IF NOT EXISTS teams (
        id TEXT PRIMARY KEY,
        name TEXT,
        type TEXT,
        category TEXT,
        "schoolId" TEXT,
        "competitionId" TEXT,
        FOREIGN KEY("schoolId") REFERENCES schools(id)
      )
    `);
    await addColumnIfNotExists(client, 'teams', 'category', 'TEXT');
    await addColumnIfNotExists(client, 'teams', 'competitionId', 'TEXT');

    // Students
    await runCreateTable(client, `
      CREATE TABLE IF NOT EXISTS students (
        id TEXT PRIMARY KEY,
        name TEXT,
        "teamId" TEXT,
        "competitionId" TEXT,
        FOREIGN KEY("teamId") REFERENCES teams(id)
      )
    `);
    await addColumnIfNotExists(client, 'students', 'competitionId', 'TEXT');

    // Judges
    await runCreateTable(client, `
      CREATE TABLE IF NOT EXISTS judges (
        id TEXT PRIMARY KEY,
        name TEXT,
        pin TEXT,
        "assignedClassId" TEXT,
        "schoolId" TEXT,
        "competitionId" TEXT,
        "isChairman" INTEGER DEFAULT 0,
        exclusions TEXT,
        FOREIGN KEY("assignedClassId") REFERENCES classes(id),
        FOREIGN KEY("schoolId") REFERENCES schools(id)
      )
    `);
    await addColumnIfNotExists(client, 'judges', 'schoolId', 'TEXT');
    await addColumnIfNotExists(client, 'judges', 'competitionId', 'TEXT');
    await addColumnIfNotExists(client, 'judges', 'isChairman', 'INTEGER DEFAULT 0');
    await addColumnIfNotExists(client, 'judges', 'exclusions', 'TEXT');

    // Rounds
    await runCreateTable(client, `
      CREATE TABLE IF NOT EXISTS rounds (
        id TEXT PRIMARY KEY,
        name TEXT,
        topic TEXT,
        criteria TEXT,
        "competitionId" TEXT,
        completed INTEGER DEFAULT 0
      )
    `);
    await addColumnIfNotExists(client, 'rounds', 'criteria', 'TEXT');
    await addColumnIfNotExists(client, 'rounds', 'competitionId', 'TEXT');
    await addColumnIfNotExists(client, 'rounds', 'completed', 'INTEGER DEFAULT 0');

    // Scores - PostgreSQL uses SERIAL for auto-increment
    await runCreateTable(client, `
      CREATE TABLE IF NOT EXISTS scores (
        id SERIAL PRIMARY KEY,
        "studentId" TEXT,
        "judgeId" TEXT,
        "roundId" TEXT,
        "scoreValue" REAL,
        "criteriaScores" TEXT,
        "speakerRole" TEXT,
        timestamp TEXT,
        "competitionId" TEXT,
        FOREIGN KEY("studentId") REFERENCES students(id),
        FOREIGN KEY("judgeId") REFERENCES judges(id),
        FOREIGN KEY("roundId") REFERENCES rounds(id)
      )
    `);
    await addColumnIfNotExists(client, 'scores', 'criteriaScores', 'TEXT');
    await addColumnIfNotExists(client, 'scores', 'speakerRole', 'TEXT');
    await addColumnIfNotExists(client, 'scores', 'competitionId', 'TEXT');

    // Matches
    await runCreateTable(client, `
      CREATE TABLE IF NOT EXISTS matches (
        id TEXT PRIMARY KEY,
        "roundId" TEXT,
        "team1Id" TEXT,
        "team2Id" TEXT,
        "judgeId" TEXT,
        "judgeId2" TEXT,
        "judgeId3" TEXT,
        "classId" TEXT,
        "competitionId" TEXT,
        FOREIGN KEY("roundId") REFERENCES rounds(id),
        FOREIGN KEY("team1Id") REFERENCES teams(id),
        FOREIGN KEY("team2Id") REFERENCES teams(id),
        FOREIGN KEY("judgeId") REFERENCES judges(id),
        FOREIGN KEY("judgeId2") REFERENCES judges(id),
        FOREIGN KEY("judgeId3") REFERENCES judges(id),
        FOREIGN KEY("classId") REFERENCES classes(id)
      )
    `);
    await addColumnIfNotExists(client, 'matches', 'competitionId', 'TEXT');
    await addColumnIfNotExists(client, 'matches', 'judgeId2', 'TEXT');
    await addColumnIfNotExists(client, 'matches', 'judgeId3', 'TEXT');
    await addColumnIfNotExists(client, 'matches', 'judgeId4', 'TEXT');
    await addColumnIfNotExists(client, 'matches', 'winnerTeamId', 'TEXT');
    await addColumnIfNotExists(client, 'matches', 'isDraw', 'INTEGER DEFAULT 0');

    await addColumnIfNotExists(client, 'scores', 'isFinal', 'INTEGER DEFAULT 0');
    await addColumnIfNotExists(client, 'scores', 'comment', 'TEXT');

    // Messages
    await runCreateTable(client, `
      CREATE TABLE IF NOT EXISTS messages (
        id TEXT PRIMARY KEY,
        text TEXT,
        "senderId" TEXT,
        "receiverId" TEXT,
        timestamp TEXT,
        "competitionId" TEXT
      )
    `);
    await addColumnIfNotExists(client, 'messages', 'competitionId', 'TEXT');

    console.log('Database tables initialized.');
  } finally {
    client.release();
  }
}

async function addColumnIfNotExists(client, table, column, type) {
  const col = column.startsWith('"') ? column : `"${column}"`;
  try {
    await client.query(`ALTER TABLE ${table} ADD COLUMN IF NOT EXISTS ${col} ${type}`);
  } catch (err) {
    if (err.code !== '42701') throw err; // duplicate_column is ok
  }
}

// Initialize on first connect
pool.connect()
  .then((client) => {
    client.release();
    return initDb();
  })
  .catch((err) => {
    console.error('Failed to connect to PostgreSQL:', err.message);
    console.error('Ensure PostgreSQL is running and DATABASE_URL (or PGHOST/PGUSER/PGPASSWORD/PGDATABASE) is set.');
  });

module.exports = pool;
module.exports.initDb = initDb;
