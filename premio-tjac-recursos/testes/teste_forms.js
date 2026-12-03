// Testa a versão Google Forms com um simulador do FormApp:
// 1) instala o banco; 2) cria o Forms e confere estrutura/navegação; 3) simula uma resposta de recurso
// percorrendo a navegação do Forms; 4) processa a resposta (registro, PDF, e-mail, preclusão).
// Uso: AGORA=2026-12-05T10:00:00-05:00 node teste_forms.js ../apps-script/PremioTJAC_TudoEmUm.gs
const fs = require('fs'), vm = require('vm'), crypto = require('crypto');
const code = fs.readFileSync(process.argv[2], 'utf8');
const sheets = {};
function sheet(name) {
  if (!sheets[name]) sheets[name] = { rows: [], getName: () => name,
    appendRow(r) { this.rows.push(r.map(v => typeof v === 'string' && v[0] === "'" ? v.slice(1) : v)); },
    clear() { this.rows = []; },
    getLastRow() { return this.rows.length; }, getLastColumn() { return this.rows[0] ? this.rows[0].length : 0; },
    getDataRange() { const s = this; return { getDisplayValues: () => s.rows.map(r => r.map(v => String(v))), getValues: () => s.rows }; },
    setName(n) { sheets[n] = this; delete sheets[name]; name = n; },
    getRange() { return { setNumberFormat() { return this; }, setValues(v) { v.forEach(l => sheets[name].appendRow(l)); return this; }, setFontWeight() { return this; }, setBackground() { return this; }, setFontColor() { return this; }, setDataValidation() { return this; }, clearContent() {}, getValues: () => [sheets[name].rows[0]] }; },
    setFrozenRows() {}, deleteRow(i) { this.rows.splice(i - 1, 1); } };
  return sheets[name];
}
const files = [];
function folder(nome) { return { nome, getId: () => 'id-' + nome, getFoldersByName: () => ({ hasNext: () => false }), createFolder: n => folder(nome + '/' + n), getUrl: () => 'https://drive/' + nome,
  createFile(b) { files.push(nome + '/' + b.getName()); return { getUrl: () => 'https://drive/' + nome + '/' + b.getName() }; }, getFilesByName: () => ({ hasNext: () => false }) }; }
const props = {}; const emails = []; const htmls = [];
function blob(data, type, name) { return { getName: () => name, setName(n) { name = n; return this; }, getBytes: () => Buffer.from(String(data)), getAs(t) { return blob(data, t, name); }, getContentType: () => type }; }

// ---------------- simulador do FormApp
const itens = [];
function item(tipo) {
  const it = { tipo, titulo: '', escolhas: [], obrig: false, goTo: null, id: itens.length + 1 };
  const api = new Proxy(it, { get(t, k) {
    if (k in t && typeof t[k] !== 'function') return t[k];
    if (k === 'setTitle') return x => { t.titulo = x; return api; };
    if (k === 'getTitle') return () => t.titulo;
    if (k === 'setRequired') return x => { t.obrig = x; return api; };
    if (k === 'setChoiceValues') return a => { t.escolhas = a.map(v => ({ valor: v, destino: null })); return api; };
    if (k === 'createChoice') return (v, d) => ({ valor: v, destino: d === undefined ? null : d });
    if (k === 'setChoices') return a => { t.escolhas = a; return api; };
    if (k === 'setGoToPage') return d => { t.goTo = d; return api; };
    if (k === '__it') return t;
    return () => api; // setHelpText, setValidation, setImage, setAlignment...
  } });
  it.api = api; itens.push(it); return api;
}
const validacao = () => { const o = new Proxy({}, { get: (t, k) => k === 'build' ? () => ({}) : () => o }); return o; };
let formAceita = true, gatilhos = [];
const form = new Proxy({}, { get(t, k) {
  const mapa = { addTextItem: 'texto', addParagraphTextItem: 'paragrafo', addListItem: 'lista', addMultipleChoiceItem: 'escolha', addCheckboxItem: 'caixa', addDateItem: 'data', addPageBreakItem: 'secao', addSectionHeaderItem: 'cabecalho', addImageItem: 'imagem' };
  if (mapa[k]) return () => item(mapa[k]);
  if (k === 'getId') return () => 'FORM1';
  if (k === 'getEditUrl') return () => 'https://forms/edit';
  if (k === 'getPublishedUrl') return () => 'https://forms/view';
  if (k === 'setAcceptingResponses') return v => { formAceita = v; return form; };
  return () => form;
} });
const FormApp = { create: () => form, openById: () => form, createTextValidation: validacao, createParagraphTextValidation: validacao,
  EmailCollectionType: { VERIFIED: 'V' }, DestinationType: { SPREADSHEET: 'S' }, Alignment: { CENTER: 'C' }, PageNavigationType: { SUBMIT: 'ENVIAR' } };

