import { useMemo } from 'react';
import {
  startOfWeek, endOfWeek, eachDayOfInterval, eachHourOfInterval,
  isSameDay, isToday, format, parseISO, set as setDate, startOfDay, endOfDay,
} from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { AgendaEvent } from '@/pages/Agenda';

interface WeekViewProps {
  currentDate: Date;
  events: AgendaEvent[];
  onDateClick: (date: Date) => void;
  onEventClick: (event: AgendaEvent) => void;
}

const HOURS = Array.from({ length: 24 }, (_, i) => i);

export function WeekView({ currentDate, events, onDateClick, onEventClick }: WeekViewProps) {
  const days = useMemo(() => {
    const start = startOfWeek(currentDate, { weekStartsOn: 0 });
    const end = endOfWeek(currentDate, { weekStartsOn: 0 });
    return eachDayOfInterval({ start, end });
  }, [currentDate]);

  const getEventsForDayHour = (day: Date, hour: number) => {
    return events.filter((event) => {
      const eventStart = parseISO(event.start_time);
      return isSameDay(eventStart, day) && eventStart.getHours() === hour;
    });
  };

  return (
    <div className="overflow-auto max-h-[600px]">
      {/* Header */}
      <div className="grid grid-cols-[60px_repeat(7,1fr)] sticky top-0 bg-card z-10 border-b border-border">
        <div className="border-r border-border" />
        {days.map((day, i) => (
          <div
            key={i}
            className={cn(
              'text-center py-2 border-r border-border',
              isToday(day) && 'bg-primary/5'
            )}
          >
            <div className="text-xs text-muted-foreground uppercase">
              {format(day, 'EEE', { locale: ptBR })}
            </div>
            <div className={cn(
              'text-lg font-semibold w-8 h-8 mx-auto flex items-center justify-center rounded-full',
              isToday(day) && 'bg-primary text-primary-foreground'
            )}>
              {format(day, 'd')}
            </div>
          </div>
        ))}
      </div>

      {/* Time grid */}
      <div className="grid grid-cols-[60px_repeat(7,1fr)]">
        {HOURS.map((hour) => (
          <div key={hour} className="contents">
            <div className="border-r border-b border-border pr-2 py-1 text-right">
              <span className="text-xs text-muted-foreground">{String(hour).padStart(2, '0')}:00</span>
            </div>
            {days.map((day, di) => {
              const hourEvents = getEventsForDayHour(day, hour);
              return (
                <div
                  key={di}
                  onClick={() => onDateClick(setDate(day, { hours: hour, minutes: 0 }))}
                  className={cn(
                    'border-r border-b border-border min-h-[48px] p-0.5 cursor-pointer hover:bg-muted/30 transition-colors',
                    isToday(day) && 'bg-primary/[0.02]'
                  )}
                >
                  {hourEvents.map((event) => (
                    <button
                      key={event.id}
                      onClick={(e) => { e.stopPropagation(); onEventClick(event); }}
                      className="w-full text-left px-1.5 py-0.5 rounded text-xs font-medium truncate"
                      style={{ backgroundColor: event.color + '30', color: event.color, borderLeft: `3px solid ${event.color}` }}
                    >
                      {event.title}
                    </button>
                  ))}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
