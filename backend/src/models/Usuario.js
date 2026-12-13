// ============================================================
// MODELO: Usuario
// Colección en MongoDB: "usuarios"
// Representa a cualquier persona registrada: adoptantes y admins.
// ============================================================
const mongoose = require('mongoose');

const usuarioSchema = new mongoose.Schema({
    nombre: {
        type: String,
        required: [true, 'El nombre es obligatorio'],
        trim: true,
        minlength: [3, 'El nombre debe tener al menos 3 caracteres'],
        maxlength: [60, 'El nombre no puede pasar de 60 caracteres']
    },
    correo: {
        type: String,
        required: [true, 'El correo es obligatorio'],
        unique: true,          // crea un índice único: no se repiten correos
        lowercase: true,       // siempre se guarda en minúsculas
        trim: true,
        match: [/^\S+@\S+\.\S+$/, 'El correo no tiene un formato válido']
    },
    password: {
        type: String,
        required: [true, 'La contraseña es obligatoria'],
        minlength: [6, 'La contraseña debe tener al menos 6 caracteres'],
        select: false          // NUNCA se devuelve en las consultas, salvo que se pida con .select('+password')
    },
    telefono: {
        type: String,
        trim: true,
        match: [/^[0-9]{10}$/, 'El teléfono debe tener 10 dígitos']
    },
    rol: {
        type: String,
        enum: { values: ['adoptante', 'admin'], message: 'El rol debe ser adoptante o admin' },
        default: 'adoptante'
    },
    activo: { type: Boolean, default: true }
}, { timestamps: true }); // agrega createdAt y updatedAt automáticamente

const Usuario = mongoose.model('Usuario', usuarioSchema, 'usuarios');
module.exports = Usuario;
