/**
 * Ponto de entrada do aplicativo web e API chamada pelo front-end via google.script.run.
 */

/* ───────────────────────── Aplicativo web ───────────────────────── */

function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.rsvp) return responderConvite_(p.rsvp, p.resposta);
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle(APP_NOME)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1.0, viewport-fit=cover')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
}

/* ───────────────────────── Utilidades ───────────────────────── */

function erroApp_(mensagem, codigo) {
  var e = new Error(mensagem);
  e.appCode = codigo || 'APP';
  e.appError = true;
  return e;
}

function configuracao_(chave, padrao) {
  try {
    var linha = Db.um('system_settings', [{ op: 'eq', col: 'key', value: 'seguranca' }]);
    if (linha && linha.value && linha.value.hasOwnProperty(chave)) return linha.value[chave];
  } catch (e) { /* sem configuração */ }
  return padrao;
}

function edicoesConfig_() {
  var linha = Db.um('system_settings', [{ op: 'eq', col: 'key', value: 'edicoes' }]);
  var v = (linha && linha.value) || EDICOES_PADRAO;
  return {
    lista: (v.lista || EDICOES_PADRAO.lista).map(String),
    ativa: String(v.ativa || EDICOES_PADRAO.ativa),
    encerradas: (v.encerradas || []).map(String)
  };
}

function registrarAuditoria_(usuario, acao, tabela, ids, detalhe, edicao) {
  try {
    var txt = typeof detalhe === 'string' ? detalhe : JSON.stringify(detalhe || '');
    if (txt.length > 2000) txt = txt.substring(0, 2000) + '…';
    Db.inserir('_auditoria', [{
      quando: Db.agoraISO(),
      usuario: (usuario && usuario.email) || 'sistema',
      acao: acao,
      tabela: tabela,
      registros: (ids || []).join(','),
      detalhe: txt,
      edicao: edicao || ''
    }], {});
  } catch (e) {
    console.warn('Falha ao registrar auditoria: ' + e);
  }
}

function comTrava_(fn) {
  var trava = LockService.getScriptLock();
  if (!trava.tryLock(25000)) throw erroApp_('O sistema está ocupado no momento. Tente novamente em instantes.');
  try { return fn(); } finally { trava.releaseLock(); }
}

/* ───────────────────────── API principal ───────────────────────── */

/**
 * Recebe {action, payload, token, edicao} (JSON) e devolve {data, error, count} (JSON).
 */
function api(envelopeJson) {
  var resposta;
  try {
    var env = typeof envelopeJson === 'string' ? JSON.parse(envelopeJson) : envelopeJson;
    resposta = despachar_(env.action, env.payload || {}, env.token, env.edicao);
  } catch (e) {
    if (!e.appError) console.error(e && e.stack ? e.stack : e);
    resposta = {
      data: null,
      error: { message: e.appError ? e.message : ('Erro no servidor: ' + (e && e.message ? e.message : e)), code: e.appCode || 'INTERNAL' }
    };
  }
  return JSON.stringify(resposta);
}

