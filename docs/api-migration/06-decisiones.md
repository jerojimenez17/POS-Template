# 06 — Registro de decisiones (ADR set v1)

> **Estado:** aceptado — 2026-11-30  
> **Contexto:** migración del POS (Next.js + Server Actions + Prisma) a una API FastAPI de monolito modular, con PostgreSQL en Docker y compatibilidad progresiva con el front.  
> **Reemplaza:** las decisiones D-01…D-10 del borrador inicial (auth bridge, Redis obligatorio, etc.).  
> **Esqueleto implementado:** `C:\Users\Lautaro\Desktop\Projects\POS-Jero\pos-api`.

---

## 1. Resumen

| ID | Decisión | Estado |
|---|---|---|
| D-01 | Redis **opcional** detrás de interfaces; default en memoria + PostgreSQL | Aceptada |
| D-02 | Docker dev: `db + api + migrate`; `--profile scale` agrega `redis + worker` | Aceptada |
| D-03 | **Auth propia en FastAPI desde el primer slice** (Opción A) | Aceptada |
| D-04 | Access JWT 15 min + refresh opaco 30 días, rotativo, cookie `httpOnly` | Aceptada |
| D-05 | Misma PostgreSQL; un writer por tabla; primer slice read-only | Aceptada |
| D-06 | Alembic baseline desde Prisma + `0002_refresh_token`; `stamp` en DB existente | Aceptada |
| D-07 | Dinero `Decimal` en dominio, string decimal en JSON; target `numeric(14,2)` | Aceptada |
| D-08 | Mantener IDs `cuid` actuales; nuevos IDs UUIDv7 string | Aceptada |
| D-09 | Python 3.12, FastAPI, SQLAlchemy 2 async, asyncpg, Pydantic v2, Alembic, Ruff, mypy, pytest | Aceptada |
| D-10 | `/api/v1`, REST, RFC 7807, cursor pagination, OpenAPI 3.1, CORS allowlist | Aceptada |
| D-11 | Primer slice: auth + tenancy + products read + health; sin writes compartidos | Aceptada |
| D-12 | API standalone; el front se conecta luego vía `POS_API_URL` | Aceptada |
| D-13 | Tenant desde token; cross-tenant 404; estado de cuenta; secretos fail-fast | Aceptada |
| D-14 | Tests con Testcontainers/PostgreSQL; Redis no requerido | Aceptada |
| D-15 | Logs JSON + request_id; `/health` y `/ready`; métricas después | Aceptada |
| D-16 | Secretos locales con Docker secrets + `.env` gitignored; sin defaults | Aceptada |

---

## 2. Decisiones en detalle

### D-01 — Redis opcional, no dependencia dura

**Decisión:** el primer approach no requiere Redis.

- **Rate limit:** `InMemoryRateLimiter` por defecto. `RedisRateLimiter` si `REDIS_URL` está configurado.
- **Cache:** `InMemoryCache` por defecto. `RedisCache` si `REDIS_URL` está configurado.
- **Idempotencia:** siempre durable en PostgreSQL. Redis, si se usa, es sólo cache caliente; nunca la fuente de verdad.
- **Eventos/outbox:** PostgreSQL + worker. Redis no es el bus de eventos.
- **Arranque:** la API funciona sin Redis. `/ready` sólo chequea Redis si está configurado.
- **Escalado:** con más de una réplica de API, el rate limit en memoria deja de ser global. Ahí se habilita Redis (o rate limit en el reverse proxy).

**Consecuencia:** el perfil `scale` de Compose agrega `redis` y un worker ARQ placeholder. No se elimina Redis del diseño; se posterga su obligatoriedad.

---

### D-02 — Docker local: API + PostgreSQL, Redis opcional

**Decisión:** el comando base levanta sólo lo necesario para desarrollar.

```bash
docker compose up --build          # db + migrate + api
docker compose --profile scale up  # + redis + worker
```

