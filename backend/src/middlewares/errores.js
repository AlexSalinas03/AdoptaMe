// ============================================================
// MANEJO CENTRAL DE ERRORES
// Todos los controladores hacen "catch (error) { next(error) }" y
// aquí se traduce cada tipo de error al código HTTP correcto.
// Así el servidor nunca se cae y siempre responde en JSON.
// ============================================================
const ErrorHTTP = require('../utils/ErrorHTTP');

// Se ejecuta cuando ninguna ruta coincidió -> 404
function rutaNoEncontrada(req, res, next) {
    next(new ErrorHTTP(404, `La ruta ${req.method} ${req.originalUrl} no existe`));
}

function manejarErrores(error, req, res, next) {
    let status = 500;
    let mensaje = 'Error interno del servidor';
    let detalles;

    if (error.esErrorHTTP) {                          // errores lanzados por nosotros
        status = error.status;
        mensaje = error.message;
        if (error.errores) detalles = error.errores;   // errores por campo (opcionales)

    } else if (error.name === 'ValidationError') {    // falló una validación del esquema Mongoose
        status = 400;
        mensaje = 'Hay datos inválidos en la petición';
        detalles = {};
        for (const campo in error.errors) detalles[campo] = error.errors[campo].message;

    } else if (error.name === 'CastError') {          // tipo de dato incorrecto (ej. texto donde va un número)
        status = 400;
        mensaje = `El valor del campo "${error.path}" no es válido`;

    } else if (error.code === 11000) {                // clave duplicada (índice único)
        status = 409;
        const campo = Object.keys(error.keyPattern || {})[0];
        if (campo === 'correo') mensaje = 'Ya existe un usuario registrado con ese correo';
        else if (campo === 'usuario') mensaje = 'Ya tienes una solicitud pendiente para esta mascota';
        else if (campo === 'mascota') mensaje = 'Esta mascota ya fue adoptada';
        else if (campo === 'solicitud') mensaje = 'Esta solicitud ya tiene una adopción registrada';
        else mensaje = 'Ya existe un registro con esos datos';

    } else if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
        status = 401;
        mensaje = error.name === 'TokenExpiredError' ? 'Tu sesión expiró, inicia sesión de nuevo' : 'Token inválido';

    } else if (error.type === 'entity.parse.failed') { // JSON mal escrito en el body
        status = 400;
        mensaje = 'El cuerpo de la petición no es un JSON válido';
    }

    if (status === 500) console.error('Error no controlado:', error);

    const respuesta = { mensaje };
    if (detalles) respuesta.errores = detalles;
    // En desarrollo mostramos el error original para depurar
    if (status === 500 && process.env.NODE_ENV !== 'production') respuesta.detalle = error.message;

    res.status(status).json(respuesta);
}

module.exports = { rutaNoEncontrada, manejarErrores };
