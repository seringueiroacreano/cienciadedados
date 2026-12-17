-- Remover a política permissiva e criar uma mais restritiva
DROP POLICY IF EXISTS "Sistema pode inserir notificações" ON public.notifications;

-- Política que permite apenas admins inserirem notificações via service role
CREATE POLICY "Admins podem inserir notificações"
ON public.notifications FOR INSERT
WITH CHECK (has_role(auth.uid(), 'administrador'::app_role) OR auth.uid() = user_id);