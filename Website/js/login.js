/*
Nombre: Jared Rodriguez & Jeramy Alejandrino
Fecha de creación: 22 de marzo de 2026
Fecha de última edición: 22 de marzo de 2026
*/

function handleSignIn() {
      const email = document.getElementById('email');
      const password = document.getElementById('password');
      const emailError = document.getElementById('email-error');
      const passwordError = document.getElementById('password-error');

      let valid = true;

      // Validar email
      if (!email.value || !email.value.includes('@')) {
        email.classList.add('error');
        emailError.classList.add('visible');
        valid = false;
      } else {
        email.classList.remove('error');
        emailError.classList.remove('visible');
      }

      // Validar password
      if (!password.value) {
        password.classList.add('error');
        passwordError.classList.add('visible');
        valid = false;
      } else {
        password.classList.remove('error');
        passwordError.classList.remove('visible');
      }

      if (valid) {
        // Aqui va la conexion con Supabase
        alert('Sign in exitoso (conectar con Supabase)');
        // window.location.href = 'hub.html'; // redirigir al hub
      }
    }

    function handleRegister() {
      // Aqui va la logica de registro con Supabase
      alert('Registro (conectar con Supabase)');
    }