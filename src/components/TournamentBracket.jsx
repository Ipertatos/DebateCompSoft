import React from 'react';

export const TournamentBracket = ({ rounds, matches, teams }) => {
  return (
    <div className="flex overflow-x-auto gap-8 p-4">
      {rounds.map((round) => {
        const roundMatches = matches.filter(m => m.roundId === round.id);
        return (
          <div key={round.id} className="flex-shrink-0 w-64">
            <h3 className="text-center font-bold mb-4 dark:text-white">{round.name}</h3>
            <div className="space-y-4">
              {roundMatches.map((match, matchIndex) => {
                const t1 = teams.find(t => t.id === match.team1Id);
                const t2 = teams.find(t => t.id === match.team2Id);
                return (
                  <div key={match.id} className="border rounded bg-white dark:bg-gray-800 dark:border-gray-600 shadow-sm p-2 relative">
                    {/* Connector lines could be added with CSS pseudo-elements if we had exact heights, 
                        but for a simple dynamic list, just the boxes are good enough for "Visual Bracket" */}
                    <div className={`p-2 border-b dark:border-gray-700 ${!t2 ? 'text-gray-400' : ''}`}>
                      <span className="dark:text-gray-200 text-sm font-semibold">{t1?.name || 'Bye'}</span>
                    </div>
                    <div className="p-2">
                      <span className="dark:text-gray-200 text-sm font-semibold">{t2?.name || 'Bye'}</span>
                    </div>
                    <div className="absolute right-2 top-1/2 transform -translate-y-1/2 text-xs text-gray-400">
                        M{matchIndex + 1}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
};

