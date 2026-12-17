/**
 * Instalação e manutenção do sistema.
 * Execute instalarSistema() UMA VEZ no editor do Apps Script, logado com a conta
 * institucional do administrador (josue.silva@tjac.jus.br).
 * Pode ser executada novamente sem perda de dados (apenas completa o que faltar).
 */

function instalarSistema() {
  var props = PropertiesService.getScriptProperties();
  var executor = String(Session.getEffectiveUser().getEmail() || '').toLowerCase();

  // 1) Planilha-banco
  var id = props.getProperty('DB_ID');
  var planilha;
  if (id) {
    planilha = SpreadsheetApp.openById(id);
  } else {
    planilha = SpreadsheetApp.create('BD - ' + APP_NOME);
    planilha.setSpreadsheetTimeZone('America/Rio_Branco');
    props.setProperty('DB_ID', planilha.getId());
  }

  // 2) Pasta raiz de arquivos no Drive
  var pastaId = props.getProperty('ROOT_FOLDER_ID');
  var pasta;
  if (pastaId) {
    pasta = DriveApp.getFolderById(pastaId);
  } else {
    pasta = DriveApp.createFolder('Arquivos - ' + APP_NOME);
    props.setProperty('ROOT_FOLDER_ID', pasta.getId());
    try { DriveApp.getFileById(planilha.getId()).moveTo(pasta); } catch (e) { /* mantém na raiz */ }
  }
  Armazenamento.BUCKETS.forEach(function (b) {
    var p = pasta.getFoldersByName(b).hasNext() ? pasta.getFoldersByName(b).next() : pasta.createFolder(b);
    EDICOES_PADRAO.lista.forEach(function (ed) { if (!p.getFoldersByName(ed).hasNext()) p.createFolder(ed); });
  });

  // 3) Abas e cabeçalhos
  Object.keys(SCHEMA).forEach(function (nome) { criarAba_(planilha, nome); });
  var padrao = planilha.getSheetByName('Sheet1') || planilha.getSheetByName('Página1') || planilha.getSheetByName('Planilha1');
  if (padrao && planilha.getSheets().length > 1) planilha.deleteSheet(padrao);

  // 4) Configurações iniciais
  semearConfiguracao_('edicoes', EDICOES_PADRAO);
  semearConfiguracao_('general', { tribunal_name: 'Tribunal de Justiça do Estado do Acre', ano_premio: EDICOES_PADRAO.ativa, dias_alerta_prazo: 5 });
  semearConfiguracao_('notifications', { alertas_prazo: true, acoes_atrasadas: true, evidencias_pendentes: true, email_resumo_semanal: false });
  semearConfiguracao_('seguranca', { exigir_conta_google_primeiro_acesso: true, enviar_email_boas_vindas: true });

  // 5) Administrador principal
  var admin = adminPrincipal_();
  var r = Auth.criarConta({ email: admin, nome: 'Josué Silva', role: 'administrador' }, { email: executor || admin });

  // 6) Itens do Prêmio: 2026 com o resultado oficial (memória) e 2027 com a estrutura provisória
  semearConfiguracao_('resultados', { '2026': RESULTADO_2026 });
  semearConfiguracao_('estrutura_provisoria', { '2027': 'Itens copiados da edição 2026. Conferir artigos, alíneas e pontuações com a Portaria do Prêmio 2027.' });
  var semeados = semearItensPremio_('2026');
  var semeados27 = semearItensPremio_('2027');

  // 7) Acionador diário de alertas de prazo (07h, horário do Acre)
  var existe = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'rotinaDiariaAlertas'; });
  if (!existe) ScriptApp.newTrigger('rotinaDiariaAlertas').timeBased().everyDays(1).atHour(7).inTimezone('America/Rio_Branco').create();

  var msg = [
    'Instalação concluída.',
    'Banco de dados: ' + planilha.getUrl(),
    'Pasta de arquivos: ' + pasta.getUrl(),
    'Administrador: ' + admin + (r.criado ? ' (criado com a senha inicial ' + SENHA_INICIAL + ')' : ' (já existia)'),
    'Itens do Prêmio 2026 (resultado oficial) incluídos: ' + semeados,
    'Itens do Prêmio 2027 (estrutura PROVISÓRIA copiada de 2026 — conferir com a Portaria 2027): ' + semeados27,
    'Próximo passo: Implantar > Nova implantação > App da Web (Executar como: Eu; Quem pode acessar: qualquer pessoa em tjac.jus.br).'
  ].join('\n');
  console.log(msg);
  return msg;
}

