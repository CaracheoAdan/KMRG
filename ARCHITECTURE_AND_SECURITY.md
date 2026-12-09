# ARQUITECTURA Y SEGURIDAD (Fuente de la Verdad)

> **AVISO CRÍTICO**: Este documento representa la **fuente de la verdad** técnica, estructural y de seguridad del proyecto KMRG. DEBE ser consultado y respetado estrictamente antes de generar, modificar o refactorizar cualquier archivo en este repositorio.

---

## 1. Arquitectura del Proyecto

El proyecto opera bajo una arquitectura **serverless en tiempo real** compuesta por una aplicación móvil con tipado estricto en **TypeScript (`strict: true`)** conectada directamente a **Supabase**:

```text
KMRG/
├── mobile-app/         # App Móvil en React Native + Expo + TypeScript
├── supabase/
│   ├── migrations/     # Migraciones SQL versionadas (esquema, triggers, cron, RLS)
│   ├── templates/      # Plantillas manuales opcionales (Auth estricto + RLS cartas futuras)
│   └── functions/      # Edge Functions en Deno (daily-push)
├── docs/               # Guías de despliegue y operación
├── scripts/            # Scripts de soporte del monorepo
├── .github/workflows/  # CI (typecheck + íconos + tests), EAS, Edge Functions y backups cifrados
├── supabase_setup.sql  # Esquema base inicial y Storage bucket `kmrg-media`
├── ARCHITECTURE_AND_SECURITY.md
└── README.md
```

### 1.1. `/mobile-app`
- **Tecnologías**: React Native (`0.88`), Expo (`~58`), React (`19`), TypeScript (`strict: true`), `@supabase/supabase-js`, Expo Notifications, Expo Local Authentication, AsyncStorage, `react-native-android-widget`.
- **Responsabilidad**:
  - 5 pestañas principales (`Hoy`, `Cine`, `Escribir`, `Juegos`, `Nosotros`), 16+ herramientas de pareja y 8 juegos multijugador con motores puros.
  - Sincronización **offline-first** con `AsyncStorage`, colas persistentes de reintentos (`SyncOutboxService` y `featureStore`) y suscripciones reactivas vía `RealtimeHub`.
  - Bloqueo biométrico/PIN local (`AppLockGate`), modo híbrido con Supabase Auth (`SupabaseAuthService`), respaldos cifrados (`KMRG_ENC_V1`) y widgets nativos de Android.

### 1.2. `/supabase`
- **Tecnologías**: PostgreSQL, PostgREST, Supabase Realtime, Supabase Storage (`kmrg-media`), Deno Edge Functions (`daily-push`), `pg_cron` y `pg_net`.
- **Responsabilidad**:
  - Persistencia relacional (`messages`, `milestones`, `interactions`, `couple_states`, `push_tokens`, `push_log` y 11 tablas V2).
  - Notificaciones push instantáneas desde PostgreSQL (`notify_partner_instant_push()` con `pg_net` y deduplicación en `push_log`).
  - Notificaciones programadas a las 07:00 AM CDMX mediante `pg_cron` + Edge Function `daily-push` (protegida con comparación en tiempo constante de `CRON_SECRET` / `SUPABASE_SERVICE_ROLE_KEY`).
  - Poda automática diaria de `interactions` históricas (`prune_kmrg_interactions()`).

---

## 2. Modelo de Datos y Sincronización

### 2.1. Reglas Generales de Base de Datos
- **Llaves Primarias (PK)**: Uso de **UUIDv4** en tablas de entidades (`messages`, `milestones`, `interactions`, tablas V2) y claves explícitas en tablas de estado único (`couple_states.state_key`, `push_tokens.profile`).
- **Fechas**: `DATE` (`YYYY-MM-DD`) para fechas de calendario (`scheduled_date`, `date`, `event_date`) y `TIMESTAMPTZ` para marcas temporales, normalizando el día actual a `America/Mexico_City` en triggers y Edge Functions.
- **Migraciones Versionadas**: Los cambios aplicables automáticamente residen en `supabase/migrations/`. Las plantillas que requieren sustituir correos reales residen en `supabase/templates/` para evitar bloqueos accidentales en despliegues automáticos.

### 2.2. Tablas Principales
- **Core**: `messages`, `milestones`, `interactions`, `couple_states`.
- **Features V2**: `daily_answers`, `quiz_questions`, `quiz_attempts`, `gratitude_entries`, `couple_events`, `important_dates`, `savings_goals`, `savings_contributions`, `push_tokens`, `love_coupons`, `first_times`, `shared_doodles`.
- **Operación**: `push_log` (idempotencia de notificaciones por `dedup_key`).

---

## 3. Reglas de Seguridad y Privacidad (Obligatorias)

