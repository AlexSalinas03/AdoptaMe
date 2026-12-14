/* ============================================================
   PANTALLA: Administración de usuarios   (Integrante A)
   Solo admin. Lista con filtros, edita (PUT) y elimina (DELETE).
   ============================================================ */
(() => {
    if (!Auth.requerir(['admin'])) return;

    const yo = Auth.usuario();
    const filtros = document.getElementById('filtros');
    const cont = document.getElementById('contenedor');
    const modal = document.getElementById('modal-usuario');
    const form = document.getElementById('form-usuario');
    let usuarios = [];

    let turno = 0;   // número de la consulta más reciente: así una respuesta lenta no pisa a una más nueva
    async function cargar() {
        const mio = ++turno;
        UI.estado(cont, 'cargando', 'Cargando usuarios...');
        const d = new FormData(filtros);
        try {
            const datos = await api('/api/usuarios' + consulta({ q: d.get('q').trim(), rol: d.get('rol'), activo: d.get('activo') }));
            if (mio !== turno) return;
            usuarios = datos;
            if (!usuarios.length) return UI.estado(cont, 'vacio', 'No hay usuarios con esos filtros.');
            cont.innerHTML = `<table><thead><tr><th>Nombre</th><th>Correo</th><th>Teléfono</th><th>Rol</th><th>Cuenta</th><th>Registro</th><th>Acciones</th></tr></thead><tbody>
                ${usuarios.map(u => `<tr>
                    <td>${UI.esc(u.nombre)}${u._id === yo.id ? ' <span class="badge badge-adoptada">Tú</span>' : ''}</td>
                    <td>${UI.esc(u.correo)}</td>
                    <td>${UI.esc(u.telefono || '—')}</td>
                    <td>${u.rol === 'admin' ? 'Administrador' : 'Adoptante'}</td>
                    <td>${u.activo ? '<span class="badge badge-aprobada">Activa</span>' : '<span class="badge badge-rechazada">Desactivada</span>'}</td>
                    <td>${UI.fecha(u.createdAt)}</td>
                    <td><div class="acciones-fila">
                        <button type="button" class="btn btn-claro btn-sm" data-editar="${u._id}">Editar</button>
                        ${u._id === yo.id ? '' : `<button type="button" class="btn btn-peligro btn-sm" data-eliminar="${u._id}">Eliminar</button>`}
                    </div></td></tr>`).join('')}</tbody></table>`;
        } catch (error) {
            if (mio !== turno) return;
            UI.estado(cont, 'error', error.message, cargar);
        }
    }

    function abrirEdicion(u) {
        UI.limpiarErrores(form);
        const f = form.elements;
        f.id.value = u._id; f.nombre.value = u.nombre; f.correo.value = u.correo;
        f.telefono.value = u.telefono || ''; f.rol.value = u.rol; f.activo.value = String(u.activo);
        const propia = u._id === yo.id;
        f.rol.disabled = propia; f.activo.disabled = propia;
        document.getElementById('ayuda-propia').hidden = !propia;
        UI.abrirModal(modal);
    }

    cont.addEventListener('click', async (e) => {
        const ed = e.target.closest('[data-editar]');
        if (ed) return abrirEdicion(usuarios.find(u => u._id === ed.dataset.editar));

        const el = e.target.closest('[data-eliminar]');
        if (el) {
            const u = usuarios.find(x => x._id === el.dataset.eliminar);
            const ok = await UI.confirmar({ titulo: 'Eliminar usuario', mensaje: `Se eliminará la cuenta de ${u.nombre} y sus solicitudes. Esta acción no se puede deshacer.`, textoOk: 'Eliminar', peligro: true });
            if (!ok) return;
            try {
                const r = await api('/api/usuarios/' + u._id, { metodo: 'DELETE' });
                UI.toast(r.mensaje); cargar();
            } catch (error) { UI.toast(error.message, 'error'); }
        }
    });

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        UI.limpiarErrores(form);
        const f = form.elements;
        let ok = true;
        if (f.nombre.value.trim().length < 3) { UI.marcarError(f.nombre, 'El nombre debe tener al menos 3 caracteres'); ok = false; }
        if (!/^\S+@\S+\.\S+$/.test(f.correo.value.trim())) { UI.marcarError(f.correo, 'Escribe un correo válido'); ok = false; }
        if (f.telefono.value.trim() && !/^[0-9]{10}$/.test(f.telefono.value.trim())) { UI.marcarError(f.telefono, 'El teléfono debe tener 10 dígitos'); ok = false; }
        if (!ok) return UI.enfocarPrimerError(form);

        const cuerpo = { nombre: f.nombre.value.trim(), correo: f.correo.value.trim(), telefono: f.telefono.value.trim() };
        if (!f.rol.disabled) { cuerpo.rol = f.rol.value; cuerpo.activo = f.activo.value === 'true'; }

        const boton = form.querySelector('button[type=submit]');
        UI.cargando(boton, true, 'Guardando...');
        try {
            const r = await api('/api/usuarios/' + f.id.value, { metodo: 'PUT', cuerpo });
            // Si el admin editó su propia cuenta, se refresca la sesión guardada
            if (f.id.value === yo.id) Auth.actualizarUsuario({ ...yo, nombre: r.usuario.nombre, correo: r.usuario.correo, telefono: r.usuario.telefono });
            UI.toast(r.mensaje);
            UI.cerrarModal(modal);
            cargar();
        } catch (error) {
            if (error.errores) UI.errorServidor(form, error.errores);
            if (error.status === 409) UI.marcarError(f.correo, 'Ya existe una cuenta con este correo');
            UI.toast(error.message, 'error');
        } finally {
            UI.cargando(boton, false);
        }
    });

    filtros.addEventListener('submit', (e) => e.preventDefault());
    filtros.addEventListener('change', cargar);
    filtros.elements.q.addEventListener('input', UI.debounce(cargar));
    cargar();
})();