function criarAba_(planilha, nome) {
  var cols = colunasTabela_(nome);
  var sh = planilha.getSheetByName(nome);
  if (!sh) {
    sh = planilha.insertSheet(nome);
    sh.getRange(1, 1, 1, cols.length).setValues([cols]);
  } else {
    var cab = sh.getLastColumn() ? sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String) : [];
    var faltam = cols.filter(function (c) { return cab.indexOf(c) < 0; });
    if (faltam.length) sh.getRange(1, cab.length + 1, 1, faltam.length).setValues([faltam]);
  }
  var total = sh.getLastColumn();
  sh.getRange(1, 1, 1, total).setFontWeight('bold').setBackground('#1e3a5f').setFontColor('#ffffff');
  sh.setFrozenRows(1);
  // Colunas de texto/data/json como texto puro (evita conversões automáticas do Sheets)
  var cab2 = sh.getRange(1, 1, 1, total).getValues()[0];
  cab2.forEach(function (c, i) {
    var tipo = tipoColuna_(nome, String(c));
    if (tipo !== 'int' && tipo !== 'num' && tipo !== 'bool') sh.getRange(2, i + 1, sh.getMaxRows() - 1, 1).setNumberFormat('@');
  });
  if (nome.charAt(0) === '_') {
    try { sh.protect().setDescription('Aba interna do sistema — não editar manualmente').setWarningOnly(true); } catch (e) { /* ignora */ }
  }
  Db.invalidar(nome);
  return sh;
}

function semearConfiguracao_(chave, valor) {
  var existente = Db.um('system_settings', [{ op: 'eq', col: 'key', value: chave }]);
  if (!existente) Db.inserir('system_settings', [{ key: chave, value: valor, updated_at: Db.agoraISO() }], {});
}

function semearItensPremio_(edicao) {
  var ja = Db.todos('itens_premio', [{ op: 'eq', col: 'edicao', value: edicao }]);
  if (ja.length) return 0;
  var registros;
  if (edicao === '2026') {
    registros = SEMENTE_RESULTADO_2026.map(function (i) {
      return { numero: i.numero, eixo: i.eixo, artigo_inciso: i.artigo_inciso, requisito: i.requisito, alinea: i.alinea,
        setor_responsavel: i.setor_responsavel, valor_premio: i.valor_premio, status: i.status,
        pontuacao_obtida: i.pontuacao_obtida, percentual_atingido: i.percentual_atingido, comentario_cnj: i.comentario_cnj };
    });
  } else if (edicao === '2027') {
    registros = SEMENTE_RESULTADO_2026.map(function (i) {
      return { numero: i.numero, eixo: i.eixo, artigo_inciso: i.artigo_inciso, requisito: i.requisito, alinea: i.alinea,
        setor_responsavel: i.setor_responsavel, valor_premio: i.valor_premio, status: 'pendente' };
    });
  } else {
    return 0;
  }
  Db.inserir('itens_premio', registros, { edicao: edicao, email: 'instalacao' });
  return registros.length;
}

/* ───────────── Ferramentas do administrador (executar no editor) ───────────── */

/**
 * Copia a ESTRUTURA (itens do prêmio e indicadores, sem evidências/valores) de uma edição para outra.
 * Ex.: copiarEstruturaEdicao('2026', '2027').
 */
function copiarEstruturaEdicao(origem, destino) {
  origem = String(origem); destino = String(destino);
  var ctx = { edicao: destino, email: 'copia-edicao' };
  var itens = Db.todos('itens_premio', [{ op: 'eq', col: 'edicao', value: origem }]);
  if (Db.todos('itens_premio', [{ op: 'eq', col: 'edicao', value: destino }]).length) throw new Error('A edição ' + destino + ' já possui itens.');
  Db.inserir('itens_premio', itens.map(function (i) {
    return { numero: i.numero, eixo: i.eixo, artigo_inciso: i.artigo_inciso, requisito: i.requisito, art_requisito: i.art_requisito,
      alinea: i.alinea, setor_responsavel: i.setor_responsavel, valor_premio: i.valor_premio, status: 'pendente' };
  }), ctx);
  var inds = Db.todos('indicadores', [{ op: 'eq', col: 'edicao', value: origem }]);
  Db.inserir('indicadores', inds.map(function (i) {
    return { nome: i.nome, descricao: i.descricao, meta: i.meta, valor_atual: 0, unidade: i.unidade, eixo: i.eixo,
      artigo: i.artigo, requisito_atual: i.requisito_atual, painel_url: i.painel_url, polaridade: i.polaridade };
  }), ctx);
  var cfg = edicoesConfig_();
  if (cfg.lista.indexOf(destino) < 0) cfg.lista.push(destino);
  var linha = Db.um('system_settings', [{ op: 'eq', col: 'key', value: 'edicoes' }]);
  Db.atualizar('system_settings', [linha], { value: cfg });
  return itens.length + ' itens e ' + inds.length + ' indicadores copiados para ' + destino;
}

