import { Acao, Indicador, EixoCNJ } from '@/types/cnj';

export const mockAcoes: Acao[] = [
  {
    id: '1',
    eixo: 'governanca',
    criterio: 'Planejamento Estratégico',
    subcriterio: 'Mapa Estratégico',
    descricao: 'Revisar e atualizar o Planejamento Estratégico do Tribunal para o biênio 2025-2026',
    unidade_responsavel: 'Assessoria de Planejamento',
    responsavel: 'Dr. João Silva',
    prazo_inicial: '2025-01-15',
    prazo_final: '2025-03-31',
    status: 'concluida',
    percentual_execucao: 100,
    observacoes: 'Aprovado pela Presidência em 28/03/2025',
    created_at: '2025-01-10',
    updated_at: '2025-03-28',
  },
  {
    id: '2',
    eixo: 'governanca',
    criterio: 'Gestão de Riscos',
    subcriterio: 'Matriz de Riscos',
    descricao: 'Implementar sistemática de gestão de riscos em processos críticos',
    unidade_responsavel: 'Controladoria',
    responsavel: 'Dra. Maria Santos',
    prazo_inicial: '2025-02-01',
    prazo_final: '2025-06-30',
    status: 'em_execucao',
    percentual_execucao: 65,
    observacoes: 'Fase de mapeamento de processos em andamento',
    created_at: '2025-01-20',
    updated_at: '2025-05-15',
  },
  {
    id: '3',
    eixo: 'produtividade',
    criterio: 'Tempo de Tramitação',
    descricao: 'Reduzir o tempo médio de tramitação processual em 15%',
    unidade_responsavel: 'Corregedoria',
    responsavel: 'Des. Carlos Lima',
    prazo_inicial: '2025-01-01',
    prazo_final: '2025-12-31',
    status: 'em_execucao',
    percentual_execucao: 42,
    created_at: '2025-01-05',
    updated_at: '2025-06-01',
  },
  {
    id: '4',
    eixo: 'produtividade',
    criterio: 'Taxa de Congestionamento',
    descricao: 'Implementar mutirões de conciliação para redução do acervo',
    unidade_responsavel: 'NUPEMEC',
    responsavel: 'Dra. Ana Paula Mendes',
    prazo_inicial: '2025-03-01',
    prazo_final: '2025-04-30',
    status: 'atrasada',
    percentual_execucao: 30,
    observacoes: 'Aguardando liberação de recursos orçamentários',
    created_at: '2025-02-15',
    updated_at: '2025-05-20',
  },
  {
    id: '5',
    eixo: 'transparencia',
    criterio: 'Portal da Transparência',
    descricao: 'Atualizar dados do Portal da Transparência conforme Resolução CNJ 215',
    unidade_responsavel: 'Secretaria de TI',
    responsavel: 'Pedro Oliveira',
    prazo_inicial: '2025-02-01',
    prazo_final: '2025-05-31',
    status: 'concluida',
    percentual_execucao: 100,
    created_at: '2025-01-25',
    updated_at: '2025-05-28',
  },
  {
    id: '6',
    eixo: 'tecnologia',
    criterio: 'Sistema PJe',
    subcriterio: 'Integração',
    descricao: 'Concluir integração com o BNMP 3.0 e demais sistemas nacionais',
    unidade_responsavel: 'Secretaria de TI',
    responsavel: 'Fernando Costa',
    prazo_inicial: '2025-01-15',
    prazo_final: '2025-08-31',
    status: 'em_execucao',
    percentual_execucao: 55,
    created_at: '2025-01-10',
    updated_at: '2025-06-10',
  },
  {
    id: '7',
    eixo: 'tecnologia',
    criterio: 'Segurança da Informação',
    descricao: 'Implementar LGPD e realizar treinamento de servidores',
    unidade_responsavel: 'DPO',
    responsavel: 'Lucia Ferreira',
    prazo_inicial: '2025-04-01',
    prazo_final: '2025-09-30',
    status: 'planejada',
    percentual_execucao: 0,
    created_at: '2025-03-15',
    updated_at: '2025-03-15',
  },
  {
    id: '8',
    eixo: 'tecnologia',
    criterio: 'Inovação Digital',
    descricao: 'Implementar soluções de automação e IA nos processos judiciais',
    unidade_responsavel: 'SETIC',
    responsavel: 'Roberto Almeida',
    prazo_inicial: '2025-02-15',
    prazo_final: '2025-07-31',
    status: 'em_execucao',
    percentual_execucao: 70,
    observacoes: 'Automação de triagem já em produção',
    created_at: '2025-02-01',
    updated_at: '2025-06-05',
  },
  {
    id: '9',
    eixo: 'governanca',
    criterio: 'Acessibilidade e Inclusão',
    descricao: 'Adequar instalações físicas e digitais para acessibilidade',
    unidade_responsavel: 'COPAI',
    responsavel: 'Marcos Vinicius',
    prazo_inicial: '2025-03-01',
    prazo_final: '2025-12-31',
    status: 'em_execucao',
    percentual_execucao: 25,
    created_at: '2025-02-20',
    updated_at: '2025-05-30',
  },
  {
    id: '10',
    eixo: 'governanca',
    criterio: 'Gestão Orçamentária',
    descricao: 'Implementar sistema de acompanhamento orçamentário em tempo real',
    unidade_responsavel: 'Diretoria de Orçamento',
    responsavel: 'Claudia Martins',
    prazo_inicial: '2025-05-01',
    prazo_final: '2025-10-31',
    status: 'planejada',
    percentual_execucao: 0,
    created_at: '2025-04-15',
    updated_at: '2025-04-15',
  },
];

