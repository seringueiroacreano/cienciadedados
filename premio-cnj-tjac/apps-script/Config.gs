/**
 * Sistema de Planos de Ação do Prêmio CNJ de Qualidade no TJAC
 * Configuração geral e esquema do banco de dados (Planilha Google).
 *
 * Cada tabela é uma aba da planilha-banco. Abas iniciadas por "_" são internas
 * (credenciais, auditoria, arquivos) e nunca são expostas à interface.
 */

var APP_NOME = 'Sistema de Planos de Ação do Prêmio CNJ de Qualidade no TJAC';
var DOMINIO_INSTITUCIONAL = 'tjac.jus.br';
var ADMIN_PRINCIPAL_PADRAO = 'josue.silva@tjac.jus.br';
var SENHA_INICIAL = '1234';
// 2024, 2025 e 2026 preservadas como memória (somente leitura para avaliadores); 2027 é a edição vigente.
var EDICOES_PADRAO = { lista: ['2024', '2025', '2026', '2027'], ativa: '2027', encerradas: ['2024', '2025', '2026'] };
var SESSAO_TTL_SEGUNDOS = 6 * 60 * 60; // máximo do CacheService
var MAX_TENTATIVAS_LOGIN = 5;
var BLOQUEIO_MINUTOS = 15;
var TAMANHO_MAX_ARQUIVO = 10 * 1024 * 1024; // 10 MB (mesmo limite do sistema original)

/** E-mail do administrador principal (pode ser sobrescrito na propriedade ADMIN_EMAIL). */
function adminPrincipal_() {
  var p = PropertiesService.getScriptProperties().getProperty('ADMIN_EMAIL');
  return String(p || ADMIN_PRINCIPAL_PADRAO).trim().toLowerCase();
}

/**
 * Tipos de coluna: id, text, int, num, bool, date (yyyy-MM-dd), ts (ISO 8601), json.
 * Colunas "edicao" e "created_by" são adicionadas automaticamente conforme a tabela.
 */
