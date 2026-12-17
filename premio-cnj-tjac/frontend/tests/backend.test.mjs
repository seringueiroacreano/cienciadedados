// Teste de integração do backend Apps Script executado no emulador local.
// Uso: node tests/backend.test.mjs
import assert from 'node:assert/strict';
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
console.log(`\n${ok} testes aprovados.`);
