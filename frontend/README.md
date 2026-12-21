# Frontend de LectorKami

## Tecnología

Esta parte del proyecto usa **HTML, CSS y JavaScript modular nativo (ES Modules)** sin frameworks ni compiladores. Solo necesitas un servidor estático para abrirlo en el navegador.

## Cómo abrirlo en local

1. Inicia el backend siguiendo [su guía](../backend/README.md).
2. Configura `apiBaseUrl` en `js/config.js` si tu backend corre en otra dirección o puerto.
3. Desde la raíz del proyecto, inicia un servidor web estático sin recarga inyectada:

   ```bash
   python3 -m http.server 5000 --directory frontend
   ```

4. Abre `http://localhost:5000` en el navegador.

## Estructura modular y qué hace cada archivo

Cada archivo sigue un formato uniforme con cabecera descriptiva y secciones numeradas (`SECCIÓN 1`, `SECCIÓN 2`, etc.).

### Páginas HTML (`frontend/*.html`)

- `index.html`: portada principal (carrusel hero, carrusel de actualizaciones recientes y ranking lateral).
- `works.html`: catálogo completo con buscador y filtros por tipo, estado, género y orden.
- `work-detail.html`: ficha detallada de una obra y su lista paginada de capítulos.
- `reader.html`: lector de capítulos con modos de ancho (`Estándar`, `Amplio`, `Webtoon`) y atajos de teclado.
- `scans.html`: directorio y buscador de equipos scanlation.
- `scan.html`: perfil público de un equipo scanlation, enlaces e integrantes.
- `profile.html`: vista pública del perfil por `?username=`; solo el propietario ve el aviso de correo pendiente.
- `account-settings.html`: edición de biografía, avatar y portada, y verificación del correo de la cuenta autenticada.
- `login.html`: inicio de sesión.
- `register.html`: registro de nueva cuenta.
- `forgot-password.html`: solicitud de enlace para recuperar contraseña.
- `reset-password.html`: confirmación de nueva contraseña con token.
- `updates.html`: hilo cronológico e historial de versiones de la plataforma.

### Estilos CSS (`css/`)

- `css/base/variables-and-palette.css`: tokens globales de color, tipografía, medidas, radios y sombras.
- `css/base/reset-and-icons.css`: normalización base del navegador e iconos SVG por máscara CSS.
- `css/base/animations-and-skeletons.css`: animaciones y esqueletos de carga para tarjetas y ranking.
- `css/layout/app-shell-and-header.css`: barra lateral colapsable/móvil, cabecera fija y contenedor principal.
- `css/layout/account-and-notifications-menu.css`: punto de entrada y estilos móviles compartidos para los menús.
- `css/layout/notifications-menu.css`: panel de notificaciones y sus acciones.
- `css/layout/account-menu.css`: menú desplegable de cuenta.
- `css/layout/ranking-drawer.css`: cajón lateral de clasificación.
- `css/layout/footer.css`: pie de página global compartido.
- `css/components/buttons-and-fields.css`: botones, encabezados de página, campos y mensajes de estado.
- `css/components/work-cards.css`: tarjeta reutilizable de obra y cuadrícula del catálogo.
- `css/components/auth-forms.css`: tarjetas y campos de acceso, registro y recuperación.
- `css/pages/home-page.css`: carrusel hero, actualizaciones recientes y ranking lateral.
- `css/pages/catalog-and-scans-page.css`: barra de filtros del catálogo y vistas de equipos scan.
- `css/pages/work-detail-page.css`: portada difuminada, ficha técnica y lista de capítulos.
- `css/pages/reader-page.css`: controles del lector, modos de visualización y páginas.
- `css/pages/profile-page.css`: portada panorámica, avatar y editor de perfil.
- `css/pages/updates-page.css`: tarjetas resumen, navegación fija e historial de versiones.

### Lógica JavaScript (`js/`)

- `js/config.js`: URL base de la API, claves de almacenamiento y enlaces provisionales de comunidad.
  Sustituye los destinos de Discord, Instagram, TikTok y correo en `communityLinks` cuando tengas los enlaces definitivos.
- `js/storage/session-store.js`: lectura y limpieza de tokens, usuario en sesión y preferencia del lector.
- `js/api/http-client.js`: cliente `fetch` con timeout, manejo de errores y renovación automática de tokens JWT.
- `js/api/auth-api.js`: login, registro, cierre de sesión, cuenta actual y recuperación.
- `js/api/home-api.js`: feed completo de portada (`GET /home/feed`).
- `js/api/works-api.js`: búsqueda de catálogo, géneros y detalle de obra.
- `js/api/chapters-api.js`: capítulos por obra y páginas de un capítulo.
- `js/api/reading-api.js`: guardado y consulta de progreso de lectura.
- `js/api/scans-api.js`: listado y detalle de equipos scanlation.
- `js/api/ranking-api.js`: clasificación Top 100 por vistas, valoración y tendencia.
- `js/api/users-api.js`: perfil público, actualización de biografía y subida de avatar/portada.
- `js/api/notifications-api.js`: bandeja, conteo de no leídas, marcar y eliminar avisos individuales o toda la bandeja.
- `js/utils/html-url-helpers.js`: escape XSS, validación segura de URLs y esqueletos de carga.
- `js/utils/error-messages.js`: mensajes amigables para errores de red o API.
- `js/utils/work-labels.js`: etiquetas legibles para tipo, estado y demografía de obras.
- `js/utils/carousel-gestures.js`: arrastre con ratón y deslizamiento táctil reutilizable.
- `js/components/app-shell.js`: monta el menú lateral overlay, cabecera con emblema Torii, cajón de ranking y pie compartidos.
- `js/components/sidebar.js`: colapso/expansión superpuesta en escritorio, cajón móvil y enlace activo.
- `js/components/topbar-search.js`: buscador global y menú desplegable de la cuenta.
- `js/components/notifications-menu.js`: campana de notificaciones, pestañas y acciones.
- `js/components/ranking-drawer.js`: cajón lateral derecho del Ranking Top 100 con pestañas de clasificación.
- `js/components/colombia-clock.js`: reloj en tiempo real (`America/Bogota`).
- `js/components/work-card.js`: plantilla HTML de cada tarjeta de obra.
- `js/components/featured-carousel.js`: carrusel hero de obras destacadas.
- `js/components/password-toggle.js`: mostrar/ocultar contraseña en formularios.
- `js/pages/*-controller.js`: un controlador dedicado por cada página HTML.
