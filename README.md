<p align="center">
  <img src="frontend/assets/kami-banner.jpeg" alt="Santuario KAMI — El Reino de los Dioses" width="100%">
</p>

<p align="center"><strong>EL SANTUARIO DE LA LECTURA</strong></p>

<h1 align="center">LectorKami</h1>

<p align="center">
  <strong>Historias para leer. Un mundo para descubrir.</strong><br>
  <sub>Manga · Manhwa · Manhua · Webtoon · Novela</sub>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/VERSI%C3%93N-0.1.1-C9A45C?style=flat-square" alt="Versión 0.1.1">
  <img src="https://img.shields.io/badge/ESTADO-EN%20DESARROLLO-D28B48?style=flat-square" alt="En desarrollo">
  <img src="https://img.shields.io/badge/FRONTEND-JAVASCRIPT%20%2B%20CSS-7865A8?style=flat-square" alt="Frontend JavaScript y CSS">
  <img src="https://img.shields.io/badge/API-FASTAPI-438F83?style=flat-square" alt="API FastAPI">
</p>

<p align="center">
  <a href="#la-experiencia">La experiencia</a> ·
  <a href="#explora-lector-kami">Explora</a> ·
  <a href="#identidad-visual">Identidad visual</a> ·
  <a href="#tecnologías">Tecnologías</a> ·
  <a href="#inicio-rápido">Inicio rápido</a> ·
  <a href="frontend/updates.html">Novedades</a>
</p>

---

> **En construcción.** LectorKami está en desarrollo y funciona en entornos locales o redes privadas. Las funciones marcadas como futuras pertenecen a la hoja de ruta y aún no están disponibles.

## ✦ Explora LectorKami

| LectorKami | Kami Studio | Novedades |
| --- | --- | --- |
| [Abrir la plataforma](frontend/index.html)<br>Catálogo, capítulos y lectura. | [Abrir Kami Studio](kami-studio/)<br>Administración de obras y equipos. | [Ver cambios de versión](frontend/updates.html)<br>Mejoras y funciones recientes. |

## ✦ La experiencia

LectorKami combina **lectura, catálogo y comunidad** en un universo inspirado en la mitología japonesa. Kami es el santuario: un lugar para encontrar nuevas historias, acompañar a los equipos que las preparan y compartir el viaje con otros lectores.

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>📖 Leer</h3>
      <p>Explora el catálogo, descubre capítulos y disfruta sus páginas en el lector.</p>
    </td>
    <td width="50%" valign="top">
      <h3>👤 Tu cuenta</h3>
      <p>Regístrate, personaliza tu perfil, inicia sesión con usuario o correo y recupera tu contraseña.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>⛩️ Equipos scan</h3>
      <p>Conoce los equipos de scanlation y consulta sus obras y publicaciones.</p>
    </td>
    <td width="50%" valign="top">
      <h3>🖋️ Kami Studio</h3>
      <p>Administra equipos, obras, portadas, banners y capítulos desde un espacio de trabajo.</p>
    </td>
  </tr>
</table>

### <a id="identidad-visual"></a>Una identidad, cinco tonos

| Obsidiana | Turquesa | Rubí | Violeta | Oro |
| :---: | :---: | :---: | :---: | :---: |
| ![Obsidiana](https://img.shields.io/badge/-%230A0E17-0A0E17?style=for-the-badge) | ![Turquesa](https://img.shields.io/badge/-%2314B8A6-14B8A6?style=for-the-badge) | ![Rubí](https://img.shields.io/badge/-%23F43F5E-F43F5E?style=for-the-badge) | ![Violeta](https://img.shields.io/badge/-%238B5CF6-8B5CF6?style=for-the-badge) | ![Oro](https://img.shields.io/badge/-%23FBBF24-FBBF24?style=for-the-badge) |
| Fondo y calma | Lectura y acción | Alertas y energía | Misterio y rareza | Rango y prestigio |

Estos tonos vienen del sistema visual de la plataforma: el turquesa guía las acciones, mientras rubí, violeta y oro distinguen estados y detalles.

<details>
  <summary><strong>🌙 Ver la hoja de ruta mitológica</strong></summary>

  <br>

  Estas ideas siguen en diseño y no forman parte de las funciones activas:

  - **Clanes divinos:** Raijin, Tsukuyomi, Susanoo y Amaterasu.
  - **Progreso lector:** experiencia, rachas y títulos de rango.
  - **Coleccionables:** avatares, marcos y elementos visuales para el perfil.
  - **Misiones y rituales:** objetivos para acompañar la lectura constante.
</details>

## ✦ Tecnologías

| Sistema | Herramientas |
| --- | --- |
| **Interfaz** | HTML, CSS y JavaScript moderno, sin framework de frontend. |
| **API** | FastAPI y Python. |
| **Datos** | PostgreSQL y SQLAlchemy asíncrono. |
| **Caché** | Redis o Valkey. |
| **Archivos** | RustFS compatible con S3. |

## ✦ Mapa del proyecto

```text
.
├── backend/
│   ├── app/                 # API y lógica de la plataforma
│   ├── docs/                # Guías de backend y base de datos
│   └── sql/                 # Esquema y datos de desarrollo
├── frontend/
│   ├── assets/              # Banner, logo e iconos
│   ├── css/                 # Sistema visual y estilos
│   └── js/                  # Páginas, componentes y cliente API
└── kami-studio/             # Administración de equipos scan
```

## ✦ Inicio rápido

### 1 · Prepara los servicios

Necesitas Python compatible con `backend/pyproject.toml`, [`uv`](https://docs.astral.sh/uv/), PostgreSQL, Redis o Valkey y almacenamiento compatible con S3. Configura las variables del backend siguiendo la [guía de configuración](backend/README.md) y prepara la base según la [guía de datos](backend/docs/base-de-datos.md).

### 2 · Inicia la API

Desde `backend/`:

```bash
uv sync
uv run uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

La documentación interactiva estará en `http://localhost:8000/docs`.

### 3 · Abre LectorKami y Kami Studio

En `frontend/js/config.js`, configura `apiBaseUrl` con la dirección de la API, por ejemplo `http://localhost:8000/api/v1`. Incluye el origen de la web en `CORS_ORIGINS` dentro de `backend/.env.local`.

Desde la raíz del repositorio, inicia el servidor web:

```bash
python3 -m http.server 5000 --bind 0.0.0.0
```

| Espacio | Dirección local |
| --- | --- |
| **LectorKami** | `http://localhost:5000/frontend/` |
| **Kami Studio** | `http://localhost:5000/kami-studio/` |

Para acceder desde otro dispositivo de la red, usa la IP local de tu equipo y agrégala a `CORS_ORIGINS` y `apiBaseUrl`.

> **Datos de muestra:** `backend/sql/mock.sql` reinicia tablas. No lo ejecutes en una base de datos que quieras conservar.

## ✦ Guías

<p>
  <a href="frontend/README.md">Frontend</a> ·
  <a href="backend/README.md">Backend</a> ·
  <a href="backend/docs/base-de-datos.md">Base de datos</a> ·
  <a href="kami-studio/README.md">Kami Studio</a> ·
  <a href="frontend/updates.html">Historial v0.1.1</a>
</p>
