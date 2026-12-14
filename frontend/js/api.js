/* ============================================================
   CLIENTE DE LA API
   Una sola función (api) que hace TODAS las llamadas al backend:
   - agrega la URL base y el token JWT,
   - envía/recibe JSON,
   - convierte cualquier fallo en un ApiError con un mensaje claro.
   ============================================================ */
class ApiError extends Error {
    constructor(status, mensaje, errores) {
        super(mensaje);
        this.status = status;     // código HTTP (0 = no hubo conexión)
        this.errores = errores;   // errores por campo (validaciones del backend)
    }
}

async function api(ruta, { metodo = 'GET', cuerpo, auth = true } = {}) {
    const headers = {};
    if (cuerpo !== undefined) headers['Content-Type'] = 'application/json';
    const token = Auth.token();
    if (auth && token) headers.Authorization = 'Bearer ' + token;

    let respuesta;
    try {
        respuesta = await fetch(CONFIG.API_URL + ruta, {
            method: metodo,
            headers,
            body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined
        });
    } catch {
        throw new ApiError(0, 'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.');
    }

    let datos = null;
    try { datos = await respuesta.json(); } catch { /* respuesta sin cuerpo */ }

    if (!respuesta.ok) {
        // Token vencido o inválido: se cierra la sesión y se manda al login
        if (respuesta.status === 401 && auth && token) {
            Auth.cerrarSesion(false);
            Auth.avisar('Tu sesión expiró, inicia sesión de nuevo');
            location.replace('login.html?volver=' + encodeURIComponent((location.pathname.split('/').pop() || 'index.html') + location.search));
        }
        throw new ApiError(respuesta.status, (datos && datos.mensaje) || 'Ocurrió un error inesperado', datos && datos.errores);
    }
    return datos;
}

// Arma "?a=1&b=2" ignorando valores vacíos
function consulta(parametros) {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(parametros)) {
        if (v !== undefined && v !== null && v !== '') p.set(k, v);
    }
    const texto = p.toString();
    return texto ? '?' + texto : '';
}
