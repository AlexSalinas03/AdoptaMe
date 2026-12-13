// ============================================================
// MIDDLEWARES DE AUTENTICACIÓN Y AUTORIZACIÓN
//  - verificarToken: exige un JWT válido en el header
//        Authorization: Bearer <token>
//  - soloAdmin: deja pasar únicamente a usuarios con rol "admin"
// ============================================================
const jwt = require('jsonwebtoken');
const Usuario = require('../models/Usuario');
const ErrorHTTP = require('../utils/ErrorHTTP');

async function verificarToken(req, res, next) {
    try {
        const cabecera = req.headers.authorization || '';
        const [tipo, token] = cabecera.split(' ');

        if (tipo !== 'Bearer' || !token) {
            throw new ErrorHTTP(401, 'Necesitas iniciar sesión (falta el token)');
        }

        // Si el token es inválido o expiró, jwt.verify lanza un error que atrapa el manejador central
        const datos = jwt.verify(token, process.env.JWT_SECRET);

        // Confirmamos que el usuario todavía existe y está activo
        const usuario = await Usuario.findById(datos.id).select('nombre correo rol activo');
        if (!usuario || !usuario.activo) {
            throw new ErrorHTTP(401, 'La cuenta ya no existe o está desactivada');
        }

        req.usuario = { id: usuario._id.toString(), nombre: usuario.nombre, correo: usuario.correo, rol: usuario.rol };
        next();
    } catch (error) {
        next(error);
    }
}

function soloAdmin(req, res, next) {
    if (!req.usuario || req.usuario.rol !== 'admin') {
        return next(new ErrorHTTP(403, 'Solo un administrador puede hacer esto'));
    }
    next();
}

module.exports = { verificarToken, soloAdmin };
