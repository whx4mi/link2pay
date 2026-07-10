-- Fase 7.2 — Horário de funcionamento por dia, com faixas distintas.
-- Formato de business_hours (jsonb):
-- { "seg":[{"open":"18:00","close":"23:30"}], "ter":[...], ..., "dom":[] }
-- Array vazio ou dia ausente = fechado naquele dia.

alter table stores
  add column if not exists business_hours jsonb;
