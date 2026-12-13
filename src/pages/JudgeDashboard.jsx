import React, { useState, useEffect } from 'react';
import { useData } from '../context/DataContext';
import { LogOut, Save, Moon, Sun, Type, Lock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const criterionKind = (name) => {
  if (!name) return 'other';
  if (name.includes('Ομαδικότητα') || name.startsWith('Ο')) return 'teamwork';
  if (name.startsWith('E') || name.startsWith('Ε') || name.includes('Επιχειρηματολογία')) return 'arg';
  if (name.startsWith('A') || name.startsWith('Α') || name.includes('Αντίλογος') || name.includes('Αντίκρουση')) return 'rebuttal';
  return 'other';
};

const isCautiousMark = (val) => {
  const n = parseFloat(val);
  return !isNaN(n) && Number.isInteger(n) && (n <= 3 || n >= 9);
};

export default function JudgeDashboard() {
  const { 
    currentUser, 
    students, 
    teams,
    rounds, 
    scores, addScore, finalizeScore, fetchData,
    messages, sendMessage,
    logout,
    darkMode, toggleDarkMode,
    matches,
    currentCompetition,
    judges
  } = useData();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('grading');
  const [selectedRoundId, setSelectedRoundId] = useState(rounds[0]?.id || '');
  const [chatMessage, setChatMessage] = useState('');

  // Auto-select round when data loads
  useEffect(() => {
    if (rounds.length > 0) {
        // Find the first active (not completed) round
        const activeRound = rounds.find(r => !r.completed);
        
        // If we have an active round, default to it
        // If the currently selected round is COMPLETED, force switch to the active one (or null if none)
        if (activeRound) {
            if (!selectedRoundId || rounds.find(r => r.id === selectedRoundId)?.completed) {
                setSelectedRoundId(activeRound.id);
            }
        } else {
            // If all rounds are completed, maybe show the last one but locked?
            // Or keep current if valid.
            if (!selectedRoundId) {
                setSelectedRoundId(rounds[rounds.length - 1]?.id || '');
            }
        }
    }
  }, [rounds, selectedRoundId]);

  const selectedRound = rounds.find(r => r.id === selectedRoundId);
  const isRoundCompleted = selectedRound?.completed;

  // Local state for grading inputs before submission
  const [currentGrades, setCurrentGrades] = useState({});
  // Position-centric: which student is at each position (allows same student in multiple positions)
  const [positionAssignments, setPositionAssignments] = useState({}); // { [teamId]: { '1': studentId, '2': studentId, ... } }
  const [teamTeamwork, setTeamTeamwork] = useState({}); // ditoi: one Ομαδικότητα per team
  const [speakerComments, setSpeakerComments] = useState({});
  const [isLargeFont, setIsLargeFont] = useState(false);

  useEffect(() => {
    if (isLargeFont) {
        document.documentElement.style.fontSize = '20px';
    } else {
        document.documentElement.style.fontSize = '16px';
    }
  }, [isLargeFont]);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  if (!currentUser) return <div>Loading...</div>;

  // Filter students for this judge based on Round Match
  // In Protreptikoi, a judge can be assigned to multiple "matches" (one per student) in the same room.
  const myMatches = matches.filter(m => (m.judgeId === currentUser.id || m.judgeId2 === currentUser.id || m.judgeId3 === currentUser.id || m.judgeId4 === currentUser.id) && m.roundId === selectedRoundId);
  const currentMatch = myMatches[0]; // Keep reference to first match for room info etc.

  // Get teams in this match
  let myTeams = [];
  if (myMatches.length > 0) {
      myMatches.forEach(m => {
          if (m.team1Id) myTeams.push(teams.find(t => t.id === m.team1Id));
          if (m.team2Id) myTeams.push(teams.find(t => t.id === m.team2Id));
      });
  }
  
  // Force Protreptikoi Logic if only 1 team is present and it is Protreptikoi
  const isProtreptikoiComp = currentCompetition?.type === 'protreptikoi';
  const isDitoi = currentCompetition?.type === 'ditoi';
  
  myTeams = myTeams.filter(Boolean);
  // Remove duplicates if any (shouldn't be in Protreptikoi logic but safe to do)
  myTeams = [...new Set(myTeams)];
  
  const myStudents = students.filter(s => myTeams.some(t => t.id === s.teamId));
  
  // Filter messages
  const conversation = messages.filter(m => 
    (m.senderId === 'admin' && m.receiverId === currentUser.id) || 
    (m.senderId === currentUser.id && m.receiverId === 'admin')
  );

  const getExistingScore = (studentId) => {
    return scores.find(s => s.studentId === studentId && s.judgeId === currentUser.id && s.roundId === selectedRoundId);
  };

  const myScoresThisRound = scores.filter(s => s.judgeId === currentUser.id && s.roundId === selectedRoundId);
  const isMySubmissionFinal = myScoresThisRound.length > 0 && myScoresThisRound.every(s => s.isFinal === 1 || s.isFinal === true);

  // Helper used by handleFinalizeAll - must be defined after getStudentAtPosition, getOfficialRoleSetter, etc.
  const getMissingPositionsForFinalize = () => {
    const missing = [];
    const isEikonikes = currentCompetition?.type === 'eikonikes';
    const roleLabels = isEikonikes
      ? ['1ος δικηγόρος', '1ος μάρτυρας', '2ος μάρτυρας', '3ος μάρτυρας', '2ος δικηγόρος']
      : ['1ος Ομιλητής', '2ος Ομιλητής', '3ος Ομιλητής'];
    const maxRoles = isEikonikes ? 5 : 3;

    if (isProtreptikoiComp) {
      for (const s of myStudents) {
        const hasScore = myScoresThisRound.some(sc => sc.studentId === s.id);
        if (!hasScore) {
          missing.push({ teamName: s.name, label: s.name, reason: 'Λείπει βαθμολογία' });
        }
      }
      return missing;
    }

    for (const team of myTeams) {
      if (!team) continue;
      for (let r = 1; r <= maxRoles; r++) {
        const role = String(r);
        const studentId = getStudentAtPosition(team.id, role);
        const roleLabel = roleLabels[r - 1] || `Θέση ${r}`;
        if (!studentId) {
          missing.push({ teamName: team.name, label: roleLabel, reason: 'Δεν έχει ανατεθεί μαθητής' });
        } else {
          const hasScore = myScoresThisRound.some(sc => sc.studentId === studentId && (sc.speakerRole || '') === role);
          if (!hasScore) {
            const student = students.find(s => s.id === studentId);
            missing.push({ teamName: team.name, label: `${roleLabel}${student ? ` (${student.name})` : ''}`, reason: 'Λείπει βαθμολογία' });
          }
        }
      }
    }
    return missing;
  };

  const handleFinalizeAll = async () => {
    const toFinalize = myScoresThisRound.filter(s => !(s.isFinal === 1 || s.isFinal === true));
    if (toFinalize.length === 0) {
      alert('Όλες οι βαθμολογίες σας έχουν ήδη υποβληθεί οριστικά.');
      return;
    }

    const missing = getMissingPositionsForFinalize();
    if (missing.length > 0) {
      const list = missing.map(m => `• ${m.teamName}: ${m.label} – ${m.reason}`).join('\n');
      alert(`Δεν μπορείτε να κάνετε οριστική υποβολή. Υπάρχουν κενές θέσεις:\n\n${list}\n\nΠαρακαλώ συμπληρώστε όλες τις βαθμολογίες και προσπαθήστε ξανά.`);
      return;
    }

    try {
      for (const sc of toFinalize) {
        await finalizeScore(sc.id);
      }
      await fetchData();
      alert('Η βαθμολογία σας έχει υποβληθεί οριστικά και δεν μπορεί να αλλαχθεί.');
    } catch (err) {
      alert(err.message || 'Σφάλμα κατά την οριστική υποβολή.');
    }
  };
  const roundCriteria = selectedRound?.criteria || [];

  // Key grades by studentId__role so same student at different positions has independent scores
  const gradeKey = (studentId, role) => role ? `${studentId}__${role}` : studentId;

  const handleCriterionChange = (studentId, role, criterionName, value) => {
      setCurrentGrades(prev => {
          const newGrades = { ...prev };
          const key = gradeKey(studentId, role);

          const updateStudentGrade = (k, cName, val) => {
              if (!newGrades[k]) newGrades[k] = {};
              newGrades[k] = { ...newGrades[k], [cName]: val };
          };

          updateStudentGrade(key, criterionName, value);

          if (!isDitoi && (criterionName.includes('Ομαδικότητα') || criterionName.startsWith('Ο'))) {
              const student = students.find(s => s.id === studentId);
              if (student && role) {
                  const teammates = myStudents.filter(s => s.teamId === student.teamId && s.id !== studentId);
                  teammates.forEach(tm => updateStudentGrade(gradeKey(tm.id, role), criterionName, value));
              }
          }

          return newGrades;
      });
  };

  const handlePositionStudentChange = (teamId, role, studentId) => {
      if (isDitoi && studentId) {
          const taken = ['1', '2', '3'].some(r => r !== role && positionAssignments[teamId]?.[r] === studentId);
          if (taken) {
              alert('Ο μαθητής είναι ήδη σε άλλη θέση αυτής της ομάδας.');
              return;
          }
      }
      setPositionAssignments(prev => ({
        ...prev,
        [teamId]: { ...(prev[teamId] || {}), [role]: studentId || undefined }
      }));
  };

    // Get which student is at a given position (for role setter: local state; others: from role setter's scores)
    const getStudentAtPosition = (teamId, role) => {
      if (currentCompetition?.type === 'protreptikoi') {
        const teamStudents = myStudents.filter(s => s.teamId === teamId);
        return teamStudents[0]?.id;
      }
      if (isRoleSetter) {
        return positionAssignments[teamId]?.[role];
      }
      const setterScore = scores.find(s =>
        s.judgeId === roleSetterId && s.roundId === selectedRoundId && s.speakerRole === role &&
        (students.find(st => st.id === s.studentId)?.teamId === teamId)
      );
      return setterScore?.studentId;
    };

    // Logic to lock speaker roles:
    // 1. If user is Chairman (or Judge 1 if no Chair), they can edit.
    // 2. If user is NOT Chairman/Judge 1, they can only READ roles set by others.
    // 3. If no one has set roles yet, we might need a way to coordinate, but request says "lock ... by chairman".
    // 4. We need to fetch roles set by *other* judges for this student/round.
    
    // Helper to find the "Official" role setter for this match
    const getOfficialRoleSetter = () => {
        if (!currentMatch) return null;
        
        // Find judges in this match
        const j1 = judges.find(j => j.id === currentMatch.judgeId);
        const j2 = judges.find(j => j.id === currentMatch.judgeId2);
        const j3 = judges.find(j => j.id === currentMatch.judgeId3);
        const j4 = judges.find(j => j.id === currentMatch.judgeId4);
        
        // Check for Chairman
        if (j1?.isChairman) return j1.id;
        if (j2?.isChairman) return j2.id;
        if (j3?.isChairman) return j3.id;
        if (j4?.isChairman) return j4.id;
        
        // If no chairman, default to Judge 1
        return currentMatch.judgeId;
    };

    const roleSetterId = getOfficialRoleSetter();
    const isRoleSetter = currentUser.id === roleSetterId;

    useEffect(() => {
      if (!isRoleSetter || !currentMatch) return;
      const setterScores = scores.filter(s => s.judgeId === roleSetterId && s.roundId === selectedRoundId);
      const derived = {};
      setterScores.forEach(sc => {
        const team = teams.find(t => students.find(s => s.id === sc.studentId)?.teamId === t.id);
        if (team && sc.speakerRole) {
          if (!derived[team.id]) derived[team.id] = {};
          derived[team.id][sc.speakerRole] = sc.studentId;
        }
      });
      if (Object.keys(derived).length > 0) {
        setPositionAssignments(prev => {
          const merged = { ...prev };
          Object.keys(derived).forEach(tid => {
            merged[tid] = { ...(merged[tid] || {}), ...derived[tid] };
          });
          return merged;
        });
      }
    }, [scores, roleSetterId, selectedRoundId, teams, students, isRoleSetter, currentMatch?.id]);

    // Get role from ANY judge (prioritizing setter)
    const getRoleFromPosition = (studentId) => {
        for (const t of (myTeams || [])) {
          if (!t) continue;
          for (const r of ['1','2','3','4','5']) {
            if (getStudentAtPosition(t.id, r) === studentId) return r;
          }
        }
        return '';
    };

    const getLockedRole = (studentId) => {
        if (isRoleSetter) return getRoleFromPosition(studentId);

        // Find score from role setter
        const setterScore = scores.find(s => s.studentId === studentId && s.judgeId === roleSetterId && s.roundId === selectedRoundId);
        if (setterScore && setterScore.speakerRole) return setterScore.speakerRole;
        
        // If setter hasn't scored yet? 
        // Fallback: Check if ANY judge has set a role? No, specific instruction: "by chairman... if no chairman lock ... 1st judge".
        // If the setter hasn't set a role, maybe allow edit? Or show "Waiting for Chairman"?
        // Usually, if locked, we show what is set. If nothing set, maybe disable or show empty.
        // Let's return empty if not set by setter.
        return ''; 
    };

    const getDisplayedRole = (studentId) => {
        if (currentCompetition?.type === 'protreptikoi') return '1';
        return isRoleSetter ? getRoleFromPosition(studentId) : getLockedRole(studentId);
    };

    const isFirstProp = (teamId, role) => {
      if (!currentMatch || isProtreptikoiComp) return false;
      if (currentCompetition?.type === 'eikonikes') return false; // No Rebuttal N/A or E doubling in eikonikes
      return teamId === currentMatch.team1Id && role === '1';
    };

    const getExistingScoreForPosition = (studentId, speakerRole) => {
      return scores.find(s => s.studentId === studentId && s.judgeId === currentUser.id && s.roundId === selectedRoundId && s.speakerRole === speakerRole);
    };

  const readCriterionValue = (studentId, role, teamId, criterion, teamworkOverride) => {
      const studentGrades = currentGrades[gradeKey(studentId, role)] || currentGrades[studentId] || {};
      const existing = role ? getExistingScoreForPosition(studentId, role) : getExistingScore(studentId);
      const kind = criterionKind(criterion.name);
      const isProp1 = teamId && role ? isFirstProp(teamId, role) : false;

      if (isDitoi && isProp1 && kind === 'rebuttal') {
          const arg = roundCriteria.find(c => criterionKind(c.name) === 'arg');
          if (!arg) return NaN;
          return readCriterionValue(studentId, role, teamId, arg, teamworkOverride);
      }

      let valStr;
      if (isDitoi && kind === 'teamwork') {
          valStr = teamworkOverride !== undefined ? teamworkOverride : teamTeamwork[teamId];
          if (valStr === undefined || valStr === '') valStr = studentGrades[criterion.name];
      } else {
          valStr = studentGrades[criterion.name];
      }
      if (valStr === undefined || valStr === '') {
          valStr = existing?.criteriaScores?.[criterion.name];
      }
      return parseFloat(valStr);
  };

  const buildSpeakerScore = (studentId, role, teamId, alertOnError, teamworkOverride) => {
      const existing = role ? getExistingScoreForPosition(studentId, role) : getExistingScore(studentId);
      const isProp1 = isFirstProp(teamId, role);
      const minScore = isDitoi ? 1 : 0;
      let total = 0;
      const criteriaScores = {};
      let argVal = null;

      for (const c of roundCriteria) {
          const kind = criterionKind(c.name);
          if (isDitoi && isProp1 && kind === 'rebuttal') continue;
          if (!isDitoi && isProp1 && kind === 'rebuttal') {
              criteriaScores[c.name] = 0;
              continue;
          }

          const val = readCriterionValue(studentId, role, teamId, c, teamworkOverride);
          if (isNaN(val) || val < minScore || val > c.max || !Number.isInteger(val)) {
              if (alertOnError) {
                  alert(`Παρακαλώ εισάγετε έγκυρη ακέραια βαθμολογία για το κριτήριο "${c.name}" (${minScore}-${c.max}).`);
              }
              return null;
          }

          let finalVal = val;
          if (!isDitoi && isProp1 && kind === 'arg') finalVal = val * 2;
          if (kind === 'arg') argVal = val;
          total += finalVal;
          criteriaScores[c.name] = val;
      }

      if (isDitoi && isProp1) {
          const rebuttal = roundCriteria.find(c => criterionKind(c.name) === 'rebuttal');
          if (rebuttal) {
              if (argVal === null) {
                  if (alertOnError) alert('Συμπληρώστε πρώτα την Επιχειρηματολογία του Πρώτου Ομιλητή του Λόγου.');
                  return null;
              }
              criteriaScores[rebuttal.name] = argVal;
              total += argVal;
          }
      }

      const commentKey = gradeKey(studentId, role);
      const comment = speakerComments[commentKey] !== undefined ? speakerComments[commentKey] : (existing?.comment || '');
      return { total, criteriaScores, comment };
  };

  const submitGrade = (studentId, role) => {
    if (isRoundCompleted) {
        alert('Ο γύρος έχει ολοκληρωθεί. Δεν επιτρέπονται αλλαγές.');
        return;
    }

    const currentStudent = students.find(s => s.id === studentId);
    if (!currentStudent) return;

    const studentGrades = currentGrades[gradeKey(studentId, role)] || currentGrades[studentId] || {};
    const teamId = currentStudent.teamId;
    if (!role && roundCriteria.length > 0) {
        alert('Παρακαλώ επιλέξτε μαθητή για αυτή τη θέση.');
        return;
    }

    if (roundCriteria.length > 0) {
        const built = buildSpeakerScore(studentId, role, teamId, true);
        if (!built) return;
        addScore({
            studentId,
            judgeId: currentUser.id,
            roundId: selectedRoundId,
            scoreValue: built.total,
            criteriaScores: built.criteriaScores,
            speakerRole: role,
            comment: isDitoi ? built.comment : undefined,
            timestamp: new Date().toISOString()
        });
    } else {
        const val = parseFloat(studentGrades['simple']);
        if (isNaN(val) || val < 0 || val > 10 || !Number.isInteger(val)) {
           alert('Η βαθμολογία πρέπει να είναι ακέραιος αριθμός μεταξύ 0 και 10.');
           return;
        }
         addScore({
            studentId,
            judgeId: currentUser.id,
            roundId: selectedRoundId,
            scoreValue: val,
            speakerRole: role,
            timestamp: new Date().toISOString()
        });
    }
    alert('Η βαθμολογία καταχωρήθηκε!');
  };

  const handleTeamTeamworkChange = (teamId, value) => {
      setTeamTeamwork(prev => ({ ...prev, [teamId]: value }));
      const teamwork = roundCriteria.find(c => criterionKind(c.name) === 'teamwork');
      if (!teamwork) return;
      const val = parseFloat(value);
      if (isNaN(val) || val < 1 || val > teamwork.max || !Number.isInteger(val)) return;

      ['1', '2', '3'].forEach(role => {
          const sid = getStudentAtPosition(teamId, role);
          if (!sid) return;
          const existing = getExistingScoreForPosition(sid, role);
          if (!existing || existing.isFinal === 1 || existing.isFinal === true) return;
          const built = buildSpeakerScore(sid, role, teamId, false, value);
          if (built) {
              addScore({
                  studentId: sid,
                  judgeId: currentUser.id,
                  roundId: selectedRoundId,
                  scoreValue: built.total,
                  criteriaScores: built.criteriaScores,
                  speakerRole: role,
                  comment: built.comment,
                  timestamp: new Date().toISOString()
              });
              return;
          }
          const criteriaScores = { ...(existing.criteriaScores || {}), [teamwork.name]: val };
          const oldO = parseFloat(existing.criteriaScores?.[teamwork.name]);
          const scoreValue = (parseFloat(existing.scoreValue) || 0) - (isNaN(oldO) ? 0 : oldO) + val;
          addScore({
              studentId: sid,
              judgeId: currentUser.id,
              roundId: selectedRoundId,
              scoreValue,
              criteriaScores,
              speakerRole: role,
              comment: existing.comment || '',
              timestamp: new Date().toISOString()
          });
      });
  };

  const teamworkDisplayValue = (teamId) => {
      if (teamTeamwork[teamId] !== undefined) return teamTeamwork[teamId];
      const teamwork = roundCriteria.find(c => criterionKind(c.name) === 'teamwork');
      if (!teamwork) return '';
      for (const role of ['1', '2', '3']) {
          const sid = getStudentAtPosition(teamId, role);
          if (!sid) continue;
          const existing = getExistingScoreForPosition(sid, role);
          const saved = existing?.criteriaScores?.[teamwork.name];
          if (saved !== undefined && saved !== null && saved !== '') return saved;
      }
      return '';
  };

  const calculateCurrentTotal = (studentId, teamId, role) => {
      const isProp1 = teamId && role ? isFirstProp(teamId, role) : false;
      if (!roundCriteria.length) return 0;

      return roundCriteria.reduce((acc, c) => {
          const kind = criterionKind(c.name);
          if (!isDitoi && isProp1 && kind === 'rebuttal') return acc;

          let val = readCriterionValue(studentId, role, teamId, c);
          if (isNaN(val)) val = 0;
          if (!isDitoi && isProp1 && kind === 'arg') val = val * 2;
          return acc + val;
      }, 0);
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex flex-col transition-colors duration-200">
      <header className="bg-white dark:bg-gray-800 shadow p-4 flex justify-between items-center">
        <div>
          <h1 className="text-xl font-bold text-green-800 dark:text-green-400">Πάνελ Κριτή: {currentUser.name}</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">PIN: {currentUser.pin}</p>
        </div>
        <div className="flex items-center gap-4">
          <button 
            onClick={() => setIsLargeFont(!isLargeFont)} 
            className="p-2 rounded-full bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600"
            title={isLargeFont ? "Κανονικά Γράμματα" : "Μεγάλα Γράμματα"}
          >
            <Type className="w-5 h-5 text-gray-700 dark:text-gray-300" />
          </button>
          <button 
            onClick={toggleDarkMode} 
            className="p-2 rounded-full bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600"
          >
            {darkMode ? <Sun className="w-5 h-5 text-yellow-400" /> : <Moon className="w-5 h-5 text-gray-700" />}
          </button>
          <button onClick={handleLogout} className="flex items-center gap-2 text-gray-600 dark:text-gray-300 hover:text-red-600 dark:hover:text-red-400">
            <LogOut className="w-5 h-5" /> Έξοδος
          </button>
        </div>
      </header>

      <main className="flex-1 p-4 container mx-auto max-w-4xl space-y-6">
        {/* Navigation Tabs */}
        <div className="flex gap-4 border-b dark:border-gray-700">
          <button 
            onClick={() => setActiveTab('grading')}
            className={`pb-2 px-4 transition-colors ${activeTab === 'grading' ? 'border-b-2 border-green-600 font-bold text-green-800 dark:text-green-400' : 'text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'}`}
          >
            Βαθμολόγηση
          </button>
          <button 
            onClick={() => setActiveTab('chat')}
            className={`pb-2 px-4 transition-colors ${activeTab === 'chat' ? 'border-b-2 border-green-600 font-bold text-green-800 dark:text-green-400' : 'text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'}`}
          >
            Επικοινωνία με Διοργανωτή
          </button>
        </div>

        {activeTab === 'grading' && (
          <div className="bg-white dark:bg-gray-800 p-6 rounded shadow-sm transition-colors duration-200">
            <div className="mb-6 flex flex-col sm:flex-row sm:items-end gap-4">
              <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Επιλογή Γύρου</label>
              <select 
                value={selectedRoundId}
                onChange={e => setSelectedRoundId(e.target.value)}
                className="w-full border p-2 rounded dark:bg-gray-700 dark:border-gray-600 dark:text-white"
              >
                {rounds
                  .filter(r => !r.completed) // Hide completed (past) rounds
                  // Logic to hide future rounds? 
                  // Usually future rounds don't exist yet or shouldn't be visible if not "active".
                  // But user said "cant see past or future rounds only the current one".
                  // If we hide past (completed), we just need to identify "current".
                  // "Current" is usually the first uncompleted round.
                  .filter((r, idx, arr) => {
                      // If we assume rounds are ordered by creation/ID or name.
                      // Let's just show ALL uncompleted rounds. 
                      // If user wants ONLY the current one, we might need to find the "active" one.
                      // A simple heuristic: Show the first uncompleted round only?
                      // Or let them see all open rounds.
                      // User said "only the current one".
                      // Let's try to filter to show only the first uncompleted round.
                      const firstUncompleted = rounds.find(round => !round.completed);
                      return r.id === firstUncompleted?.id;
                  })
                  .map(r => (
                  <option key={r.id} value={r.id}>{r.name} {r.topic ? `- ${r.topic}` : ''}</option>
                ))}
              </select>
              </div>
              {currentMatch && myStudents.length > 0 && myScoresThisRound.length > 0 && !isMySubmissionFinal && (
                <button
                  onClick={handleFinalizeAll}
                  className="bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 rounded flex items-center gap-2 font-bold border-2 border-amber-500"
                >
                  <Lock className="w-5 h-5" />
                  Οριστική Υποβολή
                </button>
              )}
              {isMySubmissionFinal && (
                <span className="text-amber-600 dark:text-amber-400 font-bold flex items-center gap-2 px-3 py-2 border border-amber-300 rounded">
                  <Lock className="w-5 h-5" /> Η βαθμολογία σας έχει υποβληθεί οριστικά
                </span>
              )}
            </div>

            <div className="space-y-4">
              {!currentMatch ? (
                <div className="text-center p-8 border-2 border-dashed rounded dark:border-gray-600">
                    <p className="text-gray-500 dark:text-gray-400 font-bold">Δεν έχει οριστεί αγώνας για εσάς σε αυτόν τον γύρο.</p>
                    <p className="text-sm text-gray-400 mt-2">Επικοινωνήστε με τον διοργανωτή για να γίνει η κλήρωση.</p>
                </div>
              ) : myStudents.length === 0 ? (
                <div className="text-center p-8 border-2 border-dashed border-yellow-300 rounded bg-yellow-50 dark:bg-yellow-900/10 dark:border-yellow-700">
                    <p className="text-gray-600 dark:text-gray-300 font-bold mb-2">
                        {isProtreptikoiComp 
                            ? "Δεν βρέθηκαν στοιχεία μαθητή για αυτόν τον αγώνα." 
                            : "Βρέθηκε αγώνας αλλά δεν υπάρχουν μαθητές στις ομάδες."}
                    </p>
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                        {isProtreptikoiComp
                            ? "Πρόβλημα δεδομένων: Παρακαλώ διαγράψτε και προσθέστε ξανά τον μαθητή από το Panel του Διοργανωτή."
                            : "Παρακαλώ ζητήστε από τον διοργανωτή να ελέγξει ότι οι μαθητές έχουν προστεθεί σωστά στις ομάδες."}
                    </p>
                </div>
              ) : (
                // Group students by Team for better display
                // For Protreptikoi, we might want to just list them or group by Room if we had multiple rooms (unlikely for one judge)
                // But existing logic groups by Team ID. In Protreptikoi, each student is a Team.
                // So it will create 1 group per student.
                Object.values(myStudents.reduce((acc, s) => {
                  const t = teams.find(team => team.id === s.teamId);
                  const tid = t ? t.id : 'unknown';
                  if (!acc[tid]) acc[tid] = { team: t, students: [] };
                  acc[tid].students.push(s);
                  return acc;
                }, {}))
                .sort((a, b) => {
                    // Team 1 (Υπεράσπιση) first
                    // In Protreptikoi, order doesn't matter much, maybe alphabetical?
                    if (isProtreptikoiComp) {
                        return (a.students[0]?.name || '').localeCompare(b.students[0]?.name || '');
                    }
                    if (a.team?.id === currentMatch.team1Id) return -1;
                    if (b.team?.id === currentMatch.team1Id) return 1;
                    return 0;
                })
                .map(group => {
                    const isTeam1 = group.team?.id === currentMatch.team1Id;
                    const isProtreptic = isProtreptikoiComp || selectedRound?.name?.toLowerCase().includes('προτρεπτικός');
                    const teamName = isProtreptic ? `Ομάδα ${group.team?.id}` : (group.team?.name || 'Άγνωστη Ομάδα');
                    const sideLabel = isProtreptic ? 'Ομιλητής' : (isDitoi ? (isTeam1 ? 'Λόγος' : 'Αντίλογος') : (isTeam1 ? 'Υπεράσπιση' : 'Αντίκρουση'));
                    const teamworkCriterion = isDitoi ? roundCriteria.find(c => criterionKind(c.name) === 'teamwork') : null;
                    const teamworkValue = teamworkCriterion ? teamworkDisplayValue(group.team?.id) : '';

    const isEikonikes = currentCompetition?.type === 'eikonikes';
    const roleLabels = isEikonikes
      ? ['1ος δικηγόρος', '1ος μάρτυρας', '2ος μάρτυρας', '3ος μάρτυρας', '2ος δικηγόρος']
      : ['1ος Ομιλητής', '2ος Ομιλητής', '3ος Ομιλητής', '4ος Ομιλητής', '5ος Ομιλητής'];
    const maxRoles = isEikonikes ? 5 : 3;
    const teamTotal = isProtreptic
      ? group.students.reduce((acc, s) => acc + calculateCurrentTotal(s.id, group.team?.id, '1'), 0)
      : Array.from({ length: maxRoles }, (_, i) => (i + 1).toString()).reduce((acc, role) => {
          const sid = getStudentAtPosition(group.team?.id, role);
          return sid ? acc + calculateCurrentTotal(sid, group.team?.id, role) : acc;
        }, 0);

                    // If Protreptikoi, show student name instead of "Team" header if it's 1vs1 (which it is)
                    const isSingleStudent = group.students.length === 1;
                    const displayName = isSingleStudent && isProtreptic ? group.students[0].name : teamName;

                    return (
                  <div key={group.team?.id || 'unknown'} className="border dark:border-gray-600 rounded-lg overflow-hidden mb-4">
                     <div className={`p-3 font-bold border-b dark:border-gray-600 flex justify-between items-center ${isProtreptic ? 'bg-gray-100 dark:bg-gray-700' : (isTeam1 ? 'bg-blue-50 dark:bg-blue-900/20' : 'bg-red-50 dark:bg-red-900/20')}`}>
                        <div className="flex flex-col">
                            <span className="text-gray-800 dark:text-gray-200">{displayName}</span>
                            <span className="text-xs font-normal text-gray-500 dark:text-gray-400">
                                {sideLabel}
                            </span>
                            {!isSingleStudent && <span className="text-sm font-bold text-gray-700 dark:text-gray-300 mt-1">Σύνολο Ομάδας: {teamTotal}</span>}
                            {teamworkCriterion && (
                              <label className="mt-2 text-xs font-normal text-gray-600 dark:text-gray-300 flex items-center gap-2">
                                Ομαδικότητα (κοινή)
                                <input
                                  type="number"
                                  min="1"
                                  max={teamworkCriterion.max}
                                  step="1"
                                  disabled={isMySubmissionFinal || isRoundCompleted}
                                  value={teamworkValue}
                                  onChange={e => handleTeamTeamworkChange(group.team?.id, e.target.value)}
                                  className="border p-1 rounded w-16 text-center font-bold dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                                />
                                <span className="text-gray-400">/{teamworkCriterion.max}</span>
                                {isCautiousMark(teamworkValue) && <span className="text-amber-600">Με φειδώ</span>}
                              </label>
                            )}
                        </div>
                        {isTeam1 && !isProtreptic && <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded">{isDitoi ? 'Λόγος' : 'Ομάδα 1'}</span>}
                        {!isTeam1 && !isProtreptic && <span className="text-xs bg-red-100 text-red-800 px-2 py-1 rounded">{isDitoi ? 'Αντίλογος' : 'Ομάδα 2'}</span>}
                     </div>
                     <div className="divide-y dark:divide-gray-600">
                        {(isProtreptic ? group.students.map(s => ({ student: s, role: '1' })) : Array.from({ length: maxRoles }, (_, i) => ({ role: String(i + 1), student: students.find(st => st.id === getStudentAtPosition(group.team?.id, String(i + 1))) }))).map(({ student, role }) => {
                          const studentId = student?.id;
                          const existingScore = studentId && role ? getExistingScoreForPosition(studentId, role) : (studentId ? getExistingScore(studentId) : null);
                          return (
                            <div key={isProtreptic ? studentId : `pos-${group.team?.id}-${role}`} className="p-4 flex flex-col gap-4 bg-white dark:bg-gray-800 border-b dark:border-gray-700 last:border-0">
                              <div className="flex justify-between items-start">
                                {isProtreptic ? (
                                  <h3 className="font-bold text-lg dark:text-white">{student?.name}</h3>
                                ) : (
                                  <>
                                    <h3 className="font-bold text-lg dark:text-white">{roleLabels[parseInt(role, 10) - 1]}</h3>
                                    <select
                                      className="border p-1 rounded text-sm dark:bg-gray-700 dark:border-gray-600 dark:text-white disabled:opacity-50 disabled:bg-gray-100 dark:disabled:bg-gray-800"
                                      value={studentId || ''}
                                      onChange={(e) => handlePositionStudentChange(group.team?.id, role, e.target.value || null)}
                                      disabled={!isRoleSetter || isMySubmissionFinal}
                                    >
                                      <option value="">Επιλέξτε Μαθητή...</option>
                                      {group.students.filter(s => {
                                        if (!isDitoi) return true;
                                        return !['1', '2', '3'].some(r => r !== role && getStudentAtPosition(group.team?.id, r) === s.id);
                                      }).map(s => (
                                        <option key={s.id} value={s.id}>{s.name}</option>
                                      ))}
                                    </select>
                                    {!isRoleSetter && studentId && <span className="text-xs text-gray-500 ml-2">(Locked by Chair)</span>}
                                  </>
                                )}
                              </div>
                              
                              {studentId && (
                              <div className="flex flex-col gap-3">
                                {roundCriteria.length > 0 ? (
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 p-2 bg-gray-50 dark:bg-gray-800 rounded">
                                        {roundCriteria.map((c, idx) => {
                                            const kind = criterionKind(c.name);
                                            if (isDitoi && kind === 'teamwork') return null;
                                            const isRebuttal = kind === 'rebuttal';
                                            const isArg = kind === 'arg';
                                            const isStudentFirstProp = isFirstProp(group.team?.id, role);
                                            const copiedRebuttal = isDitoi && isStudentFirstProp && isRebuttal;
                                            const legacyRebuttal = !isDitoi && isStudentFirstProp && isRebuttal;
                                            const disabled = copiedRebuttal || legacyRebuttal || isMySubmissionFinal;
                                            const showDouble = !isDitoi && isStudentFirstProp && isArg;
                                            const argCriterion = roundCriteria.find(item => criterionKind(item.name) === 'arg');
                                            const typedValue = currentGrades[gradeKey(studentId, role)]?.[c.name] ?? currentGrades[studentId]?.[c.name] ?? (existingScore?.criteriaScores?.[c.name] ?? '');
                                            const argValue = argCriterion
                                              ? (currentGrades[gradeKey(studentId, role)]?.[argCriterion.name] ?? currentGrades[studentId]?.[argCriterion.name] ?? (existingScore?.criteriaScores?.[argCriterion.name] ?? ''))
                                              : '';
                                            const inputValue = copiedRebuttal ? argValue : (legacyRebuttal ? '' : typedValue);

                                            return (
                                            <div key={idx} className={`flex items-center justify-between gap-2 p-1 rounded ${legacyRebuttal ? 'opacity-50' : ''} ${copiedRebuttal ? 'bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800' : ''} ${showDouble ? 'bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800' : ''}`}>
                                                <div className="flex flex-col w-32 truncate">
                                                    <label className="text-sm text-gray-600 dark:text-gray-400" title={c.name}>{c.name}</label>
                                                    {showDouble && <span className="text-[10px] text-yellow-600 font-bold bg-yellow-100 px-1 rounded w-fit">x2 Score</span>}
                                                    {copiedRebuttal && <span className="text-[10px] text-blue-700 font-bold">ίσος με Επιχειρηματολογία</span>}
                                                    {legacyRebuttal && <span className="text-[10px] text-gray-400">N/A</span>}
                                                    {isDitoi && isCautiousMark(inputValue) && <span className="text-[10px] text-amber-600">Με φειδώ</span>}
                                                </div>
                                                <div className="flex items-center gap-1">
                                                    <input
                                                        type="number"
                                                        min={isDitoi ? 1 : 0}
                                                        max={c.max}
                                                        step="1"
                                                        disabled={disabled}
                                                        value={inputValue}
                                                        onChange={e => handleCriterionChange(studentId, role, c.name, e.target.value)}
                                                        className="border p-1 rounded w-16 text-center dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                                                    />
                                                    <span className="text-xs text-gray-400">/{c.max}</span>
                                                </div>
                                            </div>
                                        )})}
                                    </div>
                                ) : (
                                    <div className="flex flex-col">
                                      <label className="text-xs text-gray-500 dark:text-gray-400">Βαθμολογία (0-10)</label>
                                      <input 
                                        type="number" 
                                        min="0" 
                                        max="10"
                                        step="1"
                                        disabled={isMySubmissionFinal}
                                        value={currentGrades[gradeKey(studentId, role)]?.['simple'] ?? currentGrades[studentId]?.['simple'] ?? (existingScore?.scoreValue ?? '')}
                                        onChange={e => handleCriterionChange(studentId, role, 'simple', e.target.value)}
                                        className="border p-2 rounded w-24 text-center dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                                      />
                                    </div>
                                )}
                                
                                {isDitoi && (
                                  <label className="flex flex-col gap-1 text-xs text-gray-500 dark:text-gray-400">
                                    Σχόλιο
                                    <textarea
                                      rows={2}
                                      disabled={isMySubmissionFinal || isRoundCompleted}
                                      value={speakerComments[gradeKey(studentId, role)] ?? existingScore?.comment ?? ''}
                                      onChange={e => setSpeakerComments(prev => ({ ...prev, [gradeKey(studentId, role)]: e.target.value }))}
                                      className="border p-2 rounded text-sm dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                                      placeholder="Τεκμηρίωση βαθμολογίας"
                                    />
                                  </label>
                                )}
                                <div className="flex justify-between items-center mt-2 border-t pt-2 dark:border-gray-700">
                                    <span className="font-bold dark:text-white">Σύνολο: {roundCriteria.length > 0 ? calculateCurrentTotal(studentId, group.team?.id, role) : (currentGrades[gradeKey(studentId, role)]?.['simple'] ?? currentGrades[studentId]?.['simple'] ?? existingScore?.scoreValue ?? 0)}</span>
                                    {!isRoundCompleted && !isMySubmissionFinal && (
                                    <button 
                                      onClick={() => submitGrade(studentId, role)}
                                      className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 flex items-center gap-2 dark:bg-green-700 dark:hover:bg-green-600"
                                    >
                                      <Save className="w-4 h-4" />
                                      {existingScore ? 'Ενημέρωση' : 'Υποβολή'}
                                    </button>
                                    )}
                                    {isRoundCompleted && <span className="text-sm text-red-500 font-bold border border-red-200 bg-red-50 px-2 py-1 rounded">Locked</span>}
                                    {isMySubmissionFinal && !isRoundCompleted && <span className="text-sm text-amber-600 font-bold border border-amber-200 bg-amber-50 dark:bg-amber-900/30 px-2 py-1 rounded flex items-center gap-1"><Lock className="w-4 h-4" /> Οριστική</span>}
                                </div>
                              </div>
                              )}
                            </div>
                          );
                        })}
                     </div>
                  </div>
                )})
              )}
            </div>
          </div>
        )}

        {activeTab === 'chat' && (
          <div className="bg-white dark:bg-gray-800 rounded shadow-sm border dark:border-gray-700 h-[500px] flex flex-col transition-colors duration-200">
            <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-gray-50 dark:bg-gray-900/50">
              {conversation.map(m => (
                <div key={m.id} className={`flex ${m.senderId === currentUser.id ? 'justify-end' : 'justify-start'}`}>
                  <div className={`p-2 rounded max-w-xs ${m.senderId === currentUser.id ? 'bg-green-100 dark:bg-green-900 text-green-900 dark:text-green-100' : 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm'}`}>
                    {m.text}
                  </div>
                </div>
              ))}
            </div>
            <div className="p-3 border-t dark:border-gray-700 flex gap-2 bg-white dark:bg-gray-800">
              <input 
                value={chatMessage}
                onChange={e => setChatMessage(e.target.value)}
                placeholder="Γράψτε μήνυμα στον διοργανωτή..."
                className="flex-1 border p-2 rounded dark:bg-gray-700 dark:border-gray-600 dark:text-white"
              />
              <button 
                onClick={() => { if(chatMessage) { sendMessage(chatMessage, currentUser.id, 'admin'); setChatMessage(''); } }}
                className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 dark:bg-green-700 dark:hover:bg-green-600"
              >
                Αποστολή
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
