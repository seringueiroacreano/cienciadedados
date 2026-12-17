import { motion } from 'framer-motion';
import { ArrowRight, Clock, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Acao, STATUS_LABELS, EIXO_LABELS } from '@/types/cnj';
import { cn } from '@/lib/utils';

interface RecentActionsProps {
  acoes: Acao[];
}

const statusIcons = {
  planejada: Clock,
  em_execucao: Clock,
  concluida: CheckCircle2,
  atrasada: AlertTriangle,
};

const statusStyles = {
  planejada: 'bg-muted text-muted-foreground',
  em_execucao: 'bg-status-info/10 text-status-info',
  concluida: 'bg-status-success/10 text-status-success',
  atrasada: 'bg-status-danger/10 text-status-danger',
};

export function RecentActions({ acoes }: RecentActionsProps) {
  const recentAcoes = acoes.slice(0, 5);

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.2 }}
      className="bg-card rounded-2xl shadow-card border-0"
    >
      <div className="flex items-center justify-between p-5 pb-3">
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Ações Recentes</h3>
        <Link to="/plano-acao">
          <Button variant="ghost" size="sm" className="gap-1 text-xs text-primary hover:text-primary rounded-xl h-8">
            Ver todas <ArrowRight className="w-3.5 h-3.5" />
          </Button>
        </Link>
      </div>

      <div className="divide-y divide-border/50">
        {recentAcoes.map((acao, index) => {
          const StatusIcon = statusIcons[acao.status];
          return (
            <motion.div
              key={acao.id}
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.25, delay: index * 0.06 }}
              className="px-5 py-3.5 hover:bg-muted/40 transition-colors"
            >
              <div className="flex items-start gap-3">
                <div className={cn('p-1.5 rounded-lg mt-0.5', statusStyles[acao.status])}>
                  <StatusIcon className="w-3.5 h-3.5" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-foreground text-sm truncate">{acao.descricao}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <Badge variant="outline" className="text-[10px] border-border/50 px-1.5 py-0">
                      {EIXO_LABELS[acao.eixo]}
                    </Badge>
                    <span className="text-[11px] text-muted-foreground truncate">
                      {acao.unidade_responsavel}
                    </span>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <Badge className={cn('text-[10px] font-medium', statusStyles[acao.status])}>
                    {STATUS_LABELS[acao.status]}
                  </Badge>
                  <p className="text-[11px] text-muted-foreground mt-1 tabular-nums">{acao.percentual_execucao}%</p>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>
    </motion.div>
  );
}
