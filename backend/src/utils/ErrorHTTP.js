// Error con código HTTP. Lo lanzamos con "throw new ErrorHTTP(404, 'No encontrado')"
// y el manejador central (middlewares/errores.js) lo convierte en respuesta JSON.
// El tercer parámetro es opcional: errores por campo, ej. { passwordActual: 'Es incorrecta' }
class ErrorHTTP extends Error {
    constructor(status, mensaje, errores) {
        super(mensaje);
        this.status = status;
        this.errores = errores;
        this.esErrorHTTP = true;
    }
}
module.exports = ErrorHTTP;
