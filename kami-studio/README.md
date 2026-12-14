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

El panel reutiliza la configuración y el cliente HTTP de `../frontend/js/`, por lo que detecta automáticamente el host del backend en el puerto `8000` (o usa `LECTORKAMI_CONFIG` si se define).

La sesión de inicio se guarda en el almacenamiento local del navegador con las
mismas claves que usa el frontend principal. El rol global `admin` puede ver
todos los equipos (incluidos los inactivos), editar sus datos y miembros, y
gestionar las obras y capítulos de cada equipo. La API valida los permisos en
cada operación.
