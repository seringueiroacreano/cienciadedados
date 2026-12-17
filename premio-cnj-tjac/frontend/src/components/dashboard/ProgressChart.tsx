import { motion } from 'framer-motion';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';

interface ProgressChartProps {
  concluidas: number;
  emExecucao: number;
  atrasadas: number;
  planejadas: number;
}

const COLORS = {
  concluidas: 'hsl(152, 60%, 42%)',
  emExecucao: 'hsl(217, 91%, 60%)',
  atrasadas: 'hsl(0, 72%, 51%)',
  planejadas: 'hsl(220, 10%, 72%)',
};

export function ProgressChart({ concluidas, emExecucao, atrasadas, planejadas }: ProgressChartProps) {
  const data = [
    { name: 'Concluídas', value: concluidas, color: COLORS.concluidas },
    { name: 'Em Execução', value: emExecucao, color: COLORS.emExecucao },
    { name: 'Atrasadas', value: atrasadas, color: COLORS.atrasadas },
    { name: 'Planejadas', value: planejadas, color: COLORS.planejadas },
  ].filter(item => item.value > 0);

  const total = concluidas + emExecucao + atrasadas + planejadas;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.4 }}
      className="bg-card rounded-2xl p-6 shadow-card border-0"
    >
      <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">Distribuição de Ações</h3>
      <div className="h-56 relative">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius={62}
              outerRadius={88}
              paddingAngle={3}
              dataKey="value"
              strokeWidth={0}
            >
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{
                backgroundColor: 'hsl(var(--card))',
                border: '1px solid hsl(var(--border))',
                borderRadius: '12px',
                fontSize: '13px',
                boxShadow: 'var(--shadow-md)',
              }}
              formatter={(value: number) => [`${value} ações`, '']}
            />
          </PieChart>
        </ResponsiveContainer>
        {/* Center label */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="text-center">
            <span className="text-2xl font-bold text-foreground">{total}</span>
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Total</p>
          </div>
        </div>
      </div>
      {/* Legend */}
      <div className="grid grid-cols-2 gap-2 mt-2">
        {data.map(item => (
          <div key={item.name} className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
            <span className="text-xs text-muted-foreground truncate">{item.name}</span>
            <span className="text-xs font-semibold text-foreground ml-auto tabular-nums">{item.value}</span>
          </div>
        ))}
      </div>
    </motion.div>
  );
}
