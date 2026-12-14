// ============================================================
// APLICACIÓN EXPRESS (sin app.listen)
// Aquí se configuran middlewares y rutas. Se separa de server.js
// para poder usarla tanto en local (server.js) como en Vercel (api/index.js).
// ============================================================
require('dotenv').config({ quiet: true }); // carga las variables del archivo .env

const express = require('express');
const cors = require('cors');
const morgan = require('morgan');

const conectarDB = require('./config/db');
const ErrorHTTP = require('./utils/ErrorHTTP');
const { rutaNoEncontrada, manejarErrores } = require('./middlewares/errores');

const app = express();

// ---------- CORS ----------
// Solo los dominios listados en CORS_ORIGINS pueden llamar a la API desde un navegador.
const origenesPermitidos = (process.env.CORS_ORIGINS || 'http://127.0.0.1:5500,http://localhost:5500')
    .split(',').map(o => o.trim()).filter(Boolean);

app.use(cors({
    origin(origen, callback) {
        // Sin "origin" = Postman, curl o llamadas servidor-a-servidor: se permiten
        if (!origen || origenesPermitidos.includes(origen)) return callback(null, true);
        callback(null, false); // el navegador bloqueará la respuesta
    }
}));

// ---------- Middlewares generales ----------
app.use(morgan('dev'));        // registra cada petición en consola
app.use(express.json());       // permite leer el body en formato JSON

// ---------- Ruta de prueba (no necesita base de datos) ----------
app.get('/', (req, res) => {
    res.status(200).json({ mensaje: 'API de AdoptaMe funcionando correctamente', estado: 'OK' });
});

// ---------- Conexión a MongoDB (se reutiliza entre peticiones) ----------
app.use(async (req, res, next) => {
    try {
        await conectarDB();
        next();
    } catch (error) {
        console.error('Error al conectar a MongoDB:', error.message);
        next(new ErrorHTTP(503, 'No se pudo conectar con la base de datos'));
    }
});

// ---------- Rutas de la API ----------
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/usuarios', require('./routes/usuarioRoutes'));
app.use('/api/mascotas', require('./routes/mascotaRoutes'));
app.use('/api/solicitudes', require('./routes/solicitudRoutes'));
app.use('/api/adopciones', require('./routes/adopcionRoutes'));
<<<<<<< HEAD
=======
app.use('/api/estadisticas', require('./routes/estadisticasRoutes'));
>>>>>>> 19ab93e56a358c3af87f0a6be58e7d8ec2e99086

// ---------- Errores (siempre al final) ----------
app.use(rutaNoEncontrada);
app.use(manejarErrores);

module.exports = app;
