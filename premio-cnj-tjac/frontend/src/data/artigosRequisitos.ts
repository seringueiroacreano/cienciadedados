// Artigos e Requisitos vinculados aos Eixos do CNJ - Prêmio Qualidade 2026

export type EixoCNJ = 'governanca' | 'produtividade' | 'transparencia' | 'tecnologia';

export interface ArtigoRequisito {
  referencia: string; // Referência na Portaria (ex: Art. 9º, I)
  requisito: string;  // Requisito correspondente
  eixo: EixoCNJ;
  unidades: string[]; // Unidades Responsáveis 1, 2, 3
}

// Dados extraídos da planilha do Prêmio CNJ Qualidade 2026
export const ARTIGOS_REQUISITOS: ArtigoRequisito[] = [
  // Eixo Governança - Art. 9º
  { referencia: 'Art. 9º, I', requisito: 'Resolução CNJ nº 219/2016', eixo: 'governanca', unidades: ['SEGEP'] },
  { referencia: 'Art. 9º, II', requisito: 'Gestão participativa na elaboração das Metas Nacionais', eixo: 'governanca', unidades: ['SEGOV'] },
  { referencia: 'Art. 9º, III', requisito: 'Gestão Socioambiental e IDS', eixo: 'governanca', unidades: ['COSUS'] },
  { referencia: 'Art. 9º, IV', requisito: 'Judicialização da Saúde', eixo: 'governanca', unidades: ['COEAS', 'NATJUS'] },
  { referencia: 'Art. 9º, V', requisito: 'Assédio Moral, Sexual e Discriminação', eixo: 'governanca', unidades: ['COPEA', 'COPED'] },
  { referencia: 'Art. 9º, VI', requisito: 'Gestão de Memória e Documental', eixo: 'governanca', unidades: ['CGMEM', 'CCOGMA', 'COMAR'] },
  { referencia: 'Art. 9º, VII', requisito: 'Política Nacional de Justiça Restaurativa', eixo: 'governanca', unidades: ['NUPJR'] },
  { referencia: 'Art. 9º, VIII', requisito: 'Instalar GMF', eixo: 'governanca', unidades: ['GMFTJ'] },
  { referencia: 'Art. 9º, IX', requisito: 'Inspeções nos estabelecimentos de medidas socioeducativas', eixo: 'governanca', unidades: ['GMFTJ'] },
  { referencia: 'Art. 9º, X', requisito: 'Participação Institucional Feminina', eixo: 'governanca', unidades: ['GAUX2', 'SEGEP', 'COMAG'] },
  { referencia: 'Art. 9º, XI', requisito: 'Centros Especializados de Atenção às Vítimas de Crimes e Atos Infracionais - CEAVI', eixo: 'governanca', unidades: ['CEAVI'] },
  { referencia: 'Art. 9º, XII', requisito: 'Acessibilidade e inclusão', eixo: 'governanca', unidades: ['COPAI', 'NUACI'] },
  { referencia: 'Art. 9º, XIII', requisito: 'Capacitação em Raça/Cor/Etnia', eixo: 'governanca', unidades: ['ESJUD'] },
  { referencia: 'Art. 9º, XIV', requisito: 'Capacitação facilitadores grupos relexivos', eixo: 'governanca', unidades: ['ESJUD'] },
  { referencia: 'Art. 9º, XV', requisito: 'Estruturação de juizados de violência doméstica e familiar', eixo: 'governanca', unidades: ['GAUX2', 'COSIV'] },
  { referencia: 'Art. 9º, XVI', requisito: 'Mulheres em condição de vulnerabilidade', eixo: 'governanca', unidades: ['SELGA', 'COSIV'] },
  { referencia: 'Art. 9º, XVII', requisito: 'Aposentadoria', eixo: 'governanca', unidades: ['COBES', 'SEGEP', 'GAUX3'] },
  { referencia: 'Art. 9º, XVIII', requisito: 'Violência Doméstica Praticada em Face de Magistradas e Servidoras', eixo: 'governanca', unidades: ['GAUX3', 'COSIV'] },
  { referencia: 'Art. 9º, XIX', requisito: 'Equipes Técnicas Multiprofissionais', eixo: 'governanca', unidades: ['ESJUD'] },
  { referencia: 'Art. 9º, XX', requisito: 'IPER - Equidade Racial', eixo: 'governanca', unidades: ['CODIV', 'SUESS', 'COPER'] },
  { referencia: 'Art. 9º, XXI', requisito: 'Adoção e Acolhimento', eixo: 'governanca', unidades: ['COGER', '2ªVIJ'] },
  { referencia: 'Art. 9º, XXII', requisito: 'Pessoa Idosa', eixo: 'governanca', unidades: ['SEGOV', 'SUESS'] },
  { referencia: 'Art. 9º, XXIII', requisito: 'População em Situação de Rua', eixo: 'governanca', unidades: ['COMMI', 'GAUX1', 'SEGOV', 'SUESS', 'ESJUD', 'SUMAE', 'COAPS'] },
  { referencia: 'Art. 9º, XXIV', requisito: 'SIDH / Corte IDH', eixo: 'governanca', unidades: ['GAUX1', 'SEGOV', 'SUESS'] },
  { referencia: 'Art. 9º, XXV (a)', requisito: 'Pena Justa - a) Inspeções', eixo: 'governanca', unidades: ['GMFTJ'] },
  { referencia: 'Art. 9º, XXV (b)', requisito: 'Pena Justa - b) Fluxo tortura, óbito e maus tratos', eixo: 'governanca', unidades: ['GMFTJ'] },
  { referencia: 'Art. 9º, XXV (c)', requisito: 'Pena Justa - c) Política Antimanicomial', eixo: 'governanca', unidades: ['GMFTJ'] },
  { referencia: 'Art. 9º, XXV (d)', requisito: 'Pena Justa - d) Capacitação', eixo: 'governanca', unidades: ['GMFTJ', 'ESJUD'] },

  // Eixo Produtividade - Art. 10
  { referencia: 'Art. 10, I', requisito: 'Melhores índices no IPC-Jus', eixo: 'produtividade', unidades: ['COGER'] },
  { referencia: 'Art. 10, II', requisito: 'Tempo médio dos pendenes', eixo: 'produtividade', unidades: ['COGER'] },
  { referencia: 'Art. 10, III', requisito: 'Índices de conciliação', eixo: 'produtividade', unidades: ['COGER'] },
  { referencia: 'Art. 10, IV', requisito: 'Cumprimento das Metas Nacionais', eixo: 'produtividade', unidades: ['COGER'] },
  { referencia: 'Art. 10, V', requisito: 'Processos antigos', eixo: 'produtividade', unidades: ['COGER'] },
  { referencia: 'Art. 10, VI', requisito: 'Tempo médio violência contra a mulher', eixo: 'produtividade', unidades: ['COGER'] },
  { referencia: 'Art. 10, VII', requisito: 'Judicialização da Saúde', eixo: 'produtividade', unidades: ['COGER'] },
  { referencia: 'Art. 10, VIII', requisito: 'Tempo médio Direito Assistencial', eixo: 'produtividade', unidades: ['COGER'] },
  { referencia: 'Art. 10, IX', requisito: 'Tempo médio Ações Penais (geral e júri)', eixo: 'produtividade', unidades: ['COGER'] },
  { referencia: 'Art. 10, X', requisito: 'Julgar IRDR ou IAC', eixo: 'produtividade', unidades: ['COGER'] },
  { referencia: 'Art. 10, XI', requisito: 'Índice de Atendimento à Demanda', eixo: 'produtividade', unidades: ['COGER'] },
  { referencia: 'Art. 10, XII', requisito: 'Solucionar as ações ambientais', eixo: 'produtividade', unidades: ['COGER'] },
  { referencia: 'Art. 10, XIII', requisito: 'Pena Justa: Incidentes de Progressão de Regime, livramento condicional e término de pena vencidos', eixo: 'produtividade', unidades: ['COGER', 'SETIC', 'GMFTJ'] },
  { referencia: 'Art. 10, XIV', requisito: 'Audiências concentradas socioeducativo', eixo: 'produtividade', unidades: ['COGER'] },
  { referencia: 'Art. 10, XV', requisito: 'Tempo atos infracionais', eixo: 'produtividade', unidades: ['COGER'] },

  // Eixo Transparência - Art. 11
  { referencia: 'Art. 11, I', requisito: 'Ranking da Transparência', eixo: 'transparencia', unidades: ['SUTOR', 'SEGOV'] },
  { referencia: 'Art. 11, II', requisito: 'Atendimento ao Cidadão - Ouvidoria', eixo: 'transparencia', unidades: ['OUVIDORIA'] },

  // Eixo Dados e Tecnologia - Art. 12
  { referencia: 'Art. 12, I', requisito: 'DataJud', eixo: 'tecnologia', unidades: ['SETIC'] },
  { referencia: 'Art. 12, II', requisito: 'MPM', eixo: 'tecnologia', unidades: ['COGER', 'SEGEP', 'SETIC'] },
  { referencia: 'Art. 12, III', requisito: 'DataJud por unidade judiciária', eixo: 'tecnologia', unidades: ['SETIC'] },
  { referencia: 'Art. 12, IV', requisito: 'Acervo Eletrônico', eixo: 'tecnologia', unidades: ['SETIC'] },
  { referencia: 'Art. 12, V', requisito: 'iGov-TIC-JUD', eixo: 'tecnologia', unidades: ['SETIC'] },
  { referencia: 'Art. 12, VI', requisito: 'PDPJ', eixo: 'tecnologia', unidades: ['SETIC'] },
  { referencia: 'Art. 12, VII', requisito: 'Codex', eixo: 'tecnologia', unidades: ['SETIC'] },
  { referencia: 'Art. 12, VIII', requisito: 'PID - Pontos de Inclusão Digital', eixo: 'tecnologia', unidades: ['SEGOV', 'SETIC'] },
  { referencia: 'Art. 12, IX', requisito: 'Pena Justa: redução da subnotificação', eixo: 'tecnologia', unidades: ['SETIC', 'GMFTJ'] },
  { referencia: 'Art. 12, X', requisito: 'Implantar o Domicílio Judicial Eletrônico', eixo: 'tecnologia', unidades: ['SETIC'] },
  { referencia: 'Art. 12, XI', requisito: 'Implantar o DJEN', eixo: 'tecnologia', unidades: ['SETIC'] },
];

