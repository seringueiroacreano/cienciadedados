-- Allow partial drafts to be saved without all identification fields filled
ALTER TABLE public.cnj_submissions ALTER COLUMN orgao DROP NOT NULL;
ALTER TABLE public.cnj_submissions ALTER COLUMN cpf_responsavel DROP NOT NULL;
ALTER TABLE public.cnj_submissions ALTER COLUMN nome_responsavel DROP NOT NULL;
ALTER TABLE public.cnj_submissions ALTER COLUMN email_responsavel DROP NOT NULL;

-- Default new rows to draft status
ALTER TABLE public.cnj_submissions ALTER COLUMN status SET DEFAULT 'rascunho';

-- Ensure updated_at is maintained automatically
DROP TRIGGER IF EXISTS update_cnj_submissions_updated_at ON public.cnj_submissions;
CREATE TRIGGER update_cnj_submissions_updated_at
  BEFORE UPDATE ON public.cnj_submissions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();