export const mockIndicadores: Indicador[] = [
  {
    id: '1',
    nome: 'Taxa de Congestionamento',
    descricao: 'Percentual de processos pendentes em relação ao total',
    meta: 65,
    valor_atual: 72.5,
    unidade: '%',
    eixo: 'produtividade',
    evolucao: [
      { mes: 'Jan', valor: 78 },
      { mes: 'Fev', valor: 76 },
      { mes: 'Mar', valor: 75 },
      { mes: 'Abr', valor: 74 },
      { mes: 'Mai', valor: 73 },
      { mes: 'Jun', valor: 72.5 },
    ],
  },
  {
    id: '2',
    nome: 'Tempo Médio de Tramitação',
    descricao: 'Tempo médio em dias para conclusão de processos',
    meta: 280,
    valor_atual: 320,
    unidade: 'dias',
    eixo: 'produtividade',
    evolucao: [
      { mes: 'Jan', valor: 350 },
      { mes: 'Fev', valor: 345 },
      { mes: 'Mar', valor: 338 },
      { mes: 'Abr', valor: 330 },
      { mes: 'Mai', valor: 325 },
      { mes: 'Jun', valor: 320 },
    ],
  },
  {
    id: '3',
    nome: 'Índice de Atendimento à Demanda',
    descricao: 'Relação entre casos baixados e novos',
    meta: 105,
    valor_atual: 98.5,
    unidade: '%',
    eixo: 'produtividade',
    evolucao: [
      { mes: 'Jan', valor: 92 },
      { mes: 'Fev', valor: 94 },
      { mes: 'Mar', valor: 95 },
      { mes: 'Abr', valor: 96 },
      { mes: 'Mai', valor: 97 },
      { mes: 'Jun', valor: 98.5 },
    ],
  },
  {
    id: '4',
    nome: 'Índice de Transparência',
    descricao: 'Conformidade com Resolução CNJ 215',
    meta: 100,
    valor_atual: 95,
    unidade: '%',
    eixo: 'transparencia',
    evolucao: [
      { mes: 'Jan', valor: 85 },
      { mes: 'Fev', valor: 88 },
      { mes: 'Mar', valor: 90 },
      { mes: 'Abr', valor: 92 },
      { mes: 'Mai', valor: 94 },
      { mes: 'Jun', valor: 95 },
    ],
  },
  {
    id: '5',
    nome: 'Índice de Atendimento à Demanda',
    descricao: 'Percentual de processos baixados em relação aos distribuídos',
    meta: 100,
    valor_atual: 95,
    unidade: '%',
    eixo: 'produtividade',
    evolucao: [
      { mes: 'Jan', valor: 88 },
      { mes: 'Fev', valor: 90 },
      { mes: 'Mar', valor: 92 },
      { mes: 'Abr', valor: 93 },
      { mes: 'Mai', valor: 94 },
      { mes: 'Jun', valor: 95 },
    ],
  },
];

export const unidadesResponsaveis = [
  'Assessoria de Planejamento',
  'Controladoria',
  'Corregedoria',
  'NUPEMEC',
  'Secretaria de TI',
  'DPO',
  'Núcleo Socioambiental',
  'Engenharia',
  'Diretoria de Orçamento',
];

export function getEstatisticasGerais(acoes: Acao[]) {
  const total = acoes.length;
  const concluidas = acoes.filter(a => a.status === 'concluida').length;
  const emExecucao = acoes.filter(a => a.status === 'em_execucao').length;
  const atrasadas = acoes.filter(a => a.status === 'atrasada').length;
  const planejadas = acoes.filter(a => a.status === 'planejada').length;
  
  const percentualConcluido = total > 0 ? Math.round((concluidas / total) * 100) : 0;
  const percentualMedioExecucao = total > 0 
    ? Math.round(acoes.reduce((acc, a) => acc + a.percentual_execucao, 0) / total) 
    : 0;

  return {
    total,
    concluidas,
    emExecucao,
    atrasadas,
    planejadas,
    percentualConcluido,
    percentualMedioExecucao,
  };
}

export function getEstatisticasPorEixo(acoes: Acao[]) {
  const eixos: EixoCNJ[] = ['governanca', 'produtividade', 'transparencia', 'tecnologia'];
  
  return eixos.map(eixo => {
    const acoesEixo = acoes.filter(a => a.eixo === eixo);
    const total = acoesEixo.length;
    const concluidas = acoesEixo.filter(a => a.status === 'concluida').length;
    const atrasadas = acoesEixo.filter(a => a.status === 'atrasada').length;
    const percentual = total > 0 ? Math.round((concluidas / total) * 100) : 0;
    
    let status: 'success' | 'warning' | 'danger' = 'success';
    if (atrasadas > 0) status = 'danger';
    else if (percentual < 50) status = 'warning';
    
    return {
      eixo,
      total,
      concluidas,
      atrasadas,
      percentual,
      status,
    };
  });
}
