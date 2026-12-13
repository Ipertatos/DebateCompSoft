import React, { useState } from 'react';
import { useData } from '../context/DataContext';
import { LogOut, School, Users, Gavel, MessageSquare, FileText, Award, Moon, Sun, Flag, Trophy, Shuffle, LayoutGrid, FileDown, Trash2, Edit2, Check, X, BarChart, Plus, Upload, AlertCircle, Lock, Unlock, Bell } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { exportJudgesToExcel, exportScoresToExcel, exportStandingsToExcel } from '../lib/excelExport';
import { parseCsvLine } from '../lib/csvParser';
import { ditoiCriteria } from '../lib/mockData';

import html2canvas from 'html2canvas';

const API_URL = '/api';

// Helper for Greek transliteration (still kept for fallback or specific uses)
const greekToLatin = (text) => {
  if (!text) return '';
  const map = {
    'Α': 'A', 'Β': 'V', 'Γ': 'G', 'Δ': 'D', 'Ε': 'E', 'Ζ': 'Z', 'Η': 'H', 'Θ': 'Th', 'Ι': 'I', 'Κ': 'K', 'Λ': 'L', 'Μ': 'M',
    'Ν': 'N', 'Ξ': 'X', 'Ο': 'O', 'Π': 'P', 'Ρ': 'R', 'Σ': 'S', 'Τ': 'T', 'Υ': 'Y', 'Φ': 'F', 'Χ': 'Ch', 'Ψ': 'Ps', 'Ω': 'O',
    'α': 'a', 'β': 'v', 'γ': 'g', 'δ': 'd', 'ε': 'e', 'ζ': 'z', 'η': 'h', 'θ': 'th', 'ι': 'i', 'κ': 'k', 'λ': 'l', 'μ': 'm',
    'ν': 'n', 'ξ': 'x', 'ο': 'o', 'π': 'p', 'ρ': 'r', 'σ': 's', 'τ': 't', 'υ': 'y', 'φ': 'f', 'χ': 'ch', 'ψ': 'ps', 'ω': 'o',
    'ς': 's', 'ά': 'a', 'έ': 'e', 'ή': 'i', 'ί': 'i', 'ό': 'o', 'ύ': 'y', 'ώ': 'o', 'Ά': 'A', 'Έ': 'E', 'Ή': 'I', 'Ί': 'I',
    'Ό': 'O', 'Ύ': 'Y', 'Ώ': 'O', 'ϊ': 'i', 'ϋ': 'y'
  };
  return text.split('').map(char => map[char] || char).join('');
};

