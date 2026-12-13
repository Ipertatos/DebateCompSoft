import React from 'react';
import { Link } from 'react-router-dom';
import {
  mockCompetition,
  mockTeams,
  mockStudents,
  mockJudges,
  mockRounds,
  mockClasses,
  mockMatchesR1,
  mockScores,
  getTeamScoreForRound,
  getSpeakerScoreForRound,
  computeStandings,
  validateJudgesPerTeam,
  validateSums,
} from '../lib/testData';
import { generateRound2Pairings } from '../lib/pairingLogic';

export default function TestLogic() {
  const rounds = mockRounds;
  const matches = mockMatchesR1;

  // 1. Team scores per round
  const teamScoresByRound = {};
  rounds.forEach(r => {
    teamScoresByRound[r.id] = {};
    mockTeams.forEach(t => {
      teamScoresByRound[r.id][t.id] = getTeamScoreForRound(t.id, r.id, mockStudents, mockScores);
    });
  });

  // 2. Speaker stats (sum across rounds)
  const speakerStats = mockStudents.map(s => ({
    ...s,
    totalScore: rounds.reduce((sum, r) => sum + getSpeakerScoreForRound(s.id, r.id, mockScores), 0),
    teamName: mockTeams.find(t => t.id === s.teamId)?.name,
  })).sort((a, b) => b.totalScore - a.totalScore);

  // 3. Standings (using winnerTeamId from matches)
  const standings = computeStandings(mockTeams, mockStudents, mockScores, matches, rounds);
  const sortedStandings = [...standings].sort((a, b) => b.wins - a.wins || b.points - a.points);

  // Opponent per team (R1)
  const getOpponent = (teamId) => {
    const m = matches.find(m => m.team1Id === teamId || m.team2Id === teamId);
    if (!m) return null;
    const oppId = m.team1Id === teamId ? m.team2Id : m.team1Id;
    return oppId ? mockTeams.find(t => t.id === oppId)?.name : 'Bye';
  };

  // 4. Validation
  const judgeIssues = validateJudgesPerTeam(matches, mockScores, mockStudents);
  const sumIssues = validateSums(mockStudents, mockScores, matches);

  // 5. Round 2 pairing preview (first loser in winners)
  const r1Standings = computeStandings(mockTeams, mockStudents, mockScores, matches, rounds);
  const standingsForPairing = r1Standings.map(s => ({
    ...s,
    teamId: s.id,
    schoolId: null,
    schoolName: null,
  }));
  const r2Pairings = generateRound2Pairings(standingsForPairing, mockJudges, mockClasses, true);

  // Top 4 teams (by total points R1+R2 - we only have R1 data, so use R1 points)
  const totalTeamPoints = mockTeams.map(t => ({
    ...t,
    totalPoints: rounds.reduce((sum, r) => sum + (teamScoresByRound[r.id]?.[t.id] || 0), 0),
  }));
  const top4Teams = [...totalTeamPoints].sort((a, b) => b.totalPoints - a.totalPoints).slice(0, 4);
  const top10Speakers = speakerStats.slice(0, 10);

  return (
    <div className="min-h-screen bg-gray-100 dark:bg-gray-900 p-6 font-sans">
      <div className="max-w-6xl mx-auto space-y-8">
        <header className="flex justify-between items-center border-b dark:border-gray-700 pb-4">
          <h1 className="text-2xl font-bold text-blue-800 dark:text-blue-400">
            🧪 Δοκιμή Λογικής – {mockCompetition.name}
          </h1>
          <Link
            to="/"
            className="text-blue-600 hover:underline dark:text-blue-400"
          >
            ← Επιστροφή
          </Link>
        </header>

        {/* Overview */}
        <section className="bg-white dark:bg-gray-800 rounded-lg p-6 shadow">
          <h2 className="text-lg font-bold mb-4 dark:text-white">Στοιχεία Δεδομένων</h2>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 text-sm">
            <div className="bg-gray-50 dark:bg-gray-700 p-3 rounded">
              <div className="text-gray-500">Ομάδες</div>
              <div className="font-bold text-lg dark:text-white">{mockTeams.length}</div>
            </div>
            <div className="bg-gray-50 dark:bg-gray-700 p-3 rounded">
              <div className="text-gray-500">Μαθητές</div>
              <div className="font-bold text-lg dark:text-white">{mockStudents.length}</div>
            </div>
            <div className="bg-gray-50 dark:bg-gray-700 p-3 rounded">
              <div className="text-gray-500">Κριτές</div>
              <div className="font-bold text-lg dark:text-white">{mockJudges.length}</div>
            </div>
            <div className="bg-gray-50 dark:bg-gray-700 p-3 rounded">
              <div className="text-gray-500">Αγώνες R1</div>
              <div className="font-bold text-lg dark:text-white">{matches.length}</div>
            </div>
            <div className="bg-gray-50 dark:bg-gray-700 p-3 rounded">
              <div className="text-gray-500">Βαθμολογίες</div>
              <div className="font-bold text-lg dark:text-white">{mockScores.length}</div>
            </div>
          </div>
        </section>

        {/* Team scores per round */}
        <section className="bg-white dark:bg-gray-800 rounded-lg p-6 shadow">
          <h2 className="text-lg font-bold mb-4 dark:text-white">Άθροισμα Ομάδων ανά Γύρο (από 3 κριτές)</h2>
          <p className="text-sm text-gray-500 mb-4">Όριο ανά ομάδα/γύρο: 1500</p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b dark:border-gray-600">
                  <th className="text-left p-2 dark:text-white">Ομάδα</th>
                  {rounds.map(r => (
                    <th key={r.id} className="text-right p-2 dark:text-white">{r.name}</th>
                  ))}
                  <th className="text-right p-2 dark:text-white">Σύνολο</th>
                </tr>
              </thead>
              <tbody>
                {mockTeams.map(t => {
                  const r1 = teamScoresByRound['r1']?.[t.id] || 0;
                  const total = r1; // R2 has no scores yet
                  const ok = r1 <= 1500;
                  return (
                    <tr key={t.id} className="border-b dark:border-gray-600">
                      <td className="p-2 dark:text-white">{t.name}</td>
                      <td className={`p-2 text-right ${ok ? '' : 'text-red-600 font-bold'}`}>
                        {r1} {!ok && '⚠️'}
                      </td>
                      <td className="p-2 text-right dark:text-gray-400">–</td>
                      <td className="p-2 text-right font-bold dark:text-white">{total}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Standings with win/loss */}
        <section className="bg-white dark:bg-gray-800 rounded-lg p-6 shadow">
          <h2 className="text-lg font-bold mb-4 dark:text-white">Κατάταξη (με νίκη/ήττα από winnerTeamId)</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b dark:border-gray-600">
                  <th className="text-left p-2 dark:text-white">#</th>
                  <th className="text-left p-2 dark:text-white">Ομάδα</th>
                  <th className="text-right p-2 dark:text-white">Νίκες</th>
                  <th className="text-right p-2 dark:text-white">Πόντοι</th>
                </tr>
              </thead>
              <tbody>
                {sortedStandings.map((s, idx) => {
                  const opp = getOpponent(s.id);
                  return (
                    <tr key={s.id} className={`border-b dark:border-gray-600 ${idx < 4 ? 'bg-yellow-50 dark:bg-yellow-900/10 font-bold' : ''}`}>
                      <td className="p-2">{idx + 1}</td>
                      <td className="p-2">
                        <span className="dark:text-white">{s.name}</span>
                        {opp && (
                          <span className="ml-2 text-emerald-600 dark:text-emerald-400 font-normal">
                            vs {opp}
                          </span>
                        )}
                      </td>
                      <td className="p-2 text-right">{s.wins}</td>
                      <td className="p-2 text-right">{s.points.toFixed(0)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Top 4 & Top 10 */}
        <section className="grid md:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-gray-800 rounded-lg p-6 shadow">
            <h2 className="text-lg font-bold mb-4 dark:text-white">Καλύτερες 4 Ομάδες (σύνολο πόντων)</h2>
            <ol className="list-decimal list-inside space-y-2">
              {top4Teams.map((t, i) => (
                <li key={t.id} className="dark:text-white">
                  {t.name} — {t.totalPoints} πόντοι
                </li>
              ))}
            </ol>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-lg p-6 shadow">
            <h2 className="text-lg font-bold mb-4 dark:text-white">Καλύτεροι 10 Ομιλητές</h2>
            <ol className="list-decimal list-inside space-y-2">
              {top10Speakers.map((s, i) => (
                <li key={s.id} className="dark:text-white">
                  {s.name} ({s.teamName}) — {s.totalScore} πόντοι
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Speaker scores - sample with 300 limit check */}
        <section className="bg-white dark:bg-gray-800 rounded-lg p-6 shadow">
          <h2 className="text-lg font-bold mb-4 dark:text-white">Άθροισμα Ομιλητή ανά Γύρο (όριο 300)</h2>
          <p className="text-sm text-gray-500 mb-4">Δείγμα 5 ομιλητών — άθροισμα από 3 κριτές</p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b dark:border-gray-600">
                  <th className="text-left p-2 dark:text-white">Ομιλητής</th>
                  <th className="text-left p-2 dark:text-white">Ομάδα</th>
                  <th className="text-right p-2 dark:text-white">R1</th>
                  <th className="text-right p-2 dark:text-white">OK</th>
                </tr>
              </thead>
              <tbody>
                {speakerStats.slice(0, 5).map(s => {
                  const r1Score = getSpeakerScoreForRound(s.id, 'r1', mockScores);
                  const ok = r1Score <= 300;
                  return (
                    <tr key={s.id} className="border-b dark:border-gray-600">
                      <td className="p-2 dark:text-white">{s.name}</td>
                      <td className="p-2 dark:text-gray-400">{s.teamName}</td>
                      <td className={`p-2 text-right ${ok ? '' : 'text-red-600 font-bold'}`}>
                        {r1Score} {!ok && '⚠️'}
                      </td>
                      <td className="p-2 text-right">{ok ? '✓' : '✗'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Validation results */}
        <section className="bg-white dark:bg-gray-800 rounded-lg p-6 shadow">
          <h2 className="text-lg font-bold mb-4 dark:text-white">Έλεγχοι Επικυρωτικότητας</h2>
          <div className="space-y-4">
            <div>
              <h3 className="font-semibold dark:text-white">3 Κριτές ανά ομάδα</h3>
              {judgeIssues.length === 0 ? (
                <p className="text-green-600 dark:text-green-400">✓ Όλες οι ομάδες έχουν ακριβώς 3 κριτές</p>
              ) : (
                <div className="text-red-600 dark:text-red-400">
                  ✗ Σφάλματα: {judgeIssues.map(i => `Match ${i.matchId} Team ${i.teamId}: ${i.count} κριτές`).join(', ')}
                </div>
              )}
            </div>
            <div>
              <h3 className="font-semibold dark:text-white">Όρια 300 (ομιλητής) / 1500 (ομάδα)</h3>
              {sumIssues.length === 0 ? (
                <p className="text-green-600 dark:text-green-400">✓ Όλα εντός ορίων</p>
              ) : (
                <div className="text-red-600 dark:text-red-400">
                  ✗ Υπέρβαση: {sumIssues.map(i => `${i.type} ${i.studentId ?? i.teamId}: ${i.sum} > ${i.max}`).join(', ')}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Round 2 pairing preview */}
        <section className="bg-white dark:bg-gray-800 rounded-lg p-6 shadow">
          <h2 className="text-lg font-bold mb-4 dark:text-white">Προεπισκόπηση 2ου Γύρου (πρώτος ηττημένος στο γκρουπ νικητών)</h2>
          <p className="text-sm text-gray-500 mb-4">
            Νικητές R1 + 1ος ηττημένος (μεγαλύτεροι πόντοι) vs νικητές | Υπόλοιποι ηττημένοι vs ηττημένοι
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {r2Pairings.filter(m => m.team1Id && m.team2Id).map((m, i) => (
              <div key={m.id} className="border dark:border-gray-600 rounded p-3">
                <div className="flex justify-between items-center">
                  <span className="font-semibold dark:text-white">
                    {mockTeams.find(t => t.id === m.team1Id)?.name}
                  </span>
                  <span className="text-gray-400">vs</span>
                  <span className="font-semibold dark:text-white">
                    {mockTeams.find(t => t.id === m.team2Id)?.name}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
