# POS en Docker

Este paquete levanta la aplicación Next.js y una base PostgreSQL local, sincroniza el esquema y carga el seed del negocio **Mi Negocio**.

## Requisitos

- Docker Desktop con Docker Compose v2 (Windows/Mac/Linux).
- Al menos 4 GB de RAM libres.
- Internet la primera vez (descarga de imágenes y dependencias del build).

## 1. Generar los docker builds

Desde la carpeta raíz del proyecto:

```bash
docker compose build
```

Esto construye la imagen `pos-template:local` con la app y las dependencias de Prisma.

## 2. Correr el script de seed

Windows (PowerShell):

```powershell
powershell -ExecutionPolicy Bypass -File .\docker-seed.ps1
```

macOS / Linux:

```bash
sh ./docker-seed.sh
```

También podés ejecutarlo a mano:

```bash
docker compose --profile seed run --rm seed
```

Ese comando:

1. espera a que PostgreSQL esté listo,
2. sincroniza el esquema de Prisma (`prisma db push`),
3. habilita `pg_trgm` e índices de búsqueda,
4. ejecuta `prisma/seed-demo-almacen.mjs`.

El seed es idempotente para el negocio `mi-negocio`: si ya existe, lo limpia y lo vuelve a crear.

> **Nota sobre el esquema:** el historial de migraciones actual no aplica completo sobre una base vacía (por ejemplo, falta la columna `codebar`). Por eso este flujo usa `prisma db push` contra `prisma/schema.prisma`, que es la fuente de verdad, y después ejecuta `prisma/docker-setup.sql` para habilitar `pg_trgm`.

### Usuarios del seed

| Rol | Email | Contraseña |
| --- | --- | --- |
| ADMIN | `admin@minegocio.com.ar` | `Demo2026!` |
| VENDEDOR | `vendedor@minegocio.com.ar` | `Demo2026!` |
| SUPER_ADMIN | `superadmin@minegocio.com.ar` | `Demo2026!` |

## 3. Correr los contenedores

```bash
docker compose up -d
```

Servicios:

- `pos-app` → aplicación Next.js en `http://localhost:3000`
- `pos-db` → PostgreSQL en `localhost:5434` (solo para inspección; la app usa la red interna)

## 4. Abrir y validar

1. Abrí `http://localhost:3000`.
2. Iniciá sesión con `admin@minegocio.com.ar` / `Demo2026!`.
3. Validá que cargue el dashboard, productos, clientes y caja.
4. Opcional: revisá los logs con `docker compose logs -f app`.

Si ves el login y podés entrar, el seed y la base quedaron OK.

## Comandos útiles

```bash
# Ver estado
docker compose ps

# Logs de la app
docker compose logs -f app

# Logs de la base
docker compose logs -f db

# Detener sin borrar datos
docker compose down

# Detener y borrar la base (volver a empezar)
docker compose down -v

# Volver a correr el seed sobre la base actual
docker compose --profile seed run --rm seed
```

## Cambiar puertos

Por defecto la app usa `3000` y PostgreSQL publica en `5434` para no chocar con un Postgres local. Podés cambiarlos en un archivo `.env` en la raíz:

```env
APP_PORT=3001
POSTGRES_PORT=5435
POSTGRES_DB=pos
POSTGRES_USER=pos
POSTGRES_PASSWORD=pos
```

Si cambiás el puerto de la app, entrá por `http://localhost:3001`.

## Variables de entorno

El paquete incluye un archivo `.env` con la configuración actual del proyecto. La conexión a la base se sobreescribe desde `docker-compose.yml` para apuntar al contenedor `db`, así que no se conecta a Neon ni a una base externa.

**Importante:** `.env` contiene credenciales (Firebase, Pusher, AFIP, etc.). No compartas este ZIP públicamente ni lo subas a un repositorio.

Si querés usar otra base, cambiá `DATABASE_URL` en `docker-compose.yml`.

## Problemas comunes

**El puerto 3000 o 5434 ya está en uso**
Cambiá `APP_PORT` o `POSTGRES_PORT` como se explica arriba.

**El build falla por red**
Next descarga las fuentes de Google en el build. Verificá conexión a Internet y volvé a correr `docker compose build`.

**El seed falla porque la base no está lista**
El servicio `seed` espera el healthcheck de Postgres. Si igual falla, corré de nuevo:

```bash
docker compose --profile seed run --rm seed
```

**Quiero ver la base**
```bash
docker compose exec db psql -U pos -d pos
```

**La app no refresca datos en tiempo real**
Pusher y Firebase dependen de las claves del `.env`. Si las claves son válidas, funcionan; si no, el POS principal sigue operativo.
