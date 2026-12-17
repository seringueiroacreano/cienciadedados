-- Adicionar coluna can_manage_users na tabela user_roles para controle de permissão de cadastro de usuários
ALTER TABLE public.user_roles ADD COLUMN IF NOT EXISTS can_manage_users boolean DEFAULT false;

-- Adicionar coluna notification_preferences para configurações de notificação
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS notification_preferences jsonb DEFAULT '{"email_alerts": true, "deadline_alerts": true, "system_alerts": true}'::jsonb;

-- Criar tabela de notificações do sistema
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  title text NOT NULL,
  message text NOT NULL,
  type text NOT NULL DEFAULT 'info', -- info, warning, deadline, system
  read boolean DEFAULT false,
  action_url text,
  related_acao_id uuid REFERENCES public.acoes(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now()
);

-- Habilitar RLS na tabela de notificações
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Políticas RLS para notificações
CREATE POLICY "Usuários podem ver suas próprias notificações"
ON public.notifications FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Usuários podem atualizar suas próprias notificações"
ON public.notifications FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Sistema pode inserir notificações"
ON public.notifications FOR INSERT
WITH CHECK (true);

CREATE POLICY "Usuários podem deletar suas próprias notificações"
ON public.notifications FOR DELETE
USING (auth.uid() = user_id);

-- Atualizar o usuário Josué como super admin com permissão de gerenciar usuários
-- Isso será feito via código após identificar o user_id correto