function despachar_(acao, payload, token, edicaoSolicitada) {
  // Ações públicas
  if (acao === 'auth.login') {
    return { data: comTrava_(function () { return Auth.login(payload.email, payload.password); }), error: null };
  }
  if (acao === 'ping') return { data: { ok: true, app: APP_NOME }, error: null };

  // Demais ações exigem sessão válida
  var usuario = Auth.usuarioDoToken(token);
  if (!usuario) throw erroApp_('Sessão expirada. Entre novamente.', 'SESSION_EXPIRED');

  var edicoes = edicoesConfig_();
  var edicao = edicoes.lista.indexOf(String(edicaoSolicitada)) >= 0 ? String(edicaoSolicitada) : edicoes.ativa;
  var ctx = {
    usuario: usuario,
    email: usuario.email,
    userId: usuario.id,
    isAdmin: usuario.role === 'administrador',
    isSuper: usuario.is_super_admin,
    edicao: edicao,
    edicaoEncerrada: edicoes.encerradas.indexOf(edicao) >= 0
  };

  // Primeiro acesso: só pode consultar a si mesmo, trocar a senha ou sair.
  if (usuario.must_change_password && ['auth.me', 'auth.changePassword', 'auth.logout', 'meta.edicoes'].indexOf(acao) < 0) {
    throw erroApp_('Defina sua senha pessoal antes de continuar.', 'MUST_CHANGE_PASSWORD');
  }

  switch (acao) {
    case 'auth.me': return { data: usuario, error: null };
    case 'auth.logout': Auth.encerrarSessao(token); return { data: true, error: null };
    case 'auth.changePassword':
      return { data: comTrava_(function () { return Auth.trocarSenha(usuario, payload.currentPassword, payload.password); }), error: null };
    case 'meta.edicoes': return { data: edicoes, error: null };
    case 'db': return executarDb_(payload, ctx);
    case 'rpc': return { data: executarRpc_(payload.fn, payload.args || {}, ctx), error: null };
    case 'fn': return { data: executarFuncao_(payload.name, payload.body || {}, ctx), error: null };
    case 'storage.upload': return { data: comTrava_(function () { return Armazenamento.enviar(payload, ctx); }), error: null };
    case 'storage.remove': return { data: comTrava_(function () { return Armazenamento.remover(payload, ctx); }), error: null };
    case 'storage.url': return { data: Armazenamento.url(payload, ctx), error: null };
    case 'storage.download': return { data: Armazenamento.baixar(payload, ctx), error: null };
    default: throw erroApp_('Ação desconhecida: ' + acao);
  }
}

/* ───────────────────────── Banco de dados (genérico) ───────────────────────── */

function regraPermite_(regra, ctx) {
  if (regra === 'all') return true;
  if (regra === 'admin') return ctx.isAdmin;
  if (regra === 'super') return ctx.isSuper;
  return null; // 'own' e 'fill' dependem do registro
}

function ehDono_(tabela, linha, ctx) {
  var t = SCHEMA[tabela];
  var col = t.ownerCol;
  if (!col) return String(linha.created_by || '') === ctx.email;
  var v = String(linha[col] || '');
  return v === ctx.userId || v === ctx.email;
}

function vazio_(v) {
  return v === null || v === undefined || v === '' || (Array.isArray(v) && v.length === 0) ||
    (typeof v === 'object' && !Array.isArray(v) && v !== null && Object.keys(v).length === 0);
}

function iguais_(tabela, col, a, b) {
  var tipo = tipoColuna_(tabela, col);
  if (tipo === 'bool') return (a === true) === (b === true || b === 'true');
  if (tipo === 'int' || tipo === 'num') {
    if (vazio_(a) && vazio_(b)) return true;
    return Number(a) === Number(b);
  }
  if (tipo === 'json') return JSON.stringify(a) === JSON.stringify(b);
  if (vazio_(a) && vazio_(b)) return true;
  return String(a) === String(b);
}

function executarDb_(p, ctx) {
  var tabela = String(p.table || '');
  var t = SCHEMA[tabela];
  var regras = REGRAS[tabela];
  if (!t || t.interna || !regras) throw erroApp_('Tabela não disponível: ' + tabela);

  var filtros = (p.filters || []).slice();
  if (t.edicao) filtros.push({ op: 'eq', col: 'edicao', value: ctx.edicao });

  var op = p.op || 'select';

  if (op === 'select') {
    if (regraPermite_(regras.read, ctx) === false) throw erroApp_('Sem permissão para consultar ' + tabela + '.');
    var linhas = Db.filtrar(Db.carregar(tabela).linhas, filtros);
    if (regras.read === 'own' && !ctx.isAdmin) linhas = linhas.filter(function (l) { return ehDono_(tabela, l, ctx); });
    linhas = Db.ordenar(linhas, p.orders);
    var total = linhas.length;
    if (p.range) linhas = linhas.slice(p.range[0], p.range[1] + 1);
    if (p.limit) linhas = linhas.slice(0, p.limit);
    var dados = Db.projetar(linhas, p.columns);
    if (tabela === 'profiles' && !ctx.isAdmin) {
      dados = dados.map(function (d) {
        if (d.user_id === ctx.userId) return d;
        delete d.must_change_password; delete d.ultimo_acesso; delete d.notification_preferences;
        return d;
      });
    }
    return { data: p.head ? null : dados, error: null, count: p.count ? total : null };
  }

  // Escritas
  if (ctx.edicaoEncerrada && t.edicao && !ctx.isAdmin) {
    throw erroApp_('A edição ' + ctx.edicao + ' está encerrada e preservada como memória. Somente o administrador pode alterá-la.');
  }

  return comTrava_(function () {
    Db.invalidar(tabela);
    if (op === 'insert' || op === 'upsert') return inserirComRegras_(tabela, t, regras, p, filtros, ctx);
    if (op === 'update') return atualizarComRegras_(tabela, t, regras, p.values || {}, filtros, ctx);
    if (op === 'delete') return excluirComRegras_(tabela, t, regras, filtros, ctx);
    throw erroApp_('Operação inválida: ' + op);
  });
}

