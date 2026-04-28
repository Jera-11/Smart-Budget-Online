/*
Nombre: Jared Rodriguez & Jeramy Alejandrino
Fecha de creación: 22 de marzo de 2026
Fecha de última edición: 11 de abril de 2026
*/

// Inicializar Supabase
const { createClient } = supabase;
 
const SUPABASE_URL = 'https://ealjwyrdnljfidergbvg.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVhbGp3eXJkbmxqZmlkZXJnYnZnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzMwMTc1MDcsImV4cCI6MjA4ODU5MzUwN30.f6MvQTBpX7C9VzLIm6Q5YfIvRMqvuBMdoNDOL4zYeqM';
 
const db = createClient(SUPABASE_URL, SUPABASE_KEY);
 
// ---- SIGN IN ----
async function handleSignIn() {
  const email = document.getElementById('email');
  const password = document.getElementById('password');
  const emailError = document.getElementById('email-error');
  const passwordError = document.getElementById('password-error');
 
  let valid = true;
 
  if (!email.value || !email.value.includes('@')) {
    email.classList.add('error');
    emailError.classList.add('visible');
    valid = false;
  } else {
    email.classList.remove('error');
    emailError.classList.remove('visible');
  }
 
  if (!password.value) {
    password.classList.add('error');
    passwordError.classList.add('visible');
    valid = false;
  } else {
    password.classList.remove('error');
    passwordError.classList.remove('visible');
  }
 
  if (valid) {
    const { data, error } = await db.auth.signInWithPassword({
      email: email.value,
      password: password.value
    });
 
    if (error) {
      alert('Error: ' + error.message);
    } else {
      window.location.href = 'Home.html';
    }
  }
}
 
// ---- SIGN UP (REGISTRARSE) ----
async function handleRegister() {
  const email    = document.getElementById('email');
  const password = document.getElementById('password');

  if (!email.value || !password.value) {
    alert('Por favor entra tu email y contraseña.');
    return;
  }

  // Validar reglas de contraseña
  const pwd = password.value;
  const tieneMinimo8    = pwd.length >= 8;
  const tieneNumero     = /[0-9]/.test(pwd);
  const tieneSimbolo    = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(pwd);

  if (!tieneMinimo8 || !tieneNumero || !tieneSimbolo) {
    let mensaje = 'La contraseña debe tener:\n';
    if (!tieneMinimo8) mensaje += '❌ Mínimo 8 caracteres\n';
    if (!tieneNumero)  mensaje += '❌ Al menos un número\n';
    if (!tieneSimbolo) mensaje += '❌ Al menos un símbolo (!@#$%...)\n';
    alert(mensaje);
    return;
  }

  const { data, error } = await db.auth.signUp({
    email: email.value,
    password: password.value
  });

  if (error) {
    alert('Error: ' + error.message);
  } else {
    alert('¡Cuenta creada!');
  }
}
//Funcion forgot password
async function handleForgotPassword() {
  const email = document.getElementById('email').value;

  if (!email || !email.includes('@')) {
    alert('Por favor entra tu email primero.');
    return;
  }

  const { error } = await db.auth.resetPasswordForEmail(email, {
    redirectTo: 'https://smart-budget-online.vercel.app/'
  });

  if (error) {
    alert('Error: ' + error.message);
  } else {
    alert('¡Email enviado! Revisa tu bandeja de entrada para restablecer tu contraseña.');
  }
}

function togglePassword() {
  const pw = document.getElementById('password');
  pw.type = pw.type === 'password' ? 'text' : 'password';
}

// Fade in branding on scroll (mobile)
document.addEventListener('DOMContentLoaded', () => {
  const brand = document.querySelector('.login-brand');
  if (!brand) return;

  const observer = new IntersectionObserver(
    ([entry]) => {
      if (entry.isIntersecting) {
        brand.classList.add('visible');
        observer.disconnect();
      }
    },
    { threshold: 0.15 }
  );
  observer.observe(brand);
});