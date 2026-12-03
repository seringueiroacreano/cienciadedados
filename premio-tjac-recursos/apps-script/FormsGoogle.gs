/**
 * Prêmio TJAC de Qualidade 2026 — versão GOOGLE FORMS do formulário de recursos.
 *
 * Usa o MESMO banco (planilha e pastas criadas por instalar()), a mesma matriz de indicadores
 * (EIXOS/CATEGORIAS), o mesmo registro em PDF e o mesmo envio por e-mail do App da Web.
 *
 * Passo a passo (no editor do Apps Script, conta institucional):
 *   1. criarFormularioGoogle()     → cria o Google Form na pasta do banco e instala o gatilho de envio
 *   2. No editor do Forms: converter as perguntas "[ANEXO] …" em "Upload de arquivo" (ver README)
 *   3. agendarPrazoGoogleForm()    → abre o Forms em 04/12 00h00 e fecha em 07/12 23h59min59s
 *
 * Diferenças obrigatórias em relação ao App da Web (limites do Google Forms):
 *   - o Forms não bloqueia o envio: prazo, preclusão e evidências são verificados APÓS o envio;
 *     o registro recebe a situação (RECEBIDO / RECEBIDO COM PENDÊNCIAS / INADMISSÍVEL / INTEMPESTIVO);
 *   - o Forms não repete blocos dinamicamente: cada item tem uma pergunta "Deseja apresentar
 *     recurso referente ao Nº …?" que abre a seção de evidências do item;
 *   - perguntas de upload não podem ser criadas por script: o script cria marcadores "[ANEXO]"
 *     (um por eixo e um na impugnação) que você converte em "Upload de arquivo" no editor.
 */

var FORMS = {
  TITULO: 'Prêmio TJAC de Qualidade 2026 - Formulário para submissão de recursos contra o Resultado Preliminar',
  MAX_SERVIDORES: 5,
  ABA_MAPA: 'Forms_Mapa',
  RE_CPF: '^\\s*\\d{3}\\.?\\d{3}\\.?\\d{3}-?\\d{2}\\s*$',
  RE_PROCESSOS: '^\\s*(\\d{7}-?\\d{2}\\.?\\d{4}\\.?\\d\\.?\\d{2}\\.?\\d{4}[\\s;,]*)+$',
  RE_PERIODO: '^\\s*\\d{2}/\\d{2}/\\d{4}\\s*(a|até|-)\\s*\\d{2}/\\d{2}/\\d{4}\\s*$',
  RE_NUMERO: '^\\s*\\d+([.,]\\d+)?\\s*$'
};

