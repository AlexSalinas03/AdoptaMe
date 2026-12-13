// Error con código HTTP. Lo lanzamos con "throw new ErrorHTTP(404, 'No encontrado')"
// y el manejador central (middlewares/errores.js) lo convierte en respuesta JSON.
class ErrorHTTP extends Error {
    constructor(status, mensaje) {
        super(mensaje);
        this.status = status;
        this.esErrorHTTP = true;
    }
}
module.exports = ErrorHTTP;
