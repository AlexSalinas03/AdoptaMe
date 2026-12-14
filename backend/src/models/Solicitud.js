// ============================================================
// MODELO: Solicitud de adopción
// Colección en MongoDB: "solicitudes"
// Relaciona a un Usuario con una Mascota (dos referencias).
// ============================================================
const mongoose = require('mongoose');

const solicitudSchema = new mongoose.Schema({
    usuario: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario', required: [true, 'El usuario es obligatorio'] },
    mascota: { type: mongoose.Schema.Types.ObjectId, ref: 'Mascota', required: [true, 'La mascota es obligatoria'] },
    motivo: {
        type: String,
        required: [true, 'Cuéntanos por qué quieres adoptar'],
        trim: true,
        minlength: [20, 'El motivo debe tener al menos 20 caracteres'],
        maxlength: [500, 'El motivo no puede pasar de 500 caracteres']
    },
    tipoVivienda: {
        type: String,
        enum: { values: ['casa', 'departamento', 'otro'], message: 'El tipo de vivienda debe ser casa, departamento u otro' },
        default: 'casa'
    },
    tieneOtrasMascotas: { type: Boolean, default: false },
    estado: {
        type: String,
        enum: { values: ['pendiente', 'aprobada', 'rechazada'], message: 'Estado inválido (pendiente, aprobada o rechazada)' },
        default: 'pendiente'
    },
    respuestaAdmin: { type: String, trim: true, maxlength: [300, 'La respuesta no puede pasar de 300 caracteres'], default: '' },
    fechaResolucion: { type: Date }
}, { timestamps: true });

// Un usuario NO puede tener dos solicitudes PENDIENTES para la misma mascota.
// (índice único parcial: solo aplica cuando estado = 'pendiente')
solicitudSchema.index(
    { usuario: 1, mascota: 1 },
    { unique: true, partialFilterExpression: { estado: 'pendiente' } }
);

const Solicitud = mongoose.model('Solicitud', solicitudSchema, 'solicitudes');
module.exports = Solicitud;
