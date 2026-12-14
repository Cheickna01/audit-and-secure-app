import { useState } from 'react';

// Création si grade est null, modification sinon
export default function GradeForm({ grade, onSave, onCancel }) {
  const [subject, setSubject] = useState(grade?.subject ?? '');
  const [value, setValue] = useState(grade?.value ?? '');
  const [comment, setComment] = useState(grade?.comment ?? '');
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    try {
      await onSave({ subject, value: Number(value), comment });
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <form className="grade-form" onSubmit={handleSubmit}>
      <h3>{grade ? 'Modifier la note' : 'Ajouter une note'}</h3>
      <div className="fields">
        <label>
          Matière
          <input value={subject} onChange={(e) => setSubject(e.target.value)} required />
        </label>
        <label>
          Note sur 20
          <input
            type="number"
            min="0"
            max="20"
            step="0.25"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            required
          />
        </label>
        <label className="wide">
          Commentaire
          <input value={comment} onChange={(e) => setComment(e.target.value)} />
        </label>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="actions">
        <button type="submit">{grade ? 'Enregistrer' : 'Ajouter'}</button>
        {grade && (
          <button type="button" className="secondary" onClick={onCancel}>
            Annuler
          </button>
        )}
      </div>
    </form>
  );
}
