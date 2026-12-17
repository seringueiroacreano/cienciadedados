import { useState, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MainLayout } from '@/components/layout/MainLayout';
import {
  ChevronDown,
  AlertTriangle,
  Download,
  RotateCcw,
  Gem,
  TrendingUp,
  Target,
  Info,
} from 'lucide-react';
import { cn } from '@/lib/utils';

// ─── Theme constants ───
const BLUE = '#1B3A6B';
const GOLD = '#BF8F00';
const BRONZE_COLOR = '#CD7F32';
const SILVER_COLOR = '#9CA3AF';
const GOLD_COLOR = '#BF8F00';
const DIAMOND_COLOR = '#1B3A6B';

// ─── Tier thresholds ───
const TIERS = [
  { name: 'Bronze', min: 0, max: 49.99, color: BRONZE_COLOR },
  { name: 'Prata', min: 50, max: 64.99, color: SILVER_COLOR },
  { name: 'Ouro', min: 65, max: 84.99, color: GOLD_COLOR },
  { name: 'Diamante', min: 85, max: 100, color: DIAMOND_COLOR },
];

type InputType = 'slider' | 'select';

interface Criterion {
  id: string;
  label: string;
  max: number;
  default: number;
  actual2025: number;
  type: InputType;
  options?: number[];
  critical?: boolean;
}

interface Axis {
  id: string;
  name: string;
  color: string;
  criteria: Criterion[];
}

const AXES: Axis[] = [
  {
    id: 'governanca',
    name: 'Governança',
    color: '#8B1A3A',
    criteria: [
      { id: 'g1', label: 'IPopRuaJud', max: 20, default: 15, actual2025: 12, type: 'slider' },
      { id: 'g2', label: 'Gestão Participativa', max: 20, default: 18, actual2025: 14, type: 'slider' },
      { id: 'g3', label: 'ESJUD Capacitação', max: 185, default: 150, actual2025: 120, type: 'slider' },
      { id: 'g4', label: 'GMF Inspeções Penais', max: 30, default: 25, actual2025: 20, type: 'slider' },
      { id: 'g5', label: 'Comitê de Governança', max: 20, default: 18, actual2025: 15, type: 'slider' },
      { id: 'g6', label: 'Planejamento Estratégico', max: 25, default: 22, actual2025: 18, type: 'slider' },
      { id: 'g7', label: 'Gestão Orçamentária', max: 20, default: 17, actual2025: 14, type: 'slider' },
      { id: 'g8', label: 'Gestão de Riscos', max: 15, default: 12, actual2025: 8, type: 'slider' },
      { id: 'g9', label: 'Integridade e Compliance', max: 15, default: 13, actual2025: 10, type: 'slider' },
      { id: 'g10', label: 'ODS / Agenda 2030', max: 10, default: 8, actual2025: 5, type: 'slider' },
    ],
  },
  {
    id: 'produtividade',
    name: 'Produtividade',
    color: '#2563EB',
    criteria: [
      { id: 'p1', label: 'IPC-Jus', max: 90, default: 50, actual2025: 30, type: 'select', options: [0, 15, 30, 50, 70, 90] },
      { id: 'p2', label: 'Tempo Médio Tramitação', max: 70, default: 25, actual2025: 25, type: 'select', options: [0, 25, 50, 70] },
      { id: 'p3', label: 'Conciliação', max: 80, default: 10, actual2025: 10, type: 'slider', critical: true },
      { id: 'p4', label: 'Metas Nacionais', max: 100, default: 95, actual2025: 85, type: 'slider' },
      { id: 'p5', label: 'Taxa de Congestionamento', max: 50, default: 35, actual2025: 28, type: 'slider' },
      { id: 'p6', label: 'Produtividade Magistrados', max: 40, default: 30, actual2025: 22, type: 'slider' },
      { id: 'p7', label: 'Produtividade Servidores', max: 30, default: 22, actual2025: 18, type: 'slider' },
      { id: 'p8', label: 'Casos Novos por Magistrado', max: 25, default: 18, actual2025: 15, type: 'slider' },
      { id: 'p9', label: 'Recorribilidade', max: 20, default: 15, actual2025: 12, type: 'slider' },
    ],
  },
  {
    id: 'transparencia',
    name: 'Transparência',
    color: '#059669',
    criteria: [
      { id: 't1', label: 'Ranking Transparência', max: 100, default: 28.6, actual2025: 28.6, type: 'slider', critical: true },
      { id: 't2', label: 'Lei de Acesso à Informação', max: 30, default: 25, actual2025: 20, type: 'slider' },
      { id: 't3', label: 'Portal de Dados Abertos', max: 20, default: 15, actual2025: 10, type: 'slider' },
    ],
  },
  {
    id: 'tecnologia',
    name: 'Dados & Tecnologia',
    color: '#7C3AED',
    criteria: [
      { id: 'd1', label: 'DataJud Consistência', max: 60, default: 45, actual2025: 40, type: 'slider' },
      { id: 'd2', label: 'PDPJ-Br Autenticação', max: 30, default: 0, actual2025: 0, type: 'slider', critical: true },
      { id: 'd3', label: 'BNMP', max: 30, default: 0, actual2025: 0, type: 'slider', critical: true },
      { id: 'd4', label: 'SEEU', max: 25, default: 18, actual2025: 12, type: 'slider' },
      { id: 'd5', label: 'Segurança Cibernética', max: 30, default: 22, actual2025: 15, type: 'slider' },
      { id: 'd6', label: 'Sistemas de IA', max: 20, default: 10, actual2025: 5, type: 'slider' },
    ],
  },
];

