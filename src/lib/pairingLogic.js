
// Helper to shuffle array
const shuffle = (array) => {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
};

// Helper to find suitable judges (up to 3)
const findJudges = (allJudges, usedJudgeIds, team1, team2, skipSchoolConflicts = false) => {
    const available = allJudges.filter(j => !usedJudgeIds.has(j.id));
    if (skipSchoolConflicts) {
        const chairmen = available.filter(j => j.isChairman === 1 || j.isChairman === true);
        const others = available.filter(j => !(j.isChairman === 1 || j.isChairman === true));
        shuffle(chairmen);
        shuffle(others);
        const selected = chairmen[0] || others[0];
        return selected ? [selected] : [];
    }
    
    const candidates = available.filter(j => {
        // Check ID match (same competition) OR Name match (shared competition)
        // Normalize names: remove extra spaces, case insensitive
        const normalize = (str) => str ? str.trim().toLowerCase() : '';

        const judgeSchoolName = normalize(j.schoolName);
        
        const checkConflict = (team) => {
            if (!team) return false;
            // Direct ID match
            if (team.schoolId && j.schoolId && team.schoolId === j.schoolId) return true;
            
            // Name match
            if (team.schoolName && judgeSchoolName) {
                 if (normalize(team.schoolName) === judgeSchoolName) return true;
            }
            return false;
        };

        const conflict1 = checkConflict(team1);
        const conflict2 = checkConflict(team2);
        
        return !conflict1 && !conflict2;
    });

    if (candidates.length === 0) return [];

    // Separate chairmen and others
    const chairmen = candidates.filter(j => j.isChairman === 1 || j.isChairman === true);
    const others = candidates.filter(j => !(j.isChairman === 1 || j.isChairman === true));

    // Shuffle both groups for randomness
    shuffle(chairmen);
    shuffle(others);

    // We want to return a pool of candidates to be used by the global allocator
    // But this function is called per match in the current architecture.
    // To support "fill as many as possible", we should probably change the architecture
    // or return a single judge here and handle filling later.
    
    // However, the user wants to fill as many positions as possible *globally*.
    // If we pick 1 here, we might leave others unused.
    // But we can't pick 3 here because we don't know if other matches need them more (for the 1st slot).
    
    // Strategy:
    // 1. Return 1 judge here (prioritizing Chairman) to ensure coverage.
    // 2. After all matches are generated, run a second pass to fill slots 2 and 3.
    
    let selected = null;
    if (chairmen.length > 0) {
        selected = chairmen[0];
    } else if (others.length > 0) {
        selected = others[0];
    }

    return selected ? [selected] : [];
};

// Check if two teams are from the same school
const areSameSchool = (t1, t2) => {
    // Check IDs
    if (t1 && t2 && t1.schoolId && t2.schoolId && t1.schoolId === t2.schoolId) return true;
    
    // Check Names
    if (t1 && t2 && t1.schoolName && t2.schoolName) {
        if (t1.schoolName.trim().toLowerCase() === t2.schoolName.trim().toLowerCase()) return true;
    }
    
    return false;
};

