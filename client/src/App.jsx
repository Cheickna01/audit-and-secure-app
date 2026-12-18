import { useEffect, useState } from 'react';
import { getMe, logout } from './api.js';
import Login from './components/Login.jsx';
import Register from './components/Register.jsx';
import StudentSpace from './components/StudentSpace.jsx';
import TeacherSpace from './components/TeacherSpace.jsx';
import AdminSpace from './components/AdminSpace.jsx';

const ROLE_LABEL = { student: 'élève', teacher: 'enseignant', admin: 'administrateur' };

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [authMode, setAuthMode] = useState('login');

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
    setAuthMode('login');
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
              {user.full_name} ({ROLE_LABEL[user.role] || user.role})
            </span>
            <button type="button" className="secondary" onClick={handleLogout}>
              Se déconnecter
            </button>
          </div>
        )}
      </header>
      <main>
        {error && <p className="error" role="alert">{error}</p>}
        {!user && authMode === 'login' && (
          <Login onLogin={handleLogin} onSwitchToRegister={() => setAuthMode('register')} />
        )}
        {!user && authMode === 'register' && (
          <Register onSwitchToLogin={() => setAuthMode('login')} />
        )}
        {user?.role === 'student' && <StudentSpace user={user} />}
        {user?.role === 'teacher' && <TeacherSpace />}
        {user?.role === 'admin' && <AdminSpace />}
      </main>
    </>
  );
}