const ALL_CRITERIA = AXES.flatMap((a) => a.criteria);
const TOTAL_MAX = ALL_CRITERIA.reduce((s, c) => s + c.max, 0);

function getDefaults() {
  const v: Record<string, number> = {};
  ALL_CRITERIA.forEach((c) => (v[c.id] = c.default));
  return v;
}
function getActual2025() {
  const v: Record<string, number> = {};
  ALL_CRITERIA.forEach((c) => (v[c.id] = c.actual2025));
  return v;
}

function getTier(pct: number) {
  return TIERS.find((t) => pct >= t.min && pct <= t.max) || TIERS[0];
}

// ─── Speedometer SVG ───
function Speedometer({ pct }: { pct: number }) {
  const radius = 90;
  const cx = 120, cy = 120;
  const startAngle = -225;
  const endAngle = 45;
  const totalAngle = endAngle - startAngle; // 270
  const circumference = (2 * Math.PI * radius * totalAngle) / 360;

  const tier = getTier(pct);

  // Needle angle
  const needleAngle = startAngle + (pct / 100) * totalAngle;
  const needleRad = (needleAngle * Math.PI) / 180;
  const needleLen = 70;
  const nx = cx + needleLen * Math.cos(needleRad);
  const ny = cy + needleLen * Math.sin(needleRad);

  // Arc helper
  const arcPath = (r: number, start: number, end: number) => {
    const s = (start * Math.PI) / 180;
    const e = (end * Math.PI) / 180;
    const sx = cx + r * Math.cos(s);
    const sy = cy + r * Math.sin(s);
    const ex = cx + r * Math.cos(e);
    const ey = cy + r * Math.sin(e);
    const large = end - start > 180 ? 1 : 0;
    return `M ${sx} ${sy} A ${r} ${r} 0 ${large} 1 ${ex} ${ey}`;
  };

  // Tier arcs
  const tierArcs = TIERS.map((t) => {
    const s = startAngle + (t.min / 100) * totalAngle;
    const e = startAngle + (Math.min(t.max, 100) / 100) * totalAngle;
    return { ...t, path: arcPath(radius, s, e) };
  });

  return (
    <svg viewBox="0 0 240 160" className="w-full max-w-[280px] mx-auto">
      {/* Background track */}
      <path d={arcPath(radius, startAngle, endAngle)} fill="none" stroke="#E5E7EB" strokeWidth="16" strokeLinecap="round" />
      {/* Tier arcs */}
      {tierArcs.map((t) => (
        <path key={t.name} d={t.path} fill="none" stroke={t.color} strokeWidth="16" strokeLinecap="butt" opacity={0.3} />
      ))}
      {/* Progress arc */}
      <path
        d={arcPath(radius, startAngle, startAngle + (pct / 100) * totalAngle)}
        fill="none"
        stroke={tier.color}
        strokeWidth="16"
        strokeLinecap="round"
        style={{ transition: 'all 200ms ease' }}
      />
      {/* Needle */}
      <motion.line
        x1={cx} y1={cy}
        animate={{ x2: nx, y2: ny }}
        transition={{ type: 'spring', stiffness: 120, damping: 20 }}
        stroke={BLUE} strokeWidth="3" strokeLinecap="round"
      />
      <circle cx={cx} cy={cy} r="6" fill={BLUE} />
      <circle cx={cx} cy={cy} r="3" fill="white" />
      {/* Labels */}
      <text x={cx} y={cy + 30} textAnchor="middle" fontSize="28" fontWeight="800" fill={tier.color}>
        {pct.toFixed(1)}%
      </text>
    </svg>
  );
}

