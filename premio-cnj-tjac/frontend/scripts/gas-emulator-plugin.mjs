/**
 * Emulador local do Google Apps Script — APENAS para desenvolvimento e testes.
 * Executa os arquivos reais de ../apps-script/*.gs numa VM do Node, com versões
 * em memória de SpreadsheetApp, DriveApp, CacheService, etc. O estado é salvo em
 * .gas-emulador/estado.json para sobreviver a reinícios do `npm run dev`.
 *
 * Usuário de teste: josue.silva@tjac.jus.br / senha inicial 1234.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const GAS_DIR = path.resolve(DIR, '../../apps-script');

export function createGasRuntime({ estadoArquivo, usuarioGoogle = '' } = {}) {
  let estado = { props: {}, planilhas: {}, arquivos: {}, pastas: {}, emails: [] };
  if (estadoArquivo && fs.existsSync(estadoArquivo)) estado = JSON.parse(fs.readFileSync(estadoArquivo, 'utf8'));
  const salvar = () => {
    if (!estadoArquivo) return;
    fs.mkdirSync(path.dirname(estadoArquivo), { recursive: true });
    fs.writeFileSync(estadoArquivo, JSON.stringify(estado));
  };
  const cache = new Map();
  const uuid = () => crypto.randomUUID();

  /* ── SpreadsheetApp ── */
  function Range(sheet, r, c, nr = 1, nc = 1) {
    const dados = sheet._d.linhas;
    const self = {
      setValues(m) {
        for (let i = 0; i < m.length; i++) {
          while (dados.length < r + i) dados.push([]);
          const linha = dados[r + i - 1];
          for (let j = 0; j < m[i].length; j++) {
            while (linha.length < c + j - 1) linha.push('');
            linha[c + j - 1] = m[i][j];
          }
        }
        return self;
      },
      getValues() {
        const out = [];
        for (let i = 0; i < nr; i++) {
          const linha = dados[r + i - 1] || [];
          const o = [];
          for (let j = 0; j < nc; j++) { const v = linha[c + j - 1]; o.push(v === undefined || v === null ? '' : v); }
          out.push(o);
        }
        return out;
      },
      setFontWeight: () => self, setBackground: () => self, setFontColor: () => self, setNumberFormat: () => self,
    };
    return self;
  }
  function Sheet(d) {
    const sh = {
      _d: d,
      getName: () => d.nome,
      getLastRow: () => { let n = d.linhas.length; while (n > 0 && d.linhas[n - 1].every((v) => v === '' || v === null || v === undefined)) n--; return n; },
      getLastColumn: () => d.linhas.reduce((m, l) => Math.max(m, l.length), 0),
      getMaxRows: () => Math.max(1000, d.linhas.length),
      getRange: (r, c, nr, nc) => Range(sh, r, c, nr, nc),
      getDataRange: () => Range(sh, 1, 1, sh.getLastRow(), sh.getLastColumn()),
      deleteRow: (n) => { d.linhas.splice(n - 1, 1); },
      setFrozenRows: () => sh,
      protect: () => ({ setDescription() { return this; }, setWarningOnly() { return this; } }),
    };
    return sh;
  }
  function Spreadsheet(id) {
    const p = estado.planilhas[id];
    if (!p) throw new Error('Planilha inexistente: ' + id);
    return {
      getId: () => id,
      getUrl: () => 'https://docs.google.com/spreadsheets/d/' + id,
      setSpreadsheetTimeZone() {},
      getSheetByName: (n) => { const d = p.abas.find((a) => a.nome === n); return d ? Sheet(d) : null; },
      insertSheet: (n) => { const d = { nome: n, linhas: [] }; p.abas.push(d); return Sheet(d); },
      getSheets: () => p.abas.map(Sheet),
      deleteSheet: (sh) => { p.abas = p.abas.filter((a) => a.nome !== sh.getName()); },
    };
  }
  const SpreadsheetApp = {
    create(nome) { const id = 'planilha-' + uuid(); estado.planilhas[id] = { nome, abas: [{ nome: 'Sheet1', linhas: [] }] }; return Spreadsheet(id); },
    openById: (id) => Spreadsheet(id),
  };

  /* ── DriveApp ── */
  function Arquivo(id) {
    const a = estado.arquivos[id];
    if (!a) throw new Error('Arquivo inexistente');
    return {
      getId: () => id, getName: () => a.nome, getUrl: () => '/__gas/arquivo/' + id,
      setDescription() {}, setSharing() { a.sharing = 'DOMAIN_WITH_LINK'; }, getSharingAccess: () => a.sharing || 'PRIVATE',
      addViewer() {}, setTrashed(v) { if (v) delete estado.arquivos[id]; }, moveTo() {},
      getBlob: () => Blob(Buffer.from(a.base64, 'base64'), a.mime, a.nome),
    };
  }
  function Pasta(id) {
    const p = estado.pastas[id];
    const iter = (arr) => { let i = 0; return { hasNext: () => i < arr.length, next: () => arr[i++] }; };
    return {
      getId: () => id, getUrl: () => 'https://drive.google.com/drive/folders/' + id,
      getFoldersByName: (n) => iter(Object.entries(estado.pastas).filter(([, v]) => v.pai === id && v.nome === n).map(([k]) => Pasta(k))),
      createFolder: (n) => { const k = 'pasta-' + uuid(); estado.pastas[k] = { nome: n, pai: id }; return Pasta(k); },
      createFile: (blob) => { const k = 'arq-' + uuid(); estado.arquivos[k] = { nome: blob.getName(), mime: blob.getContentType(), base64: blob._buf.toString('base64'), pasta: id }; return Arquivo(k); },
      _nome: p && p.nome,
    };
  }
  const DriveApp = {
    Access: { DOMAIN_WITH_LINK: 'DOMAIN_WITH_LINK', DOMAIN: 'DOMAIN', PRIVATE: 'PRIVATE' },
    Permission: { VIEW: 'VIEW' },
    createFolder: (n) => { const k = 'pasta-' + uuid(); estado.pastas[k] = { nome: n, pai: null }; return Pasta(k); },
    getFolderById: (id) => Pasta(id),
    getFileById: (id) => Arquivo(id),
  };

  /* ── Utilities ── */
  function Blob(buf, mime, nome) {
    return { _buf: buf, getBytes: () => Array.from(buf).map((b) => (b > 127 ? b - 256 : b)), getContentType: () => mime, getName: () => nome, getDataAsString: () => buf.toString('utf8') };
  }
  const Utilities = {
    DigestAlgorithm: { SHA_256: 'sha256' },
    Charset: { UTF_8: 'utf8' },
    getUuid: uuid,
    computeDigest: (alg, txt) => Array.from(crypto.createHash(alg).update(String(txt), 'utf8').digest()).map((b) => (b > 127 ? b - 256 : b)),
    base64Decode: (s) => Array.from(Buffer.from(s, 'base64')).map((b) => (b > 127 ? b - 256 : b)),
    base64Encode: (bytes) => Buffer.from(bytes.map((b) => (b < 0 ? b + 256 : b))).toString('base64'),
    newBlob: (bytes, mime, nome) => Blob(Buffer.from(bytes.map((b) => (b < 0 ? b + 256 : b))), mime, nome),
    sleep: () => {},
    formatDate: (d, tz, fmt) => new Intl.DateTimeFormat('pt-BR', { timeZone: tz, dateStyle: 'short', timeStyle: 'short' }).format(d),
    parseCsv: (txt, sep = ',') => txt.split(/\r?\n/).map((l) => l.split(sep)),
  };

  const sandbox = {
    console,
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k) => (k in estado.props ? estado.props[k] : null),
        setProperty: (k, v) => { estado.props[k] = String(v); },
      }),
    },
    CacheService: {
      getScriptCache: () => ({ get: (k) => cache.get(k) ?? null, put: (k, v) => cache.set(k, v), remove: (k) => cache.delete(k) }),
    },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    Session: {
      getActiveUser: () => ({ getEmail: () => runtime.usuarioGoogle }),
      getEffectiveUser: () => ({ getEmail: () => 'josue.silva@tjac.jus.br' }),
      getScriptTimeZone: () => 'America/Rio_Branco',
    },
    SpreadsheetApp,
    DriveApp,
    Utilities,
    MailApp: {
      getRemainingDailyQuota: () => 100,
      sendEmail: (o) => { estado.emails.push({ to: o.to, subject: o.subject, quando: new Date().toISOString() }); },
    },
    ScriptApp: {
      getService: () => ({ getUrl: () => 'http://localhost:8080/' }),
      getProjectTriggers: () => (estado.gatilhos || []).map((h) => ({ getHandlerFunction: () => h })),
      newTrigger: (h) => { const b = { timeBased: () => b, everyDays: () => b, atHour: () => b, inTimezone: () => b, create: () => { (estado.gatilhos = estado.gatilhos || []).push(h); } }; return b; },
    },
    HtmlService: {
      createHtmlOutput: (h) => ({ setTitle() { return this; }, getContent: () => h }),
      createHtmlOutputFromFile: () => ({ setTitle() { return this; }, addMetaTag() { return this; }, setXFrameOptionsMode() { return this; } }),
      XFrameOptionsMode: { DEFAULT: 'DEFAULT' },
    },
    UrlFetchApp: { fetch: () => ({ getResponseCode: () => 503, getContentText: () => '{}' }) },
  };
  const ctx = vm.createContext(sandbox);
  const arquivos = fs.readdirSync(GAS_DIR).filter((f) => f.endsWith('.gs')).sort();
  for (const f of arquivos) vm.runInContext(fs.readFileSync(path.join(GAS_DIR, f), 'utf8'), ctx, { filename: f });

  const runtime = {
    usuarioGoogle,
    estado: () => estado,
    chamar(nome, ...args) {
      // Cada chamada do google.script.run é uma execução nova: recarrega os .gs (zera caches por execução).
      runtime.recarregar();
      const r = ctx[nome](...args);
      salvar();
      return r;
    },
    recarregar() {
      for (const f of arquivos) vm.runInContext(fs.readFileSync(path.join(GAS_DIR, f), 'utf8'), ctx, { filename: f });
    },
    arquivo: (id) => estado.arquivos[id],
  };
  // Instala na primeira execução
  if (!estado.props.DB_ID) runtime.chamar('instalarSistema');
  return runtime;
}

export function gasEmulatorPlugin() {
  let rt;
  return {
    name: 'gas-emulator',
    configureServer(server) {
      const estadoArquivo = path.resolve(server.config.root, process.env.GAS_ESTADO || '.gas-emulador/estado.json');
      rt = createGasRuntime({ estadoArquivo, usuarioGoogle: process.env.GAS_USUARIO_GOOGLE || '' });
      server.middlewares.use(async (req, res, next) => {
        if (req.url.startsWith('/__gas/arquivo/')) {
          const a = rt.arquivo(req.url.split('/').pop());
          if (!a) { res.statusCode = 404; return res.end('não encontrado'); }
          res.setHeader('Content-Type', a.mime);
          return res.end(Buffer.from(a.base64, 'base64'));
        }
        if (req.url !== '/__gas' || req.method !== 'POST') return next();
        let corpo = '';
        req.on('data', (c) => (corpo += c));
        req.on('end', () => {
          try {
            const saida = rt.chamar('api', corpo);
            res.setHeader('Content-Type', 'application/json');
            res.end(saida);
          } catch (e) {
            res.statusCode = 500;
            res.end(JSON.stringify({ data: null, error: { message: String(e && e.stack || e) } }));
          }
        });
      });
    },
  };
}
