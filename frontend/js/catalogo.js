/* ============================================================
   PANTALLA: Catálogo   (Integrante B)
   - Lista con filtros, búsqueda, orden y paginación (GET /api/mascotas)
   - Detalle en ventana modal (GET /api/mascotas/:id)
   - Solicitud de adopción (POST /api/solicitudes) para adoptantes con sesión
   ============================================================ */
(() => {
    const LIMITE = 8;
    const grid = document.getElementById('grid');
    const form = document.getElementById('filtros');
    const resumen = document.getElementById('resumen');
    const pag = document.getElementById('paginacion');
    const modal = document.getElementById('modal-detalle');
    const contenido = document.getElementById('detalle-contenido');
    let pagina = 1;

    // ---------- Lista ----------
    let turno = 0;   // número de la consulta más reciente: así una respuesta lenta no pisa a una más nueva
    async function cargar() {
        const mio = ++turno;
        UI.estado(grid, 'cargando', 'Buscando mascotas...');
        const d = new FormData(form);
        const filtros = { q: d.get('q').trim(), especie: d.get('especie'), sexo: d.get('sexo'), tamano: d.get('tamano'), estado: d.get('estado'), orden: d.get('orden') };
        try {
            const r = await api('/api/mascotas' + consulta({ ...filtros, page: pagina, limit: LIMITE }), { auth: false });
            if (mio !== turno) return;
            if (!r.datos.length) {
                resumen.textContent = '0 mascotas';
                pag.innerHTML = '';
                return UI.estado(grid, 'vacio', 'No encontramos mascotas con esos filtros. Prueba con otros criterios.');
            }
            resumen.textContent = `${r.total} ${r.total === 1 ? 'mascota encontrada' : 'mascotas encontradas'}`;
            grid.innerHTML = r.datos.map(UI.cardMascota).join('');
            UI.paginacion(pag, r.pagina, r.totalPaginas, (p) => { pagina = p; cargar(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
        } catch (error) {
            if (mio !== turno) return;
            resumen.textContent = '';
            pag.innerHTML = '';
            UI.estado(grid, 'error', error.message, cargar);
        }
    }

    // ---------- Detalle ----------
    function zonaAdopcion(m) {
        if (m.estado === 'adoptada') return '<p class="suave">🏡 Esta mascota ya encontró hogar.</p>';
        if (!Auth.estaLogueado()) {
            const volver = encodeURIComponent('catalogo.html?id=' + m._id);
            return `<p>Para solicitar su adopción necesitas una cuenta.</p><a class="btn btn-primario" href="login.html?volver=${volver}">Inicia sesión o regístrate</a>`;
        }
        if (Auth.esAdmin()) return '<p class="suave">Estás como administrador: las solicitudes se gestionan en el panel de Solicitudes.</p>';
        return `<h3>Solicitar adopción</h3>
            <form id="form-solicitud" novalidate>
                <div class="campo"><label for="s-motivo">¿Por qué quieres adoptar a ${UI.esc(m.nombre)}?</label>
                    <textarea id="s-motivo" name="motivo" maxlength="500" placeholder="Cuéntanos sobre tu hogar, tu experiencia y tu tiempo disponible (mínimo 20 caracteres)"></textarea>
                    <small class="ayuda" id="s-contador"></small><small class="error-msg"></small></div>
                <div class="fila-campos">
                    <div class="campo"><label for="s-vivienda">Tipo de vivienda</label>
                        <select id="s-vivienda" name="tipoVivienda"><option value="casa">Casa</option><option value="departamento">Departamento</option><option value="otro">Otro</option></select></div>
                    <div class="campo"><label>&nbsp;</label><label class="casilla"><input type="checkbox" name="tieneOtrasMascotas"> Tengo otras mascotas</label></div>
                </div>
                <div class="acciones"><button type="submit" class="btn btn-primario">Enviar solicitud</button></div>
            </form>`;
    }

    function plantillaDetalle(m) {
        const s = m.salud || {};
        const chip = (ok, texto) => `<span class="chip ${ok ? 'chip-si' : ''}">${ok ? '✔' : '✘'} ${texto}</span>`;
        return `<div class="detalle">
            ${UI.imgTag(m.foto, 'Foto de ' + m.nombre)}
            <div>
                <div class="tarjeta-titulo"><h2 style="margin:0">${UI.esc(m.nombre)}</h2>${UI.badge(m.estado)}</div>
                <p class="meta">${UI.esc(UI.capital(m.especie))} · ${UI.esc(m.raza || 'Mestizo')} · ${UI.esc(m.sexo)} · Tamaño ${UI.esc(m.tamano)} · ${UI.esc(UI.edadTexto(m.edad))}</p>
                <p>${UI.esc(m.descripcion || 'Aún no tiene descripción.')}</p>
                <div>${chip(s.vacunado, 'Vacunado')}${chip(s.esterilizado, 'Esterilizado')}${chip(s.desparasitado, 'Desparasitado')}</div>
                <p class="meta">Ingresó el ${UI.fecha(m.fechaIngreso)}</p>
            </div>
            <div class="detalle-adopcion">${zonaAdopcion(m)}</div></div>`;
    }

    async function abrirDetalle(id) {
        UI.estado(contenido, 'cargando', 'Cargando...');
        UI.abrirModal(modal);
        try {
            const m = await api('/api/mascotas/' + encodeURIComponent(id), { auth: false });
            contenido.innerHTML = plantillaDetalle(m);
            conectarFormulario(m);
        } catch (error) {
            UI.estado(contenido, 'error', error.message);
        }
    }

    function conectarFormulario(m) {
        const f = document.getElementById('form-solicitud');
        if (!f) return;
        UI.contador(f.elements.motivo, document.getElementById('s-contador'), 500);

        f.addEventListener('submit', async (e) => {
            e.preventDefault();
            UI.limpiarErrores(f);
            const motivo = f.elements.motivo.value.trim();
            if (motivo.length < 20) {
                UI.marcarError(f.elements.motivo, `Cuéntanos un poco más (mínimo 20 caracteres, llevas ${motivo.length})`);
                return UI.enfocarPrimerError(f);
            }
            const boton = f.querySelector('button[type=submit]');
            UI.cargando(boton, true, 'Enviando...');
            try {
                const r = await api('/api/solicitudes', { metodo: 'POST', cuerpo: {
                    mascota: m._id, motivo, tipoVivienda: f.elements.tipoVivienda.value, tieneOtrasMascotas: f.elements.tieneOtrasMascotas.checked } });
                UI.toast(r.mensaje + ' Puedes seguirla en "Mis solicitudes".');
                f.reset();
                UI.cerrarModal(modal);
                cargar();
            } catch (error) {
                if (error.errores) UI.errorServidor(f, error.errores);
                UI.toast(error.message, 'error');
            } finally {
                UI.cargando(boton, false);
            }
        });
    }

    // ---------- Eventos ----------
    grid.addEventListener('click', (e) => { const b = e.target.closest('[data-ver]'); if (b) abrirDetalle(b.dataset.ver); });
    form.addEventListener('submit', (e) => e.preventDefault());
    form.addEventListener('change', () => { pagina = 1; cargar(); });
    form.elements.q.addEventListener('input', UI.debounce(() => { pagina = 1; cargar(); }));
    document.getElementById('limpiar').addEventListener('click', () => { form.reset(); form.elements.estado.value = ''; pagina = 1; cargar(); });

    cargar();
    const idUrl = new URLSearchParams(location.search).get('id');   // enlace directo desde Inicio
    if (idUrl) abrirDetalle(idUrl);
})();
