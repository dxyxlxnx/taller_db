# Guion y Guía de Defensa del Backend — Sistema de Gestión de Talleres Mecánicos

Este documento está diseñado tanto para **entender a fondo cómo funciona todo tu proyecto** como para usarlo de **guion estructurado frente al docente** durante la defensa. Incluye qué decir en cada parte, cómo se conectan los archivos, dónde viven PostgreSQL y Redis, cómo funcionan el sistema de caché, el *Rate Limit* y las pruebas en Postman, y respuestas a posibles preguntas del profesor.

---

## 1. Introducción General ("Qué decir al iniciar la defensa")

> **Guion sugerido para abrir:**
> *"Profesor, nuestro proyecto es una API RESTful desarrollada con **Node.js** (usando el estándar moderno **ES Modules**), **Express**, **PostgreSQL 16** y **Redis 7** contenerizados en **Docker**, utilizando **Prisma ORM** para la capa de acceso a datos. El objetivo del sistema es gestionar las operaciones de un taller mecánico automotriz (recepción de vehículos, diagnósticos, presupuestos, repuestos y notificaciones al cliente). En esta entrega implementamos la **base de datos relacional normalizada completa (13 tablas y 9 ENUMs)**, el **núcleo transversal de seguridad y rendimiento** —autenticación JWT, encriptación con Bcrypt, validación estricta con Zod, recuperación real de contraseñas con Nodemailer, **Rate Limit en dos niveles** y **sistema de caché Cache-Aside en Redis con fallback automático**—, además de los módulos operativos de **Usuarios (RBAC)**, **Catálogos Maestros** (marcas, modelos y catálogo de servicios) y **Vehículos**."*

### Tecnologías clave y qué problema resuelve cada una

| Tecnología | Rol dentro del Backend |
| :--- | :--- |
| **Node.js + Express** | Servidor HTTP y enrutamiento de la API REST bajo el prefijo `/api/v1`. |
| **PostgreSQL 16 (Docker)** | Motor de base de datos relacional persistente con tipos `ENUM`, llaves foráneas e índices. |
| **Redis 7 (Docker)** | Almacén clave-valor en **memoria RAM** usado como caché de lecturas (*Cache-Aside* con TTL) y almacén centralizado de contadores para el *Rate Limit*. |
| **Prisma ORM (`v6`)** | Conecta Node.js con PostgreSQL de forma segura y tipada (*Database-First*), evitando SQL crudo e inyecciones SQL. |
| **Zod** | Valida y normaliza (`trim`, `toLowerCase`, `toUpperCase`) los `body`, `params` y `query` antes de tocar la BD. |
| **Bcrypt** | Encripta (*hashea*) las contraseñas con 10 rondas de *salt* para nunca guardar claves en texto plano. |
| **JSON Web Token (`jsonwebtoken`)** | Genera credenciales firmadas (`Bearer Token`, validez `8h`) que identifican al usuario y su rol en cada petición. |
| **Express Rate Limit + `rate-limit-redis`** | Protege la API contra ráfagas, spam y ataques de fuerza bruta en dos niveles (general y estricto en `/auth`), respaldado en Redis con *fallback* en memoria. |
| **Nodemailer (SMTP Gmail)** | Envía correos reales en HTML/texto con contraseñas temporales dentro de una transacción Prisma cuando un usuario olvida su clave. |
| **Helmet, CORS y Morgan** | Cabeceras de seguridad HTTP (`helmet`), permisos de conexión para frontend/móvil (`cors`) y registro de peticiones con tiempos de respuesta en consola (`morgan`). |

---

## 2. Arquitectura por Capas: Archivos y Cómo se Conectan

El backend sigue una **Arquitectura por Capas** dentro de `backend/src/`. Ningún archivo hace todo a la vez: cada carpeta tiene una única responsabilidad y le pasa el trabajo a la siguiente capa. El orden real de ejecución en cada petición es:

**`Rate Limit → Rutas → Auth JWT / Roles → Validación Zod → Controller → Service (Caché Redis ↔ Prisma/PostgreSQL)`**

