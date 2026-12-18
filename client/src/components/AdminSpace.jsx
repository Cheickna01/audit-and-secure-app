import { useEffect, useState } from 'react';
import {
  approveRegistration,
  createClass,
  getAdminOverview,
  getRegistrations,
  rejectRegistration,
} from '../api.js';

const ROLE_LABEL = { student: 'Élève', teacher: 'Enseignant' };
const STATUS_LABEL = { pending: 'En attente', approved: 'Validée', rejected: 'Rejetée' };

export default function AdminSpace() {
  const [overview, setOverview] = useState(null);
  const [registrations, setRegistrations] = useState([]);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  async function load() {
    try {
      const [ov, regs] = await Promise.all([getAdminOverview(), getRegistrations()]);
      setOverview(ov);
      setRegistrations(regs);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleDecision(id, action) {
    setBusyId(id);
    setError('');
    try {
      await (action === 'approve' ? approveRegistration(id) : rejectRegistration(id));
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  if (!overview) {
    return (
      <section className="card">
        {error ? <p className="error" role="alert">{error}</p> : <p>Chargement du tableau de bord…</p>}
      </section>
    );
  }

  const { stats, classes, teachers, students } = overview;
  const pending = registrations.filter((r) => r.status === 'pending');
  const processed = registrations.filter((r) => r.status !== 'pending');

  return (
    <div className="admin">
      <section className="card">
        <h1>Tableau de bord</h1>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="stats">
          <Stat label="Élèves" value={stats.students} />
          <Stat label="Enseignants" value={stats.teachers} />
          <Stat label="Classes" value={stats.classes} />
          <Stat label="Notes" value={stats.grades} />
          <Stat label="Demandes en attente" value={stats.pendingRegistrations} />
        </div>
      </section>

      <section className="card">
        <h2>Demandes d'inscription</h2>
        {pending.length === 0 ? (
          <p>Aucune demande en attente.</p>
        ) : (
          <ul className="requests">
            {pending.map((r) => (
              <li key={r.id}>
                <div>
                  <strong>{r.full_name}</strong>{' '}
                  <span className="muted">
                    {ROLE_LABEL[r.role] || r.role} · {r.username}
                    {r.target_class_name ? ` · ${r.target_class_name}` : ''}
                  </span>
                </div>
                <div className="actions">
                  <button
                    type="button"
                    disabled={busyId === r.id}
                    onClick={() => handleDecision(r.id, 'approve')}
                  >
                    Valider
                  </button>
                  <button
                    type="button"
                    className="secondary"
                    disabled={busyId === r.id}
                    onClick={() => handleDecision(r.id, 'reject')}
                  >
                    Rejeter
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        {processed.length > 0 && (
          <details>
            <summary>Demandes déjà traitées ({processed.length})</summary>
            <ul className="requests muted">
              {processed.map((r) => (
                <li key={r.id}>
                  <span>
                    {r.full_name} · {ROLE_LABEL[r.role] || r.role} · {r.username}
                  </span>
                  <span>{STATUS_LABEL[r.status] || r.status}</span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      <NewClass teachers={teachers} onCreated={load} />

      <section className="card">
        <h2>Classes</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Classe</th><th>Enseignant</th></tr>
            </thead>
            <tbody>
              {classes.map((c) => (
                <tr key={c.id}>
                  <td>{c.name}</td>
                  <td>{c.teacher_name || <span className="muted">Sans professeur</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <h2>Élèves</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Nom</th><th>Classe</th><th>Notes</th><th>Moyenne</th></tr>
            </thead>
            <tbody>
              {students.map((s) => (
                <tr key={s.id}>
                  <td>{s.full_name}</td>
                  <td>{s.class_name}</td>
                  <td className="value">{s.grades_count}</td>
                  <td className="value">{s.average == null ? '—' : `${s.average} / 20`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div className="stat">
      <span className="stat-value">{value}</span>
      <span className="muted">{label}</span>
    </div>
  );
}

function NewClass({ teachers, onCreated }) {
  const [name, setName] = useState('');
  const [teacherId, setTeacherId] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSuccess('');
    try {
      await createClass({ name, teacherId: teacherId || undefined });
      setSuccess(`Classe « ${name} » créée.`);
      setName('');
      setTeacherId('');
      await onCreated();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section className="card">
      <h2>Créer une classe</h2>
      <form className="search" onSubmit={handleSubmit}>
        <label>
          Nom de la classe
          <input value={name} onChange={(e) => setName(e.target.value)} required />
        </label>
        <label>
          Enseignant (optionnel)
          <select value={teacherId} onChange={(e) => setTeacherId(e.target.value)}>
            <option value="">— Aucun pour l'instant —</option>
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.full_name}
              </option>
            ))}
          </select>
        </label>
        <button type="submit">Créer</button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
      {success && <p className="success" role="status">{success}</p>}
    </section>
  );
}