// ─── Criterion slider row ───
function CriterionRow({ criterion, value, onChange }: { criterion: Criterion; value: number; onChange: (v: number) => void }) {
  const pctOfMax = (value / criterion.max) * 100;
  const isCritical = criterion.critical && pctOfMax < 25;
  const isLow = criterion.critical && pctOfMax < 50 && !isCritical;

  return (
    <div className={cn(
      'py-3 px-4 rounded-xl transition-colors duration-200',
      isCritical ? 'bg-red-50 border border-red-200' : isLow ? 'bg-amber-50 border border-amber-200' : 'hover:bg-gray-50'
    )}>
      <div className="flex items-center justify-between mb-1.5">
        <div className="flex items-center gap-2">
          {isCritical && <AlertTriangle className="w-4 h-4 text-red-500" />}
          <span className="text-sm font-medium text-gray-800">{criterion.label}</span>
        </div>
        <span className={cn(
          'text-sm font-bold tabular-nums',
          isCritical ? 'text-red-600' : isLow ? 'text-amber-600' : 'text-gray-700'
        )}>
          {Number.isInteger(value) ? value : value.toFixed(1)} / {criterion.max}
          <span className="text-xs font-normal text-gray-400 ml-1">({pctOfMax.toFixed(0)}%)</span>
        </span>
      </div>

      {criterion.type === 'slider' ? (
        <input
          type="range"
          min={0}
          max={criterion.max}
          step={criterion.max > 100 ? 5 : criterion.max > 50 ? 1 : 0.5}
          value={value}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          className="w-full h-2 rounded-full appearance-none cursor-pointer accent-current"
          style={{
            background: `linear-gradient(to right, ${isCritical ? '#EF4444' : isLow ? '#F59E0B' : BLUE} ${pctOfMax}%, #E5E7EB ${pctOfMax}%)`,
            accentColor: isCritical ? '#EF4444' : isLow ? '#F59E0B' : BLUE,
          }}
        />
      ) : (
        <select
          value={value}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          className="w-full mt-1 px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white focus:ring-2 focus:ring-blue-200 focus:border-blue-400 outline-none"
        >
          {criterion.options?.map((o) => (
            <option key={o} value={o}>{o} pts</option>
          ))}
        </select>
      )}
    </div>
  );
}

