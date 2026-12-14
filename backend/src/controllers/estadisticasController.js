// ============================================================
// ESTADÍSTICAS con el Aggregation Framework de MongoDB
// Un "pipeline" es una lista de etapas; cada etapa transforma los
// documentos y se los pasa a la siguiente ($match -> $group -> $sort ...).
// ============================================================
const Mascota = require('../models/Mascota');
const Solicitud = require('../models/Solicitud');
const Adopcion = require('../models/Adopcion');

// Convierte [{_id:'perro', total:3}] en {perro:3}
const aObjeto = (arr) => arr.reduce((acc, x) => { acc[x._id] = x.total; return acc; }, {});

// Adopciones agrupadas por especie de la mascota.
// Paso 1: ids de las mascotas adoptadas. Paso 2: agrupar esas mascotas por especie.
// (Otra opción es una sola consulta con $lookup, que funciona como un JOIN entre colecciones.)
async function agruparAdopcionesPorEspecie() {
    const ids = await Adopcion.distinct('mascota');
    return Mascota.aggregate([
        { $match: { _id: { $in: ids } } },
        { $group: { _id: '$especie', total: { $sum: 1 } } },
        { $sort: { total: -1 } }
    ]);
}

//consultar (GET /api/estadisticas)
async function resumen(req, res, next) {
    try {
        const [mascotasPorEstado, disponiblesPorEspecie, solicitudesPorEstado, adopcionesPorEspecie, totalAdopciones] = await Promise.all([
            // Cuántas mascotas hay en cada estado
            Mascota.aggregate([
                { $group: { _id: '$estado', total: { $sum: 1 } } }
            ]),
            // Mascotas disponibles agrupadas por especie
            Mascota.aggregate([
                { $match: { estado: 'disponible' } },
                { $group: { _id: '$especie', total: { $sum: 1 } } },
                { $sort: { total: -1 } }
            ]),
            // Solicitudes por estado
            Solicitud.aggregate([
                { $group: { _id: '$estado', total: { $sum: 1 } } }
            ]),
            // Adopciones por especie: se resuelve en dos pasos (ver función de abajo)
            agruparAdopcionesPorEspecie(),
            Adopcion.countDocuments()
        ]);

        res.status(200).json({
            mascotasPorEstado: aObjeto(mascotasPorEstado),
            disponiblesPorEspecie: aObjeto(disponiblesPorEspecie),
            solicitudesPorEstado: aObjeto(solicitudesPorEstado),
            adopcionesPorEspecie: aObjeto(adopcionesPorEspecie),
            totalAdopciones
        });
    } catch (error) {
        next(error);
    }
}

module.exports = { resumen };