// Lista mestra de todas as unidades individuais do TJAC
export const TODAS_UNIDADES: string[] = [
  '2ªVIJ',
  'CCOGMA',
  'CEAVI',
  'COAPS',
  'COBES',
  'CODIV',
  'COEAS',
  'COGER',
  'COGMA',
  'COINJ',
  'COMAG',
  'COMAR',
  'COMMI',
  'COPAI',
  'COPEA',
  'COPED',
  'COPER',
  'COSIV',
  'COSUS',
  'ESJUD',
  'GAUX1',
  'GAUX2',
  'GAUX3',
  'CGMEM',
  'GMFTJ',
  'INOVA',
  'NATJUS',
  'NUACI',
  'NUGEQ',
  'NUPJR',
  'OUVIDORIA',
  'SEGEP',
  'SEGOV',
  'SELGA',
  'SETIC',
  'SUESS',
  'SUMAE',
  'SUTOR',
].sort();

// Funções auxiliares
export function getArtigosByEixo(eixo: EixoCNJ): ArtigoRequisito[] {
  return ARTIGOS_REQUISITOS.filter((ar) => ar.eixo === eixo);
}

export function getRequisitosByEixo(eixo: EixoCNJ): string[] {
  return [...new Set(getArtigosByEixo(eixo).map((ar) => ar.requisito))];
}

