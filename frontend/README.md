# AdoptaMe · Frontend

Interfaz web hecha con **HTML, CSS y JavaScript puro** (sin frameworks ni paso de compilación). Se comunica con la API de AdoptaMe usando `fetch` y JSON. Está **separado del backend**: solo necesita saber la URL de la API.

## Pantallas

| Pantalla | Archivo | Quién puede verla |
|---|---|---|
| Inicio (cifras y mascotas recientes) | `index.html` | Todos |
| Catálogo con filtros, paginación y solicitud de adopción | `catalogo.html` | Todos (solicitar requiere cuenta de adoptante) |
| Iniciar sesión / Crear cuenta | `login.html` | Todos |
| Mis solicitudes / Solicitudes de adopción | `solicitudes.html` | Sesión iniciada (la vista cambia según el rol) |
| Mis adopciones / Adopciones y estadísticas | `adopciones.html` | Sesión iniciada (la vista cambia según el rol) |
| Gestión de mascotas (alta, edición, baja) | `admin-mascotas.html` | Admin |
| Usuarios | `usuarios.html` | Admin |

## Estructura

```
frontend/
├── *.html              una página por pantalla
├── css/styles.css      estilos compartidos
├── js/
│   ├── config.js       ÚNICO lugar con la URL de la API
│   ├── auth.js         sesión (token JWT y usuario en localStorage)
│   ├── api.js          función api(): todas las llamadas al backend
│   ├── ui.js           avisos, modales, validación visual, menú, tarjetas
│   └── <pantalla>.js   la lógica de cada pantalla
└── img/                logo, hero y fotos de las mascotas de ejemplo
```

Cada página carga los mismos 4 archivos base (`config`, `auth`, `api`, `ui`) y después su propio script.

## Cómo funciona

- **`api.js`** agrega la URL base y el header `Authorization: Bearer <token>`, envía y recibe JSON y convierte cualquier falla en un mensaje claro (por ejemplo, si no hay conexión con el servidor o si el token expiró, cierra la sesión y manda al login).
- **Validación en dos capas:** el navegador revisa lo básico antes de enviar (campos vacíos, formato de correo, longitudes) y el backend vuelve a validar. Si el backend responde con errores por campo, se pintan debajo de cada input.
- **Retroalimentación al usuario:** avisos de éxito o error (toast), estados de carga ("Guardando..."), mensajes cuando no hay resultados y confirmación antes de eliminar o cancelar.
- **Sin recargas de página:** las listas se actualizan con `fetch` y los formularios se limpian después de guardar.
- **Respuestas desordenadas:** cada lista numera sus consultas, de modo que si una respuesta lenta llega tarde no pisa a una más reciente.
- **Seguridad:** todo texto que viene de la base de datos pasa por `UI.esc()` antes de pintarse, para que nadie pueda inyectar HTML o scripts desde un nombre o una descripción. El token se guarda en `localStorage`: es lo habitual en proyectos de este tipo, pero implica que cualquier script que se ejecute en la página podría leerlo, y por eso el escape de texto es importante. La seguridad real está en el backend: aunque alguien modifique el frontend, la API vuelve a revisar token y rol en cada petición.

## Correrlo en tu computadora

1. Enciende el backend (`npm run dev` dentro de `backend/`, en el puerto 3000).
2. Sirve esta carpeta en el puerto **5500**. La forma más fácil es la extensión **Live Server** de VS Code: clic derecho sobre `index.html` → *Open with Live Server*.
   Sin VS Code: `npx serve -l 5500` dentro de la carpeta `frontend`.
3. Abre <http://127.0.0.1:5500>.

No abras los `.html` con doble clic (`file://`): el navegador bloquea las llamadas a la API y la sesión no funciona. Tiene que ser desde `http://`.

Si usas otro puerto o dominio, agrégalo en la variable `CORS_ORIGINS` del `.env` del backend (por ejemplo `http://localhost:5500`) y reinicia el backend.

## Desplegar en Vercel

1. Despliega primero el backend (ver `docs/GUIA_BACKEND.md`) y copia su URL, por ejemplo `https://adoptame-api.vercel.app`.
2. En `js/config.js` cambia la constante `PRODUCCION` por esa URL (sin `/` al final) y sube el cambio a GitHub.
3. En Vercel crea un **segundo proyecto** desde el mismo repositorio. En **Root Directory** elige `frontend`, en *Framework Preset* deja **Other** y no pongas comando de build.
4. Cuando tengas la URL del frontend (por ejemplo `https://adoptame-web.vercel.app`), ve al proyecto del **backend** → *Settings → Environment Variables* y agrégala a `CORS_ORIGINS` (separada por coma, sin `/` al final). Haz *Redeploy* del backend.
5. Prueba entrando al sitio y creando una cuenta. Si el navegador muestra un error de CORS en la consola, casi siempre es el paso 4.

## Fotos de las mascotas

Vercel no permite guardar archivos subidos desde la aplicación (su disco es de solo lectura), así que el formulario de mascotas guarda la **URL o ruta de la foto** como texto: una dirección `https://...` de una imagen en internet, o una ruta como `img/mascotas/nube.jpg` para las fotos incluidas en este repositorio. Si falta o falla la imagen, se muestra `img/mascotas/sin-foto.jpg`.

## Lista de verificación para la demo del video

- [ ] Inicio: cifras y mascotas recientes cargan.
- [ ] Catálogo: filtra por especie, busca por nombre, cambia de página y abre un detalle.
- [ ] Registrar una cuenta nueva (mostrar un error de validación primero) e iniciar sesión.
- [ ] Como adoptante: enviar una solicitud y ver que la mascota pasa a "En proceso".
- [ ] Editar y cancelar una solicitud propia.
- [ ] Como admin: crear, editar y eliminar una mascota (mostrar la confirmación y un error de validación).
- [ ] Como admin: aprobar una solicitud y ver que aparece la adopción y que cambian las estadísticas.
- [ ] Como admin: filtrar adopciones por fechas y cancelar una.
- [ ] Como admin: editar un usuario.
- [ ] Mostrar en Compass los documentos que se guardaron en Atlas.
