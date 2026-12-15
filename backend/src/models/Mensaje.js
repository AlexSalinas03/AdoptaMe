// ============================================================
// MODELO: Mensaje
// Colección en MongoDB: "mensajes"
// Conversación entre el administrador y quien envió una solicitud.
// Cada mensaje pertenece a UNA solicitud (así cada solicitud tiene su "hilo").
//
// ¿Por qué una colección aparte y no un arreglo dentro de Solicitud?
// Una conversación puede crecer sin límite, y los arreglos que crecen sin
// control dentro de un documento son un mal patrón en MongoDB (el documento
// tiene un tope de 16 MB y cada mensaje nuevo reescribiría todo el arreglo).
// Con una colección aparte también podemos contar los "no leídos" con una agregación.
// ============================================================
const mongoose = require('mongoose');

const mensajeSchema = new mongoose.Schema({
    solicitud: { type: mongoose.Schema.Types.ObjectId, ref: 'Solicitud', required: [true, 'La solicitud es obligatoria'] },
    autor: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario', required: [true, 'El autor es obligatorio'] },
    // Rol del autor al escribir. Se guarda para saber de qué "lado" viene el mensaje
    // sin depender de que el usuario siga existiendo.
    autorRol: { type: String, enum: ['adoptante', 'admin'], required: true },
    texto: {
        type: String,
        required: [true, 'Escribe un mensaje'],
        trim: true,
        minlength: [1, 'Escribe un mensaje'],
        maxlength: [500, 'El mensaje no puede pasar de 500 caracteres']
    },
    // true cuando la OTRA parte ya lo leyó (el admin lee los de adoptantes y viceversa)
    leido: { type: Boolean, default: false }
}, { timestamps: true });

// Para traer rápido el hilo de una solicitud en orden cronológico
mensajeSchema.index({ solicitud: 1, createdAt: 1 });

const Mensaje = mongoose.model('Mensaje', mensajeSchema, 'mensajes');
module.exports = Mensaje;
