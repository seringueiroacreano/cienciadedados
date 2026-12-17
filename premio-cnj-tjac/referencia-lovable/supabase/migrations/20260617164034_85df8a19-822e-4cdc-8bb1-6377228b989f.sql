ALTER TABLE public.itens_premio
  ADD COLUMN IF NOT EXISTS evidencia_nome text,
  ADD COLUMN IF NOT EXISTS evidencia_url text,
  ADD COLUMN IF NOT EXISTS evidencia_link text;