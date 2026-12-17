const express = require('express');
const authRoutes = require('./routes/auth');
const schoolRoutes = require('./routes/school');
const adminRoutes = require('./routes/admin');

const app = express();

app.use(express.json());

// Vérification que l'API répond
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api', authRoutes);
app.use('/api', schoolRoutes);
app.use('/api/admin', adminRoutes);

// Route API inconnue
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Route introuvable' });
});

// Erreurs : le détail reste dans la console du serveur
app.use((err, req, res, next) => {
  const status = err.status || 500;
  if (status === 500) console.error(err);
  res.status(status).json({ error: status === 500 ? 'Erreur interne' : 'Requête invalide' });
});

module.exports = app;
