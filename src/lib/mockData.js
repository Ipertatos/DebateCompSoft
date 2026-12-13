export const initialSchools = [
  { id: 's1', name: '1ο Γυμνάσιο Αθηνών' },
  { id: 's2', name: '2ο Γυμνάσιο Θεσσαλονίκης' },
  { id: 's3', name: '1ο Λύκειο Αθηνών' },
  { id: 's4', name: '2ο Λύκειο Θεσσαλονίκης' },
];

export const initialTeams = [
  { id: 't1', name: 'Ομάδα 1ο Γυμνάσιο', schoolId: 's1', type: 'school', category: 'junior' },
  { id: 't2', name: 'Ομάδα 2ο Γυμνάσιο', schoolId: 's2', type: 'school', category: 'junior' },
  { id: 't3', name: 'Ομάδα 1ο Λύκειο', schoolId: 's3', type: 'school', category: 'senior' },
  { id: 't4', name: 'Ομάδα 2ο Λύκειο', schoolId: 's4', type: 'school', category: 'senior' },
];

export const initialStudents = [
  { id: 'st1', name: 'Γιώργος Παπαδόπουλος', teamId: 't1' },
  { id: 'st2', name: 'Μαρία Δημητρίου', teamId: 't1' },
  { id: 'st3', name: 'Νίκος Γεωργίου', teamId: 't2' },
  { id: 'st4', name: 'Ελένη Κωνσταντίνου', teamId: 't2' },
  { id: 'st5', name: 'Γιάννης Οικονόμου', teamId: 't3' },
  { id: 'st6', name: 'Κατερίνα Σταύρου', teamId: 't3' },
  { id: 'st7', name: 'Δημήτρης Αλεξίου', teamId: 't4' },
  { id: 'st8', name: 'Σοφία Μανωλάκη', teamId: 't4' },
];

export const initialJudges = [
  { id: 'j1', name: 'Κριτής 1', assignedClassId: 'c1', pin: '1234' },
  { id: 'j2', name: 'Κριτής 2', assignedClassId: 'c2', pin: '5678' },
];

export const initialClasses = [
  { id: 'c1', name: 'Αίθουσα 1' },
  { id: 'c2', name: 'Αίθουσα 2' },
];

// Criteria Definition
const standardCriteria = [
    { name: 'Μ (Μεθοδολογία)', max: 10 },
    { name: 'Ε (Επιχειρηματολογία)', max: 10 }, // copied into Αντίλογος for 1st speaker of Λόγος
    { name: 'Δ (Δομή)', max: 10 },
    { name: 'Ο (Ομαδικότητα)', max: 10 },
    { name: 'Υ (Ύφος)', max: 10 },
    { name: 'Σ (Συμμετοχή)', max: 10 },
    { name: 'Α (Αντίλογος)', max: 10 }, // 1st speaker of Λόγος copies Επιχειρηματολογία
];

export const ditoiCriteria = standardCriteria;

export const initialRounds = [
  { 
      id: 'r1', 
      name: 'Γύρος 1', 
      topic: 'Η τεχνητή νοημοσύνη θα αντικαταστήσει τους εκπαιδευτικούς;',
      criteria: JSON.stringify(standardCriteria)
  },
  { 
      id: 'r2', 
      name: 'Γύρος 2', 
      topic: 'Πρέπει να απαγορευτούν τα κινητά στα σχολεία;',
      criteria: JSON.stringify(standardCriteria)
  },
  { 
      id: 'r3', 
      name: 'Γύρος 3', 
      topic: 'Θέμα Γύρου 3',
      criteria: JSON.stringify(standardCriteria)
  },
];

export const initialScores = []; // { studentId, judgeId, roundId, scoreValue, criteriaScores, speakerRole }

export const initialMessages = []; // { id, text, sender: 'admin' | 'judge', timestamp }
