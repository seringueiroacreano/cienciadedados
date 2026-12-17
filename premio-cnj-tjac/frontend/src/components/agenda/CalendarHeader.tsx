import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { ChevronLeft, ChevronRight, Plus, Calendar as CalendarIcon, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CalendarView } from '@/pages/Agenda';

interface CalendarHeaderProps {
  currentDate: Date;
  view: CalendarView;
  onViewChange: (view: CalendarView) => void;
  onNavigate: (direction: 'prev' | 'next') => void;
  onToday: () => void;
  onNewEvent: () => void;
  onExportReport?: () => void;
}

export function CalendarHeader({ currentDate, view, onViewChange, onNavigate, onToday, onNewEvent, onExportReport }: CalendarHeaderProps) {
  const getTitle = () => {
    if (view === 'month') return format(currentDate, "MMMM 'de' yyyy", { locale: ptBR });
    if (view === 'week') return `Semana de ${format(currentDate, "dd 'de' MMMM", { locale: ptBR })}`;
    return format(currentDate, "EEEE, dd 'de' MMMM 'de' yyyy", { locale: ptBR });
  };

  return (
    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 border-b border-border">
      <div className="flex items-center gap-3">
        <CalendarIcon className="w-5 h-5 text-primary" />
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" aria-label="Período anterior" onClick={() => onNavigate('prev')} className="h-8 w-8">
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <h2 className="text-lg font-semibold capitalize min-w-[200px] text-center">{getTitle()}</h2>
          <Button variant="ghost" size="icon" aria-label="Próximo período" onClick={() => onNavigate('next')} className="h-8 w-8">
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
        <Button variant="outline" size="sm" onClick={onToday}>Hoje</Button>
      </div>

      <div className="flex items-center gap-2">
        <div className="flex rounded-lg border border-border overflow-hidden">
          {(['month', 'week', 'day'] as CalendarView[]).map((v) => (
            <button
              key={v}
              onClick={() => onViewChange(v)}
              className={`px-3 py-1.5 text-sm font-medium transition-colors ${
                view === v ? 'bg-primary text-primary-foreground' : 'bg-background hover:bg-muted text-foreground'
              }`}
            >
              {v === 'month' ? 'Mês' : v === 'week' ? 'Semana' : 'Dia'}
            </button>
          ))}
        </div>
        {onExportReport && (
          <Button onClick={onExportReport} size="sm" variant="outline" className="gap-1.5">
            <FileText className="h-4 w-4" />
            Relatório
          </Button>
        )}
        <Button onClick={onNewEvent} size="sm" className="gap-1.5">
          <Plus className="h-4 w-4" />
          Novo Evento
        </Button>
      </div>
    </div>
  );
}
