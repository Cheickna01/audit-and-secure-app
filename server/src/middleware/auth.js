const crypto = require('node:crypto');
const db = require('../db/connection');

const COOKIE_NAME = 'session';

// Sessions en mémoire : jeton -> id utilisateur (perdues au redémarrage)
const sessions = new Map();

function readToken(req) {
  const cookies = (req.headers.cookie || '').split(';').map((c) => c.trim());
  const found = cookies.find((c) => c.startsWith(`${COOKIE_NAME}=`));
  return found ? found.slice(COOKIE_NAME.length + 1) : null;
}

function openSession(res, userId) {
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, userId);
  res.cookie(COOKIE_NAME, token, { httpOnly: true, sameSite: 'lax' });
}

function closeSession(req, res) {
  sessions.delete(readToken(req));
  res.clearCookie(COOKIE_NAME);
}

// Vérifie que l'utilisateur est connecté et remplit req.user
function requireAuth(req, res, next) {
  const userId = sessions.get(readToken(req));
  const user = userId && db.prepare(
    `SELECT u.id, u.username, u.role, u.full_name, s.id AS student_id
     FROM users u LEFT JOIN students s ON s.user_id = u.id
     WHERE u.id = ?`
  ).get(userId);

  if (!user) {
    return res.status(401).json({ error: 'Connexion requise' });
  }
  req.user = user;
  next();
}

// À placer après requireAuth : réserve la route aux enseignants
function requireTeacher(req, res, next) {
  if (req.user.role !== 'teacher') {
    return res.status(403).json({ error: 'Action réservée aux enseignants' });
  }
  next();
}

// À placer après requireAuth : réserve la route à l'administrateur
function requireAdmin(req, res, next) {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Action réservée à l’administrateur' });
  }
  next();
}

module.exports = { openSession, closeSession, requireAuth, requireTeacher, requireAdmin };
