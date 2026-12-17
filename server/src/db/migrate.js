const { hashPassword } = require('../utils/password');

/**
 * Migration additive et idempotente :
 * - Étend le CHECK de users.role pour inclure 'admin' sans perdre les données existantes
 * - Crée la table registration_requests si absente
 * - Crée un compte administrateur par défaut si la base contient déjà des utilisateurs sans admin
 */
function runMigrations(db) {
  const usersTable = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'users'")
    .get();

  if (!usersTable) return;

  if (!usersTable.sql.includes("'admin'")) {
    db.exec('PRAGMA foreign_keys = OFF');
    db.exec('BEGIN');
    try {
      db.exec(`
        CREATE TABLE users_new (
          id            INTEGER PRIMARY KEY AUTOINCREMENT,
          username      TEXT NOT NULL UNIQUE,
          password_hash TEXT NOT NULL,
          role          TEXT NOT NULL CHECK (role IN ('student', 'teacher', 'admin')),
          full_name     TEXT NOT NULL
        );
        INSERT INTO users_new (id, username, password_hash, role, full_name)
        SELECT id, username, password_hash, role, full_name FROM users;
        DROP TABLE users;
        ALTER TABLE users_new RENAME TO users;
      `);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    } finally {
      db.exec('PRAGMA foreign_keys = ON');
    }
  }

  const classesCols = db.prepare('PRAGMA table_info(classes)').all();
  const teacherIdCol = classesCols.find((c) => c.name === 'teacher_id');
  if (teacherIdCol && teacherIdCol.notnull === 1) {
    db.exec('PRAGMA foreign_keys = OFF');
    db.exec('BEGIN');
    try {
      db.exec(`
        CREATE TABLE classes_new (
          id         INTEGER PRIMARY KEY AUTOINCREMENT,
          name       TEXT    NOT NULL UNIQUE,
          teacher_id INTEGER REFERENCES users(id)
        );
        INSERT INTO classes_new (id, name, teacher_id)
        SELECT id, name, teacher_id FROM classes;
        DROP TABLE classes;
        ALTER TABLE classes_new RENAME TO classes;
      `);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    } finally {
      db.exec('PRAGMA foreign_keys = ON');
    }
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS registration_requests (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      username      TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role          TEXT NOT NULL CHECK (role IN ('student', 'teacher')),
      full_name     TEXT NOT NULL,
      class_id      INTEGER REFERENCES classes(id),
      class_name    TEXT,
      status        TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
      created_at    TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const hasUsers = db.prepare('SELECT COUNT(*) AS n FROM users').get().n > 0;
  const hasAdmin = db.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'admin'").get().n > 0;
  if (hasUsers && !hasAdmin) {
    db.prepare(
      'INSERT INTO users (username, password_hash, role, full_name) VALUES (?, ?, ?, ?)'
    ).run('admin', hashPassword('admin123'), 'admin', 'Administrateur');
  }
}

module.exports = { runMigrations };
