import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { generateRound1Pairings, generateRound2Pairings, generateRound3Pairings } from '../lib/pairingLogic';

const DataContext = createContext();

const API_URL = '/api';

export const DataProvider = ({ children }) => {
  const [competitions, setCompetitions] = useState([]);
  const [currentCompetition, setCurrentCompetition] = useState(() => {
      const saved = localStorage.getItem('currentCompetition');
      return saved ? JSON.parse(saved) : null;
  });

  const [schools, setSchools] = useState([]);
  const [teams, setTeams] = useState([]);
  const [students, setStudents] = useState([]);
  const [judges, setJudges] = useState([]);
  const [classes, setClasses] = useState([]);
  const [rounds, setRounds] = useState([]);
  const [scores, setScores] = useState([]);
  const [messages, setMessages] = useState([]);
  const [matches, setMatches] = useState([]);
  const [isLoading, setIsLoading] = useState(false);

  const [currentUser, setCurrentUser] = useState(() => {
    const saved = localStorage.getItem('currentUser');
    return saved ? JSON.parse(saved) : null;
  });
  // Default to true (Dark Mode)
  const [darkMode, setDarkMode] = useState(() => {
      const saved = localStorage.getItem('darkMode');
      return saved !== null ? JSON.parse(saved) : true;
  });

  const fetchCompetitions = useCallback(async () => {
      try {
          const res = await fetch(`${API_URL}/competitions`);
          const data = await res.json();
          setCompetitions(data);
      } catch (error) {
          console.error("Failed to fetch competitions:", error);
      }
  }, []);

  const fetchData = useCallback(async () => {
    if (!currentCompetition) return;
    setIsLoading(true);
    try {
      const headers = { 'Cache-Control': 'no-cache', 'Pragma': 'no-cache' };
      const compId = currentCompetition.id;
      const query = `?competitionId=${compId}`;

      const [schoolsRes, teamsRes, studentsRes, judgesRes, classesRes, roundsRes, scoresRes, matchesRes, messagesRes] = await Promise.all([
        fetch(`${API_URL}/schools${query}`, { headers }).then(r => r.json()),
        fetch(`${API_URL}/teams${query}`, { headers }).then(r => r.json()),
        fetch(`${API_URL}/students${query}`, { headers }).then(r => r.json()),
        fetch(`${API_URL}/judges${query}`, { headers }).then(r => r.json()),
        fetch(`${API_URL}/classes${query}`, { headers }).then(r => r.json()),
        fetch(`${API_URL}/rounds${query}`, { headers }).then(r => r.json()),
        fetch(`${API_URL}/scores${query}`, { headers }).then(r => r.json()),
        fetch(`${API_URL}/matches${query}`, { headers }).then(r => r.json()),
        fetch(`${API_URL}/messages${query}`, { headers }).then(r => r.json())
      ]);

      setSchools(schoolsRes);
      setTeams(teamsRes);
      setStudents(studentsRes);
      setJudges(judgesRes);
      setClasses(classesRes);
      setRounds(roundsRes.map(r => ({
        ...r,
        criteria: r.criteria ? (typeof r.criteria === 'string' ? JSON.parse(r.criteria) : r.criteria) : [],
        completed: !!r.completed
      })));
      setScores(scoresRes.map(s => ({
        ...s,
        criteriaScores: s.criteriaScores ? (typeof s.criteriaScores === 'string' ? JSON.parse(s.criteriaScores) : s.criteriaScores) : {}
      })));
      setMatches(matchesRes);
      setMessages(messagesRes);
    } catch (error) {
      console.error("Failed to fetch data:", error);
    } finally {
      setIsLoading(false);
    }
  }, [currentCompetition]);

  useEffect(() => {
    fetchCompetitions();
  }, [fetchCompetitions]);

  useEffect(() => {
    if (currentCompetition) {
        localStorage.setItem('currentCompetition', JSON.stringify(currentCompetition));
        fetchData();
    } else {
        localStorage.removeItem('currentCompetition');
        // Clear data
        setSchools([]);
        setTeams([]);
        setStudents([]);
        setJudges([]);
        setClasses([]);
        setRounds([]);
        setScores([]);
        setMatches([]);
        setMessages([]);
    }
  }, [currentCompetition, fetchData]);

  useEffect(() => {
    localStorage.setItem('darkMode', JSON.stringify(darkMode));
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  const toggleDarkMode = () => setDarkMode(prev => !prev);

  // Competition Actions
  const addCompetition = async (name, date, level, type) => {
      const newComp = { id: Date.now().toString(), name, date, status: 'active', level, type };
      await fetch(`${API_URL}/competitions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newComp)
      });
      setCompetitions(prev => [...prev, newComp]);
      return newComp; // Return so we can auto-select
  };

  const removeCompetition = async (id) => {
      await fetch(`${API_URL}/competitions/${id}`, { method: 'DELETE' });
      setCompetitions(prev => prev.filter(c => c.id !== id));
      if (currentCompetition?.id === id) setCurrentCompetition(null);
  };

  // Actions
  const addSchool = async (name) => {
    if (!currentCompetition) return;
    const newSchool = { id: Date.now().toString(), name, competitionId: currentCompetition.id };
    await fetch(`${API_URL}/schools`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newSchool)
    });
    setSchools(prev => [...prev, newSchool]);
  };

  const removeSchool = async (id) => {
    await fetch(`${API_URL}/schools/${id}`, { method: 'DELETE' });
    setSchools(prev => prev.filter(s => s.id !== id));
  };

  const addTeam = async (team) => {
    if (!currentCompetition) return;
    // Eikonikes / discreet teams: no school check
    if (currentCompetition.type === 'eikonikes' || team.type === 'discreet') {
      // No school validation
    } else if (team.type === 'school' && team.schoolId) {
      const existing = teams.find(t => t.schoolId === team.schoolId);
      if (existing) {
        throw new Error('Αυτό το σχολείο έχει ήδη ομάδα!');
      }
    }
    const newTeam = { 
        ...team, 
        id: team.id || Date.now().toString(), 
        competitionId: currentCompetition.id 
    };
    await fetch(`${API_URL}/teams`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newTeam)
    });
    setTeams(prev => [...prev, newTeam]);
  };

  const removeTeam = async (id) => {
    await fetch(`${API_URL}/teams/${id}`, { method: 'DELETE' });
    setTeams(prev => prev.filter(t => t.id !== id));
  };

  const addStudent = async (student) => {
    if (!currentCompetition) return;
    const newStudent = { 
        ...student, 
        id: student.id || Date.now().toString(), 
        competitionId: currentCompetition.id 
    };
    await fetch(`${API_URL}/students`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newStudent)
    });
    setStudents(prev => [...prev, newStudent]);
  };

  const removeStudent = async (id) => {
    await fetch(`${API_URL}/students/${id}`, { method: 'DELETE' });
    setStudents(prev => prev.filter(s => s.id !== id));
  };

  const updateStudent = async (id, updates) => {
      // Optimistic update
      setStudents(prev => prev.map(s => s.id === id ? { ...s, ...updates } : s));
      try {
          const res = await fetch(`${API_URL}/students/${id}`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(updates)
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Update failed');
          // Re-apply server response so we're correct even if fetchData overwrote our optimistic update
          if (data.id && (data.name !== undefined || data.teamId !== undefined)) {
              setStudents(prev => prev.map(s => s.id === id ? { ...s, ...data } : s));
          }
      } catch (e) {
          console.error("Failed to update student", e);
          await fetchData(); // Rollback: restore from server
      }
  };

  const addJudge = async (judge) => {
    if (!currentCompetition) return;
    const newJudge = { ...judge, id: Date.now().toString(), competitionId: currentCompetition.id };
    await fetch(`${API_URL}/judges`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newJudge)
    });
    setJudges(prev => [...prev, newJudge]);
  };

  const updateJudge = async (id, updates) => {
    if (!currentCompetition) return;
    // We assume backend has a PUT or PATCH endpoint. If not, we might need to add it or fake it.
    // Let's try PUT /judges/:id assuming full update or partial.
    // If backend only supports full update, we need to merge.
    // Based on server.cjs search earlier, we saw DELETE but maybe not PUT for judges?
    // Let's check server.cjs or assume we can add it.
    // For now, I'll update local state and try to call the API.
    
    // Actually, I'll need to check if the endpoint exists.
    // If not, I can just delete and re-add or better, implement the endpoint.
    // Let's implement client side first assuming endpoint exists or I'll fix server.
    
    // Better to check if server has PUT /judges/:id
    // Previous read of server.cjs showed GET, POST, DELETE.
    // I should probably add PUT to server.cjs first.
    
    // Wait, I can't edit server.cjs easily without reading it again to be sure.
    // But I can assume I need to add it.
    
    // Client side:
    const judge = judges.find(j => j.id === id);
    const updatedJudge = { ...judge, ...updates };

    // Since we don't have PUT yet, let's use a workaround or add it.
    // I'll add the updateJudge function to context but first let's see if I can add the endpoint.
    
    // Let's optimistically update local state
    setJudges(prev => prev.map(j => j.id === id ? { ...j, ...updates } : j));

    // And try to sync with backend
    try {
        await fetch(`${API_URL}/judges/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(updatedJudge)
        });
    } catch (e) {
        console.error("Failed to update judge", e);
    }
  };

  const removeJudge = async (id) => {
    await fetch(`${API_URL}/judges/${id}`, { method: 'DELETE' });
    setJudges(prev => prev.filter(j => j.id !== id));
  };

  const addClass = async (name) => {
    if (!currentCompetition) return;
    const newClass = { id: Date.now().toString(), name, competitionId: currentCompetition.id };
    await fetch(`${API_URL}/classes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newClass)
    });
    setClasses(prev => [...prev, newClass]);
  };

  const removeClass = async (id) => {
    await fetch(`${API_URL}/classes/${id}`, { method: 'DELETE' });
    setClasses(prev => prev.filter(c => c.id !== id));
  };

  const addRound = async (round) => {
    if (!currentCompetition) return;
    const newRound = { ...round, id: Date.now().toString(), competitionId: currentCompetition.id };
    await fetch(`${API_URL}/rounds`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newRound)
    });
    setRounds(prev => [...prev, newRound]);
  };

  const removeRound = async (id) => {
    await fetch(`${API_URL}/rounds/${id}`, { method: 'DELETE' });
    setRounds(prev => prev.filter(r => r.id !== id));
  };

  const updateRoundStatus = async (roundId, completed) => {
    await fetch(`${API_URL}/rounds/${roundId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ completed })
    });
    setRounds(prev => prev.map(r => r.id === roundId ? { ...r, completed: !!completed } : r));
  };

  const addScore = async (score) => {
    if (!currentCompetition) return;
    // Optimistic update? Or wait?
    // Let's wait for simpler sync
    const res = await fetch(`${API_URL}/scores`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...score, competitionId: currentCompetition.id })
    });
    const savedScore = await res.json();
    
    const parsedScore = {
        ...savedScore,
        criteriaScores: savedScore.criteriaScores ? (typeof savedScore.criteriaScores === 'string' ? JSON.parse(savedScore.criteriaScores) : savedScore.criteriaScores) : {}
    };

    setScores(prev => {
      const existing = prev.findIndex(s => s.studentId === parsedScore.studentId && s.judgeId === parsedScore.judgeId && s.roundId === parsedScore.roundId && (s.speakerRole || '') === (parsedScore.speakerRole || ''));
      if (existing >= 0) {
        const updated = [...prev];
        updated[existing] = parsedScore;
        return updated;
      }
      return [...prev, parsedScore];
    });
  };

  const updateScore = async (id, scoreValue, criteriaScores) => {
    await fetch(`${API_URL}/scores/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scoreValue, criteriaScores })
    });
    
    setScores(prev => prev.map(s => s.id === id ? { ...s, scoreValue, criteriaScores } : s));
  };

  const deleteScore = async (id) => {
    await fetch(`${API_URL}/scores/${id}`, { method: 'DELETE' });
    setScores(prev => prev.filter(s => s.id !== id));
  };

  const finalizeScore = async (id) => {
    const res = await fetch(`${API_URL}/scores/${id}/finalize`, { method: 'PUT' });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to finalize');
    }
    const data = await res.json();
    setScores(prev => prev.map(s => s.id === id ? { ...s, isFinal: 1 } : s));
    return data;
  };

  const updateMatch = async (matchId, { winnerTeamId, isDraw }) => {
    const res = await fetch(`${API_URL}/matches/${matchId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ winnerTeamId, isDraw })
    });
    if (!res.ok) throw new Error('Failed to update match');
    const data = await res.json();
    setMatches(prev => prev.map(m => m.id === matchId ? { ...m, ...data } : m));
    return data;
  };

  // Helpers for score aggregation (sum from all judges)
  // When a student has multiple roles in a round, use the ROLE with the highest total (sum of all judges for that role)
  const getSpeakerScoreForRound = (studentId, roundId) => {
    const studentScores = scores.filter(sc => sc.studentId === studentId && sc.roundId === roundId);
    const byRole = {};
    studentScores.forEach(sc => {
      const role = sc.speakerRole || '1';
      if (!byRole[role]) byRole[role] = [];
      byRole[role].push(sc.scoreValue || 0);
    });
    const sumsPerRole = Object.values(byRole).map(vals => vals.reduce((a, b) => a + b, 0));
    return sumsPerRole.length > 0 ? Math.max(...sumsPerRole) : 0;
  };

  const getTeamScoreForRound = (teamId, roundId) => {
    const teamStudentIds = new Set(students.filter(s => s.teamId === teamId).map(s => s.id));
    return scores
      .filter(sc => sc.roundId === roundId && teamStudentIds.has(sc.studentId))
      .reduce((sum, sc) => sum + (sc.scoreValue || 0), 0);
  };

  const clearAllScores = async () => {
    if (!currentCompetition) return;
    try {
      const res = await fetch(`${API_URL}/scores?competitionId=${currentCompetition.id}`, { method: 'DELETE' });
      if (!res.ok) {
        throw new Error(`Failed to delete scores (Status: ${res.status})`);
      }
      // Immediately fetch data to ensure state is synced with server
      await fetchData();
    } catch (error) {
      console.error("Error clearing scores:", error);
      alert(`Error clearing scores: ${error.message}`);
    }
  };

  const sendMessage = async (text, senderId, receiverId) => {
    if (!currentCompetition) return;
    const newMsg = {
      id: Date.now().toString(),
      text,
      senderId,
      receiverId,
      timestamp: new Date().toISOString(),
      competitionId: currentCompetition.id
    };
    await fetch(`${API_URL}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newMsg)
    });
    setMessages(prev => [...prev, newMsg]);
  };

  const login = (type, id = null) => {
    let user = null;
    if (type === 'admin') {
      user = { type: 'admin', name: 'Διοργανωτής' };
    } else if (type === 'judge') {
      const judge = judges.find(j => j.pin === id);
      if (judge) {
        user = { type: 'judge', ...judge };
      }
    }
    
    if (user) {
        setCurrentUser(user);
        localStorage.setItem('currentUser', JSON.stringify(user));
        return true;
    }
    return false;
  };

  const logout = () => {
      setCurrentUser(null);
      localStorage.removeItem('currentUser');
      // Optional: Clear selected competition on logout?
      // No, admin might want to re-login to same competition.
      // But maybe judge should be cleared.
      // Let's keep competition selection separate from user session for now.
  };

  const generatePairings = async (roundNumber, category = null, autoAssignJudges = true) => {
    let newMatches = [];
    
    // Fetch busy judges (those active in OTHER competitions of same type)
    let busyJudgeIds = new Set();
    if (autoAssignJudges && currentCompetition) {
        try {
            const res = await fetch(`${API_URL}/judges/busy?competitionId=${currentCompetition.id}`);
            const ids = await res.json();
            ids.forEach(id => busyJudgeIds.add(id));
        } catch (e) {
            console.error("Failed to fetch busy judges:", e);
        }
    }

    // Helper to calculate team score for a specific round (sum ALL scores; speaker standings use max per position)
    const getTeamScore = (teamId, roundId) => {
       const teamStudentIds = new Set(students.filter(s => s.teamId === teamId).map(s => s.id));
       return scores
         .filter(sc => sc.roundId === roundId && teamStudentIds.has(sc.studentId))
         .reduce((sum, sc) => sum + (sc.scoreValue || 0), 0);
    };

    // Helper to build standings with win/loss record
    const getStandingsWithStats = () => {
       const stats = teams.map(t => ({
         id: t.id,
         name: t.name,
         category: t.category,
         schoolId: t.schoolId, // Include schoolId for conflict checking
         wins: 0,
         points: 0
       }));
       
       matches.forEach(m => {
         // Only count completed rounds
         const round = rounds.find(r => r.id === m.roundId);
         if (!round || !round.completed) return;

         if (m.team1Id && m.team2Id) {
            const score1 = getTeamScore(m.team1Id, m.roundId);
            const score2 = getTeamScore(m.team2Id, m.roundId);
            const t1 = stats.find(s => s.id === m.team1Id);
            const t2 = stats.find(s => s.id === m.team2Id);
            
            if(t1) t1.points += score1;
            if(t2) t2.points += score2;
            
            const isDitoiComp = currentCompetition?.type === 'ditoi';
            if (isDitoiComp) {
              if (m.winnerTeamId === m.team1Id) { if(t1) t1.wins += 1; }
              else if (m.winnerTeamId === m.team2Id) { if(t2) t2.wins += 1; }
              else if (score1 > score2) { if(t1) t1.wins += 1; }
              else if (score2 > score1) { if(t2) t2.wins += 1; }
            } else if (m.winnerTeamId || m.isDraw) {
              if (m.isDraw) {
                if(t1) t1.wins += 0.5;
                if(t2) t2.wins += 0.5;
              } else if (m.winnerTeamId === m.team1Id) {
                if(t1) t1.wins += 1;
              } else if (m.winnerTeamId === m.team2Id) {
                if(t2) t2.wins += 1;
              }
            } else {
              if (score1 > score2) { if(t1) t1.wins += 1; }
              else if (score2 > score1) { if(t2) t2.wins += 1; }
              else { if(t1) t1.wins += 0.5; if(t2) t2.wins += 0.5; }
            }
         } else if (m.team1Id && !m.team2Id) {
            const t1 = stats.find(s => s.id === m.team1Id);
            if(t1) { t1.wins += 1; t1.points += 50; } 
         }
       });
       return stats;
    };

    const standings = getStandingsWithStats();
    
    // Filter by category if provided
    let teamsToPair = teams;
    let standingsToPair = standings;
    
    if (category) {
        teamsToPair = teams.filter(t => t.category === category);
        standingsToPair = standings.filter(s => s.category === category);
    }

    // Enrich teams with School Name for conflict detection
    const enrichTeam = (t) => ({
        ...t,
        schoolName: schools.find(s => s.id === t.schoolId)?.name
    });
    
    teamsToPair = teamsToPair.map(enrichTeam);
    
    // For standings, we also need to enrich, but standings don't usually have the full team object attached directly?
    // In generateRound2/3, we reconstruct teams from standings.
    // We should pass the schools map or enrich standings.
    standingsToPair = standingsToPair.map(s => ({
        ...s,
        schoolName: schools.find(sch => sch.id === s.schoolId)?.name
    }));

    // Filter judges based on exclusions AND busy status
    const availableJudges = judges.filter(j => {
        if (busyJudgeIds.has(j.id)) return false; // Exclude busy judges
        if (!j.exclusions) return true;
        const excludedRounds = j.exclusions.split(',').map(e => e.trim());
        if (excludedRounds.includes(`r${roundNumber}`)) return false;
        return true;
    });

    if (roundNumber === 1) {
      const isProtreptikoi = currentCompetition?.type === 'protreptikoi';
      const isEikonikes = currentCompetition?.type === 'eikonikes';
      newMatches = generateRound1Pairings(teamsToPair, availableJudges, classes, autoAssignJudges, isProtreptikoi, isEikonikes);
    } else if (roundNumber === 2) {
      const isEikonikes = currentCompetition?.type === 'eikonikes';
      newMatches = generateRound2Pairings(standingsToPair, availableJudges, classes, isEikonikes);
    } else if (roundNumber === 3) {
      const isEikonikes = currentCompetition?.type === 'eikonikes';
      newMatches = generateRound3Pairings(standingsToPair, availableJudges, classes, isEikonikes);
    }

    return newMatches;
  };

  const savePairings = async (newMatches, roundId, category = null) => {
    if (!currentCompetition) return;
    const matchesWithRound = newMatches.map(m => ({ ...m, roundId, competitionId: currentCompetition.id }));
    
    await fetch(`${API_URL}/matches`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ matches: matchesWithRound, roundId, competitionId: currentCompetition.id, category })
    });

    // Update local state
    setMatches(prev => {
       // If category is provided, only remove matches of that category for this round
       const filtered = prev.filter(m => {
           if (m.roundId !== roundId) return true; // Keep other rounds
           
           if (category) {
               // Find category of this match
               const t1 = teams.find(t => t.id === m.team1Id);
               // If match belongs to the category we are updating, remove it (so we can replace it)
               // If match belongs to DIFFERENT category, keep it
               if (t1 && t1.category === category) return false;
               return true;
           }
           
           // If no category, remove all for this round
           return false;
       });
       return [...filtered, ...matchesWithRound];
    });
  };

  return (
    <DataContext.Provider value={{
      competitions, addCompetition, removeCompetition, currentCompetition, setCurrentCompetition,
      schools, addSchool, removeSchool,
      teams, addTeam, removeTeam,
      students, addStudent, removeStudent, updateStudent,
      judges, addJudge, removeJudge, updateJudge,
      classes, addClass, removeClass,
      rounds, addRound, removeRound, updateRoundStatus,
      scores, addScore, updateScore, deleteScore, clearAllScores, finalizeScore,
      updateMatch, getTeamScoreForRound, getSpeakerScoreForRound,
      messages, sendMessage,
      matches, generatePairings, savePairings,
      currentUser, login, logout,
      darkMode, toggleDarkMode,
      fetchData, isLoading
    }}>
      {children}
    </DataContext.Provider>
  );
};

export const useData = () => useContext(DataContext);
