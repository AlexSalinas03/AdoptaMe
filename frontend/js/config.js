/* ============================================================
   CONFIGURACIÓN DEL FRONTEND
   Es el ÚNICO lugar donde se escribe la dirección del backend.
   - En tu computadora (localhost / 127.0.0.1) usa la API local.
   - Desplegado en Vercel usa la URL de PRODUCCION: cámbiala por la
     URL real de tu API (sin "/" al final) y vuelve a desplegar.
   ============================================================ */
const PRODUCCION = 'https://adoptamenosql.vercel.app';

const CONFIG = {
    API_URL: ['localhost', '127.0.0.1'].includes(location.hostname) ? 'http://localhost:3000' : PRODUCCION
};
