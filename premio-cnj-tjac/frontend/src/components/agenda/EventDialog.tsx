import { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { AgendaEvent } from '@/pages/Agenda';
import { format, set as setDate } from 'date-fns';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CalendarIcon, Clock, MapPin, Link2, Users, Bell, Palette } from 'lucide-react';
import { InviteSection } from '@/components/agenda/InviteSection';

const COLORS = [
  { label: 'Azul', value: '#3b82f6' },
  { label: 'Verde', value: '#22c55e' },
  { label: 'Vermelho', value: '#ef4444' },
  { label: 'Amarelo', value: '#eab308' },
  { label: 'Roxo', value: '#a855f7' },
  { label: 'Rosa', value: '#ec4899' },
  { label: 'Laranja', value: '#f97316' },
  { label: 'Ciano', value: '#06b6d4' },
];

interface EventDialogProps {
  open: boolean;
  onClose: () => void;
  event?: AgendaEvent | null;
  defaultDate?: Date | null;
}

export function EventDialog({ open, onClose, event, defaultDate }: EventDialogProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [endDate, setEndDate] = useState('');
  const [endTime, setEndTime] = useState('10:00');
  const [location, setLocation] = useState('');
  const [meetingLink, setMeetingLink] = useState('');
  const [color, setColor] = useState('#3b82f6');
  const [allDay, setAllDay] = useState(false);
  const [recurrence, setRecurrence] = useState('none');
  const [reminderMinutes, setReminderMinutes] = useState('30');
  const [savedEventId, setSavedEventId] = useState<string | null>(null);

  useEffect(() => {
    if (event) {
      setTitle(event.title);
      setDescription(event.description || '');
      setStartDate(format(new Date(event.start_time), 'yyyy-MM-dd'));
      setStartTime(format(new Date(event.start_time), 'HH:mm'));
      setEndDate(format(new Date(event.end_time), 'yyyy-MM-dd'));
      setEndTime(format(new Date(event.end_time), 'HH:mm'));
      setLocation(event.location || '');
      setMeetingLink(event.meeting_link || '');
      setColor(event.color || '#3b82f6');
      setAllDay(event.all_day);
      setRecurrence(event.recurrence || 'none');
      setReminderMinutes(String(event.reminder_minutes || 30));
      setSavedEventId(event.id);
    } else if (defaultDate) {
      const d = format(defaultDate, 'yyyy-MM-dd');
      setStartDate(d);
      setEndDate(d);
      const h = defaultDate.getHours();
      if (h > 0) {
        setStartTime(`${String(h).padStart(2, '0')}:00`);
        setEndTime(`${String(h + 1).padStart(2, '0')}:00`);
      }
      setSavedEventId(null);
    } else {
      setSavedEventId(null);
    }
  }, [event, defaultDate, open]);

  const resetForm = () => {
    setTitle(''); setDescription(''); setStartDate(''); setStartTime('09:00');
    setEndDate(''); setEndTime('10:00'); setLocation(''); setMeetingLink('');
    setColor('#3b82f6'); setAllDay(false); setRecurrence('none'); setReminderMinutes('30');
    setSavedEventId(null);
  };

  const mutation = useMutation({
    mutationFn: async (data: any) => {
      if (event) {
        const { data: result, error } = await supabase.from('agenda_events').update(data).eq('id', event.id).select().single();
        if (error) throw error;
        return result;
      } else {
        const { data: result, error } = await supabase.from('agenda_events').insert(data).select().single();
        if (error) throw error;
        return result;
      }
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['agenda-events'] });
      toast({ title: event ? 'Evento atualizado' : 'Evento criado com sucesso' });
      setSavedEventId(result.id);
    },
    onError: () => toast({ title: 'Erro ao salvar evento', variant: 'destructive' }),
  });

  const handleSubmit = () => {
    if (!title || !startDate || !endDate) {
      toast({ title: 'Preencha os campos obrigatórios', variant: 'destructive' });
      return;
    }

    const startDateTime = allDay
      ? new Date(`${startDate}T00:00:00`).toISOString()
      : new Date(`${startDate}T${startTime}:00`).toISOString();
    const endDateTime = allDay
      ? new Date(`${endDate}T23:59:59`).toISOString()
      : new Date(`${endDate}T${endTime}:00`).toISOString();

    mutation.mutate({
      title,
      description: description || null,
      start_time: startDateTime,
      end_time: endDateTime,
      location: location || null,
      meeting_link: meetingLink || null,
      color,
      all_day: allDay,
      recurrence: recurrence === 'none' ? null : recurrence,
      reminder_minutes: parseInt(reminderMinutes),
      created_by: user?.id,
    });
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarIcon className="h-5 w-5 text-primary" />
            {event ? 'Editar Evento' : 'Novo Evento'}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Título */}
          <div>
            <Label htmlFor="title">Título *</Label>
            <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Nome do evento" />
          </div>

          {/* Dia todo */}
          <div className="flex items-center gap-2">
            <Switch checked={allDay} onCheckedChange={setAllDay} id="allDay" />
            <Label htmlFor="allDay">Dia inteiro</Label>
          </div>

          {/* Datas e Horários */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="flex items-center gap-1"><CalendarIcon className="h-3.5 w-3.5" /> Início *</Label>
              <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
              {!allDay && <Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="mt-1" />}
            </div>
            <div>
              <Label className="flex items-center gap-1"><CalendarIcon className="h-3.5 w-3.5" /> Término *</Label>
              <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
              {!allDay && <Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className="mt-1" />}
            </div>
          </div>

          {/* Descrição */}
          <div>
            <Label>Descrição</Label>
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Detalhes do evento..." rows={3} />
          </div>

          {/* Local e Link */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> Local</Label>
              <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Sala, endereço..." />
            </div>
            <div>
              <Label className="flex items-center gap-1"><Link2 className="h-3.5 w-3.5" /> Link da Reunião</Label>
              <Input value={meetingLink} onChange={(e) => setMeetingLink(e.target.value)} placeholder="https://meet.google.com/..." />
            </div>
          </div>

          {/* Cor, Recorrência, Lembrete */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label className="flex items-center gap-1"><Palette className="h-3.5 w-3.5" /> Cor</Label>
              <div className="flex flex-wrap gap-1.5 mt-1">
                {COLORS.map((c) => (
                  <button
                    key={c.value}
                    onClick={() => setColor(c.value)}
                    className={`w-6 h-6 rounded-full border-2 transition-transform ${color === c.value ? 'border-foreground scale-110' : 'border-transparent'}`}
                    style={{ backgroundColor: c.value }}
                    title={c.label}
                  />
                ))}
              </div>
            </div>
            <div>
              <Label className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> Recorrência</Label>
              <Select value={recurrence} onValueChange={setRecurrence}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Nenhuma</SelectItem>
                  <SelectItem value="daily">Diária</SelectItem>
                  <SelectItem value="weekly">Semanal</SelectItem>
                  <SelectItem value="monthly">Mensal</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="flex items-center gap-1"><Bell className="h-3.5 w-3.5" /> Lembrete</Label>
              <Select value={reminderMinutes} onValueChange={setReminderMinutes}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="0">Sem lembrete</SelectItem>
                  <SelectItem value="5">5 minutos</SelectItem>
                  <SelectItem value="15">15 minutos</SelectItem>
                  <SelectItem value="30">30 minutos</SelectItem>
                  <SelectItem value="60">1 hora</SelectItem>
                  <SelectItem value="1440">1 dia</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Convites - só aparece após salvar */}
          {savedEventId && (
            <InviteSection eventId={savedEventId} />
          )}
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={handleClose}>Cancelar</Button>
          <Button onClick={handleSubmit} disabled={mutation.isPending}>
            {mutation.isPending ? 'Salvando...' : savedEventId && !event ? 'Salvo ✓' : event ? 'Atualizar' : 'Criar Evento'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
