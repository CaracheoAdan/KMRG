# ARQUITECTURA Y SEGURIDAD (Fuente de la Verdad)

> **AVISO CRÍTICO**: Este documento representa la **fuente de la verdad** técnica, estructural y de seguridad del proyecto KMRG. DEBE ser consultado y respetado estrictamente antes de generar, modificar o refactorizar cualquier archivo en este repositorio.

---

## 1. Arquitectura del Proyecto

El proyecto está estructurado como un monorepo con dos aplicaciones independientes y tipado estricto en **TypeScript**:

```text
KMRG/
├── backend/          # API REST Node.js + Express + Prisma ORM + PostgreSQL
├── mobile-app/       # App Móvil en React Native + Expo + TypeScript
├── supabase/         # Migraciones SQL y Edge Functions (daily-push)
├── .github/workflows # Integración Continua (typecheck + tests)
├── ARCHITECTURE_AND_SECURITY.md
└── README.md
```

### 1.1. `/backend`
- **Tecnologías**: Node.js, Express, TypeScript (`strict: true`), Prisma ORM, PostgreSQL, Zod, Pino (`pino` + `pino-http`), Vitest + Supertest.
- **Responsabilidad**:
  - Gestión de datos centralizados (mensajes, hitos, interacciones, usuarios administradores).
  - Autenticación y control de accesos mediante JWT en cookie `httpOnly` (`kmrg_session`) más defensa CSRF por cabecera personalizada (`X-Requested-With: kmrg-admin`).
  - Exposición de endpoints REST seguros con validación estricta en Zod.
  - Políticas de CORS diferenciadas, Rate Limiting granular y logs estructurados con redacción de cabeceras sensibles.

### 1.2. `/mobile-app`
- **Tecnologías**: React Native, Expo, TypeScript, Expo Notifications, AsyncStorage.
- **Responsabilidad**:
  - Consumo de API para sincronización de mensajes (`GET /api/mobile/messages/sync`) e hitos (`GET /api/mobile/milestones`) con almacenamiento local en caché.
  - Confirmación de lectura (`POST /api/mobile/messages/:id/read`) con cola persistente offline para reintentos automáticos.
  - Envío de interacciones específicas (`POST /api/mobile/interact`, ej. botón "Pensando en ti").
  - Programación de notificaciones locales en el teléfono basadas en las fechas programadas de los mensajes (`scheduled_date`).

---

## 2. Modelo de Datos, Migraciones y Tipos Seguros

### 2.1. Reglas Generales de Tipado y Base de Datos
- **Llaves Primarias (PK)**: Obligatorio el uso de **UUIDv4** en todas las tablas. Prohibido el uso de enteros autoincrementables para prevenir ataques de enumeración.
- **Fechas**: Almacenamiento obligatorio en formato `TIMESTAMPTZ` o `DATE` en PostgreSQL, y validadas como fechas reales de calendario (`YYYY-MM-DD`) o cadenas ISO 8601 en la API.
- **Validación en Runtime**: Todos los payloads entrantes (`body`, `params`, `query`) son validados mediante esquemas de **Zod** antes de llegar a los controladores.
- **Manejo de Errores Prisma**: Las operaciones `update` y `delete` se ejecutan en una sola consulta a la base de datos y traducen el código `P2025` (*record not found*) a HTTP `404` mediante un helper compartido (`handlePrismaError`).
- **Migraciones Versionadas**: Los cambios de esquema se versionan en `backend/prisma/migrations/` y se aplican en producción con `npm run prisma:deploy` (`prisma migrate deploy`).

### 2.2. Esquema Base (PostgreSQL / Prisma)

#### Tabla `messages`
- `id`: UUID (Primary Key, default `uuid()`)
- `content`: TEXT (Contenido del mensaje o carta, 1..5000 caracteres)
- `scheduled_date`: DATE (Fecha asignada para que el mensaje sea visible/desbloqueado)
- `theme_color`: VARCHAR(50) (Color hexadecimal estricto `#RRGGBB`)
- `is_read`: BOOLEAN (default: `false`, indica si el destinatario ya leyó el mensaje)
- `created_at`: TIMESTAMPTZ (default: `now()`)

#### Tabla `milestones`
- `id`: UUID (Primary Key, default `uuid()`)
- `title`: VARCHAR(255) (Título del hito o aniversario)
- `date`: DATE (Fecha del acontecimiento)
- `image_url`: VARCHAR(1024) (URL `http(s)` de la imagen o recurso visual)
- `created_at`: TIMESTAMPTZ (default: `now()`)

