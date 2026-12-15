// ============================================================
// CONTROLADOR DE MENSAJES
// Conversación entre el admin y el adoptante, una por solicitud.
// Solo participan el dueño de la solicitud y los administradores.
// No es "tiempo real": el frontend vuelve a consultar cada pocos segundos (polling),
// porque Vercel ejecuta el backend como funciones y no mantiene conexiones abiertas.
// ============================================================
const Mensaje = require('../models/Mensaje');
const Solicitud = require('../models/Solicitud');
const ErrorHTTP = require('../utils/ErrorHTTP');

// Busca la solicitud y verifica que quien pregunta sea el dueño o un admin
async function buscarConPermiso(req) {
    const solicitud = await Solicitud.findById(req.params.id).select('usuario estado');
    if (!solicitud) throw new ErrorHTTP(404, 'Solicitud no encontrada');
    if (req.usuario.rol !== 'admin' && solicitud.usuario.toString() !== req.usuario.id) {
        throw new ErrorHTTP(403, 'No tienes permiso para ver esta conversación');
    }
    return solicitud;
}

//consultar la conversación (GET /api/mensajes/solicitud/:id)
// Al abrirla, los mensajes de la otra parte se marcan como leídos.
async function listar(req, res, next) {
    try {
        const solicitud = await buscarConPermiso(req);

        const rolContrario = req.usuario.rol === 'admin' ? 'adoptante' : 'admin';
        await Mensaje.updateMany(
            { solicitud: solicitud._id, autorRol: rolContrario, leido: false },
            { $set: { leido: true } }
        );

        const mensajes = await Mensaje.find({ solicitud: solicitud._id })
            .sort({ createdAt: 1, _id: 1 })
            .populate('autor', 'nombre rol');

        // Si el autor ya no existe (cuenta eliminada), se muestra un nombre genérico
        const datos = mensajes.map(m => {
            const o = m.toObject();
            if (!o.autor) o.autor = { _id: null, nombre: 'Usuario eliminado', rol: o.autorRol };
            return o;
        });

        res.status(200).json({ solicitud: { _id: solicitud._id, estado: solicitud.estado }, mensajes: datos });
    } catch (error) {
        next(error);
    }
}

//enviar un mensaje (POST /api/mensajes/solicitud/:id)  body: { "texto": "..." }
async function crear(req, res, next) {
    try {
        const solicitud = await buscarConPermiso(req);
        if (solicitud.estado === 'rechazada') {
            throw new ErrorHTTP(409, 'Esta solicitud fue rechazada: la conversación está cerrada');
        }

        // El autor y su rol salen del TOKEN, nunca del body
        const nuevo = await Mensaje.create({
            solicitud: solicitud._id,
            autor: req.usuario.id,
            autorRol: req.usuario.rol,
            texto: req.body.texto
        });
        await nuevo.populate('autor', 'nombre rol');

        res.status(201).json({ mensaje: 'Mensaje enviado', nuevoMensaje: nuevo });
    } catch (error) {
        next(error);
    }
}

//contar no leídos (GET /api/mensajes/no-leidos)
// Admin: mensajes de adoptantes sin leer. Adoptante: mensajes del admin sin leer en SUS solicitudes.
// Devuelve { total, porSolicitud: { "<idSolicitud>": n } } usando una agregación ($match + $group).
async function noLeidos(req, res, next) {
    try {
        const esAdmin = req.usuario.rol === 'admin';
        const filtro = { leido: false, autorRol: esAdmin ? 'adoptante' : 'admin' };
        if (!esAdmin) {
            filtro.solicitud = { $in: await Solicitud.distinct('_id', { usuario: req.usuario.id }) };
        }

        const filas = await Mensaje.aggregate([
            { $match: filtro },
            { $group: { _id: '$solicitud', total: { $sum: 1 } } }
        ]);

        const porSolicitud = {};
        let total = 0;
        for (const f of filas) { porSolicitud[f._id.toString()] = f.total; total += f.total; }
        res.status(200).json({ total, porSolicitud });
    } catch (error) {
        next(error);
    }
}

module.exports = { listar, crear, noLeidos };
