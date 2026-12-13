// ============================================================
// CONTROLADOR DE AUTENTICACIÓN: registro, login y perfil
// ============================================================
const bcrypt = require('bcryptjs');
const Usuario = require('../models/Usuario');
const ErrorHTTP = require('../utils/ErrorHTTP');
const { generarToken } = require('../utils/token');

// Quita la contraseña antes de devolver el usuario al cliente
function datosPublicos(u) {
    return { id: u._id, nombre: u.nombre, correo: u.correo, telefono: u.telefono, rol: u.rol };
}

//registrar (POST /api/auth/registro)
async function registro(req, res, next) {
    try {
        const { nombre, correo, password, telefono } = req.body;

        if (!password || password.length < 6) {
            throw new ErrorHTTP(400, 'La contraseña debe tener al menos 6 caracteres');
        }

        // Ciframos la contraseña: en la BD jamás se guarda en texto plano.
        // OJO: el rol NO se toma del body, así nadie puede registrarse como admin.
        const passwordCifrada = await bcrypt.hash(password, 10);
        const usuario = await Usuario.create({ nombre, correo, telefono, password: passwordCifrada, rol: 'adoptante' });

        res.status(201).json({
            mensaje: 'Cuenta creada con éxito',
            token: generarToken(usuario),
            usuario: datosPublicos(usuario)
        });
    } catch (error) {
        next(error);
    }
}

//iniciar sesión (POST /api/auth/login)
async function login(req, res, next) {
    try {
        const { correo, password } = req.body;
        if (!correo || !password) throw new ErrorHTTP(400, 'Escribe tu correo y tu contraseña');

        // select('+password') porque en el esquema el password viene oculto por defecto
        const usuario = await Usuario.findOne({ correo: String(correo).toLowerCase().trim() }).select('+password');

        // Mismo mensaje si el correo no existe o la contraseña falla (no damos pistas a atacantes)
        const coincide = usuario ? await bcrypt.compare(password, usuario.password) : false;
        if (!usuario || !coincide || !usuario.activo) {
            throw new ErrorHTTP(401, 'Correo o contraseña incorrectos');
        }

        res.status(200).json({
            mensaje: 'Inicio de sesión exitoso',
            token: generarToken(usuario),
            usuario: datosPublicos(usuario)
        });
    } catch (error) {
        next(error);
    }
}

//perfil del usuario con sesión iniciada (GET /api/auth/perfil)
async function perfil(req, res, next) {
    try {
        const usuario = await Usuario.findById(req.usuario.id);
        if (!usuario) throw new ErrorHTTP(404, 'Usuario no encontrado');
        res.status(200).json(datosPublicos(usuario));
    } catch (error) {
        next(error);
    }
}

module.exports = { registro, login, perfil };
