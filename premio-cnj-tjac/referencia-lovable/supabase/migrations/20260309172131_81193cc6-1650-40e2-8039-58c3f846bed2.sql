CREATE POLICY "Apenas admins podem ver emails permitidos"
ON public.allowed_emails
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'administrador'::app_role));