// Global allocator to fill extra judge slots (2nd, 3rd, and 4th for eikonikes)
const fillExtraJudgeSlots = (matches, allJudges, usedJudgeIds, teams, skipSchoolConflicts = false, isEikonikes = false) => {
    // Identify matches that have 1 judge and need more (panel of 3)
    // We only add judges if we can reach 3 (or maybe 2 if user insists on "as many as possible", but 3 is standard).
    // User said "fill as many positions as you can".
    
    // Let's try to add judges one by one to matches until we run out.
    // Priority: Give 2nd judge to all matches, then 3rd? 
    // Or give 2nd and 3rd to Match A, then Match B?
    // Usually panels are 3. 2 is bad.
    // But let's follow "fill as many as possible".
    
    // Shuffle matches to distribute extra judges randomly/fairly
    const shuffledMatches = shuffle([...matches]);
    
    const normalize = (str) => str ? str.trim().toLowerCase() : '';

    const checkConflict = (team, judge) => {
        if (skipSchoolConflicts) return false;
        if (!team) return false;
        if (team.schoolId && judge.schoolId && team.schoolId === judge.schoolId) return true;
        if (team.schoolName && judge.schoolName && normalize(team.schoolName) === normalize(judge.schoolName)) return true;
        return false;
    };

    for (const match of shuffledMatches) {
        if (!match.team1Id && !match.team2Id) continue; // Bye
        // match might have only team1Id (Protreptikoi) or both
        
        if (!match.judgeId) continue; // Skip if didn't even get 1st judge (shouldn't happen if logic works)

        // Try to add judge 2
        if (!match.judgeId2) {
             const t1 = teams.find(t => t.id === match.team1Id);
             const t2 = teams.find(t => t.id === match.team2Id);
             
             // Find candidates
             const available = allJudges.filter(j => !usedJudgeIds.has(j.id));
             const candidates = available.filter(j => {
                return !checkConflict(t1, j) && !checkConflict(t2, j);
             });
             
             if (candidates.length > 0) {
                 // Pick random
                 const pick = candidates[Math.floor(Math.random() * candidates.length)];
                 match.judgeId2 = pick.id;
                 usedJudgeIds.add(pick.id);
             }
        }
    }

    // Pass for judge 3
    for (const match of shuffledMatches) {
        if (!match.team1Id && !match.team2Id) continue;
        if (!match.judgeId || !match.judgeId2) continue; 

        if (!match.judgeId3) {
             const t1 = teams.find(t => t.id === match.team1Id);
             const t2 = teams.find(t => t.id === match.team2Id);
             
             const available = allJudges.filter(j => !usedJudgeIds.has(j.id));
             const candidates = available.filter(j => {
                return !checkConflict(t1, j) && !checkConflict(t2, j);
             });
             
             if (candidates.length > 0) {
                 const pick = candidates[Math.floor(Math.random() * candidates.length)];
                 match.judgeId3 = pick.id;
                 usedJudgeIds.add(pick.id);
             }
        }
    }

    // Pass for judge 4 (eikonikes only)
    if (isEikonikes) {
        for (const match of shuffledMatches) {
            if (!match.team1Id && !match.team2Id) continue;
            if (!match.judgeId || !match.judgeId2 || !match.judgeId3) continue;

            if (!match.judgeId4) {
                 const t1 = teams.find(t => t.id === match.team1Id);
                 const t2 = teams.find(t => t.id === match.team2Id);
                 
                 const available = allJudges.filter(j => !usedJudgeIds.has(j.id));
                 const candidates = available.filter(j => {
                    return !checkConflict(t1, j) && !checkConflict(t2, j);
                 });
                 
                 if (candidates.length > 0) {
                     const pick = candidates[Math.floor(Math.random() * candidates.length)];
                     match.judgeId4 = pick.id;
                     usedJudgeIds.add(pick.id);
                 }
            }
        }
    }
};

