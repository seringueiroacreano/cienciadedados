import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { EixoCNJ, EIXO_LABELS } from '@/types/cnj';

interface SemaforoEixoProps {
  eixo: EixoCNJ;
  total: number;
  concluidas: number;
  atrasadas: number;
  percentual: number;
  status: 'success' | 'warning' | 'danger';
  delay?: number;
}

const statusColors = {
  success: 'bg-status-success',
  warning: 'bg-status-warning',
  danger: 'bg-status-danger',
};

const eixoColors: Record<EixoCNJ, string> = {
  governanca: 'bg-eixo-governanca',
  produtividade: 'bg-eixo-produtividade',
  transparencia: 'bg-eixo-transparencia',
  tecnologia: 'bg-eixo-tecnologia',
};

const statusTextColors = {
  success: 'text-status-success',
  warning: 'text-status-warning',
  danger: 'text-status-danger',
};

export function SemaforoEixo({ eixo, total, concluidas, atrasadas, percentual, status, delay = 0 }: SemaforoEixoProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay }}
      className="bg-card rounded-2xl p-5 shadow-card hover:shadow-elevated transition-all duration-300 border-0"
    >
      <div className="flex items-center gap-4">
        {/* Status dot */}
        <div className="relative shrink-0">
          <div className={cn('w-3 h-3 rounded-full', statusColors[status])} />
          <div className={cn('absolute inset-0 w-3 h-3 rounded-full animate-ping opacity-30', statusColors[status])} />
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-0.5">
            <div className={cn('w-2 h-2 rounded-full', eixoColors[eixo])} />
            <h4 className="font-semibold text-foreground text-sm truncate">{EIXO_LABELS[eixo]}</h4>
          </div>
          <p className="text-xs text-muted-foreground">
            {concluidas}/{total} concluídas
            {atrasadas > 0 && (
              <span className="text-status-danger ml-1.5">• {atrasadas} atrasada(s)</span>
            )}
          </p>
        </div>

        {/* Percentual */}
        <div className="text-right shrink-0">
          <p className={cn('text-2xl font-bold tabular-nums', statusTextColors[status])}>{percentual}%</p>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="mt-3 h-1.5 bg-muted rounded-full overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${percentual}%` }}
          transition={{ duration: 0.8, delay: delay + 0.2 }}
          className={cn('h-full rounded-full', eixoColors[eixo])}
        />
      </div>
    </motion.div>
  );
}
