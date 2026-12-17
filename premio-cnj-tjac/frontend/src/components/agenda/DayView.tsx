import { useMemo } from 'react';
import { isSameDay, isToday, format, parseISO, set as setDate } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { AgendaEvent } from '@/pages/Agenda';

interface DayViewProps {
  currentDate: Date;
  events: AgendaEvent[];
  onDateClick: (date: Date) => void;
  onEventClick: (event: AgendaEvent) => void;
}

const HOURS = Array.from({ length: 24 }, (_, i) => i);

export function DayView({ currentDate, events, onDateClick, onEventClick }: DayViewProps) {
  const dayEvents = useMemo(
    () => events.filter((e) => isSameDay(parseISO(e.start_time), currentDate)),
    [events, currentDate]
  );

  const getEventsForHour = (hour: number) =>
    dayEvents.filter((e) => parseISO(e.start_time).getHours() === hour);

  const allDayEvents = dayEvents.filter((e) => e.all_day);

  return (
    <div className="overflow-auto max-h-[600px]">
      {/* All-day events */}
      {allDayEvents.length > 0 && (
        <div className="p-2 border-b border-border bg-muted/20">
          <span className="text-xs font-semibold text-muted-foreground mr-2">DIA TODO</span>
          <div className="flex flex-wrap gap-1 mt-1">
            {allDayEvents.map((event) => (
              <button
                key={event.id}
                onClick={() => onEventClick(event)}
                className="px-2 py-1 rounded text-xs font-medium"
                style={{ backgroundColor: event.color + '20', color: event.color }}
              >
                {event.title}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Hourly grid */}
      <div>
        {HOURS.map((hour) => {
          const hourEvents = getEventsForHour(hour);
          return (
            <div
              key={hour}
              onClick={() => onDateClick(setDate(currentDate, { hours: hour, minutes: 0 }))}
              className="flex border-b border-border min-h-[56px] cursor-pointer hover:bg-muted/30 transition-colors"
            >
              <div className="w-16 flex-shrink-0 pr-2 py-1 text-right border-r border-border">
                <span className="text-xs text-muted-foreground">{String(hour).padStart(2, '0')}:00</span>
              </div>
              <div className="flex-1 p-1 space-y-0.5">
                {hourEvents.map((event) => (
                  <button
                    key={event.id}
                    onClick={(e) => { e.stopPropagation(); onEventClick(event); }}
                    className="w-full text-left px-2 py-1 rounded text-sm font-medium"
                    style={{ backgroundColor: event.color + '20', color: event.color, borderLeft: `3px solid ${event.color}` }}
                  >
                    <span className="font-semibold">{event.title}</span>
                    {event.location && <span className="ml-2 text-xs opacity-70">📍 {event.location}</span>}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
