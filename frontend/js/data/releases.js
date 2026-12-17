// Historial público de versiones de LectorKami.
// Para publicar una versión nueva, agrega una entrada al inicio de RELEASES.
export const RELEASES = [
  {
    version: "0.1.3",
    title: "Perfiles y fichas de obra renovados",
    date: "2026-12-15",
    dateLabel: "15 de diciembre de 2026",
    dateShort: "15 dic 2026",
    summary: "Renovamos perfiles y fichas de obra, y refinamos los fondos de portada para que se integren mejor con cada página.",
    groups: [
      {
        kind: "new",
        title: "Nuevas funciones",
        changes: [
          ["Obras guardadas", "ahora puedes consultar en la ficha cuántas veces se ha guardado cada obra."],
          ["Recomendaciones", "encuentra otras obras relacionadas por género desde el detalle."],
          ["Notificaciones", "cada aviso se puede marcar como leído o eliminar por separado."],
          ["Kami Studio", "gestiona tus equipos y organiza sus obras y capítulos desde un espacio de trabajo dedicado."],
        ],
      },
      {
        kind: "improved",
        title: "Mejoras",
        changes: [
          ["Detalle de obra", "la imagen de fondo se muestra con más claridad, sin desenfoque y con un degradado que se integra con la ficha."],
          ["Perfil de lector", "el banner se funde con el fondo de la página y mantiene la identidad del lector como centro."],
          ["Portada", "el hero de inicio también se desvanece hacia el contenido para dar continuidad visual a la página."],
          ["Edición de perfil", "foto, portada y biografía se editan en un modal sin ocupar la página."],
          ["Centro de notificaciones", "las categorías y acciones individuales conviven con los controles para marcar o borrar toda la bandeja."],
          ["Acciones de notificaciones", "marcar como leído conserva el aviso y eliminarlo lo quita de la cuenta; ambas opciones están separadas."],
          ["Capítulos", "las lecturas y páginas de cada capítulo se distinguen mejor."],
        ],
      },
      {
        kind: "fixed",
        title: "Correcciones",
        changes: [
          ["Valoraciones vacías", "las obras sin votos ya no aparecen con una nota de 0.0; se indica que aún no tienen valoraciones."],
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
    summary: "Renovamos la experiencia visual para que sea más sencillo encontrar las secciones y usar LectorKami desde celular o escritorio.",
    groups: [
      {
        kind: "new",
        title: "Nuevas funciones",
        changes: [
          ["Historial de versiones", "consulta las novedades actuales y anteriores en una línea de tiempo."],
        ],
      },
      {
        kind: "improved",
        title: "Mejoras",
        changes: [
          ["Menú y cabecera", "renovamos la navegación y dejamos la búsqueda y el ranking a mano en todas las páginas."],
          ["Vista en celular", "el catálogo, los perfiles y las páginas de lectura se adaptan mejor a pantallas pequeñas."],
        ],
      },
    ],
  },
  {
    version: "0.1.1",
    title: "Mejoras del estudio, lectura y acceso",
    date: "2026-12-09",
    dateLabel: "9 de diciembre de 2026",
    dateShort: "9 dic 2026",
    summary: "Una actualización menor que amplía las herramientas de administración y pule el flujo de lectura.",
    groups: [
      {
        kind: "new",
        title: "Nuevas funciones",
        changes: [
          ["Recuperación de contraseña", "solicita un enlace por correo para recuperar el acceso a tu cuenta."],
          ["Kami Studio", "los administradores pueden gestionar equipos, obras, portadas, banners y capítulos desde un mismo espacio."],
        ],
      },
      {
        kind: "improved",
        title: "Mejoras",
        changes: [
          ["Acceso a la cuenta", "inicia sesión con tu nombre de usuario o correo."],
          ["Capítulos", "los equipos pueden incorporar obras, subir páginas y publicar capítulos desde Kami Studio."],
        ],
      },
      {
        kind: "fixed",
        title: "Correcciones",
        changes: [
          ["Registro", "se evita repetir nombres de usuario o correos, incluso si cambian mayúsculas y minúsculas."],
          ["Imágenes", "al reemplazar una portada, un banner o una página, se muestra la versión nueva sin acumular copias anteriores."],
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
    summary: "Catálogo, lectura y herramientas de comunidad reunidos en una plataforma.",
    groups: [
      {
        kind: "new",
        title: "Nuevas funciones",
        changes: [
          ["Notificaciones", "separa avisos del sistema y actividad, con acciones para marcar como leídos o borrar."],
          ["Contraseña", "puedes mostrarla u ocultarla al iniciar sesión o crear una cuenta."],
        ],
      },
      {
        kind: "improved",
        title: "Mejoras",
        changes: [
          ["Perfil", "reúne avatar, nombre, verificación, antigüedad y presentación en el banner."],
          ["Edición del perfil", "organiza los campos y muestra una vista previa de las imágenes."],
          ["Navegación", "el estado activo del menú lateral se distingue mejor y el menú móvil muestra su icono."],
        ],
      },
      {
        kind: "fixed",
        title: "Correcciones",
        changes: [
          ["Foto de perfil", "vuelve a mostrarse dentro del banner; si no carga, se conserva el avatar alternativo."],
        ],
      },
    ],
  },
];

export const CURRENT_RELEASE = RELEASES[0];

// Borrador público de la próxima versión. No se incluye en RELEASES hasta su publicación.
export const NEXT_RELEASE_PREVIEW = {
  version: "0.1.4",
  status: "En preparación",
  summary: "Ajustes de interfaz y correcciones en navegación, perfil y ranking.",
  changes: [
    ["Mejora · Menú de cuenta", "perfil rediseñado, ID copiable y panel sin banner detrás del avatar."],
    ["Mejora · Notificaciones", "contadores más legibles y pestañas Sistema/Actividad al 50/50."],
    ["Mejora · Ranking Top 100", "panel lateral más claro, filas ordenadas y métricas fáciles de consultar."],
    ["Mejora · Avatar", "aro turquesa sencillo que deja más visible la imagen en la cabecera."],
    ["Mejora · Página 404", "accesos al inicio, catálogo y página anterior."],
    ["Corrección · Sidebar", "se elimina el desplazamiento horizontal al abrirlo."],
    ["Corrección · Verificación", "el SVG se muestra completo en perfil y menú."],
  ],
  note: "Vista previa de cambios en preparación; puede actualizarse antes de publicar la versión.",
};
