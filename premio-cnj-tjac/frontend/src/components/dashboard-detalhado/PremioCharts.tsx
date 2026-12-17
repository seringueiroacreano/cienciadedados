import { useMemo } from 'react';
import { motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts';

interface ItemPremio {
  setor_responsavel: string;
  eixo: string;
  valor_premio: number;
  status: string;
}

interface Props {
  selectedUnidade: string;
}

const EIXO_COLORS: Record<string, string> = {
  'Governança': 'hsl(345, 65%, 30%)',
  'Produtividade': 'hsl(217, 91%, 55%)',
  'Transparência': 'hsl(142, 71%, 40%)',
  'Dados e Tecnologia': 'hsl(262, 83%, 58%)',
};

const STATUS_COLORS: Record<string, string> = {
  pendente: 'hsl(220, 10%, 70%)',
  em_andamento: 'hsl(217, 91%, 60%)',
  concluido: 'hsl(142, 71%, 45%)',
  nao_aplicavel: 'hsl(220, 10%, 85%)',
};

const STATUS_LABELS: Record<string, string> = {
  pendente: 'Pendente',
  em_andamento: 'Em Andamento',
  concluido: 'Concluído',
  nao_aplicavel: 'N/A',
};

export function PremioCharts({ selectedUnidade }: Props) {
  const { data: itens = [] } = useQuery({
    queryKey: ['itens-premio'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('itens_premio')
        .select('setor_responsavel, eixo, valor_premio, status')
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

  // Pontuação por Eixo
  const eixoData = useMemo(() => {
    const map: Record<string, number> = {};
    filtered.forEach(i => {
      map[i.eixo] = (map[i.eixo] || 0) + (i.valor_premio || 0);
    });
    return Object.entries(map).map(([name, value]) => ({
      name,
      value,
      color: EIXO_COLORS[name] || '#999',
    }));
  }, [filtered]);

  // Status Distribution
  const statusData = useMemo(() => {
    const map: Record<string, number> = {};
    filtered.forEach(i => { map[i.status] = (map[i.status] || 0) + 1; });
    return Object.entries(map).map(([status, value]) => ({
      name: STATUS_LABELS[status] || status,
      value,
      color: STATUS_COLORS[status] || '#999',
    }));
  }, [filtered]);

  // Top setores por pontuação
  const setorData = useMemo(() => {
    const map: Record<string, number> = {};
    filtered.forEach(i => {
      map[i.setor_responsavel] = (map[i.setor_responsavel] || 0) + (i.valor_premio || 0);
    });
    return Object.entries(map)
      .map(([name, pontos]) => ({ name, pontos }))
      .sort((a, b) => b.pontos - a.pontos)
      .slice(0, 12);
  }, [filtered]);

  if (filtered.length === 0) return null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
      {/* Pontuação por Eixo */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4 }}
        className="bg-card rounded-xl border border-border p-6 shadow-card"
      >
        <h3 className="text-sm font-semibold text-foreground mb-4">Pontuação por Eixo</h3>
        <div className="h-52">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={eixoData} cx="50%" cy="50%" innerRadius={45} outerRadius={75} paddingAngle={3} dataKey="value">
                {eixoData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
              </Pie>
              <Tooltip
                contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '8px', fontSize: '12px' }}
                formatter={(value: number) => [`${value} pontos`, '']}
              />
              <Legend verticalAlign="bottom" height={36} formatter={v => <span className="text-xs text-muted-foreground">{v}</span>} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </motion.div>

      {/* Status dos Itens */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4, delay: 0.1 }}
        className="bg-card rounded-xl border border-border p-6 shadow-card"
      >
        <h3 className="text-sm font-semibold text-foreground mb-4">Status dos Itens</h3>
        <div className="h-52">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={statusData} cx="50%" cy="50%" innerRadius={45} outerRadius={75} paddingAngle={3} dataKey="value">
                {statusData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
              </Pie>
              <Tooltip
                contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '8px', fontSize: '12px' }}
                formatter={(value: number) => [`${value} itens`, '']}
              />
              <Legend verticalAlign="bottom" height={36} formatter={v => <span className="text-xs text-muted-foreground">{v}</span>} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </motion.div>

      {/* Pontuação por Setor */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4, delay: 0.2 }}
        className="bg-card rounded-xl border border-border p-6 shadow-card"
      >
        <h3 className="text-sm font-semibold text-foreground mb-4">Pontuação por Setor</h3>
        <div className="h-52">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={setorData} margin={{ left: 0, right: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="name" tick={{ fontSize: 7, fill: 'hsl(var(--muted-foreground))' }} angle={-45} textAnchor="end" height={55} />
              <YAxis tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} />
              <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '8px', fontSize: '12px' }} />
              <Bar dataKey="pontos" name="Pontos" fill="hsl(345, 65%, 30%)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </motion.div>
    </div>
  );
}