// ─── Axis accordion ───
function AxisAccordion({ axis, values, onChange, expanded, onToggle }: {
  axis: Axis;
  values: Record<string, number>;
  onChange: (id: string, v: number) => void;
  expanded: boolean;
  onToggle: () => void;
}) {
  const axisTotal = axis.criteria.reduce((s, c) => s + (values[c.id] || 0), 0);
  const axisMax = axis.criteria.reduce((s, c) => s + c.max, 0);
  const axisPct = (axisTotal / axisMax) * 100;

  return (
    <div className="rounded-2xl border border-gray-100 bg-white overflow-hidden shadow-sm">
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between px-5 py-4 hover:bg-gray-50 transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="w-3 h-3 rounded-full" style={{ backgroundColor: axis.color }} />
          <span className="font-semibold text-gray-800">{axis.name}</span>
          <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
            {axis.criteria.length} critérios
          </span>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <span className="text-sm font-bold tabular-nums" style={{ color: axis.color }}>
              {axisTotal.toFixed(0)} / {axisMax}
            </span>
            <span className="text-xs text-gray-400 ml-1">({axisPct.toFixed(1)}%)</span>
          </div>
          <motion.div animate={{ rotate: expanded ? 180 : 0 }} transition={{ duration: 0.2 }}>
            <ChevronDown className="w-5 h-5 text-gray-400" />
          </motion.div>
        </div>
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 space-y-1 border-t border-gray-50">
              {/* Progress bar */}
              <div className="pt-3 pb-2">
                <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
                  <motion.div
                    className="h-full rounded-full"
                    style={{ backgroundColor: axis.color }}
                    animate={{ width: `${axisPct}%` }}
                    transition={{ duration: 0.3 }}
                  />
                </div>
              </div>
              {axis.criteria.map((c) => (
                <CriterionRow key={c.id} criterion={c} value={values[c.id] || 0} onChange={(v) => onChange(c.id, v)} />
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Delta analysis ───
function getDeltaSuggestions(values: Record<string, number>, targetPct: number) {
  const currentTotal = ALL_CRITERIA.reduce((s, c) => s + (values[c.id] || 0), 0);
  const targetPoints = (targetPct / 100) * TOTAL_MAX;
  const gap = targetPoints - currentTotal;
  if (gap <= 0) return [];

  const suggestions = ALL_CRITERIA
    .map((c) => {
      const current = values[c.id] || 0;
      const room = c.max - current;
      const impact = Math.min(room, gap);
      return { ...c, current, room, impact, efficiency: room > 0 ? impact / room : 0 };
    })
    .filter((s) => s.room > 0)
    .sort((a, b) => b.impact - a.impact)
    .slice(0, 5);

  return suggestions;
}

// ─── Export ───
function exportScenario(values: Record<string, number>, totalPct: number, tier: string) {
  const lines = [
    '╔══════════════════════════════════════════════╗',
    '║   SIMULADOR DIAMANTE 2026 — TJAC            ║',
    '╚══════════════════════════════════════════════╝',
    '',
    `Classificação: ${tier}`,
    `Pontuação: ${totalPct.toFixed(1)}%`,
    '',
  ];

  AXES.forEach((axis) => {
    const total = axis.criteria.reduce((s, c) => s + (values[c.id] || 0), 0);
    const max = axis.criteria.reduce((s, c) => s + c.max, 0);
    lines.push(`── ${axis.name} (${total.toFixed(0)}/${max} — ${((total / max) * 100).toFixed(1)}%)`);
    axis.criteria.forEach((c) => {
      lines.push(`   ${c.label}: ${values[c.id]?.toFixed(1) || 0} / ${c.max}`);
    });
    lines.push('');
  });

  lines.push(`Gerado em: ${new Date().toLocaleString('pt-BR')}`);

  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `simulador-diamante-${new Date().toISOString().slice(0, 10)}.txt`;
  a.click();
  URL.revokeObjectURL(url);
}

// ─── Main page ───
export default function SimuladorDiamante() {
  const [values, setValues] = useState<Record<string, number>>(getDefaults);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({ governanca: true });

  const handleChange = useCallback((id: string, v: number) => {
    setValues((prev) => ({ ...prev, [id]: v }));
  }, []);

  const totalPoints = useMemo(() => ALL_CRITERIA.reduce((s, c) => s + (values[c.id] || 0), 0), [values]);
  const totalPct = (totalPoints / TOTAL_MAX) * 100;
  const tier = getTier(totalPct);
  const deltaSuggestions = useMemo(() => getDeltaSuggestions(values, 85), [values]);
  const isDiamond = totalPct >= 85;

  const axisBreakdown = AXES.map((a) => {
    const pts = a.criteria.reduce((s, c) => s + (values[c.id] || 0), 0);
    const max = a.criteria.reduce((s, c) => s + c.max, 0);
    return { ...a, pts, max, pct: (pts / max) * 100, contribution: (pts / TOTAL_MAX) * 100 };
  });

  return (
    <MainLayout title="Simulador Diamante 2026" subtitle="Ferramenta de apoio à decisão estratégica">
      <div className="max-w-[1600px] mx-auto px-4 md:px-6 py-6">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-1">
            <Gem className="w-7 h-7" style={{ color: BLUE }} />
            <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight" style={{ color: BLUE }}>
              Simulador Diamante 2026
            </h2>
          </div>
          <p className="text-sm text-gray-500">
            Ferramenta de apoio à decisão estratégica — Prêmio CNJ de Qualidade · Portaria 471/2025
          </p>
        </div>

        <div className="flex flex-col lg:flex-row gap-6">
          {/* LEFT: Criteria */}
          <div className="lg:w-[60%] space-y-3">
            {AXES.map((axis) => (
              <AxisAccordion
                key={axis.id}
                axis={axis}
                values={values}
                onChange={handleChange}
                expanded={!!expanded[axis.id]}
                onToggle={() => setExpanded((p) => ({ ...p, [axis.id]: !p[axis.id] }))}
              />
            ))}
          </div>

          {/* RIGHT: Result panel */}
          <div className="lg:w-[40%]">
            <div className="lg:sticky lg:top-24 space-y-4">
              {/* Speedometer card */}
              <div className="rounded-2xl bg-white border border-gray-100 shadow-sm p-6">
                <Speedometer pct={Math.min(totalPct, 100)} />

                {/* Score */}
                <div className="text-center mt-2">
                  <p className="text-lg font-bold tabular-nums" style={{ color: BLUE }}>
                    {totalPoints.toFixed(0)} / {TOTAL_MAX} pts
                  </p>
                </div>

                {/* Tier badge */}
                <div className="flex justify-center mt-3">
                  <motion.div
                    key={tier.name}
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className={cn(
                      'px-6 py-2 rounded-full text-white font-bold text-lg tracking-wide shadow-lg',
                      isDiamond && 'animate-pulse'
                    )}
                    style={{ backgroundColor: tier.color }}
                  >
                    {tier.name === 'Diamante' && <Gem className="w-5 h-5 inline mr-2 -mt-0.5" />}
                    {tier.name.toUpperCase()}
                  </motion.div>
                </div>

                {/* Action buttons */}
                <div className="flex gap-2 mt-5">
                  <button
                    onClick={() => setValues(getActual2025())}
                    className="flex-1 flex items-center justify-center gap-2 px-3 py-2.5 text-sm font-medium rounded-xl border border-gray-200 hover:bg-gray-50 transition-colors"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Cenário 2025
                  </button>
                  <button
                    onClick={() => exportScenario(values, totalPct, tier.name)}
                    className="flex-1 flex items-center justify-center gap-2 px-3 py-2.5 text-sm font-medium rounded-xl text-white transition-colors"
                    style={{ backgroundColor: BLUE }}
                  >
                    <Download className="w-4 h-4" />
                    Exportar
                  </button>
                </div>
                <button
                  onClick={() => setValues(getDefaults())}
                  className="w-full mt-2 text-xs text-gray-400 hover:text-gray-600 transition-colors py-1"
                >
                  Resetar para valores padrão
                </button>
              </div>

              {/* Breakdown table */}
              <div className="rounded-2xl bg-white border border-gray-100 shadow-sm p-5">
                <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                  <Target className="w-4 h-4" style={{ color: BLUE }} />
                  Composição por Eixo
                </h3>
                <div className="space-y-3">
                  {axisBreakdown.map((a) => (
                    <div key={a.id}>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="font-medium text-gray-700">{a.name}</span>
                        <span className="tabular-nums text-gray-600">
                          {a.pts.toFixed(0)}/{a.max} <span className="text-gray-400">({a.pct.toFixed(1)}%)</span>
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
                        <motion.div
                          className="h-full rounded-full"
                          style={{ backgroundColor: a.color }}
                          animate={{ width: `${a.pct}%` }}
                          transition={{ duration: 0.3 }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Delta para Diamante */}
              {!isDiamond && deltaSuggestions.length > 0 && (
                <div className="rounded-2xl border-2 border-dashed p-5" style={{ borderColor: GOLD }}>
                  <h3 className="text-sm font-semibold mb-3 flex items-center gap-2" style={{ color: GOLD }}>
                    <TrendingUp className="w-4 h-4" />
                    Delta para Diamante
                  </h3>
                  <p className="text-xs text-gray-500 mb-3">
                    Faltam <strong>{((85 / 100) * TOTAL_MAX - totalPoints).toFixed(0)} pts</strong> para atingir 85%.
                    Critérios com maior potencial de ganho:
                  </p>
                  <div className="space-y-2">
                    {deltaSuggestions.map((s) => (
                      <div key={s.id} className="flex items-center justify-between text-sm bg-amber-50/50 rounded-lg px-3 py-2">
                        <span className="text-gray-700">{s.label}</span>
                        <span className="font-medium text-amber-700">
                          +{s.room.toFixed(0)} pts disponíveis
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {isDiamond && (
                <div className="rounded-2xl p-5 text-center" style={{ backgroundColor: BLUE }}>
                  <Gem className="w-10 h-10 mx-auto mb-2 text-white" />
                  <p className="text-white font-bold text-lg">Meta Diamante Atingida!</p>
                  <p className="text-blue-200 text-sm mt-1">O tribunal atinge a classificação máxima com este cenário.</p>
                </div>
              )}

              {/* Info */}
              <div className="flex items-start gap-2 text-xs text-gray-400 px-1">
                <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <p>Simulação baseada nos critérios da Portaria CNJ nº 471/2025. Valores não oficiais — uso interno para planejamento estratégico.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </MainLayout>
  );
}
