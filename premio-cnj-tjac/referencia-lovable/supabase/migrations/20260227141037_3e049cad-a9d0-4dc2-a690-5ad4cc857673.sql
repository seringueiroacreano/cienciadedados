
-- Tabela para itens detalhados do Prêmio CNJ 2026
CREATE TABLE public.itens_premio (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  numero integer NOT NULL,
  setor_responsavel text NOT NULL,
  eixo text NOT NULL,
  artigo_inciso text NOT NULL,
  requisito text NOT NULL,
  art_requisito text NOT NULL,
  alinea text,
  valor_premio numeric DEFAULT 0,
  status text NOT NULL DEFAULT 'pendente',
  observacoes text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.itens_premio ENABLE ROW LEVEL SECURITY;

-- Políticas RLS
CREATE POLICY "Usuários autenticados podem ver itens do prêmio"
ON public.itens_premio
FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Admins podem gerenciar itens do prêmio"
ON public.itens_premio
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'administrador'::app_role));

-- Trigger para updated_at
CREATE TRIGGER update_itens_premio_updated_at
BEFORE UPDATE ON public.itens_premio
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Index para busca por setor
CREATE INDEX idx_itens_premio_setor ON public.itens_premio(setor_responsavel);
CREATE INDEX idx_itens_premio_eixo ON public.itens_premio(eixo);
