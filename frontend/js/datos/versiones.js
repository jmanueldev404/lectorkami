// Historial público de versiones de LectorKami.
// Para publicar una versión nueva, agrega una entrada al inicio de RELEASES.
export const RELEASES = [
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
