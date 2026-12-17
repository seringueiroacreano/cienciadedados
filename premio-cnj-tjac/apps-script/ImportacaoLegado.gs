/**
 * Importação dos dados do sistema anterior (Lovable/Supabase) para a edição 2026.
 *
 * Pacote esperado: o ZIP "sistema-cnj-dados.zip" exportado do sistema antigo, com
 *   dados-cnj/tabelas/*.csv          (acoes, evidencias, indicadores, indicadores_evolucao,
 *                                     agenda_events, agenda_invites, itens_premio, cnj_documentos)
 *   dados-cnj/anexos/_indice_anexos.csv  e os arquivos anexados, nos mesmos caminhos do sistema.
 *
 * Como usar (editor do Apps Script, logado como administrador):
 *   1. Envie o ZIP para o seu Drive institucional (qualquer pasta), sem descompactar.
 *   2. Selecione a função importarDadosLegados e clique em Executar.
 *   3. Confira o relatório no "Registro de execução". Pode ser executada de novo sem duplicar nada.
 *
 * O que acontece:
 *   • Todos os registros entram na edição 2026, preservando os IDs originais (os vínculos
 *     ação ↔ evidência e evento ↔ convite continuam valendo).
 *   • Itens do Prêmio 2026: a base semeada a partir da ficha (96 itens) é substituída pelos itens de
 *     trabalho do sistema antigo (observações, status, setores e evidências), e o resultado oficial
 *     do CNJ (pontuação obtida, máximo aplicável e comentário) é anexado a cada item correspondente.
 *   • Anexos vão para <pasta do sistema>/evidencias/2026, com o mesmo caminho lógico gravado nos
 *     registros; os arquivos sem registro vinculado ficam na subpasta "sem-vinculo".
 */

var NOME_PACOTE_LEGADO = 'sistema-cnj-dados.zip';
var TABELAS_LEGADO = ['acoes', 'evidencias', 'indicadores', 'indicadores_evolucao', 'itens_premio',
  'cnj_documentos', 'agenda_events', 'agenda_invites'];

/** Ponto de entrada pelo editor: procura o ZIP no Drive pelo nome (ou pela propriedade LEGADO_ZIP_ID). */
function importarDadosLegados() {
  var id = PropertiesService.getScriptProperties().getProperty('LEGADO_ZIP_ID');
  var arquivo;
  if (id) arquivo = DriveApp.getFileById(id);
  else {
    var it = DriveApp.getFilesByName(NOME_PACOTE_LEGADO);
    if (!it.hasNext()) throw new Error('Envie o arquivo "' + NOME_PACOTE_LEGADO + '" para o seu Drive ou informe o ID na propriedade LEGADO_ZIP_ID.');
    arquivo = it.next();
    if (it.hasNext()) throw new Error('Há mais de um "' + NOME_PACOTE_LEGADO + '" no Drive. Informe o ID do correto na propriedade LEGADO_ZIP_ID.');
  }
  var rel = importarPacoteLegado_(arquivo.getBlob(), { edicao: '2026' });
  console.log(rel.texto);
  return rel.texto;
}

/**
 * Núcleo da importação (testável). opcoes: { edicao: '2026', substituirItens: false }
 * Retorna { contagens, avisos, texto }.
 */
