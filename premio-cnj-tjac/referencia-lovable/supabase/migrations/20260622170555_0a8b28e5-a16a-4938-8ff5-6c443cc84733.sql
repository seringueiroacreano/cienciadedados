CREATE TABLE public.cnj_documentos (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL DEFAULT auth.uid(),
  item_id text NOT NULL,
  nome_arquivo text NOT NULL,
  storage_path text NOT NULL,
  tipo_arquivo text,
  tamanho_bytes bigint,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.cnj_documentos TO authenticated;
GRANT ALL ON public.cnj_documentos TO service_role;

ALTER TABLE public.cnj_documentos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Usuarios gerenciam seus documentos"
  ON public.cnj_documentos FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Administradores veem todos os documentos"
  ON public.cnj_documentos FOR SELECT
  USING (public.has_role(auth.uid(), 'administrador'));

CREATE TRIGGER update_cnj_documentos_updated_at
  BEFORE UPDATE ON public.cnj_documentos
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();