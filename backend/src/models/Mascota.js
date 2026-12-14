// ============================================================
// MODELO: Mascota
// Colección en MongoDB: "mascotas"
// Incluye dos subdocumentos EMBEBIDOS (edad y salud) y una
// REFERENCIA al usuario (admin) que la publicó.
// ============================================================
const mongoose = require('mongoose');

// Subdocumento embebido: la edad se guarda junto con la mascota
const edadSchema = new mongoose.Schema({
    valor: { type: Number, required: [true, 'La edad es obligatoria'], min: [0, 'La edad no puede ser negativa'], max: [30, 'La edad no parece válida'] },
    unidad: { type: String, enum: { values: ['meses', 'años'], message: 'La unidad debe ser meses o años' }, default: 'años' }
}, { _id: false }); // no necesitamos un _id propio para este subdocumento

// Subdocumento embebido: datos de salud
const saludSchema = new mongoose.Schema({
    vacunado: { type: Boolean, default: false },
    esterilizado: { type: Boolean, default: false },
    desparasitado: { type: Boolean, default: false }
}, { _id: false });

const mascotaSchema = new mongoose.Schema({
    nombre: {
        type: String,
        required: [true, 'El nombre de la mascota es obligatorio'],
        trim: true,
        maxlength: [40, 'El nombre no puede pasar de 40 caracteres']
    },
    especie: {
        type: String,
        required: [true, 'La especie es obligatoria'],
        enum: { values: ['perro', 'gato', 'otro'], message: 'La especie debe ser perro, gato u otro' }
    },
    raza: { type: String, trim: true, default: 'Mestizo' },
    sexo: {
        type: String,
        required: [true, 'El sexo es obligatorio'],
        enum: { values: ['Macho', 'Hembra'], message: 'El sexo debe ser Macho o Hembra' }
    },
    tamano: {
        type: String,
        enum: { values: ['pequeño', 'mediano', 'grande'], message: 'El tamaño debe ser pequeño, mediano o grande' },
        default: 'mediano'
    },
    edad: { type: edadSchema, required: [true, 'La edad es obligatoria'] },
    salud: { type: saludSchema, default: () => ({}) },
    descripcion: { type: String, trim: true, maxlength: [500, 'La descripción no puede pasar de 500 caracteres'], default: '' },
    estado: {
        type: String,
        enum: { values: ['disponible', 'en_proceso', 'adoptada'], message: 'Estado inválido (disponible, en_proceso o adoptada)' },
        default: 'disponible'
    },
    // Puede ser una ruta relativa (img/mascotas/nube.jpg) o una URL completa (https://...)
    foto: { type: String, trim: true, default: 'img/mascotas/sin-foto.jpg' },
    // REFERENCIA: guarda solo el _id del usuario; con populate() se trae el documento completo
    publicadoPor: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario' },
    fechaIngreso: { type: Date, default: Date.now }
}, { timestamps: true });

// Índices para que las búsquedas con filtros sean rápidas
mascotaSchema.index({ especie: 1, estado: 1 });
mascotaSchema.index({ nombre: 'text', descripcion: 'text' }); // búsqueda por texto

const Mascota = mongoose.model('Mascota', mascotaSchema, 'mascotas');
module.exports = Mascota;
