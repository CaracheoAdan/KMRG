# Guía de Despliegue, Notificaciones 7 AM y Respaldos (KMRG)

Este documento describe cómo poner en producción las migraciones de Supabase, las plantillas opcionales de seguridad estricta, la Edge Function de notificaciones matutinas (`daily-push`), el cron automático (`pg_cron`) y los flujos de GitHub Actions.

---

## 1. Migraciones de Base de Datos en Supabase

Ejecuta los scripts SQL en el **SQL Editor** de tu proyecto de Supabase en el siguiente orden:

1. `supabase_setup.sql` (estructura base de `messages`, `milestones`, `interactions`, `couple_states` y bucket `kmrg-media`).
2. `supabase/migrations/20261102_features_v2.sql` (tablas relacionales V2 de pareja, RLS y Realtime).
3. `supabase/migrations/20261102_push_cron.sql` (tabla de idempotencia `push_log`, función `prune_kmrg_interactions()` y tareas `pg_cron`).
4. `supabase/migrations/20261104_instant_push_trigger.sql` (triggers iniciales de notificaciones push inmediatas con `pg_net`).
5. `supabase/migrations/20261104_rls_hardening.sql` (endurecimiento de políticas RLS y validación de payloads).
6. `supabase/migrations/20261105_optimize_egress_and_storage.sql` (índices compuestos, límites de almacenamiento y poda optimizada).
7. `supabase/migrations/20261119_fix_instant_push_trigger.sql` (fija `search_path`, enruta `messages` por `recipient` y agrega trigger en `milestones`).
8. `supabase/migrations/20261202_indexes_and_push_tokens.sql` (limpieza de índices redundantes e índices de consulta).
9. `supabase/migrations/20261209_security_and_push_fixes.sql` (RLS acotado en `couple_states`, deduplicación de políticas en `kmrg-media`, deduplicación en `push_log` para cartas del mismo día y warnings en trigger).
10. `supabase/migrations/20261209_couple_pairing_auth.sql` (tabla `couple_links` y funciones RPC para conectar las dos cuentas con código `KMRG-XXXX` sin perder datos).
11. `supabase/migrations/20261209_multi_couple_isolation.sql` (aislamiento multi-pareja por `couple_id` vía RLS y migración automática de todos los datos existentes al código maestro `KMRG-8426`).

### Configurar Confirmación por Enlace en Supabase Auth
Para que el correo de confirmación abra KMRG directamente en lugar de `localhost:3000`:
1. Ve a **Supabase Dashboard → Authentication → URL Configuration**.
2. Configura **Site URL** como `kmrg://auth-callback`.
3. En **Redirect URLs**, agrega `kmrg://**` y guarda.
4. En **Authentication → Providers → Email**, deja activado **Confirm email**.

### Plantillas Opcionales de Supabase Auth Estricto (`supabase/templates/`)
> **Importante**: Estas plantillas viven en `supabase/templates/` para que no se ejecuten por error con `supabase db push` mientras tengan correos de ejemplo.

Cuando decidas activar el inicio de sesión real con 2 cuentas:
1. Crea ambos usuarios en **Supabase Dashboard → Authentication → Users**.
2. Configura `EXPO_PUBLIC_ENABLE_SUPABASE_AUTH=true`, `EXPO_PUBLIC_JAVIER_EMAIL` y `EXPO_PUBLIC_KARLA_EMAIL` en `mobile-app/.env` y en GitHub Secrets.
3. Reemplaza los correos placeholder y ejecuta manualmente en el SQL Editor:
   - `supabase/templates/strict_auth_rls_template.sql`
   - `supabase/templates/rls_future_messages_and_privacy.sql`

---

## 2. Despliegue de la Edge Function `daily-push`

La función `supabase/functions/daily-push/index.ts` envía notificaciones push a través de Expo a las **7:00 AM (hora de Ciudad de México)** cuando:
- Hay una carta programada para hoy (`scheduled_date = HOY`) aún no leída (y no enviada ya por el trigger instantáneo).
- Hoy coincide con una fecha especial registrada en `important_dates`.
- Hay una cita programada para hoy en `couple_events`.
- Hay un recuerdo en `milestones` de años anteriores ("Un día como hoy").

### Comandos manuales con Supabase CLI

```bash
supabase login
supabase link --project-ref <TU_PROJECT_REF>
supabase functions deploy daily-push --no-verify-jwt
```

> Se despliega con `--no-verify-jwt` para permitir llamadas autenticadas mediante `x-cron-secret`, ya que la función aplica su propia verificación *fail-closed* en tiempo constante contra `CRON_SECRET` o `SUPABASE_SERVICE_ROLE_KEY`.

### Variables requeridas en Supabase
`SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` son inyectadas automáticamente por Supabase en las Edge Functions. Define además `CRON_SECRET`:

```bash
supabase secrets set CRON_SECRET="tu-secreto-seguro"
```

---

## 3. Configuración de `pg_cron` en Supabase

En el SQL Editor de Supabase, guarda la URL de tu proyecto y tu `service_role_key` como parámetros de base de datos para que `pg_cron` pueda invocar la Edge Function a las 7:00 AM CDMX (13:00 UTC):

```sql
ALTER DATABASE postgres SET "app.settings.supabase_url" = 'https://<TU_PROJECT_REF>.supabase.co';
ALTER DATABASE postgres SET "app.settings.service_role_key" = '<TU_SUPABASE_SERVICE_ROLE_KEY>';
```

Para verificar que los jobs quedaron activos:

```sql
SELECT jobid, jobname, schedule, active FROM cron.job;
```

---

## 4. Secretos para GitHub Actions

Configura los siguientes **Repository Secrets** en GitHub (`Settings → Secrets and variables → Actions`):

| Secreto | Uso |
| :--- | :--- |
| `BACKUP_DATABASE_URL` | Cadena de conexión PostgreSQL (`postgresql://...`) usada por `.github/workflows/db-backup.yml`. |
| `BACKUP_ENCRYPTION_KEY` | Contraseña **obligatoria** para cifrar el respaldo semanal con AES-256-CBC + PBKDF2 antes de subirlo como artefacto. |
| `SUPABASE_ACCESS_TOKEN` | Token personal de Supabase CLI para desplegar `daily-push` en `.github/workflows/supabase-functions.yml`. |
| `SUPABASE_PROJECT_ID` | ID de referencia del proyecto de Supabase. |
| `EXPO_TOKEN` | Token de cuenta Expo para compilaciones y actualizaciones OTA en `.github/workflows/eas-build.yml`. |
| `EXPO_PUBLIC_SUPABASE_URL` | URL pública de Supabase para builds móviles. |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Clave anónima de Supabase para builds móviles. |
| `EXPO_PUBLIC_COUPLE_PIN` | PIN privado de pareja para modo acceso local. |
| `EXPO_PUBLIC_VAULT_KEY` | Clave de ofuscación local para manos ocultas en juegos. |
| `EXPO_PUBLIC_ENABLE_SUPABASE_AUTH` | *(Opcional)* `'true'` para activar login real con Supabase Auth. |
| `EXPO_PUBLIC_JAVIER_EMAIL` | *(Opcional)* Correo esperado para el perfil de Javier en modo Supabase Auth. |
| `EXPO_PUBLIC_KARLA_EMAIL` | *(Opcional)* Correo esperado para el perfil de Karla en modo Supabase Auth. |
| `EXPO_PUBLIC_TMDB_API_KEY` | *(Opcional)* API Key de TMDB para mejorar búsquedas en el catálogo de Cine. |