#### Tabla `interactions`
- `id`: UUID (Primary Key, default `uuid()`)
- `type`: VARCHAR(100) (Lista blanca: `'thinking_of_you'`, `'heartbeat'`, `'reaction'`)
- `payload`: JSONB (default: `'{}'`, metadatos acotados a máximo 20 claves y 2 KB)
- `created_at`: TIMESTAMPTZ (default: `now()`)

#### Tabla `admin_users`
- `id`: UUID (Primary Key, default `uuid()`)
- `email`: VARCHAR(255) (Unique, normalizado en minúsculas)
- `password_hash`: VARCHAR(255) (Hash con `bcrypt`, factor de costo 12)
- `created_at`: TIMESTAMPTZ (default: `now()`)

---

## 3. Reglas de Seguridad (Obligatorias)

1. **Prevención de Inyección SQL**:
   - Queda estrictamente prohibido concatenar strings en consultas SQL raw.
   - Toda interacción con la base de datos se ejecuta vía Prisma ORM.

2. **Autenticación Admin por Cookie `httpOnly` + Defensa CSRF**:
   - `POST /api/auth/login` emite un JWT firmado con `HS256` (con `iss`, `aud` y `sub` verificados) y lo almacena exclusivamente en la cookie `kmrg_session` con atributos `HttpOnly`, `SameSite=Strict`, `Secure` (en `NODE_ENV=production`), `Path=/api` y `maxAge` acorde a `JWT_EXPIRES_IN`. El cuerpo de la respuesta **nunca** incluye el token JWT.
   - `GET /api/auth/me` permite hidratar la sesión del panel web leyendo la cookie `kmrg_session`, y `POST /api/auth/logout` limpia la cookie.
   - **Defensa CSRF**: Toda petición mutable (métodos distintos de `GET`, `HEAD`, `OPTIONS`) hacia `/api/admin/*`, `/api/auth/logout` y `/api/auth/register` exige la cabecera personalizada `X-Requested-With: kmrg-admin` (si falta o no coincide, responde `403 Forbidden`). Un formulario HTML o petición simple cross-site no puede fijar esta cabecera sin pasar antes por un preflight CORS autorizado.
   - **Requisito Same-Site en Producción**: Debido a que la cookie `kmrg_session` utiliza `SameSite=Strict`, en producción el panel `admin-web` y el `backend` **deben desplegarse bajo el mismo sitio registrable (same-site)** (por ejemplo, `admin.tudominio.com` y `api.tudominio.com`, o bajo el mismo dominio mediante un reverse proxy en `/api`) para que el navegador adjunte la cookie en las peticiones XHR/Fetch con `withCredentials: true`.
   - **Registro de Administradores**: `POST /api/auth/register` nunca es público; exige sesión de un administrador activo, cabecera CSRF y que `ALLOW_ADMIN_REGISTRATION=true` esté habilitado explícitamente. El primer administrador se crea mediante `npm run prisma:seed` usando `SEED_ADMIN_EMAIL` y `SEED_ADMIN_PASSWORD`.

3. **Seguridad y Modelo de Amenazas de la App Móvil**:
   - Rutas móviles expuestas bajo `/api/mobile`:
     - `GET /api/mobile/messages/sync`: sincronización de mensajes.
     - `GET /api/mobile/milestones`: sincronización de hitos ordenados por fecha ascendente.
     - `POST /api/mobile/messages/:id/read`: marca un mensaje como leído (`is_read = true`), con validación de UUID y Rate Limiting de **30 peticiones/minuto por IP**.
     - `POST /api/mobile/interact`: registra una interacción afectiva, con lista blanca de tipos, tamaño de payload acotado y Rate Limiting estricto de **5 peticiones/minuto por IP**.
   - **Limitación inherente de `EXPO_PUBLIC_MOBILE_API_KEY`**: Cualquier variable prefijada con `EXPO_PUBLIC_` se incrusta en el bundle JavaScript del cliente y es **extraíble al descompilar el APK/IPA**. Por lo tanto, la `x-api-key` móvil actúa únicamente como filtro básico anti-ruido/bots casuales y se verifica en tiempo constante (`crypto.timingSafeEqual`). La protección real reside en que los endpoints móviles **no permiten crear, modificar ni eliminar contenido administrativo** (solo lectura, marcado de `is_read=true` e inserción acotada de interacciones) junto con validación estricta de esquemas y Rate Limiting por IP.

