
-- Helper: get current user's unit
CREATE OR REPLACE FUNCTION public.current_user_unidade()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT unidade FROM public.profiles WHERE user_id = auth.uid() LIMIT 1
$$;

REVOKE EXECUTE ON FUNCTION public.current_user_unidade() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_user_unidade() TO authenticated;

-- Fix acoes: restrict gestor to own unit
DROP POLICY IF EXISTS "Gestores podem gerenciar ações" ON public.acoes;

CREATE POLICY "Gestores podem gerenciar ações da sua unidade"
ON public.acoes
FOR ALL
TO authenticated
USING (
  has_role(auth.uid(), 'gestor_unidade'::app_role)
  AND unidade_responsavel = public.current_user_unidade()
)
WITH CHECK (
  has_role(auth.uid(), 'gestor_unidade'::app_role)
  AND unidade_responsavel = public.current_user_unidade()
);

-- Fix evidencias: restrict gestor to own unit
DROP POLICY IF EXISTS "Gestores podem atualizar evidências" ON public.evidencias;
DROP POLICY IF EXISTS "Gestores podem deletar evidências" ON public.evidencias;
DROP POLICY IF EXISTS "Gestores podem inserir evidências" ON public.evidencias;

CREATE POLICY "Gestores podem inserir evidências da sua unidade"
ON public.evidencias
FOR INSERT
TO authenticated
WITH CHECK (
  has_role(auth.uid(), 'administrador'::app_role)
  OR (
    has_role(auth.uid(), 'gestor_unidade'::app_role)
    AND unidade_responsavel = public.current_user_unidade()
  )
);

CREATE POLICY "Gestores podem atualizar evidências da sua unidade"
ON public.evidencias
FOR UPDATE
TO authenticated
USING (
  has_role(auth.uid(), 'gestor_unidade'::app_role)
  AND unidade_responsavel = public.current_user_unidade()
)
WITH CHECK (
  has_role(auth.uid(), 'gestor_unidade'::app_role)
  AND unidade_responsavel = public.current_user_unidade()
);

CREATE POLICY "Gestores podem deletar evidências da sua unidade"
ON public.evidencias
FOR DELETE
TO authenticated
USING (
  has_role(auth.uid(), 'gestor_unidade'::app_role)
  AND unidade_responsavel = public.current_user_unidade()
);

-- Revoke EXECUTE on trigger-only SECURITY DEFINER functions from authenticated
REVOKE EXECUTE ON FUNCTION public.update_updated_at_column() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
