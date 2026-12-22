# Backend de LectorKami

Esta guia explica como encontrar cada parte del backend y como seguir una
peticion desde que llega a la API hasta que consulta la base de datos.

## Con que esta hecho

- **FastAPI** recibe las peticiones HTTP y publica la documentacion de la API.
- **Pydantic** valida los datos que entran y define los datos que salen.
- **SQLAlchemy** representa y consulta la base de datos PostgreSQL.
- **Redis** se usa para funciones que necesitan almacenamiento temporal.
- **Almacenamiento compatible con S3** guarda archivos e imagenes.

## Mapa de carpetas

```text
backend/
├── app/
│   ├── main.py                 # Arranque de FastAPI y servicios compartidos
│   ├── api/v1.py               # Une las rutas de la version 1 de la API
│   ├── modules/                # Funciones del producto agrupadas por tema
│   │   └── auth/               # Ejemplo: router.py, schemas.py, service.py
│   ├── models/                 # Tablas y relaciones de SQLAlchemy
│   ├── core/                   # Configuracion, base de datos, seguridad y Redis
│   ├── shared/                 # Dependencias y utilidades compartidas por la API
│   ├── middleware/             # Codigo que se ejecuta alrededor de las peticiones
│   ├── workers/                # Tareas de fondo
│   └── utils/                  # Herramientas pequenas y reutilizables
├── sql/                        # Scripts SQL de esquema y datos de ejemplo
├── docs/                       # Guias funcionales y de base de datos
├── requirements.txt            # Dependencias de Python
└── .env.example                # Plantilla de configuracion local
```

Los temas que ya tienen modulo incluyen `auth`, `users`, `works`, `chapters`,
`reading`, `community`, `scans`, `home`, `ranking`, `moderation` y
`notifications`.

La [guia de funcionalidades](docs/funcionalidades.md) explica que hace cada
modulo y donde encontrar su codigo. La [guia de base de datos](docs/base-de-datos.md)
describe las tablas, indices y triggers de la base de datos.

## Como viaja una peticion

Ejemplo: iniciar sesion en `POST /api/v1/auth/login`.

1. `app/main.py` crea la aplicacion y registra el router principal.
2. `app/api/v1.py` agrega el prefijo `/api/v1` y conecta el router de `auth`.
3. `app/modules/auth/router.py` recibe la ruta, obtiene dependencias como la
   sesion de base de datos y llama al servicio.
4. `app/modules/auth/schemas.py` define y valida los datos de entrada y salida.
5. `app/modules/auth/service.py` contiene la operacion: busca al usuario,
   comprueba la contrasena y crea los tokens.
6. Los modelos de `app/models/` representan las tablas que consulta el servicio.
7. El router devuelve la respuesta; FastAPI la valida con el esquema indicado.

Al trabajar en una funcion, empieza por el modulo del mismo tema. Mantener esta
separacion evita que las rutas acumulen consultas y reglas de negocio.

## Que va en cada archivo de un modulo

- **`router.py`**: rutas HTTP, parametros, dependencias y codigos de respuesta.
- **`schemas.py`**: forma y validacion de los datos de entrada y salida. No son
  las tablas de la base de datos.
- **`service.py`**: reglas de negocio y operaciones con la base de datos.
- **`app/models/`**: tablas y relaciones de SQLAlchemy.

Las operaciones S3 reutilizables viven en `app/shared/storage_assets.py`; los
módulos las ejecutan en un hilo de trabajo para no bloquear el ciclo asíncrono.
Las reglas de acceso de equipos están en `app/modules/scans/permissions.py` y
los conteos de consultas paginadas usan `app/shared/query.py`.

Cuando agregues un modulo, copia este patron de un modulo existente. Despues
registra su router en `app/api/v1.py`. Si agregas un modelo, incluyelo tambien
en `app/models/__init__.py` para que la aplicacion pueda acceder a sus tablas.

## Preparar el entorno local

Abre una terminal en esta carpeta (`backend/`).

1. Si no existe la carpeta `.venv`, crea el entorno de Python:

   ```bash
   python3 -m venv .venv
   ```

2. Activa el entorno e instala las dependencias:

   ```bash
   source .venv/bin/activate
   python -m pip install -r requirements.txt
   ```

3. Si aún no tienes `backend/.env.local`, copia la plantilla y edítala con los
   valores de tu entorno:

   ```bash
   cp .env.example .env.local
   ```

   Necesitas PostgreSQL, Redis y almacenamiento S3 compatible o Azure Blob
   Storage. La plantilla contiene valores de ejemplo, no credenciales reales.
   Para configurar Azure, consulta la [guía de almacenamiento](docs/README.md).
   No compartas ni subas `.env.local`.

   Para habilitar la recuperación de contraseña por correo, configura además
   `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` y
   `FRONTEND_URL` en `.env.local`. El servidor debe aceptar STARTTLS cuando
   `SMTP_USE_TLS=true` (predeterminado). `FRONTEND_URL` debe apuntar al sitio
   desplegado para que el enlace de recuperación regrese a
   `reset-password.html`.

4. Prepara la base de datos siguiendo la seccion **Orden seguro para trabajar
   con el esquema** en [la guia de base de datos](docs/base-de-datos.md). No
   revises el esquema antes de modificar una base existente.

5. Con esos servicios disponibles, inicia la API:

   ```bash
   uvicorn app.main:app --reload
   ```

   La API queda en `http://127.0.0.1:8000`. Puedes ver sus rutas en
   `http://127.0.0.1:8000/docs`.


## Base de datos

`sql/db.sql` crea directamente el esquema actual. Para una base existente,
respalda los datos y aplica manualmente los cambios de esquema necesarios
siguiendo la [guía de base de datos](docs/base-de-datos.md).

Para separar la verificación del correo de la insignia de creador en una base
que ya existe, aplica esta migración antes de iniciar la API:

```bash
psql -h localhost -U USUARIO -d NOMBRE_BASE -f sql/migrations/20261220_add_email_verified.sql
```

Las cuentas existentes quedan con el correo pendiente de verificación; la
migración conserva su estado `is_verified` de creador.

No ejecutes `sql/mock.sql` en una base que quieras conservar: empieza truncando
tablas y reiniciando sus identificadores.
