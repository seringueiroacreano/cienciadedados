
-- Create a security definer function to check if user is the super admin
CREATE OR REPLACE FUNCTION public.is_super_admin(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM auth.users
    WHERE id = _user_id
      AND email = 'josuemdr@gmail.com'
  )
$$;

-- ====== user_roles policies ======

-- Allow admins to see ALL roles (needed for user management page)
DROP POLICY IF EXISTS "Usuários podem ver seu próprio role" ON public.user_roles;

CREATE POLICY "Usuários podem ver seu próprio role"
ON public.user_roles FOR SELECT TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Admins podem ver todos os roles"
ON public.user_roles FOR SELECT TO authenticated
USING (has_role(auth.uid(), 'administrador'::app_role));

-- Restrict INSERT/UPDATE/DELETE to super admin only
DROP POLICY IF EXISTS "Apenas admins podem inserir roles" ON public.user_roles;
DROP POLICY IF EXISTS "Apenas admins podem atualizar roles" ON public.user_roles;
DROP POLICY IF EXISTS "Apenas admins podem deletar roles" ON public.user_roles;

CREATE POLICY "Super admin pode inserir roles"
ON public.user_roles FOR INSERT TO authenticated
WITH CHECK (
  is_super_admin(auth.uid())
  AND NOT (auth.uid() = user_id AND role = 'administrador'::app_role)
);

CREATE POLICY "Super admin pode atualizar roles"
ON public.user_roles FOR UPDATE TO authenticated
USING (is_super_admin(auth.uid()))
WITH CHECK (
  is_super_admin(auth.uid())
  AND NOT (auth.uid() = user_id AND role = 'administrador'::app_role)
);

CREATE POLICY "Super admin pode deletar roles"
ON public.user_roles FOR DELETE TO authenticated
USING (is_super_admin(auth.uid()));

-- ====== profiles policies ======

-- Allow super admin to update any profile (unidade, nome, etc.)
CREATE POLICY "Super admin pode atualizar qualquer perfil"
ON public.profiles FOR UPDATE TO authenticated
USING (is_super_admin(auth.uid()));

-- Allow super admin to delete profiles
CREATE POLICY "Super admin pode deletar perfis"
ON public.profiles FOR DELETE TO authenticated
USING (is_super_admin(auth.uid()));
