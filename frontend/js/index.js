/* ============================================================
   PANTALLA: Inicio   (Integrante B)
   Muestra cifras (GET /api/estadisticas) y las mascotas más recientes
   (GET /api/mascotas con filtros). Es pública: no necesita sesión.
   ============================================================ */
(() => {
    const recientes = document.getElementById('recientes');

    async function cargarCifras() {
        try {
            const e = await api('/api/estadisticas', { auth: false });
            const por = e.mascotasPorEstado || {};
            document.getElementById('n-disponibles').textContent = por.disponible || 0;
            document.getElementById('n-proceso').textContent = por.en_proceso || 0;
            document.getElementById('n-adoptadas').textContent = por.adoptada || 0;
        } catch { /* las cifras son decorativas: si fallan, se quedan en "–" */ }
    }

    async function cargarRecientes() {
        UI.estado(recientes, 'cargando', 'Cargando mascotas...');
        try {
            const r = await api('/api/mascotas' + consulta({ estado: 'disponible', orden: 'reciente', limit: 4 }), { auth: false });
            if (!r.datos.length) return UI.estado(recientes, 'vacio', 'Por ahora no hay mascotas disponibles. ¡Vuelve pronto!');
            recientes.innerHTML = r.datos.map(UI.cardMascota).join('');
        } catch (error) {
            UI.estado(recientes, 'error', error.message, cargarRecientes);
        }
    }

    // "Ver detalles" abre el catálogo directamente en esa mascota
    recientes.addEventListener('click', (e) => {
        const b = e.target.closest('[data-ver]');
        if (b) location.href = 'catalogo.html?id=' + encodeURIComponent(b.dataset.ver);
    });

    cargarCifras();
    cargarRecientes();
})();
