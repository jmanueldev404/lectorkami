# Guía rápida del frontend — LectorKami

El frontend funciona con **HTML, CSS y módulos JavaScript nativos** (sin frameworks ni build).
- **HTML y CSS** definen la estructura y el diseño.
- **JavaScript** solo pide datos al backend, rellena `<template>` y maneja eventos.

## 1. Dónde está cada cosa

```text
frontend/
  index.html                 # Portada
  404.html                   # Página no encontrada
  assets/                    # Logo, imágenes e iconos SVG por categoría
  layout/                    # Bloques compartidos en todas las páginas
    sidebar.html             # Barra lateral y reloj
    header.html              # Cabecera, buscador, cuenta y notificaciones
    footer.html              # Pie de página
    ranking.html             # Panel lateral Top ranking
  pages/                     # Páginas internas
    account/                 # Perfil y ajustes de cuenta
    auth/                    # Login, registro, recuperar/resetear/verificar
    works.html               # Catálogo
    work-detail.html         # Ficha de obra
    reader.html              # Lector de capítulos
    scans.html / scan.html   # Directorio y ficha de equipos scan
    updates.html             # Historial de versiones
    legal.html               # Términos, privacidad, cookies y DMCA
  css/
    base/                    # Variables (y fuente única), reset, animaciones
    components/              # Botones, campos, formularios, tarjetas, barra de carga
    layout/                  # Estilos de sidebar, header, footer, cuenta, ranking
    pages/                   # Estilos específicos de cada página
  js/
    config.js                # URL de la API y enlaces de comunidad
    api/                     # Llamadas al backend (auth, works, scans, notifications, client)
    core/                    # Utilidades, sesión, etiquetas, releases y work-card
    layout/                  # loader.js + lógica de sidebar, header, cuenta, notificaciones, ranking, reloj
    pages/                   # Lógica de cada página (espeja frontend/pages/)
```

## 2. Qué archivos tocar según lo que quieras hacer

| Quiero... | Toca... |
|---|---|
| Cambiar colores o fuente | `css/base/variables-and-palette.css` |
| Cambiar un estilo de una página | `css/pages/<pagina>.css` |
| Cambiar un texto fijo o mover un bloque | El `.html` de esa página o `layout/*.html` |
| Agregar un icono SVG | `assets/icons/<categoria>/` y la clase en `css/base/reset-and-icons.css` |
| Cambiar un enlace o dato de comunidad | `js/config.js` |
| Publicar una nueva versión en Novedades | `js/core/releases.js` (al inicio de `RELEASES`) |
| Mostrar datos nuevos del backend | `js/api/*.js` + el `.html` + `js/pages/*.js` |

## 3. Cómo agregar una sección nueva en una página

Ejemplo: quieres agregar una sección **"Recomendados"** en `index.html`.

1. **Agrega el HTML** donde quieras que aparezca (por ejemplo dentro de `<main>` en `index.html`):
   ```html
   <section class="home-recommended-section" aria-labelledby="recommendedTitle">
     <header class="home-section-header">
       <h2 id="recommendedTitle" class="home-section-title">Recomendados</h2>
     </header>
     <div id="recommendedGrid" class="recent-works-grid"></div>
   </section>
   ```
2. **Estílala en CSS** en `css/pages/home-page.css` (si solo es diseño, terminas aquí).
3. **Si los datos vienen del backend**, agrega una `<template>` en el mismo HTML (o reutiliza `templateRecentWorkCard`) y rellénala desde `js/pages/home.js` usando `cloneTemplate(...)` de `js/core/helpers.js`.

## 4. Cómo agregar un bloque compartido (que aparezca en varias páginas)

Funciona igual que `sidebar`, `header`, `footer` o `ranking`:

1. Crea el HTML en `frontend/layout/mi-bloque.html`.
2. Crea su CSS (si necesita) en `frontend/css/layout/mi-bloque.css` y enlázalo en el `<head>` de las páginas donde lo uses.
3. Si necesita interactividad, crea `frontend/js/layout/mi-bloque.js` con una función `initMiBloque()`.
4. Regístralo en `frontend/js/layout/loader.js`:
   - Añade `miBloque: "layout/mi-bloque.html"` en `TEMPLATE_PATHS`.
   - Añade `"miBloque"` al `Promise.all([...])` de `loadLayout()`.
   - Llama a `initMiBloque()` al final de `loadLayout()`.
5. Pon este marcador donde quieras que se inserte en cada página HTML:
   ```html
   <div data-template="miBloque"></div>
   ```

> **Tip:** si un bloque solo se usa en una página, déjalo directamente en esa página para evitar peticiones `fetch()` innecesarias.

## 5. Cómo agregar una página nueva

1. Crea `frontend/pages/mi-pagina.html` copiando la estructura base de una página simple (como `pages/legal.html`).
   - Recuerda usar `../` en rutas de CSS/JS/assets (o `../../` si está dentro de una subcarpeta como `pages/account/`).
   - Mantén los `<div data-template="sidebar"></div>`, `header`, `footer` y `ranking`.
2. Crea `frontend/css/pages/mi-pagina.css` y enlázalo en el `<head>`.
3. Crea `frontend/js/pages/mi-pagina.js` con:
   ```js
   import { loadLayout } from "../layout/loader.js";

   loadLayout();
   ```
   y cárgalo al final del `<body>`:
   ```html
   <script type="module" src="../js/pages/mi-pagina.js"></script>
   ```
4. Si quieres que aparezca en el menú lateral, agrega el `<a href="./pages/mi-pagina.html">` en `frontend/layout/sidebar.html`.

## 6. Convención rápida

- **Nombres de archivos, carpetas, clases, IDs y funciones:** en **inglés**.
- **Comentarios cortos y textos visibles:** en **español**.
- **Sin `innerHTML`:** usa `<template>` + `cloneTemplate(...)` y `textContent`.
- **Fuente única:** solo se carga en `css/base/variables-and-palette.css`.
