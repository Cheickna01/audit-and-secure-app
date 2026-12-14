const app = require('./app');

const PORT = Number(process.env.PORT) || 3000;

// 127.0.0.1 : l'API, volontairement vulnérable, n'est joignable que depuis cette machine
const HOST = '127.0.0.1';

app.listen(PORT, HOST, () => {
  console.log(`API démarrée sur http://${HOST}:${PORT}`);
});
