/*
Nombre: Jared Rodriguez & Jeramy Alejandrino
Fecha de creación: 7 de mayo de 2026
Fecha de última edición: 7 de mayo de 2026
*/
// Apply saved theme immediately (prevents flash), system's theme if none
const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
const savedTheme = localStorage.getItem('theme') || systemTheme;
document.documentElement.setAttribute('data-theme', savedTheme);
updateToggleIcon(savedTheme);

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme');
  const next = current === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('theme', next);
  updateToggleIcon(next);
}

// Set correct icon once DOM is ready
function updateToggleIcon(theme) {
  const btn = document.getElementById('theme-toggle');
  if (btn) btn.textContent = theme === 'dark' ? '☀️' : '🌙';
}

// Wait for DOM so the button actually exists
document.addEventListener('DOMContentLoaded', () => {
  const btn = document.getElementById('theme-toggle');
  if (btn) {
    btn.textContent = savedTheme === 'dark' ? '☀️' : '🌙';
    btn.style.visibility = 'visible';
  }
});