const SS = { getSheetByName: n => sheets[n] ? sheet(n) : null, insertSheet: n => sheet(n), getSheets: () => [sheets.Unidades || sheet('Planilha1')], getId: () => 'x', getUrl: () => 'https://sheets/x' };
const ctx = {
  console, JSON, Math, String, Number, Object, Array, parseInt, parseFloat, isNaN, FormApp,
  Date: (function () { const R = Date; class F extends R { constructor(...a) { if (a.length) super(...a); else super(process.env.AGORA || R.now()); } static now() { return new F().getTime(); } } return F; })(),
  SpreadsheetApp: { getActiveSpreadsheet: () => null, create: () => SS, openById: () => SS, flush() {}, newDataValidation() { const o = { requireValueInList() { return o; }, build() { return o; } }; return o; } },
  Logger: { log: () => {} },
  DriveApp: { createFolder: n => folder(n), getFolderById: () => folder('RAIZ'), getFileById: (id) => ({ moveTo() {}, getName: () => 'arq_' + id + '.pdf', setName() {}, getUrl: () => 'https://drive/file/' + id, getParents: () => ({ hasNext: () => true, next: () => folder('RAIZ') }) }), getRootFolder: () => folder('RAIZ') },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => props[k] = v, deleteProperty: k => delete props[k] }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put() {} }) },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  MailApp: { sendEmail: o => emails.push(o) },
  Utilities: { formatDate: (d) => d.toLocaleString('pt-BR', { timeZone: 'America/Rio_Branco' }), newBlob: blob, base64Decode: s => Buffer.from(s, 'base64'), base64Encode: b => Buffer.from(b).toString('base64'),
    computeDigest: (a, s) => [...crypto.createHash('sha256').update(s).digest()].map(b => b > 127 ? b - 256 : b), DigestAlgorithm: {}, Charset: {} },
  ScriptApp: { getProjectTriggers: () => gatilhos, deleteTrigger() {}, newTrigger(f) { const o = { forForm: () => o, onFormSubmit: () => o, timeBased: () => o, at: () => o, after: () => o, create() { gatilhos.push({ getHandlerFunction: () => f }); } }; return o; } },
  HtmlService: { createHtmlOutput: h => ({ getAs: t => { htmls.push(h); return blob(h, t, 'doc'); } }) }, ContentService: {}, UrlFetchApp: {}
};
vm.createContext(ctx); vm.runInContext(code, ctx);
const ok = (n, c, x) => console.log((c ? 'OK     ' : 'FALHOU ') + '| ' + n + (x ? ' | ' + x : ''));

ctx.instalar(); props.MODO_TESTE = process.env.TESTE || 'NAO';
ctx.criarFormularioGoogle();
const secoes = itens.filter(i => i.tipo === 'secao');
const perguntas = itens.filter(i => !['secao', 'cabecalho', 'imagem'].includes(i.tipo));
ok('Forms criado', !!props.FORM_ID, itens.length + ' elementos, ' + secoes.length + ' seções, ' + perguntas.length + ' perguntas');
const titulos = perguntas.map(i => i.titulo); const dup = titulos.filter((t, i) => titulos.indexOf(t) !== i);
ok('Títulos de perguntas únicos (mapa de respostas)', dup.length === 0, dup.slice(0, 2).join(' / '));
ok('Mapa título→chave gravado', sheets.Forms_Mapa.rows.length - 1 === perguntas.length, (sheets.Forms_Mapa.rows.length - 1) + ' linhas');
ok('Gatilho de envio instalado', gatilhos.some(g => g.getHandlerFunction() === 'aoEnviarFormulario'));
const anexos = perguntas.filter(i => /^Anexe as evidências/.test(i.titulo));
ok('Marcadores [ANEXO] criados', anexos.length === 8, anexos.length + ' marcadores');
const unid = itens.find(i => i.titulo.startsWith('Identifique a Unidade Judiciária (recurso)'));
ok('Lista de unidades do recurso com navegação', unid.escolhas.length === 103 && unid.escolhas.every(e => e.destino), unid.escolhas.length + ' unidades');