function importarPacoteLegado_(blobZip, opcoes) {
  opcoes = opcoes || {};
  var edicao = String(opcoes.edicao || '2026');
  if (!PropertiesService.getScriptProperties().getProperty('DB_ID')) throw new Error('Execute instalarSistema() antes de importar.');

  // 1. Abre o pacote
  var conteudo = {};
  blobZip.setContentType && blobZip.setContentType('application/zip');
  Utilities.unzip(blobZip).forEach(function (b) {
    var nome = String(b.getName() || '');
    if (!nome || /\/$/.test(nome)) return;
    var rel = nome.replace(/^.*?dados-cnj\//, '');
    conteudo[rel] = b;
  });
  var tabelas = {};
  TABELAS_LEGADO.forEach(function (t) {
    var b = conteudo['tabelas/' + t + '.csv'];
    tabelas[t] = b ? lerCsvObjetos_(b.getDataAsString('UTF-8')) : [];
  });
  if (!conteudo['tabelas/acoes.csv'] || !conteudo['tabelas/itens_premio.csv']) {
    throw new Error('O ZIP não parece ser a exportação do sistema anterior (faltam tabelas/acoes.csv ou tabelas/itens_premio.csv).');
  }
  var indice = conteudo['anexos/_indice_anexos.csv'] ? lerCsvObjetos_(conteudo['anexos/_indice_anexos.csv'].getDataAsString('UTF-8')) : [];

  var admin = adminPrincipal_();
  var perfilAdmin = Auth.perfilPorEmail(admin);
  var avisos = [];
  var contagens = {};

  return comTrava_(function () {
    // 2. Itens do Prêmio: decide se a base atual da edição pode ser substituída
    var legadoItens = tabelas.itens_premio;
    var idsLegado = {};
    legadoItens.forEach(function (r) { idsLegado[r.id] = true; });
    var atuais = Db.todos('itens_premio', [{ op: 'eq', col: 'edicao', value: edicao }]);
    var atuaisNaoLegado = atuais.filter(function (r) { return !idsLegado[r.id]; });
    if (atuaisNaoLegado.length) {
      var mexidos = atuaisNaoLegado.filter(function (r) {
        return (r.observacoes && String(r.observacoes).trim()) || r.evidencia_url || r.evidencia_link ||
          (r.created_at && r.updated_at && String(r.created_at) !== String(r.updated_at));
      });
      if (mexidos.length && !opcoes.substituirItens) {
        throw new Error('A edição ' + edicao + ' já tem ' + mexidos.length + ' item(ns) do Prêmio alterado(s) neste sistema. ' +
          'Nada foi importado. Para substituir mesmo assim, execute importarDadosLegadosSubstituindoItens().');
      }
      Db.excluir('itens_premio', atuaisNaoLegado);
      avisos.push('Itens do Prêmio ' + edicao + ': ' + atuaisNaoLegado.length + ' itens da base anterior substituídos pelos itens do sistema antigo.');
    }
    var avisosResultado = [];
    anexarResultadoOficial_(legadoItens, SEMENTES_PREMIO[edicao] || [], avisosResultado);

    // 3. Tabelas
    var mapaAutor = {};
    TABELAS_LEGADO.forEach(function (t) {
      var existentes = {};
      Db.todos(t).forEach(function (l) { if (l.id) existentes[l.id] = true; });
      var novos = tabelas[t].filter(function (r) { return r.id && !existentes[r.id]; }).map(function (r) {
        var o = converterLinhaLegado_(t, r);
        if (t === 'agenda_events' && perfilAdmin) {
          // Os autores do sistema antigo não existem aqui: os eventos passam a ser do administrador.
          if (o.created_by && o.created_by !== perfilAdmin.id) mapaAutor[o.created_by] = true;
          o.created_by = perfilAdmin.id;
        }
        return o;
      });
      var ctx = SCHEMA[t].edicao ? { edicao: edicao, email: admin } : { email: admin, userId: perfilAdmin && perfilAdmin.id };
      if (novos.length) Db.inserir(t, novos, ctx);
      contagens[t] = { no_pacote: tabelas[t].length, importados: novos.length, ja_existiam: tabelas[t].length - novos.length };
    });
    if (contagens.itens_premio.importados) avisos = avisos.concat(avisosResultado);
    if (Object.keys(mapaAutor).length) avisos.push('Agenda: eventos criados por usuários do sistema antigo passaram a pertencer ao administrador (' + admin + ').');

    // 4. Anexos
    var arq = importarAnexosLegado_(conteudo, indice, edicao, admin, avisos);
    contagens.anexos = arq;

    // 5. Conferência dos vínculos (caminhos citados nos registros que não chegaram ao Drive)
    var citados = [];
    tabelas.itens_premio.forEach(function (r) { if (r.evidencia_url) citados.push(r.evidencia_url); });
    tabelas.evidencias.forEach(function (r) { if (r.url && !/^https?:/i.test(r.url)) citados.push(r.url); });
    var faltando = citados.filter(function (p) {
      return !Db.um('_arquivos', [{ op: 'eq', col: 'bucket', value: 'evidencias' }, { op: 'eq', col: 'path', value: p }]);
    });
    if (faltando.length) avisos.push('ATENÇÃO: ' + faltando.length + ' registro(s) citam arquivo que não está no pacote: ' + faltando.join(', '));

    gravarConfiguracao_('importacao_legado', { em: Db.agoraISO(), por: admin, edicao: edicao, contagens: contagens });
    registrarAuditoria_({ email: admin, id: perfilAdmin && perfilAdmin.id }, 'importacao_legado', 'varias', [], contagens, edicao);

    var linhas = ['IMPORTAÇÃO DO SISTEMA ANTERIOR → edição ' + edicao];
    Object.keys(contagens).forEach(function (k) {
      var c = contagens[k];
      linhas.push('  ' + k + ': ' + c.importados + ' importado(s)' + (c.ja_existiam ? ', ' + c.ja_existiam + ' já existiam' : '') +
        (c.sem_vinculo ? ', ' + c.sem_vinculo + ' sem registro vinculado (pasta sem-vinculo)' : ''));
    });
    avisos.forEach(function (a) { linhas.push('• ' + a); });
    return { contagens: contagens, avisos: avisos, texto: linhas.join('\n') };
  });
}

/** Variante que substitui itens do Prêmio já alterados neste sistema (usar só com certeza). */
function importarDadosLegadosSubstituindoItens() {
  var it = DriveApp.getFilesByName(NOME_PACOTE_LEGADO);
  if (!it.hasNext()) throw new Error('Envie o arquivo "' + NOME_PACOTE_LEGADO + '" para o seu Drive.');
  var rel = importarPacoteLegado_(it.next().getBlob(), { edicao: '2026', substituirItens: true });
  console.log(rel.texto);
  return rel.texto;
}

/* ───────────── Resultado oficial → itens de trabalho ───────────── */

function chaveInciso_(s) {
  var m = /Art\.?\s*(\d+)\D*?,\s*([IVXLC]+)/.exec(String(s || ''));
  return m ? m[1] + '-' + m[2] : String(s || '');
}
function codigoAlinea_(s) {
  var m = /^\s*([a-z](?:\.\d+)*)\)/.exec(String(s || ''));
  return m ? m[1] : null;
}

