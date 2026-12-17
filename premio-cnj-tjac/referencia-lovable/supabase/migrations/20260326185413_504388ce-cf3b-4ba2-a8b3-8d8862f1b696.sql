-- Replace the overly broad ALL policy with granular policies for user_roles

DROP POLICY IF EXISTS "Admins podem gerenciar roles" ON public.user_roles;

CREATE POLICY "Apenas admins podem inserir roles"
ON public.user_roles
FOR INSERT
TO authenticated
WITH CHECK (
  has_role(auth.uid(), 'administrador'::app_role)
  AND NOT (auth.uid() = user_id AND role = 'administrador'::app_role)
);

CREATE POLICY "Apenas admins podem atualizar roles"
ON public.user_roles
FOR UPDATE
TO authenticated
USING (has_role(auth.uid(), 'administrador'::app_role))
WITH CHECK (
  has_role(auth.uid(), 'administrador'::app_role)
  AND NOT (auth.uid() = user_id AND role = 'administrador'::app_role)
);

CREATE POLICY "Apenas admins podem deletar roles"
ON public.user_roles
FOR DELETE
TO authenticated
USING (has_role(auth.uid(), 'administrador'::app_role));