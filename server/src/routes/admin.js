const express = require('express');
const db = require('../db/connection');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth, requireAdmin);

// Vue globale de la plateforme pour l'administrateur
router.get('/overview', (req, res) => {
  const stats = {
    students: db.prepare('SELECT COUNT(*) AS n FROM students').get().n,
    teachers: db.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'teacher'").get().n,
    classes: db.prepare('SELECT COUNT(*) AS n FROM classes').get().n,
    grades: db.prepare('SELECT COUNT(*) AS n FROM grades').get().n,
    pendingRegistrations: db
      .prepare("SELECT COUNT(*) AS n FROM registration_requests WHERE status = 'pending'")
      .get().n,
  };

  const classes = db
    .prepare(
      `SELECT c.id, c.name, u.full_name AS teacher_name, u.username AS teacher_username
       FROM classes c
       LEFT JOIN users u ON u.id = c.teacher_id
       ORDER BY c.name`
    )
    .all();

  const teachers = db
    .prepare(
      `SELECT u.id, u.username, u.full_name, GROUP_CONCAT(c.name, ', ') AS classes
       FROM users u
       LEFT JOIN classes c ON c.teacher_id = u.id
       WHERE u.role = 'teacher'
       GROUP BY u.id
       ORDER BY u.full_name`
    )
    .all();

  const students = db
    .prepare(
      `SELECT s.id, u.username, u.full_name, c.name AS class_name,
              COUNT(g.id) AS grades_count,
              ROUND(AVG(g.value), 2) AS average
       FROM students s
       JOIN users u ON u.id = s.user_id
       JOIN classes c ON c.id = s.class_id
       LEFT JOIN grades g ON g.student_id = s.id
       GROUP BY s.id
       ORDER BY c.name, u.full_name`
    )
    .all();

  res.json({ stats, classes, teachers, students });
});

// Consultation des notes d'un élève en lecture seule
router.get('/students/:id/grades', (req, res) => {
  const student = db.prepare('SELECT id FROM students WHERE id = ?').get(req.params.id);
  if (!student) return res.status(404).json({ error: 'Élève introuvable' });

  res.json(
    db
      .prepare(
        `SELECT g.id, g.subject, g.value, g.comment, g.created_at, u.full_name AS teacher_name
         FROM grades g
         JOIN users u ON u.id = g.teacher_id
         WHERE g.student_id = ?
         ORDER BY g.id`
      )
      .all(req.params.id)
  );
});

// Création d'une classe par l'administrateur (avec ou sans professeur attribué)
router.post('/classes', (req, res) => {
  const { name, teacherId } = req.body || {};
  if (typeof name !== 'string' || !name.trim()) {
    return res.status(400).json({ error: 'Le nom de la classe est requis' });
  }

  const cleanName = name.trim();
  const existing = db.prepare('SELECT id FROM classes WHERE name = ?').get(cleanName);
  if (existing) {
    return res.status(409).json({ error: 'Une classe avec ce nom existe déjà' });
  }

  let parsedTeacherId = null;
  if (teacherId !== undefined && teacherId !== null && teacherId !== '') {
    parsedTeacherId = Number(teacherId);
    const teacher = Number.isInteger(parsedTeacherId)
      ? db.prepare("SELECT id FROM users WHERE id = ? AND role = 'teacher'").get(parsedTeacherId)
      : null;
    if (!teacher) {
      return res.status(400).json({ error: 'Professeur invalide' });
    }
  }

  const result = db
    .prepare('INSERT INTO classes (name, teacher_id) VALUES (?, ?)')
    .run(cleanName, parsedTeacherId);

  res.status(201).json({ id: result.lastInsertRowid, name: cleanName, teacher_id: parsedTeacherId });
});

// Liste des demandes d'inscription (en attente en priorité)
router.get('/registrations', (req, res) => {
  const rows = db
    .prepare(
      `SELECT r.id, r.username, r.role, r.full_name, r.class_id, r.class_name,
              c.name AS target_class_name, r.status, r.created_at
       FROM registration_requests r
       LEFT JOIN classes c ON c.id = r.class_id
       ORDER BY CASE r.status WHEN 'pending' THEN 0 ELSE 1 END, r.created_at DESC, r.id DESC`
    )
    .all();
  res.json(rows);
});

// Valide une demande d'inscription et crée le compte utilisateur
router.post('/registrations/:id/approve', (req, res) => {
  const request = db
    .prepare('SELECT * FROM registration_requests WHERE id = ?')
    .get(req.params.id);

  if (!request) return res.status(404).json({ error: 'Demande introuvable' });
  if (request.status !== 'pending') {
    return res.status(409).json({ error: 'Cette demande a déjà été traitée' });
  }

  const existingUser = db
    .prepare('SELECT id FROM users WHERE username = ?')
    .get(request.username);
  if (existingUser) {
    return res.status(409).json({ error: 'Cet identifiant existe déjà dans les comptes actifs' });
  }

  db.exec('BEGIN');
  try {
    const userResult = db
      .prepare('INSERT INTO users (username, password_hash, role, full_name) VALUES (?, ?, ?, ?)')
      .run(request.username, request.password_hash, request.role, request.full_name);

    const userId = userResult.lastInsertRowid;

    if (request.role === 'student') {
      const targetClass = db.prepare('SELECT id FROM classes WHERE id = ?').get(request.class_id);
      if (!targetClass) {
        db.exec('ROLLBACK');
        return res.status(400).json({ error: 'Classe associée introuvable' });
      }
      db.prepare('INSERT INTO students (user_id, class_id) VALUES (?, ?)').run(userId, request.class_id);
    } else if (request.role === 'teacher' && request.class_id) {
      const updateClass = db
        .prepare('UPDATE classes SET teacher_id = ? WHERE id = ? AND teacher_id IS NULL')
        .run(userId, request.class_id);
      if (updateClass.changes === 0) {
        db.exec('ROLLBACK');
        return res.status(409).json({ error: 'Cette classe a déjà un professeur attribué' });
      }
    }

    db.prepare("UPDATE registration_requests SET status = 'approved' WHERE id = ?").run(request.id);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  res.json({ approved: true });
});

// Rejette une demande d'inscription
router.post('/registrations/:id/reject', (req, res) => {
  const request = db
    .prepare('SELECT id, status FROM registration_requests WHERE id = ?')
    .get(req.params.id);

  if (!request) return res.status(404).json({ error: 'Demande introuvable' });
  if (request.status !== 'pending') {
    return res.status(409).json({ error: 'Cette demande a déjà été traitée' });
  }

  db.prepare("UPDATE registration_requests SET status = 'rejected' WHERE id = ?").run(request.id);
  res.json({ rejected: true });
});

module.exports = router;