```mermaid
flowchart LR
    Client["Postman / App Móvil"] --> Server["server.js"]
    Server --> RL["middleware/rateLimit.middleware.js<br/>(General /api/v1 + Estricto /auth)"]
    RL -->|"429 si excede"| Client
    RL --> Routes["routes/*.routes.js"]
    Routes --> MW1["middleware/auth.middleware.js<br/>(verifyToken + authorizeRoles)"]
    MW1 --> MW2["middleware/validate.middleware.js<br/>+ schemas/*.schema.js (Zod)"]
    MW2 --> Ctrl["controllers/*.controller.js"]
    Ctrl --> Svc["services/*.service.js"]
    Svc --> Cache["services/cache.service.js<br/>+ config/redis.js (Cache-Aside)"]
    Cache <-->|"Hit / Set / Del"| Redis[("Redis 7<br/>Docker: redis_taller")]
    Svc --> ConfigDB["config/db.js<br/>(Prisma Client)"]
    Svc --> Mailer["config/mailer.js<br/>(Nodemailer SMTP)"]
    ConfigDB --> PG[("PostgreSQL 16<br/>Docker: taller_db")]
    Svc -. "Si ocurre error" .-> ErrMW["middleware/error.middleware.js"]
```

### Mapa completo de archivos del Backend y su función