/** Define a edição vigente e (opcionalmente) encerra as demais. Ex.: definirEdicaoAtiva('2026', ['2025']). */
function definirEdicaoAtiva(ativa, encerradas) {
  var cfg = edicoesConfig_();
  ativa = String(ativa);
  if (cfg.lista.indexOf(ativa) < 0) cfg.lista.push(ativa);
  cfg.ativa = ativa;
  if (encerradas) cfg.encerradas = encerradas.map(String);
  var linha = Db.um('system_settings', [{ op: 'eq', col: 'key', value: 'edicoes' }]);
  Db.atualizar('system_settings', [linha], { value: cfg });
  return JSON.stringify(cfg);
}

/**
 * Importa CSVs exportados do sistema antigo (Lovable/Supabase).
 * Coloque os arquivos <tabela>.csv numa pasta do Drive e passe o ID da pasta.
 * Registros sem coluna "edicao" são gravados na edição informada (padrão 2026).
 * Ex.: importarCsvDoDrive('ID_DA_PASTA', '2026')
 */
function importarCsvDoDrive(pastaId, edicaoPadrao) {
  edicaoPadrao = String(edicaoPadrao || EDICOES_PADRAO.ativa);
  var pasta = DriveApp.getFolderById(pastaId);
  var arquivos = pasta.getFiles();
  var relatorio = [];
  var ignorar = ['_credenciais', '_arquivos', '_auditoria', 'user_roles', 'profiles'];
  while (arquivos.hasNext()) {
    var arq = arquivos.next();
    var nome = arq.getName().replace(/\.csv$/i, '').replace(/-export.*$/i, '').trim();
    if (!SCHEMA[nome] || ignorar.indexOf(nome) >= 0) { relatorio.push(arq.getName() + ': ignorado'); continue; }
    var linhas = Utilities.parseCsv(arq.getBlob().getDataAsString('UTF-8'), detectarSeparador_(arq));
    if (linhas.length < 2) { relatorio.push(nome + ': vazio'); continue; }
    var cab = linhas.shift().map(function (c) { return String(c).trim(); });
    var existentes = {};
    Db.todos(nome).forEach(function (l) { if (l.id) existentes[l.id] = true; });
    var registros = linhas.filter(function (l) { return l.join('').trim() !== ''; }).map(function (l) {
      var o = {};
      cab.forEach(function (c, i) {
        if (!SCHEMA[nome].cols[c] && c !== 'edicao' && c !== 'created_by') return;
        var v = l[i];
        if (v === '' || v === 'NULL' || v === 'null') v = null;
        if (v !== null && tipoColuna_(nome, c) === 'json') { try { v = JSON.parse(v); } catch (e) { /* mantém texto */ } }
        o[c] = v;
      });
      return o;
    }).filter(function (o) { return !o.id || !existentes[o.id]; });
    var ctx = SCHEMA[nome].edicao ? { edicao: edicaoPadrao } : {};
    Db.inserir(nome, registros, ctx);
    relatorio.push(nome + ': ' + registros.length + ' registros importados');
  }
  console.log(relatorio.join('\n'));
  return relatorio.join('\n');
}

function detectarSeparador_(arq) {
  var amostra = arq.getBlob().getDataAsString('UTF-8').split('\n')[0] || '';
  return (amostra.split(';').length > amostra.split(',').length) ? ';' : ',';
}

/** Restaura a senha inicial de um usuário (uso emergencial pelo editor). */
function redefinirSenhaUsuario(email) {
  Auth.redefinirSenhaInicial(email);
  return 'Senha de ' + email + ' redefinida para a senha inicial; troca obrigatória no próximo acesso.';
}
