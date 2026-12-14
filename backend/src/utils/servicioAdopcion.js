// ============================================================
// LÓGICA DE NEGOCIO: aprobar una solicitud y registrar la adopción.
// La usan dos rutas (aprobar desde solicitudes y POST /api/adopciones),
// por eso vive aquí y no repetida en cada controlador.
//
// Pasos:
//  1. Crear la Adopción (sus índices únicos evitan adoptar dos veces la misma mascota)
//  2. Marcar la solicitud como "aprobada"
//  3. Marcar la mascota como "adoptada"
//  4. Rechazar automáticamente las demás solicitudes pendientes de esa mascota
// ============================================================
const Adopcion = require('../models/Adopcion');
const Solicitud = require('../models/Solicitud');
const Mascota = require('../models/Mascota');
const ErrorHTTP = require('./ErrorHTTP');

async function aprobarSolicitud(solicitud, { respuestaAdmin = '', observaciones = '' } = {}) {
    if (solicitud.estado !== 'pendiente') {
        throw new ErrorHTTP(409, `La solicitud ya fue ${solicitud.estado}`);
    }

    const mascota = await Mascota.findById(solicitud.mascota);
    if (!mascota) throw new ErrorHTTP(404, 'La mascota de esta solicitud ya no existe');
    if (mascota.estado === 'adoptada') throw new ErrorHTTP(409, 'Esta mascota ya fue adoptada');

    // 1) Si algo falla aquí (por ejemplo, mascota ya adoptada) no se modifica nada más
    const adopcion = await Adopcion.create({
        solicitud: solicitud._id,
        usuario: solicitud.usuario,
        mascota: solicitud.mascota,
        observaciones
    });

    // 2) Solicitud aprobada
    solicitud.estado = 'aprobada';
    solicitud.respuestaAdmin = respuestaAdmin;
    solicitud.fechaResolucion = new Date();
    await solicitud.save();

    // 3) Mascota adoptada
    mascota.estado = 'adoptada';
    await mascota.save();

    // 4) Las demás solicitudes pendientes de esa mascota se rechazan solas
    await Solicitud.updateMany(
        { mascota: solicitud.mascota, estado: 'pendiente', _id: { $ne: solicitud._id } },
        { $set: { estado: 'rechazada', respuestaAdmin: 'La mascota fue adoptada por otra solicitud', fechaResolucion: new Date() } }
    );

    return adopcion;
}

module.exports = { aprobarSolicitud };
