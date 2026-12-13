import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useData } from '../context/DataContext';
import { User, Gavel, Moon, Sun, Plus, Trash2, ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function Landing() {
  const navigate = useNavigate();
  const { 
      login, 
      darkMode, toggleDarkMode, 
      competitions, addCompetition, removeCompetition, 
      currentCompetition, setCurrentCompetition,
      isLoading
  } = useData();
  
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  
  // Competition creation state
  const [isCreating, setIsCreating] = useState(false);
  const [newCompName, setNewCompName] = useState('');
  const [newCompLevel, setNewCompLevel] = useState('gymnasio');
  const [newCompType, setNewCompType] = useState('eikonikes');
  const [createCompPassword, setCreateCompPassword] = useState('');
  const [createCompError, setCreateCompError] = useState('');

  const [adminPassword, setAdminPassword] = useState('');
  const [showAdminLogin, setShowAdminLogin] = useState(false);

  const handleAdminLogin = (e) => {
    e.preventDefault();
    if (adminPassword === 'admin123') { // Default password
        login('admin');
        navigate('/admin');
    } else {
        setError('Λάθος κωδικός πρόσβασης');
    }
  };

  const handleJudgeLogin = (e) => {
    e.preventDefault();
    if (login('judge', pin)) {
      navigate('/judge');
    } else {
      setError('Λάθος PIN');
    }
  };

  const handleCreateCompetition = async (e) => {
      e?.preventDefault();
      if (!newCompName.trim()) return;
      if (createCompPassword !== 'admin123') { // Hardcoded for simplicity as requested
          setCreateCompError('Λάθος κωδικός πρόσβασης');
          return;
      }

      setCreateCompError('');
      const comp = await addCompetition(newCompName, new Date().toISOString(), newCompLevel, newCompType);
      setNewCompName('');
      setNewCompLevel('gymnasio');
      setNewCompType('eikonikes');
      setCreateCompPassword('');
      setIsCreating(false);
  };

  return (
    <div className="min-h-screen bg-gray-100 dark:bg-gray-900 flex items-center justify-center p-4 transition-colors duration-200">
      <div className="absolute top-4 right-4 flex items-center gap-2">
        <Link 
          to="/test" 
          className="text-xs text-gray-500 hover:text-blue-600 dark:hover:text-blue-400 underline"
          title="Δοκιμή λογικής"
        >
          🧪 Test
        </Link>
        <button 
          onClick={toggleDarkMode} 
          className="p-2 rounded-full bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors"
        >
          {darkMode ? <Sun className="w-5 h-5 text-yellow-400" /> : <Moon className="w-5 h-5 text-gray-700" />}
        </button>
      </div>

      <div className="bg-white dark:bg-gray-800 p-8 rounded-lg shadow-md w-full max-w-md space-y-8 dark:text-white transition-colors duration-200">
        <h1 className="text-2xl font-bold text-center text-blue-800 dark:text-blue-400">Αγώνες Επιχειρηματολογίας</h1>
        
        {!currentCompetition ? (
            <div className="space-y-4">
                <div className="flex justify-between items-center">
                    <h2 className="text-lg font-semibold">Επιλογή Διαγωνισμού</h2>
                    <button 
                        onClick={() => setIsCreating(!isCreating)}
                        className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-700 text-blue-600"
                        title="Νέος Διαγωνισμός"
                    >
                        <Plus className="w-5 h-5" />
                    </button>
                </div>

                {isCreating && (
                    <form onSubmit={handleCreateCompetition} className="flex flex-col gap-2 mb-4 animate-in fade-in slide-in-from-top-2">
                        <input 
                            value={newCompName}
                            onChange={e => setNewCompName(e.target.value)}
                            placeholder="Όνομα Διαγωνισμού"
                            className="w-full border p-2 rounded dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                            autoFocus
                            required
                        />
                        <div className="flex gap-2">
                             <select 
                                value={newCompLevel} 
                                onChange={e => setNewCompLevel(e.target.value)}
                                className="flex-1 border p-2 rounded dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                             >
                                 <option value="gymnasio">Γυμνάσιο</option>
                                 <option value="lykeio">Λύκειο</option>
                             </select>
                             <select 
                                value={newCompType} 
                                onChange={e => setNewCompType(e.target.value)}
                                className="flex-1 border p-2 rounded dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                             >
                                 <option value="eikonikes">Εικονικές (Διακριτές Ομάδες)</option>
                                 <option value="ditoi">Διττοί Λόγοι</option>
                                 <option value="protreptikoi">Προτρεπτικός</option>
                             </select>
                        </div>
                        <input
                            type="password"
                            value={createCompPassword}
                            onChange={e => { setCreateCompPassword(e.target.value); setCreateCompError(''); }}
                            placeholder="Κωδικός διαχειριστή για επιβεβαίωση"
                            className="w-full border p-2 rounded dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                            autoComplete="off"
                        />
                        {createCompError && <p className="text-red-500 text-sm">{createCompError}</p>}
                        <button 
                            type="submit"
                            className="bg-green-600 text-white px-3 py-2 rounded hover:bg-green-700 w-full"
                        >
                            Δημιουργία
                        </button>
                    </form>
                )}

                <div className="space-y-2 max-h-60 overflow-y-auto">
                    {competitions.length === 0 ? (
                        <p className="text-center text-gray-500 py-4">Δεν υπάρχουν διαγωνισμοί. Δημιουργήστε έναν!</p>
                    ) : (
                        competitions.map(comp => (
                            <div key={comp.id} className="flex items-center gap-2 group">
                                <button 
                                    onClick={() => setCurrentCompetition(comp)}
                                    className="flex-1 text-left p-3 rounded bg-gray-50 dark:bg-gray-700 hover:bg-blue-50 dark:hover:bg-blue-900/30 transition border dark:border-gray-600"
                                >
                                    <div className="font-bold">{comp.name}</div>
                                    <div className="text-xs text-gray-500">{new Date(comp.date).toLocaleDateString()}</div>
                                </button>
                            </div>
                        ))
                    )}
                </div>
            </div>
        ) : (
            <div className="space-y-4 animate-in fade-in slide-in-from-right-4">
              <div className="flex items-center gap-2 mb-4">
                  <button 
                    onClick={() => { setCurrentCompetition(null); setPin(''); setError(''); }}
                    className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded text-gray-500"
                  >
                      <ArrowLeft className="w-5 h-5" />
                  </button>
                  <div>
                      <div className="text-xs text-gray-500 uppercase">Επιλεγμενος Διαγωνισμος</div>
                      <div className="font-bold text-lg leading-tight">{currentCompetition.name}</div>
                  </div>
              </div>

              <div className="border-b dark:border-gray-700 pb-4 mb-4">
                <h2 className="text-xl font-bold mb-4 flex items-center gap-2 text-blue-600 dark:text-blue-400">
                  <Gavel className="w-6 h-6" />
                  Είσοδος Κριτή
                </h2>
                <form onSubmit={handleJudgeLogin} className="space-y-4">
                  <input
                    type="password"
                    autoComplete="off"
                    name="judge-pin-no-save"
                    placeholder={isLoading ? "Φόρτωση..." : "Εισάγετε PIN Κριτή"}
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    disabled={isLoading}
                    className="w-full border-2 p-3 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none dark:bg-gray-700 dark:border-gray-600 dark:text-white text-lg text-center tracking-widest disabled:opacity-50"
                  />
                  {error && !showAdminLogin && <p className="text-red-500 text-sm font-bold text-center">{error}</p>}
                  <button 
                    type="submit"
                    disabled={isLoading}
                    className="w-full bg-blue-600 text-white py-3 rounded-lg hover:bg-blue-700 transition font-bold text-lg shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isLoading ? "ΠΑΡΑΚΑΛΩ ΠΕΡΙΜΕΝΕΤΕ..." : "ΕΙΣΟΔΟΣ"}
                  </button>
                </form>
              </div>

              <div className="pt-2 text-center">
                {!showAdminLogin ? (
                    <button 
                        onClick={() => { setShowAdminLogin(true); setError(''); }}
                        className="text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 underline decoration-dotted flex items-center justify-center gap-1 mx-auto"
                    >
                        <User className="w-4 h-4" />
                        Διοργανωτής
                    </button>
                ) : (
                    <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg border dark:border-gray-700 mt-2 animate-in fade-in slide-in-from-top-2">
                        <h3 className="text-sm font-bold mb-2 dark:text-gray-300">Είσοδος Διοργανωτή</h3>
                        <form onSubmit={handleAdminLogin} className="space-y-2">
                            <input
                                type="password"
                                placeholder="Κωδικός Πρόσβασης"
                                value={adminPassword}
                                onChange={(e) => setAdminPassword(e.target.value)}
                                className="w-full border p-2 rounded text-sm dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                            />
                            {error && showAdminLogin && <p className="text-red-500 text-xs">{error}</p>}
                            <div className="flex gap-2">
                                <button 
                                    type="button"
                                    onClick={() => { setShowAdminLogin(false); setAdminPassword(''); setError(''); }}
                                    className="flex-1 bg-gray-300 text-gray-800 py-1 rounded text-sm hover:bg-gray-400 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600"
                                >
                                    Ακύρωση
                                </button>
                                <button 
                                    type="submit"
                                    className="flex-1 bg-gray-800 text-white py-1 rounded text-sm hover:bg-gray-900 dark:bg-gray-600 dark:hover:bg-gray-500"
                                >
                                    Είσοδος
                                </button>
                            </div>
                        </form>
                    </div>
                )}
              </div>
            </div>
        )}
      </div>
    </div>
  );
}
