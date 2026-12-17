ALTER TABLE public.itens_premio
  ADD COLUMN IF NOT EXISTS evidencia_validada boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS evidencia_validada_em timestamp with time zone;