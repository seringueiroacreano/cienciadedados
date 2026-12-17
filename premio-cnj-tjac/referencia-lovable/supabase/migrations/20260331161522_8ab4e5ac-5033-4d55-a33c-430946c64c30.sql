
-- 1. Remove the ALL policy on user_roles that could allow escalation
DROP POLICY IF EXISTS "Admins podem gerenciar roles" ON public.user_roles;

-- 2. Fix allowed_emails: change from public to authenticated
DROP POLICY IF EXISTS "Admins podem gerenciar emails permitidos" ON public.allowed_emails;
CREATE POLICY "Admins podem gerenciar emails permitidos"
ON public.allowed_emails FOR ALL TO authenticated
USING (has_role(auth.uid(), 'administrador'::app_role));

-- 3. Fix notifications: change from public to authenticated
DROP POLICY IF EXISTS "Usuários podem ver suas próprias notificações" ON public.notifications;
DROP POLICY IF EXISTS "Usuários podem atualizar suas próprias notificações" ON public.notifications;
DROP POLICY IF EXISTS "Usuários podem deletar suas próprias notificações" ON public.notifications;
DROP POLICY IF EXISTS "Admins podem inserir notificações" ON public.notifications;

CREATE POLICY "Usuários podem ver suas próprias notificações"
ON public.notifications FOR SELECT TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Usuários podem atualizar suas próprias notificações"
ON public.notifications FOR UPDATE TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Usuários podem deletar suas próprias notificações"
ON public.notifications FOR DELETE TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Admins podem inserir notificações"
ON public.notifications FOR INSERT TO authenticated
WITH CHECK (has_role(auth.uid(), 'administrador'::app_role) OR (auth.uid() = user_id));

-- 4. Create RPC for super admin check (no email in client code)
CREATE OR REPLACE FUNCTION public.check_is_super_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_super_admin(auth.uid())
$$;
