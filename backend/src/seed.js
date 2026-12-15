// ============================================================
// DATOS DE EJEMPLO  ->  npm run seed
// ⚠ BORRA el contenido de las 4 colecciones y lo vuelve a crear.
// Úsalo para dejar la base lista para pruebas y para el video demo.
// ============================================================
require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const conectarDB = require('./config/db');
const Usuario = require('./models/Usuario');
const Mascota = require('./models/Mascota');
const Solicitud = require('./models/Solicitud');
const Adopcion = require('./models/Adopcion');
const Mensaje = require('./models/Mensaje');
const { aprobarSolicitud } = require('./utils/servicioAdopcion');
const { recalcularEstadoMascota } = require('./utils/estadoMascota');

const m = (nombre, especie, raza, sexo, tamano, valor, unidad, salud, descripcion, foto) =>
    ({ nombre, especie, raza, sexo, tamano, edad: { valor, unidad }, salud, descripcion, foto: `img/mascotas/${foto}` });

const MASCOTAS = [
    m('Nube', 'perro', 'Mestizo', 'Hembra', 'grande', 2, 'años', { vacunado: true, esterilizado: true, desparasitado: true }, 'Tranquila y paseadora. Camina con correa como toda una profesional y se lleva bien con otros perros.', 'nube.jpg'),
    m('Kenai', 'perro', 'Mestizo', 'Macho', 'mediano', 4, 'meses', { vacunado: true, desparasitado: true }, 'Cachorro juguetón y curioso. Le encanta explorar y perseguir hojas.', 'kenai.jpg'),
    m('Barbie', 'perro', 'Mestizo', 'Hembra', 'pequeño', 3, 'meses', { vacunado: true }, 'Pequeña y cariñosa. Rescatada de la calle, ahora busca un regazo donde dormir.', 'barbie.jpg'),
    m('Beto', 'perro', 'Mestizo', 'Macho', 'mediano', 4, 'meses', { vacunado: true, desparasitado: true }, 'Muy inteligente y activo. Ideal para una familia con patio.', 'beto.jpg'),
    m('Bianca', 'perro', 'Mestizo', 'Hembra', 'pequeño', 2, 'meses', { desparasitado: true }, 'Dulce y tímida al inicio, pero se vuelve pegadita en cuanto agarra confianza.', 'bianca.jpg'),
    m('Osiris', 'perro', 'Labrador mestizo', 'Macho', 'grande', 3, 'años', { vacunado: true, esterilizado: true, desparasitado: true }, 'Noble y leal. Sabe caminar con correa y busca un hogar con espacio para correr.', 'osiris.jpg'),
    m('Capitán', 'perro', 'Labrador mestizo', 'Macho', 'grande', 4, 'años', { vacunado: true, esterilizado: true, desparasitado: true }, 'Un adulto bonachón con mucho estilo (el gorrito es opcional). Perfecto compañero de sofá.', 'capitan.jpg'),
    m('Copito', 'perro', 'Mestizo', 'Macho', 'pequeño', 2, 'meses', { desparasitado: true }, 'Cachorrito durmilón. Se la pasa soñando y comiendo; necesita mucho cariño.', 'copito.jpg'),
    m('Caty', 'gato', 'Doméstico', 'Hembra', 'mediano', 2, 'años', { vacunado: true, esterilizado: true, desparasitado: true }, 'Elegante y observadora, con su traje blanco y negro. Cariñosa con quien le gana la confianza.', 'caty.jpg'),
    m('Dorothy', 'gato', 'Doméstico', 'Hembra', 'mediano', 3, 'años', { vacunado: true, esterilizado: true, desparasitado: true }, 'Curiosa y sociable, de ojos verdes enormes. Le gusta estar donde está la gente.', 'dorothy.jpg'),
    m('Tigre', 'gato', 'Atigrado', 'Macho', 'mediano', 5, 'años', { vacunado: true, esterilizado: true, desparasitado: true }, 'Gato adulto de mirada profunda. Independiente, tranquilo y muy limpio.', 'tigre.jpg'),
    m('Titi', 'gato', 'Atigrado', 'Hembra', 'pequeño', 5, 'meses', { vacunado: true, desparasitado: true }, 'Gatita juguetona que no para de trepar. Perfecta para quien quiere diversión en casa.', 'titi.jpg')
];

