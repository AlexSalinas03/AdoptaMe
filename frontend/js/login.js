/* ============================================================
   PANTALLA: Iniciar sesión / Crear cuenta   (Integrante A)
   Valida en el navegador, llama a /api/auth/login y /api/auth/registro,
   guarda la sesión y redirige.
   ============================================================ */
(() => {
    const params = new URLSearchParams(location.search);
    const volver = params.get('volver');

    // Solo se permite volver a páginas internas (evita redirigir a sitios externos)
    function destino(usuario) {
        if (volver && /^[a-z0-9-]+\.html(\?[\w=&%.-]*)?$/i.test(volver)) return volver;
        return usuario.rol === 'admin' ? 'admin-mascotas.html' : 'catalogo.html';
    }
    if (Auth.estaLogueado()) { location.replace(destino(Auth.usuario())); return; }

    const formLogin = document.getElementById('form-login');
    const formRegistro = document.getElementById('form-registro');
    const emailValido = (v) => /^\S+@\S+\.\S+$/.test(v);

    // ---------- Pestañas ----------
    function mostrarTab(nombre) {
        const esLogin = nombre === 'login';
        formLogin.hidden = !esLogin;
        formRegistro.hidden = esLogin;
        document.getElementById('tab-login').setAttribute('aria-selected', esLogin);
        document.getElementById('tab-registro').setAttribute('aria-selected', !esLogin);
    }
    document.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => mostrarTab(b.dataset.tab)));
    if (params.get('tab') === 'registro') mostrarTab('registro');

    // Guarda la sesión, limpia el formulario y redirige
    function entrar(respuesta, form) {
        Auth.guardar(respuesta.token, respuesta.usuario);
        form.reset();
        Auth.avisar(`¡Bienvenido, ${respuesta.usuario.nombre.split(' ')[0]}!`);
        location.href = destino(respuesta.usuario);
    }

    // ---------- Iniciar sesión ----------
    formLogin.addEventListener('submit', async (e) => {
        e.preventDefault();
        UI.limpiarErrores(formLogin);
        const f = formLogin.elements;
        const correo = f.correo.value.trim(), password = f.password.value;

        let ok = true;
        if (!emailValido(correo)) { UI.marcarError(f.correo, 'Escribe un correo válido'); ok = false; }
        if (!password) { UI.marcarError(f.password, 'Escribe tu contraseña'); ok = false; }
        if (!ok) return UI.enfocarPrimerError(formLogin);

        const boton = formLogin.querySelector('button[type=submit]');
        UI.cargando(boton, true, 'Entrando...');
        try {
            const r = await api('/api/auth/login', { metodo: 'POST', cuerpo: { correo, password }, auth: false });
            entrar(r, formLogin);
        } catch (error) {
            if (error.status === 401) UI.marcarError(f.password, 'Correo o contraseña incorrectos');
            UI.toast(error.message, 'error');
            UI.cargando(boton, false);
        }
    });

    // ---------- Crear cuenta ----------
    formRegistro.addEventListener('submit', async (e) => {
        e.preventDefault();
        UI.limpiarErrores(formRegistro);
        const f = formRegistro.elements;
        const datos = { nombre: f.nombre.value.trim(), correo: f.correo.value.trim(), telefono: f.telefono.value.trim(), password: f.password.value };

        let ok = true;
        if (datos.nombre.length < 3) { UI.marcarError(f.nombre, 'El nombre debe tener al menos 3 caracteres'); ok = false; }
        if (!emailValido(datos.correo)) { UI.marcarError(f.correo, 'Escribe un correo válido'); ok = false; }
        if (datos.telefono && !/^[0-9]{10}$/.test(datos.telefono)) { UI.marcarError(f.telefono, 'El teléfono debe tener 10 dígitos'); ok = false; }
        if (datos.password.length < 6) { UI.marcarError(f.password, 'La contraseña debe tener al menos 6 caracteres'); ok = false; }
        if (f.confirmar.value !== datos.password) { UI.marcarError(f.confirmar, 'Las contraseñas no coinciden'); ok = false; }
        if (!ok) return UI.enfocarPrimerError(formRegistro);

        if (!datos.telefono) delete datos.telefono;
        const boton = formRegistro.querySelector('button[type=submit]');
        UI.cargando(boton, true, 'Creando cuenta...');
        try {
            const r = await api('/api/auth/registro', { metodo: 'POST', cuerpo: datos, auth: false });
            entrar(r, formRegistro);
        } catch (error) {
            if (error.errores) UI.errorServidor(formRegistro, error.errores);
            if (error.status === 409) UI.marcarError(f.correo, 'Ya existe una cuenta con este correo');
            UI.toast(error.message, 'error');
            UI.cargando(boton, false);
        }
    });
})();
