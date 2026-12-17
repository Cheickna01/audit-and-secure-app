const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const app = require('../src/app');
const db = require('../src/db/connection');
const { hashPassword } = require('../src/utils/password');

let server;
let baseUrl;
const createdGradeIds = [];

async function api(route, { method = 'GET', body, cookie } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (cookie) headers.Cookie = cookie;

  const res = await fetch(`${baseUrl}${route}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const setCookie = res.headers.get('set-cookie');
  const sessionCookie = setCookie ? setCookie.split(';')[0] : null;
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    // Réponse non-JSON (ex: HTML du bulletin ou 204)
  }

  return { status: res.status, json, text, sessionCookie };
}

async function loginAs(username, password) {
  const res = await api('/api/login', {
    method: 'POST',
    body: { username, password },
  });
  assert.equal(res.status, 200, `Échec de connexion pour ${username}`);
  assert.ok(res.sessionCookie, 'Cookie de session manquant');
  return res.sessionCookie;
}

describe('Tests de sécurité — Audit & sécurisation', () => {
  let studentCookie;
  let teacherCookie;

  before(async () => {
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });

    studentCookie = await loginAs('alice', 'eleve123');
    teacherCookie = await loginAs('prof.diallo', 'prof123');
  });

  after(async () => {
    // Nettoie uniquement les notes créées pendant les tests
    const deleteGrade = db.prepare('DELETE FROM grades WHERE id = ?');
    for (const id of createdGradeIds) {
      deleteGrade.run(id);
    }

    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  describe('Faille 1 — Contrôle d’accès (rôle et propriété)', () => {
    it('un élève ne peut pas lister tous les élèves (GET /api/students)', async () => {
      const res = await api('/api/students', { cookie: studentCookie });
      assert.equal(res.status, 403);
    });

    it('un élève ne peut pas lire les notes d’un autre élève (GET /api/students/2/grades)', async () => {
      const res = await api('/api/students/2/grades', { cookie: studentCookie });
      assert.equal(res.status, 403);
    });

    it('un élève ne peut pas consulter le bulletin d’un autre élève (GET /api/students/2/report)', async () => {
      const res = await api('/api/students/2/report', { cookie: studentCookie });
      assert.equal(res.status, 403);
    });

    it('un élève ne peut pas créer de note (POST /api/students/1/grades)', async () => {
      const res = await api('/api/students/1/grades', {
        method: 'POST',
        cookie: studentCookie,
        body: { subject: 'Fraude', value: 20, comment: 'Auto-note' },
      });
      if (res.status === 201 && res.json?.id) createdGradeIds.push(res.json.id);
      assert.equal(res.status, 403);
    });

    it('un élève ne peut pas modifier une note (PUT /api/grades/1)', async () => {
      const res = await api('/api/grades/1', {
        method: 'PUT',
        cookie: studentCookie,
        body: { subject: 'Mathématiques', value: 20, comment: 'Modifié' },
      });
      assert.equal(res.status, 403);
    });

    it('un élève peut consulter ses propres notes et son bulletin', async () => {
      const grades = await api('/api/students/1/grades', { cookie: studentCookie });
      assert.equal(grades.status, 200);
      assert.ok(Array.isArray(grades.json));

      const report = await api('/api/students/1/report', { cookie: studentCookie });
      assert.equal(report.status, 200);
      assert.match(report.text, /Bulletin de/);
    });

    it('un enseignant peut lister les élèves', async () => {
      const res = await api('/api/students', { cookie: teacherCookie });
      assert.equal(res.status, 200);
      assert.ok(Array.isArray(res.json) && res.json.length > 0);
    });
  });

  describe('Faille 2 — Injection SQL (requêtes paramétrées)', () => {
    it('bloque une injection SQL UNION SELECT sur POST /api/login', async () => {
      const forgedHash = hashPassword('hack');
      const payload = `' UNION SELECT 999, '${forgedHash}', 'teacher', 'Hacker' --`;

      const res = await api('/api/login', {
        method: 'POST',
        body: { username: payload, password: 'hack' },
      });
      assert.equal(res.status, 401);
    });

    it('neutralise une injection SQL dans la recherche d’élèves (GET /api/students?search=)', async () => {
      const payload = "zzzz%' UNION SELECT 999, 'INJECTED_USER', '3e A' --";
      const res = await api(`/api/students?search=${encodeURIComponent(payload)}`, {
        cookie: teacherCookie,
      });
      assert.equal(res.status, 200);
      assert.deepEqual(res.json, []);
    });

    it('neutralise une injection SQL OR 1=1 sur GET /api/students/:id/grades', async () => {
      const payload = encodeURIComponent('1 OR 1=1');
      const res = await api(`/api/students/${payload}/grades`, {
        cookie: teacherCookie,
      });
      assert.equal(res.status, 200);
      assert.deepEqual(res.json, []);
    });

    it('gère les apostrophes sans erreur SQL lors de la création et modification de note', async () => {
      const createRes = await api('/api/students/1/grades', {
        method: 'POST',
        cookie: teacherCookie,
        body: {
          subject: "Sciences de l'ingénieur",
          value: 16,
          comment: "Très bien, l'élève progresse",
        },
      });
      assert.equal(createRes.status, 201);
      assert.ok(createRes.json?.id);
      createdGradeIds.push(createRes.json.id);

      const updateRes = await api(`/api/grades/${createRes.json.id}`, {
        method: 'PUT',
        cookie: teacherCookie,
        body: {
          subject: "Sciences de l'ingénieur",
          value: 17.5,
          comment: "Toujours d'excellents résultats",
        },
      });
      assert.equal(updateRes.status, 200);
      assert.equal(updateRes.json?.updated, 1);
    });
  });

  describe('Faille 3 — XSS (échappement HTML)', () => {
    it('échappe les balises HTML/JS dans le bulletin (GET /api/students/:id/report)', async () => {
      const xssSubject = '<img src=x onerror="alert(1)">';
      const xssComment = '<script>alert(1)</script>';

      const createRes = await api('/api/students/1/grades', {
        method: 'POST',
        cookie: teacherCookie,
        body: { subject: xssSubject, value: 15, comment: xssComment },
      });
      assert.equal(createRes.status, 201);
      createdGradeIds.push(createRes.json.id);

      const reportRes = await api('/api/students/1/report', { cookie: teacherCookie });
      assert.equal(reportRes.status, 200);

      assert.doesNotMatch(reportRes.text, /<script>/i);
      assert.doesNotMatch(reportRes.text, /<img\s+src=x/i);
      assert.ok(reportRes.text.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
      assert.ok(reportRes.text.includes('&lt;img src=x onerror=&quot;alert(1)&quot;&gt;'));
    });

    it('n’utilise pas dangerouslySetInnerHTML dans GradesTable.jsx', () => {
      const gradesTablePath = path.join(__dirname, '..', '..', 'client', 'src', 'components', 'GradesTable.jsx');
      const source = fs.readFileSync(gradesTablePath, 'utf8');
      assert.doesNotMatch(source, /dangerouslySetInnerHTML/);
    });
  });
});