export default function AdminDashboard() {
  const { 
    schools, addSchool, removeSchool,
    teams, addTeam, removeTeam,
    students, addStudent, removeStudent, updateStudent,
    judges, addJudge, removeJudge, updateJudge,
    classes, addClass, removeClass,
    rounds, addRound, removeRound,
    scores, clearAllScores, updateScore, deleteScore,
    messages, sendMessage,
    logout,
    darkMode, toggleDarkMode,
    matches, generatePairings, savePairings, updateMatch, getTeamScoreForRound, getSpeakerScoreForRound,
    removeCompetition,
    fetchData, currentCompetition, updateRoundStatus
  } = useData();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('schools');
  const isEikonikes = currentCompetition?.type === 'eikonikes';
  const isDitoi = currentCompetition?.type === 'ditoi';

  // When eikonikes, schools tab is hidden - switch to teams
  React.useEffect(() => {
    if (isEikonikes && activeTab === 'schools') setActiveTab('teams');
  }, [isEikonikes, activeTab]);

  const [editingStudentId, setEditingStudentId] = useState(null);
  const [editedStudentTeamId, setEditedStudentTeamId] = useState('');
  const [editedStudentName, setEditedStudentName] = useState('');

  const handleDeleteCompetition = () => {
      const password = prompt('Εισάγετε κωδικό διαχειριστή για διαγραφή του διαγωνισμού:');
      if (password === 'admin123') {
          if (confirm('Είστε σίγουρος; Η ενέργεια αυτή δεν μπορεί να αναιρεθεί.')) {
              removeCompetition(currentCompetition.id);
              navigate('/');
          }
      } else if (password !== null) {
          alert('Λάθος κωδικός πρόσβασης');
      }
  };

  const [editingScoreId, setEditingScoreId] = useState(null);
    const [editingScoreValue, setEditingScoreValue] = useState('');

    const [selectedRoundForScores, setSelectedRoundForScores] = useState(rounds[0]?.id || 'all'); // Scores tab: filter by round; 'all' = show all
    const [selectedRoundForResultsView, setSelectedRoundForResultsView] = useState(rounds[0]?.id || 'all'); // Results tab: per-round or all

    const [unreadMessages, setUnreadMessages] = useState([]);
    const [roundCompletionStatus, setRoundCompletionStatus] = useState(false);

    // Check for unread messages and round completion
    React.useEffect(() => {
        if (!messages || !judges || !scores || !rounds || !students || !matches) return;

        // Messages: Find messages sent to 'admin' that haven't been "read" (we can track by timestamp or simpler for now)
        // For simplicity, just count messages from judges to admin.
        const msgsToAdmin = messages.filter(m => m.receiverId === 'admin');
        setUnreadMessages(msgsToAdmin);


        // Check if current round is complete (all students graded)
        // Find active round (first uncompleted)
        const activeRound = rounds.find(r => !r.completed);
        if (activeRound) {
            const rId = activeRound.id;
            const roundMatches = matches.filter(m => m.roundId === rId);
            
            if (roundMatches.length > 0) {
                const allScored = roundMatches.every(m => {
                    if (!m.team2Id) return true; // Bye is auto-complete usually, or no scores needed
                    
                    const t1Students = students.filter(s => s.teamId === m.team1Id);
                    const t2Students = students.filter(s => s.teamId === m.team2Id);
                    
                    // Check if at least one score exists per student in this round
                    const t1Scored = t1Students.every(s => scores.some(sc => sc.studentId === s.id && sc.roundId === rId));
                    const t2Scored = t2Students.every(s => scores.some(sc => sc.studentId === s.id && sc.roundId === rId));
                    
                    return t1Scored && t2Scored;
                });
                
                if (allScored && !roundCompletionStatus) {
                    setRoundCompletionStatus(true);
                } else if (!allScored) {
                    setRoundCompletionStatus(false);
                }
            }
        }

    }, [messages, scores, rounds, matches, students]);

  const activeRound = rounds.find(r => !r.completed);
  const allJudgesSubmittedForActiveRound = activeRound && (() => {
    const roundMatches = matches.filter(m => m.roundId === activeRound.id);
    if (roundMatches.length === 0) return false;
    for (const m of roundMatches) {
      const matchJudges = [m.judgeId, m.judgeId2, m.judgeId3, m.judgeId4].filter(Boolean);
      if (matchJudges.length === 0) continue;
      for (const jid of matchJudges) {
        const judgeScores = scores.filter(s => s.judgeId === jid && s.roundId === activeRound.id);
        if (judgeScores.length === 0) return false;
        const allFinalized = judgeScores.every(s => s.isFinal === 1 || s.isFinal === true);
        if (!allFinalized) return false;
      }
    }
    return true;
  })();

  // Auto-refresh for scores tab
  React.useEffect(() => {
    let interval;
    if (activeTab === 'scores' || activeTab === 'results') {
      interval = setInterval(() => {
        fetchData();
      }, 5000);
    }
    return () => clearInterval(interval);
  }, [activeTab, fetchData]);

  // Default scores round filter when rounds load (only when empty or selected round no longer exists)
  React.useEffect(() => {
    if (rounds.length === 0) return;
    const currentValid = selectedRoundForScores && selectedRoundForScores !== 'all' && rounds.find(r => r.id === selectedRoundForScores);
    if (!currentValid && selectedRoundForScores !== 'all') {
      setSelectedRoundForScores(rounds[0].id);
    }
  }, [rounds, selectedRoundForScores]);

  // Default results round filter when rounds load
  React.useEffect(() => {
    if (rounds.length === 0) return;
    const currentValid = selectedRoundForResultsView && selectedRoundForResultsView !== 'all' && rounds.find(r => r.id === selectedRoundForResultsView);
    if (!currentValid && selectedRoundForResultsView !== 'all') {
      setSelectedRoundForResultsView(rounds[0].id);
    }
  }, [rounds, selectedRoundForResultsView]);

  // Set defaults based on competition level
  React.useEffect(() => {
      if (currentCompetition?.level === 'gymnasio') {
          setNewTeam(prev => ({ ...prev, category: 'junior' }));
          setImportCategory('junior');
          setSelectedCategoryForPairing('junior');
          setSelectedCategoryForResults('junior');
      } else if (currentCompetition?.level === 'lykeio') {
          setNewTeam(prev => ({ ...prev, category: 'senior' }));
          setImportCategory('senior');
          setSelectedCategoryForPairing('senior');
          setSelectedCategoryForResults('senior');
      }
  }, [currentCompetition]);

  // Form states
  const [newSchoolName, setNewSchoolName] = useState('');
  const [newClassName, setNewClassName] = useState('');
  const [newTeam, setNewTeam] = useState({ name: '', schoolId: '', type: 'school', category: 'junior' });
  const [newStudent, setNewStudent] = useState({ name: '', teamId: '' });
  const [newJudge, setNewJudge] = useState({ name: '', pin: '', assignedClassId: '', schoolId: '', isChairman: false });
  const [newRound, setNewRound] = useState({ name: '', topic: '' });
  const [newRoundCriteria, setNewRoundCriteria] = useState(() => (
    currentCompetition?.type === 'ditoi' ? ditoiCriteria : []
  ));

  React.useEffect(() => {
    if (currentCompetition?.type === 'ditoi') setNewRoundCriteria(ditoiCriteria);
  }, [currentCompetition?.id, currentCompetition?.type]);
  const [currentCriterionName, setCurrentCriterionName] = useState('');
  const [currentCriterionMax, setCurrentCriterionMax] = useState('10');
  const [chatMessage, setChatMessage] = useState('');
  const [selectedJudgeChat, setSelectedJudgeChat] = useState('');
  
  // Matchmaking state
  const [selectedRoundForPairing, setSelectedRoundForPairing] = useState(rounds[0]?.id || '');
  const [selectedCategoryForPairing, setSelectedCategoryForPairing] = useState('junior'); // Default to junior
  const [selectedCategoryForResults, setSelectedCategoryForResults] = useState('junior'); // Default to junior for results
  const [selectedRoundForScoreCount, setSelectedRoundForScoreCount] = useState('');
  const [autoAssignJudges, setAutoAssignJudges] = useState(true);
  const [editingMatchId, setEditingMatchId] = useState(null);
  const [editedMatch, setEditedMatch] = useState(null);

  // CSV Import State
  const [csvFile, setCsvFile] = useState(null);
  const [importStatus, setImportStatus] = useState('');
  const [importCategory, setImportCategory] = useState('junior');

  // Judge Import State
  const [csvJudgeFile, setCsvJudgeFile] = useState(null);
  const [judgeImportStatus, setJudgeImportStatus] = useState('');

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const handleCsvUpload = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      setCsvFile(file);
  };

  const processCsvImport = async () => {
      if (!csvFile) return;
      
      const reader = new FileReader();
      reader.onload = async (e) => {
          const text = e.target.result;
          const lines = text.split(/\r?\n/).filter(l => l.trim());
          const rows = lines.map(line => parseCsvLine(line));
          
          setImportStatus('Processing...');
          let count = 0;

          try {
              const header = (rows[0] || []).map(c => c.trim().toLowerCase());
              const idxSurname = header.findIndex(h => (h.includes('επιθετο') && h.includes('διαγωνιζομεν')) || h.includes('επώνυμο') || h.includes('epitheto'));
              const idxName = header.findIndex(h => (h.includes('ονομα') && h.includes('διαγωνιζομεν')) || ((h.includes('όνομα') || h.includes('onoma')) && !h.includes('σχολείο')));
              const idxSchool = header.findIndex(h => h.includes('ονομασια') || h.includes('σχολείο') || h.includes('school'));
              const idxTeam = header.findIndex(h => h.includes('ομαδα') || h.includes('team'));

              // ΛΙΣΤΑ ΣΥΜΜΕΤΕΧΟΝΤΩΝ 2026: ΟΝΟΜΑΣΙΑ ΣΧΟΛΕΙΟΥ, ΟΜΑΔΑ, ΕΠΙΘΕΤΟ ΔΙΑΓΩΝΙΖΟΜΕΝΟΥ, ΟΝΟΜΑ ΔΙΑΓΩΝΙΖΟΜΕΝΟΥ (cols 6,7,8,9)
              const is2026Participants = (idxSurname >= 0 || header.some(h => h.includes('επιθετο') && h.includes('διαγωνιζομεν'))) && (idxName >= 0 || header.some(h => h.includes('ονομα') && h.includes('διαγωνιζομεν')));
              const use2026Layout = is2026Participants || header.length >= 10;
              const colSchool = idxSchool >= 0 ? idxSchool : (use2026Layout ? 6 : 3);
              const colTeam = idxTeam >= 0 ? idxTeam : (use2026Layout ? 7 : 3);
              const colSurname = idxSurname >= 0 ? idxSurname : (use2026Layout ? 8 : 1);
              const colName = idxName >= 0 ? idxName : (use2026Layout ? 9 : 2);

              const looksLikeDate = (s) => /^\d{1,2}\/\d{1,2}\/\d{2,4}/.test((s || '').trim()) || /anonymous/i.test((s || '').trim());

              let lastSchool = '';
              let lastTeam = '';

              for (let i = 0; i < rows.length; i++) {
                  const row = rows[i];
                  if (i === 0) continue;

                  const schoolVal = (row[colSchool] || '').trim();
                  const teamVal = (row[colTeam] || '').trim();
                  const surname = (row[colSurname] || '').trim();
                  const name = (row[colName] || '').trim();

                  if (use2026Layout) {
                      if (schoolVal) lastSchool = schoolVal;
                      if (teamVal) lastTeam = teamVal;
                  }

                  const effSchool = use2026Layout ? lastSchool : schoolVal;
                  const effTeam = use2026Layout ? lastTeam : teamVal;

                  if (!name || !surname) continue;
                  if (surname.toLowerCase().includes('επώνυμο') || name.toLowerCase().includes('όνομα')) continue;
                  if (looksLikeDate(surname) || looksLikeDate(name)) continue;

                  const fullName = `${name} ${surname}`.trim();
                  if (!fullName) continue;

                  const isProtreptikoi = currentCompetition?.type === 'protreptikoi';
                  let teamId;

                  if (isEikonikes) {
                      const teamPseudonym = effTeam || effSchool;
                      if (!teamPseudonym) continue;
                      teamId = teams.find(t => t.name === teamPseudonym && t.category === importCategory && t.competitionId === currentCompetition.id)?.id;
                      if (!teamId) {
                          teamId = 'tm_' + Date.now().toString() + '_' + Math.random().toString(36).substr(2, 5);
                          await fetch(`${API_URL}/teams`, {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ id: teamId, name: teamPseudonym, type: 'discreet', schoolId: null, category: importCategory, competitionId: currentCompetition.id })
                          });
                          teams.push({ id: teamId, name: teamPseudonym, type: 'discreet', schoolId: null, category: importCategory, competitionId: currentCompetition.id });
                      }
                  } else {
                      if (!effSchool) continue;
                      let schoolId = schools.find(s => s.name === effSchool)?.id;
                      if (!schoolId) {
                          schoolId = 'sch_' + Date.now().toString() + '_' + Math.random().toString(36).substr(2, 5);
                          schools.push({ id: schoolId, name: effSchool, competitionId: currentCompetition.id });
                          await fetch(`${API_URL}/schools`, {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ id: schoolId, name: effSchool, competitionId: currentCompetition.id })
                          });
                      }

                      if (isProtreptikoi) {
                          const teamName = fullName;
                          teamId = teams.find(t => t.name === teamName && t.category === importCategory && t.schoolId === schoolId)?.id;
                          if (!teamId) {
                              teamId = 'tm_' + Date.now().toString() + '_' + Math.random().toString(36).substr(2, 5);
                              teams.push({ id: teamId, name: teamName, type: 'individual', schoolId, category: importCategory, competitionId: currentCompetition.id });
                              await fetch(`${API_URL}/teams`, {
                                  method: 'POST',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({ id: teamId, name: teamName, type: 'individual', schoolId, category: importCategory, competitionId: currentCompetition.id })
                              });
                          }
                      } else {
                          const teamDisplayName = effTeam || effSchool;
                          teamId = teams.find(t => t.name === teamDisplayName && t.category === importCategory && t.schoolId === schoolId)?.id;
                          if (!teamId) {
                              teamId = 'tm_' + Date.now().toString() + '_' + Math.random().toString(36).substr(2, 5);
                              teams.push({ id: teamId, name: teamDisplayName, type: 'school', schoolId, category: importCategory, competitionId: currentCompetition.id });
                              await fetch(`${API_URL}/teams`, {
                                  method: 'POST',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({ id: teamId, name: teamDisplayName, type: 'school', schoolId, category: importCategory, competitionId: currentCompetition.id })
                              });
                          }
                      }
                  }

                  const studentId = 'std_' + Date.now().toString() + '_' + Math.random().toString(36).substr(2, 5);
                  await fetch(`${API_URL}/students`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ id: studentId, name: fullName, teamId, competitionId: currentCompetition.id })
                  });
                  count++;
              }
              
              setImportStatus(`Success! Imported ${count} students.`);
              fetchData(); // Refresh everything
              setCsvFile(null);
          } catch (err) {
              console.error(err);
              setImportStatus('Error importing data. Check console.');
          }
      };
      reader.readAsText(csvFile);
  };

  const handleJudgeCsvUpload = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      setCsvJudgeFile(file);
  };

  const processJudgeCsvImport = async () => {
      if (!csvJudgeFile) return;

      const reader = new FileReader();
      reader.onload = async (e) => {
          const text = e.target.result;
          const lines = text.split(/\r?\n/).filter(l => l.trim());
          const rows = lines.map(line => parseCsvLine(line));
          
          setJudgeImportStatus('Processing...');
          let count = 0;

          try {
              const header = (rows[0] || []).map(h => h.trim().toLowerCase());
              const is2026Judges = header.some(h => h.includes('σχολειο προελευσης')) && header.some(h => h.includes('επιθετο'));
              const isDitoi = header.some(h => h.includes('δεν μπαίνουν στον 1ο γύρο'));
              const isProtre = header.length >= 3 && header.some(h => h.includes('επιθετο')) && header.some(h => h.includes('ονομα')) && header.some(h => h.includes('σχολειο')) && !is2026Judges;
              const isOldFormat = !isDitoi && !isProtre && !is2026Judges;

              const startLine = isOldFormat ? 2 : 1;

              for (let i = startLine; i < rows.length; i++) {
                  const row = rows[i];
                  if (!row || row.length < 2) continue;
                  
                  if (is2026Judges) {
                      // ΛΙΣΤΑ ΚΡΙΤΩΝ 2026: col 1=school, 2=surname, 3=name, 4=phone
                      const schoolName = (row[1] || '').trim();
                      const surname = (row[2] || '').trim();
                      const name = (row[3] || '').trim();
                      const phone = (row[4] || '').trim();
                      if (!schoolName || !surname || !name) continue;
                      const fullName = `${name} ${surname}`.trim();
                      if (!fullName) continue;

                      let schoolId = schools.find(s => s.name === schoolName)?.id;
                      if (!schoolId) {
                          schoolId = 'sch_' + Date.now().toString() + '_' + Math.random().toString(36).substr(2, 5);
                          schools.push({ id: schoolId, name: schoolName, competitionId: currentCompetition.id });
                          await fetch(`${API_URL}/schools`, {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ id: schoolId, name: schoolName, competitionId: currentCompetition.id })
                          });
                      }

                      const judgeId = 'jdg_' + Date.now().toString() + '_' + Math.random().toString(36).substr(2, 5);
                      const pin = /^\d{6,}$/.test(phone.replace(/\D/g, '')) 
                          ? phone.replace(/\D/g, '').slice(-6) 
                          : Math.floor(100000 + Math.random() * 900000).toString();

                      await fetch(`${API_URL}/judges`, {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                              id: judgeId,
                              name: fullName,
                              pin: pin,
                              assignedClassId: '',
                              schoolId: schoolId,
                              competitionId: currentCompetition.id
                          })
                      });
                      count++;
                  } else if (isOldFormat) {
                      // Expected: Index, School, Name1, Surname1, Name2, Surname2, ...
                      if (row.length < 4) continue;
                      const schoolName = row[1];
                      if (!schoolName) continue;

                      // 1. Find or Create School
                      let schoolId = schools.find(s => s.name === schoolName)?.id;
                      if (!schoolId) {
                           schoolId = 'sch_' + Date.now().toString() + '_' + Math.random().toString(36).substr(2, 5);
                           schools.push({ id: schoolId, name: schoolName, competitionId: currentCompetition.id }); 
                           await fetch(`${API_URL}/schools`, {
                               method: 'POST',
                               headers: { 'Content-Type': 'application/json' },
                               body: JSON.stringify({ id: schoolId, name: schoolName, competitionId: currentCompetition.id })
                           });
                      }

                      // Process Judge Pairs (Name, Surname) starting at index 2
                      for (let j = 2; j < row.length; j += 2) {
                          const name = row[j];
                          const surname = row[j+1];
                          if (!name || !surname) continue;
                          const invalidMarkers = ['-', '.', 'ΔΕΝ ΥΠΑΡΧΕΙ', ''];
                          if (invalidMarkers.includes(name) || invalidMarkers.includes(surname)) continue;
                          const fullName = `${name} ${surname}`.trim();
                          if (!fullName) continue;

                          const judgeId = 'jdg_' + Date.now().toString() + '_' + Math.random().toString(36).substr(2, 5);
                          const pin = Math.floor(100000 + Math.random() * 900000).toString();

                          await fetch(`${API_URL}/judges`, {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ 
                                  id: judgeId, 
                                  name: fullName, 
                                  pin: pin, 
                                  assignedClassId: '', 
                                  schoolId: schoolId,
                                  competitionId: currentCompetition.id 
                              })
                          });
                          count++;
                      }
                  } else {
                      // New Formats (Ditoi/Protre)
                      // Ditoi: Surname, Name, School, Availability
                      // Protre: Surname, Name, School
                      
                      const surname = row[0];
                      const name = row[1];
                      const schoolName = row[2];
                      const availability = row[3] || ''; // Only for Ditoi

                      if (!name || !surname || !schoolName) continue;

                      let schoolId = schools.find(s => s.name === schoolName)?.id;
                      if (!schoolId) {
                           schoolId = 'sch_' + Date.now().toString() + '_' + Math.random().toString(36).substr(2, 5);
                           schools.push({ id: schoolId, name: schoolName, competitionId: currentCompetition.id }); 
                           await fetch(`${API_URL}/schools`, {
                               method: 'POST',
                               headers: { 'Content-Type': 'application/json' },
                               body: JSON.stringify({ id: schoolId, name: schoolName, competitionId: currentCompetition.id })
                           });
                      }

                      const fullName = `${name} ${surname}`.trim();
                      const judgeId = 'jdg_' + Date.now().toString() + '_' + Math.random().toString(36).substr(2, 5);
                      const pin = Math.floor(100000 + Math.random() * 900000).toString();

                      let exclusions = [];
                      if (isDitoi) {
                          if (availability.includes('δ') || availability.includes('δεν μπαίνουν')) {
                              exclusions.push('r1');
                          }
                          if (availability.toLowerCase().includes('μόνο στον 3ο') || availability.toLowerCase().includes('μονο στον 3ο')) {
                              exclusions.push('r1');
                              exclusions.push('r2');
                          }
                      }

                      await fetch(`${API_URL}/judges`, {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ 
                              id: judgeId, 
                              name: fullName, 
                              pin: pin, 
                              assignedClassId: '', 
                              schoolId: schoolId,
                              competitionId: currentCompetition.id,
                              exclusions: exclusions.join(',')
                          })
                      });
                      count++;
                  }
              }

              setJudgeImportStatus(`Success! Imported ${count} judges.`);
              fetchData();
              setCsvJudgeFile(null);
          } catch (err) {
              console.error(err);
              setJudgeImportStatus('Error importing judges. Check console.');
          }
      };
      reader.readAsText(csvJudgeFile);
  };

  const exportScoresPDF = () => {
    // Legacy export or simplified one. The new ones are in Results tab.
    // Let's update this to include detailed scores as requested.
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text('Results Report', 14, 22);
    
    const tableData = scores.map(score => {
      const student = students.find(s => s.id === score.studentId);
      const team = teams.find(t => t.id === student?.teamId);
      const judge = judges.find(j => j.id === score.judgeId);
      const round = rounds.find(r => r.id === score.roundId);
      
      let breakdown = '';
      if(score.criteriaScores) {
          breakdown = Object.entries(score.criteriaScores)
            .map(([k,v]) => `${k.charAt(0)}:${v}`)
            .join(', ');
      }

      return [
        greekToLatin(student?.name || '-'),
        greekToLatin(team?.name || '-'),
        greekToLatin(judge?.name || '-'),
        greekToLatin(round?.name || '-'),
        score.scoreValue,
        breakdown
      ];
    });

    // @ts-ignore
    autoTable(doc, {
      head: [['Student', 'Team', 'Judge', 'Round', 'Score', 'Details']],
      body: tableData,
      startY: 30,
    });

    doc.save('debate-scores-raw.pdf');
  };

  const exportTableToPDF = async (elementId, filename, title) => {
      const element = document.getElementById(elementId);
      if (!element) {
          console.error(`Element ${elementId} not found`);
          return;
      }

      try {
          // Create a clone to render full width without scrollbars
          const clone = element.cloneNode(true);
          
          // Add title to the clone so it supports Greek via HTML rendering
          const titleDiv = document.createElement('div');
          titleDiv.innerText = title;
          titleDiv.style.fontSize = '24px';
          titleDiv.style.fontWeight = 'bold';
          titleDiv.style.marginBottom = '20px';
          titleDiv.style.textAlign = 'center';
          titleDiv.style.fontFamily = 'Arial, sans-serif'; // Ensure standard font
          clone.insertBefore(titleDiv, clone.firstChild);

          // Style clone for capturing
          clone.style.position = 'fixed'; // Use fixed to ensure it renders on screen but hidden
          clone.style.left = '-10000px';
          clone.style.top = '0';
          clone.style.width = '1200px'; // Set a fixed large width to ensure columns don't wrap/cut
          clone.style.backgroundColor = 'white';
          clone.style.padding = '40px';
          clone.style.zIndex = '-1000';
          
          // Ensure table fits
          const table = clone.querySelector('table');
          if (table) {
              table.style.width = '100%';
          }

          document.body.appendChild(clone);

          // Wait a tick for rendering
          await new Promise(resolve => setTimeout(resolve, 100));

          const canvas = await html2canvas(clone, {
              scale: 2, // Higher quality
              useCORS: true,
              logging: false,
              windowWidth: 1400 // Simulate wide window
          });
          
          document.body.removeChild(clone);

          const imgData = canvas.toDataURL('image/png');
          
          const pdf = new jsPDF({
              orientation: 'landscape',
              unit: 'mm',
              format: 'a4'
          });
          
          const imgProps = pdf.getImageProperties(imgData);
          const pdfWidth = pdf.internal.pageSize.getWidth();
          const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;
          
          // If height is taller than page, we scale down or just let it be (single page summary usually fits)
          // For better fit, we can check height constraint
          const pageHeight = pdf.internal.pageSize.getHeight();
          let finalHeight = pdfHeight;
          let finalWidth = pdfWidth;
          
          if (pdfHeight > pageHeight) {
              // Scale to fit height
              const ratio = pageHeight / pdfHeight;
              finalHeight = pageHeight - 20; // margins
              finalWidth = pdfWidth * ratio;
          }

          pdf.addImage(imgData, 'PNG', 10, 10, finalWidth - 20, finalHeight);
          pdf.save(filename + '.pdf');
      } catch (err) {
          console.error("PDF Export Error:", err);
          alert("Error exporting PDF");
      }
  };

  const ditoiCompletedWithoutWinner = () => {
    if (!isDitoi) return [];
    return matches.filter(m => {
      const round = rounds.find(r => r.id === m.roundId);
      if (!round?.completed) return false;
      if (!m.team1Id || !m.team2Id) return false;
      return !m.winnerTeamId;
    });
  };

  const handleGeneratePairings = async () => {
    if (!selectedRoundForPairing) return;
    
    const roundIndex = rounds.findIndex(r => r.id === selectedRoundForPairing);
    const roundNum = roundIndex + 1;
    
    if (roundNum > 3) {
        alert('Η αυτόματη κλήρωση υποστηρίζεται μόνο για τους 3 πρώτους γύρους προς το παρόν.');
        return;
    }

    if (roundNum > 1) {
        const pending = ditoiCompletedWithoutWinner();
        if (pending.length > 0) {
            alert(`Δεν μπορεί να γίνει κλήρωση. ${pending.length} ολοκληρωμένοι αγώνες δεν έχουν νικήτρια ομάδα. Ορίστε Νίκη σε κάθε αγώνα.`);
            return;
        }
    }

    if (confirm(`ΠΡΟΣΟΧΗ: Η δημιουργία νέων ζευγαριών για ${selectedCategoryForPairing === 'junior' ? 'Γυμνάσιο' : 'Λύκειο'} θα αντικαταστήσει τα υπάρχοντα ζευγάρια ΑΥΤΗΣ της κατηγορίας για αυτόν τον γύρο. Συνέχεια;`)) {
        const newMatches = await generatePairings(roundNum, selectedCategoryForPairing, autoAssignJudges);
        savePairings(newMatches, selectedRoundForPairing, selectedCategoryForPairing);
    }
  };

  const addStandardGreekCriteria = () => {
    setNewRoundCriteria([
      { name: 'Μ (Μεθοδολογία)', max: 10 },
      { name: 'Ε (Επιχειρηματολογία)', max: 10 },
      { name: 'Δ (Δομή)', max: 10 },
      { name: 'Ο (Ομαδικότητα)', max: 10 },
      { name: 'Υ (Ύφος)', max: 10 },
      { name: 'Σ (Συμμετοχή)', max: 10 },
      { name: 'Α (Αντίλογος)', max: 10 }
    ]);
  };

  const addProtreptikoiCriteria = () => {
    setNewRoundCriteria([
      { name: 'Περιεχόμενο', max: 10 },
      { name: 'Δομή - Οργάνωση', max: 10 },
      { name: 'Παρουσία Ομιλητή', max: 10 }
    ]);
  };

  const renderSchools = () => (
    <div className="space-y-4">
      {/* CSV Import Section */}
      <div className="bg-gray-50 dark:bg-gray-700/50 p-4 rounded border dark:border-gray-600 mb-6">
          <h3 className="font-bold text-lg mb-2 dark:text-white flex items-center gap-2">
              <Upload className="w-5 h-5" /> Μαζική Εισαγωγή Δεδομένων
          </h3>
          <div className="flex flex-col md:flex-row gap-4 items-end">
              <div className="flex-1">
                  <label className="block text-sm font-medium mb-1 dark:text-gray-300">Αρχείο CSV</label>
                  <input 
                      type="file" 
                      accept=".csv"
                      onChange={handleCsvUpload}
                      className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                  />
                  <p className="text-xs text-gray-500 mt-1">Format: ΛΙΣΤΑ ΣΥΜΜΕΤΕΧΟΝΤΩΝ 2026 ή ID, Επώνυμο, Όνομα, Σχολείο</p>
              </div>
              <div>
                  <label className="block text-sm font-medium mb-1 dark:text-gray-300">Κατηγορία</label>
                  <select 
                      value={importCategory}
                      onChange={e => setImportCategory(e.target.value)}
                      className="border p-2 rounded dark:bg-gray-600 dark:border-gray-500 dark:text-white"
                  >
                      {(currentCompetition?.level !== 'lykeio') && <option value="junior">Γυμνάσιο (Junior)</option>}
                      {(currentCompetition?.level !== 'gymnasio') && <option value="senior">Λύκειο (Senior)</option>}
                  </select>
              </div>
              <button 
                  onClick={processCsvImport}
                  disabled={!csvFile}
                  className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed h-[42px]"
              >
                  Εισαγωγή
              </button>
          </div>
          {importStatus && <p className="text-sm mt-2 font-bold text-blue-600 dark:text-blue-400">{importStatus}</p>}
      </div>

      <div className="flex gap-2">
        <input 
          value={newSchoolName}
          onChange={e => setNewSchoolName(e.target.value)}
          placeholder="Όνομα Σχολείου"
          className="border p-2 rounded flex-1 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
        />
        <button 
          onClick={() => { if(newSchoolName) { addSchool(newSchoolName); setNewSchoolName(''); } }}
          className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
        >
          Προσθήκη
        </button>
      </div>
      <ul className="space-y-2">
        {schools.map(s => (
          <li key={s.id} className="flex justify-between items-center bg-white dark:bg-gray-700 p-3 rounded shadow-sm border dark:border-gray-600">
            <span className="dark:text-white">{s.name}</span>
            <button onClick={() => removeSchool(s.id)} className="text-red-500 hover:text-red-700 dark:hover:text-red-400">Διαγραφή</button>
          </li>
        ))}
      </ul>
    </div>
  );

  const renderClasses = () => (
    <div className="space-y-4">
      <div className="flex gap-2">
        <input 
          value={newClassName}
          onChange={e => setNewClassName(e.target.value)}
          placeholder="Όνομα Αίθουσας / Δωματίου"
          className="border p-2 rounded flex-1 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
        />
        <button 
          onClick={() => { if(newClassName) { addClass(newClassName); setNewClassName(''); } }}
          className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
        >
          Προσθήκη
        </button>
      </div>
      <ul className="space-y-2">
        {classes.map(c => (
          <li key={c.id} className="flex justify-between items-center bg-white dark:bg-gray-700 p-3 rounded shadow-sm border dark:border-gray-600">
            <span className="dark:text-white">{c.name}</span>
            <button onClick={() => removeClass(c.id)} className="text-red-500 hover:text-red-700 dark:hover:text-red-400">Διαγραφή</button>
          </li>
        ))}
      </ul>
    </div>
  );

  const renderTeams = () => (
    <div className="space-y-4">
      {/* Eikonikes: simplified form – ψευδώνυμο (όνομα) μόνο, χωρίς σχολείο */}
      {isEikonikes && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 p-4 bg-gray-50 dark:bg-gray-700/50 rounded border dark:border-gray-600">
          <h3 className="md:col-span-2 font-bold text-lg mb-2 dark:text-white">Προσθήκη Ομάδας (ψευδώνυμο)</h3>
          <input 
            value={newTeam.name}
            onChange={e => setNewTeam({...newTeam, name: e.target.value})}
            placeholder="Ψευδώνυμο Ομάδας"
            className="border p-2 rounded dark:bg-gray-700 dark:border-gray-600 dark:text-white"
          />
          <select 
            value={newTeam.category || 'junior'}
            onChange={e => setNewTeam({...newTeam, category: e.target.value})}
            className="border p-2 rounded dark:bg-gray-700 dark:border-gray-600 dark:text-white"
          >
            {(currentCompetition?.level !== 'lykeio') && <option value="junior">Γυμνάσιο</option>}
            {(currentCompetition?.level !== 'gymnasio') && <option value="senior">Λύκειο</option>}
          </select>
          <button 
            onClick={() => { 
              try {
                if (newTeam.name?.trim()) { 
                  addTeam({ ...newTeam, type: 'discreet', schoolId: null }); 
                  setNewTeam({ name: '', schoolId: '', type: 'school', category: 'junior' }); 
                } else {
                  alert('Εισάγετε ψευδώνυμο ομάδας.');
                }
              } catch (err) {
                alert(err.message);
              }
            }}
            className="bg-blue-600 text-white px-4 py-2 rounded md:col-span-2 hover:bg-blue-700 mt-2"
          >
            Δημιουργία Ομάδας
          </button>
        </div>
      )}
      {currentCompetition?.type !== 'protreptikoi' && !isEikonikes && (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 p-4 bg-gray-50 dark:bg-gray-700/50 rounded border dark:border-gray-600">
        <h3 className="md:col-span-2 font-bold text-lg mb-2 dark:text-white">Προσθήκη Ομάδας</h3>
        
        <input 
          value={newTeam.name}
          onChange={e => setNewTeam({...newTeam, name: e.target.value})}
          placeholder="Όνομα Ομάδας"
          className="border p-2 rounded dark:bg-gray-700 dark:border-gray-600 dark:text-white"
        />
        
        <select 
          value={newTeam.type}
          onChange={e => setNewTeam({...newTeam, type: e.target.value, schoolId: e.target.value === 'mixed' ? '' : newTeam.schoolId})}
          className="border p-2 rounded dark:bg-gray-700 dark:border-gray-600 dark:text-white"
        >
          <option value="school">Σχολική Ομάδα</option>
          <option value="mixed">Μικτή Ομάδα</option>
        </select>

        <select 
          value={newTeam.category || 'junior'}
          onChange={e => setNewTeam({...newTeam, category: e.target.value})}
          className="border p-2 rounded dark:bg-gray-700 dark:border-gray-600 dark:text-white"
        >
          {(currentCompetition?.level !== 'lykeio') && <option value="junior">Γυμνάσιο (Junior High)</option>}
          {(currentCompetition?.level !== 'gymnasio') && <option value="senior">Λύκειο (Senior High)</option>}
        </select>

        {newTeam.type === 'school' && (
          <select 
            value={newTeam.schoolId}
            onChange={e => setNewTeam({...newTeam, schoolId: e.target.value})}
            className="border p-2 rounded dark:bg-gray-700 dark:border-gray-600 dark:text-white"
          >
            <option value="">Επιλογή Σχολείου</option>
            {schools.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        )}

        <button 
          onClick={() => { 
            try {
              if(newTeam.name && (newTeam.type === 'mixed' || newTeam.schoolId)) { 
                addTeam(newTeam); 
                setNewTeam({ name: '', schoolId: '', type: 'school', category: 'junior' }); 
              }
            } catch (err) {
              alert(err.message);
            }
          }}
          className="bg-blue-600 text-white px-4 py-2 rounded md:col-span-2 hover:bg-blue-700 mt-2"
        >
          Δημιουργία Ομάδας
        </button>
      </div>
      )}

      {currentCompetition?.type === 'protreptikoi' && (
          <div className="bg-yellow-50 dark:bg-yellow-900/20 p-4 rounded border dark:border-yellow-700 mb-4">
              <p className="text-sm font-bold text-yellow-800 dark:text-yellow-200">
                  ⚠️ Λειτουργία Προτρεπτικού: Οι ομάδες δημιουργούνται αυτόματα για κάθε μαθητή.
                  Χρησιμοποιήστε την καρτέλα "Μαθητές" ή την Εισαγωγή CSV.
              </p>
          </div>
      )}

      <ul className="space-y-2">
        {teams.map(t => (
          <li key={t.id} className="flex justify-between items-center bg-white dark:bg-gray-700 p-3 rounded shadow-sm border dark:border-gray-600">
            <div>
              {currentCompetition?.type === 'protreptikoi' ? (
                  // Protreptikoi Display
                  <div className="flex items-center gap-2">
                       {(() => {
                           const student = students.find(s => s.teamId === t.id);
                           const school = schools.find(s => s.id === t.schoolId);
                           return (
                               <>
                                <span className="font-semibold dark:text-white">{student ? student.name : 'Άγνωστος Μαθητής'}</span>
                                {school && <span className="text-gray-400 dark:text-gray-500 text-sm">({school.name})</span>}
                                <span className={`text-xs ml-2 px-2 py-0.5 rounded text-white ${t.category === 'senior' ? 'bg-purple-500' : 'bg-green-500'}`}>
                                    {t.category === 'senior' ? 'Λύκειο' : 'Γυμνάσιο'}
                                </span>
                               </>
                           );
                       })()}
                  </div>
              ) : (
                  // Standard Display (ditoi) or Eikonikes (διακριτές)
                  <>
                    <span className="font-semibold dark:text-white">{t.name}</span>
                    {!isEikonikes && (
                      <span className="text-xs ml-2 px-2 py-0.5 rounded bg-gray-100 dark:bg-gray-600 text-gray-600 dark:text-gray-300">
                          {t.type === 'mixed' ? 'Μικτή' : schools.find(s => s.id === t.schoolId)?.name}
                      </span>
                    )}
                    <span className={`text-xs ml-2 px-2 py-0.5 rounded text-white ${t.category === 'senior' ? 'bg-purple-500' : 'bg-green-500'}`}>
                        {t.category === 'senior' ? 'Λύκειο' : 'Γυμνάσιο'}
                    </span>
                  </>
              )}
            </div>
            {currentCompetition?.type !== 'protreptikoi' && (
                <button onClick={() => removeTeam(t.id)} className="text-red-500 hover:text-red-700 dark:hover:text-red-400">Διαγραφή</button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );

  const renderStudents = () => (
    <div className="space-y-4">
      {/* CSV Import - visible for all (eikonikes has no Schools tab) */}
      <div className="bg-gray-50 dark:bg-gray-700/50 p-4 rounded border dark:border-gray-600 mb-6">
          <h3 className="font-bold text-lg mb-2 dark:text-white flex items-center gap-2">
              <Upload className="w-5 h-5" /> Μαζική Εισαγωγή Μαθητών
          </h3>
          <div className="flex flex-col md:flex-row gap-4 items-end">
              <div className="flex-1">
                  <label className="block text-sm font-medium mb-1 dark:text-gray-300">Αρχείο CSV</label>
                  <input 
                      type="file" 
                      accept=".csv"
                      onChange={handleCsvUpload}
                      className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                  />
                  <p className="text-xs text-gray-500 mt-1">Format: ΛΙΣΤΑ ΣΥΜΜΕΤΕΧΟΝΤΩΝ 2026 ή ID, Επώνυμο, Όνομα, Σχολείο</p>
              </div>
              <div>
                  <label className="block text-sm font-medium mb-1 dark:text-gray-300">Κατηγορία</label>
                  <select 
                      value={importCategory}
                      onChange={e => setImportCategory(e.target.value)}
                      className="border p-2 rounded dark:bg-gray-600 dark:border-gray-500 dark:text-white"
                  >
                      {(currentCompetition?.level !== 'lykeio') && <option value="junior">Γυμνάσιο (Junior)</option>}
                      {(currentCompetition?.level !== 'gymnasio') && <option value="senior">Λύκειο (Senior)</option>}
                  </select>
              </div>
              <button 
                  onClick={processCsvImport}
                  disabled={!csvFile}
                  className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed h-[42px]"
              >
                  Εισαγωγή
              </button>
          </div>
          {importStatus && <p className="text-sm mt-2 font-bold text-blue-600 dark:text-blue-400">{importStatus}</p>}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
        <input 
          value={newStudent.name}
          onChange={e => setNewStudent({...newStudent, name: e.target.value})}
          placeholder="Όνομα Μαθητή"
          className="border p-2 rounded dark:bg-gray-700 dark:border-gray-600 dark:text-white"
        />
        {currentCompetition?.type !== 'protreptikoi' ? (
        <select 
          value={newStudent.teamId}
          onChange={e => setNewStudent({...newStudent, teamId: e.target.value})}
          className="border p-2 rounded dark:bg-gray-700 dark:border-gray-600 dark:text-white"
        >
          <option value="">Επιλογή Ομάδας</option>
          {teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        ) : (
            <select 
                onChange={e => {
                    // When selecting a school in Protreptikoi manual add, we need to defer team creation or handle it.
                    // For simplicity, let's assume manual add in Protreptikoi requires a School selection, 
                    // and we auto-create the team on submit.
                    // But `addStudent` expects a teamId.
                    // We might need to change `addStudent` behavior or `onClick` handler.
                    setNewStudent({ ...newStudent, tempSchoolId: e.target.value });
                }}
                value={newStudent.tempSchoolId || ''}
                className="border p-2 rounded dark:bg-gray-700 dark:border-gray-600 dark:text-white"
            >
                <option value="">Επιλογή Σχολείου</option>
                {schools.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
        )}
        <button 
          onClick={async () => { 
            if (currentCompetition?.type === 'protreptikoi') {
                if (newStudent.name && newStudent.tempSchoolId) {
                    // Create Team first
                    const teamId = 'tm_' + Date.now().toString();
                    // Determine category
                    const category = currentCompetition.level === 'lykeio' ? 'senior' : 'junior';
                    await addTeam({ 
                        id: teamId, 
                        name: newStudent.name, 
                        type: 'individual', 
                        schoolId: newStudent.tempSchoolId, 
                        category 
                    });
                    
                    addStudent({ name: newStudent.name, teamId });
                    setNewStudent({ name: '', teamId: '', tempSchoolId: '' });
                }
            } else {
                if(newStudent.name && newStudent.teamId) { 
                  addStudent(newStudent); 
                  setNewStudent({ name: '', teamId: '' }); 
                } 
            }
          }}
          className="bg-blue-600 text-white px-4 py-2 rounded md:col-span-2 hover:bg-blue-700"
        >
          Προσθήκη Μαθητή
        </button>
      </div>
      <ul className="space-y-2">
        {students.map(s => {
          const team = teams.find(t => t.id === s.teamId);
          const isEditing = editingStudentId === s.id;
          
          return (
            <li key={s.id} className="flex justify-between items-center bg-white dark:bg-gray-700 p-3 rounded shadow-sm border dark:border-gray-600">
              <div className="flex-1">
                {isEditing ? (
                     <div className="flex flex-wrap gap-2 mt-1">
                         <input
                            value={editedStudentName}
                            onChange={e => setEditedStudentName(e.target.value)}
                            placeholder="Όνομα Μαθητή"
                            className="text-sm border p-1 rounded dark:bg-gray-600 dark:border-gray-500 dark:text-white flex-1 min-w-[120px]"
                         />
                         <select 
                            value={editedStudentTeamId}
                            onChange={e => setEditedStudentTeamId(e.target.value)}
                            className="text-sm border p-1 rounded dark:bg-gray-600 dark:border-gray-500 dark:text-white"
                         >
                            <option value="">Επιλογή Ομάδας...</option>
                            {teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                         </select>
                         <button 
                            onClick={() => {
                                const updates = {};
                                if (editedStudentName.trim()) updates.name = editedStudentName.trim();
                                if (editedStudentTeamId) updates.teamId = editedStudentTeamId;
                                if (Object.keys(updates).length > 0) {
                                    updateStudent(s.id, updates);
                                }
                                setEditingStudentId(null);
                            }}
                            className="bg-green-600 text-white px-2 py-0.5 rounded text-xs"
                         >
                            OK
                         </button>
                         <button 
                            onClick={() => setEditingStudentId(null)}
                            className="bg-gray-400 text-white px-2 py-0.5 rounded text-xs"
                         >
                            X
                         </button>
                     </div>
                ) : (
                    <>
                      <span className="font-semibold dark:text-white">{s.name}</span>
                      <span className="text-sm text-gray-500 dark:text-gray-300 ml-2 group relative">
                        ({team?.name})
                        <button 
                          onClick={() => { setEditingStudentId(s.id); setEditedStudentTeamId(s.teamId); setEditedStudentName(s.name); }}
                          className="ml-2 text-blue-500 hover:text-blue-700 text-xs opacity-0 group-hover:opacity-100 transition-opacity"
                          title="Επεξεργασία"
                        >
                            <Edit2 className="w-3 h-3 inline" />
                        </button>
                      </span>
                    </>
                )}
              </div>
              <button onClick={() => removeStudent(s.id)} className="text-red-500 hover:text-red-700 dark:hover:text-red-400">Διαγραφή</button>
            </li>
          );
        })}
      </ul>
    </div>
  );

  const renderJudges = () => (
    <div className="space-y-4">
      {/* CSV Import Section for Judges */}
      <div className="bg-gray-50 dark:bg-gray-700/50 p-4 rounded border dark:border-gray-600 mb-6">
          <div className="flex justify-between items-center mb-2">
            <h3 className="font-bold text-lg dark:text-white flex items-center gap-2">
                <Upload className="w-5 h-5" /> Μαζική Εισαγωγή Κριτών
            </h3>
            <button 
                onClick={() => exportJudgesToExcel(judges, schools, classes)}
                className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 flex items-center gap-2"
            >
                <FileDown className="w-4 h-4" /> Εξαγωγή Excel (PINs)
            </button>
          </div>
          <div className="flex flex-col md:flex-row gap-4 items-end">
              <div className="flex-1">
                  <label className="block text-sm font-medium mb-1 dark:text-gray-300">Αρχείο CSV</label>
                  <input 
                      type="file" 
                      accept=".csv"
                      onChange={handleJudgeCsvUpload}
                      className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                  />
                  <p className="text-xs text-gray-500 mt-1">Format: ΛΙΣΤΑ ΚΡΙΤΩΝ 2026 ή Index, Σχολείο, Όνομα 1, Επώνυμο 1, ...</p>
              </div>
              <button 
                  onClick={processJudgeCsvImport}
                  disabled={!csvJudgeFile}
                  className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed h-[42px]"
              >
                  Εισαγωγή
              </button>
          </div>
          {judgeImportStatus && <p className="text-sm mt-2 font-bold text-blue-600 dark:text-blue-400">{judgeImportStatus}</p>}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
        <input 
          value={newJudge.name}
          onChange={e => setNewJudge({...newJudge, name: e.target.value})}
          placeholder="Όνομα Κριτή"
          className="border p-2 rounded dark:bg-gray-700 dark:border-gray-600 dark:text-white"
        />
        <input 
          value={newJudge.pin}
          onChange={e => setNewJudge({...newJudge, pin: e.target.value})}
          placeholder="PIN (Κωδικός)"
          className="border p-2 rounded dark:bg-gray-700 dark:border-gray-600 dark:text-white"
        />
        <select 
          value={newJudge.assignedClassId}
          onChange={e => setNewJudge({...newJudge, assignedClassId: e.target.value})}
          className="border p-2 rounded dark:bg-gray-700 dark:border-gray-600 dark:text-white"
        >
          <option value="">Ανάθεση σε Δωμάτιο (Προεπιλογή)</option>
          {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select 
          value={newJudge.schoolId}
          onChange={e => setNewJudge({...newJudge, schoolId: e.target.value})}
          className="border p-2 rounded dark:bg-gray-700 dark:border-gray-600 dark:text-white"
        >
          <option value="">Σχολείο Κριτή (για αποφυγή σύγκρουσης)</option>
          {schools.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        
        <div className="flex items-center gap-2 md:col-span-2 p-1">
             <input 
                type="checkbox"
                checked={newJudge.isChairman}
                onChange={e => setNewJudge({...newJudge, isChairman: e.target.checked})}
                className="w-4 h-4"
            />
            <span className="dark:text-white text-sm">Ορισμός ως Chairman (Head Judge)</span>
        </div>

        <button 
          onClick={() => { 
            if(newJudge.name) { 
              const pinToUse = newJudge.pin.trim() || Math.floor(100000 + Math.random() * 900000).toString();
              addJudge({ ...newJudge, pin: pinToUse }); 
              setNewJudge({ name: '', pin: '', assignedClassId: '', schoolId: '', isChairman: false }); 
            } 
          }}
          className="bg-blue-600 text-white px-4 py-2 rounded md:col-span-2 hover:bg-blue-700"
        >
          Προσθήκη Κριτή
        </button>
      </div>
      <ul className="space-y-2">
        {judges.map(j => {
            const judgeSchool = schools.find(s => s.id === j.schoolId);
            return (
          <li key={j.id} className="flex justify-between items-center bg-white dark:bg-gray-700 p-3 rounded shadow-sm border dark:border-gray-600">
            <div>
              <span className="font-semibold dark:text-white">{j.name}</span>
              <button 
                  onClick={() => {
                      const newStatus = !(j.isChairman === 1 || j.isChairman === true);
                      // Optimistic UI update via context function
                      // We need to implement updateJudge in context or call API directly here.
                      // I added updateJudge to context in previous step.
                      updateJudge(j.id, { isChairman: newStatus });
                  }}
                  className={`ml-2 text-xs px-2 py-0.5 rounded border cursor-pointer select-none ${
                      j.isChairman === 1 || j.isChairman === true 
                      ? 'bg-yellow-100 text-yellow-800 border-yellow-200 hover:bg-yellow-200' 
                      : 'bg-gray-100 text-gray-500 border-gray-200 hover:bg-gray-200'
                  }`}
                  title="Click to toggle Chairman status"
              >
                  {j.isChairman === 1 || j.isChairman === true ? 'Chairman' : 'Set Chairman'}
              </button>
              <span className="text-sm text-gray-500 dark:text-gray-300 ml-2">
                PIN: {j.pin} | Room: {classes.find(c => c.id === j.assignedClassId)?.name || '-'} | School: {judgeSchool?.name || '-'}
              </span>
            </div>
            <button onClick={() => removeJudge(j.id)} className="text-red-500 hover:text-red-700 dark:hover:text-red-400">Διαγραφή</button>
          </li>
        )})}
      </ul>
    </div>
  );

  const renderRounds = () => (
    <div className="space-y-4">
      <div className="flex gap-2 flex-col md:flex-row">
        <select 
          value={newRound.name}
          onChange={e => setNewRound({...newRound, name: e.target.value})}
          className="border p-2 rounded w-full md:w-1/4 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
        >
            <option value="">Επιλογή Γύρου</option>
            <option value="Round 1">Round 1</option>
            <option value="Round 2">Round 2</option>
            <option value="Round 3">Round 3</option>
            <option value="Round 4">Round 4</option>
        </select>
        {/* Topic selection removed as per request */}
      </div>

      <div className="p-4 bg-gray-50 dark:bg-gray-700/50 rounded border dark:border-gray-600">
        <div className="flex justify-between items-center mb-2">
            <h4 className="font-bold text-sm dark:text-white">Κριτήρια Βαθμολόγησης</h4>
            <div>
            <button 
                onClick={addStandardGreekCriteria}
                className="text-xs bg-purple-100 text-purple-700 px-2 py-1 rounded hover:bg-purple-200 dark:bg-purple-900/50 dark:text-purple-300 dark:hover:bg-purple-900"
            >
                Προσθήκη Πρότυπων (Μ, Ε, Δ, Ο, Υ, Σ, Α)
            </button>
            <button 
                onClick={addProtreptikoiCriteria}
                className="text-xs bg-teal-100 text-teal-700 px-2 py-1 rounded hover:bg-teal-200 dark:bg-teal-900/50 dark:text-teal-300 dark:hover:bg-teal-900 ml-2"
            >
                Προσθήκη Προτρεπτικού
            </button>
            </div>
        </div>
        <div className="flex gap-2 mb-2">
            <input 
                value={currentCriterionName}
                onChange={e => setCurrentCriterionName(e.target.value)}
                placeholder="Όνομα Κριτηρίου (π.χ. Ομιλία)"
                className="border p-2 rounded flex-1 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
            />
            <input 
                type="number"
                value={currentCriterionMax}
                onChange={e => setCurrentCriterionMax(e.target.value)}
                placeholder="Max"
                className="border p-2 rounded w-20 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
            />
            <button 
                onClick={() => {
                    if(currentCriterionName) {
                        setNewRoundCriteria([...newRoundCriteria, { name: currentCriterionName, max: parseFloat(currentCriterionMax) || 10 }]);
                        setCurrentCriterionName('');
                        setCurrentCriterionMax('10');
                    }
                }}
                className="bg-gray-200 text-gray-800 px-3 py-1 rounded hover:bg-gray-300 dark:bg-gray-600 dark:text-white dark:hover:bg-gray-500"
            >
                +
            </button>
        </div>
        <div className="flex flex-wrap gap-2">
            {newRoundCriteria.map((c, idx) => (
                <span key={idx} className="bg-blue-100 text-blue-800 px-2 py-1 rounded text-sm flex items-center gap-1 dark:bg-blue-900 dark:text-blue-200">
                    {c.name} ({c.max})
                    <button onClick={() => setNewRoundCriteria(newRoundCriteria.filter((_, i) => i !== idx))} className="hover:text-red-500">×</button>
                </span>
            ))}
            {newRoundCriteria.length === 0 && <span className="text-xs text-gray-400 italic">Αν δεν οριστούν κριτήρια, θα χρησιμοποιηθεί η συνολική βαθμολογία (0-10).</span>}
        </div>
      </div>

      <button 
          onClick={() => { 
            if(newRound.name) {
              const criteria = (isDitoi && newRoundCriteria.length === 0) ? ditoiCriteria : newRoundCriteria;
              addRound({ ...newRound, topic: '', criteria }); 
              setNewRound({ name: '', topic: '' }); 
              setNewRoundCriteria(isDitoi ? ditoiCriteria : []);
            } 
          }}
          className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 w-full md:w-auto"
        >
          Προσθήκη Γύρου
        </button>
      <ul className="space-y-2">
        {rounds.map(r => (
          <li key={r.id} className="bg-white dark:bg-gray-700 p-3 rounded shadow-sm border dark:border-gray-600 dark:text-white flex justify-between items-start">
            <div>
                <div className="font-bold">{r.name}</div>
                <div className="text-gray-600 dark:text-gray-300">{r.topic}</div>
                {r.criteria && r.criteria.length > 0 && (
                    <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                        Κριτήρια: {r.criteria.map(c => `${c.name} (${c.max})`).join(', ')}
                    </div>
                )}
            </div>
            <button 
                onClick={() => { if(confirm('Είστε σίγουροι; Η διαγραφή γύρου μπορεί να επηρεάσει αγώνες και βαθμολογίες.')) removeRound(r.id); }} 
                className="text-red-500 hover:text-red-700 dark:hover:text-red-400 p-1"
                title="Διαγραφή Γύρου"
            >
                <Trash2 className="w-5 h-5" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );

  const renderResults = () => {
    const roundsToInclude = selectedRoundForResultsView && selectedRoundForResultsView !== 'all'
        ? [selectedRoundForResultsView]
        : rounds.map(r => r.id);

    // 1. Calculate Team Standings
    const teamStats = teams.map(t => ({
        ...t,
        wins: 0,
        points: 0,
        // For Protreptikoi, we map team to student name for display
        displayName: currentCompetition?.type === 'protreptikoi' 
            ? students.find(s => s.teamId === t.id)?.name || t.name 
            : t.name
    }));

    matches.forEach(m => {
        if (!m.roundId) return; // Skip if no round?
        if (!roundsToInclude.includes(m.roundId)) return; // Filter by selected round(s)
        
        // Check if round is completed
        const round = rounds.find(r => r.id === m.roundId);
        if (!round || !round.completed) return;
        
        const s1 = getTeamScoreForRound(m.team1Id, m.roundId);
        const s2 = m.team2Id ? getTeamScoreForRound(m.team2Id, m.roundId) : 0;

        if (m.team1Id && m.team2Id) {
            const t1 = teamStats.find(t => t.id === m.team1Id);
            const t2 = teamStats.find(t => t.id === m.team2Id);

            if(t1) t1.points += s1;
            if(t2) t2.points += s2;

            if (isDitoi) {
              if (m.winnerTeamId === m.team1Id) { if(t1) t1.wins += 1; }
              else if (m.winnerTeamId === m.team2Id) { if(t2) t2.wins += 1; }
              else if (s1 > s2) { if(t1) t1.wins += 1; }
              else if (s2 > s1) { if(t2) t2.wins += 1; }
            } else if (m.winnerTeamId || m.isDraw) {
              if (m.isDraw) { if(t1) t1.wins += 0.5; if(t2) t2.wins += 0.5; }
              else if (m.winnerTeamId === m.team1Id) { if(t1) t1.wins += 1; }
              else if (m.winnerTeamId === m.team2Id) { if(t2) t2.wins += 1; }
            } else {
              if (s1 > s2) { if(t1) t1.wins += 1; }
              else if (s2 > s1) { if(t2) t2.wins += 1; }
              else { if(t1) t1.wins += 0.5; if(t2) t2.wins += 0.5; }
            }
        } else if (m.team1Id && !m.team2Id) {
            // Bye
             const t1 = teamStats.find(t => t.id === m.team1Id);
             if(t1) { t1.wins += 1; t1.points += 50; } // Assuming 50 pts for bye
        }
    });

    const juniorStandings = teamStats.filter(t => t.category === 'junior').sort((a, b) => b.wins - a.wins || b.points - a.points);
    const seniorStandings = teamStats.filter(t => t.category === 'senior').sort((a, b) => b.wins - a.wins || b.points - a.points);

    // 2. Calculate Speaker Standings (sum from all judges per round, then across selected round(s))
    // M.O. is that total divided by the judges whose ballots were included (one role per round).
    const judgesInSpeakerTotal = (studentId) => {
        let count = 0;
        roundsToInclude.forEach(rId => {
            const studentScores = scores.filter(sc => sc.studentId === studentId && sc.roundId === rId);
            const byRole = {};
            studentScores.forEach(sc => {
                const role = sc.speakerRole || '1';
                if (!byRole[role]) byRole[role] = [];
                byRole[role].push(sc);
            });
            const roleLists = Object.values(byRole);
            if (roleLists.length === 0) return;
            const best = roleLists.reduce((bestList, list) => {
                const sum = list.reduce((a, sc) => a + (sc.scoreValue || 0), 0);
                const bestSum = bestList.reduce((a, sc) => a + (sc.scoreValue || 0), 0);
                return sum > bestSum ? list : bestList;
            });
            const judges = new Set(best.map(sc => sc.judgeId).filter(Boolean));
            count += judges.size || best.length;
        });
        return count;
    };
    const speakerStats = students.map(s => {
        const totalScore = roundsToInclude.reduce((sum, rId) => sum + getSpeakerScoreForRound(s.id, rId), 0);
        const judgeCount = judgesInSpeakerTotal(s.id);
        const avgScore = judgeCount > 0 ? (totalScore / judgeCount) : 0;
        const team = teams.find(t => t.id === s.teamId);
        
        return {
            ...s,
            teamName: team?.name,
            category: team?.category,
            totalScore, // Added Total Score
            avgScore
        };
    });

    const juniorSpeakers = speakerStats.filter(s => s.category === 'junior').sort((a, b) => b.totalScore - a.totalScore || b.avgScore - a.avgScore);
    const seniorSpeakers = speakerStats.filter(s => s.category === 'senior').sort((a, b) => b.totalScore - a.totalScore || b.avgScore - a.avgScore);

    const roleLabels = isEikonikes
      ? ['1ος δικηγόρος', '1ος μάρτυρας', '2ος μάρτυρας', '3ος μάρτυρας', '2ος δικηγόρος']
      : ['1ος Ομιλητής', '2ος Ομιλητής', '3ος Ομιλητής', '4ος Ομιλητής', '5ος Ομιλητής'];
    const getScoreBreakdown = (studentId) => {
      const studentScores = scores.filter(sc => sc.studentId === studentId);
      if (studentScores.length === 0) return null;
      const byRound = {};
      studentScores.forEach(sc => {
        if (!byRound[sc.roundId]) byRound[sc.roundId] = [];
        byRound[sc.roundId].push(sc);
      });
      return Object.entries(byRound).map(([rId, scs]) => {
        const r = rounds.find(round => round.id === rId);
        return (
          <div key={rId} className="mb-2">
            <div className="font-bold text-amber-300">{r?.name || rId}</div>
            {scs.map((sc, i) => {
              const judge = judges.find(j => j.id === sc.judgeId);
              const role = sc.speakerRole ? roleLabels[parseInt(sc.speakerRole, 10) - 1] || `Θέση ${sc.speakerRole}` : '-';
              return (
                <div key={i} className="text-xs pl-2">
                  {role}: {judge?.name || sc.judgeId} → {sc.scoreValue ?? '-'}
                </div>
              );
            })}
          </div>
        );
      });
    };

    const renderTable = (data, type, tableId) => (
        <div className="overflow-x-auto" id={tableId}>
             <table className="w-full text-sm text-left bg-white dark:bg-gray-800">
                <thead className="text-xs uppercase bg-gray-100 dark:bg-gray-700 dark:text-gray-300">
                    <tr>
                        <th className="px-4 py-2">#</th>
                        <th className="px-4 py-2">{type === 'team' ? (currentCompetition?.type === 'protreptikoi' ? 'Μαθητής' : 'Ομάδα') : 'Μαθητής'}</th>
                        {type === 'speaker' && <th className="px-4 py-2">{currentCompetition?.type === 'protreptikoi' ? 'Σχολείο' : 'Ομάδα'}</th>}
                        <th className="px-4 py-2 text-right">{type === 'team' ? 'Νίκες' : 'M.O. Βαθμών'}</th>
                        {type === 'speaker' && <th className="px-4 py-2 text-right">Σύνολο Πόντων</th>}
                        {type === 'team' && <th className="px-4 py-2 text-right">Πόντοι</th>}
                    </tr>
                </thead>
                <tbody>
                    {data.map((item, idx) => (
                        <tr key={item.id} className={`border-b dark:border-gray-600 ${
                          type === 'team' && idx < 4 ? 'bg-yellow-50 dark:bg-yellow-900/10 font-bold' : 
                          type === 'speaker' && isEikonikes && idx < 10 ? 'bg-yellow-50 dark:bg-yellow-900/10 font-bold' :
                          type === 'speaker' && !isEikonikes && idx < 4 ? 'bg-yellow-50 dark:bg-yellow-900/10 font-bold' : ''
                        }`}>
                            <td className="px-4 py-2">{idx + 1}</td>
                            <td className="px-4 py-2">{item.displayName || item.name}</td>
                            {type === 'speaker' && <td className="px-4 py-2">
                                {currentCompetition?.type === 'protreptikoi' ? (
                                    (() => {
                                        const team = teams.find(t => t.id === item.teamId);
                                        const school = schools.find(s => s.id === team?.schoolId);
                                        return school ? school.name : '-';
                                    })()
                                ) : (
                                    item.teamName
                                )}
                            </td>}
                            <td className="px-4 py-2 text-right">{type === 'team' ? item.wins : item.avgScore.toFixed(2)}</td>
                            {type === 'speaker' && (
                            <td className="px-4 py-2 text-right font-bold text-blue-600 dark:text-blue-400 relative group">
                              <span className="cursor-help underline decoration-dotted decoration-blue-400">{item.totalScore}</span>
                              <div className="absolute right-0 top-full z-50 hidden group-hover:block mt-1 p-3 bg-gray-900 text-white text-xs rounded shadow-xl max-w-sm max-h-64 overflow-auto pointer-events-none">
                                <div className="font-semibold text-gray-200 mb-1">Ανάλυση βαθμολογίας:</div>
                                {getScoreBreakdown(item.id) || 'Δεν υπάρχουν βαθμολογίες'}
                              </div>
                            </td>
                            )}
                            {type === 'team' && <td className="px-4 py-2 text-right">{item.points.toFixed(1)}</td>}
                        </tr>
                    ))}
                </tbody>
             </table>
        </div>
    );

    const roundIdForCount = selectedRoundForScoreCount || rounds[0]?.id;
    const roundMatchesForCount = matches.filter(m => m.roundId === roundIdForCount);
    const speakerCountForExpected = isEikonikes ? 5 : 3;
    let expectedScores = 0;
    roundMatchesForCount.forEach(m => {
        const positionsTeam1 = Math.min(speakerCountForExpected, students.filter(s => s.teamId === m.team1Id).length);
        const positionsTeam2 = m.team2Id ? Math.min(speakerCountForExpected, students.filter(s => s.teamId === m.team2Id).length) : 0;
        const judgeCount = [m.judgeId, m.judgeId2, m.judgeId3, m.judgeId4].filter(Boolean).length;
        expectedScores += (positionsTeam1 + positionsTeam2) * Math.max(1, judgeCount);
    });
    const receivedScores = scores.filter(s => s.roundId === roundIdForCount).length;

    return (
        <div className="space-y-8">
            <div className="bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg p-4 mb-6">
                <h3 className="font-bold text-lg mb-3 dark:text-white">Κατάσταση Βαθμολογιών ανά Γύρο</h3>
                <div className="flex flex-wrap items-center gap-4">
                    <label className="font-medium dark:text-gray-300">Γύρος:</label>
                    <select
                        value={selectedRoundForScoreCount || rounds[0]?.id || ''}
                        onChange={e => setSelectedRoundForScoreCount(e.target.value)}
                        className="border p-2 rounded dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                    >
                        {rounds.map(r => (
                            <option key={r.id} value={r.id}>{r.name}</option>
                        ))}
                    </select>
                    <span className="font-mono text-lg">
                        <span className="text-blue-600 dark:text-blue-400 font-bold">{receivedScores}</span>
                        <span className="text-gray-500 dark:text-gray-400"> / </span>
                        <span className="font-bold dark:text-white">{expectedScores}</span>
                        <span className="text-gray-600 dark:text-gray-400 text-sm ml-1">βαθμολογίες</span>
                    </span>
                    {expectedScores > 0 && (
                        <span className={`text-sm font-medium ${receivedScores >= expectedScores ? 'text-green-600 dark:text-green-400' : 'text-amber-600 dark:text-amber-400'}`}>
                            {receivedScores >= expectedScores ? '✓ Πλήρης' : `Λείπουν ${expectedScores - receivedScores}`}
                        </span>
                    )}
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                    Αναμενόμενες: θέσεις ομιλητών ({speakerCountForExpected}/ομάδα) × ομάδες ανά αγώνα × κριτές
                </p>
            </div>

            <div className="flex flex-col md:flex-row justify-between items-center mb-4 gap-4">
                <div className="flex gap-4">
                    <button 
                        onClick={() => {
                            exportStandingsToExcel(juniorStandings, 'team', 'junior-teams-standings');
                            exportStandingsToExcel(seniorStandings, 'team', 'senior-teams-standings');
                        }}
                        className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 flex items-center gap-2"
                    >
                        <FileDown className="w-4 h-4" /> Export Teams Excel
                    </button>
                    <button 
                        onClick={() => {
                            exportStandingsToExcel(juniorSpeakers, 'speaker', 'junior-speakers-standings');
                            exportStandingsToExcel(seniorSpeakers, 'speaker', 'senior-speakers-standings');
                        }}
                        className="bg-purple-600 text-white px-4 py-2 rounded hover:bg-purple-700 flex items-center gap-2"
                    >
                        <FileDown className="w-4 h-4" /> Export Speakers Excel
                    </button>
                </div>
                
                <div className="flex items-center gap-4 flex-wrap">
                    <div className="flex items-center gap-2">
                        <label className="font-bold dark:text-white">Γύρος:</label>
                        <select
                            value={selectedRoundForResultsView || 'all'}
                            onChange={e => setSelectedRoundForResultsView(e.target.value)}
                            className="border p-2 rounded dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                            title="Εμφάνιση αποτελεσμάτων ανά γύρο"
                        >
                            <option value="all">Όλοι οι γύροι</option>
                            {rounds.map(r => (
                                <option key={r.id} value={r.id}>{r.name}</option>
                            ))}
                        </select>
                    </div>
                    <div className="flex items-center gap-2">
                        <label className="font-bold dark:text-white">Προβολή:</label>
                        <select
                            value={selectedCategoryForResults}
                            onChange={e => setSelectedCategoryForResults(e.target.value)}
                            className="border p-2 rounded dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                        >
                            {(currentCompetition?.level !== 'lykeio') && <option value="junior">Γυμνάσιο (Junior)</option>}
                            {(currentCompetition?.level !== 'gymnasio') && <option value="senior">Λύκειο (Senior)</option>}
                        </select>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 gap-8">
                {selectedCategoryForResults === 'junior' && (
                    <div className="space-y-4">
                        <h3 className="font-bold text-xl text-green-700 dark:text-green-400 border-b pb-2">Γυμνάσιο - Κατάταξη Ομάδων</h3>
                        {renderTable(juniorStandings, 'team', 'results-teams-junior')}
                    </div>
                )}
                {selectedCategoryForResults === 'senior' && (
                    <div className="space-y-4">
                        <h3 className="font-bold text-xl text-purple-700 dark:text-purple-400 border-b pb-2">Λύκειο - Κατάταξη Ομάδων</h3>
                        {renderTable(seniorStandings, 'team', 'results-teams-senior')}
                    </div>
                )}
            </div>

            <div className="grid grid-cols-1 gap-8">
                {selectedCategoryForResults === 'junior' && (
                    <div className="space-y-4">
                        <h3 className="font-bold text-xl text-green-700 dark:text-green-400 border-b pb-2">Γυμνάσιο - Καλύτεροι Ομιλητές</h3>
                        {renderTable(juniorSpeakers, 'speaker', 'results-speakers-junior')}
                    </div>
                )}
                {selectedCategoryForResults === 'senior' && (
                    <div className="space-y-4">
                        <h3 className="font-bold text-xl text-purple-700 dark:text-purple-400 border-b pb-2">Λύκειο - Καλύτεροι Ομιλητές</h3>
                        {renderTable(seniorSpeakers, 'speaker', 'results-speakers-senior')}
                    </div>
                )}
            </div>
        </div>
    );
  };

  const renderScores = () => {
    const speakingPositionsScored = (teamId, rId) => {
        const teamStudentIds = new Set(students.filter(s => s.teamId === teamId).map(s => s.id));
        const roles = new Set(
            scores
                .filter(sc => sc.roundId === rId && teamStudentIds.has(sc.studentId))
                .map(sc => String(sc.speakerRole || ''))
        );
        return ['1', '2', '3'].every(role => roles.has(role));
    };

    const isRoundComplete = (rId) => {
        const roundMatches = matches.filter(m => m.roundId === rId);
        if (roundMatches.length === 0) return false;
        return roundMatches.every(m => {
            if (!m.team2Id) return true;
            if (isDitoi) {
                return speakingPositionsScored(m.team1Id, rId) && speakingPositionsScored(m.team2Id, rId);
            }
            const t1Students = students.filter(s => s.teamId === m.team1Id);
            const t2Students = students.filter(s => s.teamId === m.team2Id);
            const t1Scored = t1Students.every(s => scores.some(sc => sc.studentId === s.id && sc.roundId === rId));
            const t2Scored = t2Students.every(s => scores.some(sc => sc.studentId === s.id && sc.roundId === rId));
            return t1Scored && t2Scored;
        });
    };

    const round1Id = rounds[0]?.id;
    const canGenerateRound2 = round1Id && isRoundComplete(round1Id);

    const handleGenerateRound2 = async () => {
        const pending = ditoiCompletedWithoutWinner();
        if (pending.length > 0) {
            alert(`Δεν μπορεί να γίνει κλήρωση. ${pending.length} ολοκληρωμένοι αγώνες δεν έχουν νικήτρια ομάδα. Ορίστε Νίκη σε κάθε αγώνα.`);
            return;
        }
        if (!confirm('Είστε σίγουροι ότι θέλετε να προχωρήσετε στην κλήρωση του 2ου Γύρου; Βεβαιωθείτε ότι όλες οι βαθμολογίες έχουν καταχωρηθεί.')) return;
        const nextRound = rounds[1];
        if (!nextRound) { alert('Δεν βρέθηκε 2ος Γύρος!'); return; }
        const newMatches = await generatePairings(2);
        savePairings(newMatches, nextRound.id);
        alert('Η κλήρωση του 2ου Γύρου ολοκληρώθηκε! Μεταβαίνετε στην καρτέλα Κληρώσεις...');
        setActiveTab('tournament');
        setSelectedRoundForPairing(nextRound.id);
    };

    const handleClearScores = () => {
      if (confirm('ΠΡΟΣΟΧΗ: Θέλετε σίγουρα να διαγράψετε ΟΛΕΣ τις βαθμολογίες; Η ενέργεια αυτή δεν αναιρείται.')) {
        clearAllScores();
      }
    };

    const filteredScores = selectedRoundForScores && selectedRoundForScores !== 'all'
        ? scores.filter(s => s.roundId === selectedRoundForScores)
        : scores;
    const sortedScores = [...filteredScores].sort((a, b) => b.scoreValue - a.scoreValue);

    return (
      <div className="space-y-4">
        <div className="flex justify-between items-center flex-wrap gap-2">
            <div className="flex items-center gap-3">
                <h3 className="font-bold text-lg dark:text-white">Βαθμολογίες</h3>
                <select
                    value={selectedRoundForScores || 'all'}
                    onChange={e => setSelectedRoundForScores(e.target.value)}
                    className="border p-2 rounded dark:bg-gray-700 dark:border-gray-600 dark:text-white text-sm"
                    title="Φίλτρο ανά γύρο"
                >
                    <option value="all">Όλοι οι γύροι</option>
                    {rounds.map(r => (
                        <option key={r.id} value={r.id}>{r.name}</option>
                    ))}
                </select>
            </div>
            <div className="flex gap-2">
                {canGenerateRound2 && (
                    <button 
                        onClick={handleGenerateRound2}
                        className="bg-purple-600 text-white px-4 py-2 rounded hover:bg-purple-700 animate-pulse font-bold shadow-lg"
                    >
                        Κλήρωση 2ου Γύρου
                    </button>
                )}
                <button 
                    onClick={() => exportScoresToExcel(scores, students, teams, judges, rounds)}
                    className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 flex items-center gap-2"
                >
                    <FileDown className="w-4 h-4" />
                    Εξαγωγή Excel
                </button>
                <button 
                    onClick={handleClearScores}
                    className="bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700 flex items-center gap-2"
                    title="Εκκαθάριση όλων των βαθμολογιών"
                >
                    <Trash2 className="w-4 h-4" />
                    Εκκαθάριση
                </button>
            </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full bg-white dark:bg-gray-700 rounded shadow-sm border dark:border-gray-600">
            <thead>
              <tr className="bg-gray-50 dark:bg-gray-800 border-b dark:border-gray-600">
                <th className="p-3 text-left dark:text-white">Μαθητής</th>
                <th className="p-3 text-left dark:text-white">Ομάδα</th>
                <th className="p-3 text-left dark:text-white">Κριτής</th>
                <th className="p-3 text-left dark:text-white">Γύρος</th>
                <th className="p-3 text-right dark:text-white">Βαθμολογία</th>
              </tr>
            </thead>
            <tbody className="dark:text-gray-200">
              {sortedScores.map((score, idx) => {
                const student = students.find(s => s.id === score.studentId);
                const team = teams.find(t => t.id === student?.teamId);
                const judge = judges.find(j => j.id === score.judgeId);
                const round = rounds.find(r => r.id === score.roundId);
                return (
                  <tr key={idx} className="border-b dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-600/50">
                    <td className="p-3">
                        <div className="font-semibold">{student?.name}</div>
                        {score.speakerRole && <div className="text-xs text-gray-500">Θέση: {score.speakerRole}</div>}
                        {score.comment && <div className="text-xs text-gray-500 mt-1 max-w-xs">{score.comment}</div>}
                    </td>
                    <td className="p-3">{team?.name}</td>
                    <td className="p-3">{judge?.name}</td>
                    <td className="p-3 truncate max-w-xs">{round?.name}</td>
                    <td className="p-3 text-right font-bold">
                        {editingScoreId === score.id ? (
                            <div className="flex flex-col items-end gap-2 p-2 bg-gray-100 dark:bg-gray-700 rounded border border-blue-300">
                                <div className="flex items-center justify-between w-full mb-1">
                                    <span className="text-xs font-bold text-gray-500 uppercase">Επεξεργασία</span>
                                    <div className="flex gap-1">
                                        <button onClick={() => {
                                            // Calculate new total from current criteriaScores state? 
                                            // The state editingScoreValue is just a number. 
                                            // If we want detailed editing, we need local state for criteria.
                                            // For now, let's just stick to total score update if no criteria, 
                                            // but if criteria exist, we can't easily edit them all in this small space.
                                            // Let's assume we update the TOTAL score manually for quick fix.
                                            if(editingScoreValue) {
                                                updateScore(score.id, parseFloat(editingScoreValue));
                                                setEditingScoreId(null);
                                            }
                                        }} className="text-green-600 hover:text-green-800"><Check className="w-4 h-4" /></button>
                                        <button onClick={() => setEditingScoreId(null)} className="text-red-600 hover:text-red-800"><X className="w-4 h-4" /></button>
                                    </div>
                                </div>
                                
                                <div className="flex items-center gap-2">
                                    <label className="text-xs text-gray-500">Total:</label>
                                    <input 
                                        type="number" 
                                        value={editingScoreValue}
                                        onChange={e => setEditingScoreValue(e.target.value)}
                                        className="w-16 border rounded p-1 dark:bg-gray-600 dark:text-white text-right font-bold"
                                    />
                                </div>
                            </div>
                        ) : (
                            <div className="flex flex-col items-end gap-1 group">
                                <div className="flex items-center gap-2">
                                    <span className="text-lg">{score.scoreValue}</span>
                                    <div className="opacity-0 group-hover:opacity-100 flex gap-1 transition-opacity">
                                        <button onClick={() => { setEditingScoreId(score.id); setEditingScoreValue(score.scoreValue); }} className="text-blue-500 hover:text-blue-700 p-1">
                                            <Edit2 className="w-3 h-3" />
                                        </button>
                                        <button onClick={() => { if(confirm('Διαγραφή βαθμολογίας;')) deleteScore(score.id); }} className="text-red-500 hover:text-red-700 p-1">
                                            <Trash2 className="w-3 h-3" />
                                        </button>
                                    </div>
                                </div>
                                {/* Detailed breakdown */}
                                {score.criteriaScores && Object.keys(score.criteriaScores).length > 0 && (
                                    <div className="text-xs text-gray-500 dark:text-gray-400 font-normal text-right max-w-md flex flex-wrap justify-end gap-x-2">
                                        {Object.entries(score.criteriaScores).map(([k, v]) => {
                                            const numVal = typeof v === 'number' ? v : parseFloat(v);
                                            const isRebuttal = k.startsWith('A') || k.startsWith('Α');
                                            const isTeam1 = team?.id === matches.find(m => m.roundId === round?.id && (m.team1Id === team?.id || m.team2Id === team?.id))?.team1Id;
                                            const isRebuttalNA = !isEikonikes && !isDitoi && isTeam1 && score.speakerRole === '1' && isRebuttal;
                                            const criterion = round?.criteria?.find(c => c.name === k || c.name.startsWith(k.split(' ')[0]));
                                            const cMax = criterion && typeof criterion.max === 'number' ? criterion.max : 10;
                                            const isWrong = !isRebuttalNA && (numVal === 0 || numVal > cMax);
                                            return (
                                                <span key={k} title={k} className={isWrong ? 'text-red-600 dark:text-red-400 font-bold' : ''}>
                                                    {k.split(' ')[0]}: <span className="font-semibold text-gray-700 dark:text-gray-300">{v}</span>
                                                </span>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  const renderTournament = () => (
    <div className="space-y-6">
        <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded border dark:border-blue-800">
            <h3 className="font-bold text-lg mb-2 dark:text-white flex items-center gap-2">
                <Shuffle className="w-5 h-5" />
                Αυτόματη Κλήρωση Αγώνων
            </h3>
            <div className="flex flex-wrap gap-2 items-center">
                <select 
                    value={selectedRoundForPairing} 
                    onChange={e => setSelectedRoundForPairing(e.target.value)}
                    className="border p-2 rounded dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                >
                    <option value="">Επιλέξτε Γύρο</option>
                    {rounds.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>

                <select
                    value={selectedCategoryForPairing}
                    onChange={e => setSelectedCategoryForPairing(e.target.value)}
                    className="border p-2 rounded dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                >
                    {(currentCompetition?.level !== 'lykeio') && <option value="junior">Γυμνάσιο (Junior)</option>}
                    {(currentCompetition?.level !== 'gymnasio') && <option value="senior">Λύκειο (Senior)</option>}
                </select>

                <div className="flex items-center gap-2 bg-white dark:bg-gray-700 px-2 py-2 rounded border dark:border-gray-600">
                    <input 
                        type="checkbox" 
                        id="autoAssignJudges"
                        checked={autoAssignJudges}
                        onChange={e => setAutoAssignJudges(e.target.checked)}
                        className="rounded text-blue-600 focus:ring-blue-500"
                    />
                    <label htmlFor="autoAssignJudges" className="text-sm dark:text-white cursor-pointer select-none">
                        Αυτόματη Ανάθεση Κριτών
                    </label>
                </div>

                <button 
                    onClick={handleGeneratePairings}
                    className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
                >
                    Δημιουργία Ζευγαριών
                </button>
            </div>
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-2">
                Προσοχή: Η δημιουργία θα αντικαταστήσει τα υπάρχοντα ζευγάρια για την επιλεγμένη κατηγορία.
            </p>
        </div>

        <div className="space-y-4">
            <h3 className="font-bold text-lg dark:text-white flex justify-between items-center">
                <span>Πρόγραμμα Αγώνων ({selectedCategoryForPairing === 'junior' ? 'Γυμνάσιο' : 'Λύκειο'})</span>
                <button 
                    onClick={() => {
                       const roundId = selectedRoundForPairing || rounds[0]?.id;
                       if(!roundId) return;
                       const newMatch = {
                           id: Date.now().toString(),
                           roundId: roundId,
                           team1Id: '',
                           team2Id: '',
                           judgeId: '',
                           classId: ''
                       };
                       // We can't just set editing, we need to add it to the list first?
                       // Or we render a special "creating" card.
                       // Easier: Append to local matches list and auto-save? No.
                       // Let's modify matches via SavePairings
                       const currentRoundMatches = matches.filter(m => m.roundId === roundId);
                       // When manually adding, we don't specify category to delete, just add.
                       // But wait, savePairings logic deletes if we don't pass category carefully?
                       // savePairings(..., category) deletes matches of that category.
                       // If we just want to ADD one, we should probably use a different method or be careful.
                       // If we pass category 'junior', it deletes 'junior' matches.
                       // We want to APPEND.
                       // Actually savePairings REPLACES matches for the round/category.
                       // So we need to include ALL current matches + new one.
                       savePairings([...currentRoundMatches, newMatch], roundId, null); // Pass null category to avoid deletion logic? No, then it deletes ALL for round.
                       // Wait, my savePairings logic: if category is null, it deletes ALL matches for round.
                       // So we MUST pass all matches.
                       
                       // Then set editing
                       setTimeout(() => {
                           setEditingMatchId(newMatch.id);
                           setEditedMatch(newMatch);
                       }, 100);
                    }}
                    className="bg-green-600 text-white px-3 py-1 rounded text-sm hover:bg-green-700 flex items-center gap-1"
                >
                    <Plus className="w-4 h-4" /> Προσθήκη Αγώνα
                </button>
            </h3>
            
            {rounds.map(round => {
                const roundMatches = matches.filter(m => {
                    if (m.roundId !== round.id) return false;
                    // Filter displayed matches by selected category
                    // Find team1 to determine category
                    const t1 = teams.find(t => t.id === m.team1Id);
                    // If t1 is missing (e.g. new blank match), show it?
                    // If t1 exists, check category.
                    if (t1) {
                        return t1.category === selectedCategoryForPairing;
                    }
                    // If t1 is missing (empty match), show it if we are in that context?
                    // Or maybe it's better to show all if unsure, but user wants to hide empty/other results.
                    // Let's show it if it's empty, or filter strictly.
                    // If it's a new empty match, we might want to see it.
                    return true;
                });

                if (roundMatches.length === 0) return (
                    <div key={round.id} className="text-sm text-gray-500 italic p-2">
                        {round.name}: Κανένας αγώνας για {selectedCategoryForPairing === 'junior' ? 'Γυμνάσιο' : 'Λύκειο'}.
                    </div>
                );

                return (
                    <div key={round.id} className="border dark:border-gray-600 rounded-lg overflow-hidden">
                        <div className="bg-gray-100 dark:bg-gray-800 p-3 font-bold border-b dark:border-gray-600 dark:text-white flex justify-between items-center">
                            <span>{round.name} ({roundMatches.length} Αγώνες)</span>
                            <button 
                                onClick={() => updateRoundStatus(round.id, !round.completed)}
                                className={`flex items-center gap-1 px-3 py-1 rounded text-xs font-bold ${round.completed ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400'}`}
                                title={round.completed ? 'Κάντε κλικ για να ανοίξετε ξανά τον γύρο' : 'Κάντε κλικ για να ολοκληρώσετε τον γύρο και να υπολογιστούν τα αποτελέσματα'}
                            >
                                {round.completed ? <><Lock className="w-3 h-3" /> Ολοκληρωμένος</> : <><Unlock className="w-3 h-3" /> Σε εξέλιξη</>}
                            </button>
                        </div>
                        
                        <div className="p-4 bg-gray-50 dark:bg-gray-900 grid grid-cols-1 md:grid-cols-2 gap-4">
                            {roundMatches.map(match => {
                                const isEditing = editingMatchId === match.id;
                                
                                if (isEditing) {
                                    // Edit Mode Card
                                    const m = editedMatch || match;
                                    const t1 = teams.find(t => t.id === m.team1Id);
                                    const t2 = teams.find(t => t.id === m.team2Id);
                                    
                                    const j1 = judges.find(j => j.id === m.judgeId);
                                    const j2 = judges.find(j => j.id === m.judgeId2);
                                    const j3 = judges.find(j => j.id === m.judgeId3);
                                    const j4 = judges.find(j => j.id === m.judgeId4);

                                    const checkConflict = (judge) => {
                                        if (!judge) return false;
                                        return (t1 && t1.schoolId === judge.schoolId) || (t2 && t2.schoolId === judge.schoolId);
                                    };

                                    const conflict1 = checkConflict(j1);
                                    const conflict2 = checkConflict(j2);
                                    const conflict3 = checkConflict(j3);
                                    const conflict4 = checkConflict(j4);
                                    
                                    // Check judge vs judge conflicts (same school)
                                    const j1j2Conflict = j1 && j2 && j1.schoolId === j2.schoolId;
                                    const j1j3Conflict = j1 && j3 && j1.schoolId === j3.schoolId;
                                    const j2j3Conflict = j2 && j3 && j2.schoolId === j3.schoolId;
                                    const j1j4Conflict = j1 && j4 && j1.schoolId === j4.schoolId;
                                    const j2j4Conflict = j2 && j4 && j2.schoolId === j4.schoolId;
                                    const j3j4Conflict = j3 && j4 && j3.schoolId === j4.schoolId;

                                    return (
                                        <div key={match.id} className="bg-white dark:bg-gray-700 border-2 border-blue-500 rounded p-3 shadow-md flex flex-col gap-2">
                                            <div className="text-xs font-bold text-blue-600 uppercase">Επεξεργασία</div>
                                            
                                            {/* Team 1 */}
                                            <select 
                                                value={m.team1Id || ''}
                                                onChange={e => setEditedMatch({...m, team1Id: e.target.value})}
                                                className="border p-1 rounded dark:bg-gray-600 dark:text-white text-sm"
                                            >
                                                <option value="">{currentCompetition?.type === 'protreptikoi' ? 'Επιλογή Ομιλητή...' : 'Επιλογή Ομάδας 1...'}</option>
                                                {teams.map(t => <option key={t.id} value={t.id}>{t.name} ({t.category})</option>)}
                                            </select>

                                            {/* Team 2 - Hide for Protreptikoi */}
                                            {currentCompetition?.type !== 'protreptikoi' && (
                                            <select 
                                                value={m.team2Id || ''}
                                                onChange={e => setEditedMatch({...m, team2Id: e.target.value})}
                                                className="border p-1 rounded dark:bg-gray-600 dark:text-white text-sm"
                                            >
                                                <option value="">Επιλογή Ομάδας 2 (ή Bye)...</option>
                                                {teams.map(t => <option key={t.id} value={t.id}>{t.name} ({t.category})</option>)}
                                            </select>
                                            )}

                                            {/* Judge 1 */}
                                            <select 
                                                value={m.judgeId || ''}
                                                onChange={e => setEditedMatch({...m, judgeId: e.target.value})}
                                                className={`border p-1 rounded dark:bg-gray-600 dark:text-white text-sm ${conflict1 ? 'border-red-500 bg-red-50 dark:bg-red-900/20' : ''}`}
                                            >
                                                <option value="">Επιλογή Κριτή 1 (Πρόεδρος)...</option>
                                                {judges.map(j => {
                                                    const s = schools.find(sch => sch.id === j.schoolId);
                                                    return (
                                                        <option key={j.id} value={j.id}>
                                                            {j.name} {s ? `(${s.name})` : ''}
                                                        </option>
                                                    );
                                                })}
                                            </select>
                                            {conflict1 && <div className="text-xs text-red-500 font-bold">Σύγκρουση: Ο Κριτής 1 είναι από το ίδιο σχολείο με ομάδα!</div>}

                                            {/* Judge 2 */}
                                            <select 
                                                value={m.judgeId2 || ''}
                                                onChange={e => setEditedMatch({...m, judgeId2: e.target.value})}
                                                className={`border p-1 rounded dark:bg-gray-600 dark:text-white text-sm ${conflict2 ? 'border-red-500 bg-red-50 dark:bg-red-900/20' : ''}`}
                                            >
                                                <option value="">Επιλογή Κριτή 2...</option>
                                                {judges.map(j => {
                                                    const s = schools.find(sch => sch.id === j.schoolId);
                                                    return (
                                                        <option key={j.id} value={j.id}>
                                                            {j.name} {s ? `(${s.name})` : ''}
                                                        </option>
                                                    );
                                                })}
                                            </select>
                                            {conflict2 && <div className="text-xs text-red-500 font-bold">Σύγκρουση: Ο Κριτής 2 είναι από το ίδιο σχολείο με ομάδα!</div>}

                                            {/* Judge 3 */}
                                            <select 
                                                value={m.judgeId3 || ''}
                                                onChange={e => setEditedMatch({...m, judgeId3: e.target.value})}
                                                className={`border p-1 rounded dark:bg-gray-600 dark:text-white text-sm ${conflict3 ? 'border-red-500 bg-red-50 dark:bg-red-900/20' : ''}`}
                                            >
                                                <option value="">Επιλογή Κριτή 3...</option>
                                                {judges.map(j => {
                                                    const s = schools.find(sch => sch.id === j.schoolId);
                                                    return (
                                                        <option key={j.id} value={j.id}>
                                                            {j.name} {s ? `(${s.name})` : ''}
                                                        </option>
                                                    );
                                                })}
                                            </select>
                                            {conflict3 && <div className="text-xs text-red-500 font-bold">Σύγκρουση: Ο Κριτής 3 είναι από το ίδιο σχολείο με ομάδα!</div>}

                                            {/* Judge 4 - Eikonikes only */}
                                            {isEikonikes && (
                                                <>
                                                <select 
                                                    value={m.judgeId4 || ''}
                                                    onChange={e => setEditedMatch({...m, judgeId4: e.target.value})}
                                                    className={`border p-1 rounded dark:bg-gray-600 dark:text-white text-sm ${conflict4 ? 'border-red-500 bg-red-50 dark:bg-red-900/20' : ''}`}
                                                >
                                                    <option value="">Επιλογή Κριτή 4...</option>
                                                    {judges.map(j => {
                                                        const s = schools.find(sch => sch.id === j.schoolId);
                                                        return (
                                                            <option key={j.id} value={j.id}>
                                                                {j.name} {s ? `(${s.name})` : ''}
                                                            </option>
                                                        );
                                                    })}
                                                </select>
                                                {conflict4 && <div className="text-xs text-red-500 font-bold">Σύγκρουση: Ο Κριτής 4 είναι από το ίδιο σχολείο με ομάδα!</div>}
                                                </>
                                            )}

                                            {(j1j2Conflict || j1j3Conflict || j2j3Conflict || j1j4Conflict || j2j4Conflict || j3j4Conflict) && (
                                                <div className="text-xs text-orange-500 font-bold mt-1">
                                                    Προσοχή: Κριτές από το ίδιο σχολείο στο πάνελ!
                                                </div>
                                            )}

                                            {/* Room */}
                                            <select 
                                                value={m.classId || ''}
                                                onChange={e => {
                                                    const newClassId = e.target.value;
                                                    let updates = { classId: newClassId };
                                                    
                                                    // For Protreptikoi, if we pick a room that already has judges assigned in another match, copy them
                                                    if (currentCompetition?.type === 'protreptikoi' && newClassId) {
                                                        const existingMatchWithRoom = roundMatches.find(rm => rm.classId === newClassId && rm.id !== m.id);
                                                        if (existingMatchWithRoom) {
                                                             updates.judgeId = existingMatchWithRoom.judgeId;
                                                             updates.judgeId2 = existingMatchWithRoom.judgeId2;
                                                             updates.judgeId3 = existingMatchWithRoom.judgeId3;
                                                             updates.judgeId4 = existingMatchWithRoom.judgeId4;
                                                        }
                                                    }
                                                    setEditedMatch({...m, ...updates});
                                                }}
                                                className="border p-1 rounded dark:bg-gray-600 dark:text-white text-sm"
                                            >
                                                <option value="">Επιλογή Αίθουσας...</option>
                                                {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                                            </select>

                                            <div className="flex gap-2 mt-2">
                                                <button 
                                                    onClick={() => {
                                                        // Save changes
                                                        const otherMatches = roundMatches.filter(rm => rm.id !== match.id);
                                                        savePairings([...otherMatches, editedMatch], round.id);
                                                        setEditingMatchId(null);
                                                        setEditedMatch(null);
                                                    }}
                                                    className="bg-green-600 text-white px-3 py-1 rounded text-sm flex-1 hover:bg-green-700"
                                                >
                                                    <Check className="w-4 h-4 mx-auto" />
                                                </button>
                                                <button 
                                                    onClick={() => {
                                                        // Delete match if it was new/empty? Or just delete
                                                        if (confirm('Διαγραφή αυτού του αγώνα;')) {
                                                             const otherMatches = roundMatches.filter(rm => rm.id !== match.id);
                                                             savePairings(otherMatches, round.id);
                                                             setEditingMatchId(null);
                                                             setEditedMatch(null);
                                                        }
                                                    }}
                                                    className="bg-red-600 text-white px-3 py-1 rounded text-sm hover:bg-red-700"
                                                >
                                                    <Trash2 className="w-4 h-4 mx-auto" />
                                                </button>
                                                <button 
                                                    onClick={() => { setEditingMatchId(null); setEditedMatch(null); }}
                                                    className="bg-gray-400 text-white px-3 py-1 rounded text-sm hover:bg-gray-500"
                                                >
                                                    <X className="w-4 h-4 mx-auto" />
                                                </button>
                                            </div>
                                        </div>
                                    );
                                }

                                const t1 = teams.find(t => t.id === match.team1Id);
                                const t2 = teams.find(t => t.id === match.team2Id);
                                const judge = judges.find(j => j.id === match.judgeId);
                                const judge2 = judges.find(j => j.id === match.judgeId2);
                                const judge3 = judges.find(j => j.id === match.judgeId3);
                                const judge4 = judges.find(j => j.id === match.judgeId4);
                                const room = classes.find(c => c.id === match.classId);
                                
                                return (
                                    <div key={match.id} className="bg-white dark:bg-gray-700 border dark:border-gray-600 rounded p-3 shadow-sm relative group">
                                        <div className="absolute top-2 right-2 flex gap-1">
                                             <button 
                                                onClick={() => { setEditingMatchId(match.id); setEditedMatch(match); }}
                                                className="p-1 text-blue-500 hover:bg-blue-50 dark:hover:bg-gray-600 rounded opacity-0 group-hover:opacity-100 transition-opacity"
                                                title="Επεξεργασία"
                                             >
                                                 <Edit2 className="w-4 h-4" />
                                             </button>
                                        </div>
                                        
                                        <div className="text-xs text-gray-500 dark:text-gray-400 mb-2">
                                            {room ? room.name : 'No Room'}
                                        </div>
                                        <div className="flex flex-col gap-2">
                                            <div className="flex justify-between items-center p-2 bg-blue-50 dark:bg-blue-900/30 rounded">
                                                <div className="flex flex-col">
                                                    <span className="font-semibold dark:text-white truncate">{t1?.name || 'Bye'}</span>
                                                    {isDitoi && t1 && <span className="text-xs text-blue-700 dark:text-blue-300">Λόγος</span>}
                                                    <span className="text-xs text-gray-500">
                                                        {t1?.category === 'senior' ? 'Λύκειο' : 'Γυμνάσιο'}
                                                    </span>
                                                </div>
                                            </div>
                                            
                                            {currentCompetition?.type !== 'protreptikoi' && (
                                            <>
                                            <div className="text-center text-xs text-gray-400">VS</div>
                                            <div className="flex justify-between items-center p-2 bg-red-50 dark:bg-red-900/30 rounded">
                                                <div className="flex flex-col">
                                                    <span className="font-semibold dark:text-white truncate">
                                                        {match.team2Id ? (t2 ? t2.name : 'Unknown Team') : 'Bye'}
                                                    </span>
                                                    {isDitoi && t2 && <span className="text-xs text-red-700 dark:text-red-300">Αντίλογος</span>}
                                                    <span className="text-xs text-gray-500">
                                                        {t2?.category === 'senior' ? 'Λύκειο' : 'Γυμνάσιο'}
                                                    </span>
                                                </div>
                                            </div>
                                            </>
                                            )}
                                        </div>
                                        <div className="mt-2 text-xs text-center text-gray-500 dark:text-gray-400 grid grid-cols-1 gap-1">
                                            <div>K1: {judge?.name || '-'}</div>
                                            <div>K2: {judge2?.name || '-'}</div>
                                            <div>K3: {judge3?.name || '-'}</div>
                                            {isEikonikes && <div>K4: {judge4?.name || '-'}</div>}
                                        </div>
                                        {currentCompetition?.type !== 'protreptikoi' && match.team1Id && match.team2Id && (
                                            <div className="mt-2 pt-2 border-t dark:border-gray-600 flex flex-wrap gap-1 justify-center">
                                                {isDitoi && (
                                                  <button
                                                    onClick={() => {
                                                      const others = roundMatches.filter(rm => rm.id !== match.id);
                                                      savePairings([...others, { ...match, team1Id: match.team2Id, team2Id: match.team1Id }], round.id);
                                                    }}
                                                    className="px-2 py-1 text-xs rounded bg-gray-100 dark:bg-gray-600 text-gray-700 dark:text-gray-200 hover:bg-gray-200 w-full"
                                                  >Αντιστροφή Λόγου / Αντιλόγου</button>
                                                )}
                                                <span className="text-xs text-gray-500 mr-1">Νίκη:</span>
                                                <button 
                                                    onClick={() => updateMatch(match.id, { winnerTeamId: match.team1Id, isDraw: false })}
                                                    className={`px-2 py-1 text-xs rounded ${match.winnerTeamId === match.team1Id ? 'bg-blue-600 text-white' : 'bg-gray-100 dark:bg-gray-600 text-gray-700 dark:text-gray-300 hover:bg-blue-100'}`}
                                                >{isDitoi ? `Λόγος: ${t1?.name || ''}` : (t1?.name || 'Ομάδα 1')}</button>
                                                <button 
                                                    onClick={() => updateMatch(match.id, { winnerTeamId: match.team2Id, isDraw: false })}
                                                    className={`px-2 py-1 text-xs rounded ${match.winnerTeamId === match.team2Id ? 'bg-red-600 text-white' : 'bg-gray-100 dark:bg-gray-600 text-gray-700 dark:text-gray-300 hover:bg-red-100'}`}
                                                >{isDitoi ? `Αντίλογος: ${t2?.name || ''}` : (t2?.name || 'Ομάδα 2')}</button>
                                                {!isDitoi && (
                                                <button 
                                                    onClick={() => updateMatch(match.id, { winnerTeamId: null, isDraw: true })}
                                                    className={`px-2 py-1 text-xs rounded ${match.isDraw ? 'bg-amber-600 text-white' : 'bg-gray-100 dark:bg-gray-600 text-gray-700 dark:text-gray-300 hover:bg-amber-100'}`}
                                                >Ισοπαλία</button>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                );
            })}
        </div>
    </div>
  );

  const renderChat = () => {
    const conversation = messages.filter(m => 
      (m.senderId === 'admin' && m.receiverId === selectedJudgeChat) || 
      (m.senderId === selectedJudgeChat && m.receiverId === 'admin')
    );

    return (
      <div className="flex h-[600px] bg-white dark:bg-gray-700 rounded shadow-sm border dark:border-gray-600">
        <div className="w-1/3 border-r dark:border-gray-600 overflow-y-auto">
          {judges.map(j => (
            <div 
              key={j.id} 
              onClick={() => setSelectedJudgeChat(j.id)}
              className={`p-3 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-600 border-b dark:border-gray-600 last:border-0 ${selectedJudgeChat === j.id ? 'bg-blue-50 dark:bg-blue-900/20 border-l-4 border-l-blue-500' : ''}`}
            >
              <p className="font-semibold dark:text-white">{j.name}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">{classes.find(c => c.id === j.assignedClassId)?.name}</p>
            </div>
          ))}
        </div>
        <div className="w-2/3 flex flex-col">
          {selectedJudgeChat ? (
            <>
              <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-gray-50 dark:bg-gray-800">
                {conversation.map(m => (
                  <div key={m.id} className={`flex ${m.senderId === 'admin' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`p-2 rounded max-w-xs ${m.senderId === 'admin' ? 'bg-blue-100 dark:bg-blue-900 text-blue-900 dark:text-blue-100' : 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm'}`}>
                      {m.text}
                    </div>
                  </div>
                ))}
              </div>
              <div className="p-3 border-t dark:border-gray-600 flex gap-2 bg-white dark:bg-gray-700">
                <input 
                  value={chatMessage}
                  onChange={e => setChatMessage(e.target.value)}
                  placeholder="Γράψτε ένα μήνυμα..."
                  className="flex-1 border p-2 rounded dark:bg-gray-600 dark:border-gray-500 dark:text-white"
                />
                <button 
                  onClick={() => { if(chatMessage) { sendMessage(chatMessage, 'admin', selectedJudgeChat); setChatMessage(''); } }}
                  className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
                >
                  Αποστολή
                </button>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-gray-500 dark:text-gray-400 bg-gray-50 dark:bg-gray-800">
              Επιλέξτε έναν κριτή για συνομιλία
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderSettings = () => (
      <div className="space-y-6">
          <h2 className="text-xl font-bold dark:text-white flex items-center gap-2">
              <AlertCircle className="w-6 h-6" />
              Ρυθμίσεις Διαγωνισμού
          </h2>
          
          <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 p-6 rounded-lg">
              <h3 className="text-red-800 dark:text-red-300 font-bold mb-2">Επικίνδυνη Ζώνη</h3>
              <p className="text-sm text-red-600 dark:text-red-400 mb-4">
                  Η διαγραφή του διαγωνισμού θα διαγράψει οριστικά όλα τα δεδομένα (σχολεία, ομάδες, βαθμολογίες, κτλ.).
              </p>
              <button 
                  onClick={handleDeleteCompetition}
                  className="bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700 flex items-center gap-2"
              >
                  <Trash2 className="w-4 h-4" />
                  Διαγραφή Διαγωνισμού
              </button>
          </div>
      </div>
  );

  return (
    <div className="min-h-screen bg-gray-100 dark:bg-gray-900 flex flex-col transition-colors duration-200">
      <header className="bg-white dark:bg-gray-800 shadow p-4 flex justify-between items-center">
        <h1 className="text-xl font-bold text-blue-800 dark:text-blue-400">Πίνακας Ελέγχου Διοργανωτή</h1>
        <div className="flex items-center gap-4">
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

      {allJudgesSubmittedForActiveRound && (
        <div className="mx-4 mb-0">
          <div className="bg-green-600 text-white px-6 py-4 rounded-lg shadow-lg flex items-center justify-between gap-4 animate-pulse">
            <div className="flex items-center gap-3">
              <Bell className="w-6 h-6 flex-shrink-0" />
              <div>
                <p className="font-bold text-lg">Όλοι οι κριτές έχουν υποβείλει την βαθμολογία τους</p>
                <p className="text-green-100 text-sm">Είναι η σειρά σας να ολοκληρώσετε τον γύρο «{activeRound?.name}» και να προχωρήσετε στην επόμενη φάση.</p>
              </div>
            </div>
            <button
              onClick={() => { setActiveTab('scores'); }}
              className="bg-white text-green-700 px-4 py-2 rounded font-bold hover:bg-green-50 shrink-0"
            >
              Βαθμολογίες
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 p-4 container mx-auto max-w-6xl flex flex-col md:flex-row gap-4">
        <nav className="w-full md:w-64 space-y-2">
          {[
            ...(!isEikonikes ? [{ id: 'schools', label: 'Σχολεία', icon: School, count: schools.length }] : []),
            { id: 'classes', label: 'Αίθουσες', icon: LayoutGrid, count: classes.length },
            { id: 'teams', label: 'Ομάδες', icon: Flag, count: teams.length },
            { id: 'students', label: 'Μαθητές', icon: Users, count: students.length },
            { id: 'judges', label: 'Κριτές', icon: Gavel, count: judges.length },
            { id: 'rounds', label: 'Γύροι / Θέματα', icon: FileText },
            { id: 'tournament', label: 'Κληρώσεις', icon: Trophy },
            { id: 'scores', label: 'Βαθμολογίες', icon: Award, badge: allJudgesSubmittedForActiveRound ? 'ready' : null },
            { id: 'results', label: 'Αποτελέσματα', icon: BarChart },
            { id: 'chat', label: 'Συνομιλία', icon: MessageSquare, badge: unreadMessages.length },
            { id: 'settings', label: 'Ρυθμίσεις', icon: AlertCircle },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`w-full flex items-center justify-between px-4 py-3 rounded text-left transition relative ${
                activeTab === tab.id 
                  ? 'bg-blue-600 text-white' 
                  : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700'
              }`}
            >
              <div className="flex items-center gap-3">
                  <tab.icon className="w-5 h-5" />
                  {tab.label}
              </div>
              <div className="flex items-center gap-2">
                  {tab.count !== undefined && (
                      <span className={`text-xs px-2 py-0.5 rounded-full ${
                          activeTab === tab.id 
                              ? 'bg-blue-500 text-white' 
                              : 'bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400'
                      }`}>
                          {tab.count}
                      </span>
                  )}
                  {tab.badge === 'ready' && (
                      <span className="bg-green-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center animate-pulse" title="Όλοι οι κριτές έχουν υποβείλει">
                          ✓
                      </span>
                  )}
                  {typeof tab.badge === 'number' && tab.badge > 0 && (
                      <span className="bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center animate-pulse">
                          {tab.badge}
                      </span>
                  )}
              </div>
            </button>
          ))}
        </nav>

        <div className="flex-1 bg-white dark:bg-gray-800 p-6 rounded shadow-sm min-h-[500px] border dark:border-gray-700 transition-colors duration-200">
          {activeTab === 'schools' && renderSchools()}
          {activeTab === 'classes' && renderClasses()}
          {activeTab === 'teams' && renderTeams()}
          {activeTab === 'students' && renderStudents()}
          {activeTab === 'judges' && renderJudges()}
          {activeTab === 'rounds' && renderRounds()}
          {activeTab === 'tournament' && renderTournament()}
          {activeTab === 'scores' && renderScores()}
          {activeTab === 'results' && renderResults()}
          {activeTab === 'chat' && renderChat()}
          {activeTab === 'settings' && renderSettings()}
        </div>
      </main>
    </div>
  );
}
