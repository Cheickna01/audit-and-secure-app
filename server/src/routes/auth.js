const express = require('express');
const db = require('../db/connection');
const { verifyPassword } = require('../utils/password');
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

module.exports = router;
