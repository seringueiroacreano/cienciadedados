
-- Add painel_url column to indicadores table
ALTER TABLE public.indicadores ADD COLUMN IF NOT EXISTS painel_url text;

-- Enable pg_cron and pg_net extensions for scheduled jobs
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;
