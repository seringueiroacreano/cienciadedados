import { useMemo } from 'react';
import { motion } from 'framer-motion';
import { ClipboardList, CheckCircle2, Clock, AlertTriangle, TrendingUp, Target, Percent } from 'lucide-react';
import type { Acao } from '@/types/cnj';
import { cn } from '@/lib/utils';

interface Props {
  acoes: Acao[];
}

export function DashboardDetalhadoKPIs({ acoes }: Props) {
  const stats = useMemo(() => {
    const total = acoes.length;
    const concluidas = acoes.filter(a => a.status === 'concluida').length;
    const emExecucao = acoes.filter(a => a.status === 'em_execucao').length;
    const atrasadas = acoes.filter(a => a.status === 'atrasada').length;
    const planejadas = acoes.filter(a => a.status === 'planejada').length;
    const avgExecucao = total > 0
      ? Math.round(acoes.reduce((sum, a) => sum + a.percentual_execucao, 0) / total)
      : 0;
    const noPrazo = total > 0 ? Math.round(((total - atrasadas) / total) * 100) : 0;

    return { total, concluidas, emExecucao, atrasadas, planejadas, avgExecucao, noPrazo };
  }, [acoes]);

  const cards = [
    { title: 'Total de Ações', value: stats.total, icon: ClipboardList, color: 'text-primary', bg: 'bg-primary/10' },
    { title: 'Concluídas', value: stats.concluidas, icon: CheckCircle2, color: 'text-status-success', bg: 'bg-status-success/10', subtitle: stats.total > 0 ? `${Math.round((stats.concluidas / stats.total) * 100)}%` : '0%' },
    { title: 'Em Execução', value: stats.emExecucao, icon: Clock, color: 'text-status-info', bg: 'bg-status-info/10' },
    { title: 'Atrasadas', value: stats.atrasadas, icon: AlertTriangle, color: 'text-status-danger', bg: 'bg-status-danger/10' },
    { title: 'Planejadas', value: stats.planejadas, icon: Target, color: 'text-muted-foreground', bg: 'bg-muted' },
    { title: 'Execução Média', value: `${stats.avgExecucao}%`, icon: TrendingUp, color: 'text-primary', bg: 'bg-primary/10' },
    { title: 'No Prazo', value: `${stats.noPrazo}%`, icon: Percent, color: 'text-status-success', bg: 'bg-status-success/10' },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-2 md:gap-3 mb-6 md:mb-8">
      {cards.map((card, i) => (
        <motion.div
          key={card.title}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: i * 0.05 }}
          className="bg-card rounded-xl border border-border p-4 shadow-card hover:shadow-elevated transition-shadow"
        >
          <div className="flex items-center gap-2 mb-2">
            <div className={cn('p-1.5 rounded-lg', card.bg)}>
              <card.icon className={cn('w-4 h-4', card.color)} />
            </div>
          </div>
          <p className="text-2xl font-bold text-foreground">{card.value}</p>
          <p className="text-xs text-muted-foreground mt-1">{card.title}</p>
          {card.subtitle && (
            <p className="text-xs text-status-success font-medium">{card.subtitle} do total</p>
          )}
        </motion.div>
      ))}
    </div>
  );
}