- `api`: `http://localhost:8000`
- `db`: `localhost:5433` en dev (el 5432 queda para la DB existente del POS; en producción no se publica)
- `migrate`: job one-shot que corre `alembic upgrade head`
- `worker`: ARQ placeholder; sólo perfil `scale`

**Reglas:**
- La API no corre como root.
- `JWT_SECRET` y `DATABASE_URL` son obligatorios; no hay defaults.
- El front no se toca todavía. Cuando se conecte, usará `POS_API_URL=http://localhost:8000`.
- Si el browser llama endpoints públicos directo, se habilita CORS con `CORS_ORIGINS`.
- Los secretos locales se generan con `python -m app.cli init-env` y se montan
  como Docker secrets (`/run/secrets`); `.env` y `secrets/` están gitignored.

---

### D-03 — Auth propia en FastAPI desde el primer slice (Opción A)

**Decisión:** FastAPI es la autoridad de autenticación desde F1. No se construye el puente BFF con NextAuth.

**Motivos:**
- La API queda usable sola (Docker + DB), que es el objetivo del primer approach.
- El front puede apuntar a la URL de la API sin depender de un token interno de Next.
- Evita un mecanismo temporal que después hay que tirar.
- NextAuth se mantiene en el front hasta que se migre la UI; no se rompe nada.

**Flujo:**
1. `POST /api/v1/auth/login` con email/password.
2. FastAPI valida contra `User.password` (bcrypt existente).
3. Emite access JWT + refresh token.
4. El refresh va en cookie `httpOnly`; el CSRF en cookie legible + header `X-CSRF-Token`.
5. `GET /api/v1/auth/me` devuelve usuario, negocio y entitlements.
6. `POST /auth/refresh` rota el refresh; `POST /auth/logout` lo revoca.

**Tradeoff:** más trabajo inicial que un BFF, pero menos deuda y una API independiente.

---

### D-04 — Tokens y cookies

| Elemento | Decisión |
|---|---|
| Access token | JWT HS256, `iss=pos-api`, `aud=pos-web`, TTL 15 min |
| Claims | `sub`, `business_id`, `role`, `email`, `name`, `jti`, `iat`, `exp` |
| Refresh token | Opaco, 48 bytes URL-safe, hash SHA-256 en DB, TTL 30 días |
| Rotación | Cada refresh revoca el anterior y emite uno nuevo en la misma familia |
| Replay | Si se reutiliza un refresh revocado, se revoca toda la familia |
| Cookie refresh | `pos_refresh`, `httpOnly`, `SameSite=Lax`, `Secure` en prod, path `/api/v1/auth` |
| Cookie CSRF | `pos_csrf`, legible por JS, path `/`, `SameSite=Lax` |
| CSRF | Refresh/logout exigen `X-CSRF-Token` igual a la cookie (double-submit) |
| Password | bcrypt actual; rehash a Argon2id se evalúa en F9 |
| Rate limit login | 5 intentos / 5 min por IP+email; Redis en multi-instancia |

**Por qué HS256:** un solo emisor y validador (la API). Si en el futuro Next u otro servicio necesita verificar tokens, se migra a RS256/EdDSA con clave pública. Queda como ADR futura.

---

### D-05 — Base de datos y ownership

**Decisión:** misma PostgreSQL; no hay DB separada en v1.

- Prisma sigue siendo dueño de las tablas aún no migradas.
- FastAPI es dueña de las tablas nuevas (`RefreshToken`, y luego `AuditEvent`, `IdempotencyKey`, etc.).
- **Un writer por tabla.** Durante la transición no hay dual-write.
- El primer slice es **read-only** sobre tablas compartidas (`User`, `Business`, `PlanDefinition`, `Product`). La única escritura nueva es `RefreshToken`.
- `Product` write pasa a F2, con feature flag y cutover.

**Consecuencia:** el baseline de Alembic refleja todo el schema Prisma para que un entorno limpio funcione sin Node. En una DB existente se hace `stamp` y sólo se aplican las migraciones nuevas.

---

### D-06 — Migraciones