var SCHEMA = {
  acoes: {
    edicao: true,
    cols: {
      id: 'id', eixo: 'text', criterio: 'text', subcriterio: 'text', descricao: 'text',
      unidade_responsavel: 'text', responsavel: 'text', prazo_inicial: 'date', prazo_final: 'date',
      status: 'text', percentual_execucao: 'int', observacoes: 'text', artigo: 'text',
      requisito_atual: 'text', created_at: 'ts', updated_at: 'ts'
    },
    defaults: { status: 'planejada', percentual_execucao: 0 }
  },
  evidencias: {
    edicao: true,
    cols: {
      id: 'id', acao_id: 'text', nome_arquivo: 'text', tipo_arquivo: 'text', url: 'text', status: 'text',
      data_envio: 'ts', responsavel: 'text', observacoes: 'text', artigo: 'text', requisito_atual: 'text',
      unidade_responsavel: 'text', created_at: 'ts'
    },
    defaults: { status: 'pendente' },
    nowCols: ['data_envio']
  },
  indicadores: {
    edicao: true,
    cols: {
      id: 'id', nome: 'text', descricao: 'text', meta: 'num', valor_atual: 'num', unidade: 'text', eixo: 'text',
      artigo: 'text', requisito_atual: 'text', painel_url: 'text', polaridade: 'text', created_at: 'ts', updated_at: 'ts'
    },
    defaults: { valor_atual: 0, polaridade: 'maior_melhor', unidade: '%' }
  },
  indicadores_evolucao: {
    edicao: true,
    cols: { id: 'id', indicador_id: 'text', mes: 'text', valor: 'num', created_at: 'ts' }
  },
  itens_premio: {
    edicao: true,
    cols: {
      id: 'id', numero: 'int', setor_responsavel: 'text', eixo: 'text', artigo_inciso: 'text', requisito: 'text',
      art_requisito: 'text', alinea: 'text', valor_premio: 'num', status: 'text', observacoes: 'text',
      evidencia_nome: 'text', evidencia_url: 'text', evidencia_link: 'text', evidencia_validada: 'bool',
      evidencia_validada_em: 'ts', pontuacao_obtida: 'num', pontuacao_maxima_cnj: 'num', percentual_atingido: 'text',
      comentario_cnj: 'text',
      created_at: 'ts', updated_at: 'ts'
    },
    defaults: { status: 'pendente', valor_premio: 0, evidencia_validada: false }
  },
  cnj_submissions: {
    edicao: true,
    cols: {
      id: 'id', user_id: 'text', orgao: 'text', nome_responsavel: 'text', cpf_responsavel: 'text',
      email_responsavel: 'text', form_data: 'json', status: 'text', created_at: 'ts', updated_at: 'ts'
    },
    defaults: { status: 'rascunho', form_data: {} },
    ownerCol: 'user_id'
  },
  cnj_submission_versions: {
    edicao: true,
    cols: {
      id: 'id', submission_id: 'text', user_id: 'text', label: 'text', orgao: 'text', nome_responsavel: 'text',
      cpf_responsavel: 'text', email_responsavel: 'text', form_data: 'json', created_at: 'ts'
    },
    defaults: { form_data: {} },
    ownerCol: 'user_id'
  },
  cnj_documentos: {
    edicao: true,
    cols: {
      id: 'id', user_id: 'text', item_id: 'text', nome_arquivo: 'text', storage_path: 'text',
      tamanho_bytes: 'int', tipo_arquivo: 'text', created_at: 'ts', updated_at: 'ts'
    },
    ownerCol: 'user_id'
  },
  agenda_events: {
    cols: {
      id: 'id', title: 'text', description: 'text', start_time: 'ts', end_time: 'ts', all_day: 'bool',
      location: 'text', meeting_link: 'text', color: 'text', recurrence: 'text', reminder_minutes: 'int',
      created_by: 'text', created_at: 'ts', updated_at: 'ts'
    },
    defaults: { color: '#3b82f6', all_day: false, reminder_minutes: 30 },
    ownerCol: 'created_by'
  },
  agenda_invites: {
    cols: {
      id: 'id', event_id: 'text', email: 'text', name: 'text', status: 'text', token: 'text',
      responded_at: 'ts', created_at: 'ts'
    },
    defaults: { status: 'pendente' },
    uuidCols: ['token']
  },
  notifications: {
    cols: {
      id: 'id', user_id: 'text', title: 'text', message: 'text', type: 'text', read: 'bool',
      related_acao_id: 'text', action_url: 'text', created_at: 'ts'
    },
    defaults: { type: 'info', read: false },
    ownerCol: 'user_id'
  },
  profiles: {
    cols: {
      id: 'id', user_id: 'text', nome: 'text', email: 'text', unidade: 'text', notification_preferences: 'json',
      must_change_password: 'bool', ultimo_acesso: 'ts', created_at: 'ts', updated_at: 'ts'
    },
    defaults: {
      notification_preferences: { email_alerts: true, deadline_alerts: true, system_alerts: true },
      must_change_password: true
    },
    ownerCol: 'user_id'
  },
  user_roles: {
    cols: { id: 'id', user_id: 'text', role: 'text', can_manage_users: 'bool' },
    defaults: { role: 'avaliador', can_manage_users: false },
    ownerCol: 'user_id'
  },
  system_settings: {
    cols: { id: 'id', key: 'text', value: 'json', updated_at: 'ts', updated_by: 'text' }
  },
  allowed_emails: {
    cols: { id: 'id', email: 'text', added_by: 'text', created_at: 'ts' }
  },

  /* ── Tabelas internas (nunca acessíveis pela API genérica) ── */
  _credenciais: {
    interna: true,
    cols: {
      email: 'text', salt: 'text', hash: 'text', tentativas: 'int', bloqueado_ate: 'ts', atualizado_em: 'ts'
    }
  },
  _arquivos: {
    interna: true,
    cols: {
      id: 'id', bucket: 'text', path: 'text', file_id: 'text', nome: 'text', mime: 'text', tamanho: 'int',
      edicao: 'text', created_by: 'text', created_at: 'ts'
    }
  },
  _auditoria: {
    interna: true,
    cols: {
      id: 'id', quando: 'ts', usuario: 'text', acao: 'text', tabela: 'text', registros: 'text', detalhe: 'text', edicao: 'text'
    }
  }
};

