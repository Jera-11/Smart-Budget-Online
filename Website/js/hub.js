/*
Nombre: Jared Rodriguez & Jeramy Alejandrino
Fecha de creación: 11 de abril de 2026
Fecha de última edición: 11 de abril de 2026
*/


//Inicializar Supabase
const { createClient } = supabase;
 
const SUPABASE_URL = 'https://ealjwyrdnljfidergbvg.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVhbGp3eXJkbmxqZmlkZXJnYnZnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzMwMTc1MDcsImV4cCI6MjA4ODU5MzUwN30.f6MvQTBpX7C9VzLIm6Q5YfIvRMqvuBMdoNDOL4zYeqM';
 
const db = createClient(SUPABASE_URL, SUPABASE_KEY);

//Burger
function toggleMenu() {
  document.getElementById('nav-links').classList.toggle('open');
}


//SignOut
async function handleSignOut() {
  await db.auth.signOut();
  window.location.href = 'login.html';
}