function inserirComRegras_(tabela, t, regras, p, filtros, ctx) {
  var lista = Array.isArray(p.values) ? p.values : [p.values || {}];

  if (p.op === 'upsert') {
    var chave = (p.onConflict || 'id').split(',')[0].trim();
    var paraInserir = [], resultado = [];
    lista.forEach(function (v) {
      var existente = v[chave] !== undefined && v[chave] !== null
        ? Db.um(tabela, [{ op: 'eq', col: chave, value: v[chave] }].concat(t.edicao ? [{ op: 'eq', col: 'edicao', value: ctx.edicao }] : []))
        : null;
      if (existente) resultado = resultado.concat(atualizarComRegras_(tabela, t, regras, v, [{ op: 'eq', col: 'id', value: existente.id }], ctx).data);
      else paraInserir.push(v);
    });
    if (paraInserir.length) resultado = resultado.concat(inserirComRegras_(tabela, t, regras, { values: paraInserir, op: 'insert' }, filtros, ctx).data);
    return { data: resultado, error: null };
  }

  var permite = regraPermite_(regras.insert, ctx);
  if (permite === false) throw erroApp_('Inclusão em ' + tabela + ' é restrita ao administrador.');

  lista = lista.map(function (v) {
    var o = {};
    for (var k in v) if (k !== '__linha') o[k] = v[k];
    if (t.edicao) o.edicao = ctx.edicao;
    // Registros "pessoais" sempre pertencem a quem inclui (exceto administrador)
    if (t.ownerCol && !ctx.isAdmin && tabela !== 'user_roles' && tabela !== 'profiles') o[t.ownerCol] = ctx.userId;
    if (!ctx.isAdmin && regras.protect) regras.protect.forEach(function (c) { if (c !== 'status') delete o[c]; });
    if (tabela === 'evidencias' && !ctx.isAdmin) o.status = 'pendente';
    return o;
  });

  var novos = Db.inserir(tabela, lista, ctx);
  registrarAuditoria_(ctx.usuario, 'inclusao', tabela, novos.map(function (n) { return n.id; }), novos.length === 1 ? novos[0] : novos.length + ' registros', ctx.edicao);
  return { data: novos.map(Db.limpo), error: null };
}

