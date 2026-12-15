/* ============================================================
   PANTALLA: Solicitudes de adopción   (Integrante C)
   La misma pantalla cambia según el rol:
   - Adoptante: ve SUS solicitudes, puede editarlas o cancelarlas (si están pendientes).
   - Admin: ve TODAS y las aprueba o rechaza (PUT /api/solicitudes/:id/resolver).
   ============================================================ */
(() => {
    if (!Auth.requerir()) return;

    const admin = Auth.esAdmin();
    const lista = document.getElementById('lista');
    const filtros = document.getElementById('filtros');
    const modalResolver = document.getElementById('modal-resolver');
    const formResolver = document.getElementById('form-resolver');
    const modalEditar = document.getElementById('modal-editar');
    const formEditar = document.getElementById('form-editar');
    let solicitudes = [];
    let noLeidos = {};   // { idSolicitud: cantidad de mensajes sin leer }
    let resolviendo = null;   // { id, estado } de la solicitud que se está resolviendo

    document.getElementById('titulo').textContent = admin ? 'Solicitudes de adopción' : 'Mis solicitudes';
    document.getElementById('subtitulo').textContent = admin
        ? 'Revisa las solicitudes y decide si se aprueban o se rechazan.'
        : 'Aquí puedes seguir el estado de tus solicitudes de adopción.';
    if (admin) filtros.elements.estado.value = 'pendiente';   // el admin empieza viendo lo pendiente

    UI.contador(formResolver.elements.respuestaAdmin, document.getElementById('r-contador'), 300);
    UI.contador(formEditar.elements.motivo, document.getElementById('e-contador'), 500);

    function tarjeta(s) {
        const m = s.mascota || {}, u = s.usuario || {};
        const pendiente = s.estado === 'pendiente';
        const sinLeer = noLeidos[s._id] || 0;
        const botonChat = `<button type="button" class="btn btn-azul btn-sm" data-chat="${s._id}">Mensajes${sinLeer ? `<span class="insignia">${sinLeer}</span>` : ''}</button>`;
        const botones = admin
            ? (pendiente ? `<button type="button" class="btn btn-ok btn-sm" data-resolver="aprobada" data-id="${s._id}">Aprobar</button>
                            <button type="button" class="btn btn-peligro btn-sm" data-resolver="rechazada" data-id="${s._id}">Rechazar</button>` : '')
            : (pendiente ? `<button type="button" class="btn btn-claro btn-sm" data-editar="${s._id}">Editar</button>
                            <button type="button" class="btn btn-peligro btn-sm" data-cancelar="${s._id}">Cancelar solicitud</button>` : '');
        return `<article class="solicitud">
            ${UI.imgTag(m.foto, 'Foto de ' + (m.nombre || 'la mascota'), 'solicitud-foto')}
            <div>
                <div class="tarjeta-titulo"><h3>${UI.esc(m.nombre || 'Mascota')}</h3>${UI.badge(s.estado)}</div>
                ${admin ? `<p class="meta"><strong>${UI.esc(u.nombre)}</strong> · ${UI.esc(u.correo)} · ${UI.esc(u.telefono || 'sin teléfono')}</p>` : ''}
                <p class="meta">Enviada el ${UI.fecha(s.createdAt)} · Vivienda: ${UI.esc(s.tipoVivienda)} · ${s.tieneOtrasMascotas ? 'Tiene otras mascotas' : 'Sin otras mascotas'}</p>
                <blockquote>${UI.esc(s.motivo)}</blockquote>
                ${s.respuestaAdmin ? `<p class="respuesta"><strong>Respuesta del refugio:</strong> ${UI.esc(s.respuestaAdmin)}</p>` : ''}
                <div class="acciones">${botones}${botonChat}${admin ? UI.contacto(u, m.nombre) : ''}</div>
            </div></article>`;
    }

    let turno = 0;   // número de la consulta más reciente: así una respuesta lenta no pisa a una más nueva
    async function cargar() {
        const mio = ++turno;
        UI.estado(lista, 'cargando', 'Cargando solicitudes...');
        try {
            const [datos, sinLeer] = await Promise.all([
                api('/api/solicitudes' + consulta({ estado: filtros.elements.estado.value })),
                api('/api/mensajes/no-leidos').catch(() => ({ porSolicitud: {} }))   // los contadores son un extra
            ]);
            if (mio !== turno) return;
            solicitudes = datos;
            noLeidos = sinLeer.porSolicitud || {};
            if (!solicitudes.length) {
                return UI.estado(lista, 'vacio', admin ? 'No hay solicitudes con ese estado.' : 'Aún no tienes solicitudes. ¡Visita el catálogo y encuentra a tu compañero!');
            }
            lista.innerHTML = solicitudes.map(tarjeta).join('');
        } catch (error) {
            if (mio !== turno) return;
            UI.estado(lista, 'error', error.message, cargar);
        }
    }

    // ---------- Acciones de las tarjetas ----------
    lista.addEventListener('click', async (e) => {
        const chat = e.target.closest('[data-chat]');
        if (chat) return abrirChat(solicitudes.find(x => x._id === chat.dataset.chat));

        const res = e.target.closest('[data-resolver]');
        if (res) {
            const s = solicitudes.find(x => x._id === res.dataset.id);
            resolviendo = { id: s._id, estado: res.dataset.resolver };
            const aprobar = resolviendo.estado === 'aprobada';
            document.getElementById('titulo-resolver').textContent = aprobar ? 'Aprobar solicitud' : 'Rechazar solicitud';
            document.getElementById('texto-resolver').textContent = aprobar
                ? `${s.usuario.nombre} adoptará a ${s.mascota.nombre}. Se registrará la adopción y las demás solicitudes de esta mascota se rechazarán.`
                : `Se rechazará la solicitud de ${s.usuario.nombre} para ${s.mascota.nombre}.`;
            const boton = document.getElementById('r-confirmar');
            boton.textContent = aprobar ? 'Aprobar y registrar adopción' : 'Rechazar solicitud';
            boton.className = 'btn ' + (aprobar ? 'btn-ok' : 'btn-peligro');
            formResolver.reset();
            formResolver.elements.respuestaAdmin.dispatchEvent(new Event('input'));
            return UI.abrirModal(modalResolver);
        }

        const ed = e.target.closest('[data-editar]');
        if (ed) {
            const s = solicitudes.find(x => x._id === ed.dataset.editar);
            UI.limpiarErrores(formEditar);
            const f = formEditar.elements;
            f.id.value = s._id; f.motivo.value = s.motivo; f.tipoVivienda.value = s.tipoVivienda; f.tieneOtrasMascotas.checked = s.tieneOtrasMascotas;
            f.motivo.dispatchEvent(new Event('input'));
            return UI.abrirModal(modalEditar);
        }

        const can = e.target.closest('[data-cancelar]');
        if (can) {
            const s = solicitudes.find(x => x._id === can.dataset.cancelar);
            const ok = await UI.confirmar({ titulo: 'Cancelar solicitud', mensaje: `¿Quieres cancelar tu solicitud para adoptar a ${s.mascota.nombre}?`, textoOk: 'Sí, cancelar', peligro: true });
            if (!ok) return;
            try {
                const r = await api('/api/solicitudes/' + s._id, { metodo: 'DELETE' });
                UI.toast(r.mensaje); cargar();
            } catch (error) { UI.toast(error.message, 'error'); }
        }
    });

    // Admin: confirmar aprobación o rechazo
    formResolver.addEventListener('submit', async (e) => {
        e.preventDefault();
        const boton = document.getElementById('r-confirmar');
        UI.cargando(boton, true, 'Procesando...');
        try {
            const r = await api(`/api/solicitudes/${resolviendo.id}/resolver`, { metodo: 'PUT',
                cuerpo: { estado: resolviendo.estado, respuestaAdmin: formResolver.elements.respuestaAdmin.value.trim() } });
            UI.toast(r.mensaje);
            formResolver.reset();
            UI.cerrarModal(modalResolver);
            cargar();
        } catch (error) {
            UI.toast(error.message, 'error');
            if (error.status === 409) { UI.cerrarModal(modalResolver); cargar(); }   // ya estaba resuelta o la mascota ya fue adoptada
        } finally {
            UI.cargando(boton, false);
        }
    });

    // Adoptante: guardar cambios de su solicitud
    formEditar.addEventListener('submit', async (e) => {
        e.preventDefault();
        UI.limpiarErrores(formEditar);
        const f = formEditar.elements;
        const motivo = f.motivo.value.trim();
        if (motivo.length < 20) {
            UI.marcarError(f.motivo, `El motivo debe tener al menos 20 caracteres (llevas ${motivo.length})`);
            return UI.enfocarPrimerError(formEditar);
        }
        const boton = formEditar.querySelector('button[type=submit]');
        UI.cargando(boton, true, 'Guardando...');
        try {
            const r = await api('/api/solicitudes/' + f.id.value, { metodo: 'PUT',
                cuerpo: { motivo, tipoVivienda: f.tipoVivienda.value, tieneOtrasMascotas: f.tieneOtrasMascotas.checked } });
            UI.toast(r.mensaje);
            UI.cerrarModal(modalEditar);
            cargar();
        } catch (error) {
            if (error.errores) UI.errorServidor(formEditar, error.errores);
            UI.toast(error.message, 'error');
        } finally {
            UI.cargando(boton, false);
        }
    });

    // ---------- Conversación (mensajes) ----------
    // No es tiempo real: mientras el modal está abierto se vuelve a consultar cada 10 segundos.
    const yo = Auth.usuario();
    const modalChat = document.getElementById('modal-chat');
    const chatLista = document.getElementById('chat-lista');
    const formChat = document.getElementById('form-chat');
    let chatActual = null, chatTimer = null, chatFirma = '';
    UI.contador(formChat.elements.texto, document.getElementById('chat-contador'), 500);

    function pintarChat(mensajes, bajar) {
        const firma = mensajes.length + ':' + (mensajes.length ? mensajes[mensajes.length - 1]._id : '');
        if (firma === chatFirma) return;   // no hay nada nuevo: no se vuelve a pintar
        chatFirma = firma;
        const cerca = chatLista.scrollHeight - chatLista.scrollTop - chatLista.clientHeight < 80;
        chatLista.innerHTML = mensajes.length ? mensajes.map(m => {
            const mio = m.autor && m.autor._id === yo.id;
            const quien = mio ? 'Tú' : `${UI.esc(m.autor ? m.autor.nombre : 'Usuario')}${m.autorRol === 'admin' ? ' · Refugio' : ''}`;
            return `<div class="burbuja ${mio ? 'mia' : 'otra'}"><span class="burbuja-autor">${quien}</span><p>${UI.esc(m.texto)}</p><time>${UI.fechaHora(m.createdAt)}</time></div>`;
        }).join('') : '<p class="estado">Aún no hay mensajes. Escribe el primero.</p>';
        if (bajar || cerca) chatLista.scrollTop = chatLista.scrollHeight;
    }

    function conversacionCerrada(cerrada) {
        formChat.hidden = cerrada;
        document.getElementById('chat-cerrado').hidden = !cerrada;
    }

    async function cargarChat(bajar) {
        const s = chatActual;
        if (!s) return;
        try {
            const r = await api('/api/mensajes/solicitud/' + s._id);   // al abrirla, el servidor marca como leídos los mensajes de la otra parte
            if (chatActual !== s) return;
            pintarChat(r.mensajes, bajar);
            conversacionCerrada(r.solicitud.estado === 'rechazada');
            if (noLeidos[s._id]) {
                delete noLeidos[s._id];
                const globo = lista.querySelector(`[data-chat="${s._id}"] .insignia`);
                if (globo) globo.remove();
            }
            UI.refrescarInsignia();
        } catch (error) {
            if (bajar) { UI.estado(chatLista, 'error', error.message); }
        }
    }

    function abrirChat(s) {
        chatActual = s;
        chatFirma = '';
        document.getElementById('titulo-chat').textContent = `Mensajes · ${s.mascota.nombre}`;
        document.getElementById('subtitulo-chat').textContent = admin ? `Conversación con ${s.usuario.nombre}` : 'Conversación con el refugio';
        formChat.reset();
        UI.limpiarErrores(formChat);
        formChat.elements.texto.dispatchEvent(new Event('input'));
        conversacionCerrada(s.estado === 'rechazada');
        UI.estado(chatLista, 'cargando', 'Cargando mensajes...');
        UI.abrirModal(modalChat);
        cargarChat(true);
        clearInterval(chatTimer);
        chatTimer = setInterval(() => {
            if (modalChat.hidden) { clearInterval(chatTimer); chatTimer = null; chatActual = null; return; }   // se cerró: deja de consultar
            if (!document.hidden) cargarChat(false);
        }, 10000);
    }

    formChat.addEventListener('submit', async (e) => {
        e.preventDefault();
        UI.limpiarErrores(formChat);
        const texto = formChat.elements.texto.value.trim();
        if (!texto) { UI.marcarError(formChat.elements.texto, 'Escribe un mensaje'); return; }
        const boton = formChat.querySelector('button[type=submit]');
        UI.cargando(boton, true, 'Enviando...');
        try {
            await api('/api/mensajes/solicitud/' + chatActual._id, { metodo: 'POST', cuerpo: { texto } });
            formChat.reset();
            formChat.elements.texto.dispatchEvent(new Event('input'));
            await cargarChat(true);
        } catch (error) {
            if (error.errores) UI.errorServidor(formChat, error.errores);
            UI.toast(error.message, 'error');
            if (error.status === 409) cargar();   // la solicitud cambió de estado mientras escribías
        } finally {
            UI.cargando(boton, false);
            formChat.elements.texto.focus();
        }
    });
    // Ctrl + Enter envía el mensaje
    formChat.elements.texto.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); formChat.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); }
    });

    filtros.addEventListener('submit', (e) => e.preventDefault());
    filtros.addEventListener('change', cargar);
    cargar();
})();