// ------------------------------------------------------------------ construção
function criarFormularioGoogle() {
  var props = PropertiesService.getScriptProperties();
  var existente = props.getProperty('FORM_ID');
  if (existente) {
    try { var f0 = FormApp.openById(existente); avisar_('O Google Form já existe: ' + f0.getEditUrl() + '\nPara recriar, apague a propriedade FORM_ID (Configurações do projeto › Propriedades do script).'); return f0.getEditUrl(); } catch (e) { }
  }
  var avaliadas = tabela_('Unidades').filter(function (u) { return CATEGORIAS[u.categoria] && CATEGORIAS[u.categoria].avaliada; });
  if (!avaliadas.length) throw new Error('Aba Unidades vazia: execute instalar() antes.');

  var form = FormApp.create(FORMS.TITULO);
  DriveApp.getFileById(form.getId()).moveTo(pastaRaiz_());
  form.setDescription('Tribunal de Justiça do Estado do Acre — Portaria PRESI nº 1.961/2026 (alterada pelas Portarias nº 4.335/2026 e nº 4.919/2026).\n\n' +
    'Prazo: de 04/12/2026 até 07/12/2026, 23h59min59s (horário do Acre). Resultado Final: 18/12/2026.\n' +
    'ATENÇÃO: a interposição do primeiro recurso implica PRECLUSÃO CONSUMATIVA — não será admitido novo recurso da mesma unidade (art. 7º, § 4º). ' +
    'O recurso que não estiver acompanhado de TODAS as evidências do Anexo III, item 3 (painel/relatório, filtros, período, memória de cálculo, número e quantidade exata dos processos) não será conhecido (art. 13).\n' +
    'O registro do envio, em PDF, será enviado ao e-mail institucional do respondente.');
  form.setCollectEmail(true);
  try { form.setEmailCollectionType(FormApp.EmailCollectionType.VERIFIED); } catch (e) { }
  try { form.setRequireLogin(true); } catch (e) { }  // somente contas do domínio tjac.jus.br
  form.setAllowResponseEdits(false).setLimitOneResponsePerUser(false).setShowLinkToRespondAgain(false).setProgressBar(true)
    .setConfirmationMessage('Envio recebido. O registro em PDF, com o ID da Entrada e a situação do recebimento, será enviado ao seu e-mail institucional em alguns minutos.');
  try { form.setDestination(FormApp.DestinationType.SPREADSHEET, planilha_().getId()); } catch (e) { log_('FORMS_DESTINO', String(e)); }

  var mapa = [];
  function reg(item, chave) { mapa.push([item.getTitle(), chave]); return item; }
  function req(item) { return item.setRequired(true); }
  function txt(titulo, chave, ajuda, regex, msg) {
    var it = form.addTextItem().setTitle(titulo); if (ajuda) it.setHelpText(ajuda);
    if (regex) it.setValidation(FormApp.createTextValidation().requireTextMatchesPattern(regex).setHelpText(msg || 'Formato inválido.').build());
    return reg(it, chave);
  }
  function par(titulo, chave, ajuda, regex, msg) {
    var it = form.addParagraphTextItem().setTitle(titulo); if (ajuda) it.setHelpText(ajuda);
    var v = FormApp.createParagraphTextValidation();
    it.setValidation(regex ? v.requireTextMatchesPattern(regex).setHelpText(msg).build() : v.requireTextLengthLessThanOrEqualTo(CONFIG.LIMITE_TEXTO).setHelpText('Máximo de ' + CONFIG.LIMITE_TEXTO + ' caracteres.').build());
    return reg(it, chave);
  }
  function lista(titulo, chave, opcoes) { return reg(form.addListItem().setTitle(titulo).setChoiceValues(opcoes), chave); }
  function anexo(titulo, chave) {
    return reg(form.addParagraphTextItem().setTitle(titulo)
      .setHelpText('[ANEXO] CONVERTER EM "UPLOAD DE ARQUIVO" no editor do Forms (tipo da pergunta). Até ' + CONFIG.LIMITE_ARQ_MB + ' MB por arquivo; nomeie cada arquivo com o Nº do item (ex.: Nº2_captura_painel.pdf).'), chave);
  }

  // ---------- Página 1: identificação
  if (typeof LOGO_PDF_BASE64 !== 'undefined') {
    try { form.addImageItem().setImage(Utilities.newBlob(Utilities.base64Decode(LOGO_PDF_BASE64), 'image/png', 'logo.png')).setAlignment(FormApp.Alignment.CENTER); } catch (e) { }
  }
  form.addSectionHeaderItem().setTitle('Identificação do Respondente');
  req(lista('Identifique o Órgão:', 'orgao', ['Tribunal de Justiça do Estado do Acre']));
  req(txt('Informe o CPF do responsável pelo envio:', 'cpf', '000.000.000-00', FORMS.RE_CPF, 'Informe o CPF no formato 000.000.000-00.'));
  req(txt('Informe o nome do responsável pelo envio:', 'nome'));
  req(lista('Informe o cargo/função do responsável:', 'cargo', ['Juiz(a) de Direito titular', 'Juiz(a) de Direito designado(a)/substituto(a)', 'Desembargador(a)',
    'Diretor(a) de Secretaria / Gestor(a) da unidade', 'Chefe de Gabinete', 'Secretário(a) / Coordenador(a)', 'Outro (por delegação)']));
  req(txt('Informe a matrícula:', 'matricula'));
  var mcTipo = req(reg(form.addMultipleChoiceItem().setTitle('O que deseja apresentar?'), 'tipo'));

  // ---------- Recurso: unidade
  var pbRecUnid = form.addPageBreakItem().setTitle('Recurso contra o Resultado Preliminar — Unidade');
  var lsUnid = req(reg(form.addListItem().setTitle('Identifique a Unidade Judiciária (recurso):'), 'unidade_recurso'));

  // ---------- Questionário por categoria
  var inicioCat = {}, eixosCriados = [];
  ['1G', '2G_GAB', 'SEJUD', 'VPRES'].forEach(function (cat) {
    CATEGORIAS[cat].eixos.forEach(function (chave, i) {
      var eixo = EIXOS[chave], q = i + 1;
      var pbEixo = form.addPageBreakItem().setTitle('Questionário — ' + CATEGORIAS[cat].rotulo)
        .setHelpText('Os recursos devem ser objetivos e acompanhados das evidências do Anexo III, item 3, sob pena de não conhecimento (art. 13).');
      if (i === 0) inicioCat[cat] = pbEixo;
      var mcEixo = req(reg(form.addMultipleChoiceItem().setTitle(q + ') Você pretende apresentar recurso para algum item relacionado aos ' + eixo.titulo + '?'), 'eixo.' + chave));
      var itens = eixo.itens.map(function (d) {
        var n = d[0], sigla = d[1], max = d[2], nome = d[3], pre = 'Nº ' + n + ' (' + sigla + ') — ';
        var pbGate = form.addPageBreakItem().setTitle(q + '.' + n + ') Nº ' + n + ' - ' + sigla + ' (' + max + ' pts)');
        var mcGate = req(reg(form.addMultipleChoiceItem().setTitle('Deseja apresentar recurso referente ao Nº ' + n + ' - ' + sigla + ' - ' + nome + '?'), 'gate.' + n));
        var pbCampos = form.addPageBreakItem().setTitle('Recurso referente ao Nº ' + n + ' - ' + sigla + ' - ' + nome)
          .setHelpText('Evidências obrigatórias — Anexo III, item 3 (cláusula de barreira). Pontuação máxima do indicador: ' + max + ' pts.');
        req(par(pre + 'Apresente a seguir o recurso (fundamentação):', 'it.' + n + '.fund', 'Até 4.000 caracteres.'));
        req(lista(pre + 'a) Fonte utilizada:', 'it.' + n + '.ftipo', ['Painel de BI do PJAC (intranet)', 'Relatório oficial homologado pela área gestora', 'DataJud', 'SEEU', 'CNIUPS', 'SNA', 'CNIEP', 'Outra fonte oficial']));
        req(txt(pre + 'a) Nome exato do painel/relatório, aba e endereço:', 'it.' + n + '.fid', 'Ex.: BI PJAC › Prêmio TJAC 2026 › aba ' + sigla));
        req(txt(pre + 'b) Filtro aplicado — período:', 'it.' + n + '.fper', 'Ex.: 01/01/2026 a 30/11/2026'));
        req(txt(pre + 'b) Filtro aplicado — unidade:', 'it.' + n + '.fun'));
        req(txt(pre + 'b) Filtro aplicado — classe processual (e outros filtros):', 'it.' + n + '.fcl', 'Ex.: Todas / Procedimento Comum Cível (7); assunto, situação…'));
        req(txt(pre + 'c) Período de referência utilizado:', 'it.' + n + '.ref', 'dd/mm/aaaa a dd/mm/aaaa', FORMS.RE_PERIODO, 'Use o formato dd/mm/aaaa a dd/mm/aaaa.'));
        req(par(pre + 'd) Memória de cálculo detalhada:', 'it.' + n + '.mem', 'Demonstração aritmética e lógica do índice/pontuação pretendida.'));
        req(txt(pre + 'd) Pontuação atribuída no Resultado Preliminar:', 'it.' + n + '.pa', 'Entre 0 e ' + max + '.', FORMS.RE_NUMERO, 'Informe um número.'));
        req(txt(pre + 'd) Pontuação pretendida:', 'it.' + n + '.pp', 'Entre 0 e ' + max + '.', FORMS.RE_NUMERO, 'Informe um número.'));
        req(par(pre + 'e) Números dos processos impugnados (um por linha, padrão CNJ):', 'it.' + n + '.proc', '0000000-00.0000.8.01.0000', FORMS.RE_PROCESSOS, 'Informe números no padrão CNJ, um por linha.'));
        req(txt(pre + 'e) Quantidade exata de processos impugnados:', 'it.' + n + '.qtd', '', '^\\s*[1-9]\\d*\\s*$', 'Informe um número inteiro maior que zero.'));
        return { n: n, pbGate: pbGate, mcGate: mcGate, pbCampos: pbCampos };
      });
      var pbAnexo = form.addPageBreakItem().setTitle('Evidências anexas — ' + eixo.titulo);
      anexo('Anexe as evidências dos itens recorridos nos ' + eixo.titulo + ':', 'anexo.' + chave);
      eixosCriados.push({ cat: cat, i: i, total: CATEGORIAS[cat].eixos.length, pbEixo: pbEixo, mcEixo: mcEixo, itens: itens, pbAnexo: pbAnexo });
    });
  });

  // ---------- Declarações (fim do recurso)
  var pbDecl = form.addPageBreakItem().setTitle('Declarações');
  [['preclusao', 'Declaro ciência de que a interposição deste recurso implica preclusão consumativa: não será admitido novo recurso desta unidade (art. 7º, § 4º).'],
   ['reformatio', 'Declaro ciência de que a análise dos recursos pode ensejar acréscimo ou decréscimo da pontuação desta e das demais unidades, inclusive por reprocessamento dos dados (art. 13, § 2º).'],
   ['veracidade', 'Declaro que as informações e evidências apresentadas são verdadeiras e foram extraídas das fontes oficiais indicadas.']].forEach(function (d) {
    req(reg(form.addCheckboxItem().setTitle(d[1]).setChoiceValues(['Declaro']), 'decl.' + d[0]));
  });

  // ---------- Impugnação da lista de servidores
  var pbImp = form.addPageBreakItem().setTitle('Impugnação da lista provisória de servidores vinculados')
    .setHelpText('Processamento autônomo, sem preclusão (art. 7º, § 5º). Vinculação: lotação mínima de 6 meses no período de apuração (art. 6º); excluem-se os punidos com suspensão ou demissão em 2026 (art. 6º, § 3º). Lista definitiva: 16/12/2026.');
  req(lista('Identifique a Unidade Judiciária (impugnação):', 'imp.unidade', avaliadas.map(function (u) { return u.nome + ' (' + u.codigo + ')'; })));
  var servs = [];
  for (var k = 1; k <= FORMS.MAX_SERVIDORES; k++) {
    var pbS = form.addPageBreakItem().setTitle('Servidor(a) ' + k + ' objeto da impugnação');
    req(txt('Servidor(a) ' + k + ' — nome:', 'serv.' + k + '.nome'));
    req(txt('Servidor(a) ' + k + ' — matrícula:', 'serv.' + k + '.mat'));
    req(lista('Servidor(a) ' + k + ' — pedido:', 'serv.' + k + '.pedido', ['Inclusão na lista da unidade', 'Exclusão da lista da unidade', 'Correção de dados/lotação']));
    req(reg(form.addDateItem().setTitle('Servidor(a) ' + k + ' — lotação na unidade: início'), 'serv.' + k + '.ini'));
    req(reg(form.addDateItem().setTitle('Servidor(a) ' + k + ' — lotação na unidade: fim'), 'serv.' + k + '.fim'));
    var mcMais = k < FORMS.MAX_SERVIDORES ? req(reg(form.addMultipleChoiceItem().setTitle('Deseja incluir outro(a) servidor(a) após o(a) Servidor(a) ' + k + '?'), 'serv.' + k + '.mais')) : null;
    servs.push({ pb: pbS, mc: mcMais });
  }
  var pbImpFund = form.addPageBreakItem().setTitle('Fundamentação e evidências da impugnação');
  req(par('Apresente a fundamentação da impugnação:', 'imp.fund'));
  anexo('Anexe as evidências da impugnação (portaria de lotação, extrato do sistema de RH etc.):', 'imp.anexo');
  req(reg(form.addCheckboxItem().setTitle('Declaro que as informações prestadas são verdadeiras e conferem com o registro oficial de lotação.').setChoiceValues(['Declaro']), 'imp.veracidade'));

  // ---------- Navegação (segunda passagem: os destinos já existem)
  var ENVIAR = FormApp.PageNavigationType.SUBMIT;
  mcTipo.setChoices([mcTipo.createChoice('Recurso contra o Resultado Preliminar', pbRecUnid), mcTipo.createChoice('Impugnação da lista de servidores vinculados', pbImp)]);
  lsUnid.setChoices(avaliadas.map(function (u) { return lsUnid.createChoice(u.nome + ' (' + u.codigo + ')', inicioCat[u.categoria]); }));
  eixosCriados.forEach(function (e, idx) {
    var depois = e.i + 1 < e.total ? eixosCriados[idx + 1].pbEixo : pbDecl;
    e.mcEixo.setChoices([e.mcEixo.createChoice('Sim', e.itens[0].pbGate), e.mcEixo.createChoice('Não', depois)]);
    e.itens.forEach(function (it, j) {
      var prox = j + 1 < e.itens.length ? e.itens[j + 1].pbGate : e.pbAnexo;
      it.mcGate.setChoices([it.mcGate.createChoice('Sim', it.pbCampos), it.mcGate.createChoice('Não', prox)]);
      it.pbCampos.setGoToPage(prox);
    });
    e.pbAnexo.setGoToPage(depois);
  });
  pbDecl.setGoToPage(ENVIAR);
  servs.forEach(function (s, k) {
    if (s.mc) s.mc.setChoices([s.mc.createChoice('Sim', servs[k + 1].pb), s.mc.createChoice('Não', pbImpFund)]);
    else s.pb.setGoToPage(pbImpFund);
  });
  pbImpFund.setGoToPage(ENVIAR);

  // ---------- Mapa título → chave, gatilho, prazo
  var abaMapa = aba_(FORMS.ABA_MAPA);
  abaMapa.clear(); abaMapa.appendRow(['titulo', 'chave']);
  abaMapa.getRange(2, 1, mapa.length, 2).setValues(mapa);
  props.setProperty('FORM_ID', form.getId());
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'aoEnviarFormulario') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('aoEnviarFormulario').forForm(form).onFormSubmit().create();
  if (!modoTeste_() && new Date() < new Date(CONFIG.PRAZO_INICIO)) form.setAcceptingResponses(false).setCustomClosedFormMessage('O formulário será aberto em 04/12/2026, com a publicação do Resultado Preliminar.');

  var msg = 'Google Form criado.\nEditar: ' + form.getEditUrl() + '\nResponder: ' + form.getPublishedUrl() +
    '\nPróximo passo: no editor do Forms, converta as ' + mapa.filter(function (m) { return /^anexo\.|^imp\.anexo$/.test(m[1]); }).length +
    ' perguntas "[ANEXO]" em "Upload de arquivo" e aplique o tema (cor vinho #A01027).';
  log_('FORMS_CRIADO', msg);
  avisar_(msg);
  return msg;
}