// Specific logic for Protreptikoi (Group Performance)
export const generateProtreptikoiPairings = (teams, judges, classes) => {
    const matches = [];
    const usedJudgeIds = new Set();
    const usedClassIds = new Set();
    
    // Group students into rooms of 5-6
    const shuffledTeams = shuffle([...teams]);
    const totalTeams = shuffledTeams.length;
    
    // Calculate optimal grouping
    // We want groups of 5 or 6.
    // If we have N students, we want K rooms.
    // K = ceil(N / 6).
    // Then we distribute N students into K rooms.
    const numRooms = Math.ceil(totalTeams / 6);
    const groups = [];
    
    if (numRooms === 0) return [];

    // Initialize groups
    for (let i = 0; i < numRooms; i++) {
        groups.push([]);
    }

    // Distribute students round-robin to ensure balance
    shuffledTeams.forEach((team, index) => {
        const groupIndex = index % numRooms;
        groups[groupIndex].push(team);
    });

    const getRoom = () => {
        const available = classes.filter(c => !usedClassIds.has(c.id));
        if (available.length > 0) {
            usedClassIds.add(available[0].id);
            return available[0].id;
        }
        return null;
    };

    // For each group (Room), assign 3 judges and create matches
    for (const group of groups) {
        const roomId = getRoom();
        
        // Find 3 judges for this room
        // We need to check conflicts for ALL students in the group against the judges
        // This is tricky with `findJudges` which takes team1/team2.
        // We'll write a custom finder here or adapt.
        
        let roomJudges = [];
        
        // Try to find 3 judges who don't conflict with ANY student in the room
        // This might be hard if strict. Relax if needed?
        // Let's try strict first.
        
        const availableJudges = judges.filter(j => !usedJudgeIds.has(j.id));
        const candidates = availableJudges.filter(j => {
            // Check conflict with any student in group
            const hasConflict = group.some(t => t.schoolId && j.schoolId && t.schoolId === j.schoolId);
            return !hasConflict;
        });

        // Shuffle candidates
        shuffle(candidates);

        // Pick up to 3
        // Prioritize Chairman for slot 1 if possible
        const chairmen = candidates.filter(j => j.isChairman);
        const others = candidates.filter(j => !j.isChairman);
        
        if (chairmen.length > 0) {
            roomJudges.push(chairmen[0]);
            // Remove from others if present (it is)
            // Actually just rebuild list or track used
        }
        
        // Fill remaining slots
        const remainingNeeded = 3 - roomJudges.length;
        const potentialOthers = candidates.filter(c => !roomJudges.includes(c));
        
        for (let i = 0; i < remainingNeeded; i++) {
            if (potentialOthers[i]) {
                roomJudges.push(potentialOthers[i]);
            }
        }
        
        // Mark judges as used
        roomJudges.forEach(j => usedJudgeIds.add(j.id));

        // Create match entries for each student in the group
        // All sharing the same judges and room
        for (const team of group) {
            matches.push({
                id: Date.now().toString() + '_' + Math.random().toString(36).substr(2, 9),
                team1Id: team.id,
                team2Id: null, // No opponent
                judgeId: roomJudges[0] ? roomJudges[0].id : null,
                judgeId2: roomJudges[1] ? roomJudges[1].id : null,
                judgeId3: roomJudges[2] ? roomJudges[2].id : null,
                judgeId4: null,
                classId: roomId
            });
        }
    }

    return matches;
};

export const generateRound1Pairings = (teams, judges, classes, autoAssignJudges = true, isProtreptikoi = false, isEikonikes = false) => {
  if (isProtreptikoi) {
      return generateProtreptikoiPairings(teams, judges, classes);
  }

  const juniorTeams = teams.filter(t => t.category === 'junior');
  const seniorTeams = teams.filter(t => t.category === 'senior');
  const otherTeams = teams.filter(t => t.category !== 'junior' && t.category !== 'senior');

  const matches = [];
  const usedJudgeIds = new Set();
  const usedClassIds = new Set();
  
  const getRoom = () => {
      const available = classes.filter(c => !usedClassIds.has(c.id));
      if (available.length > 0) {
          usedClassIds.add(available[0].id);
          return available[0].id;
      }
      return null; 
  };

  const pairGroup = (group) => {
      let shuffled = shuffle([...group]);
      
      let bestShuffled = shuffled;
      let minConflicts = group.length;

      for(let attempt = 0; attempt < 20; attempt++) {
          const currentShuffled = shuffle([...group]);
          let conflicts = 0;
          for(let i = 0; i < currentShuffled.length; i += 2) {
              if (i + 1 < currentShuffled.length) {
                  if (areSameSchool(currentShuffled[i], currentShuffled[i+1])) {
                      conflicts++;
                  }
              }
          }
          if (conflicts < minConflicts) {
              minConflicts = conflicts;
              bestShuffled = currentShuffled;
          }
          if (minConflicts === 0) break;
      }
      
      shuffled = bestShuffled;

      for (let i = 0; i < shuffled.length; i += 2) {
          if (i + 1 < shuffled.length) {
              const t1 = shuffled[i];
              const t2 = shuffled[i+1];
              
              let assignedJudges = [];
              if (autoAssignJudges) {
                  assignedJudges = findJudges(judges, usedJudgeIds, t1, t2);
                  assignedJudges.forEach(j => usedJudgeIds.add(j.id));
              }

              matches.push({
                  id: Date.now().toString() + '_' + Math.random().toString(36).substr(2, 9),
                  team1Id: t1.id,
                  team2Id: t2.id,
                  judgeId: assignedJudges[0] ? assignedJudges[0].id : null,
                  judgeId2: null,
                  judgeId3: null,
                  judgeId4: null,
                  classId: getRoom()
              });
          } else {
              matches.push({
                  id: Date.now().toString() + '_' + Math.random().toString(36).substr(2, 9),
                  team1Id: shuffled[i].id,
                  team2Id: null,
                  judgeId: null,
                  judgeId2: null,
                  judgeId3: null,
                  judgeId4: null,
                  classId: null
              });
          }
      }
  };

  if (juniorTeams.length > 0) pairGroup(juniorTeams);
  if (seniorTeams.length > 0) pairGroup(seniorTeams);
  if (otherTeams.length > 0) pairGroup(otherTeams);

  if (autoAssignJudges) {
      fillExtraJudgeSlots(matches, judges, usedJudgeIds, teams, false, isEikonikes);
  }

  return matches;
};

