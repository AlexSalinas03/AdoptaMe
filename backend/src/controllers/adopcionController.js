// ============================================================
// CONTROLADOR DE ADOPCIONES
// Normalmente se crean solas al aprobar una solicitud; aquí se
// consultan, se registran manualmente (admin), se editan y se cancelan.
// ============================================================
const Adopcion = require('../models/Adopcion');
const Solicitud = require('../models/Solicitud');
const Mascota = require('../models/Mascota');
const ErrorHTTP = require('../utils/ErrorHTTP');
const { recalcularEstadoMascota } = require('../utils/estadoMascota');
const { aprobarSolicitud } = require('../utils/servicioAdopcion');

const POPULATE = [
    { path: 'usuario', select: 'nombre correo telefono' },
    { path: 'mascota', select: 'nombre especie foto' }
];

//consultar (GET /api/adopciones?desde=2026-01-01&hasta=2026-12-31)
async function listar(req, res, next) {
    try {
        const filtro = {};
        if (req.usuario.rol !== 'admin') filtro.usuario = req.usuario.id; // el adoptante solo ve las suyas

        // Filtro por rango de fechas
        if (req.query.desde || req.query.hasta) {
            filtro.fechaAdopcion = {};
            if (req.query.desde) filtro.fechaAdopcion.$gte = new Date(req.query.desde);
            if (req.query.hasta) filtro.fechaAdopcion.$lte = new Date(req.query.hasta);
        }

        const adopciones = await Adopcion.find(filtro).populate(POPULATE).sort({ fechaAdopcion: -1 });
        res.status(200).json(adopciones);
    } catch (error) {
        next(error);
    }
}

//consultar una (GET /api/adopciones/:id)
async function obtener(req, res, next) {
    try {
        const adopcion = await Adopcion.findById(req.params.id).populate(POPULATE);
        if (!adopcion) throw new ErrorHTTP(404, 'Adopción no encontrada');
        if (req.usuario.rol !== 'admin' && adopcion.usuario._id.toString() !== req.usuario.id) {
            throw new ErrorHTTP(403, 'No tienes permiso para ver esta adopción');
        }
        res.status(200).json(adopcion);
    } catch (error) {
        next(error);
    }
}

//insertar (POST /api/adopciones) - admin
// Registra la adopción a partir de una solicitud pendiente (equivale a aprobarla)
async function crear(req, res, next) {
    try {
        const { solicitud: solicitudId, observaciones = '' } = req.body;
        if (!solicitudId) throw new ErrorHTTP(400, 'Debes indicar la solicitud (campo "solicitud")');

        const solicitud = await Solicitud.findById(solicitudId);
        if (!solicitud) throw new ErrorHTTP(404, 'Solicitud no encontrada');

        const adopcion = await aprobarSolicitud(solicitud, { observaciones, respuestaAdmin: 'Adopción registrada por el administrador' });
        await adopcion.populate(POPULATE);
        res.status(201).json({ mensaje: 'Adopción registrada con éxito', adopcion });
    } catch (error) {
        next(error);
    }
}

//editar (PUT /api/adopciones/:id) - admin
async function actualizar(req, res, next) {
    try {
        const adopcion = await Adopcion.findById(req.params.id);
        if (!adopcion) throw new ErrorHTTP(404, 'Adopción no encontrada');

        const { observaciones, fechaAdopcion } = req.body;
        if (observaciones !== undefined) adopcion.observaciones = observaciones;
        if (fechaAdopcion !== undefined) adopcion.fechaAdopcion = fechaAdopcion;

        await adopcion.save();
        await adopcion.populate(POPULATE);
        res.status(200).json({ mensaje: 'Adopción actualizada con éxito', adopcion });
    } catch (error) {
        next(error);
    }
}

//eliminar / cancelar adopción (DELETE /api/adopciones/:id) - admin
// La mascota vuelve a quedar disponible y la solicitud pasa a "rechazada"
async function eliminar(req, res, next) {
    try {
        const adopcion = await Adopcion.findById(req.params.id);
        if (!adopcion) throw new ErrorHTTP(404, 'Adopción no encontrada');

        await adopcion.deleteOne();

        await Mascota.updateOne({ _id: adopcion.mascota }, { $set: { estado: 'disponible' } });
        await Solicitud.updateOne(
            { _id: adopcion.solicitud },
            { $set: { estado: 'rechazada', respuestaAdmin: 'Adopción cancelada por el administrador', fechaResolucion: new Date() } }
        );
        await recalcularEstadoMascota(adopcion.mascota);

        res.status(200).json({ mensaje: 'Adopción cancelada: la mascota vuelve a estar disponible' });
    } catch (error) {
        next(error);
    }
}

module.exports = { listar, obtener, crear, actualizar, eliminar };
