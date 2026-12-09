# KMRG

Aplicación móvil privada de pareja construida con **React Native + Expo + TypeScript (`strict: true`)** y respaldada de forma serverless por **Supabase** (PostgreSQL, Realtime, Storage, Edge Functions, `pg_cron` y `pg_net`).

> **Documentos de Referencia:**
> - [ARCHITECTURE_AND_SECURITY.md](ARCHITECTURE_AND_SECURITY.md): Arquitectura, modelo de datos, privacidad de cartas futuras y directrices de seguridad.
> - [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md): Guía de migraciones SQL, Edge Function `daily-push`, `pg_cron` y secretos de GitHub Actions.

---

## Estructura del Proyecto

- [`/mobile-app`](mobile-app): Aplicación móvil React Native con Expo (5 pestañas, 16+ herramientas de pareja, 8 juegos multijugador en tiempo real, widgets de Android, sincronización offline-first y respaldos cifrados).
- [`/supabase`](supabase):
  - `migrations/`: Migraciones SQL versionadas (tablas V2, `pg_cron`, triggers `pg_net`, índices y endurecimiento RLS).
  - `templates/`: Plantillas SQL opcionales de ejecución manual para activar Supabase Auth estricto y privacidad de cartas futuras a nivel servidor.
  - `functions/daily-push/`: Edge Function en Deno para notificaciones diarias a las 7:00 AM CDMX.
- [`/docs`](docs): Guías de despliegue y operación.
- [`/scripts`](scripts): Scripts de soporte del monorepo (ej. parche idempotente de `expo-notifications` para Expo Go en Android).
- [`/.github/workflows`](.github/workflows): CI (typecheck, auditoría de íconos y tests), despliegues EAS, despliegue de Edge Functions y respaldos semanales cifrados de PostgreSQL.

---

## Inicio Rápido

### 1. Instalación (raíz del monorepo)
```bash
npm install
```

### 2. Configurar variables de entorno de la App Móvil
```bash
cd mobile-app
cp .env.example .env
# Configura EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY y variables opcionales
```

### 3. Iniciar la App en Desarrollo
```bash
npm run dev:mobile
```

---

## Verificación de Tipos, Íconos y Tests

Desde la raíz del monorepo:

```bash
# Verificación de tipos TypeScript
npm run typecheck

# Suite completa (tsc app + tsc tests + auditoría de íconos + 45+ tests automatizados)
npm test
```
