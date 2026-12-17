# Iconos

Cada icono vive en un solo archivo y se reutiliza en las vistas que lo
necesitan. No crees copias por pantalla o componente.

Guarda cada SVG según su función:

- `account/`: identidad y datos de cuenta, como perfil y verificación.
- `actions/`: comandos que ejecuta una persona, como copiar, editar, cerrar
  sesión o eliminar.
- `brand/`: logotipos e identidad de LectorKami.
- `content/`: símbolos del contenido, como puntuación, ranking y actividad.
- `navigation/`: destinos y orientación entre las secciones de la aplicación.
- `ui/`: controles y señales compartidos, como búsqueda, cerrar, desplegar,
  visibilidad y confirmación.

Usa nombres breves en kebab-case. Para mostrar un icono monocromático con la
clase `.icon`, registra su máscara en `frontend/css/base/reset-and-icons.css`.
Los SVG de color, como el distintivo verificado, pueden usarse directamente
como imagen desde HTML o JS.