// ------------------------------------------------------------------ prazo
function agendarPrazoGoogleForm() {
  ['abrirFormularioGoogle', 'fecharFormularioGoogle'].forEach(limparGatilhos_);
  var ini = new Date(CONFIG.PRAZO_INICIO), fim = new Date(CONFIG.PRAZO_FIM), agora = new Date();
  if (ini > agora) ScriptApp.newTrigger('abrirFormularioGoogle').timeBased().at(ini).create(); else abrirFormularioGoogle();
  if (fim > agora) ScriptApp.newTrigger('fecharFormularioGoogle').timeBased().at(fim).create(); else fecharFormularioGoogle();
  avisar_('Abertura agendada para ' + CONFIG.PRAZO_INICIO + ' e fechamento para ' + CONFIG.PRAZO_FIM + '.');
}
function abrirFormularioGoogle() { formulario_().setAcceptingResponses(true); log_('FORMS', 'Formulário aberto.'); }
function fecharFormularioGoogle() {
  formulario_().setAcceptingResponses(false).setCustomClosedFormMessage('Prazo encerrado em 07/12/2026, às 23h59min59s (art. 5º, III, da Portaria PRESI nº 1.961/2026).');
  log_('FORMS', 'Formulário fechado.');
}
function formulario_() {
  var id = PropertiesService.getScriptProperties().getProperty('FORM_ID');
  if (!id) throw new Error('Google Form não criado: execute criarFormularioGoogle().');
  return FormApp.openById(id);
}