1. **Autenticación Híbrida y Bloqueo de Dispositivo**:
   - **Modo por defecto (PIN local)**: Permite seleccionar perfil (`Javier` / `Karla`) con PIN configurable (`EXPO_PUBLIC_COUPLE_PIN`) y bloqueo progresivo tras 5 intentos fallidos.
   - **Modo estricto (Supabase Auth)**: Activando `EXPO_PUBLIC_ENABLE_SUPABASE_AUTH=true` y aplicando las plantillas en `supabase/templates/strict_auth_rls_template.sql` + `supabase/templates/rls_future_messages_and_privacy.sql`:
     - `WelcomeAuthScreen` autentica con correo/contraseña en Supabase Auth, valida que el correo coincida con el rol seleccionado (`EXPO_PUBLIC_JAVIER_EMAIL` / `EXPO_PUBLIC_KARLA_EMAIL`) y aplica el mismo límite de intentos fallidos.
     - `ProfileContext.logout()` cierra tanto el perfil local como la sesión JWT en Supabase Auth (`signOutCoupleSupabaseAuth()`).
     - Todas las tablas y el bucket privado `kmrg-media` restringen acceso exclusivamente a los 2 correos autenticados (`is_kmrg_partner()`).
   - **Bloqueo local (`AppLockGate`)**: Biometría/código del dispositivo con periodo de gracia configurable y pantalla de privacidad al minimizar la app.

2. **Privacidad de Cartas Futuras y Sorpresas**:
   - **Regla Fundamental**: Una carta o cápsula del tiempo con `scheduled_date > HOY` nunca debe exponerse a su destinatario antes de la fecha de apertura.
   - **Nivel Servidor (PostgreSQL RLS)**: Al aplicar `supabase/templates/rls_future_messages_and_privacy.sql`, las cartas futuras solo son legibles por su remitente (normalizando `'Ella'` como `'Karla'`), y un trigger `BEFORE UPDATE` impide que el destinatario modifique cualquier columna distinta de `is_read`.
   - **Nivel Red / Cliente**: Las consultas filtran `scheduled_date.lte.HOY,sender.eq.currentProfile` y `StorageService` censura el contenido futuro enviado como `'🔒 Sorpresa sellada 💌'`.

3. **Seguridad de Edge Functions, Triggers y Respaldos**:
   - `daily-push` exige autenticación *fail-closed* con comparación en tiempo constante (`x-cron-secret` o `Authorization: Bearer <service_role>`).
   - `notify_partner_instant_push()` fija `SET search_path = public`, registra `daily_letter:<id>:<fecha>` en `push_log` para evitar duplicados con las 7:00 AM y emite `RAISE WARNING` en caso de error.
   - Los respaldos locales (`backupCrypto.ts`) utilizan `KMRG_ENC_V1` (PBKDF2-HMAC-SHA256 + CTR + Encrypt-then-MAC).
   - El workflow `.github/workflows/db-backup.yml` exige `BACKUP_ENCRYPTION_KEY` obligatoriamente (AES-256-CBC + PBKDF2) antes de subir artefactos.

4. **Limitación Inherente de Variables `EXPO_PUBLIC_*`**:
   - Toda variable prefijada con `EXPO_PUBLIC_` se empaqueta en el bundle cliente y es extraíble del APK/IPA. Por ello, `EXPO_PUBLIC_COUPLE_PIN` y `EXPO_PUBLIC_VAULT_KEY` solo actúan como barreras casuales; la protección real en producción requiere activar **Supabase Auth + RLS estricto**.

---

## 4. Arquitectura de Sincronización, Juegos y Calidad

1. **Sincronización de Fila Única (`couple_states`) con Fallback a `interactions`**:
   - Los estados maestros (`kmrg_home_sync_v2`, `kmrg_movies_sync_v2`, `kmrg_games_sync_v2`, `kmrg_places_sync_v1`) usan **UPSERT por `state_key`** sobre `couple_states` (con políticas RLS acotadas por clave y tamaño máximo de 512 KB) y fallback transparente a `interactions`.
   - **Cola Outbox Offline (`SyncOutboxService`)**: Deduplica por `state_key` con revisión incremental y drena automáticamente al reconectar o volver al primer plano.

2. **Presencia en Vivo y Motores Puros de Juegos**:
   - `GamesScreen` usa Supabase Realtime Presence (`kmrg-games-sync`) sin escrituras en BD.
   - Lógica de los 8 juegos desacoplada en módulos puros bajo `mobile-app/src/components/games/` (`domino`, `uno`, `tictactoe`, `sudoku`, `chess`, `hangman`, `battleship`, `drawGuessWords`).

3. **Modularidad UI, Design System y Deep Linking**:
   - Design System dinámico con contraste WCAG automático (`theme/designSystem.ts`, `components/ui/Kit.tsx`).
   - Pila real de modales de features (`CoupleFeaturesContext`, `featureStackLogic.ts`, `FeatureModalHost.tsx`) con soporte de botón físico Atrás en Android.
   - Deep linking unificado en `App.tsx` para esquema `kmrg://`, notificaciones push (`daily_letter`, `thinking_of_you`, `on_this_day`, `couple_event`, `important_date`, `today_song`, `game_update`, `movie_update`) y widgets de Android.

4. **Puertas de Calidad (`npm test`)**:
   - Ejecuta `tsc --noEmit` (app y tests), auditoría de íconos Ionicons (`scripts/verify-icons.js`) y suite automatizada `node --test` en CI (`.github/workflows/ci.yml` y `.github/workflows/eas-build.yml`, ambos en Node 22 con `permissions: contents: read`).
