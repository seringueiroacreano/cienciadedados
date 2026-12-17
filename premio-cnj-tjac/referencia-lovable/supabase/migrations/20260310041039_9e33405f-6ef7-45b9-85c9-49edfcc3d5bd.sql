
-- Tabela de eventos da agenda
CREATE TABLE public.agenda_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  start_time timestamptz NOT NULL,
  end_time timestamptz NOT NULL,
  location text,
  meeting_link text,
  color text DEFAULT '#3b82f6',
  all_day boolean DEFAULT false,
  recurrence text, -- none, daily, weekly, monthly
  reminder_minutes integer DEFAULT 30,
  created_by uuid NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Tabela de convites
CREATE TABLE public.agenda_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid REFERENCES public.agenda_events(id) ON DELETE CASCADE NOT NULL,
  email text NOT NULL,
  name text,
  status text DEFAULT 'pendente', -- pendente, aceito, recusado
  token uuid DEFAULT gen_random_uuid(),
  responded_at timestamptz,
  created_at timestamptz DEFAULT now()
);

-- RLS para agenda_events
ALTER TABLE public.agenda_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Usuários autenticados podem ver eventos"
  ON public.agenda_events FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "Usuários autenticados podem criar eventos"
  ON public.agenda_events FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Criador pode atualizar eventos"
  ON public.agenda_events FOR UPDATE TO authenticated
  USING (auth.uid() = created_by OR public.has_role(auth.uid(), 'administrador'::app_role));

CREATE POLICY "Criador pode deletar eventos"
  ON public.agenda_events FOR DELETE TO authenticated
  USING (auth.uid() = created_by OR public.has_role(auth.uid(), 'administrador'::app_role));

-- RLS para agenda_invites
ALTER TABLE public.agenda_invites ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Usuários autenticados podem ver convites"
  ON public.agenda_invites FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "Criador do evento pode gerenciar convites"
  ON public.agenda_invites FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.agenda_events WHERE id = event_id AND created_by = auth.uid()));

CREATE POLICY "Criador do evento pode deletar convites"
  ON public.agenda_invites FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.agenda_events WHERE id = event_id AND created_by = auth.uid()));

-- Permitir atualização de status por token (via edge function) ou pelo criador
CREATE POLICY "Atualização de convites"
  ON public.agenda_invites FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.agenda_events WHERE id = event_id AND created_by = auth.uid()));

-- Trigger updated_at
CREATE TRIGGER update_agenda_events_updated_at
  BEFORE UPDATE ON public.agenda_events
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