/**
 * Para cada item da ficha oficial, encontra a linha de trabalho correspondente:
 * mesma alínea (código exato, ex. "b.2"); se não houver, a alínea-mãe ("b"); se o resultado é do
 * inciso inteiro, a primeira linha do inciso. Grava pontuacao_obtida, pontuacao_maxima_cnj,
 * percentual_atingido e comentario_cnj (somando quando mais de um resultado cai na mesma linha).
 */
function anexarResultadoOficial_(linhas, ficha, avisos) {
  if (!ficha.length) return;
  var porInciso = {};
  linhas.slice().sort(function (a, b) { return Number(a.numero) - Number(b.numero); }).forEach(function (r) {
    var k = chaveInciso_(r.artigo_inciso);
    (porInciso[k] = porInciso[k] || []).push(r);
  });
  var semPar = [];
  ficha.forEach(function (f) {
    var grupo = porInciso[chaveInciso_(f.artigo_inciso)];
    if (!grupo) { semPar.push(f.artigo_inciso + ' ' + (f.alinea || '')); return; }
    var alvo = null, inteiro = false;
    var cod = codigoAlinea_(f.alinea);
    while (cod && !alvo) {
      alvo = grupo.filter(function (r) { return codigoAlinea_(r.alinea) === cod; })[0] || null;
      if (!alvo) cod = cod.indexOf('.') > 0 ? cod.replace(/\.\d+$/, '') : null;
    }
    if (!alvo) { alvo = grupo[0]; inteiro = true; }
    var obtido = Number(f.pontuacao_obtida) || 0, maximo = Number(f.valor_premio) || 0;
    var rotulo = inteiro ? '[Resultado do inciso ' + f.artigo_inciso + ' completo] '
      : (codigoAlinea_(f.alinea) !== codigoAlinea_(alvo.alinea) ? '[Alínea ' + f.alinea + '] ' : '');
    var coment = rotulo + (maximo === 0 ? '(Não se aplica ao TJAC nesta apuração) ' : '') + (f.comentario_cnj || '');
    if (alvo.__res) {
      alvo.__res.obtido += obtido; alvo.__res.maximo += maximo; alvo.__res.coment.push(coment);
    } else {
      alvo.__res = { obtido: obtido, maximo: maximo, coment: [coment], perc: f.percentual_atingido };
    }
  });
  var n = 0;
  linhas.forEach(function (r) {
    if (!r.__res) return;
    n++;
    r.pontuacao_obtida = Math.round(r.__res.obtido * 100) / 100;
    r.pontuacao_maxima_cnj = r.__res.maximo;
    r.percentual_atingido = r.__res.coment.length > 1 || !r.__res.perc
      ? (r.__res.maximo ? Math.round(100 * r.__res.obtido / r.__res.maximo) + '%' : 'Não se aplica')
      : r.__res.perc;
    r.comentario_cnj = r.__res.coment.join('\n\n');
    delete r.__res;
  });
  var tot = ficha.reduce(function (s, f) { return s + (Number(f.pontuacao_obtida) || 0); }, 0);
  avisos.push('Resultado oficial anexado a ' + n + ' itens de trabalho (' + (Math.round(tot * 100) / 100) + ' pontos).' +
    (semPar.length ? ' Sem correspondência: ' + semPar.join('; ') : ''));
}

/* ───────────── Conversão de linhas ───────────── */

