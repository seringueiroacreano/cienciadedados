import { useEdicao } from '@/hooks/useEdicao';
import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { MainLayout } from '@/components/layout/MainLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { EIXO_LABELS, EixoCNJ } from '@/types/cnj';
import { useAuth } from '@/hooks/useAuth';
import {
  TrendingUp, TrendingDown, Minus, Target, Plus, BarChart3,
  Activity, AlertTriangle, CheckCircle2, Filter, Search, Grid3X3, RefreshCw,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import {
  RadialBarChart, RadialBar, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Cell,
  PieChart, Pie,
} from 'recharts';
import MetasHeatmap from '@/components/indicadores/MetasHeatmap';
import AtualizacaoRapida from '@/components/indicadores/AtualizacaoRapida';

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

/** Calcula percentual de atingimento considerando a polaridade do indicador */
function calcPercentual(i: Indicador): number {
  if (i.meta <= 0) return 0;
  if (i.polaridade === 'menor_melhor') {
    // Menor é melhor: se valor <= meta, atingiu 100%. Quanto maior o valor, pior.
    if (i.valor_atual <= i.meta) return 100;
    // Proporcional inverso: meta/valor * 100
    return Math.round((i.meta / i.valor_atual) * 100);
  }
  return Math.round((i.valor_atual / i.meta) * 100);
}

function isMetaAtingida(i: Indicador): boolean {
  if (i.meta <= 0) return false;
  if (i.polaridade === 'menor_melhor') return i.valor_atual <= i.meta;
  return i.valor_atual >= i.meta;
}

const EIXO_COLORS: Record<EixoCNJ, string> = {
  governanca: 'hsl(345, 65%, 30%)',
  produtividade: 'hsl(217, 91%, 55%)',
  transparencia: 'hsl(142, 71%, 40%)',
  tecnologia: 'hsl(262, 83%, 58%)',
};

const EIXO_BG: Record<EixoCNJ, string> = {
  governanca: 'bg-eixo-governanca/10 text-eixo-governanca border-eixo-governanca/20',
  produtividade: 'bg-eixo-produtividade/10 text-eixo-produtividade border-eixo-produtividade/20',
  transparencia: 'bg-eixo-transparencia/10 text-eixo-transparencia border-eixo-transparencia/20',
  tecnologia: 'bg-eixo-tecnologia/10 text-eixo-tecnologia border-eixo-tecnologia/20',
};

export default function Indicadores() {
  const { isAdmin, canInsert } = useAuth();
  const { edicao } = useEdicao();
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterEixo, setFilterEixo] = useState<string>('todos');
  const [formData, setFormData] = useState({
    nome: '', descricao: '', meta: '', valor_atual: '', unidade: '%', eixo: 'governanca' as EixoCNJ,
  });

  const { data: indicadores = [], isLoading } = useQuery({
    queryKey: ['indicadores-page'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('indicadores').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      return data as Indicador[];
    },
  });

  const createMutation = useMutation({
    mutationFn: async (newIndicador: Omit<Indicador, 'id'>) => {
      const { data, error } = await supabase.from('indicadores').insert(newIndicador).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['indicadores-page'] });
      toast.success('Indicador criado com sucesso!');
      setDialogOpen(false);
      resetForm();
    },
    onError: () => toast.error('Erro ao criar indicador. Tente novamente.'),
  });

  const resetForm = () => setFormData({ nome: '', descricao: '', meta: '', valor_atual: '', unidade: '%', eixo: 'governanca' });

  const handleSubmit = () => {
    if (!formData.nome || !formData.descricao || !formData.meta) {
      toast.error('Preencha todos os campos obrigatórios');
      return;
    }
    createMutation.mutate({
      nome: formData.nome, descricao: formData.descricao,
      meta: parseFloat(formData.meta), valor_atual: parseFloat(formData.valor_atual) || 0,
      unidade: formData.unidade, eixo: formData.eixo,
    });
  };

  const filtered = useMemo(() => {
    return indicadores.filter(i => {
      const matchSearch = !searchTerm || i.nome.toLowerCase().includes(searchTerm.toLowerCase()) || i.descricao.toLowerCase().includes(searchTerm.toLowerCase());
      const matchEixo = filterEixo === 'todos' || i.eixo === filterEixo;
      return matchSearch && matchEixo;
    });
  }, [indicadores, searchTerm, filterEixo]);

  // KPI summary calculations
  const kpis = useMemo(() => {
    if (indicadores.length === 0) return null;
    const atingiram = indicadores.filter(i => isMetaAtingida(i)).length;
    const emRisco = indicadores.filter(i => {
      const p = calcPercentual(i);
      return p < 50;
    }).length;
    const avgProgress = indicadores.reduce((acc, i) => {
      const p = Math.min(calcPercentual(i), 100);
      return acc + p;
    }, 0) / indicadores.length;
    return { total: indicadores.length, atingiram, emRisco, avgProgress: Math.round(avgProgress) };
  }, [indicadores]);

  // Chart data
  const eixoChartData = useMemo(() => {
    const grouped: Record<string, { total: number; avg: number; sum: number }> = {};
    indicadores.forEach(i => {
      if (!grouped[i.eixo]) grouped[i.eixo] = { total: 0, avg: 0, sum: 0 };
      const p = Math.min(calcPercentual(i), 100);
      grouped[i.eixo].total++;
      grouped[i.eixo].sum += p;
    });
    return Object.entries(grouped).map(([eixo, d]) => ({
      name: EIXO_LABELS[eixo as EixoCNJ],
      eixo: eixo as EixoCNJ,
      value: Math.round(d.sum / d.total),
      count: d.total,
      fill: EIXO_COLORS[eixo as EixoCNJ],
    }));
  }, [indicadores]);

  if (isLoading) {
    return (
      <MainLayout title="Indicadores" subtitle="Painel de Desempenho">
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-28 rounded-2xl" />)}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map(i => <Skeleton key={i} className="h-64 rounded-2xl" />)}
          </div>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout title="Indicadores" subtitle={`Painel de Desempenho — Prêmio CNJ de Qualidade ${edicao}`}>
      <Tabs defaultValue="indicadores" className="space-y-6">
        <TabsList className="bg-card border border-border rounded-xl h-11 p-1">
          <TabsTrigger value="indicadores" className="rounded-lg data-[state=active]:bg-primary data-[state=active]:text-primary-foreground gap-2">
            <BarChart3 className="w-4 h-4" />
            Indicadores
          </TabsTrigger>
          <TabsTrigger value="metas" className="rounded-lg data-[state=active]:bg-primary data-[state=active]:text-primary-foreground gap-2">
            <Grid3X3 className="w-4 h-4" />
            Metas Nacionais
          </TabsTrigger>
          {isAdmin && (
            <TabsTrigger value="atualizacao" className="rounded-lg data-[state=active]:bg-primary data-[state=active]:text-primary-foreground gap-2">
              <RefreshCw className="w-4 h-4" />
              Atualização Rápida
            </TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="metas" className="mt-0">
          <MetasHeatmap />
        </TabsContent>

        {isAdmin && (
          <TabsContent value="atualizacao" className="mt-0">
            <AtualizacaoRapida />
          </TabsContent>
        )}

        <TabsContent value="indicadores" className="mt-0 space-y-6">
      {/* KPI Summary Row */}
      {kpis && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <KPISummaryCard
            label="Total de Indicadores"
            value={kpis.total}
            icon={<BarChart3 className="w-5 h-5" />}
            color="primary"
            delay={0}
          />
          <KPISummaryCard
            label="Metas Atingidas"
            value={kpis.atingiram}
            subtitle={`${Math.round((kpis.atingiram / kpis.total) * 100)}%`}
            icon={<CheckCircle2 className="w-5 h-5" />}
            color="success"
            delay={0.05}
          />
          <KPISummaryCard
            label="Em Risco"
            value={kpis.emRisco}
            icon={<AlertTriangle className="w-5 h-5" />}
            color="danger"
            delay={0.1}
          />
          <KPISummaryCard
            label="Progresso Médio"
            value={`${kpis.avgProgress}%`}
            icon={<Activity className="w-5 h-5" />}
            color="info"
            delay={0.15}
          />
        </div>
      )}

      {/* Charts Row */}
      {indicadores.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          {/* Radial Gauge - Overall Progress */}
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.1 }}>
            <Card className="h-full border-0 shadow-card bg-card">
              <CardContent className="p-6">
                <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">Progresso Geral</h3>
                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadialBarChart cx="50%" cy="50%" innerRadius="60%" outerRadius="90%" startAngle={180} endAngle={0}
                      data={[{ value: kpis?.avgProgress || 0, fill: 'hsl(var(--primary))' }]}>
                      <RadialBar dataKey="value" cornerRadius={12} background={{ fill: 'hsl(var(--muted))' }} />
                    </RadialBarChart>
                  </ResponsiveContainer>
                </div>
                <div className="text-center -mt-16">
                  <span className="text-4xl font-bold text-foreground">{kpis?.avgProgress || 0}%</span>
                  <p className="text-sm text-muted-foreground mt-1">da meta global</p>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Bar Chart - By Eixo */}
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.2 }}>
            <Card className="h-full border-0 shadow-card bg-card">
              <CardContent className="p-6">
                <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">Desempenho por Eixo</h3>
                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={eixoChartData} layout="vertical" margin={{ left: 0, right: 16, top: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="hsl(var(--border))" />
                      <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} tickLine={false} axisLine={false} />
                      <YAxis type="category" dataKey="name" width={100} tick={{ fontSize: 11, fill: 'hsl(var(--foreground))' }} tickLine={false} axisLine={false} />
                      <Tooltip
                        contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '12px', fontSize: '13px' }}
                        formatter={(v: number) => [`${v}%`, 'Progresso']}
                      />
                      <Bar dataKey="value" radius={[0, 6, 6, 0]} barSize={20}>
                        {eixoChartData.map((entry, i) => (
                          <Cell key={i} fill={entry.fill} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Donut - Status Distribution */}
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.3 }}>
            <Card className="h-full border-0 shadow-card bg-card">
              <CardContent className="p-6">
                <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">Distribuição de Status</h3>
                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={[
                          { name: 'Atingidas', value: kpis?.atingiram || 0, fill: 'hsl(var(--status-success))' },
                          { name: 'Em Progresso', value: (kpis?.total || 0) - (kpis?.atingiram || 0) - (kpis?.emRisco || 0), fill: 'hsl(var(--status-warning))' },
                          { name: 'Em Risco', value: kpis?.emRisco || 0, fill: 'hsl(var(--status-danger))' },
                        ].filter(d => d.value > 0)}
                        cx="50%" cy="50%" innerRadius={55} outerRadius={80} paddingAngle={3} dataKey="value" strokeWidth={0}
                      >
                      </Pie>
                      <Tooltip
                        contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '12px', fontSize: '13px' }}
                        formatter={(v: number) => [`${v} indicador(es)`, '']}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex justify-center gap-4 -mt-2">
                  {[
                    { label: 'Atingidas', color: 'bg-status-success' },
                    { label: 'Progresso', color: 'bg-status-warning' },
                    { label: 'Risco', color: 'bg-status-danger' },
                  ].map(l => (
                    <div key={l.label} className="flex items-center gap-1.5">
                      <div className={cn('w-2.5 h-2.5 rounded-full', l.color)} />
                      <span className="text-xs text-muted-foreground">{l.label}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      )}

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 mb-6">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Buscar indicador..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="pl-9 h-10 rounded-xl border-border bg-card"
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-muted-foreground hidden sm:block" />
          <Select value={filterEixo} onValueChange={setFilterEixo}>
            <SelectTrigger className="w-[180px] h-10 rounded-xl bg-card">
              <SelectValue placeholder="Filtrar por eixo" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos os Eixos</SelectItem>
              {Object.entries(EIXO_LABELS).map(([k, v]) => (
                <SelectItem key={k} value={k}>{v}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {canInsert && (
            <Button onClick={() => setDialogOpen(true)} className="gap-2 rounded-xl h-10 shadow-sm">
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Novo Indicador</span>
            </Button>
          )}
        </div>
      </div>

      {/* Indicators Grid */}
      {filtered.length === 0 ? (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          className="bg-card rounded-2xl border border-border p-16 text-center">
          <BarChart3 className="w-14 h-14 mx-auto text-muted-foreground/30 mb-4" />
          <h3 className="text-base font-semibold text-foreground mb-1">
            {indicadores.length === 0 ? 'Nenhum indicador cadastrado' : 'Nenhum resultado encontrado'}
          </h3>
          <p className="text-sm text-muted-foreground max-w-sm mx-auto">
            {indicadores.length === 0
              ? 'Clique em "Novo Indicador" para começar.'
              : 'Tente ajustar os filtros de busca.'}
          </p>
        </motion.div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          <AnimatePresence mode="popLayout">
            {filtered.map((indicador, index) => (
              <IndicadorCard key={indicador.id} indicador={indicador} index={index} />
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* Create Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-[520px] rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-primary/10">
                <BarChart3 className="w-5 h-5 text-primary" />
              </div>
              Novo Indicador
            </DialogTitle>
            <DialogDescription>Cadastre um indicador para acompanhamento no painel.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="nome">Nome *</Label>
              <Input id="nome" placeholder="Ex: Taxa de Congestionamento Líquido" value={formData.nome}
                onChange={e => setFormData({ ...formData, nome: e.target.value })} className="rounded-xl" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="descricao">Descrição *</Label>
              <Textarea id="descricao" placeholder="Descreva o indicador..." value={formData.descricao}
                onChange={e => setFormData({ ...formData, descricao: e.target.value })} rows={2} className="rounded-xl resize-none" />
            </div>
            <div className="space-y-1.5">
              <Label>Eixo *</Label>
              <Select value={formData.eixo} onValueChange={v => setFormData({ ...formData, eixo: v as EixoCNJ })}>
                <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(EIXO_LABELS).map(([k, v]) => (<SelectItem key={k} value={k}>{v}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label>Meta *</Label>
                <Input type="number" placeholder="100" value={formData.meta}
                  onChange={e => setFormData({ ...formData, meta: e.target.value })} className="rounded-xl" />
              </div>
              <div className="space-y-1.5">
                <Label>Valor Atual</Label>
                <Input type="number" placeholder="0" value={formData.valor_atual}
                  onChange={e => setFormData({ ...formData, valor_atual: e.target.value })} className="rounded-xl" />
              </div>
              <div className="space-y-1.5">
                <Label>Unidade</Label>
                <Input placeholder="%" value={formData.unidade}
                  onChange={e => setFormData({ ...formData, unidade: e.target.value })} className="rounded-xl" />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)} className="rounded-xl">Cancelar</Button>
            <Button onClick={handleSubmit} disabled={createMutation.isPending} className="rounded-xl">
              {createMutation.isPending ? 'Criando...' : 'Criar Indicador'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
        </TabsContent>
      </Tabs>
    </MainLayout>
  );
}

/* ── KPI Summary Card ── */
function KPISummaryCard({ label, value, subtitle, icon, color, delay = 0 }: {
  label: string; value: string | number; subtitle?: string;
  icon: React.ReactNode; color: 'primary' | 'success' | 'danger' | 'info'; delay?: number;
}) {
  const colors = {
    primary: 'bg-primary/10 text-primary',
    success: 'bg-status-success/10 text-status-success',
    danger: 'bg-status-danger/10 text-status-danger',
    info: 'bg-status-info/10 text-status-info',
  };
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay }}>
      <Card className="border-0 shadow-card bg-card hover:shadow-elevated transition-shadow">
        <CardContent className="p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{label}</p>
              <div className="flex items-baseline gap-2 mt-2">
                <span className="text-3xl font-bold text-foreground tracking-tight">{value}</span>
                {subtitle && <span className="text-sm font-medium text-muted-foreground">{subtitle}</span>}
              </div>
            </div>
            <div className={cn('p-2.5 rounded-xl', colors[color])}>{icon}</div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

/* ── Indicador Card ── */
function IndicadorCard({ indicador, index }: { indicador: Indicador; index: number }) {
  const percentual = calcPercentual(indicador);
  const metaAtingida = isMetaAtingida(indicador);
  const isNear = percentual >= 70 && percentual < 100;
  const isMenorMelhor = indicador.polaridade === 'menor_melhor';

  const statusColor = metaAtingida ? 'text-status-success' : isNear ? 'text-status-warning' : 'text-status-danger';
  const statusBg = metaAtingida ? 'bg-status-success' : isNear ? 'bg-status-warning' : 'bg-status-danger';
  const StatusIcon = metaAtingida ? TrendingUp : isNear ? Minus : TrendingDown;
  const statusLabel = metaAtingida ? 'Meta atingida' : isNear ? 'Em progresso' : 'Atenção necessária';
  const polaridadeLabel = isMenorMelhor ? '↓ Menor é melhor' : '↑ Maior é melhor';
  const metaPrefix = isMenorMelhor ? 'Meta: ≤' : 'Meta: ≥';

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.3, delay: index * 0.03 }}
    >
      <Card className="group border-0 shadow-card bg-card hover:shadow-elevated transition-all duration-300 overflow-hidden">
        {/* Color strip */}
        <div className={cn('h-1', statusBg)} />
        <CardContent className="p-5">
          {/* Header */}
          <div className="flex items-start justify-between gap-3 mb-4">
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold text-foreground text-[15px] leading-snug line-clamp-2 mb-1">{indicador.nome}</h3>
              <p className="text-xs text-muted-foreground line-clamp-2">{indicador.descricao}</p>
            </div>
            <Badge variant="outline" className={cn('text-[10px] uppercase tracking-wider font-semibold shrink-0 border', EIXO_BG[indicador.eixo])}>
              {EIXO_LABELS[indicador.eixo]}
            </Badge>
          </div>

          {/* Circular gauge + values */}
          <div className="flex items-center gap-5">
            {/* Mini radial */}
            <div className="relative w-20 h-20 shrink-0">
              <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
                <path
                  d="M18 2.0845a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  fill="none" stroke="hsl(var(--muted))" strokeWidth="3"
                />
                <path
                  d="M18 2.0845a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  fill="none" className={statusColor.replace('text-', 'stroke-')}
                  strokeWidth="3" strokeLinecap="round"
                  strokeDasharray={`${Math.min(percentual, 100)}, 100`}
                  style={{ transition: 'stroke-dasharray 0.8s ease-in-out' }}
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className={cn('text-base font-bold', statusColor)}>{percentual}%</span>
              </div>
            </div>

            {/* Values */}
            <div className="flex-1 space-y-2">
              <div>
                <p className="text-2xl font-bold text-foreground leading-none">
                  {indicador.valor_atual}<span className="text-sm font-medium text-muted-foreground ml-0.5">{indicador.unidade}</span>
                </p>
                <div className="flex items-center gap-1 mt-1 text-muted-foreground">
                  <Target className="w-3.5 h-3.5" />
                  <span className="text-xs">{metaPrefix}{indicador.meta}{indicador.unidade}</span>
                </div>
                <span className="text-[10px] text-muted-foreground/70 italic">{polaridadeLabel}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <StatusIcon className={cn('w-3.5 h-3.5', statusColor)} />
                <span className={cn('text-xs font-medium', statusColor)}>{statusLabel}</span>
              </div>
            </div>
          </div>

          {/* Progress bar */}
          <div className="mt-4">
            <div className="h-1.5 bg-muted rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${Math.min(percentual, 100)}%` }}
                transition={{ duration: 0.8, delay: 0.2 }}
                className={cn('h-full rounded-full', statusBg)}
              />
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