// ------------------------------------------------------------------ recebimento
/** Gatilho "ao enviar formulário" (instalado por criarFormularioGoogle). */
function aoEnviarFormulario(e) {
  var resp = e && e.response ? e.response : formulario_().getResponses().pop();
  var mapa = {};
  tabela_(FORMS.ABA_MAPA).forEach(function (m) { mapa[m.titulo] = m.chave; });
  var v = {};
  resp.getItemResponses().forEach(function (ir) { var k = mapa[ir.getItem().getTitle()]; if (k) v[k] = ir.getResponse(); });
  var ctx = { email: String(resp.getRespondentEmail() || '').toLowerCase(), quando: resp.getTimestamp(), idResposta: resp.getId() };
  try {
    if (String(v.tipo || '').indexOf('Impugna') === 0) return registrarImpugnacaoForms_(v, ctx);
    return registrarRecursoForms_(v, ctx);
  } catch (err) {
    log_('FORMS_ERRO', ctx.idResposta + ' ' + (err && err.stack || err));
    if (CONFIG.EMAIL_COPIA) MailApp.sendEmail(CONFIG.EMAIL_COPIA, CONFIG.TITULO + ' — falha ao processar resposta do Forms', 'Resposta ' + ctx.idResposta + ' de ' + ctx.email + ': ' + err);
    throw err;
  }
}

