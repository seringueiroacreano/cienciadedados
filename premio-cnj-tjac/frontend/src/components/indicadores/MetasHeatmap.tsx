import { useState, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Check,
  Download,
  Star,
  ChevronDown,
  CalendarClock,
  Layers,
  Clock,
  ExternalLink,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import html2canvas from 'html2canvas';
import { toast } from 'sonner';

const BLUE = '#1B3A6B';
const MONTHS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const POWERBI_URL = 'https://app.powerbi.com/view?r=eyJrIjoiYzUwMzY0ZDEtMTA5My00NDhlLTllMTEtMjkzMDk2OWFlMjNkIiwidCI6IjQzY2JlMDcwLTQyNmItNDkzYS04NDdmLWM1MTUwMmQ0MzViOSJ9';

interface MetaDetail {
  normativa: string;
  prazo: string;
  unidade: string;
  acoes: string[];
}

interface MetaConfig {
  id: string;
  label: string;
  fullLabel: string;
  priority?: boolean;
  innovation?: boolean;
  deadlineMonths?: number[];
  detail: MetaDetail;
  values: number[];
}

// Data extracted from CNJ Power BI dashboard + Glossário Metas Nacionais 2026 (Justiça Estadual — Versão 3, Março/2026)
const METAS: MetaConfig[] = [
  {
    id: 'meta1', label: 'Meta 1',
    fullLabel: 'Julgar mais processos que os distribuídos',
    detail: {
      normativa: 'Art. 4º, I — Portaria CNJ 471/2025 · Glossário V3 (Mar/2026)',
      prazo: '20/12/2025 a 19/12/2026 — avaliação contínua via DataJud',
      unidade: 'Todas as Unidades Judiciárias (1º e 2º Grau)',
      acoes: [
        'Fórmula: (∑julgadom1 / (∑cnm1 + ∑desm1 − ∑susm1)) × 100',
        'Cumprimento: ≥ 100% ao final do período',
        'Abrange processos de conhecimento (id_fase 1, id_tipo_procedimento 1, 5 e 7)',
        'Variáveis: cnm1 (Casos Novos), julgadom1 (Julgados = 1ª Sentença + Baixa + Proc. Resolvido + MPU), susm1 (Suspensos), desm1 (Dessobrestados)',
        'Critério de julgamento: primeirasentm1, decm1, baixm1, mpum1 — primeira ocorrência no processo',
      ],
    },
    values: [83, 92, 91, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  {
    id: 'meta2', label: 'Meta 2',
    fullLabel: 'Julgar processos mais antigos',
    detail: {
      normativa: 'Art. 4º, II — Portaria CNJ 471/2025 · Glossário V3 (Mar/2026)',
      prazo: 'Até 31/12/2026',
      unidade: '1º Grau, 2º Grau, Juizados Especiais e Turmas Recursais',
      acoes: [
        '1º Grau: 80% dos distribuídos até 31/12/2022 → (∑julgadom2_a/(∑dism2_a – ∑susm2_a)) × (1000/8)',
        '2º Grau: 90% dos distribuídos até 31/12/2023 → (∑julgadom2_b/(∑dism2_b – ∑susm2_b)) × (1000/9)',
        'Juizados/TR: 95% dos distribuídos até 31/12/2023 → (∑julgadom2_c/(∑dism2_c – ∑susm2_c)) × (1000/9,5)',
        'Antigos: 100% pendentes há 15 anos (2011+) → (∑julgadom2_ant/(∑dism2_ant – ∑susm2_ant – ∑desm2_ant)) × 100',
        'Cumprimento: ≥ 100% em todas as instâncias',
      ],
    },
    values: [78, 82, 83, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  {
    id: 'meta3', label: 'Meta 3',
    fullLabel: 'Estimular a Conciliação',
    detail: {
      normativa: 'Art. 4º, III — Portaria CNJ 471/2025 · Glossário V3 (Mar/2026)',
      prazo: 'Ano de 2026 — comparação com IC de 2025',
      unidade: 'NUPEMEC / CEJUSCs / 1º Grau e Juizados Especiais',
      acoes: [
        'Aumentar o Índice de Conciliação (IC) em 1pp em relação a 2025',
        'Cláusula de barreira: IC ≥ 18% → meta cumprida independente de aumento',
        'Fórmula: IC = (senthK + preK) / sentK — se IC×100 ≥ 100%, cumprida',
        'sentK: Sentenças não criminais (situações 62, 27, 28, exceto 72)',
        'senthK: Julgamento homologatório proferido (29) em conhecimento não criminal',
        'preK: Julgamento homologatório proferido (29) em fase pré-processual',
      ],
    },
    values: [15, 22, 25, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  {
    id: 'meta4', label: 'Meta 4', priority: true,
    fullLabel: 'Crimes contra Adm. Pública e Improbidade',
    detail: {
      normativa: 'Art. 4º, IV — Portaria CNJ 471/2025 (PRIORITÁRIA CNJ) · Glossário V3',
      prazo: 'Até 31/12/2026',
      unidade: 'Varas Criminais / Varas de Improbidade',
      acoes: [
        'Ações Penais (crimes contra Adm. Pública): 65% distribuídas até 31/12/2022',
        'Fórmula período a: (∑julgadom4_a/(∑dism4_a – ∑susm4_a)) × (1000/6,5)',
        'Ações de Improbidade Administrativa: 100% distribuídas até 31/12/2022',
        'Fórmula período b: (∑julgadom4_b/(∑dism4_b – ∑susm4_b)) × 100',
        'Assuntos: Improbidade (10011-10014, classe 64), Crimes contra Adm. Justiça, Fé Pública, Finanças Públicas, Patrimônio, Func. Públicos, Particular contra Adm., Legislação Extravagante, Direito Penal Militar',
      ],
    },
    values: [93, 96, 96, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  {
    id: 'meta5', label: 'Meta 5',
    fullLabel: 'Reduzir a taxa de congestionamento',
    detail: {
      normativa: 'Art. 4º, V — Portaria CNJ 471/2025 · Glossário V3 (Mar/2026)',
      prazo: 'Ano de 2026 — comparação com TCLC de 2025',
      unidade: '1º Grau e Juizados Especiais (conhecimento)',
      acoes: [
        'Reduzir em 0,5pp a Taxa de Congestionamento Líquida de Conhecimento (TCLC)',
        'Cláusula de barreira: TCLC ≤ 52% → meta cumprida',
        'TCLC = CPLC / (CPLC + TBaixC)',
        'CPLC = CPLC1 (1º Grau) + CPLCJE (Juizados) — Casos Pendentes Líquidos Conhecimento',
        'TBaixC = TBaixC1 + TBaixCJE — Total de Baixados Conhecimento',
        'Metodologia idêntica ao Painel de Estatísticas do CNJ',
      ],
    },
    values: [100, 100, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  {
    id: 'meta6', label: 'Meta 6',
    fullLabel: 'Priorizar ações ambientais',
    detail: {
      normativa: 'Art. 4º, VI — Portaria CNJ 471/2025 · Glossário V3 (Mar/2026)',
      prazo: 'Até 31/12/2026',
      unidade: 'Varas Cíveis / Ambientais / Criminais',
      acoes: [
        'Julgar 50% dos processos ambientais distribuídos até 31/12/2025',
        'Fórmula: (∑julgadom6_a/(∑dism6_a – ∑susm6_a)) × (1000/5)',
        'Assuntos: Direito Criminal Ambiental, Direito Tributário (5962), Direito Administrativo (10016, 10108, 10396), Direito Ambiental (10110, 9994, 15302, etc.)',
        'Dicionário segue mesmas regras da Meta 2 com filtros de assuntos específicos',
      ],
    },
    values: [48, 50, 52, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  {
    id: 'meta7', label: 'Meta 7',
    fullLabel: 'Indígenas, quilombolas e crimes de racismo',
    detail: {
      normativa: 'Art. 4º, VII — Portaria CNJ 471/2025 · Glossário V3 (Mar/2026)',
      prazo: 'Até 31/12/2026',
      unidade: 'Varas Cíveis / Federais / Criminais',
      acoes: [
        'Julgar 50% dos processos de cada temática distribuídos até 31/12/2025',
        'Indígenas: (∑julgadom7_a/(∑dism7_a – ∑susm7_a)) × (1000/5) — Assuntos: 9989, 12824, 13199, 9901, 15220, 10102, 3647, 15114, 10105, 10104, 10103, 15595, 15614, 15609, 15592, 15597, 15610, 15604, 15615, 15611',
        'Quilombolas: (∑julgadom7_b/(∑dism7_b – ∑susm7_b)) × (1000/5) — Assuntos: 12031, 12825, 15618, 15613, 15687, 15688',
        'Racismo/Injúria Racial: (∑julgadom7_c/(∑dism7_c – ∑susm7_c)) × (1000/5) — Assuntos: 3613, 9873, 11844, 12861, 14101, 14102, 14100, 15135, 14111, 14110, 14108, 14697, 14699, 15128',
        'Não se aplica para unidades sem processos nos assuntos específicos',
      ],
    },
    values: [100, 100, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  {
    id: 'meta8', label: 'Meta 8',
    fullLabel: 'Feminicídio e violência doméstica',
    detail: {
      normativa: 'Art. 4º, VIII — Portaria CNJ 471/2025 · Glossário V3 (Mar/2026)',
      prazo: 'Até 31/12/2026',
      unidade: 'Varas de Violência Doméstica / Varas Criminais',
      acoes: [
        'Violência Doméstica: 90% distribuídos até 31/12/2024 → (∑julgadom8_a/(∑dism8_a – ∑susm8_a)) × (1000/9)',
        'Feminicídio: 75% distribuídos até 31/12/2024 → (∑julgadom8_b/(∑dism8_b – ∑susm8_b)) × (1000/7,5)',
        'Viol. Doméstica: assuntos 10948, 10949, 11979, 12194, 12196, 14097, 14098, 14226-14229, 14942-14945, 15511 + classes 1268, 15309, 12423',
        'Feminicídio: assuntos 12091, 12358 (prevalece sobre Viol. Doméstica)',
        'Cumprimento: ≥ 100% para ambas as categorias',
      ],
    },
    values: [100, 100, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  {
    id: 'meta9', label: 'Meta 9', innovation: true, deadlineMonths: [4, 7, 9],
    fullLabel: 'Estimular a inovação (RenovaJud)',
    detail: {
      normativa: 'Art. 4º, IX — Resolução CNJ 395/2021 + Portaria 379/2024 · Glossário V3 (Mar/2026)',
      prazo: 'Entregas: 31/05/2026 (cadastro), 31/08/2026 (metodologia), 31/10/2026 (proposta de projeto)',
      unidade: 'SETIC / Laboratórios de Inovação / Parceiros institucionais',
      acoes: [
        'Desenvolver 2 projetos inovadores: 1 serviços judiciais (atividade finalística) + 1 melhoria organizacional (processos internos)',
        'Parcerias com Laboratórios de Inovação de ao menos 2 instituições públicas',
        'Até 31/05: cadastrar projetos + parceiros na plataforma RenovaJud',
        'Até 31/08: demonstrar aplicação de metodologia de inovação (criatividade, cocriação, experimentação)',
        'Até 31/10: inserir proposta de projeto (áreas, custos, cronograma, gerente)',
        'Ciclo de Inovação: 7 etapas (Resolução 395/2021) — exige-se os 4 primeiros passos',
        'Pré-análises em Jun e Set/2026; avaliação final com dados de 01/11/2026',
      ],
    },
    values: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  {
    id: 'meta10', label: 'Meta 10',
    fullLabel: 'Direitos da criança e do adolescente',
    detail: {
      normativa: 'Art. 4º, X — Portaria CNJ 471/2025 · Glossário V3 (Mar/2026)',
      prazo: 'Até 31/12/2026',
      unidade: 'Varas de Infância e Juventude (1º e 2º Grau)',
      acoes: [
        '1º Grau: 90% dos processos distribuídos até 31/12/2024 → (∑julgadom10_a/(∑dism10_a – ∑susm10_a)) × (1000/9)',
        '2º Grau: 99% dos processos distribuídos até 31/12/2024 → (∑julgadom10_b/(∑dism10_b – ∑susm10_b)) × (1000/9,9)',
        'Competências: Infância e Juventude cível + apuração de ato infracional',
        'Amplo escopo de assuntos (300+ códigos TPU) — inclui guarda, adoção, tutela, ato infracional, medidas socioeducativas, etc.',
        'Dicionário segue mesmas regras da Meta 2 com filtros de assuntos específicos',
      ],
    },
    values: [97, 99, 99, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
];
function getCellColor(value: number): string {
  if (value >= 100) return '#15803d';
  if (value >= 80) return '#22c55e';
  if (value >= 61) return '#eab308';
  if (value >= 31) return '#f97316';
  return '#ef4444';
}

function getStatusEmoji(value: number): string {
  if (value >= 100) return '✅';
  if (value >= 80) return '🟢';
  if (value >= 61) return '🟡';
  if (value >= 31) return '🟠';
  return '🔴';
}

function getDelta(value: number, target: number = 100) {
  return value - target;
}

export default function MetasHeatmap() {
  const [expandedMeta, setExpandedMeta] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'eixo' | 'prazo'>('eixo');
  const heatmapRef = useRef<HTMLDivElement>(null);

  const handleExport = useCallback(async () => {
    if (!heatmapRef.current) return;
    try {
      const canvas = await html2canvas(heatmapRef.current, {
        backgroundColor: '#ffffff',
        scale: 2,
        useCORS: true,
      });
      const link = document.createElement('a');
      link.download = `metas-nacionais-heatmap-${new Date().toISOString().slice(0, 10)}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      toast.success('Heatmap exportado com sucesso!');
    } catch {
      toast.error('Erro ao exportar heatmap.');
    }
  }, []);

  return (
    <div className="space-y-4">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold" style={{ color: BLUE }}>
            Metas Nacionais TJAC — Heatmap Interativo
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Dados atualizados do <a href={POWERBI_URL} target="_blank" rel="noopener noreferrer" className="underline hover:text-primary inline-flex items-center gap-1">Painel CNJ <ExternalLink className="w-3 h-3" /></a> · Atualizado em 28/03/2026
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-xl border border-gray-200 overflow-hidden text-sm">
            <button
              onClick={() => setViewMode('eixo')}
              className={cn(
                'px-3 py-1.5 flex items-center gap-1.5 transition-colors',
                viewMode === 'eixo' ? 'text-white' : 'text-gray-600 hover:bg-gray-50'
              )}
              style={viewMode === 'eixo' ? { backgroundColor: BLUE } : {}}
            >
              <Layers className="w-3.5 h-3.5" />
              Visão por Eixo
            </button>
            <button
              onClick={() => setViewMode('prazo')}
              className={cn(
                'px-3 py-1.5 flex items-center gap-1.5 transition-colors',
                viewMode === 'prazo' ? 'text-white' : 'text-gray-600 hover:bg-gray-50'
              )}
              style={viewMode === 'prazo' ? { backgroundColor: BLUE } : {}}
            >
              <Clock className="w-3.5 h-3.5" />
              Visão por Prazo
            </button>
          </div>
          <button
            onClick={handleExport}
            className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-xl border border-gray-200 hover:bg-gray-50 transition-colors"
          >
            <Download className="w-4 h-4" />
            Exportar PNG
          </button>
        </div>
      </div>

      {/* Heatmap Grid */}
      <div ref={heatmapRef} className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-5 py-3 border-b border-gray-100 flex items-center gap-2 text-xs text-gray-500">
          <CalendarClock className="w-4 h-4" />
          <span>Período de referência: <strong>jan/2026 — dez/2026</strong> · Fonte: Painel CNJ Power BI · Última atualização: <strong>28/03/2026</strong></span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse min-w-[800px]">
            <thead>
              <tr>
                <th
                  className="text-left px-4 py-3 text-xs font-bold uppercase tracking-wider sticky left-0 bg-white z-10 min-w-[200px]"
                  style={{ color: BLUE }}
                >
                  Meta
                </th>
                {MONTHS.map((m) => (
                  <th
                    key={m}
                    className="px-1 py-3 text-center text-xs font-semibold uppercase tracking-wider w-[60px]"
                    style={{ color: BLUE }}
                  >
                    {m}
                  </th>
                ))}
                <th className="px-3 py-3 text-center text-xs font-bold uppercase tracking-wider" style={{ color: BLUE }}>
                  Média
                </th>
              </tr>
            </thead>

            <tbody>
              {(viewMode === 'prazo'
                ? [...METAS].sort((a, b) => {
                    const aAvg = a.values.filter(v => v > 0).reduce((s, v) => s + v, 0) / (a.values.filter(v => v > 0).length || 1);
                    const bAvg = b.values.filter(v => v > 0).reduce((s, v) => s + v, 0) / (b.values.filter(v => v > 0).length || 1);
                    return aAvg - bAvg;
                  })
                : METAS
              ).map((meta) => {
                const activeValues = meta.values.filter(v => v > 0);
                const avg = activeValues.length > 0
                  ? Math.round(activeValues.reduce((s, v) => s + v, 0) / activeValues.length)
                  : 0;
                const isExpanded = expandedMeta === meta.id;

                return (
                  <MetaRow
                    key={meta.id}
                    meta={meta}
                    avg={avg}
                    isExpanded={isExpanded}
                    onToggle={() => setExpandedMeta(isExpanded ? null : meta.id)}
                  />
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Legend */}
        <div className="px-5 py-3 border-t border-gray-100 flex flex-wrap items-center gap-4 text-xs text-gray-500">
          <span className="font-medium text-gray-700">Legenda:</span>
          {[
            { range: '0–30%', color: '#ef4444' },
            { range: '31–60%', color: '#f97316' },
            { range: '61–79%', color: '#eab308' },
            { range: '80–99%', color: '#22c55e' },
            { range: '100%', color: '#15803d' },
          ].map((l) => (
            <div key={l.range} className="flex items-center gap-1.5">
              <div className="w-4 h-4 rounded" style={{ backgroundColor: l.color }} />
              <span>{l.range}</span>
            </div>
          ))}
          <div className="flex items-center gap-1.5 ml-2">
            <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
            <span>Prioritária</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-4 h-4 rounded border-2 border-purple-400 animate-pulse" />
            <span>Prazo RenovaJud</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── Meta Row ── */
function MetaRow({ meta, avg, isExpanded, onToggle }: {
  meta: MetaConfig; avg: number; isExpanded: boolean; onToggle: () => void;
}) {
  // Count active months (months with data > 0)
  const activeMonths = meta.values.filter(v => v > 0).length;
  
  return (
    <>
      <tr className={cn('border-t border-gray-50 group', meta.priority && 'bg-amber-50/30')}>
        <td className="sticky left-0 bg-white z-10 px-4 py-2">
          <button
            onClick={onToggle}
            className="flex items-center gap-2 text-sm font-medium text-gray-800 hover:text-gray-600 transition-colors w-full text-left"
          >
            <motion.div animate={{ rotate: isExpanded ? 180 : 0 }} transition={{ duration: 0.2 }}>
              <ChevronDown className="w-4 h-4 text-gray-400" />
            </motion.div>
            <div className="flex flex-col">
              <span className={cn(meta.priority && 'font-bold')}>
                {meta.priority && <Star className="w-3.5 h-3.5 inline text-amber-500 fill-amber-500 mr-1 -mt-0.5" />}
                {meta.label}
                {meta.innovation && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-100 text-purple-700 font-semibold ml-2">
                    INOVAÇÃO
                  </span>
                )}
              </span>
              <span className="text-[11px] text-gray-400 font-normal truncate max-w-[180px]">
                {meta.fullLabel}
              </span>
            </div>
          </button>
        </td>

        {meta.values.map((value, monthIdx) => {
          const isDeadline = meta.deadlineMonths?.includes(monthIdx);
          const hasNoData = value === 0 && monthIdx < activeMonths;

          return (
            <td key={monthIdx} className="px-1 py-2 text-center">
              <div className="relative group/cell">
                <div
                  className={cn(
                    'w-10 h-10 mx-auto rounded-lg flex items-center justify-center text-xs font-bold transition-all duration-200 cursor-default',
                    value === 0 && !hasNoData ? 'bg-gray-50 text-gray-300' : 'text-white shadow-sm hover:scale-110 hover:shadow-md',
                    isDeadline && 'ring-2 ring-purple-400 animate-pulse',
                    hasNoData && 'ring-2 ring-red-400 animate-[pulse_1.5s_ease-in-out_infinite]',
                  )}
                  style={
                    value > 0
                      ? { backgroundColor: getCellColor(value), color: '#fff' }
                      : hasNoData
                        ? { backgroundColor: '#fee2e2', color: '#dc2626' }
                        : {}
                  }
                >
                  {value >= 100 ? (
                    <Check className="w-4 h-4" />
                  ) : value === 0 && !hasNoData ? (
                    '—'
                  ) : (
                    `${value}`
                  )}
                </div>

                {/* Tooltip */}
                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-2 bg-gray-900 text-white text-[11px] rounded-lg whitespace-nowrap opacity-0 group-hover/cell:opacity-100 pointer-events-none transition-opacity z-20 shadow-lg">
                  <div className="font-semibold mb-0.5">
                    {meta.label} · {MONTHS[monthIdx]} · {value}%
                  </div>
                  <div>Δ vs meta: {getDelta(value) >= 0 ? '+' : ''}{getDelta(value)} pp</div>
                  <div>Status: {getStatusEmoji(value)}</div>
                  {isDeadline && (
                    <div className="text-purple-300 mt-0.5">
                      ⚡ Prazo RenovaJud — 2 projetos obrigatórios
                    </div>
                  )}
                  <div className="absolute top-full left-1/2 -translate-x-1/2 w-0 h-0 border-l-4 border-r-4 border-t-4 border-transparent border-t-gray-900" />
                </div>
              </div>
            </td>
          );
        })}

        {/* Average */}
        <td className="px-3 py-2 text-center">
          <div
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-sm font-bold text-white"
            style={{ backgroundColor: avg > 0 ? getCellColor(avg) : '#d1d5db' }}
          >
            {avg > 0 ? `${avg}%` : '—'}
          </div>
        </td>
      </tr>

      <AnimatePresence>
        {isExpanded && (
          <tr>
            <td colSpan={14}>
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.25 }}
                className="overflow-hidden"
              >
                <div className="px-6 py-4 bg-gray-50/70 border-t border-gray-100">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                    <div>
                      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">Base Normativa</p>
                      <p className="text-gray-800">{meta.detail.normativa}</p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">Prazo</p>
                      <p className="text-gray-800">{meta.detail.prazo}</p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">Unidade Responsável</p>
                      <p className="text-gray-800">{meta.detail.unidade}</p>
                    </div>
                  </div>
                  <div className="mt-3">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Ações Vinculadas</p>
                    <ul className="space-y-1">
                      {meta.detail.acoes.map((acao, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm text-gray-700">
                          <div className="w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0" style={{ backgroundColor: BLUE }} />
                          {acao}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </motion.div>
            </td>
          </tr>
        )}
      </AnimatePresence>
    </>
  );
}
