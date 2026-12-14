# Gestion d'école — Audit & sécurisation

Mini-site de gestion d'école (connexion, rôles élève/enseignant, classes, élèves, consultation et saisie de notes), réalisé dans le cadre d'un TP d'audit de sécurité.

> ℹ️ **Les 3 failles sont corrigées sur la dernière version.** La version volontairement vulnérable reste consultable dans l'historique Git (voir plus bas), pour comparer « avant / après ». L'API n'écoute que sur `localhost` : ne pas la mettre en ligne et ne pas y saisir de vraies données.

## Périmètre de l'audit

| # | Faille | Correction appliquée | Où |
|---|--------|---------------------|----|
| 1 | Contrôle d'accès | Vérification côté serveur du rôle et de la propriété (un élève ne lit que ses notes ; seul un enseignant crée/modifie des notes) | [`middleware/auth.js`](server/src/middleware/auth.js), [`routes/school.js`](server/src/routes/school.js) |
| 2 | Injection SQL | Requêtes paramétrées (`?`) au lieu de concaténer les entrées utilisateur | [`routes/auth.js`](server/src/routes/auth.js), [`routes/school.js`](server/src/routes/school.js) |
| 3 | XSS | Échappement des données affichées (`&`, `<`, `>`, `"`, `'`) côté serveur et rendu texte côté React | [`utils/escapeHtml.js`](server/src/utils/escapeHtml.js), [`components/GradesTable.jsx`](client/src/components/GradesTable.jsx) |

## Historique « avant / après »

Chaque faille a son commit de correction, ce qui permet de voir le code vulnérable puis sa correction :

| Commit | Contenu |
|--------|---------|
| `Initialisation du projet` | Base React + Express |
| `Ajout de la base de données et de l'API (version vulnérable)` | API contenant les 3 failles |
| `Ajout de l'interface React (version vulnérable)` | Interface complète |
| `Corrige la faille 1 : contrôle d'accès` | Rôle + propriété vérifiés côté serveur |
| `Corrige la faille 2 : requêtes SQL paramétrées` | Entrées passées en paramètres `?` |
| `Corrige la faille 3 : échappement HTML (anti-XSS)` | Données échappées à l'affichage |

Pour comparer une faille et sa correction : `git show <commit-de-correction>`.

## Stack

- **Front** : React 18 + Vite (`client/`)
- **API** : Node.js + Express (`server/`)
- **Base** : SQLite via le module intégré `node:sqlite` (aucune compilation native)

## Prérequis

- Node.js **22.13 ou plus**

## Installation

```bash
cd server && npm install
cd ../client && npm install
```

## Base de données

```bash
cd server
npm run db:init
```

Crée `server/data/ecole.db` et y ajoute les données de test si la base est vide. Pour repartir de zéro, arrêter l'API, supprimer ce fichier, puis relancer la commande.

Comptes de test (fictifs, usage local uniquement) :

| Rôle | Identifiant | Mot de passe | Classe |
|------|-------------|--------------|--------|
| Enseignant | `prof.diallo` | `prof123` | 3e A |
| Enseignant | `prof.martin` | `prof123` | 3e B |
| Élève | `alice` | `eleve123` | 3e A |
| Élève | `bob` | `eleve123` | 3e A |
| Élève | `chloe` | `eleve123` | 3e B |
| Élève | `david` | `eleve123` | 3e B |

## Lancement (2 terminaux)

```bash
# Terminal 1 — API sur http://localhost:4001
cd server
npm run dev

# Terminal 2 — Front sur http://localhost:5173
cd client
npm run dev
```

Ouvrir http://localhost:5173 et se connecter avec un compte de test.
Si le port de l'API change dans `server/src/index.js`, le changer aussi dans `client/vite.config.js`.
Le serveur Vite redirige les appels `/api` vers l'API Express.

## Routes de l'API

Toutes les routes demandent d'être connecté, sauf `/api/health`, `/api/login` et `/api/logout`.

| Méthode | Route | Rôle |
|---------|-------|------|
| GET | `/api/health` | Vérifie que l'API répond |
| POST | `/api/login` | Connexion (`username`, `password`) |
| POST | `/api/logout` | Déconnexion |
| GET | `/api/me` | Utilisateur connecté |
| GET | `/api/classes` | Liste des classes |
| GET | `/api/students?search=` | Liste et recherche des élèves |
| GET | `/api/students/:id/grades` | Notes d'un élève |
| POST | `/api/students/:id/grades` | Ajoute une note (`subject`, `value`, `comment`) |
| PUT | `/api/grades/:id` | Modifie une note |
| GET | `/api/students/:id/report` | Bulletin imprimable (HTML) |

## Structure

```
gestion-ecole/
├── client/              # Front React (Vite)
│   ├── index.html
│   ├── vite.config.js
│   └── src/
│       ├── main.jsx
│       ├── App.jsx            # Session et choix de l'espace
│       ├── api.js             # Appels à l'API
│       ├── styles.css
│       └── components/
│           ├── Login.jsx
│           ├── StudentSpace.jsx   # Notes et bulletin de l'élève
│           ├── TeacherSpace.jsx   # Élèves, saisie et modification
│           ├── GradesTable.jsx
│           └── GradeForm.jsx
└── server/              # API Express
    ├── .env.example
    └── src/
        ├── app.js       # Configuration Express et routes
        ├── index.js     # Démarrage du serveur
        ├── middleware/
        │   └── auth.js        # Sessions et vérification de connexion
        ├── routes/
        │   ├── auth.js        # Connexion, déconnexion
        │   └── school.js      # Classes, élèves, notes, bulletin
        ├── db/
        │   ├── schema.sql     # Tables
        │   ├── connection.js  # Connexion SQLite
        │   └── init.js        # Création des tables + données de test
        └── utils/
            └── password.js    # Hachage des mots de passe (scrypt)
```
