# Documentacion del backend

Empieza por la guia principal en [`../README.md`](../README.md). Estas guias
explican partes concretas del proyecto:

- [Funcionalidades](funcionalidades.md): que hace cada modulo y donde vive su
  codigo.
- [Base de datos](base-de-datos.md): como se relacionan las tablas, que hacen
  los indices y triggers, y que revisar antes de migrar.

## Almacenamiento de archivos

Las subidas se procesan en el backend. Para usar Azure Blob Storage, crea un
contenedor privado en tu cuenta y configura estas variables en `backend/.env` o
`backend/.env.local`:

```dotenv
STORAGE_PROVIDER=azure
STORAGE_CONTAINER=nombre-del-contenedor
AZURE_STORAGE_ACCOUNT_NAME=nombre-de-la-cuenta
AZURE_STORAGE_ACCOUNT_KEY=clave-de-la-cuenta
AZURE_STORAGE_ENDPOINT=
```

El endpoint es opcional para Azure público; solo se necesita para un endpoint
personalizado o Azurite. El backend genera enlaces de lectura temporales. No
coloques la clave de Azure en el frontend. Para volver al almacenamiento local,
usa `STORAGE_PROVIDER=s3` y las variables S3 existentes.
