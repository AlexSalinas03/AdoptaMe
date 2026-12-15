// Borra las conversaciones de una o varias solicitudes.
// Se usa cuando se elimina una solicitud, una mascota o un usuario, para no dejar mensajes huérfanos.
const Mensaje = require('../models/Mensaje');

async function borrarMensajesDe(solicitudIds) {
    if (!solicitudIds || !solicitudIds.length) return;
    await Mensaje.deleteMany({ solicitud: { $in: solicitudIds } });
}

module.exports = { borrarMensajesDe };