function atualizarComRegras_(tabela, t, regras, valores, filtros, ctx) {
  if (!filtros.length) throw erroApp_('Atualização sem filtro não permitida.');
  var alvos = Db.filtrar(Db.carregar(tabela).linhas, filtros);
  if (!alvos.length) return { data: [], error: null };

  var limpos = {};
  for (var k in valores) if (['id', '__linha', 'edicao', 'created_by', 'created_at'].indexOf(k) < 0) limpos[k] = valores[k];

  if (!ctx.isAdmin) {
    var regra = regras.update;
    if (regra === 'admin' || regra === 'super') throw erroApp_('Alterações em ' + tabela + ' são restritas ao administrador.');
    alvos.forEach(function (linha) {
      if (regra === 'own') {
        if (!ehDono_(tabela, linha, ctx)) throw erroApp_('Você só pode alterar registros incluídos por você.');
        (regras.protect || []).forEach(function (c) {
          if (limpos.hasOwnProperty(c) && !iguais_(tabela, c, linha[c], limpos[c])) throw erroApp_('O campo "' + c + '" só pode ser alterado pelo administrador.');
        });
      } else if (regra === 'fill') {
        for (var c in limpos) {
          if (CAMPOS_AUTOMATICOS.indexOf(c) >= 0) continue;
          if (iguais_(tabela, c, linha[c], limpos[c])) continue; // nada muda
          if ((regras.protect || []).indexOf(c) >= 0) {
            throw erroApp_('O campo "' + c + '" só pode ser alterado pelo administrador.');
          }
          if (!vazio_(linha[c])) {
            throw erroApp_('Perfil Avaliador: é permitido incluir informações em campos vazios, mas a alteração de dados já registrados é exclusiva do administrador.');
          }
        }
      }
    });
  }

  // Super administrador não pode ser rebaixado
  if (tabela === 'user_roles' && limpos.role && limpos.role !== 'administrador') {
    alvos.forEach(function (l) {
      var perfil = Db.um('profiles', [{ op: 'eq', col: 'user_id', value: l.user_id }]);
      if (perfil && Auth.normalizarEmail(perfil.email) === adminPrincipal_()) throw erroApp_('O administrador principal não pode ter o perfil alterado.');
    });
  }

  var antes = alvos.map(function (a) {
    var o = {};
    for (var k2 in limpos) o[k2] = a[k2];
    return o;
  });
  var atualizados = Db.atualizar(tabela, alvos, limpos);
  registrarAuditoria_(ctx.usuario, 'alteracao', tabela, atualizados.map(function (a) { return a.id; }), { antes: antes.length === 1 ? antes[0] : antes.length + ' registros', depois: limpos }, ctx.edicao);
  return { data: atualizados, error: null };
}

function excluirComRegras_(tabela, t, regras, filtros, ctx) {
  if (!filtros.length || (t.edicao && filtros.length === 1)) throw erroApp_('Exclusão sem filtro não permitida.');
  var alvos = Db.filtrar(Db.carregar(tabela).linhas, filtros);
  if (!alvos.length) return { data: [], error: null };
  if (!ctx.isAdmin) {
    var regra = regras.del;
    if (regra === 'admin' || regra === 'super') throw erroApp_('Exclusões são restritas ao administrador.');
    if (regra === 'own') alvos.forEach(function (l) { if (!ehDono_(tabela, l, ctx)) throw erroApp_('Você só pode excluir registros incluídos por você.'); });
    if (tabela === 'agenda_invites') {
      alvos.forEach(function (l) {
        var ev = Db.um('agenda_events', [{ op: 'eq', col: 'id', value: l.event_id }]);
        if (!ev || String(ev.created_by) !== ctx.userId) throw erroApp_('Somente quem criou o evento pode remover convidados.');
      });
    }
  } else if (regras.del === 'super' && !ctx.isSuper) {
    throw erroApp_('Exclusão restrita ao administrador principal.');
  }
  if (tabela === 'profiles' || tabela === 'user_roles') {
    alvos.forEach(function (l) {
      var perfil = tabela === 'profiles' ? l : Db.um('profiles', [{ op: 'eq', col: 'user_id', value: l.user_id }]);
      if (perfil && Auth.normalizarEmail(perfil.email) === adminPrincipal_()) throw erroApp_('O administrador principal não pode ser removido.');
    });
  }
  var removidos = Db.excluir(tabela, alvos);
  registrarAuditoria_(ctx.usuario, 'exclusao', tabela, removidos.map(function (r) { return r.id; }), removidos.length === 1 ? removidos[0] : removidos.length + ' registros', ctx.edicao);
  return { data: removidos, error: null };
}

/* ───────────────────────── RPC (funções do banco original) ───────────────────────── */

function executarRpc_(fn, args, ctx) {
  switch (fn) {
    case 'check_is_super_admin': return ctx.isSuper;
    case 'is_super_admin':
      var perfil = Db.um('profiles', [{ op: 'eq', col: 'user_id', value: args._user_id }]);
      return !!perfil && Auth.normalizarEmail(perfil.email) === adminPrincipal_();
    case 'has_role':
      var papel = Db.um('user_roles', [{ op: 'eq', col: 'user_id', value: args._user_id }]);
      return !!papel && papel.role === args._role;
    case 'is_email_allowed':
      return !!Auth.perfilPorEmail(args._email);
    case 'current_user_unidade':
      return ctx.usuario.unidade || null;
    default:
      throw erroApp_('Função não disponível: ' + fn);
  }
}
