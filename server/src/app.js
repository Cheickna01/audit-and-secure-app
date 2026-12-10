const express = require('express');

const app = express();

app.use(express.json());

// Vérification que l'API répond
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Route API inconnue
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Route introuvable' });
});

module.exports = app;
