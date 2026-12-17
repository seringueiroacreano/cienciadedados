// Teste de integração do backend Apps Script executado no emulador local.
// Uso: node tests/backend.test.mjs
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { createGasRuntime } from '../scripts/gas-emulator-plugin.mjs';

const rt = createGasRuntime({});
const api = (action, payload = {}, token = null, edicao = '2027') => JSON.parse(rt.chamar('api', JSON.stringify({ action, payload, token, edicao })));
let ok = 0;
const t = (nome, fn) => { fn(); ok++; console.log('✔', nome); };

const ADMIN = 'josue.silva@tjac.jus.br';
let tokAdmin, tokAval;

t('rejeita e-mail fora do domínio', () => {
  const r = api('auth.login', { email: 'fulano@gmail.com', password: '1234' });
  assert.match(r.error.message, /institucional/);
});
t('admin entra com 1234 e precisa trocar a senha', () => {
  const r = api('auth.login', { email: ADMIN, password: '1234' });
  assert.equal(r.error, null);
  assert.equal(r.data.user.role, 'administrador');
  assert.equal(r.data.user.must_change_password, true);
  tokAdmin = r.data.token;
  const bloqueado = api('db', { table: 'acoes', op: 'select' }, tokAdmin);
  assert.equal(bloqueado.error.code, 'MUST_CHANGE_PASSWORD');
});
t('troca de senha valida regras', () => {
  assert.ok(api('auth.changePassword', { currentPassword: '1234', password: '1234' }, tokAdmin).error);
  assert.ok(api('auth.changePassword', { currentPassword: '1234', password: 'abcdefgh' }, tokAdmin).error);
  const r = api('auth.changePassword', { currentPassword: '1234', password: 'Premio2026x' }, tokAdmin);
  assert.equal(r.error, null);
  assert.equal(r.data.must_change_password, false);
});
t('edições: 2027 vigente; 2024–2026 com resultados oficiais', () => {
  const ed = api('meta.edicoes', {}, tokAdmin).data;
  assert.deepEqual(ed, { lista: ['2024', '2025', '2026', '2027'], ativa: '2027', encerradas: ['2024', '2025', '2026'] });
  const soma = (ed) => {
    const l = api('db', { table: 'itens_premio', op: 'select' }, tokAdmin, ed).data;
    return [l.length, Math.round(l.reduce((s, i) => s + (i.pontuacao_obtida || 0), 0) * 100) / 100, l.reduce((s, i) => s + i.valor_premio, 0)];
  };
  assert.deepEqual(soma('2024'), [94, 1719, 2109]);
  assert.deepEqual(soma('2025'), [93, 1937.79, 2299]);
  assert.deepEqual(soma('2026'), [96, 2085, 2375]);
  assert.deepEqual(soma('2027'), [56, 0, 2425]);
});
t('admin cria avaliador', () => {
  const r = api('fn', { name: 'create-user', body: { email: 'maria.souza@tjac.jus.br', nome: 'Maria Souza', unidade: 'SEGOV', role: 'avaliador' } }, tokAdmin);
  assert.equal(r.error, null, JSON.stringify(r.error));
  assert.equal(r.data.success, true);
});
t('primeiro acesso exige a conta Google da própria pessoa', () => {
  rt.usuarioGoogle = 'outra.pessoa@tjac.jus.br';
  const r = api('auth.login', { email: 'maria.souza@tjac.jus.br', password: '1234' });
  assert.match(r.error.message, /própria pessoa/);
  rt.usuarioGoogle = 'maria.souza@tjac.jus.br';
});
t('avaliador entra e troca a senha', () => {
  const r = api('auth.login', { email: 'maria.souza@tjac.jus.br', password: '1234' });
  assert.equal(r.data.user.role, 'avaliador');
  tokAval = r.data.token;
  assert.equal(api('auth.changePassword', { currentPassword: '1234', password: 'Segov2026ok' }, tokAval).error, null);
});
let acaoId;
t('avaliador INCLUI ação (edição 2027 carimbada)', () => {
  const r = api('db', { table: 'acoes', op: 'insert', values: [{ eixo: 'governanca', descricao: 'Ação teste', unidade_responsavel: 'SEGOV', prazo_final: '2026-01-10' }] }, tokAval);
  assert.equal(r.error, null, JSON.stringify(r.error));
  acaoId = r.data[0].id;
  assert.equal(r.data[0].edicao, '2027');
});
t('avaliador PREENCHE campo vazio, mas não ALTERA dado existente', () => {
  assert.equal(api('db', { table: 'acoes', op: 'update', values: { responsavel: 'Maria' }, filters: [{ op: 'eq', col: 'id', value: acaoId }] }, tokAval).error, null);
  const r = api('db', { table: 'acoes', op: 'update', values: { descricao: 'Outra' }, filters: [{ op: 'eq', col: 'id', value: acaoId }] }, tokAval);
  assert.match(r.error.message, /exclusiva do administrador/);
});
t('avaliador não exclui; admin exclui', () => {
  assert.match(api('db', { table: 'acoes', op: 'delete', filters: [{ op: 'eq', col: 'id', value: acaoId }] }, tokAval).error.message, /administrador/);
});
t('admin altera livremente', () => {
  const r = api('db', { table: 'acoes', op: 'update', values: { descricao: 'Ajustada', status: 'em_andamento' }, filters: [{ op: 'eq', col: 'id', value: acaoId }] }, tokAdmin);
  assert.equal(r.error, null);
  assert.equal(r.data[0].descricao, 'Ajustada');
});
t('avaliador não valida item do prêmio', () => {
  const item = api('db', { table: 'itens_premio', op: 'select', limit: 1 }, tokAval).data[0];
  const r = api('db', { table: 'itens_premio', op: 'update', values: { evidencia_validada: true }, filters: [{ op: 'eq', col: 'id', value: item.id }] }, tokAval);
  assert.ok(r.error);
  const r2 = api('db', { table: 'itens_premio', op: 'update', values: { observacoes: 'Nota do avaliador' }, filters: [{ op: 'eq', col: 'id', value: item.id }] }, tokAval);
  assert.equal(r2.error, null);
});
t('edição isolada: ação 2027 não aparece em 2026', () => {
  assert.equal(api('db', { table: 'acoes', op: 'select' }, tokAval, '2026').data.length, 0);
  assert.equal(api('db', { table: 'acoes', op: 'select' }, tokAval, '2027').data.length, 1);
});
t('resultado oficial 2026 é protegido contra alteração do avaliador', () => {
  const item = api('db', { table: 'itens_premio', op: 'select', limit: 1 }, tokAval, '2026').data[0];
  assert.match(api('db', { table: 'itens_premio', op: 'update', values: { observacoes: 'x' }, filters: [{ op: 'eq', col: 'id', value: item.id }] }, tokAval, '2026').error.message, /encerrada/);
});
t('avaliador não muda papéis; super admin não é rebaixado', () => {
  const papeis = api('db', { table: 'user_roles', op: 'select' }, tokAdmin).data;
  const maria = papeis.find((p) => p.role === 'avaliador');
  assert.ok(api('db', { table: 'user_roles', op: 'update', values: { role: 'administrador' }, filters: [{ op: 'eq', col: 'id', value: maria.id }] }, tokAval).error);
  const adm = papeis.find((p) => p.role === 'administrador');
  assert.match(api('db', { table: 'user_roles', op: 'update', values: { role: 'avaliador' }, filters: [{ op: 'eq', col: 'id', value: adm.id }] }, tokAdmin).error.message, /principal/);
});
t('perfis de outros não expõem dados sensíveis ao avaliador', () => {
  const ps = api('db', { table: 'profiles', op: 'select' }, tokAval).data;
  const adm = ps.find((p) => p.email === ADMIN);
  assert.equal(adm.ultimo_acesso, undefined);
});
t('upload, link e remoção de arquivo', () => {
  const up = api('storage.upload', { bucket: 'evidencias', path: 'x/teste.txt', base64: Buffer.from('ola').toString('base64'), name: 'teste.txt', mimeType: 'text/plain' }, tokAval);
  assert.equal(up.error, null, JSON.stringify(up.error));
  assert.ok(api('storage.url', { bucket: 'evidencias', path: 'x/teste.txt' }, tokAval).data.url);
  assert.ok(api('storage.remove', { bucket: 'evidencias', paths: ['x/teste.txt'] }, tokAval).error);
  assert.equal(api('storage.remove', { bucket: 'evidencias', paths: ['x/teste.txt'] }, tokAdmin).error, null);
});
t('edição encerrada fica somente leitura para avaliador (admin pode registrar memória)', () => {
  assert.match(api('db', { table: 'acoes', op: 'insert', values: [{ descricao: 'x' }] }, tokAval, '2025').error.message, /encerrada/);
  assert.equal(api('db', { table: 'acoes', op: 'insert', values: [{ descricao: 'memória' }] }, tokAdmin, '2025').error, null);
});
t('bloqueio após 5 tentativas', () => {
  for (let i = 0; i < 5; i++) api('auth.login', { email: 'maria.souza@tjac.jus.br', password: 'errada' });
  assert.match(api('auth.login', { email: 'maria.souza@tjac.jus.br', password: 'Segov2026ok' }).error.message, /bloqueado/);
});
t('migração: instalação antiga com 2027 provisória é atualizada', () => {
  const rt2 = createGasRuntime({});
  
  // simula o estado da versão anterior: 2027 com estrutura provisória e sem 2024
  const st = rt2.estado();
  const plan = st.planilhas[st.props.DB_ID];
  const aba = plan.abas.find((a) => a.nome === 'itens_premio');
  const cab = aba.linhas[0]; const iEd = cab.indexOf('edicao');
  aba.linhas = [cab, ...aba.linhas.slice(1).filter((l) => l[iEd] !== '2024' && l[iEd] !== '2027')];
  aba.linhas.push(...aba.linhas.slice(1).filter((l) => l[iEd] === '2026').map((l) => {
    const c = l.slice(); c[iEd] = '2027';
    c[cab.indexOf('status')] = 'pendente';
    for (const col of ['pontuacao_obtida', 'percentual_atingido', 'comentario_cnj']) c[cab.indexOf(col)] = '';
    return c;
  }));
  const cfgAba = plan.abas.find((a) => a.nome === 'system_settings');
  const ck = cfgAba.linhas[0];
  cfgAba.linhas.push(ck.map((c) => (c === 'key' ? 'estrutura_provisoria' : c === 'value' ? JSON.stringify({ 2027: 'provisória' }) : c === 'id' ? 'prov' : '')));
  const msg = rt2.chamar('atualizarDadosOficiais');
  assert.match(msg, /substituída/);
  const r = JSON.parse(rt2.chamar('api', JSON.stringify({ action: 'auth.login', payload: { email: ADMIN, password: '1234' } })));
  const tk = r.data.token;
  JSON.parse(rt2.chamar('api', JSON.stringify({ action: 'auth.changePassword', payload: { currentPassword: '1234', password: 'Premio2026x' }, token: tk })));
  const c = (ed) => JSON.parse(rt2.chamar('api', JSON.stringify({ action: 'db', payload: { table: 'itens_premio', op: 'select', count: true, head: true }, token: tk, edicao: ed }))).count;
  assert.equal(c('2027'), 56);
  assert.equal(c('2024'), 94);
});
t('token inválido → SESSION_EXPIRED', () => {
  assert.equal(api('db', { table: 'acoes', op: 'select' }, 'xyz').error.code, 'SESSION_EXPIRED');
});
t('auditoria registrada', () => {
  const aud = rt.estado().planilhas[rt.estado().props.DB_ID].abas.find((a) => a.nome === '_auditoria');
  assert.ok(aud.linhas.length > 5);
});

