// ============================================================
// MODELO: Adopción
// Colección en MongoDB: "adopciones"
// Se crea AUTOMÁTICAMENTE cuando un admin aprueba una solicitud.
// ============================================================
const mongoose = require('mongoose');

const adopcionSchema = new mongoose.Schema({
    // unique: una solicitud solo puede generar UNA adopción
    solicitud: { type: mongoose.Schema.Types.ObjectId, ref: 'Solicitud', required: true, unique: true },
    usuario: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario', required: true },
    // unique: una mascota solo puede ser adoptada UNA vez
    mascota: { type: mongoose.Schema.Types.ObjectId, ref: 'Mascota', required: true, unique: true },
    fechaAdopcion: { type: Date, default: Date.now },
    observaciones: { type: String, trim: true, maxlength: [300, 'Las observaciones no pueden pasar de 300 caracteres'], default: '' }
}, { timestamps: true });

const Adopcion = mongoose.model('Adopcion', adopcionSchema, 'adopciones');
module.exports = Adopcion;
