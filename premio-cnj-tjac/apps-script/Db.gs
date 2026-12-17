/**
 * Motor de banco de dados sobre Planilha Google.
 * Cada tabela é uma aba; a linha 1 contém os nomes das colunas.
 */

var Db = (function () {
  var cacheTabelas_ = {}; // cache por execução
  var planilha_ = null;

  function planilha() {
    if (planilha_) return planilha_;
    var id = PropertiesService.getScriptProperties().getProperty('DB_ID');
    if (!id) throw new Error('Banco de dados não instalado. Execute a função instalarSistema() no editor do Apps Script.');
    planilha_ = SpreadsheetApp.openById(id);
    return planilha_;
  }

  function aba(nome) {
    var sh = planilha().getSheetByName(nome);
    if (!sh) throw new Error('Aba inexistente no banco: ' + nome + '. Execute instalarSistema() novamente.');
    return sh;
  }

  /* ───────────── Conversão de tipos ───────────── */

  function paraISO_(v) {
    if (v instanceof Date) return v.toISOString();
    return v;
  }

  function lerValor(tabela, col, v) {
    var tipo = tipoColuna_(tabela, col);
    if (v === '' || v === null || v === undefined) {
      return tipo === 'bool' ? false : null;
    }
    switch (tipo) {
      case 'int':
      case 'num':
        var n = Number(v);
        return isNaN(n) ? null : n;
      case 'bool':
        return v === true || String(v).toUpperCase() === 'TRUE' || v === 1 || v === '1';
      case 'json':
        if (typeof v === 'object') return v;
        try { return JSON.parse(v); } catch (e) { return v; }
      case 'date':
        if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
        return String(v);
      case 'ts':
        return String(paraISO_(v));
      default:
        return String(paraISO_(v));
    }
  }

  function gravarValor(tabela, col, v) {
    var tipo = tipoColuna_(tabela, col);
    if (v === null || v === undefined) return '';
    switch (tipo) {
      case 'int':
      case 'num':
        if (v === '') return '';
        var n = Number(v);
        return isNaN(n) ? '' : (tipo === 'int' ? Math.round(n) : n);
      case 'bool':
        return v === true || v === 'true' || v === 1 ? true : false;
      case 'json':
        return typeof v === 'string' ? v : JSON.stringify(v);
      default:
        var s = String(v);
        // Evita que o Sheets interprete textos como fórmulas
        if (/^[=+\-@]/.test(s) && tipo === 'text') s = "'" + s;
        return s;
    }
  }

  /* ───────────── Leitura ───────────── */

  function carregar(tabela) {
    if (cacheTabelas_[tabela]) return cacheTabelas_[tabela];
    var sh = aba(tabela);
    var valores = sh.getDataRange().getValues();
    var cab = (valores.shift() || []).map(function (c) { return String(c).trim(); });
    var linhas = [];
    for (var i = 0; i < valores.length; i++) {
      var linha = valores[i];
      var vazio = true;
      for (var k = 0; k < linha.length; k++) { if (linha[k] !== '' && linha[k] !== null) { vazio = false; break; } }
      if (vazio) continue;
      var obj = {};
      for (var j = 0; j < cab.length; j++) {
        if (!cab[j]) continue;
        var bruto = linha[j];
        if (typeof bruto === 'string' && bruto.charAt(0) === "'") bruto = bruto.substring(1);
        obj[cab[j]] = lerValor(tabela, cab[j], bruto);
      }
      obj.__linha = i + 2; // linha física na aba
      linhas.push(obj);
    }
    cacheTabelas_[tabela] = { cab: cab, linhas: linhas, sheet: sh };
    return cacheTabelas_[tabela];
  }

  function invalidar(tabela) { delete cacheTabelas_[tabela]; }

  function limpo(obj) {
    var o = {};
    for (var k in obj) if (k !== '__linha') o[k] = obj[k];
    return o;
  }

  /* ───────────── Filtros ───────────── */

  function norm(v) {
    if (v === null || v === undefined) return null;
    if (typeof v === 'boolean') return v;
    return String(v);
  }

  function comparar(a, b) {
    var na = Number(a), nb = Number(b);
    if (a !== null && b !== null && a !== '' && b !== '' && !isNaN(na) && !isNaN(nb)) return na - nb;
    a = a === null || a === undefined ? '' : String(a);
    b = b === null || b === undefined ? '' : String(b);
    return a < b ? -1 : a > b ? 1 : 0;
  }

  function likeParaRegex(padrao, insensivel) {
    var esc = String(padrao).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.');
    return new RegExp('^' + esc + '$', insensivel ? 'i' : '');
  }

  function atende(linha, f) {
    var v = linha[f.col];
    switch (f.op) {
      case 'eq':
        if (typeof v === 'boolean') return v === (f.value === true || f.value === 'true');
        return norm(v) === norm(f.value);
      case 'neq':
        if (typeof v === 'boolean') return v !== (f.value === true || f.value === 'true');
        return norm(v) !== norm(f.value);
      case 'gt': return v !== null && comparar(v, f.value) > 0;
      case 'gte': return v !== null && comparar(v, f.value) >= 0;
      case 'lt': return v !== null && comparar(v, f.value) < 0;
      case 'lte': return v !== null && comparar(v, f.value) <= 0;
      case 'like': return v !== null && likeParaRegex(f.value, false).test(String(v));
      case 'ilike': return v !== null && likeParaRegex(f.value, true).test(String(v));
      case 'is':
        if (f.value === null || f.value === 'null') return v === null || v === '';
        return v === f.value;
      case 'in':
        var lista = (f.value || []).map(norm);
        return lista.indexOf(norm(v)) >= 0;
      case 'contains':
        if (Array.isArray(v)) return [].concat(f.value).every(function (x) { return v.indexOf(x) >= 0; });
        if (v && typeof v === 'object') {
          for (var k in f.value) if (norm(v[k]) !== norm(f.value[k])) return false;
          return true;
        }
        return v !== null && String(v).indexOf(String(f.value)) >= 0;
      default:
        throw new Error('Operador de filtro não suportado: ' + f.op);
    }
  }

  function filtrar(linhas, filtros) {
    if (!filtros || !filtros.length) return linhas.slice();
    return linhas.filter(function (l) {
      for (var i = 0; i < filtros.length; i++) if (!atende(l, filtros[i])) return false;
      return true;
    });
  }

  function ordenar(linhas, ordens) {
    if (!ordens || !ordens.length) return linhas;
    return linhas.sort(function (a, b) {
      for (var i = 0; i < ordens.length; i++) {
        var o = ordens[i];
        var av = a[o.col], bv = b[o.col];
        var an = av === null || av === undefined || av === '';
        var bn = bv === null || bv === undefined || bv === '';
        if (an && bn) continue;
        if (an) return 1;   // nulos por último
        if (bn) return -1;
        var c = comparar(av, bv);
        if (c !== 0) return o.ascending === false ? -c : c;
      }
      return 0;
    });
  }

  function projetar(linhas, colunas) {
    if (!colunas || colunas === '*' || String(colunas).trim() === '*') return linhas.map(limpo);
    var lista = String(colunas).split(',').map(function (c) { return c.trim(); }).filter(Boolean);
    if (lista.indexOf('*') >= 0) return linhas.map(limpo);
    return linhas.map(function (l) {
      var o = {};
      lista.forEach(function (c) { o[c] = l[c] === undefined ? null : l[c]; });
      return o;
    });
  }

  /* ───────────── Escrita ───────────── */

  function agoraISO() { return new Date().toISOString(); }

  function prepararNovo(tabela, valores, contexto) {
    var t = SCHEMA[tabela];
    var cols = colunasTabela_(tabela);
    var obj = {};
    var defs = t.defaults || {};
    cols.forEach(function (c) {
      if (valores.hasOwnProperty(c) && valores[c] !== undefined) obj[c] = valores[c];
      else if (defs.hasOwnProperty(c)) obj[c] = JSON.parse(JSON.stringify(defs[c]));
      else obj[c] = null;
    });
    if (!obj.id && t.cols.id) obj.id = Utilities.getUuid();
    (t.uuidCols || []).forEach(function (c) { if (!obj[c]) obj[c] = Utilities.getUuid(); });
    var agora = agoraISO();
    if (t.cols.created_at && !obj.created_at) obj.created_at = agora;
    if (t.cols.updated_at) obj.updated_at = obj.updated_at || agora;
    (t.nowCols || []).forEach(function (c) { if (!obj[c]) obj[c] = agora; });
    if (t.edicao && contexto && contexto.edicao) obj.edicao = obj.edicao || contexto.edicao;
    if (!t.interna && contexto && contexto.email && cols.indexOf('created_by') >= 0 && tabela !== 'agenda_events') {
      obj.created_by = obj.created_by || contexto.email;
    }
    if (tabela === 'agenda_events' && contexto && contexto.userId && !obj.created_by) obj.created_by = contexto.userId;
    return obj;
  }

  function garantirColunas(tabela, sh, cab) {
    var cols = colunasTabela_(tabela);
    var faltam = cols.filter(function (c) { return cab.indexOf(c) < 0; });
    if (faltam.length) {
      sh.getRange(1, cab.length + 1, 1, faltam.length).setValues([faltam]).setFontWeight('bold');
      cab = cab.concat(faltam);
      invalidar(tabela);
    }
    return cab;
  }

  function linhaParaArray(tabela, cab, obj) {
    return cab.map(function (c) { return c ? gravarValor(tabela, c, obj[c]) : ''; });
  }

  function inserir(tabela, lista, contexto) {
    var dados = carregar(tabela);
    var cab = garantirColunas(tabela, dados.sheet, dados.cab);
    var novos = lista.map(function (v) { return prepararNovo(tabela, v || {}, contexto); });
    if (!novos.length) return [];
    var matriz = novos.map(function (o) { return linhaParaArray(tabela, cab, o); });
    var sh = dados.sheet;
    var inicio = sh.getLastRow() + 1;
    sh.getRange(inicio, 1, matriz.length, cab.length).setValues(matriz);
    invalidar(tabela);
    return novos;
  }

  function atualizar(tabela, alvos, valores) {
    if (!alvos.length) return [];
    var dados = carregar(tabela);
    var cab = garantirColunas(tabela, dados.sheet, dados.cab);
    var t = SCHEMA[tabela];
    var agora = agoraISO();
    var resultado = [];
    alvos.forEach(function (linha) {
      var novo = limpo(linha);
      for (var k in valores) {
        if (k === 'id' || k === '__linha') continue;
        if (cab.indexOf(k) < 0 && !t.cols[k]) continue; // ignora colunas inexistentes
        novo[k] = valores[k];
      }
      if (t.cols.updated_at && !valores.hasOwnProperty('updated_at')) novo.updated_at = agora;
      dados.sheet.getRange(linha.__linha, 1, 1, cab.length).setValues([linhaParaArray(tabela, cab, novo)]);
      resultado.push(novo);
    });
    invalidar(tabela);
    return resultado;
  }

  function excluir(tabela, alvos) {
    if (!alvos.length) return [];
    var dados = carregar(tabela);
    var linhas = alvos.map(function (a) { return a.__linha; }).sort(function (a, b) { return b - a; });
    linhas.forEach(function (n) { dados.sheet.deleteRow(n); });
    invalidar(tabela);
    return alvos.map(limpo);
  }

  return {
    planilha: planilha,
    aba: aba,
    carregar: carregar,
    invalidar: invalidar,
    filtrar: filtrar,
    ordenar: ordenar,
    projetar: projetar,
    limpo: limpo,
    inserir: inserir,
    atualizar: atualizar,
    excluir: excluir,
    agoraISO: agoraISO,
    /** Atalhos para uso interno do servidor. */
    todos: function (tabela, filtros) { return filtrar(carregar(tabela).linhas, filtros || []); },
    um: function (tabela, filtros) { var r = filtrar(carregar(tabela).linhas, filtros || []); return r.length ? r[0] : null; }
  };
})();
