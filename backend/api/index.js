// ============================================================
// PUNTO DE ENTRADA PARA VERCEL
// Vercel ejecuta Express como una "función serverless": en vez de
// hacer app.listen(), simplemente exportamos la app y Vercel la
// llama en cada petición. El vercel.json redirige TODAS las rutas
// a este archivo.
// ============================================================
const app = require('../src/app');
module.exports = app;
