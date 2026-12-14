# Frontend de LectorKami

## Que tecnologia usa

Esta parte del proyecto usa HTML, CSS y JavaScript del navegador con modulos
ES. No necesita React, Vue, Node, un compilador ni otras dependencias.

## Como abrirlo en local

1. Inicia el backend siguiendo [su guia](../backend/README.md).
2. Desde esta carpeta, inicia un servidor estatico:

   ```bash
   python -m http.server 5173
   ```

3. Abre `http://localhost:5173` en el navegador.

El puerto `5173` coincide con el origen local permitido por la configuracion
CORS predeterminada del backend.

La direccion del backend esta en `js/config.js`. Si el backend usa otra
direccion, cambiala alli.

## Donde buscar cada cosa

- `index.html`: estructura de la pagina de inicio.
- `assets/icons/`: iconos SVG individuales de la interfaz, aplicados mediante
  máscaras CSS para heredar el color del tema.
- `css/base/`: paleta semántica, variables y estilos comunes.
- `css/layout/`: estructura compartida, como el menu y la barra superior.
- `css/components/`: estilos reutilizables para botones, tarjetas y esqueletos.
- `css/pages/`: estilos propios de cada pagina.
- `js/api/`: peticiones HTTP al backend.
- `js/api/home.api.js`: solicita en una sola respuesta las obras destacadas por
  novedad, popularidad y calificaciones de usuarios, y las listas de inicio.
- `js/api/works.api.js`: busca historias y carga sus detalles.
- `js/api/chapters.api.js`: carga capítulos y sus páginas.
- `js/api/scans.api.js`: busca equipos de Scanlations y sus datos.
- `js/api/auth.api.js`: envía los formularios de acceso y consulta la cuenta.
- `js/api/users.api.js`: consulta y actualiza perfiles.
- `js/storage/`: datos guardados localmente en el navegador.
- `js/storage/sessionToken.js`: guarda y elimina los tokens y los datos básicos
  de la cuenta.
- `js/api/client.js`: envía el access token y renueva ambos tokens al expirar.
- `js/components/`: elementos interactivos que se pueden reutilizar.
- `js/components/pageShell.js`: inicia el menú, el encabezado y el reloj
  compartidos por las páginas.
- `js/components/colombiaClock.js`: reloj del menu lateral en la zona horaria
  `America/Bogota`.
- `js/components/sidebar.js`: controla el menu lateral, colapsado por defecto
  en escritorio.
- `js/pages/`: coordinacion de cada pagina. `pages/homePage.js` conecta la API
  con el carrusel, las tarjetas y la lista de popularidad.
- `js/utils/`: funciones pequenas compartidas.
- `js/utils/carouselGestures.js`: centraliza el arrastre con mouse y tacto para
  reutilizarlo en carruseles.

## Recorrido de los datos

`index.html` carga `js/pages/homePage.js`, que solicita una sola vez
`GET /api/v1/home/feed` mediante `js/api/home.api.js`. La respuesta incluye
`featured_works`, `latest_works` y `popular_works`; el backend decide el orden y
la categoria de cada obra destacada. El carrusel principal cambia de obra al
arrastrarlo con el mouse o deslizarlo al tacto; conserva sus puntos y rotacion
automatica y vuelve al inicio al llegar al final. "Actualizaciones recientes"
muestra hasta 12 obras con capitulo publicado mas recientemente en un carrusel
manual, que se puede arrastrar con mouse o deslizar al tacto. Al soltar avanza
una pagina segun las tarjetas visibles; al llegar al final, vuelve suavemente al
inicio. Su enlace lleva a todas las actualizaciones.

## Paginas disponibles

- `index.html`: inicio.
- `works.html`: catálogo con búsqueda de historias.
- `work.html`: información de una historia y su lista de capítulos.
- `reader.html`: lectura de las páginas de un capítulo.
- `scans.html` y `scan.html`: lista de equipos y su información.
- `login.html` y `register.html`: acceso y creación de cuenta.
- `profile.html`: vista pública por usuario (`?username=...`) y edición de la
  cuenta propia, incluida la foto de perfil y la portada.
- `updates.html`: resumen e historial completo; cada versión se despliega en la
  misma página para consultar sus cambios.

La versión actual es `0.1.1`. Las correcciones menores se publican como nuevas
versiones de parche; la fecha de la próxima versión se muestra como «Por definir»
hasta que se confirme.