/**
 * Regras de acesso por tabela (aplicadas no servidor).
 *  read/insert/update/del:
 *    'all'   – qualquer usuário autenticado
 *    'admin' – apenas administrador
 *    'own'   – dono do registro (ownerCol) ou administrador
 *    'fill'  – avaliador só pode PREENCHER campos vazios (inclusão); alterar valores existentes é do administrador
 *    'super' – apenas o administrador principal
 *  protect: campos que o avaliador nunca pode definir/alterar via update.
 */
var REGRAS = {
  acoes:                   { read: 'all', insert: 'all', update: 'fill', del: 'admin', protect: [] },
  evidencias:              { read: 'all', insert: 'all', update: 'fill', del: 'admin', protect: ['status'] },
  indicadores:             { read: 'all', insert: 'all', update: 'fill', del: 'admin', protect: [] },
  indicadores_evolucao:    { read: 'all', insert: 'all', update: 'admin', del: 'admin' },
  itens_premio:            { read: 'all', insert: 'admin', update: 'fill', del: 'admin',
                             protect: ['status', 'evidencia_validada', 'evidencia_validada_em', 'valor_premio', 'numero',
                                       'eixo', 'artigo_inciso', 'requisito', 'art_requisito', 'alinea', 'setor_responsavel',
                                       'pontuacao_obtida', 'pontuacao_maxima_cnj', 'percentual_atingido', 'comentario_cnj'] },
  cnj_submissions:         { read: 'all', insert: 'all', update: 'own', del: 'admin' },
  cnj_submission_versions: { read: 'all', insert: 'all', update: 'admin', del: 'admin' },
  cnj_documentos:          { read: 'all', insert: 'all', update: 'own', del: 'own' },
  agenda_events:           { read: 'all', insert: 'all', update: 'own', del: 'own' },
  agenda_invites:          { read: 'all', insert: 'all', update: 'admin', del: 'all' },
  notifications:           { read: 'own', insert: 'admin', update: 'own', del: 'own' },
  profiles:                { read: 'all', insert: 'admin', update: 'own', del: 'super',
                             protect: ['email', 'user_id', 'must_change_password', 'ultimo_acesso'] },
  user_roles:              { read: 'all', insert: 'super', update: 'super', del: 'super' },
  system_settings:         { read: 'all', insert: 'admin', update: 'admin', del: 'admin' },
  allowed_emails:          { read: 'admin', insert: 'admin', update: 'admin', del: 'admin' }
};

/** Campos atualizados automaticamente (não contam como alteração do usuário). */
var CAMPOS_AUTOMATICOS = ['updated_at', 'updated_by', 'edicao', 'created_by', 'created_at', 'id'];

/** Abas com colunas completas (inclui edicao/created_by automáticos). */
function colunasTabela_(nome) {
  var t = SCHEMA[nome];
  if (!t) throw new Error('Tabela desconhecida: ' + nome);
  var cols = Object.keys(t.cols);
  if (t.edicao && cols.indexOf('edicao') < 0) cols.push('edicao');
  if (!t.interna && cols.indexOf('created_by') < 0) cols.push('created_by');
  return cols;
}

function tipoColuna_(tabela, col) {
  var t = SCHEMA[tabela];
  if (col === 'edicao' || col === 'created_by') return 'text';
  return (t && t.cols[col]) || 'text';
}
