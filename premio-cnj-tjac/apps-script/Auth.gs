/**
 * Autenticação própria com contas institucionais @tjac.jus.br.
 *  - Contas criadas pelo administrador com senha inicial 1234.
 *  - Troca obrigatória de senha no primeiro acesso.
 *  - Senhas guardadas com sal + SHA-256 iterado (nunca em texto puro).
 *  - Bloqueio temporário após tentativas inválidas.
 *  - Sessões por token no CacheService (expiram por inatividade).
 */

var Auth = (function () {

  function normalizarEmail(email) {
    return String(email || '').trim().toLowerCase();
  }

  function emailInstitucional(email) {
    return new RegExp('^[a-z0-9._%+-]+@' + DOMINIO_INSTITUCIONAL.replace(/\./g, '\\.') + '$').test(email);
  }

  function bytesParaHex(bytes) {
    return bytes.map(function (b) { var h = (b < 0 ? b + 256 : b).toString(16); return h.length === 1 ? '0' + h : h; }).join('');
  }

  function hashSenha(senha, salt) {
    var atual = salt + '|' + senha;
    var hex = '';
    for (var i = 0; i < 500; i++) {
      hex = bytesParaHex(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, atual + '|' + hex, Utilities.Charset.UTF_8));
    }
    return hex;
  }

  function novoSalt() {
    return Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  }

  function definirSenha(email, senha, contexto) {
    email = normalizarEmail(email);
    var salt = novoSalt();
    var registro = { email: email, salt: salt, hash: hashSenha(senha, salt), tentativas: 0, bloqueado_ate: null, atualizado_em: Db.agoraISO() };
    var existente = Db.um('_credenciais', [{ op: 'eq', col: 'email', value: email }]);
    if (existente) Db.atualizar('_credenciais', [existente], registro);
    else Db.inserir('_credenciais', [registro], contexto || {});
  }

  function senhaConfere(email, senha) {
    var cred = Db.um('_credenciais', [{ op: 'eq', col: 'email', value: normalizarEmail(email) }]);
    if (!cred) return false;
    return hashSenha(String(senha), cred.salt) === cred.hash;
  }

  /** Monta o objeto de usuário exposto ao front-end. */
  function montarUsuario(perfil) {
    var papel = Db.um('user_roles', [{ op: 'eq', col: 'user_id', value: perfil.user_id }]);
    var email = normalizarEmail(perfil.email);
    var role = email === adminPrincipal_() ? 'administrador' : (papel ? papel.role : null);
    return {
      id: perfil.user_id,
      email: email,
      nome: perfil.nome,
      unidade: perfil.unidade,
      role: role,
      can_manage_users: email === adminPrincipal_() || !!(papel && papel.can_manage_users),
      is_super_admin: email === adminPrincipal_(),
      must_change_password: !!perfil.must_change_password,
      user_metadata: { nome: perfil.nome }
    };
  }

  function perfilPorEmail(email) {
    return Db.um('profiles', [{ op: 'eq', col: 'email', value: normalizarEmail(email) }]);
  }

  function criarSessao(usuario) {
    var token = Utilities.getUuid() + '.' + Utilities.getUuid();
    CacheService.getScriptCache().put('sess_' + token, JSON.stringify({ email: usuario.email }), SESSAO_TTL_SEGUNDOS);
    return token;
  }

  /** Valida o token e devolve o usuário (renovando a sessão). */
  function usuarioDoToken(token) {
    if (!token) return null;
    var cache = CacheService.getScriptCache();
    var bruto = cache.get('sess_' + token);
    if (!bruto) return null;
    var sess = JSON.parse(bruto);
    var perfil = perfilPorEmail(sess.email);
    if (!perfil) return null;
    var usuario = montarUsuario(perfil);
    if (!usuario.role) return null; // acesso revogado
    cache.put('sess_' + token, bruto, SESSAO_TTL_SEGUNDOS); // sessão deslizante
    return usuario;
  }

  function encerrarSessao(token) {
    if (token) CacheService.getScriptCache().remove('sess_' + token);
  }

  function login(email, senha) {
    email = normalizarEmail(email);
    if (!emailInstitucional(email)) throw erroApp_('Utilize seu e-mail institucional (@' + DOMINIO_INSTITUCIONAL + ').');
    if (!senha) throw erroApp_('Informe a senha.');

    var perfil = perfilPorEmail(email);
    var cred = Db.um('_credenciais', [{ op: 'eq', col: 'email', value: email }]);
    if (!perfil || !cred) {
      Utilities.sleep(400);
      throw erroApp_('E-mail não cadastrado ou senha incorreta. Se ainda não possui acesso, solicite ao administrador.');
    }

    if (cred.bloqueado_ate && new Date(cred.bloqueado_ate) > new Date()) {
      throw erroApp_('Acesso temporariamente bloqueado por excesso de tentativas. Tente novamente em alguns minutos.');
    }

    if (!senhaConfere(email, senha)) {
      var tent = (Number(cred.tentativas) || 0) + 1;
      var upd = { tentativas: tent };
      if (tent >= MAX_TENTATIVAS_LOGIN) {
        upd.bloqueado_ate = new Date(Date.now() + BLOQUEIO_MINUTOS * 60000).toISOString();
        upd.tentativas = 0;
      }
      Db.atualizar('_credenciais', [cred], upd);
      Utilities.sleep(400);
      throw erroApp_('E-mail não cadastrado ou senha incorreta.');
    }

    var usuario = montarUsuario(perfil);
    if (!usuario.role) throw erroApp_('Seu acesso está desativado. Procure o administrador do sistema.');

    // Primeiro acesso com a senha inicial: se for possível identificar a conta Google
    // de quem acessa (mesmo domínio), exige que seja a própria pessoa.
    if (usuario.must_change_password && configuracao_('exigir_conta_google_primeiro_acesso', true)) {
      var googleAtivo = '';
      try { googleAtivo = normalizarEmail(Session.getActiveUser().getEmail()); } catch (e) { googleAtivo = ''; }
      if (googleAtivo && googleAtivo !== email) {
        throw erroApp_('O primeiro acesso deve ser feito pela própria pessoa, conectada à sua conta Google institucional (' + email + '). Conta Google atual: ' + googleAtivo + '.');
      }
    }

    Db.atualizar('_credenciais', [cred], { tentativas: 0, bloqueado_ate: null });
    Db.atualizar('profiles', [perfil], { ultimo_acesso: Db.agoraISO() });
    registrarAuditoria_({ email: email }, 'login', '_sessao', [perfil.user_id], '');
    return { token: criarSessao(usuario), user: usuario };
  }

  function validarNovaSenha(senha) {
    senha = String(senha || '');
    if (senha.length < 8) return 'A senha deve ter pelo menos 8 caracteres.';
    if (!/[A-Za-z]/.test(senha) || !/\d/.test(senha)) return 'A senha deve conter letras e números.';
    if (senha === SENHA_INICIAL) return 'Escolha uma senha diferente da senha inicial.';
    return null;
  }

  function trocarSenha(usuario, senhaAtual, novaSenha) {
    if (!senhaConfere(usuario.email, senhaAtual)) throw erroApp_('A senha atual não confere.');
    var msg = validarNovaSenha(novaSenha);
    if (msg) throw erroApp_(msg);
    if (senhaAtual === novaSenha) throw erroApp_('A nova senha deve ser diferente da atual.');
    definirSenha(usuario.email, novaSenha);
    var perfil = perfilPorEmail(usuario.email);
    Db.atualizar('profiles', [perfil], { must_change_password: false });
    registrarAuditoria_(usuario, 'troca_senha', 'profiles', [usuario.id], '');
    return montarUsuario(perfilPorEmail(usuario.email));
  }

  /** Cria (ou reativa) uma conta com a senha inicial. */
  function criarConta(dados, contexto) {
    var email = normalizarEmail(dados.email);
    if (!emailInstitucional(email)) throw erroApp_('E-mail inválido: use o domínio @' + DOMINIO_INSTITUCIONAL + ' (' + email + ').');
    var role = email === adminPrincipal_() ? 'administrador' : (dados.role === 'administrador' ? 'administrador' : 'avaliador');
    var perfil = perfilPorEmail(email);
    var criado = false;
    if (!perfil) {
      perfil = Db.inserir('profiles', [{
        user_id: Utilities.getUuid(),
        email: email,
        nome: String(dados.nome || email.split('@')[0]).trim(),
        unidade: dados.unidade || null,
        must_change_password: true
      }], contexto)[0];
      definirSenha(email, SENHA_INICIAL, contexto);
      criado = true;
    }
    var papel = Db.um('user_roles', [{ op: 'eq', col: 'user_id', value: perfil.user_id }]);
    if (!papel) Db.inserir('user_roles', [{ user_id: perfil.user_id, role: role, can_manage_users: email === adminPrincipal_() }], contexto);
    return { perfil: Db.limpo(perfil), criado: criado };
  }

  function redefinirSenhaInicial(email) {
    email = normalizarEmail(email);
    var perfil = perfilPorEmail(email);
    if (!perfil) throw erroApp_('Usuário não encontrado.');
    definirSenha(email, SENHA_INICIAL);
    Db.atualizar('profiles', [perfil], { must_change_password: true });
  }

  return {
    normalizarEmail: normalizarEmail,
    emailInstitucional: emailInstitucional,
    login: login,
    usuarioDoToken: usuarioDoToken,
    encerrarSessao: encerrarSessao,
    trocarSenha: trocarSenha,
    criarConta: criarConta,
    redefinirSenhaInicial: redefinirSenhaInicial,
    montarUsuario: montarUsuario,
    perfilPorEmail: perfilPorEmail
  };
})();
