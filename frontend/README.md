# Frontend de LectorKami

## Tecnología

Esta parte del proyecto usa **HTML, CSS y JavaScript modular nativo (ES Modules)** sin frameworks ni compiladores. Solo necesitas un servidor estático para abrirlo en el navegador.

## Cómo abrirlo en local

1. Inicia el backend siguiendo [su guía](../backend/README.md).
2. Configura `apiBaseUrl` en `js/config.js` si tu backend corre en otra dirección o puerto.
3. Desde la carpeta `frontend/` (o desde la raíz del proyecto), inicia un servidor web estático:

   ```bash
   python3 -m http.server 5173
   ```

4. Abre `http://localhost:5173` en el navegador.

## Estructura modular y qué hace cada archivo

Cada archivo sigue un formato uniforme con cabecera descriptiva y secciones numeradas (`SECCIÓN 1`, `SECCIÓN 2`, etc.).

### Páginas HTML (`frontend/*.html`)

- `index.html`: portada principal (carrusel hero, carrusel de actualizaciones recientes y ranking lateral).
- `works.html`: catálogo completo con buscador y filtros por tipo, estado, género y orden.
- `work.html`: ficha detallada de una obra y su lista paginada de capítulos.
- `reader.html`: lector de capítulos con modos de ancho (`Estándar`, `Amplio`, `Webtoon`) y atajos de teclado.
- `scans.html`: directorio y buscador de equipos scanlation.
- `scan.html`: perfil público de un equipo scanlation, enlaces e integrantes.
- `profile.html`: perfil de usuario (vista pública por `?username=` y edición de avatar, portada y biografía).
- `login.html`: inicio de sesión.
- `register.html`: registro de nueva cuenta.
- `forgot-password.html`: solicitud de enlace para recuperar contraseña.
- `reset-password.html`: confirmación de nueva contraseña con token.
- `updates.html`: hilo cronológico e historial de versiones de la plataforma.

### Estilos CSS (`css/`)

- `css/base/variables-y-paleta.css`: tokens globales de color, tipografía, medidas, radios y sombras.
- `css/base/reinicio-e-iconos.css`: normalización base del navegador e iconos SVG por máscara CSS.
- `css/base/animaciones-y-esqueletos.css`: animaciones y esqueletos de carga para tarjetas y ranking.
- `css/estructura/marco-menu-y-cabecera.css`: barra lateral colapsable/móvil, cabecera fija y contenedor principal.
- `css/estructura/menu-cuenta-y-notificaciones.css`: menús desplegables de cuenta y notificaciones con pestañas.
- `css/estructura/pie-de-pagina.css`: pie de página global compartido.
- `css/componentes/botones-y-campos.css`: botones, encabezados de página, campos y mensajes de estado.
- `css/componentes/tarjetas-de-obras.css`: tarjeta reutilizable de obra y cuadrícula del catálogo.
- `css/componentes/formularios-autenticacion.css`: tarjetas y campos de acceso, registro y recuperación.
- `css/paginas/pagina-inicio.css`: carrusel hero, actualizaciones recientes y ranking lateral.
- `css/paginas/pagina-catalogo-y-scans.css`: barra de filtros del catálogo y vistas de equipos scan.
- `css/paginas/pagina-detalle-obra.css`: portada difuminada, ficha técnica y lista de capítulos.
- `css/paginas/pagina-lector.css`: controles del lector, modos de visualización y páginas.
- `css/paginas/pagina-perfil.css`: portada panorámica, avatar y editor de perfil.
- `css/paginas/pagina-novedades.css`: tarjetas resumen, navegación fija e historial de versiones.

### Lógica JavaScript (`js/`)

- `js/config.js`: URL base de la API y claves de almacenamiento local.
- `js/almacenamiento/sesion-local.js`: lectura y limpieza de tokens, usuario en sesión y preferencia del lector.
- `js/servicios-api/cliente-http.js`: cliente `fetch` con timeout, manejo de errores y renovación automática de tokens JWT.
- `js/servicios-api/api-autenticacion.js`: login, registro, cierre de sesión, cuenta actual y recuperación.
- `js/servicios-api/api-inicio.js`: feed completo de portada (`GET /home/feed`).
- `js/servicios-api/api-obras.js`: búsqueda de catálogo, géneros y detalle de obra.
- `js/servicios-api/api-capitulos.js`: capítulos por obra y páginas de un capítulo.
- `js/servicios-api/api-lectura.js`: guardado y consulta de progreso de lectura.
- `js/servicios-api/api-scans.js`: listado y detalle de equipos scanlation.
- `js/servicios-api/api-ranking.js`: clasificación Top 100 por vistas, valoración y tendencia.
- `js/servicios-api/api-usuarios.js`: perfil público, actualización de biografía y subida de avatar/portada.
- `js/servicios-api/api-notificaciones.js`: bandeja, conteo de no leídas, marcar leídas y borrar todo.
- `js/utilidades/ayuda-html-y-urls.js`: escape XSS, validación segura de URLs y esqueletos de carga.
- `js/utilidades/mensajes-de-error.js`: mensajes amigables para errores de red o API.
- `js/utilidades/etiquetas-de-obras.js`: etiquetas legibles para tipo, estado y demografía de obras.
- `js/utilidades/gestos-carrusel.js`: arrastre con ratón y deslizamiento táctil reutilizable.
- `js/componentes/marco-aplicacion.js`: monta el menú lateral overlay, cabecera con emblema Torii, cajón de ranking y pie compartidos.
- `js/componentes/menu-lateral.js`: colapso/expansión superpuesta en escritorio, cajón móvil y enlace activo.
- `js/componentes/barra-superior-y-busqueda.js`: buscador global y menú desplegable de la cuenta.
- `js/componentes/menu-notificaciones.js`: campana de notificaciones, pestañas y acciones.
- `js/componentes/cajon-ranking.js`: cajón lateral derecho del Ranking Top 100 con pestañas de clasificación.
- `js/componentes/reloj-colombia.js`: reloj en tiempo real (`America/Bogota`).
- `js/componentes/tarjeta-de-obra.js`: plantilla HTML de cada tarjeta de obra.
- `js/componentes/carrusel-destacados.js`: carrusel hero de obras destacadas.
- `js/componentes/alternador-contrasena.js`: mostrar/ocultar contraseña en formularios.
- `js/paginas/controlador-*.js`: un controlador dedicado por cada página HTML.
