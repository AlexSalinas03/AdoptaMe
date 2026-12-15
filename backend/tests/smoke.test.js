// ============================================================
// PRUEBA DE HUMO: recorre los flujos principales de la API.
// Uso:  1) npm run seed   2) npm run dev (en otra terminal)   3) npm test
// Cambia la URL con:  API_URL=https://tu-api.vercel.app npm test
// ============================================================
const BASE = process.env.API_URL || 'http://localhost:3000';
let ok = 0, fallos = 0;

function verificar(descripcion, condicion, extra = '') {
    if (condicion) { ok++; console.log('  ✔', descripcion); }
    else { fallos++; console.log('  ✘', descripcion, extra); }
}

async function llamar(metodo, ruta, { token, body, headers = {}, raw } = {}) {
    // "Connection: close" = cada petición usa su propia conexión (evita errores ECONNRESET
    // por reutilizar una conexión que el servidor ya cerró, algo que pasa en algunos equipos)
    const h = { Connection: 'close', ...headers };
    if (token) h.Authorization = 'Bearer ' + token;
    if (body !== undefined || raw !== undefined) h['Content-Type'] = 'application/json';
    const r = await fetch(BASE + ruta, { method: metodo, headers: h, body: raw !== undefined ? raw : (body !== undefined ? JSON.stringify(body) : undefined) });
    let json = null;
    try { json = await r.json(); } catch { /* sin cuerpo */ }
    return { status: r.status, json, headers: r.headers };
}

