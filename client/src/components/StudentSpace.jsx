import { useEffect, useState } from 'react';
import { getGrades, reportUrl } from '../api.js';
import GradesTable from './GradesTable.jsx';

export default function StudentSpace({ user }) {
  const [grades, setGrades] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getGrades(user.student_id)
      .then(setGrades)
      .catch((err) => setError(err.message));
  }, [user.student_id]);

  return (
    <section className="card">
      <div className="card-header">
        <h1>Mes notes</h1>
        <a href={reportUrl(user.student_id)} target="_blank" rel="noreferrer">
          Voir mon bulletin
        </a>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {grades && <GradesTable grades={grades} />}
    </section>
  );
}
