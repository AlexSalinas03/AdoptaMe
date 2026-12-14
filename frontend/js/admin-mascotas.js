/* ============================================================
   PANTALLA: Gestión de mascotas   (Integrante B)
   Solo admin. CRUD completo contra /api/mascotas:
   GET (tabla con filtros y paginación), POST, PUT y DELETE.
   ============================================================ */
(() => {
    if (!Auth.requerir(['admin'])) return;

    const LIMITE = 10;
    const filtros = document.getElementById('filtros');
    const cont = document.getElementById('contenedor');
    const pag = document.getElementById('paginacion');
    const modal = document.getElementById('modal-mascota');
    const form = document.getElementById('form-mascota');
    const vista = document.getElementById('vista-foto');
    const f = form.elements;
    let pagina = 1;
    let mascotas = [];

    UI.contador(f.descripcion, document.getElementById('m-contador'), 500);

    // ---------- Listar ----------
    let turno = 0;   // número de la consulta más reciente: así una respuesta lenta no pisa a una más nueva
    async function cargar() {
        const mio = ++turno;
        UI.estado(cont, 'cargando', 'Cargando mascotas...');
        const d = new FormData(filtros);
        try {
            const r = await api('/api/mascotas' + consulta({ q: d.get('q').trim(), especie: d.get('especie'), estado: d.get('estado'), page: pagina, limit: LIMITE }), { auth: false });
            if (mio !== turno) return;
            mascotas = r.datos;
            if (!mascotas.length) { pag.innerHTML = ''; return UI.estado(cont, 'vacio', 'No hay mascotas con esos filtros.'); }
            cont.innerHTML = `<table><thead><tr><th>Foto</th><th>Nombre</th><th>Especie</th><th>Sexo</th><th>Edad</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>
                ${mascotas.map(m => `<tr>
                    <td>${UI.imgTag(m.foto, 'Foto de ' + m.nombre, 'mini')}</td>
                    <td><strong>${UI.esc(m.nombre)}</strong><br><span class="meta">${UI.esc(m.raza || '')}</span></td>
                    <td>${UI.esc(UI.capital(m.especie))}</td><td>${UI.esc(m.sexo)}</td><td>${UI.esc(UI.edadTexto(m.edad))}</td>
                    <td>${UI.badge(m.estado)}</td>
                    <td><div class="acciones-fila">
                        <button type="button" class="btn btn-claro btn-sm" data-editar="${UI.esc(m._id)}">Editar</button>
                        <button type="button" class="btn btn-peligro btn-sm" data-eliminar="${UI.esc(m._id)}">Eliminar</button>
                    </div></td></tr>`).join('')}</tbody></table>`;
            UI.paginacion(pag, r.pagina, r.totalPaginas, (p) => { pagina = p; cargar(); });
        } catch (error) {
            if (mio !== turno) return;
            pag.innerHTML = '';
            UI.estado(cont, 'error', error.message, cargar);
        }
    }

    // ---------- Formulario ----------
    function actualizarVista() {
        const v = f.foto.value.trim();
        vista.hidden = !v;
        if (v) vista.src = v;
    }
    vista.onerror = () => { vista.hidden = true; };
    f.foto.addEventListener('input', UI.debounce(actualizarVista, 300));

    function abrirFormulario(m) {
        form.reset();
        UI.limpiarErrores(form);
        document.getElementById('titulo-form').textContent = m ? 'Editar mascota' : 'Nueva mascota';
        f.id.value = m ? m._id : '';
        if (m) {
            f.nombre.value = m.nombre; f.especie.value = m.especie; f.raza.value = m.raza || '';
            f.sexo.value = m.sexo; f.tamano.value = m.tamano; f.estado.value = m.estado;
            f['edad.valor'].value = m.edad.valor; f['edad.unidad'].value = m.edad.unidad;
            f['salud.vacunado'].checked = !!(m.salud && m.salud.vacunado);
            f['salud.esterilizado'].checked = !!(m.salud && m.salud.esterilizado);
            f['salud.desparasitado'].checked = !!(m.salud && m.salud.desparasitado);
            f.foto.value = m.foto || ''; f.descripcion.value = m.descripcion || '';
        }
        f.descripcion.dispatchEvent(new Event('input'));
        actualizarVista();
        UI.abrirModal(modal);
    }

    function validar() {
        UI.limpiarErrores(form);
        let ok = true;
        const mal = (campo, msg) => { UI.marcarError(f[campo], msg); ok = false; };
        if (!f.nombre.value.trim()) mal('nombre', 'El nombre es obligatorio');
        if (!f.especie.value) mal('especie', 'Elige la especie');
        if (!f.sexo.value) mal('sexo', 'Elige el sexo');
        const edad = f['edad.valor'].value;
        if (edad === '') mal('edad.valor', 'La edad es obligatoria');
        else if (Number(edad) < 0 || Number(edad) > 30) mal('edad.valor', 'La edad debe estar entre 0 y 30');
        if (!ok) UI.enfocarPrimerError(form);
        return ok;
    }

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!validar()) return;
        const cuerpo = {
            nombre: f.nombre.value.trim(), especie: f.especie.value, raza: f.raza.value.trim() || 'Mestizo',
            sexo: f.sexo.value, tamano: f.tamano.value, estado: f.estado.value,
            edad: { valor: Number(f['edad.valor'].value), unidad: f['edad.unidad'].value },
            salud: { vacunado: f['salud.vacunado'].checked, esterilizado: f['salud.esterilizado'].checked, desparasitado: f['salud.desparasitado'].checked },
            descripcion: f.descripcion.value.trim(), foto: f.foto.value.trim() || 'img/mascotas/sin-foto.jpg'
        };
        const editando = !!f.id.value;
        const boton = form.querySelector('button[type=submit]');
        UI.cargando(boton, true, 'Guardando...');
        try {
            const r = await api(editando ? '/api/mascotas/' + f.id.value : '/api/mascotas', { metodo: editando ? 'PUT' : 'POST', cuerpo });
            UI.toast(r.mensaje);
            UI.cerrarModal(modal);
            if (!editando) pagina = 1;
            cargar();
        } catch (error) {
            if (error.errores) UI.errorServidor(form, error.errores, { edad: 'edad.valor' });
            UI.toast(error.message, 'error');
        } finally {
            UI.cargando(boton, false);
        }
    });

    // ---------- Eventos ----------
    cont.addEventListener('click', async (e) => {
        const ed = e.target.closest('[data-editar]');
        if (ed) return abrirFormulario(mascotas.find(m => m._id === ed.dataset.editar));

        const el = e.target.closest('[data-eliminar]');
        if (el) {
            const m = mascotas.find(x => x._id === el.dataset.eliminar);
            const ok = await UI.confirmar({ titulo: 'Eliminar mascota', mensaje: `¿Seguro que quieres eliminar a ${m.nombre}? También se borrarán sus solicitudes.`, textoOk: 'Eliminar', peligro: true });
            if (!ok) return;
            try {
                const r = await api('/api/mascotas/' + m._id, { metodo: 'DELETE' });
                UI.toast(r.mensaje);
                if (mascotas.length === 1 && pagina > 1) pagina--;
                cargar();
            } catch (error) { UI.toast(error.message, 'error'); }
        }
    });
    document.getElementById('btn-nueva').addEventListener('click', () => abrirFormulario(null));
    filtros.addEventListener('submit', (e) => e.preventDefault());
    filtros.addEventListener('change', () => { pagina = 1; cargar(); });
    filtros.elements.q.addEventListener('input', UI.debounce(() => { pagina = 1; cargar(); }));
    cargar();
})();
