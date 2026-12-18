import { useEffect, useState } from 'react';
import { getPublicClasses, register } from '../api.js';

export default function Register({ onSwitchToLogin }) {
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('student');
  const [classId, setClassId] = useState('');
  const [classes, setClasses] = useState([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Les élèves choisissent n'importe quelle classe ;
  // les enseignants, seulement une classe encore sans professeur.
  useEffect(() => {
    setClassId('');
    getPublicClasses(role === 'teacher')
      .then(setClasses)
      .catch((err) => setError(err.message));
  }, [role]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSuccess('');
    try {
      const data = await register({
        fullName,
        username,
        password,
        role,
        classId: Number(classId),
      });
      setSuccess(data.message);
      setFullName('');
      setUsername('');
      setPassword('');
      setClassId('');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <form className="card login" onSubmit={handleSubmit}>
      <h1>Créer un compte</h1>

      <label>
        Nom complet
        <input value={fullName} onChange={(e) => setFullName(e.target.value)} required />
      </label>
      <label>
        Identifiant
        <input
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="username"
          minLength={3}
          required
        />
      </label>
      <label>
        Mot de passe
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password"
          minLength={6}
          required
        />
      </label>
      <label>
        Rôle
        <select value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="student">Élève</option>
          <option value="teacher">Enseignant</option>
        </select>
      </label>
      <label>
        Classe
        <select value={classId} onChange={(e) => setClassId(e.target.value)} required>
          <option value="">— Choisir une classe —</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      {role === 'teacher' && classes.length === 0 && (
        <p className="muted">Aucune classe sans professeur n'est disponible pour le moment.</p>
      )}

      {error && <p className="error" role="alert">{error}</p>}
      {success && <p className="success" role="status">{success}</p>}

      <button type="submit">Envoyer la demande</button>
      <p className="muted">
        Déjà un compte ?{' '}
        <button type="button" className="link" onClick={onSwitchToLogin}>
          Se connecter
        </button>
      </p>
    </form>
  );
}
