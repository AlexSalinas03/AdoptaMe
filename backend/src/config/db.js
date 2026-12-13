// ============================================================
// CONEXIÓN A MONGODB ATLAS (con variables de entorno)
//
// Por qué guardamos la conexión en "global":
// En Vercel cada petición puede ejecutarse en una instancia que
// se reutiliza ("warm") o en una nueva ("cold start"). Si abriéramos
// una conexión nueva en cada petición, agotaríamos las conexiones
// de Atlas. Guardando la promesa en "global" la reutilizamos.
// ============================================================
const mongoose = require('mongoose');

const cache = global._mongooseCache || (global._mongooseCache = { conexion: null, promesa: null });

async function conectarDB() {
    if (cache.conexion) return cache.conexion;

    const uri = process.env.MONGODB_URI;
    if (!uri) {
        throw new Error('Falta la variable de entorno MONGODB_URI (revisa tu archivo .env)');
    }

    if (!cache.promesa) {
        cache.promesa = mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
    }

    try {
        cache.conexion = await cache.promesa;
        console.log('Conexión exitosa a MongoDB');
    } catch (error) {
        cache.promesa = null; // permitimos reintentar en la siguiente petición
        throw error;
    }
    return cache.conexion;
}

module.exports = conectarDB;
