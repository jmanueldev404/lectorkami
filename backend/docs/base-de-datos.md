# Base de datos

## Como esta organizada

La base de datos es PostgreSQL. Las clases de SQLAlchemy estan en
`app/models/`; el esquema SQL completo esta en `sql/db.sql`.

Las tablas se agrupan alrededor de estas relaciones:

- **Cuentas:** `users`, `roles`, `user_roles` y los tokens de autenticacion.
- **Catalogo:** `works`, `genres`, `work_genres`, `chapters` y `chapter_pages`.
- **Lectura:** `user_library` y `chapter_read_progress`.
- **Comunidad:** `work_ratings`, `comments`, `comment_reactions` y `user_follows`.
- **Grupos:** `scan_groups`, `scan_members` y `scan_group_applications`.
- **Soporte del producto:** notificaciones, reportes, estadisticas y auditoria.

Las claves primarias y foraneas, restricciones `UNIQUE` y `CHECK` protegen la
integridad de los datos. El esquema actual contiene 38 indices secundarios.
Las funciones y triggers tambien estan definidos en `sql/db.sql` y mantienen,
entre otras cosas, los contadores y puntuaciones de forma incremental.

## Preparar el esquema

Para una base nueva y vacia, carga el esquema actual:

```bash
psql -h localhost -U USUARIO -d NOMBRE_BASE -f sql/db.sql
```

Si quieres datos de desarrollo, carga el mock en una base desechable:

```bash
psql -h localhost -U USUARIO -d NOMBRE_BASE -f sql/mock.sql
```

Para una base existente, crea primero una copia de seguridad y compara sus
tablas, indices, funciones y triggers con `sql/db.sql`. Aplica manualmente los
cambios de esquema que falten tras revisar su impacto; el proyecto no incluye
un ejecutor de migraciones.

## Rendimiento: lo bueno y lo que vigilar

Se usan claves foraneas, paginacion, indices parciales, un indice trigram para
busqueda y contadores diarios. Los contadores de reacciones y favoritos se
actualizan de forma incremental. Sin datos reales y planes `EXPLAIN ANALYZE`
no se puede afirmar que una consulta ya sea lenta, pero estos puntos merecen
atencion:

- **Busqueda de obras:** `works/service.py` usa patrones `ILIKE` con comodines.
  Los indices trigram de `title`, `author` y `search_text` permiten acelerar
  esas busquedas.
- **Puntuaciones:** `recalc_work_rating()` mantiene suma, promedio y cantidad
  con deltas. Varias valoraciones simultaneas de una obra actualizan la misma
  fila de `works`.
- **Ultimo capitulo:** un trigger mantiene `latest_chapter_at` al crear, editar
  o borrar capitulos y usa el indice parcial `(work_id, published_at DESC)`.
- **Lecturas:** Redis deduplica las vistas. Si Redis falla, el worker registra
  una advertencia y omite esa vista.

No agregues todos los indices posibles: cada indice acelera ciertas lecturas,
pero ocupa espacio y hace mas costosas las escrituras. Evalua mejoras con datos
y planes de consulta.

`sql/mock.sql` empieza truncando tablas y reiniciando identificadores. Usalo
solo en una base local desechable, nunca en una base con datos que quieras
guardar.
