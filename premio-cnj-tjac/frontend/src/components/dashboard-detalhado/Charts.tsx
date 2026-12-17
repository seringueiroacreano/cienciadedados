import { useMemo } from 'react';
import { motion } from 'framer-motion';
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts';
import type { Acao, EixoCNJ } from '@/types/cnj';
import { EIXO_LABELS, STATUS_LABELS } from '@/types/cnj';

interface Props {
  acoes: Acao[];
}

const STATUS_COLORS: Record<string, string> = {
  concluida: 'hsl(142, 71%, 45%)',
  em_execucao: 'hsl(217, 91%, 60%)',
  atrasada: 'hsl(0, 72%, 51%)',
  planejada: 'hsl(220, 10%, 70%)',
};

const EIXO_COLORS: Record<EixoCNJ, string> = {
  governanca: 'hsl(345, 65%, 30%)',
  produtividade: 'hsl(217, 91%, 55%)',
  transparencia: 'hsl(142, 71%, 40%)',
  tecnologia: 'hsl(262, 83%, 58%)',
};

export function DashboardDetalhadoCharts({ acoes }: Props) {
  const statusData = useMemo(() => {
    const counts: Record<string, number> = {};
    acoes.forEach(a => { counts[a.status] = (counts[a.status] || 0) + 1; });
    return Object.entries(counts).map(([status, value]) => ({
      name: STATUS_LABELS[status as keyof typeof STATUS_LABELS] || status,
      value,
      color: STATUS_COLORS[status] || '#999',
    }));
  }, [acoes]);

  const eixoData = useMemo(() => {
    const map: Record<string, { concluida: number; em_execucao: number; atrasada: number; planejada: number }> = {};
    acoes.forEach(a => {
      if (!map[a.eixo]) map[a.eixo] = { concluida: 0, em_execucao: 0, atrasada: 0, planejada: 0 };
      map[a.eixo][a.status]++;
    });
    return Object.entries(map).map(([eixo, counts]) => ({
      name: EIXO_LABELS[eixo as EixoCNJ] || eixo,
      Concluídas: counts.concluida,
      'Em Execução': counts.em_execucao,
      Atrasadas: counts.atrasada,
      Planejadas: counts.planejada,
    }));
  }, [acoes]);

  const unidadeData = useMemo(() => {
    const map: Record<string, { total: number; avg: number }> = {};
    acoes.forEach(a => {
      if (!map[a.unidade_responsavel]) map[a.unidade_responsavel] = { total: 0, avg: 0 };
      map[a.unidade_responsavel].total++;
      map[a.unidade_responsavel].avg += a.percentual_execucao;
    });
    return Object.entries(map)
      .map(([name, { total, avg }]) => ({ name, total, execucao: Math.round(avg / total) }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 10);
  }, [acoes]);

  if (acoes.length === 0) return null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
      {/* Status Distribution */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4 }}
        className="bg-card rounded-xl border border-border p-6 shadow-card"
      >
        <h3 className="text-sm font-semibold text-foreground mb-4">Distribuição por Status</h3>
        <div className="h-52">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={statusData} cx="50%" cy="50%" innerRadius={45} outerRadius={75} paddingAngle={3} dataKey="value">
                {statusData.map((entry, i) => (
                  <Cell key={i} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '8px', fontSize: '12px' }}
                formatter={(value: number) => [`${value} ações`, '']}
              />
              <Legend verticalAlign="bottom" height={36} formatter={(v) => <span className="text-xs text-muted-foreground">{v}</span>} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </motion.div>

      {/* By Eixo */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4, delay: 0.1 }}
        className="bg-card rounded-xl border border-border p-6 shadow-card"
      >
        <h3 className="text-sm font-semibold text-foreground mb-4">Status por Eixo</h3>
        <div className="h-52">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={eixoData} layout="vertical" margin={{ left: 0, right: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis type="number" tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} />
              <YAxis type="category" dataKey="name" tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} width={90} />
              <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '8px', fontSize: '12px' }} />
              <Bar dataKey="Concluídas" stackId="a" fill={STATUS_COLORS.concluida} />
              <Bar dataKey="Em Execução" stackId="a" fill={STATUS_COLORS.em_execucao} />
              <Bar dataKey="Atrasadas" stackId="a" fill={STATUS_COLORS.atrasada} />
              <Bar dataKey="Planejadas" stackId="a" fill={STATUS_COLORS.planejada} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </motion.div>

      {/* By Unidade */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4, delay: 0.2 }}
        className="bg-card rounded-xl border border-border p-6 shadow-card"
      >
        <h3 className="text-sm font-semibold text-foreground mb-4">Execução por Unidade</h3>
        <div className="h-52">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={unidadeData} margin={{ left: 0, right: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="name" tick={{ fontSize: 8, fill: 'hsl(var(--muted-foreground))' }} angle={-45} textAnchor="end" height={60} />
              <YAxis tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} />
              <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '8px', fontSize: '12px' }} />
              <Bar dataKey="execucao" name="% Execução" fill="hsl(345, 65%, 30%)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </motion.div>
    </div>
  );
}
