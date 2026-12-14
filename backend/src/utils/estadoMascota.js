// ============================================================
// Mantiene sincronizado el estado de la mascota con sus solicitudes:
//   - si tiene solicitudes pendientes  -> "en_proceso"
//   - si ya no tiene ninguna pendiente -> "disponible"
//   - si ya fue adoptada               -> no se toca
// ============================================================
const Mascota = require('../models/Mascota');
const Solicitud = require('../models/Solicitud');

async function recalcularEstadoMascota(mascotaId) {
    const mascota = await Mascota.findById(mascotaId).select('estado');
    if (!mascota || mascota.estado === 'adoptada') return;

    const pendientes = await Solicitud.countDocuments({ mascota: mascotaId, estado: 'pendiente' });
    const nuevoEstado = pendientes > 0 ? 'en_proceso' : 'disponible';

    if (mascota.estado !== nuevoEstado) {
        await Mascota.updateOne({ _id: mascotaId }, { $set: { estado: nuevoEstado } });
    }
}

module.exports = { recalcularEstadoMascota };
