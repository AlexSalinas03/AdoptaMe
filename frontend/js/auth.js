/* ============================================================
   SESIÓN DEL USUARIO
   Guarda el token JWT y los datos del usuario en localStorage para
   que la sesión sobreviva al recargar la página. Si el navegador no
   permite localStorage, usa memoria (la sesión dura mientras no se recargue).
   ============================================================ */
const Auth = (() => {
    const K_TOKEN = 'adoptame_token', K_USER = 'adoptame_usuario', K_AVISO = 'adoptame_aviso';
    const memoria = {};

    function leer(k) { try { return localStorage.getItem(k); } catch { return memoria[k] ?? null; } }
    function escribir(k, v) { try { localStorage.setItem(k, v); } catch { memoria[k] = v; } }
    function borrar(k) { try { localStorage.removeItem(k); } catch { delete memoria[k]; } }

    const paginaActual = () => (location.pathname.split('/').pop() || 'index.html') + location.search;

    return {
        redirigiendo: false,   // true cuando la pantalla actual ya está siendo reemplazada por otra
        // Mensaje que se muestra como aviso en la siguiente pantalla (ej. "Tu sesión expiró")
        avisar(texto) { try { sessionStorage.setItem(K_AVISO, texto); } catch { memoria[K_AVISO] = texto; } },
        tomarAviso() {
            let t = null;
            try { t = sessionStorage.getItem(K_AVISO); sessionStorage.removeItem(K_AVISO); } catch { t = memoria[K_AVISO] ?? null; delete memoria[K_AVISO]; }
            return t;
        },
        guardar(token, usuario) { escribir(K_TOKEN, token); escribir(K_USER, JSON.stringify(usuario)); },
        actualizarUsuario(usuario) { escribir(K_USER, JSON.stringify(usuario)); },
        token() { return leer(K_TOKEN); },
        usuario() { try { return JSON.parse(leer(K_USER)); } catch { return null; } },
        estaLogueado() { return !!(this.token() && this.usuario()); },
        esAdmin() { const u = this.usuario(); return !!u && u.rol === 'admin'; },
        cerrarSesion(redirigir = true) {
            borrar(K_TOKEN); borrar(K_USER);
            if (redirigir) location.href = 'index.html';
        },
        // Protege una pantalla: sin sesión -> login; con rol no permitido -> inicio.
        // Devuelve true si se puede seguir mostrando la pantalla.
        requerir(roles) {
            if (!this.estaLogueado()) {
                this.redirigiendo = true;
                location.replace('login.html?volver=' + encodeURIComponent(paginaActual()));
                return false;
            }
            if (roles && !roles.includes(this.usuario().rol)) {
                this.avisar('No tienes permiso para ver esa pantalla');
                this.redirigiendo = true;   // así esta pantalla no se "come" el aviso: lo mostrará la siguiente
                location.replace('index.html');
                return false;
            }
            return true;
        }
    };
})();
