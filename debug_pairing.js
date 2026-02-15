
import { generateRound2Pairings } from './src/lib/pairingLogic.js';

// Mock data
const teams = [
    { id: 't1', name: 'Team 1', category: 'junior', schoolId: 's1' },
    { id: 't2', name: 'Team 2', category: 'junior', schoolId: 's2' },
    { id: 't3', name: 'Team 3', category: 'junior', schoolId: 's3' },
    { id: 't4', name: 'Team 4', category: 'junior', schoolId: 's4' }
];

const judges = [
    { id: 'j1', name: 'Judge 1', schoolId: 's5' },
    { id: 'j2', name: 'Judge 2', schoolId: 's6' },
    { id: 'j3', name: 'Judge 3', schoolId: 's7' }
];

const classes = [{ id: 'c1', name: 'Room 1' }, { id: 'c2', name: 'Room 2' }];

const standings = teams.map(t => ({
    id: t.id,
    teamId: t.id,
    name: t.name,
    category: t.category,
    schoolId: t.schoolId,
    wins: 0,
    points: 0
}));

console.log("--- Test 1: 4 Teams, 0 Wins (All Losers) ---");
const matches1 = generateRound2Pairings(standings, judges, classes);
console.log(matches1);

console.log("\n--- Test 2: 3 Teams (1 Bye expected) ---");
const standings3 = standings.slice(0, 3);
const matches2 = generateRound2Pairings(standings3, judges, classes);
console.log(matches2);

console.log("\n--- Test 3: Mixed Categories (Junior/Senior) ---");
const mixedStandings = [
    ...standings,
    { id: 't5', teamId: 't5', category: 'senior', schoolId: 's8', wins: 0, points: 0 },
    { id: 't6', teamId: 't6', category: 'senior', schoolId: 's9', wins: 0, points: 0 }
];
const matches3 = generateRound2Pairings(mixedStandings, judges, classes);
console.log(matches3);

console.log("\n--- Test 4: Missing Category (Other) ---");
const otherStandings = [
    { id: 't7', teamId: 't7', category: 'unknown', schoolId: 's10', wins: 0, points: 0 },
    { id: 't8', teamId: 't8', category: 'unknown', schoolId: 's11', wins: 0, points: 0 }
];
const matches4 = generateRound2Pairings(otherStandings, judges, classes);
console.log(matches4);

