// ============================================================
// CONTROLADOR DE USUARIOS
// Listar, ver y eliminar: solo admin. Editar: admin o el mismo usuario.
// ============================================================
const bcrypt = require('bcryptjs');
const Usuario = require('../models/Usuario');
const Solicitud = require('../models/Solicitud');
const Adopcion = require('../models/Adopcion');
const ErrorHTTP = require('../utils/ErrorHTTP');
const { recalcularEstadoMascota } = require('../utils/estadoMascota');
const { borrarMensajesDe } = require('../utils/borrarMensajes');

//consultar todos (GET /api/usuarios?rol=adoptante&q=ana)
async function listar(req, res, next) {
    try {
        const filtro = {};
        if (req.query.rol) filtro.rol = req.query.rol;
        if (req.query.activo) filtro.activo = req.query.activo === 'true';
        if (req.query.q) {
            const texto = new RegExp(req.query.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
            filtro.$or = [{ nombre: texto }, { correo: texto }];
        }
        // Proyección: solo los campos necesarios (el password ya viene oculto por el esquema)
        const usuarios = await Usuario.find(filtro, 'nombre correo telefono rol activo createdAt').sort({ createdAt: -1 });
        res.status(200).json(usuarios);
    } catch (error) {
        next(error);
    }
}

//consultar uno (GET /api/usuarios/:id)
async function obtener(req, res, next) {
    try {
        const usuario = await Usuario.findById(req.params.id);
        if (!usuario) throw new ErrorHTTP(404, 'Usuario no encontrado');
        res.status(200).json(usuario);
    } catch (error) {
        next(error);
    }
}

//editar (PUT /api/usuarios/:id)
async function actualizar(req, res, next) {
    try {
        const esAdmin = req.usuario.rol === 'admin';
        if (!esAdmin && req.usuario.id !== req.params.id) {
            throw new ErrorHTTP(403, 'Solo puedes editar tu propia cuenta');
        }

        const usuario = await Usuario.findById(req.params.id).select('+password');
        if (!usuario) throw new ErrorHTTP(404, 'Usuario no encontrado');

        // Lista blanca de campos editables (así nadie se "cuela" cambiando otros datos)
        const { nombre, correo, telefono, password, rol, activo } = req.body;
        if (nombre !== undefined) usuario.nombre = nombre;
        if (correo !== undefined) usuario.correo = correo;
        if (telefono !== undefined) usuario.telefono = telefono;
        if (password !== undefined) {
            // Un usuario normal debe usar PUT /api/auth/password (que pide su contraseña actual).
            // Solo el admin puede restablecer la contraseña de una cuenta directamente.
            if (!esAdmin) throw new ErrorHTTP(400, 'Para cambiar tu contraseña usa la opción "Cambiar contraseña" de tu perfil');
            if (password.length < 6) throw new ErrorHTTP(400, 'La contraseña debe tener al menos 6 caracteres');
            usuario.password = await bcrypt.hash(password, 10);
        }
        // Solo un admin puede cambiar rol o activar/desactivar cuentas
        if (esAdmin) {
            if (rol !== undefined) usuario.rol = rol;
            if (activo !== undefined) usuario.activo = activo;
        }

        await usuario.save(); // save() ejecuta las validaciones del esquema
        res.status(200).json({
            mensaje: 'Usuario actualizado con éxito',
            usuario: { id: usuario._id, nombre: usuario.nombre, correo: usuario.correo, telefono: usuario.telefono, rol: usuario.rol, activo: usuario.activo }
        });
    } catch (error) {
        next(error);
    }
}

//eliminar (DELETE /api/usuarios/:id)
async function eliminar(req, res, next) {
    try {
        if (req.usuario.id === req.params.id) throw new ErrorHTTP(400, 'No puedes eliminar tu propia cuenta');

        const usuario = await Usuario.findById(req.params.id);
        if (!usuario) throw new ErrorHTTP(404, 'Usuario no encontrado');

        // Si ya adoptó, conservamos el historial: mejor desactivar la cuenta
        const adopciones = await Adopcion.countDocuments({ usuario: usuario._id });
        if (adopciones > 0) {
            throw new ErrorHTTP(409, 'Este usuario tiene adopciones registradas; desactívalo en lugar de eliminarlo');
        }

        // Limpiamos sus solicitudes y liberamos las mascotas que tenía "en proceso"
        const solicitudes = await Solicitud.find({ usuario: usuario._id }).select('mascota');
        await borrarMensajesDe(solicitudes.map(s => s._id));   // sus conversaciones también se borran
        await Solicitud.deleteMany({ usuario: usuario._id });
        for (const s of solicitudes) await recalcularEstadoMascota(s.mascota);

        await usuario.deleteOne();
        res.status(200).json({ mensaje: 'Usuario eliminado con éxito', usuario: { id: usuario._id, nombre: usuario.nombre } });
    } catch (error) {
        next(error);
    }
}

module.exports = { listar, obtener, actualizar, eliminar };
