import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { AgendaEvent, AgendaInvite } from '@/pages/Agenda';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { CalendarIcon, Clock, MapPin, Link2, Users, Edit, Trash2, ExternalLink, ChevronsDown } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';

interface EventDetailDialogProps {
  event: AgendaEvent | null;
  onClose: () => void;
  onEdit: (event: AgendaEvent) => void;
  onDelete: (eventId: string) => void;
}

export function EventDetailDialog({ event, onClose, onEdit, onDelete }: EventDetailDialogProps) {
  const { user, isAdmin } = useAuth();
  const [showScrollHint, setShowScrollHint] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const { data: invites = [] } = useQuery({
    queryKey: ['event-invites', event?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('agenda_invites')
        .select('*')
        .eq('event_id', event!.id);
      if (error) throw error;
      return data as AgendaInvite[];
    },
    enabled: !!event,
  });

  useEffect(() => {
    if (!event) return;
    // Check if content overflows after a small delay
    const timer = setTimeout(() => {
      const el = scrollRef.current?.querySelector('[data-radix-scroll-area-viewport]') as HTMLElement;
      if (el) {
        setShowScrollHint(el.scrollHeight > el.clientHeight);
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [event, invites]);

  if (!event) return null;

  const canEdit = user?.id === event.created_by || isAdmin;
  const start = parseISO(event.start_time);
  const end = parseISO(event.end_time);

  const statusColors: Record<string, string> = {
    pendente: 'bg-yellow-100 text-yellow-800',
    aceito: 'bg-green-100 text-green-800',
    recusado: 'bg-red-100 text-red-800',
  };

  return (
    <Dialog open={!!event} onOpenChange={() => onClose()}>
      <DialogContent className="max-w-lg max-h-[85vh] flex flex-col p-0">
        <DialogHeader className="px-6 pt-6 pb-2">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: event.color }} />
            <DialogTitle className="text-xl">{event.title}</DialogTitle>
          </div>
        </DialogHeader>

        <div className="relative flex-1 min-h-0">
          <ScrollArea ref={scrollRef} className="h-full max-h-[55vh] px-6">
            <div className="space-y-4 pb-4">
              {/* Date/Time */}
              <div className="flex items-start gap-3">
                <CalendarIcon className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
                <div>
                  <p className="font-medium">
                    {format(start, "EEEE, dd 'de' MMMM 'de' yyyy", { locale: ptBR })}
                  </p>
                  {!event.all_day && (
                    <p className="text-sm text-muted-foreground flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {format(start, 'HH:mm')} – {format(end, 'HH:mm')}
                    </p>
                  )}
                  {event.all_day && <Badge variant="secondary">Dia inteiro</Badge>}
                </div>
              </div>

              {/* Description */}
              {event.description && (
                <div className="text-sm text-muted-foreground whitespace-pre-wrap bg-muted/30 rounded-lg p-3 leading-relaxed">
                  {event.description}
                </div>
              )}

              {/* Location */}
              {event.location && (
                <div className="flex items-center gap-3">
                  <MapPin className="h-5 w-5 text-muted-foreground flex-shrink-0" />
                  <span className="text-sm">{event.location}</span>
                </div>
              )}

              {/* Meeting Link */}
              {event.meeting_link && (
                <div className="flex items-center gap-3">
                  <Link2 className="h-5 w-5 text-muted-foreground flex-shrink-0" />
                  <a
                    href={event.meeting_link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-primary hover:underline flex items-center gap-1"
                  >
                    Acessar reunião <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              )}

              {/* Invites */}
              {invites.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <Users className="h-5 w-5 text-muted-foreground" />
                    <span className="text-sm font-medium">Convidados ({invites.length})</span>
                  </div>
                  <div className="space-y-1.5 ml-7">
                    {invites.map((invite) => (
                      <div key={invite.id} className="flex items-center justify-between text-sm">
                        <span>{invite.name || invite.email}</span>
                        <Badge className={statusColors[invite.status] || ''} variant="outline">
                          {invite.status === 'pendente' ? 'Pendente' : invite.status === 'aceito' ? 'Aceito' : 'Recusado'}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </ScrollArea>

          {/* Scroll indicator */}
          {showScrollHint && (
            <div className="absolute bottom-0 left-0 right-0 flex justify-center pointer-events-none">
              <div className="bg-gradient-to-t from-background/90 to-transparent w-full h-8 flex items-end justify-center pb-1">
                <ChevronsDown className="h-4 w-4 text-muted-foreground animate-bounce" />
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 px-6 pb-6 pt-3 border-t border-border">
          {canEdit && (
            <>
              <Button variant="destructive" size="sm" onClick={() => onDelete(event.id)} className="gap-1">
                <Trash2 className="h-4 w-4" /> Excluir
              </Button>
              <Button variant="outline" size="sm" onClick={() => onEdit(event)} className="gap-1">
                <Edit className="h-4 w-4" /> Editar
              </Button>
            </>
          )}
          <Button variant="secondary" onClick={onClose}>Fechar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
