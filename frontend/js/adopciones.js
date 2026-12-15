/* ============================================================
   PANTALLA: Adopciones y estadísticas   (Integrante C)
   - Adoptante: ve las mascotas que ha adoptado.
   - Admin: estadísticas (GET /api/estadisticas), lista con filtro por fechas,
     registrar (POST), editar (PUT) y cancelar (DELETE) adopciones.
   ============================================================ */
(() => {
    if (!Auth.requerir()) return;

    const admin = Auth.esAdmin();
    const cont = document.getElementById('contenedor');
    const filtros = document.getElementById('filtros');
    const modalEditar = document.getElementById('modal-editar');
    const formEditar = document.getElementById('form-editar');
    const modalReg = document.getElementById('modal-registrar');
    const formReg = document.getElementById('form-registrar');
    let adopciones = [];

    document.getElementById('titulo').textContent = admin ? 'Adopciones' : 'Mis adopciones';
    document.getElementById('subtitulo').textContent = admin
        ? 'Historial de adopciones y cifras del refugio.'
        : 'Las mascotas que ya forman parte de tu familia.';
    UI.contador(formEditar.elements.observaciones, document.getElementById('e-contador'), 300);

    // fecha ISO -> valor para <input type="date"> (yyyy-mm-dd)
    const aInputFecha = (iso) => iso ? new Date(iso).toISOString().slice(0, 10) : '';

    // ---------- Estadísticas (solo admin) ----------
    async function cargarStats() {
        try {
            const e = await api('/api/estadisticas', { auth: false });
            const esp = e.adopcionesPorEspecie || {}, sol = e.solicitudesPorEstado || {}, mas = e.mascotasPorEstado || {};
            document.getElementById('stats').innerHTML = [
                [e.totalAdopciones || 0, 'Adopciones totales'], [esp.perro || 0, 'Perros adoptados'], [esp.gato || 0, 'Gatos adoptados'],
                [sol.pendiente || 0, 'Solicitudes pendientes'], [mas.disponible || 0, 'Mascotas disponibles']
            ].map(([n, t]) => `<div class="stat"><b>${n}</b><span>${t}</span></div>`).join('');
            document.getElementById('panel-stats').hidden = false;
        } catch { /* si fallan las cifras, el resto de la pantalla sigue funcionando */ }
    }

    // ---------- Lista ----------
    function vistaAdmin() {
        return `<div class="tabla-caja"><table><thead><tr><th>Mascota</th><th>Adoptante</th><th>Fecha</th><th>Observaciones</th><th>Acciones</th></tr></thead><tbody>
            ${adopciones.map(a => {
                const m = a.mascota || {}, u = a.usuario || {};
                return `<tr><td><div class="acciones-fila">${UI.imgTag(m.foto, 'Foto de ' + (m.nombre || ''), 'mini')}<strong>${UI.esc(m.nombre)}</strong></div></td>
                    <td>${UI.esc(u.nombre)}<br><span class="meta">${UI.esc(u.correo)}</span><div class="contacto" style="margin-top:6px">${UI.contacto(u, m.nombre)}</div></td>
                    <td>${UI.fecha(a.fechaAdopcion)}</td><td>${UI.esc(a.observaciones || '—')}</td>
                    <td><div class="acciones-fila">
                        <button type="button" class="btn btn-claro btn-sm" data-editar="${a._id}">Editar</button>
                        <button type="button" class="btn btn-peligro btn-sm" data-cancelar="${a._id}">Cancelar</button></div></td></tr>`;
            }).join('')}</tbody></table></div>`;
    }
    function vistaAdoptante() {
        return `<div class="rejilla">${adopciones.map(a => {
            const m = a.mascota || {};
            return `<article class="tarjeta-mascota">${UI.imgTag(m.foto, 'Foto de ' + (m.nombre || ''))}
                <div class="tarjeta-cuerpo"><div class="tarjeta-titulo"><h3>${UI.esc(m.nombre)}</h3><span class="badge badge-adoptada">Adoptada</span></div>
                <p class="meta">${UI.esc(UI.capital(m.especie))} · Adoptada el ${UI.fecha(a.fechaAdopcion)}</p>
                ${a.observaciones ? `<p class="desc">${UI.esc(a.observaciones)}</p>` : ''}</div></article>`;
        }).join('')}</div>`;
    }

    let turno = 0;   // número de la consulta más reciente: así una respuesta lenta no pisa a una más nueva
    async function cargar() {
        const mio = ++turno;
        UI.estado(cont, 'cargando', 'Cargando adopciones...');
        const hasta = filtros.elements.hasta.value;
        try {
            const datos = await api('/api/adopciones' + consulta({
                desde: admin ? filtros.elements.desde.value : '',
                hasta: admin && hasta ? hasta + 'T23:59:59' : ''   // incluye todo el día final
            }));
            if (mio !== turno) return;
            adopciones = datos;
            if (!adopciones.length) {
                return UI.estado(cont, 'vacio', admin ? 'No hay adopciones en ese periodo.' : 'Todavía no has adoptado. ¡Visita el catálogo!');
            }
            cont.innerHTML = admin ? vistaAdmin() : vistaAdoptante();
        } catch (error) {
            if (mio !== turno) return;
            UI.estado(cont, 'error', error.message, cargar);
        }
    }

    // ---------- Acciones del admin ----------
    cont.addEventListener('click', async (e) => {
        const ed = e.target.closest('[data-editar]');
        if (ed) {
            const a = adopciones.find(x => x._id === ed.dataset.editar);
            UI.limpiarErrores(formEditar);
            const f = formEditar.elements;
            f.id.value = a._id; f.fechaAdopcion.value = aInputFecha(a.fechaAdopcion); f.observaciones.value = a.observaciones || '';
            f.observaciones.dispatchEvent(new Event('input'));
            return UI.abrirModal(modalEditar);
        }
        const can = e.target.closest('[data-cancelar]');
        if (can) {
            const a = adopciones.find(x => x._id === can.dataset.cancelar);
            const ok = await UI.confirmar({ titulo: 'Cancelar adopción', mensaje: `${a.mascota.nombre} volverá a estar disponible y la solicitud de ${a.usuario.nombre} pasará a rechazada.`, textoOk: 'Cancelar adopción', peligro: true });
            if (!ok) return;
            try {
                const r = await api('/api/adopciones/' + a._id, { metodo: 'DELETE' });
                UI.toast(r.mensaje); cargar(); cargarStats();
            } catch (error) { UI.toast(error.message, 'error'); }
        }
    });

    formEditar.addEventListener('submit', async (e) => {
        e.preventDefault();
        UI.limpiarErrores(formEditar);
        const f = formEditar.elements;
        if (!f.fechaAdopcion.value) { UI.marcarError(f.fechaAdopcion, 'Elige la fecha de la adopción'); return UI.enfocarPrimerError(formEditar); }
        const boton = formEditar.querySelector('button[type=submit]');
        UI.cargando(boton, true, 'Guardando...');
        try {
            const r = await api('/api/adopciones/' + f.id.value, { metodo: 'PUT', cuerpo: { observaciones: f.observaciones.value.trim(), fechaAdopcion: f.fechaAdopcion.value } });
            UI.toast(r.mensaje); UI.cerrarModal(modalEditar); cargar();
        } catch (error) {
            if (error.errores) UI.errorServidor(formEditar, error.errores);
            UI.toast(error.message, 'error');
        } finally { UI.cargando(boton, false); }
    });

    // Registrar adopción: se elige una solicitud pendiente
    document.getElementById('btn-registrar').addEventListener('click', async () => {
        const select = formReg.elements.solicitud;
        UI.limpiarErrores(formReg);
        formReg.reset();
        try {
            const pendientes = await api('/api/solicitudes' + consulta({ estado: 'pendiente' }));
            if (!pendientes.length) return UI.toast('No hay solicitudes pendientes para registrar.', 'info');
            select.innerHTML = pendientes.map(s => `<option value="${UI.esc(s._id)}">${UI.esc(s.mascota.nombre)} — ${UI.esc(s.usuario.nombre)}</option>`).join('');
            UI.abrirModal(modalReg);
        } catch (error) { UI.toast(error.message, 'error'); }
    });

    formReg.addEventListener('submit', async (e) => {
        e.preventDefault();
        const boton = document.getElementById('g-confirmar');
        UI.cargando(boton, true, 'Registrando...');
        try {
            const r = await api('/api/adopciones', { metodo: 'POST', cuerpo: { solicitud: formReg.elements.solicitud.value, observaciones: formReg.elements.observaciones.value.trim() } });
            UI.toast(r.mensaje); formReg.reset(); UI.cerrarModal(modalReg); cargar(); cargarStats();
        } catch (error) {
            UI.toast(error.message, 'error');
        } finally { UI.cargando(boton, false); }
    });

    filtros.addEventListener('submit', (e) => e.preventDefault());
    filtros.addEventListener('change', cargar);
    document.getElementById('limpiar').addEventListener('click', () => { filtros.reset(); cargar(); });

    if (admin) {
        document.getElementById('btn-registrar').hidden = false;
        filtros.hidden = false;
        cargarStats();
    }
    cargar();
})();