function codigoDaOpcao_(txt) { var m = String(txt || '').match(/\((\d+)\)\s*$/); return m ? m[1] : null; }
function num_(s) { return parseFloat(String(s || '').replace(',', '.')); }
function dataISO_(br) { var m = String(br || '').match(/(\d{2})\/(\d{2})\/(\d{4})/); return m ? m[3] + '-' + m[2] + '-' + m[1] : ''; }
function situacaoPrazo_(quando) {
  if (modoTeste_()) return null;
  if (quando < new Date(CONFIG.PRAZO_INICIO)) return 'INTEMPESTIVO (antes da abertura do prazo)';
  if (quando > new Date(CONFIG.PRAZO_FIM)) return 'INTEMPESTIVO (após 07/12/2026, 23h59min59s)';
  return null;
}
function moverArquivos_(ids, pasta, prefixo) {
  return [].concat(ids || []).filter(function (id) { return /^[\w-]{20,}$/.test(String(id)); }).map(function (id) {
    var f = DriveApp.getFileById(id);
    try { f.moveTo(pasta); } catch (e) { f = f.makeCopy(f.getName(), pasta); }
    if (prefixo) try { f.setName(prefixo + f.getName()); } catch (e) { }
    return { nome: f.getName(), url: f.getUrl() };
  });
}