#### A. Punto de entrada y configuración (`backend/` y `src/config/`)
1. **[package.json](file:///home/laplace/taller_db/backend/package.json)**: Define `"type": "module"` (ES Modules nativos), dependencias (`@prisma/client`, `redis`, `express-rate-limit`, `rate-limit-redis`, `bcrypt`, `jsonwebtoken`, `nodemailer`, `zod`, etc.) y scripts (`npm run dev`, `npm run prisma:validate`, `npm run prisma:generate`, `npm run prisma:studio`).
2. **[.env](file:///home/laplace/taller_db/backend/.env)** y **[.env.example](file:///home/laplace/taller_db/backend/.env.example)**: Guardan variables sensibles y configurables fuera del código fuente (`PORT`, `DATABASE_URL`, `JWT_SECRET`, `SMTP_*`, `REDIS_URL`, `REDIS_TTL_SECONDS`, `RATE_LIMIT_WINDOW_MS`, `RATE_LIMIT_MAX`, `AUTH_RATE_LIMIT_WINDOW_MS`, `AUTH_RATE_LIMIT_MAX`). `.env` está ignorado en `.gitignore`.
3. **[server.js](file:///home/laplace/taller_db/backend/src/server.js)**: Puerta principal del backend:
   - Valida al arrancar que `JWT_SECRET` esté definido (si falta, detiene el arranque por seguridad).
   - Conecta PostgreSQL (`testConnection()`) y Redis (`connectRedis()`). Si Redis conecta, llama a `refreshRateLimiters()` para enlazar ambos limitadores a `RedisStore`.
   - Registra middlewares globales (`helmet`, `cors`, `morgan`, `express.json`, `apiRateLimiter` sobre `/api/v1`).
   - Monta las **5 familias de rutas**: `/api/v1/health`, `/api/v1/auth`, `/api/v1/users`, `/api/v1/catalog` y `/api/v1/vehicles`.
   - Maneja rutas inexistentes (`404`), conecta `errorHandler` al final y cierra Redis limpiamente ante `SIGINT`/`SIGTERM`.
4. **[db.js](file:///home/laplace/taller_db/backend/src/config/db.js)**: Instancia un único cliente de Prisma (`PrismaClient`) usando el patrón **Singleton** (`globalThis.prisma`) para no saturar PostgreSQL en recargas con `nodemon`.
5. **[redis.js](file:///home/laplace/taller_db/backend/src/config/redis.js)**: Cliente singleton `redisClient` (`redis@5`) con reconexión progresiva controlada, `isRedisReady()`, `connectRedis()` y `disconnectRedis()`. Implementa **fallback automático**: si Redis está apagado o falla, registra una advertencia sin tumbar Express.
6. **[mailer.js](file:///home/laplace/taller_db/backend/src/config/mailer.js)**: Configura el transporte SMTP con Gmail (`smtp.gmail.com`, puerto `465` SSL), sanitiza HTML (previniendo XSS en correos), construye el correo de recuperación y maneja errores de envío (`502`/`503`).

#### B. Rutas (`src/routes/`) — *"El directorio de URLs"*
1. **[health.routes.js](file:///home/laplace/taller_db/backend/src/routes/health.routes.js)**: `GET /api/v1/health` — verifica que el servidor Express responde (`200 OK`).
2. **[auth.routes.js](file:///home/laplace/taller_db/backend/src/routes/auth.routes.js)**: Aplica `authRateLimiter` (límite estricto) a `/register`, `/login`, `/forgot-password` y `/logout` (este último protegido con `verifyToken` para revocar el JWT en Redis).
3. **[user.routes.js](file:///home/laplace/taller_db/backend/src/routes/user.routes.js)**:
   - **Autogestión (`/me`, antes de `/:id`):** `GET /me`, `PATCH /me`, `PATCH /me/password` (`verifyToken` + Zod).
   - **Administración (`ADMINISTRATOR`):** `GET /`, `POST /`, `PATCH /:id/state` (`verifyToken` + `authorizeRoles` + Zod).
4. **[catalog.routes.js](file:///home/laplace/taller_db/backend/src/routes/catalog.routes.js)**:
   - **Lecturas (`ADMINISTRATOR` y `MECHANIC`):** `GET /brands`, `GET /models` (`?brand_id=`), `GET /services` (`?active=true|false`).
   - **Gestión (`ADMINISTRATOR`):** `POST /brands`, `POST /models`, `POST /services`, `PATCH /services/:id`.
5. **[vehicle.routes.js](file:///home/laplace/taller_db/backend/src/routes/vehicle.routes.js)**:
   - **Gestión del taller (`ADMINISTRATOR` y `MECHANIC`):** `GET /`, `GET /:plate`, `POST /`, `PATCH /:plate`, todos protegidos con `verifyToken`, `authorizeRoles` y `validate(...)`.

#### C. Middlewares (`src/middleware/`) y Esquemas (`src/schemas/`) — *"Los filtros de seguridad"*
1. **[rateLimit.middleware.js](file:///home/laplace/taller_db/backend/src/middleware/rateLimit.middleware.js)**:
   - **Nivel Global (`apiRateLimiter` en `/api/v1`):** `100` peticiones/minuto (`60000 ms`) por IP.
   - **Nivel Auth (`authRateLimiter` en `/api/v1/auth`):** `10` intentos cada `15` minutos (`900000 ms`) por IP para frenar fuerza bruta en login y spam en Nodemailer.
   - **Nivel Lectura (`readRateLimiter` en `GET` de `users`, `catalog` y `vehicles`):** `60` lecturas/minuto (`rl:read:`).
   - **Nivel Escritura (`writeRateLimiter` en `POST`/`PATCH` de `users`, `catalog` y `vehicles`):** `20` escrituras/minuto (`rl:write:`) para evitar spam en PostgreSQL e invalidaciones masivas de caché.
   - Todos respaldados en `RedisStore` cuando Redis está conectado, con `passOnStoreError: true` y *fallback* automático en memoria si Redis no está disponible. Devuelve `429 Too Many Requests` en JSON uniforme.
2. **[auth.middleware.js](file:///home/laplace/taller_db/backend/src/middleware/auth.middleware.js)**:
   - `verifyToken`: Valida `Authorization: Bearer <token>` con `JWT_SECRET` (`401` si falta, `403` si es inválido/expirado) e inyecta `req.user = { id, username, role }`.
   - `authorizeRoles(...allowedRoles)`: Verifica si `req.user.role` está autorizado (`403` en caso contrario).
3. **[validate.middleware.js](file:///home/laplace/taller_db/backend/src/middleware/validate.middleware.js)** + esquemas Zod:
   - **[auth.schema.js](file:///home/laplace/taller_db/backend/src/schemas/auth.schema.js)**: `registerSchema`, `loginSchema`, `forgotPasswordSchema`.
   - **[user.schema.js](file:///home/laplace/taller_db/backend/src/schemas/user.schema.js)**: `updateProfileSchema`, `changePasswordSchema`, `adminCreateUserSchema`, `userIdParamSchema`, `updateUserStateSchema`.
   - **[catalog.schema.js](file:///home/laplace/taller_db/backend/src/schemas/catalog.schema.js)**: `createBrandSchema`, `modelQuerySchema`, `createModelSchema`, `catalogServiceQuerySchema`, `catalogServiceIdParamSchema`, `createCatalogServiceSchema`, `updateCatalogServiceSchema` (alineados con los `ENUM`s `countries` y `vehicle_category`).
   - **[vehicle.schema.js](file:///home/laplace/taller_db/backend/src/schemas/vehicle.schema.js)**: `vehiclePlateParamSchema`, `createVehicleSchema`, `updateVehicleSchema` (normaliza `plate` a mayúsculas y valida rango de `year`).
4. **[error.middleware.js](file:///home/laplace/taller_db/backend/src/middleware/error.middleware.js)**: Captura cualquier `next(error)` devolviendo mensajes limpios para errores controlados (`400`–`503`) y un `500 Internal server error` genérico para fallos inesperados sin filtrar detalles internos de la BD.

#### D. Controladores (`src/controllers/`) — *"Los coordinadores HTTP"*
- **[auth.controller.js](file:///home/laplace/taller_db/backend/src/controllers/auth.controller.js)**, **[user.controller.js](file:///home/laplace/taller_db/backend/src/controllers/user.controller.js)**, **[catalog.controller.js](file:///home/laplace/taller_db/backend/src/controllers/catalog.controller.js)** y **[vehicle.controller.js](file:///home/laplace/taller_db/backend/src/controllers/vehicle.controller.js)**: No consultan la BD ni Redis directamente; delegan al servicio correspondiente y responden con JSON estándar (`200` / `201`).

#### E. Servicios (`src/services/`), Modelos (`src/models/`) y Utilidades (`src/utils/`) — *"El cerebro, caché y acceso a datos"*
1. **[cache.service.js](file:///home/laplace/taller_db/backend/src/services/cache.service.js)**:
   - Implementa el patrón **Cache-Aside** con `getCache`, `setCache` (TTL absoluto configurable, `60s` por defecto), `deleteCache`, `deleteCacheByPattern` (usando `SCAN` no bloqueante compatible con lotes de `redis@5`) y el helper reutilizable **`getOrSetCache(key, fetcher, ttl)`**.
   - Si Redis falla o está apagado, devuelve `null` y deja que `fetcher()` consulte PostgreSQL automáticamente (*fallback*).
2. **[auth.service.js](file:///home/laplace/taller_db/backend/src/services/auth.service.js)**:
   - `registerUser` (rol fijo `CUSTOMER`, `bcrypt`, `P2002` → `409`), `loginUser` (verifica estado `ACTIVE`, `bcrypt.compare`, actualiza `last_access`, firma JWT `8h`) y `recoverPassword` (`prisma.$transaction` atómica con Nodemailer).
   - Los 3 flujos invalidan `cache:users:all` (`deleteCache`) al modificar la tabla `users`.
3. **[user.service.js](file:///home/laplace/taller_db/backend/src/services/user.service.js)**:
   - `getAllUsers` usa `getOrSetCache('cache:users:all', ...)` y excluye siempre `password_hash` con `USER_PUBLIC_SELECT`.
   - `getUserProfile`, `updateUserProfile`, `changeUserPassword`, `createUserByAdmin` y `updateUserState` (impide auto-suspensión) invalidan `cache:users:all` en cada escritura.
4. **[catalog.service.js](file:///home/laplace/taller_db/backend/src/services/catalog.service.js)**:
   - `getAllBrands`, `getAllModels` (con filtro `?brand_id=` sobre caché) y `getAllCatalogServices` (con filtro `?active=` y conversión de `Decimal` a `Number`) usan **Cache-Aside** (`cache:catalog:brands`, `cache:catalog:models`, `cache:catalog:services`).
   - `createBrand`, `createModel`, `createCatalogService` y `updateCatalogService` manejan `P2002`/`P2003`/`P2025` e invalidan su clave correspondiente en Redis.
5. **[vehicle.service.js](file:///home/laplace/taller_db/backend/src/services/vehicle.service.js)**:
   - `getAllVehicles` (`cache:vehicles:all`) y `getVehicleByPlate` (`cache:vehicles:<PLATE>`, búsqueda insensible a mayúsculas).
   - `createVehicle` y `updateVehicle` invalidan tanto la lista global como la clave individual de la placa.
6. **[user.model.js](file:///home/laplace/taller_db/backend/src/models/user.model.js)** y **[password.util.js](file:///home/laplace/taller_db/backend/src/utils/password.util.js)**: Constantes sincronizadas con SQL (`ROLES`, `USER_STATES`, `PERMISSIONS`) y generador criptográfico (`crypto.randomInt` + Fisher-Yates) de contraseñas temporales.

---

## 3. Base de Datos y Redis: Dónde Están, Cómo se Ven y Qué Tablas Usa Hoy la API

### ¿Dónde están alojados PostgreSQL y Redis?
1. **Entorno Local ([docker-compose.yml](file:///home/laplace/taller_db/docker-compose.yml)):**
   - **`postgres_taller` (`postgres:16`):** puerto `5432`, base de datos `taller_db`, volumen persistente `taller_pgdata` y *healthcheck* con `pg_isready`. Monta `./SQL` en `/docker-entrypoint-initdb.d:ro` para ejecutar automáticamente al crearse:
     1. **[01DataTypes.sql](file:///home/laplace/taller_db/SQL/01DataTypes.sql)** → **9 tipos `ENUM`**.
     2. **[02Tables.sql](file:///home/laplace/taller_db/SQL/02Tables.sql)** → **13 tablas relacionales** con `UNIQUE`, `CHECK`, llaves foráneas y **8 índices**.
     3. **[03Insert's.sql](file:///home/laplace/taller_db/SQL/03Insert's.sql)** → Datos semilla realistas (3 roles, 21 usuarios, 8 marcas, 9 modelos, 8 vehículos, 9 servicios de catálogo, 7 órdenes, historiales, presupuestos, repuestos y notificaciones).
   - **`redis_taller` (`redis:7-alpine`):** contenedor independiente en el puerto `6379`, volumen `taller_redisdata:/data`, `restart: unless-stopped` y *healthcheck* `redis-cli ping`. Al vivir en su propio contenedor, sobrevive reinicios de Node.js y permite compartir caché y contadores de *Rate Limit* si el backend escala a varias instancias.
2. **Preparado para Nube (Supabase / Redis gestionado):** solo se cambian `DATABASE_URL` y `REDIS_URL` en `backend/.env` sin modificar código.

### ¿Dónde se pueden ver los datos durante la defensa?
1. **Prisma Studio:** `cd backend && npm run prisma:studio` → `http://localhost:5555` (visual e interactivo sobre las 13 tablas).
2. **pgAdmin 4 / Extensión PostgreSQL en VS Code:** conectado a `localhost:5432` (`taller_db`).
3. **Redis CLI en Docker:** `docker exec -it redis_taller redis-cli KEYS "*"` y `TTL cache:users:all` para mostrar en vivo las claves guardadas en RAM y su cuenta regresiva de `60s`.

### Estado de las 13 tablas frente a la API actual

> [!IMPORTANT]
> **Respuesta clave si el docente pregunta: *"Veo 13 tablas en la base de datos y en `schema.prisma`, ¿cuáles ya tienen endpoints en Express?"***
>
> **Qué responder:**
> *"Trabajamos con enfoque **Database-First**: diseñamos e implementamos las **13 tablas definitivas normalizadas** desde el principio para asegurar integridad referencial completa y tipado en Prisma. Actualmente la API REST ya opera de extremo a extremo sobre **6 de las 13 tablas** (`role`, `users`, `brand`, `model`, `catalog_service` y `vehicle`), que cubren seguridad/RBAC, catálogos maestros y registro del parque automotor. Las **7 tablas restantes** (`service`, `previous_external_work`, `record_state`, `budget`, `budget_detail`, `parts_list` y `notification`) ya están pobladas en PostgreSQL y modeladas en Prisma, listas para exponer el flujo de órdenes de servicio, presupuestos y alertas en el siguiente sprint."*

* **Activas hoy en la API (6 tablas):**
  * **Seguridad y Accesos:** `role`, `users`.
  * **Catálogos Maestros y Parque Automotor (normalizado en 4FN):** `brand` → `model` → `vehicle` + `catalog_service`.
* **Modeladas y listas para el próximo sprint (7 tablas):**
  * **Operación del Taller:** `service`, `previous_external_work`, `record_state`.
  * **Costos, Repuestos y Alertas:** `budget`, `budget_detail`, `parts_list`, `notification`.

> [!NOTE]
> **Sobre los 21 usuarios semilla de `03Insert's.sql`:** sus `password_hash` son cadenas simuladas para poblar relaciones SQL, por lo que no permiten login directo con `bcrypt.compare`, pero sirven para demostrar listados (`GET /users`), bloqueos por estado `INACTIVE` en `/forgot-password` y cambios de estado con `PATCH /users/:id/state`. Para hacer login real en vivo se usan usuarios creados por la API (`/auth/register` o `POST /users`).

---

## 4. Pruebas en Postman y Rendimiento Medido (25 Peticiones / 22 Endpoints)

Toda la colección está lista en **[postman_collection.json](file:///home/laplace/taller_db/backend/postman_collection.json)** con las variables `{{base_url}}` (`http://localhost:3000/api/v1`) y `{{jwt_token}}` (capturada automáticamente por el script Post-response de **`POST Login`**).

### Resumen completo de los 22 Endpoints Disponibles

| Módulo | Método y Ruta | Acceso | Caché Redis / Seguridad |
| :--- | :--- | :--- | :--- |
| **Health** | `GET /api/v1/health` | Público | `apiRateLimiter` (`100 req/min`) |
| **Auth** | `POST /api/v1/auth/register` | Público | `authRateLimiter` (`10/15min`), Zod, `CUSTOMER` fijo, invalida `users` |
| **Auth** | `POST /api/v1/auth/login` | Público | `authRateLimiter`, Zod, `bcrypt`, JWT `8h`, invalida `users` |
| **Auth** | `POST /api/v1/auth/forgot-password` | Público | `authRateLimiter`, transacción Prisma + Nodemailer, invalida `users` |
| **Auth** | `POST /api/v1/auth/logout` | Autenticado (`verifyToken`) | `authRateLimiter`, revoca JWT en **lista negra Redis** (`blacklist:jwt:<token>`) con TTL exacto restante |
| **Users** | `GET /api/v1/users/me` | Autenticado | Perfil propio desde `req.user.id` |
| **Users** | `PATCH /api/v1/users/me` | Autenticado | Actualiza perfil + `last_update`, invalida `users` |
| **Users** | `PATCH /api/v1/users/me/password` | Autenticado | Verifica clave actual + actualiza hash, invalida `users` |
| **Users** | `GET /api/v1/users` | `ADMINISTRATOR` | **Cache-Aside** (`cache:users:all`, TTL `60s`), omite `password_hash` |
| **Users** | `POST /api/v1/users` | `ADMINISTRATOR` | Crea Admin/Mechanic/Customer, invalida `users` |
| **Users** | `PATCH /api/v1/users/:id/state` | `ADMINISTRATOR` | Cambia estado (prohíbe auto-bloqueo), invalida `users` |
| **Catalog** | `GET /api/v1/catalog/brands` | `ADMINISTRATOR`, `MECHANIC` | **Cache-Aside** (`cache:catalog:brands`) |
| **Catalog** | `POST /api/v1/catalog/brands` | `ADMINISTRATOR` | Crea marca (`countries`), invalida `brands` |
| **Catalog** | `GET /api/v1/catalog/models` | `ADMINISTRATOR`, `MECHANIC` | **Cache-Aside** (`cache:catalog:models`), filtro `?brand_id=` |
| **Catalog** | `POST /api/v1/catalog/models` | `ADMINISTRATOR` | Crea modelo (`vehicle_category`), invalida `models` |
| **Catalog** | `GET /api/v1/catalog/services` | `ADMINISTRATOR`, `MECHANIC` | **Cache-Aside** (`cache:catalog:services`), filtro `?active=true` |
| **Catalog** | `POST /api/v1/catalog/services` | `ADMINISTRATOR` | Crea servicio de catálogo, invalida `services` |
| **Catalog** | `PATCH /api/v1/catalog/services/:id` | `ADMINISTRATOR` | Edita precio/descripción/activo, invalida `services` |
| **Vehicles** | `GET /api/v1/vehicles` | `ADMINISTRATOR`, `MECHANIC` | **Cache-Aside** (`cache:vehicles:all`) |
| **Vehicles** | `GET /api/v1/vehicles/:plate` | `ADMINISTRATOR`, `MECHANIC` | **Cache-Aside** por placa (`cache:vehicles:<PLATE>`) |
| **Vehicles** | `POST /api/v1/vehicles` | `ADMINISTRATOR`, `MECHANIC` | Registra vehículo (placa mayúscula), invalida caché |
| **Vehicles** | `PATCH /api/v1/vehicles/:plate` | `ADMINISTRATOR`, `MECHANIC` | Edita `model_id`/`year`/`color`, invalida lista e ítem |

### Métricas reales medidas en pruebas de rendimiento (Express + PostgreSQL + Redis)
* **Redis `PING`:** `3.90 ms`.
* **`GET /api/v1/users` (Cache Miss frío en PostgreSQL):** `63.71 ms` en Express (`146.99 ms` total cliente).
* **`GET /api/v1/users` (Cache Hit desde Redis RAM):** **`2.92 – 4.96 ms`** en Express (`7.55 – 11.14 ms` total cliente) — entre **3× y 20× más rápido**.
* **Invalidación tras `POST /auth/register`:** la clave `cache:users:all` se limpia de inmediato y la siguiente lectura trae el dato fresco desde PostgreSQL (`13.53 ms`).
* **Rate Limit estricto en `/auth/login`:** al intento #11 dentro de la ventana, Redis corta la petición en **`3.29 ms`** devolviendo `429 Too Many Requests` antes de llegar al controlador.

### Orden ideal para la Demostración en Vivo (5–7 minutos)
1. **Encender servicios:** `docker compose up -d` (mostrar `postgres_taller` y `redis_taller` en estado `healthy`) → `cd backend && npm run dev` (mostrar logs de conexión a PostgreSQL y Redis) → `npm run prisma:studio` en otra consola.
2. **`GET Health Check`** → `200 OK` (señalar cabeceras `RateLimit-Limit` y `RateLimit-Remaining`).
3. **`POST Register Customer`** → `201 Created` (rol `3` fijo, clave hasheada en Prisma Studio) → repetir para mostrar `409 Conflict` y enviar correo inválido para mostrar `400` de Zod.
4. **RBAC (`POST Login` Cliente vs Admin):** mostrar que con token de `CUSTOMER` tanto `GET /users` como `GET /vehicles` responden `403 Forbidden`, mientras que con token de `ADMINISTRATOR` responden `200 OK`.
5. **Caché Redis en vivo:** ejecutar `GET /users` o `GET /vehicles` dos veces seguidas mostrando la caída del tiempo de respuesta en Postman y `docker exec -it redis_taller redis-cli KEYS "*"`. Luego crear un vehículo (`POST /vehicles`) o servicio de catálogo (`POST /catalog/services`) y volver a consultar `GET` para demostrar que el dato aparece al instante gracias a la invalidación por evento (`DEL`).
6. **Autogestión y Administración:** `PATCH /users/me`, `POST /users` (crear `MECHANIC`) y `PATCH /users/3/state`.
7. **Cierre estrella — `POST Forgot Password`:** mostrar la transacción Prisma + correo HTML real en Gmail + login exitoso con la contraseña temporal recibida. *(Y opcionalmente disparar >10 intentos en `/auth/login` para demostrar el `429 Too Many Requests`).*

---

## 5. Preguntas Frecuentes del Docente ("Respuestas Cortas para lucirse")

1. ***"¿Por qué en `/api/v1/auth/register` no le piden el `role_id` al usuario?"***
   - Por seguridad contra **escalamiento de privilegios**. Al ser un endpoint público, asignar siempre `CUSTOMER` impide que alguien se registre como `ADMINISTRATOR`. Para crear mecánicos o administradores existe `POST /api/v1/users`, exclusivo para un `ADMINISTRATOR` autenticado.

2. ***"¿Qué pasa si falla Gmail justo cuando alguien pide recuperar su contraseña en `/forgot-password`?"***
   - La actualización en BD y el envío con Nodemailer corren dentro de una **transacción de Prisma (`prisma.$transaction`)**. Si `sendMail` falla, PostgreSQL hace *rollback* automático y el usuario conserva su contraseña anterior.

3. ***"¿Por qué separan `verifyToken` y `authorizeRoles` en dos middlewares?"***
   - Porque separan **Autenticación** (*¿quién eres?*) de **Autorización** (*¿qué rol tienes?*). Así reutilizamos `verifyToken` solo en rutas como `/users/me` o `GET /catalog/*`, y lo combinamos con `authorizeRoles` en rutas de taller o administración.

4. ***"¿Qué pasa si un Administrador intenta suspender su propio ID en `PATCH /users/:id/state`?"***
   - `user.service.js` compara el ID objetivo con `req.user.id` del JWT y devuelve `400 Bad Request` para impedir que el sistema quede sin administrador activo.

5. ***"¿Cómo evitan que se filtren contraseñas en las respuestas?"***
   - Doble capa: contraseñas hasheadas con `bcrypt` (10 rondas de *salt*) y proyección explícita `USER_PUBLIC_SELECT` en Prisma que excluye `password_hash` en todas las lecturas y actualizaciones.

6. ***"¿Por qué usan Redis en un contenedor aparte y el patrón Cache-Aside con TTL absoluto?"***
   - Porque en su propio contenedor (`redis_taller`) la caché en RAM sobrevive reinicios de Node.js y es compartida si escalamos a varias instancias. Con **Cache-Aside**, solo cacheamos lo que realmente se consulta, invalidamos (`DEL`) al instante en cada `POST`/`PATCH` desde nuestra API, y el **TTL absoluto de `60s`** garantiza que incluso ante cambios externos en PostgreSQL el dato nunca quede desactualizado más de un minuto.

7. ***"¿Qué ocurre si Redis se cae o se apaga mientras el taller está operando?"***
   - Implementamos **degradación controlada (*fallback*)**: si Redis no responde, `cache.service.js` devuelve `null` y el servicio consulta directamente a PostgreSQL sin errores; y en el *Rate Limit*, `passOnStoreError: true` (o el almacén en memoria si arrancó sin Redis) evita devolver `500` a los usuarios. Además, Docker tiene `restart: unless-stopped` y el cliente Node reintenta reconectarse automáticamente.

8. ***"¿Por qué aplican Rate Limit en dos niveles y por qué va antes de JWT y Caché?"***
   - El nivel general (`100 req/min` en `/api/v1`) protege contra sobrecarga o bucles del cliente, mientras el nivel estricto (`10 intentos / 15 min` en `/api/v1/auth`) frena fuerza bruta en login y spam sobre Nodemailer. Va **antes** de JWT, Zod y BD para rechazar abusos en ~`3 ms` sin gastar CPU en `bcrypt` ni conexiones SQL.
