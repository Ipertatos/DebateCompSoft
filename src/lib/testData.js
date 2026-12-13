/**
 * Simulated realistic test data for Eikonikes competition logic verification.
 * 14 teams, 5 speakers each, 4 judges per room, 2 rounds.
 */

// Competition
export const mockCompetition = {
  id: 'test-eikonikes',
  name: 'Δοκιμαστικός Εικονικές 2025',
  type: 'eikonikes',
  level: 'gymnasio',
  date: new Date().toISOString(),
};

// 14 teams with Greek pseudonyms (διακριτές ομάδες, χωρίς σχολεία)
export const mockTeams = [
  { id: 't1', name: 'Αχιλλέας', category: 'junior', schoolId: null, type: 'discreet' },
  { id: 't2', name: 'Οδυσσέας', category: 'junior', schoolId: null, type: 'discreet' },
  { id: 't3', name: 'Θαλής', category: 'junior', schoolId: null, type: 'discreet' },
  { id: 't4', name: 'Πλάτων', category: 'junior', schoolId: null, type: 'discreet' },
  { id: 't5', name: 'Σωκράτης', category: 'junior', schoolId: null, type: 'discreet' },
  { id: 't6', name: 'Ηρακλής', category: 'junior', schoolId: null, type: 'discreet' },
  { id: 't7', name: 'Περικλής', category: 'junior', schoolId: null, type: 'discreet' },
  { id: 't8', name: 'Αριστοτέλης', category: 'junior', schoolId: null, type: 'discreet' },
  { id: 't9', name: 'Λεωνίδας', category: 'junior', schoolId: null, type: 'discreet' },
  { id: 't10', name: 'Σοφοκλής', category: 'junior', schoolId: null, type: 'discreet' },
  { id: 't11', name: 'Ευκλειδης', category: 'junior', schoolId: null, type: 'discreet' },
  { id: 't12', name: 'Πυθαγόρας', category: 'junior', schoolId: null, type: 'discreet' },
  { id: 't13', name: 'Αρχιμήδης', category: 'junior', schoolId: null, type: 'discreet' },
  { id: 't14', name: 'Δημοκρίτος', category: 'junior', schoolId: null, type: 'discreet' },
];

// 70 students (14 teams × 5 speakers), realistic Greek names
const firstNames = ['Νίκος', 'Μαρία', 'Κώστας', 'Ελένη', 'Γιάννης', 'Αννα', 'Δημήτρης', 'Σοφία', 'Αλέξανδρος', 'Χριστίνα',
  'Παναγιώτης', 'Κατερίνα', 'Στέφανος', 'Αναστασία', 'Γεώργιος', 'Ευγενία', 'Αντώνης', 'Ιωάννα', 'Βασίλης', 'Δέσποινα',
  'Θεόδωρος', 'Παρασκευή', 'Ηλίας', 'Αγγελική', 'Μιχάλης', 'Ευαγγελία', 'Φώτης', 'Αθηνά', 'Πέτρος', 'Μαργαρίτα',
  'Χάρης', 'Φωτεινή', 'Σπύρος', 'Κυριακή', 'Λευτέρης', 'Ελευθερία', 'Τάσος', 'Κλεοπάτρα', 'Βαγγέλης', 'Όλγα',
  'Κωνσταντίνος', 'Μαρίνα', 'Αριστείδης', 'Φαίδρα', 'Μανώλης', 'Ειρήνη', 'Αριστόβολος', 'Καλλιόπη', 'Γρηγόρης', 'Πηνελόπη',
  'Άγγελος', 'Θεοδώρα', 'Παύλος', 'Ευαγγελία', 'Θεοφάνης', 'Αρετή', 'Νικόλαος', 'Ελευθερία', 'Ηρακλής', 'Αθηνά',
  'Ιάσων', 'Αφροδίτη', 'Ορέστης', 'Καλλιρόη', 'Φίλιππος', 'Δανάη', 'Μάρκος', 'Ελένη', 'Αριστείδης', 'Σταυρούλα'];
let nameIdx = 0;
export const mockStudents = mockTeams.flatMap((team, ti) =>
  Array.from({ length: 5 }, (_, si) => ({
    id: `s${ti * 5 + si + 1}`,
    name: `${firstNames[(nameIdx++) % firstNames.length]} Μαθητής`,
    teamId: team.id,
  }))
);

// 28 judges (7 rooms × 4)
export const mockJudges = Array.from({ length: 28 }, (_, i) => ({
  id: `j${i + 1}`,
  name: `Κριτής ${i + 1}`,
  pin: `100${i + 1}`,
  isChairman: i % 3 === 0,
  schoolId: null,
}));