4. **Configuración de CORS y Cabeceras**:
   - CORS restringe orígenes verificados a `ADMIN_WEB_URL` (más redes locales en `development`), habilita `credentials: true` y declara `allowedHeaders: ['Content-Type', 'Authorization', 'x-api-key', 'X-Requested-With']`.
   - Se aplica `helmet()` globalmente y límite de tamaño de cuerpo (`100kb`) en los parsers JSON/URL-encoded.

5. **Logs Estructurados y Redacción de Secretos**:
   - El backend utiliza `pino` y `pino-http` asignando un `X-Request-Id` por solicitud y redactando automáticamente `req.headers.authorization`, `req.headers.cookie`, `req.headers["x-api-key"]` y `res.headers["set-cookie"]`.
   - En `NODE_ENV=production`, el servidor aborta el arranque si detecta valores por defecto de desarrollo en `DATABASE_URL`, `JWT_SECRET` o `MOBILE_API_KEY`.

6. **Privacidad de Cartas y Sorpresas (Modelo Multi-Dispositivo vs Dispositivo Único)**:
   - **Regla Fundamental**: Una carta sorpresa o cápsula del tiempo solo debe ser visible en su totalidad por su destinatario una vez que la fecha de apertura programada sea menor o igual a la fecha actual local (`scheduled_date <= HOY`).
   - **Escenario 1: Dos teléfonos independientes (Karlita en su móvil, Javier en el suyo)**:
     - Cada dispositivo ejecuta la app con su perfil activo (`currentProfile`).
     - Al sincronizar con la base de datos (Supabase / API), la consulta filtra a nivel de red con `scheduled_date.lte.HOY,sender.eq.currentProfile`.
     - *Garantía de Privacidad*: El dispositivo de la pareja nunca recibe por la red los paquetes ni el texto de cartas futuras dirigidas a ella antes de su fecha. No pueden extraerse inspeccionando tráfico ni la memoria del dispositivo.
   - **Escenario 2: Un solo teléfono compartido (Alternancia de perfil local)**:
     - Si ambos usuarios comparten el mismo dispositivo físico y alternan entre 'Karla' y 'Javier' en el menú de perfil:
     - `StorageService` (`getTodayMessage`, `getPastMessages` y `getSentMessages`) aplica filtrado estricto en memoria:
       - `getTodayMessage` y `getPastMessages`: Solo cartas con `recipient == currentProfile` y `scheduled_date <= HOY`.
       - `getSentMessages`: Solo cartas con `sender == currentProfile`. Para toda carta con `scheduled_date > HOY`, el contenido se censura automáticamente como `'🔒 Sorpresa sellada 💌'`.
       - `TimeCapsulesWidget`: Bloquea la apertura de cápsulas mientras `unlockDate > HOY`, mostrando únicamente el contador de días restantes y candado cerrado.

---

## 4. Arquitectura Descentralizada en Tiempo Real (Supabase + Expo Mobile App)

Además del backend administrativo tradicional, la app móvil (`mobile-app`) sincroniza estados compartidos en tiempo real directamente contra **Supabase** con soporte offline-first en `AsyncStorage`:

1. **Sincronización de Fila Única (`couple_states`) con Fallback a `interactions`**:
   - Los estados maestros (`kmrg_home_sync_v2`, `kmrg_movies_sync_v2`, `kmrg_games_sync_v2`, `kmrg_places_sync_v1`) utilizan **UPSERT por `state_key`** sobre la tabla `couple_states` definida en `supabase_setup.sql`, evitando la acumulación ilimitada de filas históricas y reduciendo drásticamente el consumo de ancho de banda.
   - `CoupleSyncService` incluye autodetección (`coupleStatesTableAvailable`): si `couple_states` aún no ha sido creada en Supabase, hace fallback transparente a `interactions` y migra automáticamente en cuanto la tabla exista. Todos los listeners de Realtime escuchan ambas tablas.

2. **Presencia en Vivo en Juegos (`kmrg-games-sync` Presence)**:
   - `GamesScreen` utiliza **Supabase Realtime Presence** para publicar `{ profile, activeGame }` sin escrituras en base de datos, mostrando en `GameHeader` si la pareja está conectada en Juegos o dentro de la misma partida (`Aquí` / `En juegos`).

