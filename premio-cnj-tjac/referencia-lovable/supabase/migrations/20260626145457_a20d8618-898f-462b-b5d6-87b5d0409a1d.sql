CREATE TABLE public.cnj_submission_versions (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL DEFAULT auth.uid(),
  submission_id uuid REFERENCES public.cnj_submissions(id) ON DELETE CASCADE,
  orgao text,
  cpf_responsavel text,
  nome_responsavel text,
  email_responsavel text,
  form_data jsonb NOT NULL DEFAULT '{}'::jsonb,
  label text,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.cnj_submission_versions TO authenticated;
GRANT ALL ON public.cnj_submission_versions TO service_role;

ALTER TABLE public.cnj_submission_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own form versions"
ON public.cnj_submission_versions
FOR ALL
USING ((auth.uid() = user_id) OR has_role(auth.uid(), 'administrador'::app_role))
WITH CHECK ((auth.uid() = user_id) OR has_role(auth.uid(), 'administrador'::app_role));

CREATE INDEX idx_cnj_versions_user_created ON public.cnj_submission_versions (user_id, created_at DESC);