// 2 rounds
export const mockRounds = [
  { id: 'r1', name: '1ος Γύρος', completed: true },
  { id: 'r2', name: '2ος Γύρος', completed: false },
];

// 7 rooms
export const mockClasses = Array.from({ length: 7 }, (_, i) => ({
  id: `c${i + 1}`,
  name: `Αίθουσα ${i + 1}`,
}));

// Round 1 matches: 7 rooms, 14 teams paired, 4 judges per room (winner derived from scores)
export const mockMatchesR1 = [
  { id: 'm1', roundId: 'r1', team1Id: 't1', team2Id: 't2', judgeId: 'j1', judgeId2: 'j2', judgeId3: 'j3', judgeId4: 'j22', classId: 'c1' },
  { id: 'm2', roundId: 'r1', team1Id: 't3', team2Id: 't4', judgeId: 'j4', judgeId2: 'j5', judgeId3: 'j6', judgeId4: 'j23', classId: 'c2' },
  { id: 'm3', roundId: 'r1', team1Id: 't5', team2Id: 't6', judgeId: 'j7', judgeId2: 'j8', judgeId3: 'j9', judgeId4: 'j24', classId: 'c3' },
  { id: 'm4', roundId: 'r1', team1Id: 't7', team2Id: 't8', judgeId: 'j10', judgeId2: 'j11', judgeId3: 'j12', judgeId4: 'j25', classId: 'c4' },
  { id: 'm5', roundId: 'r1', team1Id: 't9', team2Id: 't10', judgeId: 'j13', judgeId2: 'j14', judgeId3: 'j15', judgeId4: 'j26', classId: 'c5' },
  { id: 'm6', roundId: 'r1', team1Id: 't11', team2Id: 't12', judgeId: 'j16', judgeId2: 'j17', judgeId3: 'j18', judgeId4: 'j27', classId: 'c6' },
  { id: 'm7', roundId: 'r1', team1Id: 't13', team2Id: 't14', judgeId: 'j19', judgeId2: 'j20', judgeId3: 'j21', judgeId4: 'j28', classId: 'c7' },
];

// Scores: 4 judges × 5 speakers × 2 teams × 7 matches. Optimal: 100/judge/speaker → 400/speaker, 2000/team
// Realistic randomness: 72-100 per judge (some variance in judging style, speaker quality)
const randInRange = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
export const mockScores = mockMatchesR1.flatMap((m) => {
  const teams = [m.team1Id, m.team2Id].filter(Boolean);
  const judges = [m.judgeId, m.judgeId2, m.judgeId3, m.judgeId4].filter(Boolean);
  return teams.flatMap(teamId => {
    const teamStudents = mockStudents.filter(s => s.teamId === teamId);
    return teamStudents.flatMap((s, si) =>
      judges.map((judgeId) => ({
        id: `sc_${m.id}_${s.id}_${judgeId}`,
        studentId: s.id,
        judgeId,
        roundId: m.roundId,
        scoreValue: randInRange(72, 100),
        speakerRole: String(si + 1),
        isFinal: 1,
      }))
    );
  });
});

// Derive winner/draw from actual scores (real calculations)
function getTeamScoreForRoundLocal(teamId, roundId, students, scores) {
  const teamStudents = students.filter(s => s.teamId === teamId);
  return teamStudents.reduce((total, s) => {
    const studentScores = scores.filter(sc => sc.studentId === s.id && sc.roundId === roundId);
    return total + studentScores.reduce((sum, sc) => sum + (sc.scoreValue || 0), 0);
  }, 0);
}
mockMatchesR1.forEach((m) => {
  if (!m.team2Id) {
    m.winnerTeamId = m.team1Id;
    m.isDraw = false;
  } else {
    const s1 = getTeamScoreForRoundLocal(m.team1Id, m.roundId, mockStudents, mockScores);
    const s2 = getTeamScoreForRoundLocal(m.team2Id, m.roundId, mockStudents, mockScores);
    if (s1 > s2) {
      m.winnerTeamId = m.team1Id;
      m.isDraw = false;
    } else if (s2 > s1) {
      m.winnerTeamId = m.team2Id;
      m.isDraw = false;
    } else {
      m.winnerTeamId = null;
      m.isDraw = true;
    }
  }
});

/**
 * Pure calculation helpers (mirror DataContext logic)
 */
/** When student has multiple roles in a round, use the role with the highest total (sum of all judges for that role) */
export function getSpeakerScoreForRound(studentId, roundId, scores) {
  const studentScores = scores.filter(sc => sc.studentId === studentId && sc.roundId === roundId);
  const byRole = {};
  studentScores.forEach(sc => {
    const role = sc.speakerRole || '1';
    if (!byRole[role]) byRole[role] = [];
    byRole[role].push(sc.scoreValue || 0);
  });
  const sumsPerRole = Object.values(byRole).map(vals => vals.reduce((a, b) => a + b, 0));
  return sumsPerRole.length > 0 ? Math.max(...sumsPerRole) : 0;
}

