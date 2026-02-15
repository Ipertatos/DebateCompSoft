const express = require('express');
const cors = require('cors');
const db = require('./database.cjs');

const app = express();
const PORT = 3002;

app.use(cors());
app.use(express.json());

// Request logging middleware
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

// Convert ? placeholders to PostgreSQL $1, $2, ...
function toPgPlaceholders(sql, params = []) {
  let i = 0;
  const pgSql = sql.replace(/\?/g, () => `$${++i}`);
  return [pgSql, params];
}

// Quote camelCase columns for PostgreSQL
function quoteCamelColumns(sql) {
  const cols = ['competitionId', 'schoolId', 'teamId', 'classId', 'assignedClassId',
    'judgeId2', 'judgeId3', 'judgeId', 'team1Id', 'team2Id', 'roundId', 'studentId',
    'senderId', 'receiverId', 'scoreValue', 'criteriaScores', 'speakerRole', 'isChairman'];
  let s = sql;
  for (const col of cols) {
    const re = new RegExp(`\\b${col.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'g');
    s = s.replace(re, `"${col}"`);
  }
  return s;
}

// Helper for async db operations (PostgreSQL)
const query = async (sql, params = []) => {
  const quoted = quoteCamelColumns(sql);
  const [pgSql, pgParams] = toPgPlaceholders(quoted, params);
  try {
    const result = await db.query(pgSql, pgParams);
    return result.rows;
  } catch (err) {
    console.error('Database Query Error:', err.message, 'SQL:', pgSql, 'Params:', pgParams);
    throw err;
  }
};

const run = async (sql, params = []) => {
  const quoted = quoteCamelColumns(sql);
  const [pgSql, pgParams] = toPgPlaceholders(quoted, params);
  try {
    const result = await db.query(pgSql, pgParams);
    return result;
  } catch (err) {
    console.error('Database Run Error:', err.message, 'SQL:', pgSql, 'Params:', pgParams);
    throw err;
  }
};

// --- Routes ---

// Competitions
app.get('/api/competitions', async (req, res) => {
  try {
    // Exclude competitions explicitly marked as 'unactive'
    const rows = await query("SELECT * FROM competitions WHERE status != 'unactive' OR status IS NULL");
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/competitions', async (req, res) => {
  const { id, name, date, status, level, type } = req.body;
  if (!id || !name) return res.status(400).json({ error: 'Missing required fields' });
  try {
    await run('INSERT INTO competitions (id, name, date, status, level, type) VALUES (?, ?, ?, ?, ?, ?)', [id, name, date, status, level, type]);
    res.json({ id, name, date, status, level, type });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/competitions/:id', async (req, res) => {
    try {
        const compId = req.params.id;
        
        // 1. Get the competition details to find its TYPE (e.g., 'ditoi', 'protreptikoi')
        const comp = await query('SELECT * FROM competitions WHERE id = ?', [compId]);
        if (!comp || comp.length === 0) {
            return res.status(404).json({ error: 'Competition not found' });
        }
        const compType = comp[0].type;

        // 2. Check if there are OTHER competitions of the SAME TYPE
        const otherComps = await query('SELECT * FROM competitions WHERE type = ? AND id != ?', [compType, compId]);
        const hasSharedResources = otherComps.length > 0;

        // 3. Delete Competition-Specific Data (Always safe to delete)
        await run('DELETE FROM teams WHERE competitionId = ?', [compId]);
        await run('DELETE FROM students WHERE competitionId = ?', [compId]);
        await run('DELETE FROM classes WHERE competitionId = ?', [compId]);
        await run('DELETE FROM rounds WHERE competitionId = ?', [compId]);
        await run('DELETE FROM scores WHERE competitionId = ?', [compId]);
        await run('DELETE FROM matches WHERE competitionId = ?', [compId]);
        await run('DELETE FROM messages WHERE competitionId = ?', [compId]);

        // 4. Handle Shared Resources (Judges & Schools)
        if (hasSharedResources) {
            // Only delete judges/schools LINKED explicitly to THIS competition 
            // AND NOT used by others? 
            // Actually, in the current model:
            // Judges have a 'competitionId' field.
            // But we said we "share" judges by fetching all judges of same TYPE.
            // So a judge created in Comp A (competitionId=A) is visible in Comp B.
            // If we delete Comp A, we delete the judge... which removes them from Comp B too!
            
            // To fix this properly, we should ideally decouple judges from competitions or change ownership.
            // BUT for now, the request is: "if they do dont delete them".
            
            // So: If there are other competitions of the same type, we DO NOT delete the judges/schools 
            // that are technically "owned" by this competition ID, because they are effectively shared.
            // We only delete the competition record itself and the strictly local data (teams, rounds, etc.).
            
            // We do NOT delete from 'judges' or 'schools' where competitionId = compId
            console.log(`Preserving shared resources (judges/schools) for competition ${compId} because other '${compType}' competitions exist.`);
        } else {
            // No other competitions of this type exist. Safe to clean up everything.
            await run('DELETE FROM judges WHERE competitionId = ?', [compId]);
            await run('DELETE FROM schools WHERE competitionId = ?', [compId]);
        }

        // 5. Finally, delete the competition record
        await run('DELETE FROM competitions WHERE id = ?', [compId]);
        
        res.json({ message: 'Deleted', sharedPreserved: hasSharedResources });
    } catch (err) { res.status(500).json({ error: err.message }); }
});


// Schools
app.get('/api/schools', async (req, res) => {
  const { competitionId } = req.query;
  try {
    const sql = competitionId ? 'SELECT * FROM schools WHERE competitionId = ?' : 'SELECT * FROM schools';
    const params = competitionId ? [competitionId] : [];
    const rows = await query(sql, params);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/schools', async (req, res) => {
  const { id, name, competitionId } = req.body;
  if (!id || !name) return res.status(400).json({ error: 'Missing required fields: id, name' });
  try {
    await run('INSERT INTO schools (id, name, competitionId) VALUES (?, ?, ?)', [id, name, competitionId]);
    res.json({ id, name, competitionId });
  } catch (err) { 
    console.error(err);
    res.status(500).json({ error: err.message }); 
  }
});

app.delete('/api/schools/:id', async (req, res) => {
  try {
    await run('DELETE FROM schools WHERE id = ?', [req.params.id]);
    res.json({ message: 'Deleted' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// Classes
app.get('/api/classes', async (req, res) => {
  const { competitionId } = req.query;
  try {
    const sql = competitionId ? 'SELECT * FROM classes WHERE competitionId = ?' : 'SELECT * FROM classes';
    const params = competitionId ? [competitionId] : [];
    const rows = await query(sql, params);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/classes', async (req, res) => {
  const { id, name, competitionId } = req.body;
  if (!id || !name) return res.status(400).json({ error: 'Missing required fields: id, name' });
  try {
    await run('INSERT INTO classes (id, name, competitionId) VALUES (?, ?, ?)', [id, name, competitionId]);
    res.json({ id, name, competitionId });
  } catch (err) { 
    console.error(err);
    res.status(500).json({ error: err.message }); 
  }
});

app.delete('/api/classes/:id', async (req, res) => {
  try {
    await run('DELETE FROM classes WHERE id = ?', [req.params.id]);
    res.json({ message: 'Deleted' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// Teams
app.get('/api/teams', async (req, res) => {
  const { competitionId } = req.query;
  try {
    const sql = competitionId ? 'SELECT * FROM teams WHERE competitionId = ?' : 'SELECT * FROM teams';
    const params = competitionId ? [competitionId] : [];
    const rows = await query(sql, params);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/teams', async (req, res) => {
  const { id, name, type, schoolId, category, competitionId } = req.body;
  if (!id || !name) return res.status(400).json({ error: 'Missing required fields: id, name' });
  try {
    const safeSchoolId = (schoolId && String(schoolId).trim()) ? schoolId : null;
    await run('INSERT INTO teams (id, name, type, schoolId, category, competitionId) VALUES (?, ?, ?, ?, ?, ?)', [id, name, type, safeSchoolId, category, competitionId]);
    res.json({ id, name, type, schoolId: safeSchoolId, category, competitionId });
  } catch (err) { 
    console.error(err);
    res.status(500).json({ error: err.message }); 
  }
});

app.delete('/api/teams/:id', async (req, res) => {
  try {
    await run('DELETE FROM teams WHERE id = ?', [req.params.id]);
    res.json({ message: 'Deleted' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// Students
app.get('/api/students', async (req, res) => {
  const { competitionId } = req.query;
  try {
    const sql = competitionId ? 'SELECT * FROM students WHERE competitionId = ?' : 'SELECT * FROM students';
    const params = competitionId ? [competitionId] : [];
    const rows = await query(sql, params);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/students', async (req, res) => {
  const { id, name, teamId, competitionId } = req.body;
  if (!id || !name || !teamId) return res.status(400).json({ error: 'Missing required fields: id, name, teamId' });
  try {
    await run('INSERT INTO students (id, name, teamId, competitionId) VALUES (?, ?, ?, ?)', [id, name, teamId, competitionId]);
    res.json({ id, name, teamId, competitionId });
  } catch (err) { 
    console.error(err);
    res.status(500).json({ error: err.message }); 
  }
});

app.delete('/api/students/:id', async (req, res) => {
  try {
    await run('DELETE FROM students WHERE id = ?', [req.params.id]);
    res.json({ message: 'Deleted' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.put('/api/students/:id', async (req, res) => {
    const { id } = req.params;
    const { name, teamId } = req.body;
    try {
        let fields = [];
        let params = [];
        
        if (name !== undefined) { fields.push('name = ?'); params.push(name); }
        if (teamId !== undefined) { fields.push('teamId = ?'); params.push(teamId); }
        
        if (fields.length === 0) return res.status(400).json({ error: 'No fields to update' });
        
        params.push(id);
        const sql = `UPDATE students SET ${fields.join(', ')} WHERE id = ?`;
        
        await run(sql, params);
        res.json({ id, message: 'Updated' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: err.message });
    }
});

// Judges
app.get('/api/judges', async (req, res) => {
  const { competitionId } = req.query;
  try {
    let sql;
    let params = [];
    
    if (competitionId) {
        // Fetch judges from ALL competitions of the same TYPE
        // Join with schools to get schoolName for conflict detection across competitions
        sql = `
            SELECT j.*, s.name as schoolName
            FROM judges j
            JOIN competitions c1 ON j.competitionId = c1.id
            JOIN competitions c2 ON c2.id = ?
            LEFT JOIN schools s ON j.schoolId = s.id
            WHERE c1.type = c2.type
        `;
        params = [competitionId];
    } else {
        sql = `
            SELECT j.*, s.name as schoolName 
            FROM judges j
            LEFT JOIN schools s ON j.schoolId = s.id
        `;
    }
    
    const rows = await query(sql, params);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/judges/busy', async (req, res) => {
    const { competitionId } = req.query;
    if (!competitionId) return res.status(400).json({ error: 'competitionId required' });
    
    try {
        // Find judges assigned to incomplete rounds in any competition of the same type
        const sql = `
            SELECT m.judgeId, m.judgeId2, m.judgeId3
            FROM matches m
            JOIN rounds r ON m.roundId = r.id
            JOIN competitions cMatch ON m.competitionId = cMatch.id
            JOIN competitions cCurrent ON cCurrent.id = ?
            WHERE cMatch.type = cCurrent.type
            AND r.completed = 0
        `;
        const rows = await query(sql, [competitionId]);
        
        const busyIds = new Set();
        rows.forEach(row => {
            if (row.judgeId) busyIds.add(row.judgeId);
            if (row.judgeId2) busyIds.add(row.judgeId2);
            if (row.judgeId3) busyIds.add(row.judgeId3);
        });
        
        res.json(Array.from(busyIds));
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/judges', async (req, res) => {
  const { id, name, pin, assignedClassId, schoolId, competitionId, isChairman, exclusions } = req.body;
  if (!id || !name || !pin) return res.status(400).json({ error: 'Missing required fields: id, name, pin' });
  try {
    const isChair = isChairman ? 1 : 0;
    const safeClassId = (assignedClassId && assignedClassId.trim()) ? assignedClassId : null;
    const safeSchoolId = (schoolId && schoolId.trim()) ? schoolId : null;
    await run('INSERT INTO judges (id, name, pin, assignedClassId, schoolId, competitionId, isChairman, exclusions) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', 
        [id, name, pin, safeClassId, safeSchoolId, competitionId, isChair, exclusions || '']);
    res.json({ id, name, pin, assignedClassId: safeClassId, schoolId: safeSchoolId, competitionId, isChairman: isChair, exclusions: exclusions || '' });
  } catch (err) { 
    console.error(err);
    res.status(500).json({ error: err.message }); 
  }
});

app.delete('/api/judges/:id', async (req, res) => {
  try {
    await run('DELETE FROM judges WHERE id = ?', [req.params.id]);
    res.json({ message: 'Deleted' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.put('/api/judges/:id', async (req, res) => {
  const { id } = req.params;
  const { name, pin, assignedClassId, schoolId, isChairman, exclusions } = req.body;
  try {
    const isChair = isChairman ? 1 : 0;
    // We update fields if provided.
    // For simplicity, let's update all provided fields or just isChairman if that's what we mostly need.
    // But let's build a dynamic update query like rounds/scores.
    let fields = [];
    let params = [];
    
    if (name !== undefined) { fields.push('name = ?'); params.push(name); }
    if (pin !== undefined) { fields.push('pin = ?'); params.push(pin); }
    if (assignedClassId !== undefined) { fields.push('assignedClassId = ?'); params.push((assignedClassId && String(assignedClassId).trim()) ? assignedClassId : null); }
    if (schoolId !== undefined) { fields.push('schoolId = ?'); params.push((schoolId && String(schoolId).trim()) ? schoolId : null); }
    if (isChairman !== undefined) { fields.push('isChairman = ?'); params.push(isChair); }
    if (exclusions !== undefined) { fields.push('exclusions = ?'); params.push(exclusions); }

    if (fields.length === 0) return res.status(400).json({ error: 'No fields to update' });

    params.push(id);
    const sql = `UPDATE judges SET ${fields.join(', ')} WHERE id = ?`;
    
    await run(sql, params);
    // Fetch updated to return? Or just success message.
    res.json({ id, message: 'Updated' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// Rounds
app.get('/api/rounds', async (req, res) => {
  const { competitionId } = req.query;
  try {
    const sql = competitionId ? 'SELECT * FROM rounds WHERE competitionId = ?' : 'SELECT * FROM rounds';
    const params = competitionId ? [competitionId] : [];
    const rows = await query(sql, params);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/rounds', async (req, res) => {
  const { id, name, topic, criteria, competitionId, completed } = req.body;
  if (!id || !name) return res.status(400).json({ error: 'Missing required fields: id, name' });
  try {
    const criteriaJson = typeof criteria === 'object' ? JSON.stringify(criteria) : criteria;
    const isCompleted = completed ? 1 : 0;
    await run('INSERT INTO rounds (id, name, topic, criteria, competitionId, completed) VALUES (?, ?, ?, ?, ?, ?)', [id, name, topic, criteriaJson, competitionId, isCompleted]);
    res.json({ id, name, topic, criteria, competitionId, completed: isCompleted });
  } catch (err) { 
    console.error(err);
    res.status(500).json({ error: err.message }); 
  }
});

app.put('/api/rounds/:id', async (req, res) => {
    const { name, topic, criteria, completed } = req.body;
    try {
        // Build dynamic query based on fields provided
        let fields = [];
        let params = [];
        
        if (name !== undefined) { fields.push('name = ?'); params.push(name); }
        if (topic !== undefined) { fields.push('topic = ?'); params.push(topic); }
        if (criteria !== undefined) { 
            const criteriaJson = typeof criteria === 'object' ? JSON.stringify(criteria) : criteria;
            fields.push('criteria = ?'); 
            params.push(criteriaJson); 
        }
        if (completed !== undefined) { 
            fields.push('completed = ?'); 
            params.push(completed ? 1 : 0); 
        }

        if (fields.length === 0) return res.status(400).json({ error: 'No fields to update' });

        params.push(req.params.id);
        const sql = `UPDATE rounds SET ${fields.join(', ')} WHERE id = ?`;
        
        await run(sql, params);
        res.json({ id: req.params.id, message: 'Updated' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/rounds/:id', async (req, res) => {
  try {
    await run('DELETE FROM rounds WHERE id = ?', [req.params.id]);
    res.json({ message: 'Deleted' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// Scores
app.get('/api/scores', async (req, res) => {
  const { competitionId } = req.query;
  try {
    const sql = competitionId ? 'SELECT * FROM scores WHERE competitionId = ?' : 'SELECT * FROM scores';
    const params = competitionId ? [competitionId] : [];
    const rows = await query(sql, params);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/scores', async (req, res) => {
  const { studentId, judgeId, roundId, scoreValue, criteriaScores, speakerRole, timestamp, competitionId } = req.body;
  if (!studentId || !judgeId || !roundId) return res.status(400).json({ error: 'Missing required fields' });

  try {
    // Check if round is completed
    const round = await query('SELECT completed FROM rounds WHERE id = ?', [roundId]);
    if (round && round.length > 0 && (round[0].completed === 1 || round[0].completed === true)) {
        return res.status(403).json({ error: 'Round is completed. Scores cannot be updated.' });
    }

    const criteriaJson = typeof criteriaScores === 'object' ? JSON.stringify(criteriaScores) : criteriaScores;

    // Check if exists
    const existing = await query('SELECT * FROM scores WHERE studentId = ? AND judgeId = ? AND roundId = ?', [studentId, judgeId, roundId]);
    if (existing.length > 0) {
      await run('UPDATE scores SET scoreValue = ?, criteriaScores = ?, speakerRole = ?, timestamp = ? WHERE id = ?', [scoreValue, criteriaJson, speakerRole, timestamp, existing[0].id]);
      res.json({ ...existing[0], scoreValue, criteriaScores, speakerRole, timestamp });
    } else {
      await run('INSERT INTO scores (studentId, judgeId, roundId, scoreValue, criteriaScores, speakerRole, timestamp, competitionId) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', 
        [studentId, judgeId, roundId, scoreValue, criteriaJson, speakerRole, timestamp, competitionId]);
      res.json({ studentId, judgeId, roundId, scoreValue, criteriaScores, speakerRole, timestamp, competitionId });
    }
  } catch (err) { 
    console.error(err);
    res.status(500).json({ error: err.message }); 
  }
});

app.delete('/api/scores', async (req, res) => {
  const { competitionId } = req.query;
  try {
    // Force wait for delete to complete
    if (competitionId) {
        await run('DELETE FROM scores WHERE competitionId = ?', [competitionId]);
    } else {
        await run('DELETE FROM scores');
    }
    
    // Verify deletion
    const remaining = await query('SELECT count(*) as count FROM scores');
    console.log('Scores remaining after clear:', remaining[0].count);
    
    res.json({ message: 'Scores cleared', count: remaining[0].count });
  } catch (err) {
    console.error("Delete scores error:", err);
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/scores/:id', async (req, res) => {
  const { scoreValue, criteriaScores } = req.body;
  try {
    // Fetch score to get roundId
    const score = await query('SELECT roundId FROM scores WHERE id = ?', [req.params.id]);
    if (score && score.length > 0) {
        const roundId = score[0].roundId;
        // Check if round is completed
        const round = await query('SELECT completed FROM rounds WHERE id = ?', [roundId]);
        if (round && round.length > 0 && (round[0].completed === 1 || round[0].completed === true)) {
            return res.status(403).json({ error: 'Round is completed. Scores cannot be updated.' });
        }
    }

    const criteriaJson = typeof criteriaScores === 'object' ? JSON.stringify(criteriaScores) : criteriaScores;
    // Only update criteriaScores if provided
    if (criteriaScores !== undefined) {
        await run('UPDATE scores SET scoreValue = ?, criteriaScores = ? WHERE id = ?', [scoreValue, criteriaJson, req.params.id]);
        res.json({ id: req.params.id, scoreValue, criteriaScores });
    } else {
        await run('UPDATE scores SET scoreValue = ? WHERE id = ?', [scoreValue, req.params.id]);
        res.json({ id: req.params.id, scoreValue });
    }
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/scores/:id', async (req, res) => {
  try {
    await run('DELETE FROM scores WHERE id = ?', [req.params.id]);
    res.json({ message: 'Deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// Matches
app.get('/api/matches', async (req, res) => {
  const { competitionId } = req.query;
  try {
    const sql = competitionId ? 'SELECT * FROM matches WHERE competitionId = ?' : 'SELECT * FROM matches';
    const params = competitionId ? [competitionId] : [];
    const rows = await query(sql, params);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/matches', async (req, res) => {
  const { matches, roundId, competitionId, category } = req.body;
  if (roundId && Array.isArray(matches)) {
    try {
      if (category) {
        // Delete only matches of this category for this round
        // We identify match category by the first team's category
        const sql = `
          DELETE FROM matches 
          WHERE roundId = ? 
          AND id IN (
            SELECT m.id 
            FROM matches m 
            JOIN teams t ON m.team1Id = t.id 
            WHERE t.category = ?
          )
        `;
        await run(sql, [roundId, category]);
      } else {
        // Default: Delete all matches for this round (legacy behavior)
        await run('DELETE FROM matches WHERE roundId = ?', [roundId]);
      }

      for (const m of matches) {
        await run('INSERT INTO matches (id, roundId, team1Id, team2Id, judgeId, judgeId2, judgeId3, classId, competitionId) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', 
          [m.id, roundId, m.team1Id, m.team2Id, m.judgeId, m.judgeId2, m.judgeId3, m.classId, competitionId]);
      }
      res.json({ message: 'Saved' });
    } catch (err) { 
      console.error(err);
      res.status(500).json({ error: err.message }); 
    }
  } else {
    res.status(400).json({ error: 'Invalid format' });
  }
});

// Messages
app.get('/api/messages', async (req, res) => {
  const { competitionId } = req.query;
  try {
    const sql = competitionId ? 'SELECT * FROM messages WHERE competitionId = ?' : 'SELECT * FROM messages';
    const params = competitionId ? [competitionId] : [];
    const rows = await query(sql, params);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/messages', async (req, res) => {
  const { id, text, senderId, receiverId, timestamp, competitionId } = req.body;
  if (!id || !text) return res.status(400).json({ error: 'Missing required fields' });
  try {
    await run('INSERT INTO messages (id, text, senderId, receiverId, timestamp, competitionId) VALUES (?, ?, ?, ?, ?, ?)', 
      [id, text, senderId, receiverId, timestamp, competitionId]);
    res.json({ id, text, senderId, receiverId, timestamp, competitionId });
  } catch (err) { 
    console.error(err);
    res.status(500).json({ error: err.message }); 
  }
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT} (updated)`);
});
