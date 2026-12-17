
-- System settings table (one row per setting key, admin-managed)
CREATE TABLE public.system_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE,
  value jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id)
);

ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

-- Everyone authenticated can read settings
CREATE POLICY "Authenticated users can read settings"
ON public.system_settings FOR SELECT TO authenticated
USING (true);

-- Only admins can modify settings
CREATE POLICY "Admins can manage settings"
ON public.system_settings FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'administrador'::app_role));

-- Insert default system settings
INSERT INTO public.system_settings (key, value) VALUES 
  ('general', '{"tribunal_name": "Tribunal de Justiça do Estado do Acre", "ano_premio": "2026", "dias_alerta_prazo": 5}'::jsonb),
  ('notifications', '{"alertas_prazo": true, "acoes_atrasadas": true, "evidencias_pendentes": true, "email_resumo_semanal": false}'::jsonb);