export const generateRound2Pairings = (standings, judges, classes, isEikonikes = false) => {
    return generateRankedPairings(standings, judges, classes, 'r2', isEikonikes);
};

export const generateRound3Pairings = (standings, judges, classes, isEikonikes = false) => {
    const juniorStandings = standings.filter(s => s.category === 'junior');
    const seniorStandings = standings.filter(s => s.category === 'senior');
    const otherStandings = standings.filter(s => s.category !== 'junior' && s.category !== 'senior');

    const matches = [];
    const usedJudgeIds = new Set();
    const usedClassIds = new Set();
    const skipConflicts = isEikonikes;
    const teams = standings.map(s => ({ id: s.teamId || s.id, schoolId: s.schoolId, schoolName: s.schoolName }));

    const getRoom = () => {
        const available = classes.filter(c => !usedClassIds.has(c.id));
        if (available.length > 0) {
            usedClassIds.add(available[0].id);
            return available[0].id;
        }
        return null;
    };

    const pairCategory = (categoryStandings) => {
        const group2 = categoryStandings.filter(s => s.wins >= 2).sort((a, b) => b.points - a.points);
        const group1 = categoryStandings.filter(s => s.wins >= 1 && s.wins < 2).sort((a, b) => b.points - a.points);
        const group0 = categoryStandings.filter(s => s.wins < 1).sort((a, b) => b.points - a.points);

        const pairList = (list, label) => {
            let i = 0;
            let j = list.length - 1;
            while (i < j) {
                const t1 = { id: list[i].teamId || list[i].id, schoolId: list[i].schoolId, schoolName: list[i].schoolName };
                const t2 = { id: list[j].teamId || list[j].id, schoolId: list[j].schoolId, schoolName: list[j].schoolName };
                
                let assignedJudges = findJudges(judges, usedJudgeIds, t1, t2, skipConflicts);
                assignedJudges.forEach(j => usedJudgeIds.add(j.id));

                matches.push({
                    id: `r3_${label}_${Math.random().toString(36).substr(2, 5)}`,
                    team1Id: t1.id,
                    team2Id: t2.id,
                    judgeId: assignedJudges[0] ? assignedJudges[0].id : null,
                    judgeId2: null,
                    judgeId3: null,
                    judgeId4: null,
                    classId: getRoom()
                });
                i++;
                j--;
            }
            if (i === j) {
                matches.push({
                    id: `r3_${label}_bye_${Math.random().toString(36).substr(2, 5)}`,
                    team1Id: list[i].teamId || list[i].id,
                    team2Id: null,
                    judgeId: null,
                    judgeId2: null,
                    judgeId3: null,
                    judgeId4: null,
                    classId: null
                });
            }
        };

        if(group2.length > 0) pairList(group2, 'high');
        if(group1.length > 0) pairList(group1, 'mid');
        if(group0.length > 0) pairList(group0, 'low');
    };

    if (juniorStandings.length > 0) pairCategory(juniorStandings);
    if (seniorStandings.length > 0) pairCategory(seniorStandings);
    if (otherStandings.length > 0) pairCategory(otherStandings);

    fillExtraJudgeSlots(matches, judges, usedJudgeIds, teams, skipConflicts, isEikonikes);

    return matches;
};

