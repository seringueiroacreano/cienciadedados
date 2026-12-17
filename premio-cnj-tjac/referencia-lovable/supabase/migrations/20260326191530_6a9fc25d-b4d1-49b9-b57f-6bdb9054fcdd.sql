-- Allow gestor_unidade to manage acoes (INSERT, UPDATE, DELETE)
CREATE POLICY "Gestores podem gerenciar ações"
ON public.acoes
FOR ALL
TO authenticated
USING (has_role(auth.uid(), 'gestor_unidade'::app_role))
WITH CHECK (has_role(auth.uid(), 'gestor_unidade'::app_role));

-- Allow gestor_unidade to UPDATE evidencias
CREATE POLICY "Gestores podem atualizar evidências"
ON public.evidencias
FOR UPDATE
TO authenticated
USING (has_role(auth.uid(), 'gestor_unidade'::app_role))
WITH CHECK (has_role(auth.uid(), 'gestor_unidade'::app_role));

-- Allow gestor_unidade to DELETE evidencias
CREATE POLICY "Gestores podem deletar evidências"
ON public.evidencias
FOR DELETE
TO authenticated
USING (has_role(auth.uid(), 'gestor_unidade'::app_role));