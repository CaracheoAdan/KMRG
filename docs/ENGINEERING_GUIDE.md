# Manual de Ingeniería del Sistema — KMRG

> **Propósito de este documento**: Referencia técnica exhaustiva de nivel Ingeniería en Sistemas / Arquitectura de Software que explica **cómo está construido KMRG de punta a punta**, qué librerías y herramientas se usan, **dónde** se usan, **por qué** se eligieron, cómo fluyen los datos (offline-first, tiempo real, notificaciones push, autenticación, seguridad RLS y CI/CD) y cómo se prueban todos los módulos.

---

## 1. Visión General de la Arquitectura

KMRG es un sistema móvil **offline-first, multi-pareja y serverless en tiempo real** compuesto por:

1. **Cliente móvil multiplataforma (`/mobile-app`)**: React Native `0.88` + Expo SDK `~58` + React `19.3` + TypeScript `6.0` (`strict: true`). Funciona en Android, iOS y Web, e incluye widgets nativos de pantalla de inicio en Android.
2. **Backend Serverless (`/supabase`)**: PostgreSQL con **Row Level Security (RLS)**, **PostgREST** (API REST automática), **Supabase Auth** (PKCE + OTP), **Supabase Realtime** (WebSockets: `postgres_changes`, `broadcast`, `presence`), **Supabase Storage** (bucket `kmrg-media`), **Edge Functions en Deno** (`daily-push`), **`pg_cron`** (tareas programadas) y **`pg_net`** (llamadas HTTP asíncronas desde triggers PostgreSQL).
3. **Automatización DevOps (`/.github/workflows`)**: Integración Continua (typecheck, auditoría de íconos, unicidad de migraciones SQL y 47 tests), despliegue continuo de Edge Functions, compilaciones/OTA con **Expo EAS** y respaldos semanales cifrados de PostgreSQL.

```mermaid
flowchart TB
    subgraph Mobile["Cliente Móvil (React Native + Expo + TypeScript)"]
        UI["Pantallas & Modales (5 Tabs + 16 Features + 8 Juegos)"]
        Ctx["Contextos (Profile, Theme, CoupleFeatures, AppLockGate)"]
        Sync["Capa Offline-First (CoupleSyncService, SyncOutbox, featureStore, KeyedAsyncMutex)"]
        RT["RealtimeHub + Canales de Juegos (WebSockets aislados por couple_id)"]
        Local[("AsyncStorage + Cachés Locales + Widgets Android")]
        UI --> Ctx --> Sync
        Sync <--> Local
        RT <--> UI
    end

    subgraph Supabase["Supabase (Backend Serverless)"]
        Auth["Supabase Auth (Email + OTP + PKCE)"]
        PG[("PostgreSQL + RLS multi-pareja (couple_id)")]
        Storage[("Storage Bucket: kmrg-media")]
        Trg["Triggers pg_net (notify_partner_instant_push)"]
        Cron["pg_cron (7:00 AM CDMX / poda diaria)"]
        Edge["Edge Function Deno: daily-push"]
        PG --> Trg
        Cron --> Edge
        Edge <--> PG
    end

    subgraph External["Servicios Externos"]
        ExpoPush["Expo Push API (FCM / APNs)"]
        Catalog["TMDB / IMDb / iTunes / TVMaze / Spotify & YouTube oEmbed / Photon & Nominatim"]
    end

    Mobile <-->|"HTTPS / JWT (PostgREST)"| PG
    Mobile <-->|"HTTPS (PKCE)"| Auth
    Mobile <-->|"WSS (couple_id)"| PG
    Mobile <-->|"HTTPS (Media)"| Storage
    Mobile -->|"HTTPS (AbortController)"| Catalog
    Trg -->|"pg_net HTTP POST"| ExpoPush
    Edge -->|"HTTP POST (chunks 100)"| ExpoPush
    ExpoPush -->|"Push Notification"| Mobile
```

---

## 2. Estructura del Monorepo