// Generic ranking pairing (Round 2)
const generateRankedPairings = (standings, judges, classes, roundPrefix, isEikonikes = false) => {
    const juniorStandings = standings.filter(s => s.category === 'junior');
    const seniorStandings = standings.filter(s => s.category === 'senior');
    const otherStandings = standings.filter(s => s.category !== 'junior' && s.category !== 'senior');

    const matches = [];
    const usedJudgeIds = new Set();
    const usedClassIds = new Set();
    const skipConflicts = isEikonikes;
    
    const teams = standings.map(s => ({ id: s.teamId || s.id, schoolId: s.schoolId, schoolName: s.schoolName }));

    const getRoom = () => {
        const available = classes.filter(c => !usedClassIds.has(c.id));
        if (available.length > 0) {
            usedClassIds.add(available[0].id);
            return available[0].id;
        }
        return null;
    };

    const pairCategory = (categoryStandings) => {
        let winners = categoryStandings.filter(s => s.wins > 0).sort((a, b) => b.points - a.points);
        let losers = categoryStandings.filter(s => s.wins === 0).sort((a, b) => b.points - a.points);
        // Eikonikes: first loser joins winners group only when there's an odd count (to avoid byes)
        if (isEikonikes && losers.length > 0 && (winners.length % 2 === 1 || losers.length % 2 === 1)) {
            winners = [...winners, losers[0]];
            losers = losers.slice(1);
        }

        const pairList = (list, groupName) => {
            let i = 0;
            let j = list.length - 1;
            while (i < j) {
                const item1 = list[i];
                const item2 = list[j];
                
                const t1 = { id: item1.teamId, schoolId: item1.schoolId, schoolName: item1.schoolName };
                const t2 = { id: item2.teamId, schoolId: item2.schoolId, schoolName: item2.schoolName };

                if (!t1.id || !t2.id) {
                    console.error("Missing team ID in pairing:", item1, item2);
                    // Fallback: try to use 'id' if 'teamId' is missing (in case standings structure is different)
                    if (!t1.id && item1.id) t1.id = item1.id;
                    if (!t2.id && item2.id) t2.id = item2.id;
                }

                let assignedJudges = findJudges(judges, usedJudgeIds, t1, t2, skipConflicts);
                assignedJudges.forEach(j => usedJudgeIds.add(j.id));

                matches.push({
                    id: `${roundPrefix}_${groupName}_${Math.random().toString(36).substr(2, 5)}`,
                    team1Id: t1.id,
                    team2Id: t2.id,
                    judgeId: assignedJudges[0] ? assignedJudges[0].id : null,
                    judgeId2: null,
                    judgeId3: null,
                    judgeId4: null,
                    classId: getRoom()
                });
                i++;
                j--;
            }
            if (i === j) {
                const item = list[i];
                const t1 = { id: item.teamId || item.id, schoolId: item.schoolId }; // Fallback to item.id
                
                matches.push({
                    id: `${roundPrefix}_${groupName}_bye_${Math.random().toString(36).substr(2, 5)}`,
                    team1Id: t1.id,
                    team2Id: null,
                    judgeId: null,
                    judgeId2: null,
                    judgeId3: null,
                    judgeId4: null,
                    classId: null
                });
            }
        };

        pairList(winners, 'w');
        pairList(losers, 'l');
    };

    if (juniorStandings.length > 0) pairCategory(juniorStandings);
    if (seniorStandings.length > 0) pairCategory(seniorStandings);
    if (otherStandings.length > 0) pairCategory(otherStandings);

    fillExtraJudgeSlots(matches, judges, usedJudgeIds, teams, skipConflicts, isEikonikes);

    return matches;
};