// ---------- percorre o Forms como um respondente (1ª Vara Cível, recorre do Nº 2 e do Nº 7)
const respostas = {};
function responder(ordemInicial) {
  let pos = 0, visitadas = 0, caminho = [];
  const idx = it => itens.indexOf(it.__it || it);
  while (pos < itens.length && visitadas++ < 500) {
    const it = itens[pos];
    if (it.tipo === 'secao' && pos > 0 && caminho.length) { /* entrou na seção */ }
    let destino = null;
    if (it.tipo !== 'secao') {
      const r = ordemInicial(it);
      if (r !== undefined) { respostas[it.titulo] = r; const esc = it.escolhas.find(e => e.valor === r); if (esc && esc.destino) destino = esc.destino; }
    }
    caminho.push(it.titulo);
    if (destino === 'ENVIAR') break;
    if (destino) { pos = idx(destino); continue; }
    const prox = itens[pos + 1];
    if (prox && prox.tipo === 'secao') { // fim da seção atual: usa o "ir para" da seção atual
      let s = pos; while (s > 0 && itens[s].tipo !== 'secao') s--;
      const atual = itens[s];
      if (atual.tipo === 'secao' && atual.goTo) { if (atual.goTo === 'ENVIAR') break; pos = idx(atual.goTo); continue; }
    }
    pos++;
  }
  return caminho;
}
const proc = ['0700001-29.2026.8.01.0001', '0700002-48.2025.8.01.0001'];
const caminho = responder(it => {
  const t = it.titulo;
  if (t === 'O que deseja apresentar?') return 'Recurso contra o Resultado Preliminar';
  if (t.startsWith('Identifique a Unidade Judiciária (recurso)')) return '1ª VARA CÍVEL DE RIO BRANCO (3621)';
  if (t.startsWith('Identifique o Órgão')) return 'Tribunal de Justiça do Estado do Acre';
  if (t.startsWith('Informe o CPF')) return '529.982.247-25';
  if (t.startsWith('Informe o nome')) return 'Teste Forms';
  if (t.startsWith('Informe o cargo')) return 'Chefe de Gabinete';
  if (t.startsWith('Informe a matrícula')) return '123';
  if (/^\d\) Você pretende/.test(t)) return 'Sim';
  if (t.startsWith('Deseja apresentar recurso referente ao Nº 2 ') || t.startsWith('Deseja apresentar recurso referente ao Nº 7 ')) return 'Sim';
  if (t.startsWith('Deseja apresentar recurso')) return 'Não';
  const m = t.match(/^Nº (\d+) \([^)]+\) — (.*)$/);
  if (m) {
    const c = m[2];
    if (c.startsWith('Apresente')) return 'Fundamentação de teste suficientemente longa para passar no mínimo de cinquenta caracteres.';
    if (c.startsWith('a) Fonte')) return 'Painel de BI do PJAC (intranet)';
    if (c.startsWith('a) Nome')) return 'BI PJAC > TPL';
    if (c.startsWith('b) Filtro aplicado — período')) return '01/01/2026 a 30/11/2026';
    if (c.startsWith('b)')) return 'Todas';
    if (c.startsWith('c)')) return '01/01/2026 a 30/11/2026';
    if (c.startsWith('d) Memória')) return 'Memória de cálculo de teste com mais de trinta caracteres.';
    if (c.startsWith('d) Pontuação atribuída')) return '10';
    if (c.startsWith('d) Pontuação pretendida')) return '20';
    if (c.startsWith('e) Números')) return m[1] === '7' ? proc[0] + '\n0000000-00.0000.0.00.0000' : proc.join('\n');
    if (c.startsWith('e) Quantidade')) return '2';
  }
  if (t.startsWith('Anexe as evidências dos itens recorridos nos Indicadores Gerais')) return ['1AbCdEfGhIjKlMnOpQrStUvWxYz012'];
  if (t.startsWith('Declaro')) return ['Declaro'];
  return undefined;
});
ok('Navegação: passou pelos itens Nº 2 e Nº 7 e terminou em Declarações',
  caminho.some(t => t.startsWith('Recurso referente ao Nº 2 ')) && caminho.some(t => t.startsWith('Recurso referente ao Nº 7 ')) && !caminho.some(t => t.startsWith('Recurso referente ao Nº 3 ')) && caminho.some(t => t === 'Declarações') && !caminho.some(t => t.startsWith('Impugnação')),
  caminho.length + ' passos');

function enviar() {
  const resp = { getRespondentEmail: () => 'Teste.Forms@tjac.jus.br', getTimestamp: () => new ctx.Date(), getId: () => 'R' + Math.random().toString(36).slice(2, 7),
    getItemResponses: () => Object.entries(respostas).map(([t, r]) => ({ getItem: () => ({ getTitle: () => t }), getResponse: () => r })) };
  return ctx.aoEnviarFormulario({ response: resp });
}
const id1 = enviar();
const r1 = sheets.Recursos.rows[1];
ok('Recurso registrado a partir do Forms', /^REC-2026-\d{4}/.test(id1), id1 + ' · situação: ' + r1[17]);
ok('Pendência detectada (processo inválido e quantidade do Nº 7)', /PEND/.test(r1[17]) && /Nº 7/.test(r1[18]));
ok('Itens gravados (Nº 2 e Nº 7)', sheets.Itens.rows.length - 1 === 2);
ok('PDF do registro gerado e enviado ao e-mail verificado', emails.some(e => e.to === 'teste.forms@tjac.jus.br' && e.attachments && e.attachments.length));
fs.writeFileSync('registro_forms.html', htmls.find(h => h.includes('Situação no recebimento')));
const id2 = enviar();
const r2 = sheets.Recursos.rows[2];
ok('Segundo envio da mesma unidade marcado como preclusão', process.env.TESTE === 'SIM' ? true : /PRECLUS/.test(r2[17]), r2[17]);
const id3 = enviar();
ok('Terceiro envio também aponta o recurso original (o 2º não gera preclusão)', process.env.TESTE === 'SIM' ? true : (sheets.Recursos.rows[3][17].includes(id1)), sheets.Recursos.rows[3][17]);
