import { useMemo } from 'react';
import { motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Award, Trophy, Building2, BarChart3, CheckCircle2, Clock, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ItemPremio {
  id: string;
  numero: number;
  setor_responsavel: string;
  eixo: string;
  valor_premio: number;
  pontuacao_obtida?: number | null;
  pontuacao_maxima_cnj?: number | null;
  status: string;
}

interface Props {
  selectedUnidade: string;
}

export function PremioKPIs({ selectedUnidade }: Props) {
  const { data: itens = [] } = useQuery({
    queryKey: ['itens-premio-kpis'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('itens_premio')
        .select('id, numero, setor_responsavel, eixo, valor_premio, status, pontuacao_obtida, pontuacao_maxima_cnj')
        .order('numero');
      if (error) throw error;
      return data as ItemPremio[];
    },
    refetchInterval: 60000,
  });

  const filtered = useMemo(() => {
    if (selectedUnidade === 'todas') return itens;
    return itens.filter(i => i.setor_responsavel.includes(selectedUnidade));
  }, [itens, selectedUnidade]);

  const stats = useMemo(() => {
    const total = filtered.length;
    const concluidos = filtered.filter(i => i.status === 'concluido');
    // Havendo resultado oficial do CNJ (edição encerrada), usa a pontuação obtida e o máximo aplicável ao TJAC.
    const temResultado = filtered.some(i => i.pontuacao_obtida !== null && i.pontuacao_obtida !== undefined);
    const temMaximoCnj = filtered.some(i => i.pontuacao_maxima_cnj !== null && i.pontuacao_maxima_cnj !== undefined);
    const totalPontos = temMaximoCnj
      ? filtered.reduce((s, i) => s + (Number(i.pontuacao_maxima_cnj) || 0), 0)
      : filtered.reduce((s, i) => s + (i.valor_premio || 0), 0);
    const pontosConquistados = temResultado
      ? filtered.reduce((s, i) => s + (Number(i.pontuacao_obtida) || 0), 0)
      : concluidos.reduce((s, i) => s + (i.valor_premio || 0), 0);
    const emAndamento = filtered.filter(i => i.status === 'em_andamento').length;
    const pendentes = filtered.filter(i => i.status === 'pendente').length;
    const setores = new Set(filtered.map(i => i.setor_responsavel)).size;
    const eixos = new Set(filtered.map(i => i.eixo)).size;
    const percentConcluido = total > 0 ? Math.round((concluidos.length / total) * 100) : 0;

    return { total, totalPontos, pontosConquistados, concluidos: concluidos.length, emAndamento, pendentes, setores, eixos, percentConcluido };
  }, [filtered]);

  const cards = [
    { title: 'Total de Itens', value: stats.total, icon: Award, color: 'text-primary', bg: 'bg-primary/10' },
    { title: 'Pontuação Possível', value: `${stats.totalPontos} pts`, icon: Trophy, color: 'text-status-warning', bg: 'bg-status-warning/10' },
    { title: 'Pontos Conquistados', value: `${stats.pontosConquistados} pts`, icon: Trophy, color: 'text-status-success', bg: 'bg-status-success/10' },
    { title: 'Concluídos', value: stats.concluidos, icon: CheckCircle2, color: 'text-status-success', bg: 'bg-status-success/10', subtitle: `${stats.percentConcluido}%` },
    { title: 'Em Andamento', value: stats.emAndamento, icon: Clock, color: 'text-status-info', bg: 'bg-status-info/10' },
    { title: 'Pendentes', value: stats.pendentes, icon: AlertCircle, color: 'text-status-danger', bg: 'bg-status-danger/10' },
    { title: 'Setores Envolvidos', value: stats.setores, icon: Building2, color: 'text-primary', bg: 'bg-primary/10' },
    { title: 'Eixos', value: stats.eixos, icon: BarChart3, color: 'text-eixo-tecnologia', bg: 'bg-eixo-tecnologia/10' },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-8 gap-2 md:gap-3 mb-6 md:mb-8">
      {cards.map((card, i) => (
        <motion.div
          key={card.title}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: i * 0.04 }}
          className="bg-card rounded-xl border border-border p-3 shadow-card hover:shadow-elevated transition-shadow"
        >
          <div className={cn('p-1.5 rounded-lg w-fit mb-2', card.bg)}>
            <card.icon className={cn('w-4 h-4', card.color)} />
          </div>
          <p className="text-xl font-bold text-foreground">{card.value}</p>
          <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">{card.title}</p>
          {card.subtitle && (
            <p className="text-[10px] text-status-success font-medium">{card.subtitle} do total</p>
          )}
        </motion.div>
      ))}
    </div>
  );
}
