// Valida que el parámetro :id de la URL sea un ObjectId de MongoDB válido.
// Se usa con router.param('id', validarId) -> responde 400 en vez de reventar con un CastError.
const mongoose = require('mongoose');
const ErrorHTTP = require('../utils/ErrorHTTP');

function validarId(req, res, next, id) {
    if (!mongoose.isValidObjectId(id)) {
        return next(new ErrorHTTP(400, 'El id proporcionado no es válido'));
    }
    next();
}

module.exports = validarId;