/** Team score: sum ALL scores for team students (no max-per-position; that applies only to speaker standings) */
export function getTeamScoreForRound(teamId, roundId, students, scores) {
  const teamStudentIds = new Set(students.filter(s => s.teamId === teamId).map(s => s.id));
  return scores
    .filter(sc => sc.roundId === roundId && teamStudentIds.has(sc.studentId))
    .reduce((sum, sc) => sum + (sc.scoreValue || 0), 0);
}

export function computeStandings(teams, students, scores, matches, rounds) {
  const teamStats = teams.map(t => ({
    id: t.id,
    teamId: t.id,
    name: t.name,
    category: t.category,
    wins: 0,
    points: 0,
  }));

  matches.forEach(m => {
    if (!m.roundId) return;
    const round = rounds.find(r => r.id === m.roundId);
    if (!round || !round.completed) return;

    const s1 = getTeamScoreForRound(m.team1Id, m.roundId, students, scores);
    const s2 = m.team2Id ? getTeamScoreForRound(m.team2Id, m.roundId, students, scores) : 0;

    if (m.team1Id && m.team2Id) {
      const t1 = teamStats.find(s => s.id === m.team1Id);
      const t2 = teamStats.find(s => s.id === m.team2Id);
      if (t1) t1.points += s1;
      if (t2) t2.points += s2;

      if (m.winnerTeamId || m.isDraw) {
        if (m.isDraw) { if (t1) t1.wins += 0.5; if (t2) t2.wins += 0.5; }
        else if (m.winnerTeamId === m.team1Id) { if (t1) t1.wins += 1; }
        else if (m.winnerTeamId === m.team2Id) { if (t2) t2.wins += 1; }
      } else {
        if (s1 > s2) { if (t1) t1.wins += 1; }
        else if (s2 > s1) { if (t2) t2.wins += 1; }
        else { if (t1) t1.wins += 0.5; if (t2) t2.wins += 0.5; }
      }
    } else if (m.team1Id) {
      const t1 = teamStats.find(s => s.id === m.team1Id);
      if (t1) { t1.wins += 1; t1.points += 50; }
    }
  });

  return teamStats;
}

/** Validation: count judges per team per match per round. For eikonikes expected=4, else 3. */
export function validateJudgesPerTeam(matches, scores, students, isEikonikes = false) {
  const expected = isEikonikes ? 4 : 3;
  const issues = [];
  matches.forEach(m => {
    const matchIsEikonikes = isEikonikes || (m.judgeId4 != null && m.judgeId4 !== '');
    const exp = matchIsEikonikes ? 4 : 3;
    [m.team1Id, m.team2Id].filter(Boolean).forEach(teamId => {
      const teamStudents = students.filter(s => s.teamId === teamId);
      const judgeIds = new Set();
      teamStudents.forEach(s => {
        scores.filter(sc => sc.studentId === s.id && sc.roundId === m.roundId).forEach(sc => {
          judgeIds.add(sc.judgeId);
        });
      });
      const count = judgeIds.size;
      if (count !== exp) {
        issues.push({ matchId: m.id, teamId, count, expected: exp });
      }
    });
  });
  return issues;
}

/** Validation: speaker sum, team sum. Eikonikes: 400/2000, else 300/1500 */
export function validateSums(students, scores, matches, isEikonikes = false) {
  const issues = [];
  matches.forEach(m => {
    const matchIsEikonikes = isEikonikes || (m.judgeId4 != null && m.judgeId4 !== '');
    const spMax = matchIsEikonikes ? 400 : 300;
    const tmMax = matchIsEikonikes ? 2000 : 1500;
    const teamStudents = students.filter(s => s.teamId === m.team1Id || (m.team2Id && s.teamId === m.team2Id));
    const studentIds = [...new Set(teamStudents.map(s => s.id))];
    studentIds.forEach(studentId => {
      const sum = getSpeakerScoreForRound(studentId, m.roundId, scores);
      if (sum > spMax) issues.push({ type: 'speaker', studentId, roundId: m.roundId, sum, max: spMax });
    });
    [m.team1Id, m.team2Id].filter(Boolean).forEach(teamId => {
      const sum = getTeamScoreForRound(teamId, m.roundId, students, scores);
      if (sum > tmMax) issues.push({ type: 'team', teamId, roundId: m.roundId, sum, max: tmMax });
    });
  });
  return issues;
}
