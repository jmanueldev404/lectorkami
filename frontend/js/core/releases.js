// Historial público de versiones de LectorKami.
// Para publicar una versión nueva, agrega una entrada al inicio de RELEASES.
export const RELEASES = [
  {
    version: "0.1.6",
    title: "Carga más fluida y perfiles más limpios",
    date: "2026-12-28",
    dateLabel: "28 de diciembre de 2026",
    dateShort: "28 dic 2026",
    summary: "Experiencia de lectura más suave, perfiles sin avisos innecesarios al cargar y navegación más ágil.",
    groups: [
      {
        kind: "improved",
        title: "Mejoras",
        changes: [
          ["Lector", "nueva barra visual de avance mientras bajas por el capítulo."],
          ["Animaciones suaves", "las secciones del inicio, novedades y legal aparecen con un movimiento más agradable al desplazar."],
          ["Velocidad y fluidez", "páginas más ligeras y navegación más rápida entre secciones."],
          ["Página no encontrada", "vista renovada con accesos rápidos para volver al inicio o al catálogo."],
        ],
      },
      {
        kind: "fixed",
        title: "Correcciones",
        changes: [
          ["Perfil y ajustes", "ya no aparece \"Sin imagen\" mientras cargan los datos."],
          ["Avatar sin foto", "se muestra tu inicial en el perfil y en la vista previa de ajustes."],
          ["Portada del perfil", "conserva su fondo limpio cuando aún no has elegido una imagen."],
        ],
      },
    ],
  },
  {
    version: "0.1.5",
    title: "Diseño renovado, lectura cómoda y página legal",
    date: "2026-12-27",
    dateLabel: "27 de diciembre de 2026",
    dateShort: "27 dic 2026",
    summary: "Diseño más limpio en toda la plataforma, lectura cómoda y carga más fluida.",
    groups: [
      {
        kind: "new",
        title: "Nuevas funciones",
        changes: [
          ["Populares de hoy", "descubre en el inicio las 12 obras más leídas del día."],
          ["Filtros rápidos", "quita cualquier filtro activo del catálogo con un solo toque."],
          ["Legal y privacidad", "nueva página con términos, privacidad, cookies y derechos de autor."],
        ],
      },
      {
        kind: "improved",
        title: "Mejoras",
        changes: [
          ["Capítulos recientes", "tarjetas uniformes con portada limpia, último capítulo, hora y título."],
          ["Catálogo", "buscador y filtros más ordenados, resultados al instante y portadas uniformes."],
          ["Top ranking", "panel más limpio y elegante con hasta 30 obras según el periodo."],
          ["Ficha de obra", "cabecera más amplia, lectura clara y lista de capítulos sin bordes pesados."],
          ["ID de cuenta", "ahora es más corto, limpio y fácil de compartir."],
          ["Menú de cuenta", "más compacto y elegante al desplegarlo, con copia rápida de tu ID."],
          ["Scanlations", "directorio y ficha de equipos más limpios, con enlace directo a cada integrante."],
          ["Hilo de novedades", "diseño sin tarjetas más claro y fácil de recorrer."],
          ["Lector", "lee sin el menú principal, ajusta el ancho y oculta la barra superior."],
          ["Lectura continua", "páginas unidas con una carga centrada y más suave."],
          ["Ajustes de cuenta", "edición más clara con mejor vista previa del perfil."],
          ["Pie de página", "diseño renovado con los iconos de comunidad, redes y acceso directo a la sección legal."],
          ["Carga y fluidez", "páginas, portadas, menús y pantallas de carga más suaves y rápidas."],
        ],
      },
      {
        kind: "fixed",
        title: "Correcciones",
        changes: [
          ["Portadas y tarjetas", "todas mantienen el mismo tamaño sin deformarse."],
          ["Números de capítulo", "se muestran limpios, sin ceros innecesarios."],
          ["Filtros del catálogo", "se ignoran valores inválidos al abrir enlaces compartidos."],
          ["Nombre de usuario", "ya no queda oculto detrás de la foto de perfil."],
        ],
      },
    ],
  },
  {
    version: "0.1.4",
    title: "Cuenta más clara y rankings mejorados",
    date: "2026-12-20",
    dateLabel: "20 de diciembre de 2026",
    dateShort: "20 dic 2026",
    summary: "Ajustes de cuenta reunidos, rankings más claros y una carga más suave.",
    groups: [
      {
        kind: "new",
        title: "Nuevas funciones",
        changes: [
          ["Ajustes de cuenta", "edita tu biografía, foto y portada desde un solo lugar."],
          ["Verificación de correo", "confirma tu cuenta desde el enlace que recibes."],
        ],
      },
      {
        kind: "improved",
        title: "Mejoras",
        changes: [
          ["Perfil y cuenta", "menú más ordenado y tu ID visible en el perfil."],
          ["Notificaciones", "contadores más claros y pestañas equilibradas."],
          ["Rankings", "valoraciones y guardados ajustados al periodo que elijas."],
          ["Carga visual", "esqueletos suaves mientras aparecen los datos."],
          ["Navegación", "enlaces más claros entre el inicio, el catálogo y las obras."],
        ],
      },
      {
        kind: "fixed",
        title: "Correcciones",
        changes: [
          ["Notificaciones", "marcar una como leída afecta solo a la elegida."],
          ["Insignias", "confirmar el correo ya no altera la insignia de creador."],
          ["Búsqueda y fechas", "resultados más precisos y fechas de capítulos al día."],
        ],
      },
    ],
  },
  {
    version: "0.1.3",
    title: "Perfiles y fichas de obra renovados",
    date: "2026-12-15",
    dateLabel: "15 de diciembre de 2026",
    dateShort: "15 dic 2026",
    summary: "Nueva apariencia para perfiles y obras, con más opciones para tus avisos.",
    groups: [
      {
        kind: "new",
        title: "Nuevas funciones",
        changes: [
          ["Obras guardadas", "consulta cuántas veces se ha guardado cada obra."],
          ["Recomendaciones", "descubre historias similares desde cada ficha."],
          ["Notificaciones", "marca como leída o elimina cada aviso por separado."],
          ["Kami Studio", "espacio dedicado para que los equipos gestionen sus obras."],
        ],
      },
      {
        kind: "improved",
        title: "Mejoras",
        changes: [
          ["Portadas y fondos", "se integran mejor con el diseño del inicio, perfil y fichas."],
          ["Edición rápida", "cambia foto, portada y biografía sin salir de la página."],
          ["Capítulos", "lecturas y páginas más fáciles de distinguir."],
        ],
      },
      {
        kind: "fixed",
        title: "Correcciones",
        changes: [
          ["Valoraciones vacías", "las obras sin votos ya no muestran 0.0."],
        ],
      },
    ],
  },
  {
    version: "0.1.2",
    title: "Navegación más clara y diseño renovado",
    date: "2026-12-14",
    dateLabel: "14 de diciembre de 2026",
    dateShort: "14 dic 2026",
    summary: "Encontrar secciones y leer desde celular o escritorio ahora es más cómodo.",
    groups: [
      {
        kind: "new",
        title: "Nuevas funciones",
        changes: [
          ["Historial de versiones", "revisa las novedades en una línea de tiempo clara."],
        ],
      },
      {
        kind: "improved",
        title: "Mejoras",
        changes: [
          ["Menú y cabecera", "búsqueda y ranking siempre a mano en todas las páginas."],
          ["Vista móvil", "catálogo, perfiles y lectura mejor adaptados a celular."],
        ],
      },
    ],
  },
  {
    version: "0.1.1",
    title: "Mejoras de lectura, acceso y equipos",
    date: "2026-12-09",
    dateLabel: "9 de diciembre de 2026",
    dateShort: "9 dic 2026",
    summary: "Recuperación de contraseña y mejoras para publicar obras y capítulos.",
    groups: [
      {
        kind: "new",
        title: "Nuevas funciones",
        changes: [
          ["Recuperar contraseña", "recibe un enlace por correo para volver a entrar."],
          ["Kami Studio", "gestión centralizada de equipos, obras y capítulos."],
        ],
      },
      {
        kind: "improved",
        title: "Mejoras",
        changes: [
          ["Acceso", "inicia sesión con tu usuario o tu correo."],
          ["Publicación", "subida más ordenada de obras y capítulos."],
        ],
      },
      {
        kind: "fixed",
        title: "Correcciones",
        changes: [
          ["Registro", "evita usuarios o correos duplicados."],
          ["Imágenes", "al cambiar una portada o página se muestra siempre la nueva."],
        ],
      },
    ],
  },
  {
    version: "0.1.0",
    title: "La experiencia base de LectorKami",
    date: "2026-12-07",
    dateLabel: "7 de diciembre de 2026",
    dateShort: "7 dic 2026",
    summary: "Catálogo, lectura y comunidad reunidos en un solo lugar.",
    groups: [
      {
        kind: "new",
        title: "Nuevas funciones",
        changes: [
          ["Notificaciones", "avisos del sistema y de actividad separados."],
          ["Contraseña visible", "muestra u oculta tu clave al entrar o registrarte."],
        ],
      },
      {
        kind: "improved",
        title: "Mejoras",
        changes: [
          ["Perfil", "foto, nombre, insignia, antigüedad y biografía en el banner."],
          ["Navegación", "sección activa más clara y mejor acceso en celular."],
        ],
      },
      {
        kind: "fixed",
        title: "Correcciones",
        changes: [
          ["Foto de perfil", "se muestra correctamente dentro del banner."],
        ],
      },
    ],
  },
];

export const CURRENT_RELEASE = RELEASES[0];

export const NEXT_RELEASE_PREVIEW = {
  version: "0.1.6",
  status: "En desarrollo",
  summary: "Estamos preparando la siguiente actualización. Compartiremos sus novedades cuando estén definidas.",
  groups: [],
};
