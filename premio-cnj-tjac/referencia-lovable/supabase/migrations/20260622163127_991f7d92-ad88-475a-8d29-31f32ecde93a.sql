-- Table for CNJ form submissions
CREATE TABLE public.cnj_submissions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  orgao TEXT NOT NULL,
  cpf_responsavel TEXT NOT NULL,
  nome_responsavel TEXT NOT NULL,
  email_responsavel TEXT NOT NULL,
  form_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'enviado',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.cnj_submissions TO authenticated;
GRANT ALL ON public.cnj_submissions TO service_role;

ALTER TABLE public.cnj_submissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own submissions"
ON public.cnj_submissions FOR ALL
TO authenticated
USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'administrador'::app_role))
WITH CHECK (auth.uid() = user_id OR public.has_role(auth.uid(), 'administrador'::app_role));

CREATE TRIGGER update_cnj_submissions_updated_at
BEFORE UPDATE ON public.cnj_submissions
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Storage policies for cnj-attachments bucket
CREATE POLICY "Authenticated upload cnj attachments"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'cnj-attachments');

CREATE POLICY "Authenticated read cnj attachments"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'cnj-attachments');

CREATE POLICY "Authenticated update cnj attachments"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'cnj-attachments');

CREATE POLICY "Authenticated delete cnj attachments"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'cnj-attachments');