function converterLinhaLegado_(tabela, r) {
  var o = {};
  var cols = colunasTabela_(tabela);
  Object.keys(r).forEach(function (c) {
    if (cols.indexOf(c) < 0 || c === 'edicao') return;
    var v = r[c];
    if (v === '' || v === null || v === undefined || v === 'NULL') { o[c] = null; return; }
    var tipo = tipoColuna_(tabela, c);
    if (tipo === 'bool') v = (v === 't' || v === 'true' || v === true || v === '1');
    else if (tipo === 'ts') v = timestampIso_(v);
    else if (tipo === 'int' || tipo === 'num') { v = Number(String(v).replace(',', '.')); if (isNaN(v)) v = null; }
    else if (tipo === 'json') { try { v = JSON.parse(v); } catch (e) { /* mantém texto */ } }
    o[c] = v;
  });
  return o;
}

/** "2026-03-23 15:42:47.687145+00" → "2026-03-23T15:42:47.687Z" */
function timestampIso_(s) {
  var d = new Date(String(s).trim().replace(' ', 'T').replace(/(\.\d{3})\d+/, '$1').replace(/([+-]\d{2})$/, '$1:00'));
  return isNaN(d.getTime()) ? String(s) : d.toISOString();
}

/** CSV RFC 4180 (aspas, vírgulas e quebras de linha dentro dos campos). */
function lerCsv_(texto) {
  texto = String(texto).replace(/^\uFEFF/, '');
  var linhas = [], campo = '', linha = [], aspas = false;
  for (var i = 0; i < texto.length; i++) {
    var ch = texto.charAt(i);
    if (aspas) {
      if (ch === '"') {
        if (texto.charAt(i + 1) === '"') { campo += '"'; i++; } else aspas = false;
      } else campo += ch;
    } else if (ch === '"') aspas = true;
    else if (ch === ',') { linha.push(campo); campo = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && texto.charAt(i + 1) === '\n') i++;
      linha.push(campo); campo = '';
      if (linha.join('') !== '' || linha.length > 1) linhas.push(linha);
      linha = [];
    } else campo += ch;
  }
  if (campo !== '' || linha.length) { linha.push(campo); linhas.push(linha); }
  return linhas;
}

function lerCsvObjetos_(texto) {
  var m = lerCsv_(texto);
  if (!m.length) return [];
  var cab = m.shift().map(function (c) { return String(c).trim(); });
  return m.map(function (l) {
    var o = {};
    cab.forEach(function (c, i) { o[c] = l[i] === undefined ? '' : l[i]; });
    return o;
  });
}

/* ───────────── Anexos ───────────── */

function importarAnexosLegado_(conteudo, indice, edicao, admin, avisos) {
  var raiz = Armazenamento.pastaRaiz();
  function sub(pai, nome) { var it = pai.getFoldersByName(nome); return it.hasNext() ? it.next() : pai.createFolder(nome); }
  var pasta = sub(sub(raiz, 'evidencias'), edicao);
  var pastaOrfaos = null;
  var res = { no_pacote: indice.length, importados: 0, ja_existiam: 0, sem_vinculo: 0, bytes: 0 };
  indice.forEach(function (ix) {
    var path = String(ix.arquivo_no_zip || '').replace(/^\/+/, '');
    var blob = conteudo['anexos/' + path];
    if (!blob) { avisos.push('Anexo listado no índice e ausente do ZIP: ' + path); return; }
    if (Db.um('_arquivos', [{ op: 'eq', col: 'bucket', value: 'evidencias' }, { op: 'eq', col: 'path', value: path }])) { res.ja_existiam++; return; }
    var orfao = !ix.id_registro;
    var nome = ix.nome_original || path.split('/').pop();
    var bytes = blob.getBytes();
    if (ix.bytes && Number(ix.bytes) !== bytes.length) avisos.push('Tamanho divergente em ' + path + ': índice ' + ix.bytes + ', ZIP ' + bytes.length);
    var tipo = /\.pdf$/i.test(path) ? 'application/pdf' : (blob.getContentType() || 'application/octet-stream');
    var destino = orfao ? (pastaOrfaos = pastaOrfaos || sub(pasta, 'sem-vinculo')) : pasta;
    var arquivo = destino.createFile(Utilities.newBlob(bytes, tipo, nome));
    arquivo.setDescription('Importado do sistema anterior · caminho: ' + path + (ix.enviado_em ? ' · enviado em ' + ix.enviado_em : '') +
      (orfao ? ' · sem registro vinculado' : ' · ' + ix.tabela_origem + ' ' + ix.id_registro));
    try { arquivo.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) { /* política do Workspace */ }
    Db.inserir('_arquivos', [{ bucket: 'evidencias', path: path, file_id: arquivo.getId(), nome: nome, mime: tipo,
      tamanho: bytes.length, edicao: edicao, created_by: admin }], {});
    res.importados++; res.bytes += bytes.length;
    if (orfao) res.sem_vinculo++;
  });
  return res;
}
