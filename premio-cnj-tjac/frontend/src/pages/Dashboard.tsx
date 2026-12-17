import { useEdicao } from '@/hooks/useEdicao';
import { MainLayout } from '@/components/layout/MainLayout';
import { StatCard } from '@/components/dashboard/StatCard';
import { SemaforoEixo } from '@/components/dashboard/SemaforoEixo';
import { ProgressChart } from '@/components/dashboard/ProgressChart';
import { RecentActions } from '@/components/dashboard/RecentActions';
import { IndicadoresPanel } from '@/components/dashboard/IndicadoresPanel';
import { getEstatisticasGerais, getEstatisticasPorEixo } from '@/data/mockData';
import { ClipboardList, CheckCircle2, Clock, AlertTriangle, TrendingUp } from 'lucide-react';
import { motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Acao } from '@/types/cnj';
import { Skeleton } from '@/components/ui/skeleton';

export default function Dashboard() {
  const { edicao } = useEdicao();
  const { data: acoes = [], isLoading } = useQuery({
    queryKey: ['acoes-dashboard', edicao],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('acoes').select('*').order('updated_at', { ascending: false });
      if (error) throw error;
      return data as Acao[];
    },
    refetchInterval: 60000,
  });

  const stats = getEstatisticasGerais(acoes);
  const estatisticasEixo = getEstatisticasPorEixo(acoes);

  if (isLoading) {
    return (
      <MainLayout title="Dashboard Executivo" subtitle={`Prêmio CNJ de Qualidade ${edicao} — TJAC`}>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
          {[1, 2, 3, 4, 5].map(i => <Skeleton key={i} className="h-28 rounded-2xl" />)}
        </div>
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <div className="xl:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-28 rounded-2xl" />)}
          </div>
          <Skeleton className="h-72 rounded-2xl" />
        </div>
      </MainLayout>
    );
  }

  if (acoes.length === 0) {
    return (
      <MainLayout title="Dashboard Executivo" subtitle={`Prêmio CNJ de Qualidade ${edicao} — TJAC`}>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
          <StatCard title="Total de Ações" value={0} icon={<ClipboardList className="w-5 h-5 text-primary" />} delay={0} />
          <StatCard title="Concluídas" value={0} subtitle="0%" icon={<CheckCircle2 className="w-5 h-5 text-status-success" />} variant="success" delay={0.05} />
          <StatCard title="Em Execução" value={0} icon={<Clock className="w-5 h-5 text-status-info" />} delay={0.1} />
          <StatCard title="Atrasadas" value={0} icon={<AlertTriangle className="w-5 h-5 text-status-danger" />} delay={0.15} />
          <StatCard title="Execução Média" value="0%" icon={<TrendingUp className="w-5 h-5 text-primary" />} delay={0.2} />
        </div>
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
          className="flex flex-col items-center justify-center py-16">
          <div className="w-20 h-20 rounded-2xl bg-muted flex items-center justify-center mb-5">
            <ClipboardList className="w-10 h-10 text-muted-foreground/40" />
          </div>
          <h3 className="text-lg font-semibold text-foreground mb-1">Nenhuma ação cadastrada</h3>
          <p className="text-sm text-muted-foreground text-center max-w-md">
            Acesse a <strong>Administração</strong> para cadastrar as ações do Prêmio CNJ de Qualidade.
          </p>
        </motion.div>
      </MainLayout>
    );
  }

  return (
    <MainLayout title="Dashboard Executivo" subtitle={`Prêmio CNJ de Qualidade ${edicao} — TJAC`}>
      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
        <StatCard title="Total de Ações" value={stats.total} icon={<ClipboardList className="w-5 h-5 text-primary" />} delay={0} />
        <StatCard title="Concluídas" value={stats.concluidas} subtitle={`${stats.percentualConcluido}%`}
          icon={<CheckCircle2 className="w-5 h-5 text-status-success" />} variant="success" delay={0.05} />
        <StatCard title="Em Execução" value={stats.emExecucao} icon={<Clock className="w-5 h-5 text-status-info" />} delay={0.1} />
        <StatCard title="Atrasadas" value={stats.atrasadas}
          icon={<AlertTriangle className="w-5 h-5 text-status-danger" />} variant={stats.atrasadas > 0 ? 'danger' : 'default'} delay={0.15} />
        <StatCard title="Execução Média" value={`${stats.percentualMedioExecucao}%`} icon={<TrendingUp className="w-5 h-5 text-primary" />} delay={0.2} />
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }} className="xl:col-span-2">
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">Status por Eixo CNJ</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {estatisticasEixo.map((eixo, index) => (
              <SemaforoEixo key={eixo.eixo} eixo={eixo.eixo} total={eixo.total} concluidas={eixo.concluidas}
                atrasadas={eixo.atrasadas} percentual={eixo.percentual} status={eixo.status} delay={index * 0.08} />
            ))}
          </div>
        </motion.div>
        <ProgressChart concluidas={stats.concluidas} emExecucao={stats.emExecucao} atrasadas={stats.atrasadas} planejadas={stats.planejadas} />
      </div>

      {/* Indicadores + Recent */}
      <div className="mt-8 grid grid-cols-1 xl:grid-cols-2 gap-6">
        <IndicadoresPanel />
        <RecentActions acoes={acoes} />
      </div>
    </MainLayout>
  );
}
