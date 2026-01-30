import React, { useState, useEffect } from 'react';
import { useData } from '../context/DataContext';
import { LogOut, Save, Moon, Sun, Type } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function JudgeDashboard() {
  const { 
    currentUser, 
    students, 
    teams,
    rounds, 
    scores, addScore,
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
  const [speakerRoles, setSpeakerRoles] = useState({}); // studentId -> '1' | '2' | '3'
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
  const myMatches = matches.filter(m => (m.judgeId === currentUser.id || m.judgeId2 === currentUser.id || m.judgeId3 === currentUser.id) && m.roundId === selectedRoundId);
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
  const roundCriteria = selectedRound?.criteria || [];

  const handleCriterionChange = (studentId, criterionName, value) => {
      setCurrentGrades(prev => {
          const newGrades = { ...prev };
          
          // Helper to safely update a student's grade
          const updateStudentGrade = (sId, cName, val) => {
              if (!newGrades[sId]) newGrades[sId] = {};
              newGrades[sId] = {
                  ...newGrades[sId],
                  [cName]: val
              };
          };

          // Update the target student
          updateStudentGrade(studentId, criterionName, value);

          // If "Teamwork", sync with teammates
          if (criterionName.includes('Ομαδικότητα') || criterionName.startsWith('Ο')) {
              const student = students.find(s => s.id === studentId);
              if (student) {
                  // Find teammates in the current match view (myStudents)
                  const teammates = myStudents.filter(s => s.teamId === student.teamId && s.id !== studentId);
                  teammates.forEach(tm => {
                      updateStudentGrade(tm.id, criterionName, value);
                  });
              }
          }

          return newGrades;
      });
  };

  const handleRoleChange = (studentId, role) => {
      setSpeakerRoles(prev => ({ ...prev, [studentId]: role }));
  };

    const getRole = (studentId) => {
      // Prioritize local state (user selection), fallback to existing score
      // For Protreptikoi single student, auto-return '1'
      const match = matches.find(m => m.roundId === selectedRoundId && (m.team1Id || m.team2Id)); // Crude check
      // Better: check if current competition type is protreptikoi
      // Note: isProtreptikoiComp variable is available in scope but might not be defined inside this function if it's outside render...
      // actually getRole is inside component, so we can use currentCompetition.
      if (currentCompetition?.type === 'protreptikoi') return '1';
      
      const role = speakerRoles[studentId] || getExistingScore(studentId)?.speakerRole || '';
      return role;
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
        
        // Check for Chairman
        if (j1?.isChairman) return j1.id;
        if (j2?.isChairman) return j2.id;
        if (j3?.isChairman) return j3.id;
        
        // If no chairman, default to Judge 1
        return currentMatch.judgeId;
    };

    const roleSetterId = getOfficialRoleSetter();
    const isRoleSetter = currentUser.id === roleSetterId;

    // Get role from ANY judge (prioritizing setter)
    const getLockedRole = (studentId) => {
        if (isRoleSetter) return getRole(studentId); // I am the setter, use my state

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
        return isRoleSetter ? getRole(studentId) : getLockedRole(studentId);
    };

    const isFirstProp = (studentId) => {
      if (!currentMatch) return false;
      const student = students.find(s => s.id === studentId);
      if (!student) return false;
      
      // Check if student is in Team 1 (Proposition)
      // Must verify match structure: team1Id is Proposition
      // In Protreptikoi, there is no "Proposition/Opposition", just students.
      if (isProtreptikoiComp) return false;

      const isTeam1 = student.teamId === currentMatch.team1Id;
      
      const role = getRole(studentId);
      return isTeam1 && role === '1';
    };

  const submitGrade = (studentId) => {
    // 1. Check if Round is Completed
    if (isRoundCompleted) {
        alert('Ο γύρος έχει ολοκληρωθεί. Δεν επιτρέπονται αλλαγές.');
        return;
    }

    // 2. Check for max 3 students limit per team
    const currentStudent = students.find(s => s.id === studentId);
    if (!currentStudent) return;
    
    const teamId = currentStudent.teamId;
    
    // Find all scores by this judge for this round
    const myRoundScores = scores.filter(s => s.judgeId === currentUser.id && s.roundId === selectedRoundId);
    
    // Count how many students from the SAME TEAM have already been scored
    let teamScoreCount = 0;
    let isUpdate = false;

    for (const sc of myRoundScores) {
        const s = students.find(st => st.id === sc.studentId);
        // Check if the scored student belongs to the same team
        if (s && s.teamId === teamId) {
            teamScoreCount++;
            if (s.id === studentId) isUpdate = true;
        }
    }

    // If we are adding a NEW score (not updating) and we already have 3, BLOCK IT.
    if (!isUpdate && teamScoreCount >= 3) {
        alert('ΠΡΟΣΟΧΗ: Επιτρέπεται η βαθμολόγηση μόνο 3 ομιλητών ανά ομάδα. Παρακαλώ ελέγξτε τις βαθμολογίες σας.');
        return;
    }

    const studentGrades = currentGrades[studentId] || {};
    const displayedRole = getDisplayedRole(studentId);

    // Ditoi: Check if role is set by Chair
    // Protreptikoi: Skip this check (no role locking needed)
    if (!isProtreptikoiComp && !isRoleSetter && !displayedRole && roundCriteria.length > 0) {
        alert('Ο Πρόεδρος (ή ο 1ος Κριτής) δεν έχει ορίσει ακόμα τη σειρά των ομιλητών.');
        return;
    }

    const role = displayedRole;

    if (!role && roundCriteria.length > 0) {
        alert('Παρακαλώ επιλέξτε τη θέση του ομιλητή (1ος, 2ος, 3ος).');
        return;
    }
    
    if (roundCriteria.length > 0) {
        let total = 0;
        const criteriaScores = {};
        const isProp1 = isFirstProp(studentId);
        
        for (const c of roundCriteria) {
            // Check if criterion applies
            // Update logic to check specifically for 'A' (Αντίκρουση)
            if (isProp1 && (c.name.startsWith('A') || c.name.startsWith('Α'))) {
                // Skip validation and value for Rebuttal
                criteriaScores[c.name] = 0;
                continue;
            }

            let valStr = studentGrades[c.name];
            // If not in local state, check existing
            if (valStr === undefined) {
                 valStr = getExistingScore(studentId)?.criteriaScores?.[c.name];
            }

            const val = parseFloat(valStr);

            if (isNaN(val) || val < 0 || val > c.max || !Number.isInteger(val)) {
                alert(`Παρακαλώ εισάγετε έγκυρη ακέραια βαθμολογία για το κριτήριο "${c.name}" (0-${c.max}).`);
                return;
            }
            
            let finalVal = val;
            // Update logic to check specifically for 'E' (Επιχειρηματολογία)
            if (isProp1 && (c.name.startsWith('E') || c.name.startsWith('Ε'))) {
                finalVal = val * 2;
            }

            total += finalVal;
            criteriaScores[c.name] = val; // Store raw score
        }
        
        addScore({
            studentId,
            judgeId: currentUser.id,
            roundId: selectedRoundId,
            scoreValue: total,
            criteriaScores,
            speakerRole: role,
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

  const calculateCurrentTotal = (studentId) => {
      const studentGrades = currentGrades[studentId] || {};
      const existingScore = getExistingScore(studentId);
      const isProp1 = isFirstProp(studentId);

      return roundCriteria.reduce((acc, c) => {
          if (isProp1 && (c.name.startsWith('A') || c.name.startsWith('Α'))) return acc;

          let val = parseFloat(studentGrades[c.name]);
          if (isNaN(val)) {
              val = parseFloat(existingScore?.criteriaScores?.[c.name] || 0);
          }
          if (isNaN(val)) val = 0;

          if (isProp1 && (c.name.startsWith('E') || c.name.startsWith('Ε'))) {
              val = val * 2;
          }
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
            <div className="mb-6">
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
                    // Team 1 (Logos/Proposition) first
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

    const teamTotal = group.students.reduce((acc, student) => {
         // Only count score if student has a role assigned (excludes non-participating members in Ditoi)
         // For Protreptikoi, role is auto-'1', so they are counted (correct).
         if (!getDisplayedRole(student.id)) return acc;
         return acc + calculateCurrentTotal(student.id);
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
                                {isProtreptic ? 'Ομιλητής' : (isTeam1 ? 'Λόγος (Proposition)' : 'Αντίλογος (Opposition)')}
                            </span>
                            {!isSingleStudent && <span className="text-sm font-bold text-gray-700 dark:text-gray-300 mt-1">Σύνολο Ομάδας: {teamTotal}</span>}
                        </div>
                        {isTeam1 && !isProtreptic && <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded">Ομάδα 1</span>}
                        {!isTeam1 && !isProtreptic && <span className="text-xs bg-red-100 text-red-800 px-2 py-1 rounded">Ομάδα 2</span>}
                     </div>
                     <div className="divide-y dark:divide-gray-600">
                        {group.students.map(student => {
                          const existingScore = getExistingScore(student.id);
                          const isProp1 = isFirstProp(student.id);
                          return (
                            <div key={student.id} className="p-4 flex flex-col gap-4 bg-white dark:bg-gray-800 border-b dark:border-gray-700 last:border-0">
                              <div className="flex justify-between items-start">
                                <h3 className="font-bold text-lg dark:text-white">{student.name}</h3>
                                {isProtreptic ? (
                                    // Auto-select '1' for role if Protreptikoi
                                    <input type="hidden" value="1" />
                                ) : (
                                <>
                                <select 
                                    className="border p-1 rounded text-sm dark:bg-gray-700 dark:border-gray-600 dark:text-white disabled:opacity-50 disabled:bg-gray-100 dark:disabled:bg-gray-800"
                                    value={getDisplayedRole(student.id)}
                                    onChange={(e) => handleRoleChange(student.id, e.target.value)}
                                    disabled={!isRoleSetter}
                                >
                                    <option value="">Επιλέξτε Θέση...</option>
                                    <option value="1">1ος Ομιλητής</option>
                                    <option value="2">2ος Ομιλητής</option>
                                    <option value="3">3ος Ομιλητής</option>
                                </select>
                                {!isRoleSetter && getDisplayedRole(student.id) && <span className="text-xs text-gray-500 ml-2">(Locked by Chair)</span>}
                                </>
                                )}
                              </div>
                              
                              <div className="flex flex-col gap-3">
                                {roundCriteria.length > 0 ? (
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 p-2 bg-gray-50 dark:bg-gray-800 rounded">
                                        {roundCriteria.map((c, idx) => {
                                            const isRebuttal = c.name.startsWith('A') || c.name.startsWith('Α');
                                            const isArg = c.name.startsWith('E') || c.name.startsWith('Ε');
                                            
                                            // Determine if this specific student/role combo triggers the rules
                                            const isStudentFirstProp = isFirstProp(student.id);
                                            const disabled = isStudentFirstProp && isRebuttal;
                                            const showDouble = isStudentFirstProp && isArg;

                                            return (
                                            <div key={idx} className={`flex items-center justify-between gap-2 p-1 rounded ${disabled ? 'opacity-50' : ''} ${showDouble ? 'bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800' : ''}`}>
                                                <div className="flex flex-col w-32 truncate">
                                                    <label className="text-sm text-gray-600 dark:text-gray-400" title={c.name}>{c.name}</label>
                                                    {showDouble && <span className="text-[10px] text-yellow-600 font-bold bg-yellow-100 px-1 rounded w-fit">x2 Score</span>}
                                                    {disabled && <span className="text-[10px] text-gray-400">N/A</span>}
                                                </div>
                                                <div className="flex items-center gap-1">
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        max={c.max}
                                                        step="1"
                                                        disabled={disabled}
                                                        value={disabled ? '' : (currentGrades[student.id]?.[c.name] ?? (existingScore?.criteriaScores?.[c.name] ?? ''))}
                                                        onChange={e => handleCriterionChange(student.id, c.name, e.target.value)}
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
                                        value={currentGrades[student.id]?.['simple'] ?? (existingScore?.scoreValue ?? '')}
                                        onChange={e => handleCriterionChange(student.id, 'simple', e.target.value)}
                                        className="border p-2 rounded w-24 text-center dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                                      />
                                    </div>
                                )}
                                
                                <div className="flex justify-between items-center mt-2 border-t pt-2 dark:border-gray-700">
                                    <span className="font-bold dark:text-white">Σύνολο: {roundCriteria.length > 0 ? calculateCurrentTotal(student.id) : (currentGrades[student.id]?.['simple'] || existingScore?.scoreValue || 0)}</span>
                                    {!isRoundCompleted && (
                                    <button 
                                      onClick={() => submitGrade(student.id)}
                                      className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 flex items-center gap-2 dark:bg-green-700 dark:hover:bg-green-600"
                                    >
                                      <Save className="w-4 h-4" />
                                      {existingScore ? 'Ενημέρωση' : 'Υποβολή'}
                                    </button>
                                    )}
                                    {isRoundCompleted && <span className="text-sm text-red-500 font-bold border border-red-200 bg-red-50 px-2 py-1 rounded">Locked</span>}
                                </div>
                              </div>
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
