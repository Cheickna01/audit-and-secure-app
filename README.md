# Gestion d'école — Audit & sécurisation

Mini-site de gestion d'école (connexion, rôles élève/enseignant, classes, élèves, consultation et saisie de notes), réalisé dans le cadre d'un TP d'audit de sécurité.

## Périmètre de l'audit

| # | Faille | Correction attendue |
|---|--------|---------------------|
| 1 | Contrôle d'accès | Vérification côté serveur du rôle et de la propriété de la ressource (un élève ne lit que ses notes ; seul un enseignant crée/modifie des notes) |
| 2 | Injection SQL | Requêtes paramétrées (`?`) au lieu de concaténer les entrées utilisateur |
| 3 | XSS | Échappement des données affichées (`&`, `<`, `>`, `"`, `'`) |

## Stack

- **Front** : React 18 + Vite (`client/`)
- **API** : Node.js + Express (`server/`)
- **Base** : SQLite via le module intégré `node:sqlite` (aucune compilation native)

## Prérequis

- Node.js **22.5 ou plus**

## Installation

```bash
cd server && npm install
cd ../client && npm install
```

## Lancement (2 terminaux)

```bash
# Terminal 1 — API sur http://localhost:3000
cd server
npm run dev

# Terminal 2 — Front sur http://localhost:5173
cd client
npm run dev
```

Ouvrir http://localhost:5173 : la page affiche « État de l'API : ok ».
Le serveur Vite redirige les appels `/api` vers l'API Express.

## Structure

```
gestion-ecole/
├── client/              # Front React (Vite)
│   ├── index.html
│   ├── vite.config.js
│   └── src/
│       ├── main.jsx
│       └── App.jsx
└── server/              # API Express
    ├── .env.example
    └── src/
        ├── app.js       # Configuration Express et routes
        └── index.js     # Démarrage du serveur
```
