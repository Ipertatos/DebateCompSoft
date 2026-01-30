const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.resolve(__dirname, 'debate.sqlite');

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database ' + dbPath, err.message);
  } else {
    console.log('Connected to the SQLite database.');
    // Set a busy timeout to avoid locking errors (3000ms)
    db.configure('busyTimeout', 3000);
    initDb();
  }
});

function initDb() {
  db.serialize(() => {
    // Competitions
    db.run(`CREATE TABLE IF NOT EXISTS competitions (
      id TEXT PRIMARY KEY,
      name TEXT,
      date TEXT,
      status TEXT,
      level TEXT,
      type TEXT
    )`, (err) => {
        if(!err) {
             db.run("ALTER TABLE competitions ADD COLUMN level TEXT", (err) => {});
             db.run("ALTER TABLE competitions ADD COLUMN type TEXT", (err) => {});
        }
    });

    // Schools
    db.run(`CREATE TABLE IF NOT EXISTS schools (
      id TEXT PRIMARY KEY,
      name TEXT,
      competitionId TEXT
    )`, (err) => {
        if(!err) {
             db.run("ALTER TABLE schools ADD COLUMN competitionId TEXT", (err) => {});
        }
    });

    // Classes (Rooms)
    db.run(`CREATE TABLE IF NOT EXISTS classes (
      id TEXT PRIMARY KEY,
      name TEXT,
      competitionId TEXT
    )`, (err) => {
        if(!err) {
             db.run("ALTER TABLE classes ADD COLUMN competitionId TEXT", (err) => {});
        }
    });

    // Teams
    db.run(`CREATE TABLE IF NOT EXISTS teams (
      id TEXT PRIMARY KEY,
      name TEXT,
      type TEXT,
      category TEXT,
      schoolId TEXT,
      competitionId TEXT,
      FOREIGN KEY(schoolId) REFERENCES schools(id)
    )`, (err) => {
        if (!err) {
            db.run("ALTER TABLE teams ADD COLUMN category TEXT", (err) => {});
            db.run("ALTER TABLE teams ADD COLUMN competitionId TEXT", (err) => {});
        }
    });

    // Students
    db.run(`CREATE TABLE IF NOT EXISTS students (
      id TEXT PRIMARY KEY,
      name TEXT,
      teamId TEXT,
      competitionId TEXT,
      FOREIGN KEY(teamId) REFERENCES teams(id)
    )`, (err) => {
        if(!err) {
             db.run("ALTER TABLE students ADD COLUMN competitionId TEXT", (err) => {});
        }
    });

    // Judges
    db.run(`CREATE TABLE IF NOT EXISTS judges (
      id TEXT PRIMARY KEY,
      name TEXT,
      pin TEXT,
      assignedClassId TEXT,
      schoolId TEXT,
      competitionId TEXT,
      isChairman INTEGER DEFAULT 0,
      exclusions TEXT,
      FOREIGN KEY(assignedClassId) REFERENCES classes(id),
      FOREIGN KEY(schoolId) REFERENCES schools(id)
    )`, (err) => {
        if (!err) {
            db.run("ALTER TABLE judges ADD COLUMN schoolId TEXT", (err) => {});
            db.run("ALTER TABLE judges ADD COLUMN competitionId TEXT", (err) => {});
            db.run("ALTER TABLE judges ADD COLUMN isChairman INTEGER DEFAULT 0", (err) => {});
            db.run("ALTER TABLE judges ADD COLUMN exclusions TEXT", (err) => {});
        }
    });

    // Rounds
    db.run(`CREATE TABLE IF NOT EXISTS rounds (
      id TEXT PRIMARY KEY,
      name TEXT,
      topic TEXT,
      criteria TEXT,
      competitionId TEXT,
      completed INTEGER DEFAULT 0
    )`, (err) => {
        if (!err) {
            db.run("ALTER TABLE rounds ADD COLUMN criteria TEXT", (err) => {});
            db.run("ALTER TABLE rounds ADD COLUMN competitionId TEXT", (err) => {});
            db.run("ALTER TABLE rounds ADD COLUMN completed INTEGER DEFAULT 0", (err) => {});
        }
    });

    // Scores
    db.run(`CREATE TABLE IF NOT EXISTS scores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      studentId TEXT,
      judgeId TEXT,
      roundId TEXT,
      scoreValue REAL,
      criteriaScores TEXT,
      speakerRole TEXT,
      timestamp TEXT,
      competitionId TEXT,
      FOREIGN KEY(studentId) REFERENCES students(id),
      FOREIGN KEY(judgeId) REFERENCES judges(id),
      FOREIGN KEY(roundId) REFERENCES rounds(id)
    )`, (err) => {
        if (!err) {
            db.run("ALTER TABLE scores ADD COLUMN criteriaScores TEXT", (err) => {});
            db.run("ALTER TABLE scores ADD COLUMN speakerRole TEXT", (err) => {});
            db.run("ALTER TABLE scores ADD COLUMN competitionId TEXT", (err) => {});
        }
    });

    // Matches
    db.run(`CREATE TABLE IF NOT EXISTS matches (
      id TEXT PRIMARY KEY,
      roundId TEXT,
      team1Id TEXT,
      team2Id TEXT,
      judgeId TEXT,
      judgeId2 TEXT,
      judgeId3 TEXT,
      classId TEXT,
      competitionId TEXT,
      FOREIGN KEY(roundId) REFERENCES rounds(id),
      FOREIGN KEY(team1Id) REFERENCES teams(id),
      FOREIGN KEY(team2Id) REFERENCES teams(id),
      FOREIGN KEY(judgeId) REFERENCES judges(id),
      FOREIGN KEY(judgeId2) REFERENCES judges(id),
      FOREIGN KEY(judgeId3) REFERENCES judges(id),
      FOREIGN KEY(classId) REFERENCES classes(id)
    )`, (err) => {
        if(!err) {
             db.run("ALTER TABLE matches ADD COLUMN competitionId TEXT", (err) => {});
             db.run("ALTER TABLE matches ADD COLUMN judgeId2 TEXT", (err) => {});
             db.run("ALTER TABLE matches ADD COLUMN judgeId3 TEXT", (err) => {});
        }
    });

    // Messages
    db.run(`CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      text TEXT,
      senderId TEXT,
      receiverId TEXT,
      timestamp TEXT,
      competitionId TEXT
    )`, (err) => {
        if(!err) {
             db.run("ALTER TABLE messages ADD COLUMN competitionId TEXT", (err) => {});
        }
    });
    
    console.log('Database tables initialized.');
  });
}

module.exports = db;