function registrarRecursoForms_(v, ctx) {
  var cod = codigoDaOpcao_(v.unidade_recurso), u = cod ? unidade_(cod) : null;
  if (!u) throw new Error('Unidade não identificada: ' + v.unidade_recurso);
  var cat = CATEGORIAS[u.categoria], teste = modoTeste_(), pend = [];
  if (!validaCPF_(v.cpf)) pend.push('CPF com dígito verificador inválido.');

  var eixos = [], itens = [];
  (cat ? cat.eixos : []).forEach(function (chave) {
    var resp = v['eixo.' + chave] || 'Não', reg = { chave: chave, titulo: EIXOS[chave].titulo, resposta: resp, itens: [] };
    if (resp === 'Sim') {
      EIXOS[chave].itens.forEach(function (d) {
        if (v['gate.' + d[0]] !== 'Sim') return;
        var n = d[0], g = function (c) { return String(v['it.' + n + '.' + c] || '').trim(); }, rot = 'Nº ' + n + ' (' + d[1] + ')';
        var linhas = g('proc').split(/[\n;,]+/).map(function (s) { return s.trim(); }).filter(String);
        var procs = [], vistos = {};
        linhas.forEach(function (l) { var c = cnj_(l); if (!c) pend.push(rot + ': número de processo inválido (dígito verificador): ' + l + '.'); else if (!vistos[c]) { vistos[c] = 1; procs.push(c); } });
        if (parseInt(g('qtd'), 10) !== procs.length) pend.push(rot + ': quantidade declarada (' + g('qtd') + ') difere dos ' + procs.length + ' processo(s) válido(s) listado(s).');
        if (g('fund').length < 50) pend.push(rot + ': fundamentação muito curta.');
        if (g('mem').length < 30) pend.push(rot + ': memória de cálculo insuficiente.');
        var pa = num_(g('pa')), pp = num_(g('pp'));
        if (isNaN(pa) || pa < 0 || pa > d[2] || isNaN(pp) || pp < 0 || pp > d[2]) pend.push(rot + ': pontuações fora do intervalo 0–' + d[2] + '.');
        var per = g('ref').split(/\s*(?:a|até|-)\s*/);
        var item = { eixo: chave, n: n, sigla: d[1], nome: d[3], pontosMax: d[2], fundamentacao: g('fund'), processos: procs, links: [],
          evid: { fonteTipo: g('ftipo'), fonteId: g('fid'), filtroPeriodo: g('fper'), filtroUnidade: g('fun'), filtroClasse: g('fcl'), filtroOutros: '',
                  refInicio: dataISO_(per[0]), refFim: dataISO_(per[1]), memoria: g('mem'), pontAtribuida: g('pa'), pontPretendida: g('pp'), qtd: g('qtd') } };
        reg.itens.push(item); itens.push(item);
      });
      if (!reg.itens.length) pend.push('Respondeu "Sim" aos ' + EIXOS[chave].titulo + ' sem indicar item.');
    }
    eixos.push(reg);
  });
  if (!itens.length) pend.push('Nenhum item recorrido.');
  var dec = { preclusao: !!v['decl.preclusao'], reformatio: !!v['decl.reformatio'], veracidade: !!v['decl.veracidade'] };

  var trava = LockService.getScriptLock(); trava.waitLock(30000);
  var rec, pdf;
  try {
    var situacao = situacaoPrazo_(ctx.quando);
    if (!situacao && !teste) { var ant = recursoAnterior_(u.codigo); if (ant) situacao = 'INADMISSÍVEL — PRECLUSÃO CONSUMATIVA (recurso anterior ' + ant.id + ', de ' + ant.data_hora + ')'; }
    if (!situacao) situacao = pend.length ? 'RECEBIDO COM PENDÊNCIAS' : 'RECEBIDO';
    var id = proximoId_('REC'), dataHora = Utilities.formatDate(ctx.quando, CONFIG.FUSO, 'dd/MM/yyyy HH:mm:ss');
    var pastaEnvio = subpasta_(subpasta_(pasta_(CONFIG.PASTAS.anexos), u.codigo + ' - ' + u.nome), id + (teste ? ' [TESTE]' : ''));
    eixos.forEach(function (e) {
      var links = moverArquivos_(v['anexo.' + e.chave], pastaEnvio, '');
      e.itens.forEach(function (it) { it.links = links; });
    });
    rec = { id: id, dataHora: dataHora, iso: ctx.quando.toISOString(), teste: teste, unidade: u, eixos: eixos, declaracoes: dec,
      respondente: { cpf: fmtCPF_(v.cpf), nome: String(v.nome || '').trim(), email: ctx.email, cargo: v.cargo || '', matricula: String(v.matricula || '').trim() },
      situacaoRecebimento: situacao, pendencias: pend, origem: 'Google Forms (resposta ' + ctx.idResposta + ')' };
    rec.codigoVerificacao = hash_(JSON.stringify({ id: id, u: u.codigo, r: ctx.idResposta, i: itens.map(function (x) { return [x.n, x.fundamentacao, x.evid, x.processos]; }) }));
    pdf = pdfDeHtml_(htmlRegistroRecurso_(rec, null), 'Registro_' + id + '_' + u.codigo + '.pdf');
    var arqPdf = subpasta_(pasta_(CONFIG.PASTAS.registros), u.codigo + ' - ' + u.nome).createFile(pdf);
    aba_('Recursos').appendRow([id, dataHora, rec.iso, "'" + u.codigo, u.nome, u.categoria, rec.respondente.cpf, rec.respondente.nome, rec.respondente.email,
      rec.respondente.cargo, "'" + rec.respondente.matricula, itens.length, itens.map(function (x) { return 'Nº ' + x.n + ' ' + x.sigla; }).join('; '),
      pastaEnvio.getUrl(), arqPdf.getUrl(), rec.codigoVerificacao, teste ? 'SIM' : 'NÃO', situacao,
      (pend.length ? 'Pendências: ' + pend.join(' | ') + ' · ' : '') + 'Origem: Google Forms']);
    var abaItens = aba_('Itens');
    itens.forEach(function (it) {
      var ev = it.evid;
      abaItens.appendRow([id, "'" + u.codigo, u.nome, EIXOS[it.eixo].titulo, it.n, it.sigla, it.nome, it.pontosMax, it.fundamentacao,
        ev.fonteTipo, ev.fonteId, ev.filtroPeriodo, ev.filtroUnidade, ev.filtroClasse, '', ev.refInicio, ev.refFim, ev.memoria,
        num_(ev.pontAtribuida), num_(ev.pontPretendida), it.processos.join('\n'), it.processos.length,
        it.links.map(function (l) { return l.url; }).join('\n'), teste ? 'SIM' : 'NÃO', '', '', '', '', '']);
    });
    SpreadsheetApp.flush();
    log_('FORMS_RECURSO', id + ' ' + u.codigo + ' ' + situacao);
  } finally { trava.releaseLock(); }

  enviarEmail_(rec.respondente.email, CONFIG.TITULO + ' — Registro do recurso ' + rec.id + ' — ' + u.nome,
    '<p>Recurso recebido em ' + rec.dataHora + ' (horário do Acre).</p><p><b>ID da Entrada:</b> ' + rec.id + '<br><b>Unidade:</b> ' + esc_(u.nome) +
    '<br><b>Situação no recebimento:</b> ' + esc_(rec.situacaoRecebimento) + '</p>' +
    (pend.length ? '<p><b>Pendências apontadas automaticamente</b> (serão examinadas pela Comissão Revisora; não há reabertura de prazo nem novo recurso — art. 7º, § 4º):</p><ul>' + pend.map(function (p) { return '<li>' + esc_(p) + '</li>'; }).join('') + '</ul>' : '') +
    '<p>O resultado dos recursos será divulgado em 18/12/2026 (art. 14).</p>', pdf);
  return rec.id;
}

