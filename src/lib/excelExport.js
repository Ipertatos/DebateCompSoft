import * as XLSX from 'xlsx';

export const exportJudgesToExcel = (judges, schools, classes) => {
  const data = judges.map(j => {
    const school = schools.find(s => s.id === j.schoolId);
    const room = classes.find(c => c.id === j.assignedClassId);
    return {
      'Όνομα': j.name,
      'PIN': j.pin,
      'Σχολείο': school ? school.name : '-',
      'Αίθουσα': room ? room.name : '-'
    };
  });

  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Judges");
  XLSX.writeFile(wb, "Judges.xlsx");
};

export const exportScoresToExcel = (scores, students, teams, judges, rounds) => {
  const data = scores.map(score => {
    const student = students.find(s => s.id === score.studentId);
    const team = teams.find(t => t.id === student?.teamId);
    const judge = judges.find(j => j.id === score.judgeId);
    const round = rounds.find(r => r.id === score.roundId);

    // Flatten criteria scores
    const criteria = score.criteriaScores || {};
    const flatCriteria = {};
    Object.keys(criteria).forEach(key => {
        flatCriteria[key] = criteria[key];
    });

    return {
      'Μαθητής': student?.name || '-',
      'Ομάδα': team?.name || '-',
      'Κριτής': judge?.name || '-',
      'Γύρος': round?.name || '-',
      'Θέση': score.speakerRole || '-',
      'Βαθμολογία': score.scoreValue,
      ...flatCriteria
    };
  });

  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Scores");
  XLSX.writeFile(wb, "Scores.xlsx");
};

export const exportStandingsToExcel = (data, type, filename) => {
    // type: 'team' or 'speaker'
    const formattedData = data.map((item, index) => {
        if (type === 'team') {
            return {
                '#': index + 1,
                'Ομάδα': item.name,
                'Νίκες': item.wins,
                'Πόντοι': item.points.toFixed(1)
            };
        } else {
            return {
                '#': index + 1,
                'Μαθητής': item.name,
                'Ομάδα': item.teamName || '-',
                'M.O. Βαθμών': item.avgScore.toFixed(2),
                'Σύνολο Πόντων': item.totalScore || 0
            };
        }
    });

    const ws = XLSX.utils.json_to_sheet(formattedData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Standings");
    XLSX.writeFile(wb, `${filename}.xlsx`);
};