KMRG utiliza **npm workspaces** definido en [package.json](file:///C:/Users/javier/Documents/KMRG/package.json):

| Ruta | Responsabilidad |
| :--- | :--- |
| `mobile-app/App.tsx` | Punto de entrada raíz: carga de fuentes, `RootErrorBoundary`, cadena de Providers (`Profile`, `Theme`, `CoupleFeatures`, `CustomAlert`, `AppLockGate`), `NavigationContainer`, deep links (`kmrg://`), notificaciones y sincronización escalonada al arranque. |
| `mobile-app/src/config/supabase.ts` | Instancia única tipada (`SupabaseClient`) con `flowType: 'pkce'`, persistencia en `AsyncStorage` y auto-refresh de JWT. |
| `mobile-app/src/contexts/` | Estado global reactivo: `ProfileContext` (sesión, perfiles, logout atómico), `ThemeContext` (paleta dinámica, modo oscuro, persistencia), `CoupleFeaturesContext` (pila real de modales de features). |
| `mobile-app/src/navigation/` | `TabNavigator.tsx` (5 pestañas) + `GlassTabBar.tsx` (barra inferior translúcida con indicadores reactivos de carta sin leer y turno en juegos). |
| `mobile-app/src/screens/` | 6 pantallas principales: `WelcomeAuthScreen`, `TodayScreen`, `MoviesScreen`, `WriteScreen`, `GamesScreen`, `MemoriesScreen`. |
| `mobile-app/src/components/` | UI modular: `ui/` (Design System: `Kit`, `Icon`, `BottomSheet`, `GlassSurface`, `Chip`, `ScreenHeader`, `Celebration`, `NumberTicker`), `features/` (16 modales + `AppLockGate`), `games/` (8 arenas + 8 motores puros desacoplados), `today/`, `movies/`, `memories/`. |
| `mobile-app/src/services/` | Capa de datos y negocio: `SupabaseAuthService`, `SupabaseService`, `SupabaseMediaService`, `CoupleSyncService`, `SyncOutboxService`, `RealtimeHub`, `StorageService`, `NotificationService`, `BookExportService`, `WidgetSyncService`, `movieCatalogService`, `gameSoundService`, `sync/*` (mergers puros + cifrado de manos) y `feature/*` (23 servicios V2). |
| `mobile-app/src/utils/` | `asyncMutex.ts` (`KeyedAsyncMutex` contra condiciones de carrera en `AsyncStorage`) y `haptics.ts` (retroalimentación háptica segura en nativo/web). |
| `mobile-app/src/widgets/` | Widgets nativos de Android (`KmrgCoupleWidget`, `KmrgMiniWidget`, `widgetTaskHandler`). |
| `mobile-app/tests/` | Suite de 47 pruebas automatizadas con `node --test` y mocks en memoria (`setup-mocks.cjs`). |
| `supabase/migrations/` | 11 migraciones SQL versionadas (esquema, V2, `pg_cron`, triggers `pg_net`, índices, pairing, multi-pareja y endurecimiento RLS). |
| `supabase/functions/daily-push/` | Edge Function en Deno para notificaciones programadas a las 7:00 AM CDMX. |
| `supabase/templates/` | Plantillas SQL opcionales de ejecución manual. |
| `scripts/` | `patch-expo-notifications.js` (parche idempotente `postinstall` para Expo Go en Android). |
| `.github/workflows/` | `ci.yml`, `supabase-functions.yml`, `eas-build.yml`, `db-backup.yml`. |

---

## 3. Inventario Completo de Librerías y Herramientas (Qué, Dónde y Por Qué)

### 3.1. Core, Navegación y Backend
| Librería | Versión | Dónde se usa | Por qué se eligió |
| :--- | :--- | :--- | :--- |
| `react` / `react-native` / `expo` | `19.3.0` / `0.88.0` / `~58` | Toda `mobile-app/` | Base multiplataforma (Android, iOS, Web) con ciclo de vida gestionado por Expo, OTA Updates y acceso uniforme a APIs nativas. |
| `typescript` | `~6.0.3` | Todo el repo (`strict: true`) | Seguridad de tipos en tiempo de compilación; evita errores de contratos entre estado local, servicios y BD. |
| `@supabase/supabase-js` | `^2.118.0` | `config/supabase.ts`, `services/*`, `RealtimeHub.ts` | Cliente oficial unificado para PostgREST (SQL vía HTTPS), GoTrue (Auth PKCE/OTP), Storage y Realtime (WebSockets). |
| `@react-navigation/native` & `bottom-tabs` | `^7.0` / `^7.2` | `App.tsx`, `TabNavigator.tsx`, `GlassTabBar.tsx` | Navegación declarativa con deep linking (`kmrg://`), `freezeOnBlur` (rendimiento) y soporte de tipado estricto (`RootTabParamList`). |
| `@react-native-async-storage/async-storage` | `^2.1.2` | `StorageService`, `CoupleSyncService`, `SyncOutboxService`, `featureStore`, `WidgetSyncService`, `supabase.ts` | Almacenamiento clave-valor persistente asíncrono que habilita el patrón **offline-first** (lectura instantánea al abrir la app sin esperar red). |

### 3.2. UI, Animaciones, Tipografía e Íconos
| Librería | Dónde se usa | Por qué se eligió |
| :--- | :--- | :--- |
| `lucide-react-native` + `@expo/vector-icons` | `src/components/ui/Icon.tsx` | Wrapper unificado `<Ionicons>` mapeado a un catálogo auditado (`ICON_MAP`) sobre Lucide/Ionicons; verificado automáticamente por `scripts/verify-icons.js` para garantizar 0 íconos rotos en runtime. |
| `@expo-google-fonts/fraunces` & `inter` + `expo-font` | `App.tsx`, `theme/designSystem.ts` | Tipografía editorial (serif Fraunces para títulos/cartas, sans Inter para lectura UI) empaquetada localmente para render consistente offline. |
| `react-native-reanimated` & `react-native-worklets` | `Kit.tsx`, `GlassTabBar.tsx`, `BottomSheet.tsx`, juegos | Animaciones a 60–120 FPS ejecutadas en el UI thread nativo sin bloquear el hilo JS. |
| `react-native-gesture-handler` | `App.tsx` (`GestureHandlerRootView`), `BottomSheet.tsx`, juegos | Gestos nativos fluidos (arrastre, swipe, dibujo en canvas). |
| `expo-blur` & `expo-linear-gradient` | `GlassSurface.tsx`, `GlassTabBar.tsx`, `ThemeBackdrop.tsx`, `WelcomeAuthScreen.tsx` | Efectos glassmorphism y fondos degradados dinámicos según el tema elegido por la pareja. |
| `react-native-svg` | `DrawGuessCanvas.tsx`, `NapkinDoodleModal.tsx`, `MoodMascot.tsx`, `PochitoBear.tsx`, juegos | Render vectorial nítido para trazos de dibujo en tiempo real, ilustraciones de la mascota Pochito y sprites de juegos. |
| `react-native-safe-area-context` & `react-native-screens` | `App.tsx`, todas las pantallas | Respeta notches/islas dinámicas/barras de navegación del sistema y optimiza memoria de pantallas nativas. |
| `react-native-calendars` | `PhotoCalendar.tsx`, `DatePickerModal.tsx`, `CoupleEventsModal.tsx` | Calendario interactivo para citas, cartas programadas y fotos por fecha. |

### 3.3. Capacidades Nativas del Dispositivo
| Librería | Dónde se usa | Por qué se eligió |
| :--- | :--- | :--- |
| `expo-notifications` | `App.tsx`, `NotificationService.ts`, `ProfileContext.tsx`, `featureReminders.ts` | Registro de Expo Push Tokens (FCM/APNs), canales Android (`partner-activity`), recordatorios locales diarios y manejo de deep links al tocar una notificación. |
| `expo-local-authentication` | `appLockService.ts`, `AppLockGate.tsx` | Autenticación nativa por Face ID, Touch ID, huella o PIN del dispositivo para proteger el acceso local a la app. |
| `expo-image-picker` | `MemoriesScreen`, `WriteScreen`, `ProfileSettingsModal`, `SpecialPlacesMap` | Selección/captura de fotos con compresión antes de subirlas a `kmrg-media`. |
| `expo-file-system` | `SupabaseMediaService.ts`, `backupService.ts`, `BookExportService.ts`, `LoveBookModal.tsx` | Lectura en Base64 para subida multimedia, validación de tamaño (≤10 MB / ≤15 MB), y escritura/limpieza de temporales al exportar respaldos o PDFs. |
| `expo-document-picker` | `backupService.ts` | Selección de archivos `.json` (en claro o cifrados `KMRG_ENC_V1`) para restaurar respaldos. |
| `expo-print` & `expo-sharing` | `BookExportService.ts`, `backupService.ts`, `LoveBookModal.tsx` | Generación de PDF imprimible (Libro de Amor A4 desde HTML sanitizado con CSP) y compartición nativa del archivo generado. |
| `react-native-view-shot` | `LoveBookModal.tsx` | Captura de la vista nativa del collage de fotos como PNG de alta resolución. |
| `expo-audio` & `expo-haptics` | `gameSoundService.ts`, `utils/haptics.ts` | Efectos de sonido precargados (`.wav` en `assets/sounds/`) y vibración táctil en botones y jugadas. |
| `react-native-android-widget` | `src/widgets/*`, `WidgetSyncService.ts`, `app.json` | Widgets nativos en el launcher de Android (`KmrgCoupleWidget` y `KmrgMiniWidget`) con `clickAction="OPEN_URI"` hacia `kmrg://feature/...`. |
| `expo-build-properties` | `app.json` | Activa ProGuard/R8 (`enableMinifyInReleaseBuilds: true`) y reglas `extraProguardRules` para WorkManager, Room y AndroidSVG en builds release de Android. |

### 3.4. Infraestructura Backend y DevOps
- **PostgreSQL 15+ (Supabase)**: Base relacional con UUIDv4, `JSONB`, RLS, `pgcrypto` (`gen_random_bytes`), `pg_cron` y `pg_net`.
- **Deno Runtime (Supabase Edge Functions)**: Ejecuta `daily-push` con Web Crypto API nativa (`crypto.subtle.digest('SHA-256')`) y `AbortSignal.timeout`.
- **Node.js 22 Test Runner (`node --test`)**: Ejecuta los 47 tests sin dependencias pesadas (como Jest/Babel), compilando TypeScript al vuelo mediante `tests/setup-mocks.cjs`.
- **GitHub Actions + Supabase CLI (`v2.20.1`) + Expo EAS CLI**: Automatización de CI, despliegue de Edge Functions, OTA/APK y backups cifrados con `pg_dump | gzip | openssl enc -aes-256-cbc -pbkdf2 -iter 600000`.

---

## 4. Modelo de Datos y Estrategia Multi-Pareja

KMRG pasó de un esquema de pareja única a un modelo **multi-tenant aislado por `couple_id`** sin perder datos históricos:

### 4.1. Tablas del Sistema
1. **Identidad y Vínculo**:
   - `couple_links`: PK `id (UUID)`, `invite_code (UNIQUE)`, `javier_user_id`, `karla_user_id`, `status ('pending' | 'connected')`. Restricciones `CHECK (javier_user_id <> karla_user_id)` e índices `UNIQUE` parciales para que un usuario solo pertenezca a una pareja.
   - `pairing_attempts`: Rate-limiting por `user_id` (bloqueo de 15 min tras 5 códigos inválidos).
2. **Core (Sincronización y Contenido)**:
   - `couple_states`: PK compuesta `(couple_id, state_key)`. Almacena en **una sola fila JSONB por módulo** (≤ 512 KB) los 4 estados maestros: `sync_home_state`, `sync_movies_state`, `sync_games_state`, `sync_places_state`. Evita miles de filas duplicadas y reduce drásticamente el egress.
   - `interactions`: Eventos puntuales (`thinking_of_you`) y fallback histórico de sincronización, podado diariamente por `prune_kmrg_interactions()` particionado por `(couple_id, type)`.
   - `messages`: Cartas y cápsulas del tiempo con `scheduled_date (DATE)` y `is_read`.
   - `milestones`: Álbum fotográfico de recuerdos.
   - `push_tokens`: PK compuesta `(couple_id, profile)` con trigger `trg_deduplicate_device_push_token` que evita que un teléfono reciba notificaciones de una cuenta anterior.
   - `push_log`: Tabla de idempotencia por `dedup_key` (cerrada a clientes vía RLS).
3. **11 Tablas Relacionales V2 (`featureStore.ts`)**:
   - `daily_answers` (`UNIQUE (couple_id, question_date, profile)`), `quiz_questions`, `quiz_attempts` (`UNIQUE (couple_id, question_id, profile)`), `gratitude_entries` (`UNIQUE (couple_id, entry_date, profile)`), `couple_events`, `important_dates`, `savings_goals`, `savings_contributions` (con `ON DELETE CASCADE` y trigger atómico `trg_sync_savings_goal_completion`), `love_coupons`, `first_times`, `shared_doodles`.

### 4.2. Cómo funciona el Aislamiento RLS
Todas las tablas de datos tienen `couple_id UUID NOT NULL DEFAULT public.current_couple_id()` y políticas `TO authenticated`:
- `public.current_couple_id()` lee `auth.uid()` del JWT validado por PostgREST y devuelve el `couple_links.id` del usuario.
- `public.current_couple_role()` devuelve `'Javier'` o `'Karla'` según el slot que ocupa `auth.uid()` en `couple_links`.
- Ningún cliente puede leer, insertar, modificar ni borrar filas de otro `couple_id`.
- En `messages`, una carta con `scheduled_date > HOY (CDMX)` **solo es visible para su remitente** a nivel PostgreSQL (incluyendo PostgREST y Realtime), y el trigger `BEFORE UPDATE` impide que el destinatario modifique nada distinto de `is_read`.

---

## 5. Flujos Críticos de Ingeniería

### 5.1. Autenticación, Emparejamiento y Cierre de Sesión
1. **Registro / Login**: `WelcomeAuthScreen` autentica con `supabase.auth.signUp` / `signInWithPassword` usando **PKCE** (`flowType: 'pkce'`). La verificación acepta código OTP de 6 dígitos o enlace `kmrg://auth-callback?code=...` validado estrictamente por protocolo/host (`isValidAuthCallbackUrl`) e intercambiado con `exchangeCodeForSession(code)` (inmune a Login CSRF / Session Fixation).
2. **Emparejamiento (`couple_links`)**:
   - Usuario A llama RPC `create_couple_invite(role)` → genera código `KMRG-XXXXXXXX` con `gen_random_bytes(8)`.
   - Usuario B llama RPC `join_couple_with_code(code, role)` → verifica rate-limit en `pairing_attempts`, bloquea la fila con `SELECT ... FOR UPDATE`, comprueba que no pertenezca a otra pareja y actualiza atómicamente el slot `IS NULL`.
3. **Logout Atómico (`ProfileContext.logout`)**:
   - Orden crítico: (1) borra el push token de BD mientras el JWT aún es válido → (2) cierra `RealtimeHub` y ejecuta `supabase.auth.signOut()` → (3) cancela notificaciones locales → (4) purga todas las cachés y colas offline `@kmrg*` de `AsyncStorage` (conservando solo ajustes de bloqueo) → (5) limpia cachés en memoria y resetea el Widget de Android. Esto elimina cualquier posibilidad de contaminación cruzada si otra cuenta inicia sesión en el mismo teléfono.

### 5.2. Arquitectura Offline-First, Concurrencia y Resolución de Conflictos
KMRG opera bajo el principio **Local-First + Reconciliación Determinista**:

```mermaid
sequenceDiagram
    participant UI as Pantalla / Contexto
    participant Mutex as KeyedAsyncMutex
    participant Local as AsyncStorage
    participant Outbox as SyncOutbox / featureStore
    participant DB as Supabase (couple_states / Tablas V2)

    UI->>Mutex: Solicita mutación (por clave)
    Mutex->>Local: Lee estado actual + fusiona (merger puro)
    Mutex->>Local: Guarda optimista (UI responde en <10ms)
    Mutex-->>UI: Notifica suscriptores reactivos
    UI->>DB: UPSERT (couple_id, state_key / onConflict compuesto)
    alt Sin conexión o error transitorio
        DB-->>Outbox: Encola mutación con revision / opId
        Note over Outbox: Al reconectar / volver a foreground:<br/>1) Lee remoto actual<br/>2) Fusiona merge*(remoto, encolado)<br/>3) Reintenta UPSERT y limpia solo opId/revision resueltos
    else Error permanente (22xxx / 23xxx / 42P10)
        DB-->>Outbox: Descarta operación para evitar bucle infinito
    end
```

- **Protección contra Race Conditions (`KeyedAsyncMutex`)**: `src/utils/asyncMutex.ts` encadena promesas por clave de almacenamiento en `SyncOutboxService`, `WidgetSyncService` y `featureStore`, evitando *lost updates* cuando múltiples escrituras o respuestas HTTP coinciden en el mismo milisegundo.
- **Mergers Puros (`src/services/sync/`)**: `homeMerge.ts`, `moviesMerge.ts`, `placesMerge.ts` y `mergeGamesStates` son funciones puras deterministas que combinan estados de ambos teléfonos usando timestamps por campo, versiones y listas `deletedIds` explícitas para evitar que elementos borrados revivan.
- **Reconciliación en `featureStore.ts`**: Al traer datos frescos del servidor (`!opts.eq`), reemplaza la caché local conservando únicamente filas con `upsert` aún pendiente en la cola offline, evitando la resurrección de registros borrados por la pareja.

### 5.3. Tiempo Real (Supabase Realtime)
- **`RealtimeHub.ts`**: Mantiene **una sola conexión WebSocket multiplexada** por pareja (`kmrg-realtime-hub:${coupleId}`) con filtros `couple_id=eq.${coupleId}` sobre `interactions`, `couple_states`, `messages`, `milestones` y `shared_doodles`, con reconexión exponencial (*exponential backoff* hasta 30s).
- **Juegos en vivo**: `GamesScreen` abre un canal efímero `kmrg-games-sync:${coupleId}` únicamente para **Presence** (saber si tu pareja está en línea y en qué juego) y **Broadcast** de baja latencia; `DrawGuessArena` usa `kmrg-drawguess-live-v3:${coupleId}` para transmitir trazos de dibujo en tiempo real. Todos descartan mensajes de otros `coupleId`.

### 5.4. Notificaciones Push (Instantáneas + Programadas 7:00 AM)
1. **Instantáneas (event-driven)**: Triggers `AFTER INSERT` en PostgreSQL (`interactions`, `messages`, `milestones`, `shared_doodles`) ejecutan `notify_partner_instant_push()`, que busca el token en `push_tokens` para `(NEW.couple_id, recipient_profile)` y dispara `net.http_post` a Expo Push API. Si es una carta del día de hoy, registra `daily_letter:<id>:<fecha>` en `push_log` para evitar duplicados a las 7 AM.
2. **Programadas (cron)**: `pg_cron` invoca diariamente a las 13:00 UTC (7:00 AM CDMX) la Edge Function `daily-push` autenticada en tiempo constante (SHA-256). La función pagina todas las tablas, reclama idempotencia atómicamente en `push_log` antes de llamar a Expo en chunks de 100 con timeout de 10s, y limpia automáticamente tokens `DeviceNotRegistered`.

### 5.5. Seguridad en Cliente, Respaldos y Exportación
- **Bloqueo biométrico (`AppLockGate.tsx`)**: Renderizado en un `<Modal>` nativo sin montar `children` mientras está bloqueado + cortina de privacidad en el app switcher + periodo de gracia configurable.
- **Respaldos cifrados (`KMRG_ENC_V1`)**: PBKDF2-HMAC-SHA256 (10,000 iteraciones, 64B derivados: 32B cifrado + 32B MAC) + flujo CTR basado en HMAC-SHA256 + Encrypt-then-MAC con comparación en tiempo constante (`backupCrypto.ts`). Al restaurar (`backupService.ts`), se aplica límite de 15 MB, exclusión de claves sensibles/outboxes, protección contra *prototype pollution* (`Object.create(null)`) y borrado de archivos temporales.
- **Libro de Amor PDF (`BookExportService.ts`)**: Escapa todo texto HTML, valida colores hexadecimales (`/^#[0-9a-fA-F]{3,8}$/`), restringe `<img>` a `https://` o `data:image/...`, inyecta cabecera `Content-Security-Policy` y filtra cartas futuras (`scheduled_date <= HOY`).
- **Multimedia (`SupabaseMediaService.ts`)**: Sube bajo `<coupleId>/<folder>/<timestamp>-<random>.jpg` con `upsert: false` y límite de 10 MB, alineado con las políticas RLS de `storage.objects`.
- **Servicios externos**: `songPreviewService.ts` valida protocolo `https:` y `hostname` exacto con `AbortController` (6s); `movieCatalogService.ts` consulta solo APIs HTTPS JSON (TMDB, IMDb v3 en nativo, iTunes MX, TVMaze) con `AbortController` y sin inyección `<script>` JSONP.

### 5.6. Motores de Juegos (Arquitectura de Lógica Pura)
Los 8 juegos (`TicTacToe`, `Sudoku`, `Chess`, `Hangman`, `Battleship`, `DrawGuess`, `Domino`, `Uno`) separan estrictamente:
- **Motor puro** (`*Logic.ts`): funciones sin efectos secundarios de React ni red (reglas, validación de movimientos, detección de jaque/victoria, puntuación), 100% cubiertos por tests unitarios.
- **Arena UI** (`*Arena.tsx`): renderizado, animaciones, sonidos (`gameSoundService`) y sincronización vía `GamesScreen`.
- Las manos ocultas de Dominó y UNO se sellan antes de viajar por red mediante `gamesCrypto.ts`.

---

## 6. Puertas de Calidad, Testing y Despliegue

Al ejecutar `npm test` (y automáticamente en `.github/workflows/ci.yml` en cada `push`/`PR`), se corren **4 puertas obligatorias** vía [mobile-app/scripts/run-tests.js](file:///C:/Users/javier/Documents/KMRG/mobile-app/scripts/run-tests.js):
1. **Typecheck App**: `tsc -p tsconfig.json --noEmit` (`strict: true`, 0 errores).
2. **Typecheck Tests & Services**: `tsc -p tsconfig.test.json --noEmit` (incluye servicios de sincronización, motores de juegos, `asyncMutex` y servicios `feature/*`).
3. **Auditoría de Íconos**: `scripts/verify-icons.js` escanea los 154 archivos fuente verificando que cada `<Ionicons name="..." />` exista en `ICON_MAP`.
4. **Suite Automatizada (`node --test`)**: 47 tests en 7 suites cubriendo design system WCAG, motores de juegos, ciclo de vida y concurrencia de los 8 juegos, mergers de Hoy/Cine/Lugares, cifrado `KMRG_ENC_V1`, Outbox concurrente, `KeyedAsyncMutex`, validación de deep links PKCE y seguridad de URLs.
5. **Verificación de Migraciones SQL (en CI)**: Verifica que no existan prefijos numéricos duplicados en `supabase/migrations/`.

---

## 7. Resumen de Decisiones de Diseño (Por Qué Así y No de Otra Forma)

1. **¿Por qué Supabase Serverless en vez de un backend Node/Express tradicional?** Reduce latencia operativa y costo a cero mantenimiento de servidores, ofreciendo PostgreSQL real con RLS declarativo, Auth PKCE, Storage y Realtime WebSockets integrados.
2. **¿Por qué `couple_states` (fila única JSONB) + tablas relacionales V2?** Los estados que cambian en bloque o con alta frecuencia (Home, Juegos, Cine, Lugares) se benefician de un único `UPSERT` atómico en `couple_states` (mínimo egress), mientras que historiales crecientes (cartas, diario de gratitud, alcancía, preguntas, cupones) viven en tablas relacionales indexadas con `couple_id`.
3. **¿Por qué `node --test` + `setup-mocks.cjs` en lugar de Jest?** Ejecuta toda la suite (47 tests + doble `tsc` + auditoría de íconos) en ~30 segundos con cero fricción de configuración de transformadores React Native.
4. **¿Por qué `KeyedAsyncMutex` y Outbox persistente?** En aplicaciones móviles reales la red es intermitente y dos eventos (usuario + Realtime) pueden coincidir; serializar mutaciones por clave y fusionar contra el estado remoto al reconectar evita pérdidas silenciosas de datos.
