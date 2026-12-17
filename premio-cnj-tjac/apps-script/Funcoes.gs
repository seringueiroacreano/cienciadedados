/**
 * Funções de servidor (substituem as "Edge Functions" do sistema original).
 * Chamadas pelo front-end com supabase.functions.invoke(nome, { body }).
 */

function executarFuncao_(nome, body, ctx) {
  switch (nome) {
    case 'create-user': return comTrava_(function () { return fnCriarUsuario_(body, ctx); });
    case 'create-users-batch': return comTrava_(function () { return fnCriarUsuariosLote_(body, ctx); });
    case 'reset-password': return comTrava_(function () { return fnRedefinirSenha_(body, ctx); });
    case 'send-deadline-alerts': exigirAdmin_(ctx); return enviarAlertasPrazo_(ctx.edicao);
    case 'send-event-invites': return fnEnviarConvites_(body, ctx);
    case 'send-update-reminder': exigirAdmin_(ctx); return enviarLembreteAtualizacao_(ctx.edicao);
    case 'ai-assistant': return fnAssistenteIA_(body, ctx);
    default: throw erroApp_('Função não disponível nesta versão: ' + nome);
  }
}

function exigirAdmin_(ctx) {
  if (!ctx.isAdmin) throw erroApp_('Operação restrita ao administrador.');
}

function urlSistema_() {
  try { return ScriptApp.getService().getUrl() || ''; } catch (e) { return ''; }
}

