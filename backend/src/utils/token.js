const jwt = require('jsonwebtoken');

// Crea un token firmado con el id y el rol del usuario
function generarToken(usuario) {
    if (!process.env.JWT_SECRET) throw new Error('Falta la variable de entorno JWT_SECRET');
    return jwt.sign(
        { id: usuario._id, rol: usuario.rol },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES || '7d' }
    );
}

module.exports = { generarToken };
