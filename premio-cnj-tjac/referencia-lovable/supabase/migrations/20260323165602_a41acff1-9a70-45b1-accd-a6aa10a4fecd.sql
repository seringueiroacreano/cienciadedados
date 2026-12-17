
-- Drop the overly permissive SELECT policy
DROP POLICY IF EXISTS "Usuários autenticados podem ver convites" ON public.agenda_invites;

-- Create restricted SELECT policy: only event creator, admins, or the invited user (matched by email)
CREATE POLICY "Usuários podem ver convites relevantes"
ON public.agenda_invites
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.agenda_events
    WHERE agenda_events.id = agenda_invites.event_id
      AND agenda_events.created_by = auth.uid()
  )
  OR has_role(auth.uid(), 'administrador'::app_role)
  OR EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.user_id = auth.uid()
      AND profiles.email = agenda_invites.email
  )
);
