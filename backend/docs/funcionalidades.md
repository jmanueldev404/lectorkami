# Funcionalidades del backend

La API agrupa sus rutas bajo `/api/v1`. Cada fila indica el prefijo HTTP y la
carpeta donde buscar su implementacion. Dentro de cada modulo:

- `router.py` define las rutas.
- `schemas.py` define los datos de entrada y salida.
- `service.py` ejecuta la logica y consulta la base de datos.

| Funcion | Prefijo | Codigo principal | Que permite |
|---|---|---|---|
| Autenticacion | `/auth` | `app/modules/auth/` | Registro, inicio y cierre de sesion, verificacion de correo, recuperacion de contraseña, renovacion de tokens y perfil actual. |
| Usuarios | `/users` | `app/modules/users/` | Consultar perfiles, editar el propio perfil y cargar avatar o banner. |
| Obras | `/works` | `app/modules/works/` | Buscar y listar obras, consultar generos, crear y editar obras y cargar imagenes. |
| Capitulos | `/chapters` | `app/modules/chapters/` | Listar, publicar, editar y borrar capitulos; cargar paginas y registrar lecturas. |
| Lectura | `/reading` | `app/modules/reading/` | Mantener la biblioteca del usuario y su progreso de lectura. |
| Comunidad | `/community` | `app/modules/community/` | Comentarios, reacciones, puntuaciones y seguimiento de usuarios. |
| Grupos de scan | `/scans` | `app/modules/scans/` | Administrar grupos, miembros, roles y solicitudes para unirse. |
| Inicio | `/home` | `app/modules/home/` | Mostrar hasta tres lanzamientos recientes, tres obras populares y tres mejor calificadas con datos propios de LectorKami. |
| Rankings | `/ranking` | `app/modules/ranking/` | Consultar rankings de obras y estadisticas por dia. |
| Moderacion | `/moderation` | `app/modules/moderation/` | Enviar reportes y revisarlos con permisos de moderador o administrador. |
| Notificaciones | `/notifications` | `app/modules/notifications/` | Listar notificaciones, contar las no leidas y marcarlas como leidas. |

La autenticacion entrega el access token en la respuesta y el navegador lo
mantiene solo en memoria. El refresh token se guarda en una cookie `HttpOnly`.
Al cerrar sesion, la API revoca el refresh token y agrega el access token actual
a una lista temporal en Redis hasta su expiracion (15 minutos por defecto).
Si Redis no está disponible, el access token conserva su validez hasta expirar.
La interfaz estática incluye una política CSP que bloquea scripts inline y
limita la ejecución de scripts y permite recursos locales y conexiones HTTP/HTTPS.

El carrusel de inicio arma tres grupos de hasta tres obras: lanzamientos
ordenados por fecha de publicacion (sin limite de antiguedad), las mas leidas
segun `views_count` de LectorKami y las mejor puntuadas por valoraciones
actualizadas en los ultimos 90 dias. Cada grupo se recalcula al pedir el feed;
las puntuaciones antiguas dejan de contar al salir de esa ventana movil. Una
obra no se repite entre grupos y, si no hay nueve elegibles, solo se muestran
las disponibles. El bloque lateral "Mas populares" muestra hasta 12 obras,
ordenadas por el mismo contador interno de lecturas. El mock aporta obras y
contadores de ejemplo, no metricas de servicios externos.

La seccion "Actualizaciones recientes" muestra hasta 12 obras publicadas con
capitulos, ordenadas por la fecha del ultimo capitulo. Las tarjetas se desplazan
horizontalmente con mouse o tacto y el enlace "Ver todas las actualizaciones"
abre `/updates.html`.

El ensamblado de prefijos esta en `app/api/v1.py`. Por ejemplo, la ruta
`POST /api/v1/auth/login` se conecta con `app/modules/auth/router.py`, valida su
entrada con `schemas.py` y delega el inicio de sesion a `service.py`.

## Donde buscar cambios comunes

- Cambiar la forma de una peticion o respuesta: el `schemas.py` del modulo.
- Cambiar una URL, metodo HTTP o permiso: el `router.py` del modulo.
- Cambiar reglas de negocio o consultas: el `service.py` del modulo.
- Cambiar una tabla o una relacion: el archivo correspondiente en
  `app/models/` y actualiza `sql/db.sql`
  de base de datos.
- Cambiar un proceso que ocurre despues de una peticion: revisar
  `app/workers/` y el modulo que lo programa.

Mantener la logica dentro del modulo correspondiente hace mas facil encontrarla
y evita que un unico archivo termine manejando todas las funcionalidades.
