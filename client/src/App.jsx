import { useEffect, useState } from 'react';
import { getMe, logout } from './api.js';
import Login from './components/Login.jsx';
import StudentSpace from './components/StudentSpace.jsx';
import TeacherSpace from './components/TeacherSpace.jsx';

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Au chargement, reprend la session si elle existe encore
  useEffect(() => {
    getMe()
      .then(setUser)
      .catch((err) => {
        if (err.status !== 401) setError(err.message);
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleLogin() {
    setUser(await getMe());
    setError('');
  }

  async function handleLogout() {
    try {
      await logout();
      setUser(null);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) return <p className="loading">Chargement…</p>;

  return (
    <>
      <header className="topbar">
        <strong>Gestion d'école</strong>
        {user && (
          <div className="topbar-user">
            <span>
              {user.full_name} ({user.role === 'teacher' ? 'enseignant' : 'élève'})
            </span>
            <button type="button" className="secondary" onClick={handleLogout}>
              Se déconnecter
            </button>
          </div>
        )}
      </header>
      <main>
        {error && <p className="error" role="alert">{error}</p>}
        {!user && <Login onLogin={handleLogin} />}
        {user?.role === 'student' && <StudentSpace user={user} />}
        {user?.role === 'teacher' && <TeacherSpace />}
      </main>
    </>
  );
}