async function sembrar() {
    await conectarDB();
    console.log(`Base de datos: ${mongoose.connection.name}  -> limpiando colecciones...`);
    await Promise.all([Usuario.deleteMany(), Mascota.deleteMany(), Solicitud.deleteMany(), Adopcion.deleteMany(), Mensaje.deleteMany()]);

    // Usuarios
    const hash = (p) => bcrypt.hash(p, 10);
    const [admin, ana, luis] = await Usuario.create([
        { nombre: 'Administrador AdoptaMe', correo: 'admin@adoptame.com', password: await hash('Admin123'), telefono: '3111234567', rol: 'admin' },
        { nombre: 'Ana López', correo: 'ana@example.com', password: await hash('Ana12345'), telefono: '3117654321', rol: 'adoptante' },
        { nombre: 'Luis Ramírez', correo: 'luis@example.com', password: await hash('Luis12345'), telefono: '3119876543', rol: 'adoptante' }
    ]);

    // Mascotas (todas publicadas por el admin)
    const mascotas = await Mascota.create(MASCOTAS.map(x => ({ ...x, publicadoPor: admin._id })));
    const por = (nombre) => mascotas.find(x => x.nombre === nombre);

    // Solicitudes de ejemplo
    const s1 = await Solicitud.create({ usuario: ana._id, mascota: por('Nube')._id, motivo: 'Vivo en casa con patio y quiero una compañera para salir a caminar todos los días.', tipoVivienda: 'casa' });
    const s2 = await Solicitud.create({ usuario: luis._id, mascota: por('Nube')._id, motivo: 'Siempre he tenido perros grandes y tengo tiempo para dedicarle a una nueva mascota.', tipoVivienda: 'casa', tieneOtrasMascotas: true });
    const s3 = await Solicitud.create({ usuario: luis._id, mascota: por('Dorothy')._id, motivo: 'Busco una gata tranquila para mi departamento; trabajo desde casa y estaría acompañada.', tipoVivienda: 'departamento' });
    const s4 = await Solicitud.create({ usuario: ana._id, mascota: por('Caty')._id, motivo: 'Quiero adoptar una gatita adulta porque tienen menos oportunidades de ser adoptadas.', tipoVivienda: 'casa' });

    // Una adopción ya concretada (para que las pantallas y estadísticas tengan datos)
    await aprobarSolicitud(s4, { respuestaAdmin: '¡Felicidades! Pasa por ella esta semana.', observaciones: 'Entregada con cartilla de vacunación.' });

    // Conversaciones de ejemplo: el admin le hace una pregunta a Ana (sin leer) y la adopción de Caty ya tiene su hilo
    await Mensaje.create([
        { solicitud: s1._id, autor: admin._id, autorRol: 'admin', texto: 'Hola Ana, gracias por tu solicitud. ¿Tienes experiencia con perros de tamaño grande?' },
        { solicitud: s4._id, autor: admin._id, autorRol: 'admin', leido: true, texto: '¡Felicidades! Puedes pasar por Caty esta semana, de lunes a viernes de 10:00 a 17:00.' },
        { solicitud: s4._id, autor: ana._id, autorRol: 'adoptante', leido: true, texto: '¡Muchas gracias! Paso el jueves por la tarde.' }
    ]);

    for (const x of mascotas) await recalcularEstadoMascota(x._id);

    console.log('✔ Datos de ejemplo creados');
    console.log('   Admin:      admin@adoptame.com / Admin123');
    console.log('   Adoptante:  ana@example.com    / Ana12345');
    console.log('   Adoptante:  luis@example.com   / Luis12345');
    await mongoose.disconnect();
}

sembrar().catch(async (error) => {
    console.error('Error en el seed:', error);
    await mongoose.disconnect();
    process.exit(1);
});
