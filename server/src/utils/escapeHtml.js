// Échappe les caractères qui ont un sens en HTML, pour empêcher
// qu'une donnée saisie par l'utilisateur ne soit interprétée comme du code.
const REPLACEMENTS = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => REPLACEMENTS[char]);
}

module.exports = { escapeHtml };
