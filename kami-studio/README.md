# Kami Studio

Panel independiente para que los propietarios y miembros de un equipo scan
busquen obras del catálogo, las vinculen creando su primer capítulo, y luego
administren sus capítulos, páginas y publicaciones.

## Abrir en local

1. Inicia el backend siguiendo `../backend/README.md`.
2. Desde la raíz del proyecto, inicia el servidor estático para compartir el
   mismo origen entre el sitio y el estudio:

   ```bash
   python -m http.server 5173
   ```

3. Abre `http://localhost:5173/kami-studio/`.

Kami Studio es un frontend independiente, organizado en `css/` y `js/`. Tiene su propia configuración, cliente HTTP, manejo de sesión y utilidades; solo comparte la API del backend. Por defecto se conecta al mismo host donde se abrió el estudio, en el puerto `8000`. Para indicar otra dirección, define `window.KAMI_STUDIO_CONFIG = { apiBaseUrl: "https://api.tudominio.com/api/v1" }` antes de cargar `js/app.js`. Si se publica en otro origen, ese origen debe estar permitido en `CORS_ORIGINS` del backend.

La sesión del estudio se guarda con claves propias en el almacenamiento local
del navegador. El rol global `admin` puede ver
todos los equipos (incluidos los inactivos), editar sus datos y miembros, y
gestionar las obras y capítulos de cada equipo. La API valida los permisos en
cada operación.

Las reglas de visibilidad de edición de la interfaz están separadas en
`js/permissions.js`. Los permisos reales se validan en cada operación de
la API; el frontend solo controla qué acciones presenta.