3. **Motores Modulares Puros de Juegos**:
   - La lógica de los 8 juegos está separada en módulos puros independientes de la UI bajo `mobile-app/src/components/games/`:
     - `domino/dominoLogic.ts`, `uno/unoLogic.ts`, `tictactoe/ticTacToeLogic.ts`, `sudoku/sudokuLogic.ts`, `chess/chessLogic.ts`, `hangman/hangmanLogic.ts`, `battleship/battleshipLogic.ts` y `drawGuessWords.ts`.
   - Los manos ocultas en Dominó y UNO se sellan antes de transmitirse mediante `sealHiddenData` / `unsealHiddenData` (clave configurable con `EXPO_PUBLIC_VAULT_KEY`, PIN de acceso configurable con `EXPO_PUBLIC_COUPLE_PIN`).
   - En `TodayScreen`, la sección *"Nuestro estado hoy"* está extraída y memoizada en `TodayMoodsSection.tsx` junto con avatares vectoriales puros (`MoodMascot.tsx`), y los 5 modales + helpers puros están modularizados bajo `mobile-app/src/components/today/` (`PochitoPetModal.tsx`, `TodayLetterModal.tsx`, `MilestoneCelebrationModal.tsx`, `MoodEditorModal.tsx`, `NextEventModal.tsx`, `todayHelpers.ts`).
   - En `MemoriesScreen` y `MoviesScreen`, sus modales de visor/edición/lectura y ruleta/calificación están extraídos y memoizados bajo `mobile-app/src/components/memories/` y `mobile-app/src/components/movies/`.

4. **Puertas de Calidad y Testing Automatizado (`npm --prefix mobile-app test`)**:
   - Ejecuta validación estricta de TypeScript (`tsc --noEmit` sobre `mobile-app` y `tsconfig.test.json`), auditoría automática de nombres de íconos Ionicons (`scripts/verify-icons.js`) y pruebas unitarias/de regresión (`node --test` en `mobile-app/tests/*.test.ts`) tanto localmente como en `.github/workflows/ci.yml` y `.github/workflows/eas-build.yml`.

5. **Resiliencia Offline, Respaldos Cifrados y Autenticación Híbrida**:
   - **Cola Outbox Offline (`SyncOutboxService`)**: Toda escritura fallida hacia `couple_states`/`interactions` se encola en `@kmrg_sync_outbox_v1` (deduplicada por `state_key` con revisión incremental) y se reintenta automáticamente al arrancar o volver al primer plano (`flushCoupleSyncOutbox()`).
   - **Respaldos Cifrados (`backupCrypto.ts`)**: `BackupModal` permite cifrar el respaldo JSON con contraseña mediante `KMRG_ENC_V1` (PBKDF2-HMAC-SHA256 + cifrado de flujo CTR + Encrypt-then-MAC con verificación en tiempo constante), manteniendo compatibilidad hacia atrás con respaldos sin cifrar.
   - **Supabase Auth Híbrido + RLS de Cartas Futuras (`SupabaseAuthService.ts`)**: Activando `EXPO_PUBLIC_ENABLE_SUPABASE_AUTH=true` y aplicando `supabase/migrations/20261123_strict_auth_rls_template.sql` + `supabase/migrations/20261125_rls_future_messages_and_privacy.sql`, `WelcomeAuthScreen` cambia de PIN local a inicio de sesión real con 2 cuentas, bucket privado `kmrg-media` y blindaje en PostgreSQL para que las cartas futuras (`scheduled_date > CURRENT_DATE`) solo puedan ser leídas por su remitente.
   - **Sincronización Modular y Reactiva (`services/sync/`)**: La normalización, fusión y sellado criptográfico están desacoplados en módulos puros (`homeMerge.ts`, `moviesMerge.ts`, `placesMerge.ts`, `gamesCrypto.ts`). La barra de navegación (`TabNavigator`) usa suscripciones reactivas (`subscribeMessagesCache`, `subscribeGamesState`) sin polling periódico.
   - **Design System Unificado (`theme/designSystem.ts`, `components/ui/Kit.tsx`)**: Paleta dinámica con contraste WCAG automático (`getContrastTextColor`), `ThemeContext` y `CoupleFeaturesContext` memoizados, y primitivos reutilizables (`AvatarCircle`, `SurfaceCard`, `SectionHeader`, `PrimaryButton`).
   - **Pila de Navegación de Features y Host Desacoplado (`featureStackLogic.ts`, `FeatureModalHost.tsx`)**: `CoupleFeaturesContext` gestiona una pila real (`featureStack`, `goBackFeature`, `canGoBackFeature`) con soporte para el botón físico Atrás en Android (`BackHandler`), mientras `FeatureModalHost` centraliza los overlays fuera del Provider.
   - **Deep Linking Unificado**: `App.tsx` enruta automáticamente toques en notificaciones Push (`daily_letter`, `important_date`, `couple_event`, `on_this_day`, `game_update`, `movie_update`) y widgets hacia la pestaña o modal correspondiente.