```bash
# DB nueva
alembic upgrade head

# DB existente creada por Prisma
alembic stamp 0001_baseline
alembic upgrade head
```

- `0001_baseline`: schema completo generado desde `prisma/schema.prisma`.
- `0002_refresh_token`: tabla nueva de la API.
- Nada destructivo hasta F10.
- Nuevas migraciones: expand/contract.
- Si se agrega una tabla nueva que Prisma también debe conocer, se refleja en `schema.prisma` para evitar drift de `db push`.

---

### D-07 — Dinero

- Dominio: `Decimal` con cuantización a 2 decimales (`ROUND_HALF_UP`).
- JSON: string decimal (`"1500.00"`), nunca float binario.
- Lectura: columnas `Float` actuales se convierten a `Decimal(str(value))`.
- Escritura (F2+): se cuantiza y se escribe en `Float` durante la transición.
- Target: `numeric(14,2)` o enteros de centavos, con backfill y reconciliación.
- Prohibido `float` en Python para cálculos monetarios.

---

### D-08 — IDs

- IDs existentes: se mantienen como strings (cuid de Prisma).
- IDs nuevos creados por la API: UUIDv7 string (orden temporal).
- Columnas: `String`/`Text`; no se renombran ni se convierten en v1.
- `RefreshToken` usa `Text` para alinear con los `TEXT` de Prisma y evitar mismatch de FKs.

---

### D-09 — Stack

| Capa | Decisión |
|---|---|
| Python | 3.12 |
| Framework | FastAPI |
| ORM | SQLAlchemy 2.0 async |
| Driver | asyncpg |
| Validación | Pydantic v2 (`extra="forbid"` en inputs) |
| Migraciones | Alembic |
| Servidor | Uvicorn (dev); Gunicorn/Uvicorn workers (prod) |
| Calidad | Ruff, mypy, pytest, pytest-asyncio |
| Tests DB | Testcontainers/PostgreSQL o `TEST_DATABASE_URL` |
| Packaging | `pyproject.toml` + pip; `uv` opcional más adelante |

---

### D-10 — Contrato HTTP

- Base `/api/v1`.
- REST; JSON; errores `application/problem+json` con `code` estable.
- Fechas ISO 8601 UTC; dinero string decimal.
- Paginación cursor opaco (`next_cursor`, `limit` 1–100).
- Filtros/orden por whitelist.
- `Idempotency-Key` obligatorio en escrituras financieras (F3+).
- OpenAPI 3.1; diff en CI.
- CORS con allowlist; no wildcard con credenciales.
- Tenant desde token; `X-Business-Id` sólo en `/admin/*` con auditoría.

---

### D-11 — Primer slice

**Incluido:**
- `GET /health`, `GET /ready`
- `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me`
- `GET /businesses/me`, `GET /businesses/me/entitlements`
- `GET /products`, `GET /products/{id}`
- `RefreshToken` (escritura nueva)
- Tests unitarios + integración (tenant, auth, contrato)

**Excluido:**
- Escrituras sobre `Product`, `Order`, `CashMovement`, etc.
- Redis obligatorio, worker, outbox, Pusher.
- Front.

**Motivo:** validar auth, tenancy, DB, Docker y contrato sin riesgo financiero ni dual-write.

---

### D-12 — Integración con el front

- La API corre standalone.
- Cuando el front se conecte, Next usará `POS_API_URL=http://localhost:8000` server-side.
- Si el browser llama endpoints públicos directo, se usa `NEXT_PUBLIC_API_URL` + CORS.
- No se toca NextAuth en el front en esta etapa.
- La fachada de Server Actions se implementa después, módulo por módulo.

---

### D-13 — Seguridad base

- Tenant derivado del token; nunca del body.
- Recurso de otro tenant → 404, no 403.
- `assertWritePermission` de la API bloqueará `MOROSO` y `DESACTIVADO` en escrituras (F2+).
- Secretos fail-fast: `JWT_SECRET` obligatorio; sin default productivo.
- Cookies `httpOnly`/`Secure`/`SameSite`; CSRF double-submit.
- Rate limit de login.
- Logs sin passwords/tokens/certificados.
- CORS allowlist.
- `RefreshToken` con hash, rotación y detección de replay.