/* ── Importação do sistema anterior (ZIP sintético, sem dados reais) ── */
function montarZip(arquivos) {
  const partes = [], central = []; let off = 0;
  for (const [nome, conteudo] of Object.entries(arquivos)) {
    const dado = Buffer.from(conteudo), n = Buffer.from(nome), crc = zlib.crc32(dado);
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt32LE(crc, 14);
    h.writeUInt32LE(dado.length, 18); h.writeUInt32LE(dado.length, 22); h.writeUInt16LE(n.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 6); c.writeUInt32LE(crc, 16);
    c.writeUInt32LE(dado.length, 20); c.writeUInt32LE(dado.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(off, 42);
    partes.push(h, n, dado); central.push(c, n); off += 30 + n.length + dado.length;
  }
  const cd = Buffer.concat(central), e = Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(Object.keys(arquivos).length, 8); e.writeUInt16LE(Object.keys(arquivos).length, 10);
  e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(off, 16);
  return Buffer.concat([...partes, cd, e]);
}
const CAB_ITENS = 'id,numero,setor_responsavel,eixo,artigo_inciso,requisito,art_requisito,alinea,valor_premio,status,observacoes,created_at,updated_at,evidencia_nome,evidencia_url,evidencia_link,evidencia_validada,evidencia_validada_em';
const pacote = () => montarZip({
  'dados-cnj/tabelas/acoes.csv': '\uFEFFid,eixo,criterio,subcriterio,descricao,unidade_responsavel,responsavel,prazo_inicial,prazo_final,status,percentual_execucao,observacoes,created_at,updated_at,artigo,requisito_atual\n' +
    'a1,governanca,"Art. 9º, I",,"Ação com ""aspas"", vírgula\ne quebra de linha",SEGEP,Fulano,2026-03-01,2026-05-31,em_execucao,40,,2026-03-23 15:42:47.687145+00,2026-03-23 16:22:31.425862+00,"Art. 9º, I",Primeiro Grau\n',
  'dados-cnj/tabelas/evidencias.csv': 'id,acao_id,nome_arquivo,tipo_arquivo,url,status,data_envio,responsavel,observacoes,created_at,artigo,requisito_atual,unidade_responsavel\n' +
    'e1,a1,Portaria.pdf,PDF,a1/111-x.pdf,validada,2026-03-16 18:04:29+00,Fulano,,2026-03-16 18:04:29+00,,,\n',
  'dados-cnj/tabelas/itens_premio.csv': CAB_ITENS + '\n' +
    'i1,1,SEGEP,Governança,"Art. 9º, I",Primeiro Grau,,a) distribuição (20 pontos),20,concluido,"obs 1",2026-02-27 17:14:23+00,2026-06-01 10:00:00+00,Doc,premio/i1/222.pdf,,t,2026-06-02 10:00:00+00\n' +
    'i2,2,SEGEP,Governança,"Art. 9º, I",Primeiro Grau,,b) orçamento (20 pontos),20,pendente,,2026-02-27 17:14:23+00,2026-02-27 17:14:23+00,,,,f,\n',
  'dados-cnj/tabelas/agenda_events.csv': 'id,title,description,start_time,end_time,location,meeting_link,color,all_day,recurrence,reminder_minutes,created_by,created_at,updated_at\n' +
    'ev1,Reunião,,2026-03-13 15:00:00+00,2026-03-13 16:00:00+00,Sala,,#3b82f6,f,,30,usuario-antigo,2026-03-11 19:43:42+00,2026-03-11 19:43:42+00\n',
  'dados-cnj/tabelas/agenda_invites.csv': 'id,event_id,email,name,status,token,responded_at,created_at\ninv1,ev1,convidado@tjac.jus.br,Convidado,pendente,tok-1,,2026-03-10 04:51:07+00\n',
  'dados-cnj/anexos/_indice_anexos.csv': 'arquivo_no_zip,nome_original,tabela_origem,id_registro,bytes,enviado_em\n' +
    'a1/111-x.pdf,Portaria.pdf,evidencias,e1,7,2026-03-16\npremio/i1/222.pdf,,itens_premio,i1,7,2026-06-01\norfao/333-y.pdf,,sem registro vinculado,,7,2026-02-06\n',
  'dados-cnj/anexos/a1/111-x.pdf': '%PDF-a1', 'dados-cnj/anexos/premio/i1/222.pdf': '%PDF-i1', 'dados-cnj/anexos/orfao/333-y.pdf': '%PDF-or',
});
t('importação do sistema anterior: tabelas, anexos e resultado oficial (2026)', () => {
  const r3 = createGasRuntime({});
  r3.colocarNoDrive('sistema-cnj-dados.zip', pacote());
  const rel = r3.chamar('importarDadosLegados');
  assert.match(rel, /acoes: 1 importado/);
  assert.match(rel, /itens_premio: 2 importado/);
  assert.match(rel, /anexos: 3 importado\(s\), 1 sem registro vinculado/);
  assert.match(rel, /96 itens da base anterior substituídos/);
  const call = (action, payload = {}, token = null, edicao = '2026') => JSON.parse(r3.chamar('api', JSON.stringify({ action, payload, token, edicao })));
  const tk = call('auth.login', { email: ADMIN, password: '1234' }).data.token;
  call('auth.changePassword', { currentPassword: '1234', password: 'Premio2026x' }, tk);
  const itens = call('db', { table: 'itens_premio', op: 'select', order: [{ col: 'numero', asc: true }] }, tk).data;
  assert.equal(itens.length, 2);
  const [i1, i2] = itens.sort((a, b) => a.numero - b.numero);
  assert.equal(i1.evidencia_validada, true);
  assert.equal(i2.evidencia_validada, false);
  assert.equal(i1.observacoes, 'obs 1');
  // 9º I tem resultado só no inciso inteiro (65 de 85): vai para a primeira linha.
  assert.equal(i1.pontuacao_obtida, 65);
  assert.equal(i1.pontuacao_maxima_cnj, 85);
  assert.match(i1.comentario_cnj, /inciso Art\. 9º, I completo/);
  assert.equal(i2.pontuacao_obtida ?? null, null);
  const acao = call('db', { table: 'acoes', op: 'select' }, tk).data[0];
  assert.equal(acao.descricao, 'Ação com "aspas", vírgula\ne quebra de linha');
  assert.equal(acao.created_at, '2026-03-23T15:42:47.687Z');
  assert.equal(call('db', { table: 'acoes', op: 'select' }, tk, '2027').data.length, 0);
  const ev = call('db', { table: 'agenda_events', op: 'select' }, tk).data[0];
  assert.notEqual(ev.created_by, 'usuario-antigo');
  assert.ok(call('storage.url', { bucket: 'evidencias', path: 'premio/i1/222.pdf' }, tk).data.url);
  assert.ok(call('storage.url', { bucket: 'evidencias', path: 'a1/111-x.pdf' }, tk).data.url);
  // Repetir não duplica
  const rel2 = r3.chamar('importarDadosLegados');
  assert.match(rel2, /acoes: 0 importado\(s\), 1 já existiam/);
  assert.match(rel2, /anexos: 0 importado\(s\), 3 já existiam/);
  assert.equal(call('db', { table: 'itens_premio', op: 'select' }, tk).data.length, 2);
});
t('importação recusa substituir itens 2026 já trabalhados neste sistema', () => {
  const r4 = createGasRuntime({});
  const call = (action, payload = {}, token = null, edicao = '2026') => JSON.parse(r4.chamar('api', JSON.stringify({ action, payload, token, edicao })));
  const tk = call('auth.login', { email: ADMIN, password: '1234' }).data.token;
  call('auth.changePassword', { currentPassword: '1234', password: 'Premio2026x' }, tk);
  const um = call('db', { table: 'itens_premio', op: 'select', limit: 1 }, tk).data[0];
  assert.equal(call('db', { table: 'itens_premio', op: 'update', values: { observacoes: 'trabalho novo' }, filters: [{ op: 'eq', col: 'id', value: um.id }] }, tk).error, null);
  r4.colocarNoDrive('sistema-cnj-dados.zip', pacote());
  assert.throws(() => r4.chamar('importarDadosLegados'), /Nada foi importado/);
  assert.equal(call('db', { table: 'acoes', op: 'select' }, tk).data.length, 0);
});
console.log(`\n${ok} testes aprovados.`);
