import { useState } from 'react';
import { login } from '../api.js';

export default function Login({ onLogin, onSwitchToRegister }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    try {
      await login(username, password);
      await onLogin();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <form className="card login" onSubmit={handleSubmit}>
      <h1>Connexion</h1>
      <label>
        Identifiant
        <input
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="username"
          required
        />
      </label>
      <label>
        Mot de passe
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          required
        />
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      <button type="submit">Se connecter</button>
      <p className="muted">
        Pas encore de compte ?{' '}
        <button type="button" className="link" onClick={onSwitchToRegister}>
          Créer un compte
        </button>
      </p>
    </form>
  );
}