function registrarImpugnacaoForms_(v, ctx) {
  var cod = codigoDaOpcao_(v['imp.unidade']), u = cod ? unidade_(cod) : null;
  if (!u) throw new Error('Unidade não identificada: ' + v['imp.unidade']);
  var teste = modoTeste_(), servs = [];
  for (var k = 1; k <= FORMS.MAX_SERVIDORES; k++) {
    if (!v['serv.' + k + '.nome']) continue;
    var s = { nome: v['serv.' + k + '.nome'], matricula: v['serv.' + k + '.mat'], pedido: v['serv.' + k + '.pedido'], inicio: v['serv.' + k + '.ini'], fim: v['serv.' + k + '.fim'] };
    s.meses = mesesNoPeriodo_(s.inicio, s.fim);
    servs.push(s);
  }
  var situacao = situacaoPrazo_(ctx.quando) || 'RECEBIDA';
  var id = proximoId_('IMP'), dataHora = Utilities.formatDate(ctx.quando, CONFIG.FUSO, 'dd/MM/yyyy HH:mm:ss');
  var pasta = subpasta_(subpasta_(pasta_(CONFIG.PASTAS.impugnacoes), u.codigo + ' - ' + u.nome), id + (teste ? ' [TESTE]' : ''));
  var links = moverArquivos_(v['imp.anexo'], pasta, '');
  var imp = { id: id, dataHora: dataHora, teste: teste, unidade: u, servidores: servs, fundamentacao: String(v['imp.fund'] || '').trim(), links: links,
    respondente: { cpf: fmtCPF_(v.cpf), nome: String(v.nome || '').trim(), email: ctx.email, matricula: String(v.matricula || '').trim() } };
  var pdf = pdfDeHtml_(htmlRegistroImpugnacao_(imp), 'Impugnacao_' + id + '_' + u.codigo + '.pdf');
  var arq = pasta.createFile(pdf), aba = aba_('Impugnacoes');
  servs.forEach(function (s) {
    aba.appendRow([id, dataHora, ctx.quando.toISOString(), "'" + u.codigo, u.nome, imp.respondente.cpf, imp.respondente.nome, imp.respondente.email,
      "'" + imp.respondente.matricula, s.nome, "'" + s.matricula, s.pedido, s.inicio, s.fim, s.meses, imp.fundamentacao,
      links.map(function (l) { return l.url; }).join('\n'), arq.getUrl(), teste ? 'SIM' : 'NÃO', situacao === 'RECEBIDA' ? '' : situacao, 'Origem: Google Forms']);
  });
  log_('FORMS_IMPUGNACAO', id + ' ' + u.codigo);
  enviarEmail_(imp.respondente.email, CONFIG.TITULO + ' — Impugnação ' + id + ' — ' + u.nome,
    '<p>Impugnação da lista de servidores recebida em ' + dataHora + '.</p><p><b>ID:</b> ' + id + '<br><b>Situação:</b> ' + situacao + '</p><p>A lista definitiva será divulgada em 16/12/2026.</p>', pdf);
  return id;
}

function mesesNoPeriodo_(ini, fim) {
  if (!ini || !fim || ini > fim) return '';
  var a = new Date(Math.max(new Date(ini + 'T12:00:00'), new Date('2026-01-01T12:00:00')));
  var b = new Date(Math.min(new Date(fim + 'T12:00:00'), new Date('2026-11-30T12:00:00')));
  if (a > b) return 0;
  return Math.round(((b - a) / 86400000 + 1) / 30.4375 * 10) / 10;
}
