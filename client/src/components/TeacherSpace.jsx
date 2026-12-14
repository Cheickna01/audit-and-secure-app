import { useEffect, useState } from 'react';
import { createGrade, getClasses, getGrades, getStudents, reportUrl, updateGrade } from '../api.js';
import GradeForm from './GradeForm.jsx';
import GradesTable from './GradesTable.jsx';

export default function TeacherSpace() {
  const [classes, setClasses] = useState([]);
  const [students, setStudents] = useState([]);
  const [className, setClassName] = useState('');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([getClasses(), getStudents('')])
      .then(([classList, studentList]) => {
        setClasses(classList);
        setStudents(studentList);
      })
      .catch((err) => setError(err.message));
  }, []);

  async function handleSearch(event) {
    event.preventDefault();
    setError('');
    try {
      setStudents(await getStudents(search));
    } catch (err) {
      setError(err.message);
    }
  }

  const visible = students.filter((s) => !className || s.class_name === className);

  return (
    <div className="teacher">
      <section className="card">
        <h1>Élèves</h1>
        <label>
          Classe
          <select value={className} onChange={(e) => setClassName(e.target.value)}>
            <option value="">Toutes les classes</option>
            {classes.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name} ({c.teacher})
              </option>
            ))}
          </select>
        </label>
        <form className="search" onSubmit={handleSearch}>
          <label>
            Nom
            <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
          </label>
          <button type="submit">Rechercher</button>
        </form>
        {error && <p className="error" role="alert">{error}</p>}
        <ul className="students">
          {visible.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                aria-pressed={selected?.id === s.id}
                onClick={() => setSelected(s)}
              >
                <span>{s.full_name}</span>
                <span className="muted">{s.class_name}</span>
              </button>
            </li>
          ))}
        </ul>
        {visible.length === 0 && <p>Aucun élève trouvé.</p>}
      </section>

      {selected ? (
        <StudentGrades key={selected.id} student={selected} />
      ) : (
        <section className="card">
          <p>Choisissez un élève pour voir et saisir ses notes.</p>
        </section>
      )}
    </div>
  );
}

function StudentGrades({ student }) {
  const [grades, setGrades] = useState(null);
  const [editing, setEditing] = useState(null);
  const [formKey, setFormKey] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    getGrades(student.id)
      .then(setGrades)
      .catch((err) => setError(err.message));
  }, [student.id]);

  // Change la note en cours de modification et réinitialise le formulaire
  function openForm(grade) {
    setEditing(grade);
    setFormKey((k) => k + 1);
  }

  async function handleSave(values) {
    if (editing) {
      await updateGrade(editing.id, values);
    } else {
      await createGrade(student.id, values);
    }
    setGrades(await getGrades(student.id));
    openForm(null);
  }

  return (
    <section className="card">
      <div className="card-header">
        <h2>
          {student.full_name} <span className="muted">{student.class_name}</span>
        </h2>
        <a href={reportUrl(student.id)} target="_blank" rel="noreferrer">
          Voir le bulletin
        </a>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {grades && <GradesTable grades={grades} onEdit={openForm} />}
      <GradeForm key={formKey} grade={editing} onSave={handleSave} onCancel={() => openForm(null)} />
    </section>
  );
}
