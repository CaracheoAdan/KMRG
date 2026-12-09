-- ============================================================================
-- KMRG · OPTIMIZACIÓN DE ÍNDICES Y LIMPIEZA DE DUPLICADOS (2026-12-02)
-- ============================================================================
-- Seguro de ejecutar múltiples veces (idempotente).
-- 1. Elimina el índice duplicado en interactions(type, created_at DESC).
-- 2. Añade índices faltantes para consultas frecuentes de milestones, pruning y daily-push.
-- ============================================================================

DROP INDEX IF EXISTS public.idx_interactions_type_created_desc;

CREATE INDEX IF NOT EXISTS idx_milestones_date
  ON public.milestones (date DESC);

CREATE INDEX IF NOT EXISTS idx_interactions_created_at_desc
  ON public.interactions (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_messages_scheduled_read
  ON public.messages (scheduled_date, is_read);
