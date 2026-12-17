const express = require('express');
const db = require('../db/connection');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);

// Renvoie un message d'erreur, ou null si la note est valide
function checkGrade({ subject, value, comment = '' }) {
  if (typeof subject !== 'string' || !subject.trim()) return 'Matière requise';
  if (typeof value !== 'number' || value < 0 || value > 20) return 'La note doit être un nombre entre 0 et 20';
  if (typeof comment !== 'string') return 'Commentaire invalide';
  return null;
}

// Un enseignant ou un administrateur accède à tout élève ; un élève, uniquement à lui-même.
function canReadStudent(req) {
  return (
    req.user.role === 'teacher' ||
    req.user.role === 'admin' ||
    req.user.student_id === Number(req.params.id)
  );
}

router.get('/classes', (req, res) => {
  res.json(db.prepare(
    `SELECT c.id, c.name, u.full_name AS teacher
     FROM classes c JOIN users u ON u.id = c.teacher_id
     ORDER BY c.name`
  ).all());
});

// Liste des élèves, avec recherche par nom : /api/students?search=ali
// VULNÉRABLE (faille 1 - contrôle d'accès) : le rôle n'est pas vérifié
router.get('/students', (req, res) => {
  const search = req.query.search || '';

  // VULNÉRABLE (faille 2 - injection SQL) : search est concaténé dans la requête
  res.json(db.prepare(
    `SELECT s.id, u.full_name, c.name AS class_name
     FROM students s
     JOIN users u ON u.id = s.user_id
     JOIN classes c ON c.id = s.class_id
     WHERE u.full_name LIKE '%${search}%'`
  ).all());
});

// VULNÉRABLE (faille 1 - contrôle d'accès) : un élève peut lire les notes d'un autre
router.get('/students/:id/grades', (req, res) => {
  // VULNÉRABLE (faille 2 - injection SQL) : id est concaténé dans la requête
  res.json(db.prepare(
    `SELECT id, subject, value, comment, created_at
     FROM grades WHERE student_id = ${req.params.id}`
  ).all());
});

// VULNÉRABLE (faille 1 - contrôle d'accès) : un élève peut créer une note
router.post('/students/:id/grades', (req, res) => {
  const error = checkGrade(req.body);
  if (error) return res.status(400).json({ error });
  const { subject, value, comment = '' } = req.body;

  // VULNÉRABLE (faille 2 - injection SQL) : les valeurs sont concaténées
  const result = db.prepare(
    `INSERT INTO grades (student_id, teacher_id, subject, value, comment)
     VALUES (${req.params.id}, ${req.user.id}, '${subject}', ${value}, '${comment}')`
  ).run();
  res.status(201).json({ id: result.lastInsertRowid });
});

// VULNÉRABLE (faille 1 - contrôle d'accès) : un élève peut modifier une note
router.put('/grades/:id', (req, res) => {
  const error = checkGrade(req.body); 
  if (error) return res.status(400).json({ error });
  const { subject, value, comment = '' } = req.body;

  // VULNÉRABLE (faille 2 - injection SQL) : les valeurs sont concaténées
  const result = db.prepare(
    `UPDATE grades SET subject = '${subject}', value = ${value}, comment = '${comment}'
     WHERE id = ${req.params.id}`
  ).run();
  if (result.changes === 0) return res.status(404).json({ error: 'Note introuvable' });
  res.json({ updated: result.changes });
});

// Bulletin imprimable, en HTML
// VULNÉRABLE (faille 1 - contrôle d'accès) : un élève peut ouvrir le bulletin d'un autre
router.get('/students/:id/report', (req, res) => {
  // VULNÉRABLE (faille 2 - injection SQL) : id est concaténé dans les requêtes
  const student = db.prepare(
    `SELECT u.full_name, c.name AS class_name
     FROM students s
     JOIN users u ON u.id = s.user_id
     JOIN classes c ON c.id = s.class_id
     WHERE s.id = ${req.params.id}`
  ).get();
  if (!student) return res.status(404).json({ error: 'Élève introuvable' });

  const grades = db.prepare(
    `SELECT subject, value, comment FROM grades WHERE student_id = ${req.params.id}`
  ).all();

  // VULNÉRABLE (faille 3 - XSS) : les données sont insérées dans le HTML sans échappement
  const rows = grades
    .map((g) => `<tr><td>${g.subject}</td><td>${g.value}/20</td><td>${g.comment}</td></tr>`)
    .join('\n');

  res.send(`<!DOCTYPE html>
<html lang="fr">
<head><meta charset="UTF-8"><title>Bulletin</title></head>
<body>
<h1>Bulletin de ${student.full_name} (${student.class_name})</h1>
<table border="1" cellpadding="6">
<tr><th>Matière</th><th>Note</th><th>Commentaire</th></tr>
${rows}
</table>
</body>
</html>`);
});

module.exports = router;
