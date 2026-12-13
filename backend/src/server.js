// ============================================================
// ARRANQUE LOCAL: node src/server.js  (o npm run dev)
// En Vercel NO se usa este archivo; se usa api/index.js.
// ============================================================
const app = require('./app');
const conectarDB = require('./config/db');

const PUERTO = process.env.PORT || 3000;

conectarDB()
    .then(() => {
        app.listen(PUERTO, () => console.log(`Servidor escuchando en http://localhost:${PUERTO}`));
    })
    .catch(error => {
        console.error('Error al conectar a MongoDB:', error.message);
        process.exit(1);
    });
