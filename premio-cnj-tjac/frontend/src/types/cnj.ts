// Tipos do Sistema CNJ Qualidade 2026

export type StatusAcao = 'planejada' | 'em_execucao' | 'concluida' | 'atrasada';

export type StatusEvidencia = 'validada' | 'pendente';

export type PerfilUsuario = 'administrador' | 'gestor_unidade' | 'consulta';

export type EixoCNJ = 
  | 'governanca'
  | 'produtividade'
  | 'transparencia'
  | 'tecnologia';

export interface Acao {
  id: string;
  eixo: EixoCNJ;
  criterio: string;
  subcriterio?: string;
  descricao: string;
  unidade_responsavel: string;
  responsavel: string;
  prazo_inicial: string;
  prazo_final: string;
  status: StatusAcao;
  percentual_execucao: number;
  observacoes?: string;
  artigo?: string;
  requisito_atual?: string;
  created_at: string;
  updated_at: string;
}

export interface Evidencia {
  id: string;
  acao_id: string;
  nome_arquivo: string;
  tipo_arquivo: string;
  url: string;
  status: StatusEvidencia;
  data_envio: string;
  responsavel: string;
  observacoes?: string;
  artigo?: string;
  requisito_atual?: string;
  unidade_responsavel?: string;
}

export interface Indicador {
  id: string;
  nome: string;
  descricao: string;
  meta: number;
  valor_atual: number;
  unidade: string;
  eixo: EixoCNJ;
  evolucao: { mes: string; valor: number }[];
}

export interface Usuario {
  id: string;
  email: string;
  nome: string;
  perfil: PerfilUsuario;
  unidade?: string;
}

// Labels em português
export const EIXO_LABELS: Record<EixoCNJ, string> = {
  governanca: 'Governança',
  produtividade: 'Produtividade',
  transparencia: 'Transparência',
  tecnologia: 'Dados e Tecnologia',
};

export const STATUS_LABELS: Record<StatusAcao, string> = {
  planejada: 'Planejada',
  em_execucao: 'Em Execução',
  concluida: 'Concluída',
  atrasada: 'Atrasada',
};

export const PERFIL_LABELS: Record<PerfilUsuario, string> = {
  administrador: 'Administrador',
  gestor_unidade: 'Gestor de Unidade',
  consulta: 'Consulta',
};