(async () => {
    console.log('\n== Básico ==');
    let r = await llamar('GET', '/');
    verificar('GET / responde 200', r.status === 200);
    r = await llamar('GET', '/api/ruta-que-no-existe');
    verificar('Ruta inexistente -> 404', r.status === 404);
    r = await llamar('POST', '/api/auth/login', { raw: '{malo' });
    verificar('JSON mal formado -> 400', r.status === 400, JSON.stringify(r.json));
    r = await llamar('GET', '/', { headers: { Origin: 'http://127.0.0.1:5500' } });
    verificar('CORS permite el origen configurado', r.headers.get('access-control-allow-origin') === 'http://127.0.0.1:5500');
    r = await llamar('GET', '/', { headers: { Origin: 'http://sitio-malo.com' } });
    verificar('CORS NO permite otros orígenes', !r.headers.get('access-control-allow-origin'));

    console.log('\n== Autenticación ==');
    r = await llamar('POST', '/api/auth/login', { body: { correo: 'admin@adoptame.com', password: 'mal' } });
    verificar('Login con contraseña mala -> 401', r.status === 401);
    r = await llamar('POST', '/api/auth/login', { body: { correo: 'admin@adoptame.com', password: 'Admin123' } });
    verificar('Login admin -> 200 con token', r.status === 200 && r.json.token && r.json.usuario.rol === 'admin' && !r.json.usuario.password);
    const admin = r.json.token;
    r = await llamar('POST', '/api/auth/login', { body: { correo: 'ana@example.com', password: 'Ana12345' } });
    const ana = r.json.token;
    r = await llamar('POST', '/api/auth/login', { body: { correo: 'luis@example.com', password: 'Luis12345' } });
    const luis = r.json.token;

    const correoNuevo = `prueba${Date.now()}@example.com`;
    r = await llamar('POST', '/api/auth/registro', { body: { nombre: 'Persona Prueba', correo: correoNuevo, password: 'Clave123', telefono: '3110000000', rol: 'admin' } });
    verificar('Registro -> 201 y SIEMPRE rol adoptante', r.status === 201 && r.json.usuario.rol === 'adoptante', JSON.stringify(r.json));
    const nuevo = r.json.token;
    r = await llamar('POST', '/api/auth/registro', { body: { nombre: 'Persona Prueba', correo: correoNuevo, password: 'Clave123' } });
    verificar('Correo repetido -> 409', r.status === 409);
    r = await llamar('POST', '/api/auth/registro', { body: { nombre: 'X', correo: 'malcorreo', password: '123' } });
    verificar('Registro inválido -> 400', r.status === 400);
    r = await llamar('GET', '/api/auth/perfil', { token: nuevo });
    verificar('Perfil con token -> 200', r.status === 200 && r.json.correo === correoNuevo);
    r = await llamar('GET', '/api/auth/perfil', { token: 'token.falso.123' });
    verificar('Token falso -> 401', r.status === 401);

    console.log('\n== Mascotas: consultas ==');
    r = await llamar('GET', '/api/mascotas?limit=50');
    verificar('Listar -> 12 mascotas', r.status === 200 && r.json.total === 12 && r.json.datos.length === 12, JSON.stringify(r.json).slice(0, 200));
    r = await llamar('GET', '/api/mascotas?especie=gato');
    verificar('Filtro especie=gato -> 4', r.json.total === 4);
    r = await llamar('GET', '/api/mascotas?especie=perro&tamano=grande');
    verificar('Filtros combinados perro+grande', r.json.total === 3, 'total=' + r.json.total);
    r = await llamar('GET', '/api/mascotas?q=nube');
    verificar('Búsqueda q=nube -> 1', r.json.total === 1 && r.json.datos[0].nombre === 'Nube');
    r = await llamar('GET', '/api/mascotas?orden=az&limit=3');
    verificar('Orden A-Z', r.json.datos[0].nombre === 'Barbie', r.json.datos.map(x => x.nombre).join(','));
    r = await llamar('GET', '/api/mascotas?campos=nombre,foto&limit=1');
    verificar('Proyección (solo nombre y foto)', r.json.datos[0].nombre && r.json.datos[0].foto && r.json.datos[0].especie === undefined);
    r = await llamar('GET', '/api/mascotas?limit=5&page=3');
    verificar('Paginación (pág 3, limit 5)', r.json.datos.length === 2 && r.json.totalPaginas === 3, JSON.stringify([r.json.datos.length, r.json.totalPaginas]));
    r = await llamar('GET', '/api/mascotas?vacunado=true&esterilizado=true&especie=gato');
    verificar('Filtro por subdocumento salud', r.json.total === 3, 'total=' + r.json.total);
    r = await llamar('GET', '/api/mascotas/abc');
    verificar('Id inválido -> 400', r.status === 400);
    r = await llamar('GET', '/api/mascotas/64b000000000000000000000');
    verificar('Id inexistente -> 404', r.status === 404);
    r = await llamar('GET', '/api/mascotas?q=titi');
    const titi = r.json.datos[0];
    r = await llamar('GET', '/api/mascotas/' + titi._id);
    verificar('Obtener una (populate publicadoPor)', r.status === 200 && r.json.publicadoPor.nombre === 'Administrador AdoptaMe' && r.json.edad.valor === 5);

    console.log('\n== Mascotas: CRUD y permisos ==');
    const datosMascota = { nombre: 'Rocky', especie: 'perro', sexo: 'Macho', tamano: 'grande', edad: { valor: 3, unidad: 'años' }, descripcion: 'Prueba' };
    r = await llamar('POST', '/api/mascotas', { body: datosMascota });
    verificar('POST sin token -> 401', r.status === 401);
    r = await llamar('POST', '/api/mascotas', { token: ana, body: datosMascota });
    verificar('POST como adoptante -> 403', r.status === 403);
    r = await llamar('POST', '/api/mascotas', { token: admin, body: { nombre: 'Sin datos', especie: 'dragon' } });
    verificar('POST inválido -> 400 con errores por campo', r.status === 400 && r.json.errores && r.json.errores.especie, JSON.stringify(r.json));
    r = await llamar('POST', '/api/mascotas', { token: admin, body: datosMascota });
    verificar('POST válido -> 201', r.status === 201 && r.json.mascota.estado === 'disponible');
    const rocky = r.json.mascota._id;
    r = await llamar('PUT', '/api/mascotas/' + rocky, { token: admin, body: { descripcion: 'Editada', edad: { valor: 4 } } });
    verificar('PUT -> 200 (y conserva unidad por defecto)', r.status === 200 && r.json.mascota.descripcion === 'Editada' && r.json.mascota.edad.valor === 4 && r.json.mascota.edad.unidad === 'años', JSON.stringify(r.json));
    r = await llamar('PUT', '/api/mascotas/' + rocky, { token: admin, body: { sexo: 'Robot' } });
    verificar('PUT inválido -> 400', r.status === 400);
    r = await llamar('DELETE', '/api/mascotas/' + rocky, { token: admin });
    verificar('DELETE -> 200', r.status === 200);
    r = await llamar('DELETE', '/api/mascotas/' + rocky, { token: admin });
    verificar('DELETE otra vez -> 404', r.status === 404);

    console.log('\n== Solicitudes ==');
    r = await llamar('GET', '/api/solicitudes');
    verificar('Solicitudes sin token -> 401', r.status === 401);
    r = await llamar('GET', '/api/solicitudes', { token: ana });
    verificar('Ana solo ve las suyas (2)', r.status === 200 && r.json.length === 2 && r.json.every(s => s.usuario.correo === 'ana@example.com'), 'len=' + (r.json && r.json.length));
    r = await llamar('GET', '/api/solicitudes', { token: admin });
    verificar('Admin ve todas (4)', r.json.length === 4);

    const motivo = 'Quiero darle un hogar lleno de cariño y juegos a esta gatita.';
    r = await llamar('POST', '/api/solicitudes', { token: nuevo, body: { mascota: titi._id, motivo: 'corto' } });
    verificar('Motivo muy corto -> 400', r.status === 400);
    r = await llamar('POST', '/api/solicitudes', { token: nuevo, body: { mascota: titi._id, motivo, tipoVivienda: 'casa' } });
    verificar('Crear solicitud -> 201', r.status === 201 && r.json.solicitud.estado === 'pendiente');
    const solNueva = r.json.solicitud._id;
    r = await llamar('GET', '/api/mascotas/' + titi._id);
    verificar('Mascota pasa a en_proceso', r.json.estado === 'en_proceso');
    r = await llamar('POST', '/api/solicitudes', { token: nuevo, body: { mascota: titi._id, motivo } });
    verificar('Solicitud duplicada pendiente -> 409', r.status === 409, JSON.stringify(r.json));
    r = await llamar('GET', '/api/mascotas?q=caty');
    const caty = r.json.datos[0];
    verificar('Caty ya está adoptada (seed)', caty.estado === 'adoptada');
    r = await llamar('POST', '/api/solicitudes', { token: nuevo, body: { mascota: caty._id, motivo } });
    verificar('Solicitar mascota adoptada -> 409', r.status === 409);
    r = await llamar('PUT', '/api/solicitudes/' + solNueva, { token: nuevo, body: { motivo: motivo + ' (editado)' } });
    verificar('Dueño edita su solicitud pendiente', r.status === 200);
    r = await llamar('PUT', '/api/solicitudes/' + solNueva, { token: luis, body: { motivo: 'Intento editar la solicitud de otra persona ahora mismo' } });
    verificar('Otro usuario no puede editarla -> 403', r.status === 403);

    console.log('\n== Mensajes (admin <-> adoptante) ==');
    const hilo = '/api/mensajes/solicitud/' + solNueva;
    r = await llamar('GET', hilo);
    verificar('Mensajes sin token -> 401', r.status === 401);
    r = await llamar('GET', '/api/mensajes/solicitud/abc', { token: admin });
    verificar('Id inválido -> 400', r.status === 400);
    r = await llamar('GET', '/api/mensajes/no-leidos', { token: ana });
    verificar('Ana tiene 1 mensaje sin leer (el del seed)', r.status === 200 && r.json.total === 1, JSON.stringify(r.json));
    r = await llamar('POST', hilo, { token: luis, body: { texto: 'Intento escribir en una solicitud ajena' } });
    verificar('Otro usuario no puede escribir -> 403', r.status === 403);
    r = await llamar('GET', hilo, { token: luis });
    verificar('Otro usuario no puede leer -> 403', r.status === 403);
    r = await llamar('POST', hilo, { token: nuevo, body: { texto: '   ' } });
    verificar('Mensaje vacío -> 400', r.status === 400);
    r = await llamar('POST', hilo, { token: nuevo, body: { texto: 'x'.repeat(501) } });
    verificar('Mensaje de más de 500 caracteres -> 400', r.status === 400);
    r = await llamar('POST', hilo, { token: nuevo, body: { texto: 'Hola, ¿sigue disponible?', autorRol: 'admin' } });
    verificar('Adoptante envía mensaje -> 201 y el rol sale del token', r.status === 201 && r.json.nuevoMensaje.autorRol === 'adoptante' && r.json.nuevoMensaje.autor.nombre === 'Persona Prueba', JSON.stringify(r.json));
    r = await llamar('GET', '/api/mensajes/no-leidos', { token: admin });
    verificar('Admin tiene 1 mensaje sin leer en esa solicitud', r.status === 200 && r.json.porSolicitud[solNueva] === 1, JSON.stringify(r.json));
    r = await llamar('GET', '/api/mensajes/no-leidos', { token: nuevo });
    verificar('El autor no cuenta su propio mensaje como no leído', r.json.total === 0);
    r = await llamar('GET', hilo, { token: admin });
    verificar('Admin abre la conversación (1 mensaje)', r.status === 200 && r.json.mensajes.length === 1 && r.json.solicitud.estado === 'pendiente');
    r = await llamar('GET', '/api/mensajes/no-leidos', { token: admin });
    verificar('Al abrirla ya no quedan sin leer para el admin', !r.json.porSolicitud[solNueva]);
    r = await llamar('POST', hilo, { token: admin, body: { texto: 'Sí sigue disponible. ¿Tienes otras mascotas?' } });
    verificar('Admin responde -> 201 con rol admin', r.status === 201 && r.json.nuevoMensaje.autorRol === 'admin');
    r = await llamar('GET', '/api/mensajes/no-leidos', { token: nuevo });
    verificar('El adoptante tiene 1 sin leer', r.json.total === 1 && r.json.porSolicitud[solNueva] === 1, JSON.stringify(r.json));
    r = await llamar('GET', hilo, { token: nuevo });
    verificar('El adoptante ve los 2 mensajes en orden', r.json.mensajes.length === 2 && r.json.mensajes[0].autorRol === 'adoptante' && r.json.mensajes[1].autorRol === 'admin');
    r = await llamar('GET', '/api/mensajes/no-leidos', { token: nuevo });
    verificar('Tras abrirla quedan 0 sin leer', r.json.total === 0);
    r = await llamar('PUT', `/api/solicitudes/${solNueva}/resolver`, { token: nuevo, body: { estado: 'aprobada' } });
    verificar('Adoptante no puede resolver -> 403', r.status === 403);
    r = await llamar('PUT', `/api/solicitudes/${solNueva}/resolver`, { token: admin, body: { estado: 'quizas' } });
    verificar('Estado inválido -> 400', r.status === 400);
    r = await llamar('PUT', `/api/solicitudes/${solNueva}/resolver`, { token: admin, body: { estado: 'rechazada', respuestaAdmin: 'Prueba de rechazo' } });
    verificar('Admin rechaza -> 200', r.status === 200 && r.json.solicitud.estado === 'rechazada');
    r = await llamar('GET', '/api/mascotas/' + titi._id);
    verificar('Mascota vuelve a disponible', r.json.estado === 'disponible');
    r = await llamar('PUT', `/api/solicitudes/${solNueva}/resolver`, { token: admin, body: { estado: 'aprobada' } });
    verificar('Resolver una ya resuelta -> 409', r.status === 409);
    r = await llamar('POST', hilo, { token: nuevo, body: { texto: 'Gracias de todos modos' } });
    verificar('Solicitud rechazada: conversación cerrada -> 409', r.status === 409);
    r = await llamar('GET', hilo, { token: nuevo });
    verificar('La conversación cerrada todavía se puede leer', r.status === 200 && r.json.mensajes.length === 2);

    console.log('\n== Aprobación = adopción automática ==');
    r = await llamar('GET', '/api/solicitudes?estado=pendiente', { token: admin });
    const solAna = r.json.find(s => s.usuario.correo === 'ana@example.com' && s.mascota.nombre === 'Nube');
    const solLuis = r.json.find(s => s.usuario.correo === 'luis@example.com' && s.mascota.nombre === 'Nube');
    verificar('Hay 2 solicitudes pendientes para Nube', !!solAna && !!solLuis);
    r = await llamar('PUT', `/api/solicitudes/${solAna._id}/resolver`, { token: admin, body: { estado: 'aprobada', respuestaAdmin: '¡Felicidades!' } });
    verificar('Aprobar -> 200 y crea adopción', r.status === 200 && r.json.adopcion && r.json.solicitud.estado === 'aprobada', JSON.stringify(r.json).slice(0, 300));
    const adopcionNube = r.json.adopcion._id;
    r = await llamar('GET', '/api/solicitudes/' + solLuis._id, { token: luis });
    verificar('La otra solicitud se rechazó sola', r.json.estado === 'rechazada');
    r = await llamar('GET', '/api/mascotas?q=nube');
    verificar('Nube quedó adoptada', r.json.datos[0].estado === 'adoptada');
    r = await llamar('DELETE', '/api/mascotas/' + r.json.datos[0]._id, { token: admin });
    verificar('No se borra mascota adoptada -> 409', r.status === 409);

    console.log('\n== Adopciones ==');
    r = await llamar('GET', '/api/adopciones', { token: admin });
    verificar('Admin ve 2 adopciones', r.status === 200 && r.json.length === 2, 'len=' + (r.json && r.json.length));
    r = await llamar('GET', '/api/adopciones', { token: ana });
    verificar('Ana ve 2 (Caty y Nube)', r.json.length === 2);
    r = await llamar('GET', '/api/adopciones', { token: luis });
    verificar('Luis ve 0', r.json.length === 0);
    r = await llamar('GET', '/api/adopciones/' + adopcionNube, { token: luis });
    verificar('Luis no ve adopción ajena -> 403', r.status === 403);
    r = await llamar('PUT', '/api/adopciones/' + adopcionNube, { token: admin, body: { observaciones: 'Entregada con collar' } });
    verificar('Editar observaciones -> 200', r.status === 200 && r.json.adopcion.observaciones === 'Entregada con collar');
    r = await llamar('GET', '/api/adopciones?desde=2099-01-01', { token: admin });
    verificar('Filtro por fechas (futuro) -> 0', r.json.length === 0);
    r = await llamar('POST', '/api/adopciones', { token: admin, body: { solicitud: solAna._id } });
    verificar('Registrar adopción de solicitud ya resuelta -> 409', r.status === 409);
    r = await llamar('DELETE', '/api/adopciones/' + adopcionNube, { token: ana });
    verificar('Adoptante no cancela adopción -> 403', r.status === 403);
    r = await llamar('DELETE', '/api/adopciones/' + adopcionNube, { token: admin });
    verificar('Admin cancela adopción -> 200', r.status === 200);
    r = await llamar('GET', '/api/mascotas?q=nube');
    verificar('Nube vuelve a disponible', r.json.datos[0].estado === 'disponible');

    console.log('\n== Estadísticas y usuarios ==');
    r = await llamar('GET', '/api/estadisticas');
    verificar('Estadísticas -> 200', r.status === 200 && r.json.totalAdopciones === 1 && r.json.adopcionesPorEspecie.gato === 1 && r.json.mascotasPorEstado.adoptada === 1, JSON.stringify(r.json));
    r = await llamar('GET', '/api/usuarios', { token: ana });
    verificar('Listar usuarios como adoptante -> 403', r.status === 403);
    r = await llamar('GET', '/api/usuarios?rol=adoptante', { token: admin });
    verificar('Admin lista adoptantes (sin password)', r.status === 200 && r.json.length >= 3 && r.json.every(u => u.password === undefined));
    const yo = r.json.find(u => u.correo === correoNuevo);
    r = await llamar('PUT', '/api/usuarios/' + yo._id, { token: nuevo, body: { telefono: '3112223344', rol: 'admin' } });
    verificar('Usuario edita su teléfono pero NO su rol', r.status === 200 && r.json.usuario.telefono === '3112223344' && r.json.usuario.rol === 'adoptante');
    console.log('\n== Cambio de contraseña ==');
    r = await llamar('PUT', '/api/usuarios/' + yo._id, { token: nuevo, body: { password: 'OtraClave123' } });
    verificar('Usuario normal no cambia contraseña por PUT /usuarios -> 400', r.status === 400);
    r = await llamar('PUT', '/api/auth/password', { body: { passwordActual: 'Clave123', passwordNueva: 'NuevaClave456' } });
    verificar('Cambiar contraseña sin token -> 401', r.status === 401);
    r = await llamar('PUT', '/api/auth/password', { token: nuevo, body: { passwordActual: 'incorrecta', passwordNueva: 'NuevaClave456' } });
    verificar('Contraseña actual incorrecta -> 400 (no 401) con error en el campo', r.status === 400 && r.json.errores && r.json.errores.passwordActual, JSON.stringify(r.json));
    r = await llamar('PUT', '/api/auth/password', { token: nuevo, body: { passwordActual: 'Clave123', passwordNueva: '123' } });
    verificar('Contraseña nueva muy corta -> 400', r.status === 400 && r.json.errores && r.json.errores.passwordNueva);
    r = await llamar('PUT', '/api/auth/password', { token: nuevo, body: { passwordActual: 'Clave123', passwordNueva: 'Clave123' } });
    verificar('Contraseña nueva igual a la actual -> 400', r.status === 400);
    r = await llamar('PUT', '/api/auth/password', { token: nuevo, body: { passwordActual: 'Clave123', passwordNueva: 'NuevaClave456' } });
    verificar('Cambio correcto -> 200', r.status === 200);
    r = await llamar('POST', '/api/auth/login', { body: { correo: correoNuevo, password: 'NuevaClave456' } });
    verificar('Login con la contraseña nueva -> 200', r.status === 200);
    r = await llamar('POST', '/api/auth/login', { body: { correo: correoNuevo, password: 'Clave123' } });
    verificar('La contraseña vieja ya no sirve -> 401', r.status === 401);

    r = await llamar('DELETE', '/api/usuarios/' + yo._id, { token: admin });
    verificar('Admin elimina usuario -> 200', r.status === 200);
    r = await llamar('GET', hilo, { token: admin });
    verificar('Al eliminar al usuario desaparecen su solicitud y su conversación -> 404', r.status === 404);
    r = await llamar('GET', '/api/auth/perfil', { token: nuevo });
    verificar('Token de usuario eliminado deja de servir -> 401', r.status === 401);

    console.log(`\nResultado: ${ok} correctas, ${fallos} con fallo`);
    process.exit(fallos ? 1 : 0);
})().catch(e => { console.error('La prueba se detuvo por un error:', e); process.exit(1); });
