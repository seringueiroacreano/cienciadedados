import { useEdicao } from '@/hooks/useEdicao';
import { useState, useMemo } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Acao } from '@/types/cnj';
import { useAuth } from '@/hooks/useAuth';
import { DashboardDetalhadoKPIs } from '@/components/dashboard-detalhado/KPICards';
import { DashboardDetalhadoCharts } from '@/components/dashboard-detalhado/Charts';
import { DashboardDetalhadoSpreadsheet } from '@/components/dashboard-detalhado/Spreadsheet';
import { PremioKPIs } from '@/components/dashboard-detalhado/PremioKPIs';
import { PremioCharts } from '@/components/dashboard-detalhado/PremioCharts';
import { PremioSpreadsheet } from '@/components/dashboard-detalhado/PremioSpreadsheet';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent } from '@/components/ui/card';
import { Building2 } from 'lucide-react';
import { motion } from 'framer-motion';

export default function DashboardDetalhado() {
  const [selectedUnidade, setSelectedUnidade] = useState<string>('todas');
  const { isAdmin } = useAuth();
  const { edicao } = useEdicao();
  const queryClient = useQueryClient();

  const { data: acoes = [], isLoading } = useQuery({
    queryKey: ['acoes-detalhado'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('acoes')
        .select('*')
        .order('unidade_responsavel', { ascending: true });
      if (error) throw error;
      return data as Acao[];
    },
    refetchInterval: 60000,
  });

  // Get unidades from both acoes and itens_premio
  const { data: setoresPremio = [] } = useQuery({
    queryKey: ['setores-premio'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('itens_premio')
        .select('setor_responsavel');
      if (error) throw error;
      return Array.from(new Set(((data || []) as any[]).map(d => d.setor_responsavel as string))).sort() as string[];
    },
  });

  const unidades = useMemo(() => {
    const set = new Set([
      ...acoes.map(a => a.unidade_responsavel),
      ...setoresPremio,
    ]);
    return (Array.from(set) as string[]).sort();
  }, [acoes, setoresPremio]);

  const filteredAcoes = useMemo(() => {
    if (selectedUnidade === 'todas') return acoes;
    return acoes.filter(a => a.unidade_responsavel === selectedUnidade);
  }, [acoes, selectedUnidade]);

  if (isLoading) {
    return (
      <MainLayout title="Dashboard Detalhado" subtitle="Gestão por Unidade Responsável">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {[1, 2, 3, 4].map(i => (
            <Card key={i}><CardContent className="p-6"><Skeleton className="h-20 w-full" /></CardContent></Card>
          ))}
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout title="Dashboard Detalhado" subtitle="Gestão por Unidade Responsável">
      {/* Filtro por Unidade */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-4 md:mb-6 flex items-center gap-2 md:gap-3"
      >
        <Building2 className="w-5 h-5 text-primary flex-shrink-0" />
        <span className="font-medium text-foreground hidden sm:inline">Unidade Responsável:</span>
        <Select value={selectedUnidade} onValueChange={setSelectedUnidade}>
          <SelectTrigger className="w-full sm:w-[300px]">
            <SelectValue placeholder="Selecione a unidade" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todas">Todas as Unidades</SelectItem>
            {unidades.map(u => (
              <SelectItem key={u} value={u}>{u}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </motion.div>

      <Tabs defaultValue="premio" className="space-y-6">
        <TabsList>
          <TabsTrigger value="premio">Prêmio CNJ {edicao}</TabsTrigger>
          <TabsTrigger value="acoes">Plano de Ação</TabsTrigger>
        </TabsList>

        <TabsContent value="premio" className="space-y-0">
          <PremioKPIs selectedUnidade={selectedUnidade} />
          <PremioCharts selectedUnidade={selectedUnidade} />
          <PremioSpreadsheet selectedUnidade={selectedUnidade} isAdmin={isAdmin} />
        </TabsContent>

        <TabsContent value="acoes" className="space-y-0">
          <DashboardDetalhadoKPIs acoes={filteredAcoes} />
          <DashboardDetalhadoCharts acoes={filteredAcoes} />
          <DashboardDetalhadoSpreadsheet
            acoes={filteredAcoes}
            isAdmin={isAdmin}
            onRefresh={() => queryClient.invalidateQueries({ queryKey: ['acoes-detalhado'] })}
          />
        </TabsContent>
      </Tabs>
    </MainLayout>
  );
}
