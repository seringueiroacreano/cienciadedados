import { motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { TrendingUp, TrendingDown, Minus, BarChart3, Target } from 'lucide-react';
import { EIXO_LABELS, EixoCNJ } from '@/types/cnj';
import { cn } from '@/lib/utils';

interface Indicador {
  id: string;
  nome: string;
  descricao: string;
  meta: number;
  valor_atual: number;
  unidade: string;
  eixo: EixoCNJ;
  polaridade?: string;
}

function calcPercentual(i: Indicador): number {
  if (i.meta <= 0) return 0;
  if (i.polaridade === 'menor_melhor') {
    if (i.valor_atual <= i.meta) return 100;
    return Math.round((i.meta / i.valor_atual) * 100);
  }
  return Math.round((i.valor_atual / i.meta) * 100);
}

const eixoStyles: Record<EixoCNJ, string> = {
  governanca: 'bg-eixo-governanca/10 text-eixo-governanca border-eixo-governanca/20',
  produtividade: 'bg-eixo-produtividade/10 text-eixo-produtividade border-eixo-produtividade/20',
  transparencia: 'bg-eixo-transparencia/10 text-eixo-transparencia border-eixo-transparencia/20',
  tecnologia: 'bg-eixo-tecnologia/10 text-eixo-tecnologia border-eixo-tecnologia/20',
};

export function IndicadoresPanel() {
  const { data: indicadores = [], isLoading } = useQuery({
    queryKey: ['indicadores-dashboard'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('indicadores').select('*').order('nome', { ascending: true });
      if (error) throw error;
      return data as Indicador[];
    },
    refetchInterval: 60000,
  });

  if (isLoading) {
    return (
      <Card className="border-0 shadow-card">
        <CardHeader><CardTitle className="flex items-center gap-2"><BarChart3 className="w-5 h-5 text-primary" />Indicadores</CardTitle></CardHeader>
        <CardContent><div className="space-y-3">{[1, 2, 3].map(i => <Skeleton key={i} className="h-16 rounded-xl" />)}</div></CardContent>
      </Card>
    );
  }

  if (indicadores.length === 0) {
    return (
      <Card className="border-0 shadow-card">
        <CardHeader><CardTitle className="flex items-center gap-2"><BarChart3 className="w-5 h-5 text-primary" />Indicadores</CardTitle></CardHeader>
        <CardContent>
          <div className="text-center py-8 text-muted-foreground">
            <BarChart3 className="w-10 h-10 mx-auto mb-3 opacity-20" />
            <p className="text-sm">Nenhum indicador cadastrado</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.3 }}>
      <Card className="border-0 shadow-card">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <div className="p-1.5 rounded-lg bg-primary/10"><BarChart3 className="w-4 h-4 text-primary" /></div>
            Indicadores de Desempenho
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {indicadores.slice(0, 5).map((indicador, index) => {
            const percentual = calcPercentual(indicador);
            const isAbove = percentual >= 100;
            const isNear = percentual >= 70 && percentual < 100;
            const statusColor = isAbove ? 'text-status-success' : isNear ? 'text-status-warning' : 'text-status-danger';
            const statusBg = isAbove ? 'bg-status-success' : isNear ? 'bg-status-warning' : 'bg-status-danger';
            const StatusIcon = isAbove ? TrendingUp : isNear ? Minus : TrendingDown;

            return (
              <motion.div
                key={indicador.id}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.25, delay: index * 0.04 }}
                className="p-3 rounded-xl bg-muted/30 hover:bg-muted/50 transition-colors"
              >
                <div className="flex items-center justify-between gap-3 mb-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h4 className="font-medium text-foreground text-sm truncate">{indicador.nome}</h4>
                      <Badge variant="outline" className={cn('text-[9px] uppercase tracking-wider font-semibold shrink-0 border', eixoStyles[indicador.eixo])}>
                        {EIXO_LABELS[indicador.eixo]}
                      </Badge>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <StatusIcon className={cn('w-3.5 h-3.5', statusColor)} />
                    <span className={cn('text-sm font-bold tabular-nums', statusColor)}>{percentual}%</span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                    <div className={cn('h-full rounded-full transition-all duration-700', statusBg)} style={{ width: `${Math.min(percentual, 100)}%` }} />
                  </div>
                  <span className="text-[11px] text-muted-foreground whitespace-nowrap tabular-nums">
                    {indicador.valor_atual}{indicador.unidade} / {indicador.meta}{indicador.unidade}
                  </span>
                </div>
              </motion.div>
            );
          })}
        </CardContent>
      </Card>
    </motion.div>
  );
}
