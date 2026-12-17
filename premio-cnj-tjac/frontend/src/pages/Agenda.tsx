import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Navigate } from 'react-router-dom';
import { MainLayout } from '@/components/layout/MainLayout';
import { CalendarHeader } from '@/components/agenda/CalendarHeader';
import { MonthView } from '@/components/agenda/MonthView';
import { WeekView } from '@/components/agenda/WeekView';
import { DayView } from '@/components/agenda/DayView';
import { EventDialog } from '@/components/agenda/EventDialog';
import { EventDetailDialog } from '@/components/agenda/EventDetailDialog';
import { useToast } from '@/hooks/use-toast';
import { generateRelatorioReunioes } from '@/lib/agendaReportUtils';
import {
  startOfMonth, endOfMonth, startOfWeek, endOfWeek,
  addMonths, subMonths, addWeeks, subWeeks, addDays, subDays,
  format,
} from 'date-fns';

export type CalendarView = 'month' | 'week' | 'day';

export interface AgendaEvent {
  id: string;
  title: string;
  description: string | null;
  start_time: string;
  end_time: string;
  location: string | null;
  meeting_link: string | null;
  color: string;
  all_day: boolean;
  recurrence: string | null;
  reminder_minutes: number;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface AgendaInvite {
  id: string;
  event_id: string;
  email: string;
  name: string | null;
  status: string;
  token: string;
  responded_at: string | null;
  created_at: string;
}

export default function Agenda() {
  const { user, loading } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [view, setView] = useState<CalendarView>('month');
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [editEvent, setEditEvent] = useState<AgendaEvent | null>(null);
  const [viewEvent, setViewEvent] = useState<AgendaEvent | null>(null);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);

  const dateRange = useMemo(() => {
    if (view === 'month') {
      const start = startOfWeek(startOfMonth(currentDate), { weekStartsOn: 0 });
      const end = endOfWeek(endOfMonth(currentDate), { weekStartsOn: 0 });
      return { start, end };
    } else if (view === 'week') {
      const start = startOfWeek(currentDate, { weekStartsOn: 0 });
      const end = endOfWeek(currentDate, { weekStartsOn: 0 });
      return { start, end };
    } else {
      return { start: currentDate, end: currentDate };
    }
  }, [currentDate, view]);

  const { data: events = [], isLoading } = useQuery({
    queryKey: ['agenda-events', format(dateRange.start, 'yyyy-MM-dd'), format(dateRange.end, 'yyyy-MM-dd')],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('agenda_events')
        .select('*')
        .gte('start_time', dateRange.start.toISOString())
        .lte('start_time', dateRange.end.toISOString())
        .order('start_time', { ascending: true });
      if (error) throw error;
      return data as AgendaEvent[];
    },
    enabled: !!user,
  });

  const deleteMutation = useMutation({
    mutationFn: async (eventId: string) => {
      const { error } = await supabase.from('agenda_events').delete().eq('id', eventId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['agenda-events'] });
      toast({ title: 'Evento excluído com sucesso' });
    },
  });

  if (loading) return <div className="flex items-center justify-center h-screen"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" /></div>;
  if (!user) return <Navigate to="/login" replace />;

  const navigateDate = (direction: 'prev' | 'next') => {
    if (view === 'month') setCurrentDate(direction === 'next' ? addMonths(currentDate, 1) : subMonths(currentDate, 1));
    else if (view === 'week') setCurrentDate(direction === 'next' ? addWeeks(currentDate, 1) : subWeeks(currentDate, 1));
    else setCurrentDate(direction === 'next' ? addDays(currentDate, 1) : subDays(currentDate, 1));
  };

  const handleDateClick = (date: Date) => {
    setSelectedDate(date);
    setCreateDialogOpen(true);
  };

  const handleEventClick = (event: AgendaEvent) => {
    setViewEvent(event);
  };

  const handleEditEvent = (event: AgendaEvent) => {
    setViewEvent(null);
    setEditEvent(event);
    setCreateDialogOpen(true);
  };

  const handleDeleteEvent = (eventId: string) => {
    deleteMutation.mutate(eventId);
    setViewEvent(null);
  };

  const handleCloseCreateDialog = () => {
    setCreateDialogOpen(false);
    setEditEvent(null);
    setSelectedDate(null);
  };

  const handleExportReport = async () => {
    try {
      const { data, error } = await supabase
        .from('agenda_events')
        .select('*')
        .order('start_time', { ascending: true });
      if (error) throw error;
      generateRelatorioReunioes(data as AgendaEvent[]);
      toast({ title: 'Relatório gerado com sucesso!' });
    } catch {
      toast({ title: 'Erro ao gerar relatório', variant: 'destructive' });
    }
  };

  return (
    <MainLayout title="Agenda" subtitle="Calendário de eventos e reuniões">
      <div className="bg-card rounded-xl shadow-sm border border-border overflow-hidden">
        <CalendarHeader
          currentDate={currentDate}
          view={view}
          onViewChange={setView}
          onNavigate={navigateDate}
          onToday={() => setCurrentDate(new Date())}
          onNewEvent={() => { setSelectedDate(new Date()); setCreateDialogOpen(true); }}
          onExportReport={handleExportReport}
        />

        <div className="min-h-[600px]">
          {view === 'month' && (
            <MonthView
              currentDate={currentDate}
              events={events}
              onDateClick={handleDateClick}
              onEventClick={handleEventClick}
            />
          )}
          {view === 'week' && (
            <WeekView
              currentDate={currentDate}
              events={events}
              onDateClick={handleDateClick}
              onEventClick={handleEventClick}
            />
          )}
          {view === 'day' && (
            <DayView
              currentDate={currentDate}
              events={events}
              onDateClick={handleDateClick}
              onEventClick={handleEventClick}
            />
          )}
        </div>
      </div>

      <EventDialog
        open={createDialogOpen}
        onClose={handleCloseCreateDialog}
        event={editEvent}
        defaultDate={selectedDate}
      />

      <EventDetailDialog
        event={viewEvent}
        onClose={() => setViewEvent(null)}
        onEdit={handleEditEvent}
        onDelete={handleDeleteEvent}
      />
    </MainLayout>
  );
}
