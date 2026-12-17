// Crée les tables manquantes et ajoute les données de test si la base est vide.
// Ne supprime ni ne modifie jamais de données existantes.
const fs = require('node:fs');
const path = require('node:path');
const db = require('./connection');
const { hashPassword } = require('../utils/password');

const teachers = [
  { username: 'prof.diallo', password: 'prof123', fullName: 'Awa Diallo', className: '3e A' },
  { username: 'prof.martin', password: 'prof123', fullName: 'Paul Martin', className: '3e B' },
];

const students = [
  {
    username: 'alice', password: 'eleve123', fullName: 'Alice Traoré', className: '3e A',
    grades: [['Mathématiques', 15.5, 'Très bon travail'], ['Français', 12, 'Peut mieux faire']],
  },
  {
    username: 'bob', password: 'eleve123', fullName: 'Bob Keita', className: '3e A',
    grades: [['Mathématiques', 8, 'Des lacunes à combler'], ['Français', 14, 'Bonne participation']],
  },
  {
    username: 'chloe', password: 'eleve123', fullName: 'Chloé Bernard', className: '3e B',
    grades: [['Histoire', 17, 'Excellent exposé']],
  },
  {
    username: 'david', password: 'eleve123', fullName: 'David Koné', className: '3e B',
    grades: [['Histoire', 10.5, 'Résultats moyens']],
  },
];

function seed() {
  const insertUser = db.prepare(
    'INSERT INTO users (username, password_hash, role, full_name) VALUES (?, ?, ?, ?)'
  );
  const insertClass = db.prepare('INSERT INTO classes (name, teacher_id) VALUES (?, ?)');
  const insertStudent = db.prepare('INSERT INTO students (user_id, class_id) VALUES (?, ?)');
  const insertGrade = db.prepare(
    'INSERT INTO grades (student_id, teacher_id, subject, value, comment) VALUES (?, ?, ?, ?, ?)'
  );

  const classes = {};
  for (const t of teachers) {
    const teacherId = insertUser.run(t.username, hashPassword(t.password), 'teacher', t.fullName).lastInsertRowid;
    const classId = insertClass.run(t.className, teacherId).lastInsertRowid;
    classes[t.className] = { classId, teacherId };
  }

  for (const s of students) {
    const { classId, teacherId } = classes[s.className];
    const userId = insertUser.run(s.username, hashPassword(s.password), 'student', s.fullName).lastInsertRowid;
    const studentId = insertStudent.run(userId, classId).lastInsertRowid;
    for (const [subject, value, comment] of s.grades) {
      insertGrade.run(studentId, teacherId, subject, value, comment);
    }
  }

  insertUser.run('admin', hashPassword('admin123'), 'admin', 'Administrateur');
}

db.exec(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));

if (db.prepare('SELECT COUNT(*) AS n FROM users').get().n > 0) {
  console.log('La base contient déjà des données : rien à faire.');
} else {
  // Transaction : tout est inséré, ou rien
  db.exec('BEGIN');
  try {
    seed();
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  console.log(`Base initialisée : ${teachers.length} enseignants, ${students.length} élèves.`);
}

db.close();
