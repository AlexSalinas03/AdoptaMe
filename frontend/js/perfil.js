/* ============================================================
   PANTALLA: Mi perfil   (Integrante A)
   - Editar nombre, correo y teléfono  -> PUT /api/usuarios/:id
   - Cambiar contraseña (pide la actual) -> PUT /api/auth/password
   ============================================================ */
(() => {
    if (!Auth.requerir()) return;

    const formDatos = document.getElementById('form-datos');
    const formPass = document.getElementById('form-password');
    const emailValido = (v) => /^\S+@\S+\.\S+$/.test(v);

    function mostrar(u) {
        const f = formDatos.elements;
        f.nombre.value = u.nombre || '';
        f.correo.value = u.correo || '';
        f.telefono.value = u.telefono || '';
        document.getElementById('resumen-perfil').textContent = u.rol === 'admin' ? 'Cuenta de administrador' : 'Cuenta de adoptante';
    }

    // Se piden los datos más recientes al servidor (la sesión guardada puede estar desactualizada)
    async function cargar() {
        mostrar(Auth.usuario());
        try { mostrar(await api('/api/auth/perfil')); }
        catch (error) { UI.toast(error.message, 'error'); }
    }

    // ---------- Mis datos ----------
    formDatos.addEventListener('submit', async (e) => {
        e.preventDefault();
        UI.limpiarErrores(formDatos);
        const f = formDatos.elements;
        const cuerpo = { nombre: f.nombre.value.trim(), correo: f.correo.value.trim(), telefono: f.telefono.value.trim() };

        let ok = true;
        if (cuerpo.nombre.length < 3) { UI.marcarError(f.nombre, 'El nombre debe tener al menos 3 caracteres'); ok = false; }
        if (!emailValido(cuerpo.correo)) { UI.marcarError(f.correo, 'Escribe un correo válido'); ok = false; }
        if (cuerpo.telefono && !/^[0-9]{10}$/.test(cuerpo.telefono)) { UI.marcarError(f.telefono, 'El teléfono debe tener 10 dígitos'); ok = false; }
        if (!ok) return UI.enfocarPrimerError(formDatos);

        const boton = formDatos.querySelector('button[type=submit]');
        UI.cargando(boton, true, 'Guardando...');
        try {
            const r = await api('/api/usuarios/' + Auth.usuario().id, { metodo: 'PUT', cuerpo });
            // Se actualiza la sesión guardada y el nombre que aparece en el menú
            Auth.actualizarUsuario({ ...Auth.usuario(), nombre: r.usuario.nombre, correo: r.usuario.correo, telefono: r.usuario.telefono });
            UI.renderNav();
            UI.toast('Tus datos se guardaron correctamente');
        } catch (error) {
            if (error.errores) UI.errorServidor(formDatos, error.errores);
            if (error.status === 409) UI.marcarError(f.correo, 'Ya existe una cuenta con este correo');
            UI.toast(error.message, 'error');
        } finally {
            UI.cargando(boton, false);
        }
    });

    // ---------- Cambiar contraseña ----------
    formPass.addEventListener('submit', async (e) => {
        e.preventDefault();
        UI.limpiarErrores(formPass);
        const f = formPass.elements;
        const actual = f.passwordActual.value, nueva = f.passwordNueva.value;

        let ok = true;
        if (!actual) { UI.marcarError(f.passwordActual, 'Escribe tu contraseña actual'); ok = false; }
        if (nueva.length < 6) { UI.marcarError(f.passwordNueva, 'La contraseña nueva debe tener al menos 6 caracteres'); ok = false; }
        else if (nueva === actual) { UI.marcarError(f.passwordNueva, 'Debe ser distinta a la actual'); ok = false; }
        if (f.confirmar.value !== nueva) { UI.marcarError(f.confirmar, 'Las contraseñas no coinciden'); ok = false; }
        if (!ok) return UI.enfocarPrimerError(formPass);

        const boton = formPass.querySelector('button[type=submit]');
        UI.cargando(boton, true, 'Cambiando...');
        try {
            await api('/api/auth/password', { metodo: 'PUT', cuerpo: { passwordActual: actual, passwordNueva: nueva } });
            formPass.reset();
            UI.toast('Tu contraseña se cambió correctamente');
        } catch (error) {
            if (error.errores) UI.errorServidor(formPass, error.errores);
            UI.toast(error.message, 'error');
        } finally {
            UI.cargando(boton, false);
        }
    });

    cargar();
})();