export function getReferenciaOptions(eixo?: EixoCNJ): { value: string; label: string }[] {
  const items = eixo ? getArtigosByEixo(eixo) : ARTIGOS_REQUISITOS;
  return items.map((ar) => ({ value: ar.referencia, label: ar.referencia }));
}

export function getRequisitoOptions(eixo?: EixoCNJ): { value: string; label: string }[] {
  const items = eixo ? getArtigosByEixo(eixo) : ARTIGOS_REQUISITOS;
  const uniqueRequisitos = [...new Set(items.map((ar) => ar.requisito))];
  return uniqueRequisitos.map((r) => ({ value: r, label: r }));
}

export function getRequisitosByReferencia(referencia: string): string[] {
  const item = ARTIGOS_REQUISITOS.find((ar) => ar.referencia === referencia);
  return item ? [item.requisito] : [];
}

export function getRequisitoByReferencia(referencia: string): string | undefined {
  return ARTIGOS_REQUISITOS.find((ar) => ar.referencia === referencia)?.requisito;
}

export function getUnidadesByReferencia(referencia: string): string[] {
  return ARTIGOS_REQUISITOS.find((ar) => ar.referencia === referencia)?.unidades || [];
}

// Todas as unidades únicas (da lista mestra)
export function getAllUnidades(): string[] {
  return TODAS_UNIDADES;
}

export function getUnidadeOptions(): { value: string; label: string }[] {
  return TODAS_UNIDADES.map((u) => ({ value: u, label: u }));
}

export function getUnidadesByEixo(eixo: EixoCNJ): string[] {
  const unidades = getArtigosByEixo(eixo).flatMap((ar) => ar.unidades);
  return [...new Set(unidades)].sort();
}

// Funções para obter opções de unidades filtradas por referência
export function getUnidadeOptionsByReferencia(referencia: string): { value: string; label: string }[] {
  const unidades = getUnidadesByReferencia(referencia);
  return unidades.map((u) => ({ value: u, label: u }));
}

// Alias para compatibilidade
export const getArtigoOptions = getReferenciaOptions;
export const getRequisitoByArtigo = getRequisitoByReferencia;
export const getUnidadesByArtigo = getUnidadesByReferencia;