function escHtml_(s) {
  return String(s === null || s === undefined ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function enviarEmail_(para, assunto, html) {
  try {
    if (MailApp.getRemainingDailyQuota() < 1) return false;
    MailApp.sendEmail({ to: para, subject: assunto, htmlBody: html, name: 'Prêmio CNJ de Qualidade · TJAC' });
    return true;
  } catch (e) {
    console.warn('Falha ao enviar e-mail para ' + para + ': ' + e);
    return false;
  }
}

function moldeEmail_(titulo, corpoHtml) {
  var url = urlSistema_();
  return '<div style="font-family:Arial,sans-serif;max-width:620px;margin:0 auto;border:1px solid #e5e7eb;border-radius:10px;overflow:hidden">' +
    '<div style="background:#1e3a5f;color:#fff;padding:18px 24px"><div style="font-size:12px;opacity:.8">Tribunal de Justiça do Estado do Acre</div>' +
    '<div style="font-size:18px;font-weight:bold">' + escHtml_(titulo) + '</div></div>' +
    '<div style="padding:24px;color:#111827;font-size:14px;line-height:1.5">' + corpoHtml +
    (url ? '<p style="margin-top:24px"><a href="' + url + '" style="background:#1e3a5f;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none">Acessar o sistema</a></p>' : '') +
    '</div><div style="background:#f9fafb;padding:12px 24px;font-size:11px;color:#6b7280">' + escHtml_(APP_NOME) + '</div></div>';
}

/* ───────────── Usuários ───────────── */

function emailBoasVindas_(perfil) {
  var html = moldeEmail_('Seu acesso foi criado',
    '<p>Olá, <b>' + escHtml_(perfil.nome) + '</b>.</p>' +
    '<p>Você foi cadastrado(a) no <b>' + escHtml_(APP_NOME) + '</b> com o perfil de avaliador(a).</p>' +
    '<p>Para entrar, use seu e-mail institucional <b>' + escHtml_(perfil.email) + '</b> e a <b>senha inicial informada pelo administrador</b>. ' +
    'No primeiro acesso o sistema exigirá a criação de uma senha pessoal.</p>');
  // A senha inicial não é enviada por e-mail por segurança.
  return enviarEmail_(perfil.email, 'Acesso ao Sistema de Planos de Ação do Prêmio CNJ de Qualidade', html);
}

function fnCriarUsuario_(body, ctx) {
  exigirAdmin_(ctx);
  if (body.role === 'administrador' && !ctx.isSuper) throw erroApp_('Somente o administrador principal pode criar outros administradores.');
  var r = Auth.criarConta({ email: body.email, nome: body.nome, unidade: body.unidade, role: body.role }, ctx);
  if (!r.criado) return { error: 'Já existe usuário com este e-mail.' };
  registrarAuditoria_(ctx.usuario, 'criar_usuario', 'profiles', [r.perfil.user_id], r.perfil.email);
  if (configuracao_('enviar_email_boas_vindas', true)) emailBoasVindas_(r.perfil);
  return { success: true, user_id: r.perfil.user_id };
}

function fnCriarUsuariosLote_(body, ctx) {
  exigirAdmin_(ctx);
  var res = { criados: [], existentes: [], invalidos: [] };
  (body.lista || []).forEach(function (item) {
    var email = Auth.normalizarEmail(item.email);
    if (!Auth.emailInstitucional(email)) { res.invalidos.push(item.email); return; }
    var r = Auth.criarConta({ email: email, nome: item.nome, unidade: item.unidade, role: 'avaliador' }, ctx);
    if (r.criado) {
      res.criados.push(email);
      if (configuracao_('enviar_email_boas_vindas', true)) emailBoasVindas_(r.perfil);
    } else res.existentes.push(email);
  });
  registrarAuditoria_(ctx.usuario, 'criar_usuarios_lote', 'profiles', res.criados, res);
  return res;
}

function fnRedefinirSenha_(body, ctx) {
  exigirAdmin_(ctx);
  var email = Auth.normalizarEmail(body.email);
  if (email === adminPrincipal_() && !ctx.isSuper) throw erroApp_('Não é permitido redefinir a senha do administrador principal.');
  Auth.redefinirSenhaInicial(email);
  registrarAuditoria_(ctx.usuario, 'redefinir_senha', 'profiles', [email], 'senha inicial restaurada');
  return { success: true };
}

/* ───────────── Alertas de prazo ───────────── */

function enviarAlertasPrazo_(edicao) {
  edicao = edicao || edicoesConfig_().ativa;
  var geral = Db.um('system_settings', [{ op: 'eq', col: 'key', value: 'general' }]);
  var diasAntes = Number(((geral && geral.value) || {}).dias_alerta_prazo || 5);

  var hoje = new Date(); hoje.setHours(0, 0, 0, 0);
  var limite = new Date(hoje.getTime() + diasAntes * 86400000);
  var acoes = Db.todos('acoes', [{ op: 'eq', col: 'edicao', value: edicao }]).filter(function (a) {
    return a.status !== 'concluida' && a.prazo_final && new Date(a.prazo_final + 'T00:00:00') <= limite;
  });
  if (!acoes.length) return { message: 'Nenhuma ação com prazo próximo', notifications_created: 0, emails_sent: 0 };

  var perfis = Db.todos('profiles');
  var notificacoes = [], emails = 0;
  perfis.forEach(function (perfil) {
    var papel = Db.um('user_roles', [{ op: 'eq', col: 'user_id', value: perfil.user_id }]);
    if (!papel) return;
    var prefs = perfil.notification_preferences || { email_alerts: true, deadline_alerts: true };
    // Avaliadores com unidade recebem as ações de sua unidade; administradores, todas.
    var relevantes = acoes;
    if (papel.role !== 'administrador' && perfil.unidade) {
      relevantes = acoes.filter(function (a) { return a.unidade_responsavel === perfil.unidade; });
    }
    if (!relevantes.length) return;
    var atrasadas = relevantes.filter(function (a) { return new Date(a.prazo_final + 'T00:00:00') < hoje; });
    var proximas = relevantes.filter(function (a) { return new Date(a.prazo_final + 'T00:00:00') >= hoje; });
    if (prefs.deadline_alerts !== false) {
      atrasadas.forEach(function (a) {
        notificacoes.push({ user_id: perfil.user_id, title: 'Ação Atrasada', type: 'deadline', related_acao_id: a.id, action_url: '/plano-acao',
          message: 'A ação "' + String(a.descricao || '').substring(0, 50) + '..." está atrasada desde ' + dataBR_(a.prazo_final) + '.' });
      });
      proximas.forEach(function (a) {
        var dias = Math.ceil((new Date(a.prazo_final + 'T00:00:00') - hoje) / 86400000);
        notificacoes.push({ user_id: perfil.user_id, title: 'Prazo Próximo', type: 'deadline', related_acao_id: a.id, action_url: '/plano-acao',
          message: 'A ação "' + String(a.descricao || '').substring(0, 50) + '..." vence em ' + dias + ' dia(s).' });
      });
    }
    if (prefs.email_alerts !== false) {
      var lista = function (arr) {
        return arr.map(function (a) {
          return '<li><b>' + escHtml_(a.descricao) + '</b><br><span style="color:#6b7280">Prazo: ' + dataBR_(a.prazo_final) +
            ' · Unidade: ' + escHtml_(a.unidade_responsavel || '-') + '</span></li>';
        }).join('');
      };
      var corpo = '<p>Olá, ' + escHtml_(perfil.nome) + '. Seguem as ações do Plano de Ação (edição ' + edicao + ') que exigem atenção:</p>' +
        (atrasadas.length ? '<h3 style="color:#b91c1c">Atrasadas (' + atrasadas.length + ')</h3><ul>' + lista(atrasadas) + '</ul>' : '') +
        (proximas.length ? '<h3 style="color:#b45309">Prazo nos próximos ' + diasAntes + ' dias (' + proximas.length + ')</h3><ul>' + lista(proximas) + '</ul>' : '');
      var assunto = '[Alerta] ' + (atrasadas.length ? atrasadas.length + ' ação(ões) atrasada(s)' : proximas.length + ' ação(ões) com prazo próximo');
      if (enviarEmail_(perfil.email, assunto, moldeEmail_('Alerta de prazos — Prêmio CNJ ' + edicao, corpo))) emails++;
    }
  });
  if (notificacoes.length) Db.inserir('notifications', notificacoes, {});
  return { success: true, notifications_created: notificacoes.length, emails_sent: emails };
}

function enviarLembreteAtualizacao_(edicao) {
  var perfis = Db.todos('profiles');
  var enviados = 0;
  perfis.forEach(function (perfil) {
    if (!Db.um('user_roles', [{ op: 'eq', col: 'user_id', value: perfil.user_id }])) return;
    var prefs = perfil.notification_preferences || {};
    if (prefs.email_alerts === false) return;
    var corpo = '<p>Olá, ' + escHtml_(perfil.nome) + '.</p><p>Lembrete: atualize o andamento das ações, evidências e indicadores sob sua responsabilidade no Plano de Ação do Prêmio CNJ de Qualidade (edição ' + escHtml_(edicao) + ').</p>';
    if (enviarEmail_(perfil.email, 'Lembrete de atualização — Prêmio CNJ de Qualidade', moldeEmail_('Lembrete de atualização', corpo))) enviados++;
  });
  return { success: true, emails_sent: enviados };
}

function dataBR_(iso) {
  if (!iso) return '-';
  var p = String(iso).substring(0, 10).split('-');
  return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : String(iso);
}

/** Executado diariamente pelo acionador criado em instalarSistema(). */
function rotinaDiariaAlertas() {
  var notif = Db.um('system_settings', [{ op: 'eq', col: 'key', value: 'notifications' }]);
  var cfg = (notif && notif.value) || {};
  if (cfg.alertas_prazo === false) return;
  var r = enviarAlertasPrazo_(edicoesConfig_().ativa);
  console.log(JSON.stringify(r));
}

/* ───────────── Agenda ───────────── */

function fnEnviarConvites_(body, ctx) {
  var evento = Db.um('agenda_events', [{ op: 'eq', col: 'id', value: body.event_id }]);
  if (!evento) throw erroApp_('Evento não encontrado.');
  if (!ctx.isAdmin && String(evento.created_by) !== ctx.userId) throw erroApp_('Somente quem criou o evento pode enviar os convites.');
  var convites = Db.todos('agenda_invites', [{ op: 'eq', col: 'event_id', value: evento.id }]);
  var base = urlSistema_();
  var enviados = 0;
  var inicio = new Date(evento.start_time);
  var quando = Utilities.formatDate(inicio, 'America/Rio_Branco', "dd/MM/yyyy 'às' HH:mm");
  convites.forEach(function (c) {
    var aceitar = base + '?rsvp=' + encodeURIComponent(c.token) + '&resposta=aceito';
    var recusar = base + '?rsvp=' + encodeURIComponent(c.token) + '&resposta=recusado';
    var corpo = '<p>Olá' + (c.name ? ', ' + escHtml_(c.name) : '') + '.</p>' +
      '<p>Você foi convidado(a) para: <b>' + escHtml_(evento.title) + '</b></p>' +
      '<p>📅 ' + quando + (evento.location ? '<br>📍 ' + escHtml_(evento.location) : '') +
      (evento.meeting_link ? '<br>🔗 <a href="' + escHtml_(evento.meeting_link) + '">Link da reunião</a>' : '') + '</p>' +
      (evento.description ? '<p>' + escHtml_(evento.description) + '</p>' : '') +
      (base ? '<p><a href="' + aceitar + '" style="background:#16a34a;color:#fff;padding:8px 16px;border-radius:6px;text-decoration:none">Aceitar</a> &nbsp; ' +
        '<a href="' + recusar + '" style="background:#dc2626;color:#fff;padding:8px 16px;border-radius:6px;text-decoration:none">Recusar</a></p>' : '');
    var opcoes = { to: c.email, subject: 'Convite: ' + evento.title, htmlBody: moldeEmail_('Convite para reunião', corpo), name: 'Prêmio CNJ de Qualidade · TJAC' };
    try {
      MailApp.sendEmail(opcoes);
      enviados++;
    } catch (e) { console.warn('Convite não enviado: ' + e); }
  });
  return { success: true, sent: enviados };
}

/** Resposta ao convite (link do e-mail). */
function responderConvite_(token, resposta) {
  var html;
  resposta = resposta === 'aceito' ? 'aceito' : 'recusado';
  var convite = null;
  try {
    convite = comTrava_(function () {
      var c = Db.um('agenda_invites', [{ op: 'eq', col: 'token', value: token }]);
      if (!c) return null;
      Db.atualizar('agenda_invites', [c], { status: resposta, responded_at: Db.agoraISO() });
      return c;
    });
  } catch (e) { convite = null; }
  if (!convite) {
    html = '<div style="font-family:Arial;text-align:center;padding:60px"><h1>❌ Convite não encontrado</h1><p>Este link pode ter expirado.</p></div>';
  } else {
    var evento = Db.um('agenda_events', [{ op: 'eq', col: 'id', value: convite.event_id }]);
    var cor = resposta === 'aceito' ? '#22c55e' : '#ef4444';
    html = '<div style="font-family:Arial;max-width:500px;margin:40px auto;border-radius:12px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,.1)">' +
      '<div style="background:' + cor + ';padding:24px;text-align:center;color:#fff"><h1 style="margin:0">' + (resposta === 'aceito' ? '✅ Convite aceito' : '❌ Convite recusado') + '</h1></div>' +
      '<div style="padding:32px;text-align:center"><h2>' + escHtml_(evento ? evento.title : 'Evento') + '</h2><p style="color:#6b7280">Sua resposta foi registrada.</p></div></div>';
  }
  return HtmlService.createHtmlOutput(html).setTitle('Resposta ao convite');
}

/* ───────────── Assistente de IA (opcional) ───────────── */

function fnAssistenteIA_(body, ctx) {
  var chave = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY');
  if (!chave) {
    return { reply: 'O assistente de IA ainda não foi habilitado pelo administrador. ' +
      '(Configuração: propriedade de script GEMINI_API_KEY — avalie antes a política de uso de IA e proteção de dados do TJAC.)' };
  }
  var itens = Db.todos('itens_premio', [{ op: 'eq', col: 'edicao', value: ctx.edicao }]);
  var porEixo = {}, total = 0, concluidos = 0;
  itens.forEach(function (i) {
    porEixo[i.eixo] = porEixo[i.eixo] || { pontos: 0, status: {} };
    porEixo[i.eixo].pontos += Number(i.valor_premio) || 0;
    porEixo[i.eixo].status[i.status] = (porEixo[i.eixo].status[i.status] || 0) + 1;
    total += Number(i.valor_premio) || 0;
    if (i.status === 'concluído' || i.status === 'atendido') concluidos += Number(i.valor_premio) || 0;
  });
  var sistema = 'Você é o Assistente do Prêmio CNJ de Qualidade ' + ctx.edicao + ', integrado ao Sistema de Planos de Ação do Tribunal de Justiça do Acre (TJAC).\n' +
    'Ajude a entender requisitos, eixos (Governança, Produtividade, Transparência, Dados e Tecnologia), a priorizar itens e a sugerir ações concretas, indicando artigo/inciso.\n' +
    'Status atual: ' + itens.length + ' itens; ' + total + ' pontos possíveis; ' + concluidos + ' pontos concluídos.\n' +
    'Por eixo: ' + JSON.stringify(porEixo) + '\n' +
    'Responda sempre em português brasileiro, de forma objetiva, usando markdown. Não invente normas: se não souber, diga que é preciso conferir o regulamento oficial.';
  var contents = (body.messages || []).slice(-20).map(function (m) {
    return { role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: String(m.content || '') }] };
  });
  var modelo = PropertiesService.getScriptProperties().getProperty('GEMINI_MODEL') || 'gemini-2.5-flash';
  var resp = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + modelo + ':generateContent', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { 'x-goog-api-key': chave },
    payload: JSON.stringify({ systemInstruction: { parts: [{ text: sistema }] }, contents: contents })
  });
  if (resp.getResponseCode() === 429) return { reply: 'Limite de requisições do assistente excedido. Tente novamente em instantes.' };
  if (resp.getResponseCode() >= 300) throw erroApp_('Falha no assistente de IA (' + resp.getResponseCode() + ').');
  var json = JSON.parse(resp.getContentText());
  var texto = ((((json.candidates || [])[0] || {}).content || {}).parts || []).map(function (p) { return p.text || ''; }).join('');
  return { reply: texto || 'Não foi possível gerar uma resposta.' };
}
