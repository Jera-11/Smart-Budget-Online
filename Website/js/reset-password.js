/*
Nombre: Jared Rodriguez & Jeramy Alejandrino
Fecha de creación: 18 de abril de 2026
Fecha de última edición: 18 de abril de 2026
*/

// ---- SUPABASE INITIALIZATION ----
// Detectar si hay un token de recovery en la URL
window.addEventListener('DOMContentLoaded', async () => {
  const hash = window.location.hash;

  // Si no hay token de recovery, redirigir al login
  if (!hash || !hash.includes('type=recovery')) {
    window.location.href = 'login.html';
    return;
  }

  // Extraer el access_token del hash
  const params = new URLSearchParams(hash.substring(1));
  const accessToken  = params.get('access_token');
  const refreshToken = params.get('refresh_token');

  if (accessToken) {
    // Establecer la sesión con el token del email
    const { error } = await db.auth.setSession({
      access_token:  accessToken,
      refresh_token: refreshToken
    });

    if (error) {
      alert('Link inválido o expirado. Por favor solicita uno nuevo.');
      window.location.href = 'login.html';
    }
  }
});
const { createClient } = supabase;

const SUPABASE_URL = 'https://ealjwyrdnljfidergbvg.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVhbGp3eXJkbmxqZmlkZXJnYnZnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzMwMTc1MDcsImV4cCI6MjA4ODU5MzUwN30.f6MvQTBpX7C9VzLIm6Q5YfIvRMqvuBMdoNDOL4zYeqM';

const db = createClient(SUPABASE_URL, SUPABASE_KEY);

// ---- RESET PASSWORD ----
async function handleResetPassword() {
  const newPassword     = document.getElementById('new-password');
  const confirmPassword = document.getElementById('confirm-password');
  const passwordError   = document.getElementById('password-error');
  const confirmError    = document.getElementById('confirm-error');

  let valid = true;

  // Validar reglas de contraseña
  const pwd = newPassword.value;
  const tieneMinimo8 = pwd.length >= 8;
  const tieneNumero  = /[0-9]/.test(pwd);
  const tieneSimbolo = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(pwd);
  const tieneLetra = /[a-z]/.test(pwd);

  if (!tieneMinimo8 || !tieneNumero || !tieneSimbolo || !tieneLetra) {
    newPassword.classList.add('error');
    passwordError.classList.add('visible');
    passwordError.textContent = 
      (!tieneMinimo8 ? '❌ Mínimo 8 caracteres. ' : '') +
      (!tieneNumero  ? '❌ Al menos un número. '  : '') +
      (!tieneSimbolo ? '❌ Al menos un símbolo.'  : '') +
      (!tieneLetra   ? '❌ Al menos una letra. '  : '');
    valid = false;
  } else {
    newPassword.classList.remove('error');
    passwordError.classList.remove('visible');
  }

  // Validar que las contraseñas coincidan
  if (newPassword.value !== confirmPassword.value) {
    confirmPassword.classList.add('error');
    confirmError.classList.add('visible');
    valid = false;
  } else {
    confirmPassword.classList.remove('error');
    confirmError.classList.remove('visible');
  }

  if (!valid) return;

  // Actualizar contraseña en Supabase
  const { error } = await db.auth.updateUser({
    password: newPassword.value
  });

  if (error) {
    alert('Error: ' + error.message);
  } else {
    alert('¡Contraseña restablecida exitosamente!');
    window.location.href = 'login.html';
  }
}
