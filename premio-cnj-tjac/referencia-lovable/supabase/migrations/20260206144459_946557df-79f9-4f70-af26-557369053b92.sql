-- Add artigo and requisito_atual columns to acoes table
ALTER TABLE public.acoes ADD COLUMN IF NOT EXISTS artigo text;
ALTER TABLE public.acoes ADD COLUMN IF NOT EXISTS requisito_atual text;

-- Add artigo and requisito_atual columns to indicadores table
ALTER TABLE public.indicadores ADD COLUMN IF NOT EXISTS artigo text;
ALTER TABLE public.indicadores ADD COLUMN IF NOT EXISTS requisito_atual text;

-- Add artigo and requisito_atual columns to evidencias table
ALTER TABLE public.evidencias ADD COLUMN IF NOT EXISTS artigo text;
ALTER TABLE public.evidencias ADD COLUMN IF NOT EXISTS requisito_atual text;
ALTER TABLE public.evidencias ADD COLUMN IF NOT EXISTS unidade_responsavel text;