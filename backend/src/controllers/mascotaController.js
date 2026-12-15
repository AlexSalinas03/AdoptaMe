// ============================================================
// CONTROLADOR DE MASCOTAS
// Consultar: público. Crear / editar / eliminar: solo admin.
// ============================================================
const Mascota = require('../models/Mascota');
const Solicitud = require('../models/Solicitud');
const ErrorHTTP = require('../utils/ErrorHTTP');
const { borrarMensajesDe } = require('../utils/borrarMensajes');

// Escapa caracteres especiales para usar texto del usuario dentro de una RegExp
const escaparRegex = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Ordenamientos permitidos (el cliente manda ?orden=az, etc.)
// Se agrega _id como segundo criterio de desempate: sin él, dos mascotas con la misma
// fecha o el mismo nombre podrían cambiar de lugar entre páginas y repetirse u omitirse al paginar.
const ORDENES = {
    reciente: { fechaIngreso: -1, _id: -1 },
    antiguo: { fechaIngreso: 1, _id: 1 },
    az: { nombre: 1, _id: 1 },
    za: { nombre: -1, _id: -1 }
};

// Campos que el cliente puede pedir con ?campos=nombre,foto (proyección)
const CAMPOS_PERMITIDOS = ['nombre', 'especie', 'raza', 'sexo', 'tamano', 'edad', 'salud', 'descripcion', 'estado', 'foto', 'fechaIngreso'];

//consultar con filtros, búsqueda, orden, proyección y paginación (GET /api/mascotas)
// Ejemplo: /api/mascotas?especie=perro&estado=disponible&q=cariñoso&orden=az&page=1&limit=12&campos=nombre,foto
async function listar(req, res, next) {
    try {
        const { especie, sexo, tamano, estado, q, vacunado, esterilizado, orden, campos } = req.query;

        // 1) FILTROS: solo agregamos al filtro lo que el cliente mandó
        const filtro = {};
        if (especie) filtro.especie = especie;
        if (sexo) filtro.sexo = sexo;
        if (tamano) filtro.tamano = tamano;
        if (estado) filtro.estado = estado;
        if (vacunado !== undefined) filtro['salud.vacunado'] = vacunado === 'true';
        if (esterilizado !== undefined) filtro['salud.esterilizado'] = esterilizado === 'true';
        if (q) {
            const texto = new RegExp(escaparRegex(q), 'i'); // 'i' = ignora mayúsculas
            filtro.$or = [{ nombre: texto }, { raza: texto }, { descripcion: texto }];
        }

        // 2) PROYECCIÓN: devolver solo algunos campos
        let proyeccion = '';
        if (campos) {
            proyeccion = campos.split(',').map(c => c.trim()).filter(c => CAMPOS_PERMITIDOS.includes(c)).join(' ');
        }

        // 3) PAGINACIÓN
        const pagina = Math.max(parseInt(req.query.page) || 1, 1);
        const limite = Math.min(Math.max(parseInt(req.query.limit) || 12, 1), 50);

        const total = await Mascota.countDocuments(filtro);
        const mascotas = await Mascota.find(filtro, proyeccion)
            .sort(ORDENES[orden] || ORDENES.reciente)   // 4) ORDENAMIENTO
            .skip((pagina - 1) * limite)
            .limit(limite);

        res.status(200).json({
            total,
            pagina,
            totalPaginas: Math.ceil(total / limite),
            datos: mascotas
        });
    } catch (error) {
        next(error);
    }
}

//consultar una (GET /api/mascotas/:id)
async function obtener(req, res, next) {
    try {
        // populate: cambia el _id guardado en "publicadoPor" por los datos reales del usuario
        const mascota = await Mascota.findById(req.params.id).populate('publicadoPor', 'nombre correo');
        if (!mascota) throw new ErrorHTTP(404, 'Mascota no encontrada');
        res.status(200).json(mascota);
    } catch (error) {
        next(error);
    }
}

//insertar (POST /api/mascotas) - admin
async function crear(req, res, next) {
    try {
        const nueva = new Mascota({ ...req.body, publicadoPor: req.usuario.id });
        const guardada = await nueva.save();
        res.status(201).json({ mensaje: 'Mascota registrada con éxito', mascota: guardada });
    } catch (error) {
        next(error);
    }
}

//editar (PUT /api/mascotas/:id) - admin
async function actualizar(req, res, next) {
    try {
        const mascota = await Mascota.findById(req.params.id);
        if (!mascota) throw new ErrorHTTP(404, 'Mascota no encontrada');

        // Quitamos campos que no se deben modificar desde el body
        const { _id, publicadoPor, createdAt, updatedAt, ...cambios } = req.body;
        mascota.set(cambios);
        await mascota.save(); // save() vuelve a validar todo el documento

        res.status(200).json({ mensaje: 'Mascota actualizada con éxito', mascota });
    } catch (error) {
        next(error);
    }
}

//eliminar (DELETE /api/mascotas/:id) - admin
async function eliminar(req, res, next) {
    try {
        const mascota = await Mascota.findById(req.params.id);
        if (!mascota) throw new ErrorHTTP(404, 'Mascota no encontrada');

        // Una mascota adoptada forma parte del historial: no se borra
        if (mascota.estado === 'adoptada') {
            throw new ErrorHTTP(409, 'No se puede eliminar una mascota que ya fue adoptada');
        }

        // Sus solicitudes (y las conversaciones de esas solicitudes) ya no tienen sentido
        await borrarMensajesDe(await Solicitud.distinct('_id', { mascota: mascota._id }));
        await Solicitud.deleteMany({ mascota: mascota._id });
        await mascota.deleteOne();
        res.status(200).json({ mensaje: 'Mascota eliminada con éxito', mascota: { id: mascota._id, nombre: mascota.nombre } });
    } catch (error) {
        next(error);
    }
}

module.exports = { listar, obtener, crear, actualizar, eliminar };
