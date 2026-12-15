// ============================================================
// CONTROLADOR DE SOLICITUDES DE ADOPCIÓN
//  - Cualquier usuario con sesión puede crear y ver SUS solicitudes
//  - El admin ve todas y las aprueba o rechaza
// ============================================================
const Solicitud = require('../models/Solicitud');
const Mascota = require('../models/Mascota');
const ErrorHTTP = require('../utils/ErrorHTTP');
const { recalcularEstadoMascota } = require('../utils/estadoMascota');
const { aprobarSolicitud } = require('../utils/servicioAdopcion');
const { borrarMensajesDe } = require('../utils/borrarMensajes');

// Campos que se muestran de las referencias al hacer populate
const POPULATE = [
    { path: 'usuario', select: 'nombre correo telefono' },
    { path: 'mascota', select: 'nombre especie foto estado' }
];

// Busca la solicitud y verifica que el usuario pueda verla (dueño o admin)
async function buscarConPermiso(req) {
    const solicitud = await Solicitud.findById(req.params.id);
    if (!solicitud) throw new ErrorHTTP(404, 'Solicitud no encontrada');
    if (req.usuario.rol !== 'admin' && solicitud.usuario.toString() !== req.usuario.id) {
        throw new ErrorHTTP(403, 'No tienes permiso para ver esta solicitud');
    }
    return solicitud;
}

//consultar (GET /api/solicitudes?estado=pendiente)
async function listar(req, res, next) {
    try {
        const filtro = {};
        // El adoptante solo ve las suyas; el admin ve todas
        if (req.usuario.rol !== 'admin') filtro.usuario = req.usuario.id;
        else if (req.query.usuario) filtro.usuario = req.query.usuario;

        if (req.query.estado) filtro.estado = req.query.estado;
        if (req.query.mascota) filtro.mascota = req.query.mascota;

        const solicitudes = await Solicitud.find(filtro).populate(POPULATE).sort({ createdAt: -1 });
        res.status(200).json(solicitudes);
    } catch (error) {
        next(error);
    }
}

//consultar una (GET /api/solicitudes/:id)
async function obtener(req, res, next) {
    try {
        const solicitud = await buscarConPermiso(req);
        await solicitud.populate(POPULATE);
        res.status(200).json(solicitud);
    } catch (error) {
        next(error);
    }
}

//insertar (POST /api/solicitudes)
async function crear(req, res, next) {
    try {
        const { mascota: mascotaId, motivo, tipoVivienda, tieneOtrasMascotas } = req.body;

        const mascota = await Mascota.findById(mascotaId);
        if (!mascota) throw new ErrorHTTP(404, 'La mascota no existe');
        if (mascota.estado === 'adoptada') throw new ErrorHTTP(409, 'Esta mascota ya fue adoptada');

        // Evitamos solicitudes pendientes repetidas del mismo usuario para la misma mascota
        // (el índice único del modelo es una segunda barrera por si dos peticiones llegan a la vez)
        const repetida = await Solicitud.findOne({ usuario: req.usuario.id, mascota: mascotaId, estado: 'pendiente' });
        if (repetida) throw new ErrorHTTP(409, 'Ya tienes una solicitud pendiente para esta mascota');

        // El usuario sale del TOKEN, no del body: así nadie pide adopciones a nombre de otro
        const solicitud = await Solicitud.create({
            usuario: req.usuario.id,
            mascota: mascotaId,
            motivo, tipoVivienda, tieneOtrasMascotas
        });

        await recalcularEstadoMascota(mascotaId); // pasa a "en_proceso"
        await solicitud.populate(POPULATE);

        res.status(201).json({ mensaje: 'Solicitud enviada con éxito', solicitud });
    } catch (error) {
        next(error);
    }
}

//editar mi solicitud (PUT /api/solicitudes/:id) - solo el dueño y mientras esté pendiente
async function actualizar(req, res, next) {
    try {
        const solicitud = await buscarConPermiso(req);
        if (solicitud.usuario.toString() !== req.usuario.id) {
            throw new ErrorHTTP(403, 'Solo quien envió la solicitud puede editarla');
        }
        if (solicitud.estado !== 'pendiente') {
            throw new ErrorHTTP(409, 'Solo se pueden editar solicitudes pendientes');
        }

        const { motivo, tipoVivienda, tieneOtrasMascotas } = req.body;
        if (motivo !== undefined) solicitud.motivo = motivo;
        if (tipoVivienda !== undefined) solicitud.tipoVivienda = tipoVivienda;
        if (tieneOtrasMascotas !== undefined) solicitud.tieneOtrasMascotas = tieneOtrasMascotas;

        await solicitud.save();
        res.status(200).json({ mensaje: 'Solicitud actualizada con éxito', solicitud });
    } catch (error) {
        next(error);
    }
}

//aprobar o rechazar (PUT /api/solicitudes/:id/resolver) - admin
// Body: { "estado": "aprobada" | "rechazada", "respuestaAdmin": "texto opcional" }
async function resolver(req, res, next) {
    try {
        const { estado, respuestaAdmin = '' } = req.body;
        if (!['aprobada', 'rechazada'].includes(estado)) {
            throw new ErrorHTTP(400, 'El estado debe ser "aprobada" o "rechazada"');
        }

        const solicitud = await Solicitud.findById(req.params.id);
        if (!solicitud) throw new ErrorHTTP(404, 'Solicitud no encontrada');

        let adopcion = null;
        if (estado === 'aprobada') {
            adopcion = await aprobarSolicitud(solicitud, { respuestaAdmin });
        } else {
            if (solicitud.estado !== 'pendiente') throw new ErrorHTTP(409, `La solicitud ya fue ${solicitud.estado}`);
            solicitud.estado = 'rechazada';
            solicitud.respuestaAdmin = respuestaAdmin;
            solicitud.fechaResolucion = new Date();
            await solicitud.save();
            await recalcularEstadoMascota(solicitud.mascota); // si ya no hay pendientes, vuelve a "disponible"
        }

        await solicitud.populate(POPULATE);
        res.status(200).json({
            mensaje: estado === 'aprobada' ? 'Solicitud aprobada: adopción registrada' : 'Solicitud rechazada',
            solicitud,
            adopcion
        });
    } catch (error) {
        next(error);
    }
}

//eliminar / cancelar (DELETE /api/solicitudes/:id)
async function eliminar(req, res, next) {
    try {
        const solicitud = await buscarConPermiso(req);
        const esAdmin = req.usuario.rol === 'admin';

        // Un adoptante solo puede cancelar las suyas pendientes; una aprobada ya tiene adopción ligada
        if (solicitud.estado === 'aprobada') {
            throw new ErrorHTTP(409, 'Una solicitud aprobada no se puede eliminar; cancela la adopción primero');
        }
        if (!esAdmin && solicitud.estado !== 'pendiente') {
            throw new ErrorHTTP(409, 'Solo puedes cancelar solicitudes pendientes');
        }

        await solicitud.deleteOne();
        await borrarMensajesDe([solicitud._id]);   // se borra también su conversación
        await recalcularEstadoMascota(solicitud.mascota);
        res.status(200).json({ mensaje: 'Solicitud eliminada con éxito' });
    } catch (error) {
        next(error);
    }
}

module.exports = { listar, obtener, crear, actualizar, resolver, eliminar };
