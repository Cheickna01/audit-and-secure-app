const express = require('express');
const db = require('../db/connection');
const { hashPassword, verifyPassword } = require('../utils/password');
const { openSession, closeSession, requireAuth } = require('../middleware/auth');

const router = express.Router();

router.post('/login', (req, res) => {
  const { username, password } = req.body;
  if (typeof username !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'Identifiant et mot de passe requis' });
  }

  // VULNÉRABLE (faille 2 - injection SQL) : username est concaténé dans la requête
  const user = db.prepare(
    `SELECT id, password_hash, role, full_name FROM users WHERE username = '${username}'`
  ).get();

  if (!user || !verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ error: 'Identifiants incorrects' });
  }

  openSession(res, user.id);
  res.json({ id: user.id, role: user.role, full_name: user.full_name });
});

router.post('/logout', (req, res) => {
  closeSession(req, res);
  res.status(204).end();
});

router.get('/me', requireAuth, (req, res) => {
  res.json(req.user);
});

// Liste publique des classes (?unassigned=true pour les classes sans professeur)
router.get('/public/classes', (req, res) => {
  if (req.query.unassigned === 'true') {
    return res.json(
      db.prepare('SELECT id, name FROM classes WHERE teacher_id IS NULL ORDER BY name').all()
    );
  }
  res.json(db.prepare('SELECT id, name FROM classes ORDER BY name').all());
});

// Inscription élève ou professeur (en attente de validation par l'admin)
router.post('/register', (req, res) => {
  const { username, password, fullName, role, classId } = req.body || {};

  if (
    typeof username !== 'string' ||
    typeof password !== 'string' ||
    typeof fullName !== 'string' ||
    typeof role !== 'string'
  ) {
    return res.status(400).json({ error: 'Tous les champs obligatoires doivent être remplis' });
  }

  const cleanUsername = username.trim();
  const cleanFullName = fullName.trim();

  if (cleanUsername.length < 3) {
    return res.status(400).json({ error: 'L’identifiant doit contenir au moins 3 caractères' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Le mot de passe doit contenir au moins 6 caractères' });
  }
  if (!cleanFullName) {
    return res.status(400).json({ error: 'Le nom complet est requis' });
  }
  if (role !== 'student' && role !== 'teacher') {
    return res.status(400).json({ error: 'Rôle invalide' });
  }

  const parsedClassId = Number(classId);
  if (!Number.isInteger(parsedClassId)) {
    return res.status(400).json({ error: 'Classe invalide' });
  }

  if (role === 'student') {
    const existingClass = db.prepare('SELECT id FROM classes WHERE id = ?').get(parsedClassId);
    if (!existingClass) {
      return res.status(400).json({ error: 'Classe invalide' });
    }
  } else {
    const unassignedClass = db
      .prepare('SELECT id FROM classes WHERE id = ? AND teacher_id IS NULL')
      .get(parsedClassId);
    if (!unassignedClass) {
      return res.status(400).json({ error: 'Veuillez choisir une classe sans professeur' });
    }
  }

  const existingUser = db.prepare('SELECT id FROM users WHERE username = ?').get(cleanUsername);
  if (existingUser) {
    return res.status(409).json({ error: 'Cet identifiant est déjà utilisé' });
  }

  const existingRequest = db
    .prepare('SELECT id, status FROM registration_requests WHERE username = ?')
    .get(cleanUsername);

  if (existingRequest && existingRequest.status === 'pending') {
    return res.status(409).json({ error: 'Une demande est déjà en attente pour cet identifiant' });
  }

  const passwordHash = hashPassword(password);

  if (existingRequest) {
    db.prepare(
      `UPDATE registration_requests
       SET password_hash = ?, role = ?, full_name = ?, class_id = ?, class_name = NULL, status = 'pending', created_at = datetime('now')
       WHERE id = ?`
    ).run(passwordHash, role, cleanFullName, parsedClassId, existingRequest.id);
  } else {
    db.prepare(
      `INSERT INTO registration_requests (username, password_hash, role, full_name, class_id, class_name)
       VALUES (?, ?, ?, ?, ?, NULL)`
    ).run(cleanUsername, passwordHash, role, cleanFullName, parsedClassId);
  }

  res.status(201).json({
    message: 'Inscription enregistrée. Un administrateur doit la valider avant votre première connexion.',
  });
});

module.exports = router;
