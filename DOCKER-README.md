# POS en Docker

Este paquete construye la aplicación Next.js. La base de datos, migraciones,
seeds y toda la lógica de negocio viven en la API FastAPI.

## Requisitos

- Docker Desktop con Docker Compose v2.
- Al menos 4 GB de RAM libres.
- Una API POS accesible desde el contenedor.
- Internet la primera vez para descargar imágenes y dependencias.

## Configuración

Copiá `.env.example` a `.env` y completá:

```env
POS_API_URL=http://host.docker.internal:8000/api/v1
POS_API_INTERNAL_KEY=...
AUTH_SECRET=...
PUSHER_APP_ID=...
PUSHER_SECRET=...
NEXT_PUBLIC_PUSHER_KEY=...
NEXT_PUBLIC_PUSHER_CLUSTER=...
```

Si la API corre en otro host, cambiá `POS_API_URL`.

## Build y ejecución

```bash
docker compose build
docker compose up -d
```

La app queda en `http://localhost:3000`.

No hay contenedor de PostgreSQL ni seed local: la API es la única dueña de la
base de datos.

## Comandos útiles

```bash
docker compose ps
docker compose logs -f app
docker compose down
```

## Cambiar el puerto

```env
APP_PORT=3001
```

Luego abrí `http://localhost:3001`.

## Problemas comunes

**La app no conecta con la API**

Verificá `POS_API_URL`. En Docker Desktop, `host.docker.internal` apunta al host.
Si la API está en otro contenedor o servidor, usá ese hostname o URL.

**Falta `POS_API_INTERNAL_KEY`**

El frontend usa el puente server-to-server de la API. Sin esa clave, las Server
Actions no pueden autenticarse.

**El build falla por red**

Next descarga las fuentes de Google durante el build. Verificá conexión y volvé
a ejecutar `docker compose build`.
