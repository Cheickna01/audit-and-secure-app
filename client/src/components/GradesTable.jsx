// Tableau de notes. La colonne « Modifier » n'apparaît que si onEdit est fourni.
export default function GradesTable({ grades, onEdit }) {
  if (grades.length === 0) return <p>Aucune note pour le moment.</p>;

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Matière</th>
            <th>Note</th>
            <th>Commentaire</th>
            {onEdit && <th>Action</th>}
          </tr>
        </thead>
        <tbody>
          {grades.map((grade) => (
            <tr key={grade.id}>
              <td>{grade.subject}</td>
              <td className="value">{grade.value.toLocaleString('fr-FR')} / 20</td>
              {/* VULNÉRABLE (faille 3 - XSS) : le commentaire est interprété comme du HTML */}
              <td dangerouslySetInnerHTML={{ __html: grade.comment }} />
              {onEdit && (
                <td>
                  <button type="button" className="secondary" onClick={() => onEdit(grade)}>
                    Modifier
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