---

### D-14 — Tests

- Unitarios: dinero, tokens, UUID, password, health.
- Integración: auth, refresh, CSRF, tenancy, products.
- DB real (Testcontainers o `TEST_DATABASE_URL`); no SQLite.
- Sin Redis en tests.
- En CI: Ruff + mypy + pytest; integración con servicio PostgreSQL.
- Tests de aislamiento tenant obligatorios por endpoint.

---

### D-15 — Observabilidad

- Logs JSON con `timestamp`, `level`, `message`, `request_id`, `method`, `path`, `status`, `duration_ms`.
- `X-Request-ID` aceptado/generado y devuelto.
- `/health` liveness; `/ready` DB (+ Redis si está configurado).
- Métricas Prometheus y trazas OpenTelemetry: fase posterior.
- Errores no esperados se loguean con stack trace, sin datos sensibles.

### D-16 — Secretos: Docker secrets + bootstrap local gratuito

**Decisión:** no hay credenciales, certificados ni JWT secrets hardcodeados.

- `python -m app.cli init-env` genera:
  - `.env` (gitignored) con URLs host y JWT.
  - `secrets/postgres_password`, `secrets/jwt_secret`, `secrets/database_url`
    (gitignored), montados como Docker secrets en `/run/secrets`.
- PostgreSQL usa `POSTGRES_PASSWORD_FILE`; la API lee `database_url` y
  `jwt_secret` desde `/run/secrets` vía pydantic-settings.
- `JWT_SECRET` y `DATABASE_URL` son obligatorios: si faltan, la app falla al
  iniciar; no hay defaults productivos.
- El comando de seed redacta las URLs al imprimir y no guarda la fuente en el
  repo; la fuente se pasa por `--source-url` o `SOURCE_DATABASE_URL`.
- Producción: reemplazar por Vault/AWS Secrets Manager/Doppler manteniendo los
  mismos nombres de variables. Docker secrets es la opción gratuita local.
- Si se regeneran secretos con `--force`, hay que recrear el volumen de
  PostgreSQL (`docker compose down -v`) o la password vieja seguirá en la DB.

---

## 3. Consecuencias sobre el plan

1. **F1 cambia:** ya no es “auth bridge + tenancy read”, es **auth standalone + tenancy read + products read**.
2. **F9 cambia:** no migra la autenticación desde cero; completa identidad (ABM, invitaciones, MFA, sesiones, OIDC opcional).
3. **Redis** deja de ser requisito de F0/F1; aparece como perfil `scale` y adapter.
4. **Docker local** queda con `db + api + migrate`; el front se conecta después.
5. **Primer slice** es read-only sobre tablas compartidas; las escrituras llegan con cutover por módulo.
6. **La API puede probarse sola** con `seed-dev` y `/docs`, sin Next.

---

## 4. Decisiones que siguen abiertas

| ID | Pregunta | Cuándo |
|---|---|---|
| ADR-016 | ¿Argon2id para passwords o mantener bcrypt? | F9 |
| ADR-017 | ¿RS256/EdDSA para tokens? | Cuando haya más de un verificador |
| ADR-018 | ¿Alembic refleja nuevas tablas en Prisma o se separa el schema? | F2/F5 |
| ADR-019 | ¿Numeric(14,2) o integer cents? | F3 |
| ADR-020 | ¿Outbox + worker ARQ o cola gestionada? | F3/F6 |
| ADR-021 | ¿Pusher o WebSocket/SSE propio? | F6 |
| ADR-022 | ¿Firebase Storage o S3/MinIO? | F9 |
| ADR-023 | ¿Plan PRO incluye AFIP/catálogo? (drift docs vs seeds) | F9 |
| ADR-024 | ¿Se permite borrar ventas o sólo soft delete? | F3 |
| ADR-025 | ¿Multi-sucursal/depósito en v1? | Post-v1 |
