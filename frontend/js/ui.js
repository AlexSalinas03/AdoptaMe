/* ============================================================
   UTILIDADES DE INTERFAZ (compartidas por todas las pantallas)
   avisos (toast), modales, confirmación, validación visual de
   formularios, navegación, tarjetas de mascota y paginación.
   ============================================================ */
const UI = (() => {
    const ETIQUETAS = { disponible: 'Disponible', en_proceso: 'En proceso', adoptada: 'Adoptada', pendiente: 'Pendiente', aprobada: 'Aprobada', rechazada: 'Rechazada' };
    const FOTO_VACIA = 'img/mascotas/sin-foto.jpg';

    // ---------- Texto y formato ----------
    // Escapa HTML: TODO texto que viene de la base de datos pasa por aquí antes de pintarse
    const esc = (t) => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const capital = (t) => t ? t.charAt(0).toUpperCase() + t.slice(1) : '';
    const recortar = (t, n) => (t || '').length > n ? t.slice(0, n).trimEnd() + '…' : (t || '');
    const fecha = (iso) => iso ? new Date(iso).toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
    const fotoUrl = (f) => f || FOTO_VACIA;
    const edadTexto = (e) => {
        if (!e) return '—';
        const u = e.unidad === 'meses' ? (e.valor === 1 ? 'mes' : 'meses') : (e.valor === 1 ? 'año' : 'años');
        return `${e.valor} ${u}`;
    };
    const badge = (estado) => `<span class="badge badge-${esc(estado)}">${esc(ETIQUETAS[estado] || estado)}</span>`;
    const imgTag = (src, alt, clase = '') => `<img class="${clase}" src="${esc(fotoUrl(src))}" alt="${esc(alt)}" loading="lazy" onerror="this.onerror=null;this.src='${FOTO_VACIA}'">`;
    const fechaHora = (iso) => iso ? new Date(iso).toLocaleString('es-MX', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
    const debounce = (fn, ms = 350) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

    // ---------- Avisos ----------
    function toast(mensaje, tipo = 'ok', ms = 4500) {
        let cont = document.getElementById('toasts');
        if (!cont) {
            cont = document.createElement('div');
            cont.id = 'toasts';
            cont.setAttribute('aria-live', 'polite');
            document.body.appendChild(cont);
        }
        const t = document.createElement('div');
        t.className = 'toast toast-' + tipo;
        t.textContent = mensaje;
        cont.appendChild(t);
        setTimeout(() => { t.classList.add('saliendo'); setTimeout(() => t.remove(), 300); }, ms);
    }

    // ---------- Modales ----------
    function abrirModal(m) {
        m.hidden = false;
        document.body.classList.add('sin-scroll');
        const primero = m.querySelector('input:not([type=hidden]), select, textarea');
        if (primero) primero.focus();
    }
    function cerrarModal(m) {
        m.hidden = true;
        if (!document.querySelector('.modal:not([hidden])')) document.body.classList.remove('sin-scroll');
    }
    // Pide confirmación con un modal propio. Devuelve una promesa: true (aceptó) / false (canceló)
    function confirmar({ titulo = '¿Confirmar?', mensaje = '', textoOk = 'Aceptar', peligro = false } = {}) {
        return new Promise(resolve => {
            const m = document.createElement('div');
            m.className = 'modal';
            m.dataset.dinamico = '1';
            m.setAttribute('role', 'alertdialog');
            m.setAttribute('aria-modal', 'true');
            m.innerHTML = `<div class="modal-caja modal-chica"><h2>${esc(titulo)}</h2><p>${esc(mensaje)}</p>
                <div class="acciones"><button type="button" class="btn btn-claro" data-r="0">Cancelar</button>
                <button type="button" class="btn ${peligro ? 'btn-peligro' : 'btn-primario'}" data-r="1">${esc(textoOk)}</button></div></div>`;
            document.body.appendChild(m);
            document.body.classList.add('sin-scroll');
            const fin = (v) => {
                document.removeEventListener('keydown', alTeclear, true);
                m.remove();
                if (!document.querySelector('.modal:not([hidden])')) document.body.classList.remove('sin-scroll');
                resolve(v);
            };
            const alTeclear = (e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); fin(false); } };
            document.addEventListener('keydown', alTeclear, true);
            m.addEventListener('click', (e) => {
                const b = e.target.closest('[data-r]');
                if (b) fin(b.dataset.r === '1'); else if (e.target === m) fin(false);
            });
            m.querySelector('[data-r="1"]').focus();
        });
    }

    // ---------- Formularios: validación visual ----------
    // Cada input va dentro de <div class="campo"> con un <small class="error-msg">
    function marcarError(input, mensaje) {
        const campo = input.closest('.campo');
        if (!campo) return;
        campo.classList.add('invalido');
        let s = campo.querySelector('.error-msg');
        if (!s) { s = document.createElement('small'); s.className = 'error-msg'; campo.appendChild(s); }
        s.textContent = mensaje;
        input.setAttribute('aria-invalid', 'true');
    }
    function limpiarErrores(form) {
        form.querySelectorAll('.campo.invalido').forEach(c => { c.classList.remove('invalido'); const s = c.querySelector('.error-msg'); if (s) s.textContent = ''; });
        form.querySelectorAll('[aria-invalid]').forEach(i => i.removeAttribute('aria-invalid'));
    }
    // Pinta los errores por campo que manda el backend { campo: mensaje }.
    // Devuelve los mensajes que no pudieron asignarse a ningún campo.
    function errorServidor(form, errores, alias = {}) {
        const sueltos = [];
        for (const [campo, mensaje] of Object.entries(errores || {})) {
            const input = form.querySelector(`[name="${alias[campo] || campo}"]`);
            if (input) marcarError(input, mensaje); else sueltos.push(mensaje);
        }
        enfocarPrimerError(form);
        return sueltos;
    }
    function enfocarPrimerError(form) {
        const i = form.querySelector('.campo.invalido input, .campo.invalido select, .campo.invalido textarea');
        if (i) i.focus();
    }
    function cargando(boton, activo, texto = 'Procesando...') {
        if (activo) { boton.dataset.texto = boton.textContent; boton.textContent = texto; boton.disabled = true; }
        else { boton.textContent = boton.dataset.texto || boton.textContent; boton.disabled = false; }
    }
    // Contador de caracteres para un textarea: <small data-contador-de="motivo">
    function contador(textarea, etiqueta, max) {
        const pintar = () => { etiqueta.textContent = `${textarea.value.length}/${max}`; };
        textarea.addEventListener('input', pintar); pintar();
        return pintar;
    }

    // ---------- Bloques reutilizables ----------
    function estado(contenedor, tipo, texto, reintentar) {
        contenedor.innerHTML = `<div class="estado estado-${tipo}">${tipo === 'cargando' ? '<div class="spinner"></div>' : ''}<p>${esc(texto)}</p>${reintentar ? '<button type="button" class="btn btn-claro btn-sm" data-reintentar>Reintentar</button>' : ''}</div>`;
        if (reintentar) contenedor.querySelector('[data-reintentar]').onclick = reintentar;
    }
    function paginacion(contenedor, pagina, total, alCambiar) {
        if (total <= 1) { contenedor.innerHTML = ''; return; }
        contenedor.innerHTML = `<button type="button" class="btn btn-claro btn-sm" data-p="${pagina - 1}" ${pagina <= 1 ? 'disabled' : ''}>← Anterior</button>
            <span>Página ${pagina} de ${total}</span>
            <button type="button" class="btn btn-claro btn-sm" data-p="${pagina + 1}" ${pagina >= total ? 'disabled' : ''}>Siguiente →</button>`;
        contenedor.onclick = (e) => { const b = e.target.closest('[data-p]'); if (b && !b.disabled) alCambiar(Number(b.dataset.p)); };
    }
    // Botones para contactar a una persona: WhatsApp (si tiene un teléfono de 10 dígitos) y correo.
    // wa.me abre WhatsApp con el mensaje ya escrito; el "52" es el código de México.
    function contacto(u, mascota) {
        if (!u) return '';
        const botones = [];
        if (u.telefono && /^[0-9]{10}$/.test(u.telefono)) {
            const texto = encodeURIComponent(`Hola ${u.nombre}, te escribo de AdoptaMe sobre tu solicitud para adoptar a ${mascota}.`);
            botones.push(`<a class="btn btn-whatsapp btn-sm" href="https://wa.me/52${u.telefono}?text=${texto}" target="_blank" rel="noopener noreferrer">WhatsApp</a>`);
        }
        if (u.correo) {
            const asunto = encodeURIComponent(`Tu solicitud de adopción de ${mascota} · AdoptaMe`);
            botones.push(`<a class="btn btn-claro btn-sm" href="mailto:${esc(u.correo)}?subject=${asunto}">Correo</a>`);
        }
        return botones.join('');
    }

    function cardMascota(m) {
        return `<article class="tarjeta-mascota">
            ${imgTag(m.foto, 'Foto de ' + m.nombre)}
            <div class="tarjeta-cuerpo">
                <div class="tarjeta-titulo"><h3>${esc(m.nombre)}</h3>${badge(m.estado)}</div>
                <p class="meta">${esc(capital(m.especie))} · ${esc(m.sexo)} · ${esc(edadTexto(m.edad))}</p>
                <p class="desc">${esc(recortar(m.descripcion, 90))}</p>
                <button type="button" class="btn btn-primario btn-bloque" data-ver="${esc(m._id)}">Ver detalles</button>
            </div></article>`;
    }

    // ---------- Navegación y pie ----------
    function renderNav() {
        const cab = document.getElementById('nav');
        if (!cab) return;
        cab.className = 'cabecera';
        const u = Auth.usuario();
        const actual = location.pathname.split('/').pop() || 'index.html';
        const enlaces = [['index.html', 'Inicio'], ['catalogo.html', 'Catálogo']];
        if (u && u.rol === 'adoptante') enlaces.push(['solicitudes.html', 'Mis solicitudes'], ['adopciones.html', 'Mis adopciones']);
        if (u && u.rol === 'admin') enlaces.push(['admin-mascotas.html', 'Mascotas'], ['solicitudes.html', 'Solicitudes'], ['adopciones.html', 'Adopciones'], ['usuarios.html', 'Usuarios']);
        const links = enlaces.map(([h, t]) => `<a class="enlace ${h === actual ? 'activo' : ''}" href="${h}">${t}</a>`).join('');
        const sesion = u
            ? `<a class="enlace ${actual === 'mi-perfil.html' ? 'activo' : ''}" href="mi-perfil.html" title="Mi perfil">👤 ${esc(u.nombre.split(' ')[0])}${u.rol === 'admin' ? ' (admin)' : ''}</a><button type="button" class="enlace" id="btn-salir">Salir</button>`
            : `<a class="btn btn-primario btn-sm" href="login.html">Ingresar</a>`;
        cab.innerHTML = `<div class="contenedor barra">
            <a class="logo" href="index.html"><img src="img/logo.png" alt=""><span>Adopta<b>Me</b></span></a>
            <button type="button" class="menu-toggle" id="menu-toggle" aria-label="Abrir menú" aria-expanded="false">☰</button>
            <nav class="menu" id="menu" aria-label="Principal">${links}${sesion}</nav></div>`;
        document.getElementById('menu-toggle').onclick = (e) => {
            const abierto = document.getElementById('menu').classList.toggle('abierto');
            e.currentTarget.setAttribute('aria-expanded', abierto);
        };
        const salir = document.getElementById('btn-salir');
        if (salir) salir.onclick = () => { Auth.avisar('Sesión cerrada'); Auth.cerrarSesion(); };
        if (u) refrescarInsignia();
    }

    // Globito rojo con los mensajes sin leer, junto al enlace de Solicitudes
    async function refrescarInsignia() {
        const enlace = document.querySelector('#menu a[href="solicitudes.html"]');
        if (!enlace || !Auth.estaLogueado()) return;
        try {
            const r = await api('/api/mensajes/no-leidos');
            let b = enlace.querySelector('.insignia');
            if (!r.total) { if (b) b.remove(); return; }
            if (!b) { b = document.createElement('span'); b.className = 'insignia'; enlace.appendChild(b); }
            b.textContent = r.total;
            b.setAttribute('title', `${r.total} mensaje${r.total === 1 ? '' : 's'} sin leer`);
        } catch { /* el globito es un extra: si falla, el menú sigue funcionando */ }
    }
    function renderPie() {
        const pie = document.getElementById('pie');
        if (pie) { pie.className = 'pie'; pie.innerHTML = '<b>AdoptaMe</b> · Proyecto final de Bases de Datos NoSQL · Tepic, Nayarit'; }
    }

    function iniciar() {
        renderNav();
        renderPie();
        if (Auth.redirigiendo) return;   // esta pantalla se está cerrando: el aviso se muestra en la siguiente
        const aviso = Auth.tomarAviso();
        if (aviso) toast(aviso, 'info');
    }

    // Cerrar modales: botón con data-cerrar, clic en el fondo oscuro, o tecla Esc
    document.addEventListener('click', (e) => {
        const cierre = e.target.closest('[data-cerrar]');
        if (cierre) { const m = cierre.closest('.modal'); if (m) cerrarModal(m); return; }
        if (e.target.classList && e.target.classList.contains('modal') && !e.target.dataset.dinamico) cerrarModal(e.target);
    });
    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return;
        const abiertos = document.querySelectorAll('.modal:not([hidden]):not([data-dinamico])');
        if (abiertos.length) cerrarModal(abiertos[abiertos.length - 1]);
    });

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();

    return { esc, capital, recortar, fecha, fechaHora, fotoUrl, contacto, renderNav, refrescarInsignia, edadTexto, badge, imgTag, debounce, toast, abrirModal, cerrarModal, confirmar,
        marcarError, limpiarErrores, errorServidor, enfocarPrimerError, cargando, contador, estado, paginacion, cardMascota, ETIQUETAS };
})();
