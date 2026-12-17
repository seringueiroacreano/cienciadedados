import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { AgendaInvite } from '@/pages/Agenda';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Users, Send, Plus, X, Mail } from 'lucide-react';

interface InviteSectionProps {
  eventId: string;
}

export function InviteSection({ eventId }: InviteSectionProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [sending, setSending] = useState(false);

  const { data: invites = [] } = useQuery({
    queryKey: ['event-invites', eventId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('agenda_invites')
        .select('*')
        .eq('event_id', eventId);
      if (error) throw error;
      return data as AgendaInvite[];
    },
  });

  const addInviteMutation = useMutation({
    mutationFn: async ({ email, name }: { email: string; name: string }) => {
      const { error } = await supabase.from('agenda_invites').insert({
        event_id: eventId,
        email,
        name: name || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['event-invites', eventId] });
      setInviteEmail('');
      setInviteName('');
      toast({ title: 'Convidado adicionado' });
    },
    onError: () => toast({ title: 'Erro ao adicionar convidado', variant: 'destructive' }),
  });

  const removeInviteMutation = useMutation({
    mutationFn: async (inviteId: string) => {
      const { error } = await supabase.from('agenda_invites').delete().eq('id', inviteId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['event-invites', eventId] });
    },
  });

  const sendInvites = async () => {
    setSending(true);
    try {
      const { error } = await supabase.functions.invoke('send-event-invites', {
        body: { event_id: eventId },
      });
      if (error) throw error;
      toast({ title: 'Convites enviados por e-mail!' });
    } catch {
      toast({ title: 'Erro ao enviar convites', variant: 'destructive' });
    } finally {
      setSending(false);
    }
  };

  const handleAddInvite = () => {
    if (!inviteEmail || !inviteEmail.includes('@')) {
      toast({ title: 'Informe um e-mail válido', variant: 'destructive' });
      return;
    }
    addInviteMutation.mutate({ email: inviteEmail, name: inviteName });
  };

  const statusColors: Record<string, string> = {
    pendente: 'bg-yellow-100 text-yellow-800',
    aceito: 'bg-green-100 text-green-800',
    recusado: 'bg-red-100 text-red-800',
  };

  return (
    <div className="space-y-3 border-t border-border pt-4">
      <Label className="flex items-center gap-1.5 text-base font-semibold">
        <Users className="h-4 w-4" /> Convidados
      </Label>

      {/* Add invite */}
      <div className="flex gap-2">
        <Input
          placeholder="Nome"
          value={inviteName}
          onChange={(e) => setInviteName(e.target.value)}
          className="flex-1"
        />
        <Input
          placeholder="email@exemplo.com"
          value={inviteEmail}
          onChange={(e) => setInviteEmail(e.target.value)}
          className="flex-1"
          type="email"
        />
        <Button size="sm" variant="outline" onClick={handleAddInvite} disabled={addInviteMutation.isPending}>
          <Plus className="h-4 w-4" />
        </Button>
      </div>

      {/* List */}
      {invites.length > 0 && (
        <div className="space-y-1.5">
          {invites.map((invite) => (
            <div key={invite.id} className="flex items-center justify-between bg-muted/30 rounded px-2 py-1.5 text-sm">
              <div className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 text-muted-foreground" />
                <span>{invite.name && `${invite.name} – `}{invite.email}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Badge className={statusColors[invite.status] || ''} variant="outline">
                  {invite.status === 'pendente' ? 'Pendente' : invite.status === 'aceito' ? 'Aceito' : 'Recusado'}
                </Badge>
                <button onClick={() => removeInviteMutation.mutate(invite.id)} className="text-muted-foreground hover:text-destructive">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}

          <Button size="sm" onClick={sendInvites} disabled={sending} className="gap-1.5 w-full">
            <Send className="h-4 w-4" />
            {sending ? 'Enviando...' : 'Enviar Convites por E-mail'}
          </Button>
        </div>
      )}
    </div>
  );
}
