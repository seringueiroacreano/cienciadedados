// Gera apps-script/SementeItens.gs a partir de src/data/artigosRequisitos.ts
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = path.dirname(fileURLToPath(import.meta.url));
const src = fs.readFileSync(path.join(dir, '../src/data/artigosRequisitos.ts'), 'utf8');
const EIXOS = { governanca: 'Governança', produtividade: 'Produtividade', transparencia: 'Transparência', tecnologia: 'Dados e Tecnologia' };
const re = /\{\s*referencia:\s*'([^']*)',\s*requisito:\s*'((?:[^'\\]|\\.)*)',\s*eixo:\s*'(\w+)',\s*unidades:\s*\[([^\]]*)\]\s*\}/g;
const itens = []; let m;
while ((m = re.exec(src))) {
  const unidades = [...m[4].matchAll(/'([^']*)'/g)].map(x => x[1]);
  itens.push({ numero: itens.length + 1, artigo_inciso: m[1], requisito: m[2].replace(/\\'/g, "'"), eixo: EIXOS[m[3]] || m[3], setor_responsavel: unidades.join(', ') });
}
const out = `/**\n * Itens do Prêmio CNJ de Qualidade 2026 (Portaria Presidência CNJ nº 471/2025),\n * gerados automaticamente de frontend/src/data/artigosRequisitos.ts.\n * Pontuação (valor_premio) inicia zerada: preencha conforme o regulamento.\n */\nvar SEMENTE_ITENS_2026 = ${JSON.stringify(itens, null, 1)};\n`;
fs.writeFileSync(path.join(dir, '../../apps-script/SementeItens.gs'), out);
console.log(itens.length + ' itens gerados');

// Resultados oficiais do TJAC (Fichas Avaliativas 2024, 2025 e 2026) e requisitos 2027 (Portaria 471/2025, Anexos V-VIII).
const lerJson = (f) => JSON.parse(fs.readFileSync(path.join(dir, '../../dados', f), 'utf8'));
const base = (ref) => ref.replace(/\s*\(.*\)\s*$/, '').replace(/,\s*$/, '').trim();
const setores = {};
for (const i of itens) {
  const k = base(i.artigo_inciso);
  setores[k] = [...new Set([...(setores[k] || []), ...i.setor_responsavel.split(', ').filter(Boolean)])];
}
const statusDe = (i) => (i.atingido === 'N/A' || i.maximo === 0) ? 'nao_aplicavel' : i.pontuacao >= i.maximo ? 'concluido' : i.pontuacao > 0 ? 'em_andamento' : 'pendente';
const resultados = {}, sementes = {};
// Unidades de edições antigas: por semelhança do nome do requisito com 2026 (a numeração dos incisos muda entre portarias)
const PARADAS = new Set('de da do das dos e em a o as os no na nos nas para com por ao à cnj resolução nº'.split(' '));
const palavras = (t) => new Set(t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !PARADAS.has(w)));
const jaccard = (a, b) => { const i = [...a].filter((x) => b.has(x)).length; return i / (a.size + b.size - i || 1); };
const ref26 = [...lerJson('ficha-avaliativa-tjac-2026.json').itens, ...lerJson('requisitos-2027.json').itens]
  .map((i) => ({ eixo: i.eixo, w: palavras(i.requisito), setor: (setores[base(i.artigo_inciso)] || []).join(', ') }));
const setorPorNome = (eixo, requisito) => {
  const w = palavras(requisito); let melhor = null, nota = 0;
  for (const r of ref26) if (r.setor) { const j = jaccard(w, r.w) + (r.eixo === eixo ? 0.05 : 0); if (j > nota) { nota = j; melhor = r.setor; } }
  return nota >= 0.3 ? melhor : 'Não mapeado';
};
for (const ano of ['2024', '2025', '2026']) {
  const f = lerJson(`ficha-avaliativa-tjac-${ano}.json`);
  const pt = f.itens.reduce((s, i) => s + i.pontuacao, 0), mx = f.itens.reduce((s, i) => s + i.maximo, 0);
  resultados[ano] = { premiacao: f.premiacao || null, pontuacao: Math.round(pt * 100) / 100, maximo: mx,
    cumprimento: (100 * pt / mx).toFixed(2).replace('.', ',') + '%', itens: f.itens.length };
  sementes[ano] = f.itens.map((i, n) => {
    let alinea = i.alinea;
    const mPena = /^Pena Justa - ([a-z])\)/.exec(i.requisito);
    if (!alinea && mPena) alinea = mPena[1] + ')';
    return { numero: n + 1, eixo: i.eixo, artigo_inciso: i.artigo_inciso, requisito: i.requisito, alinea,
      setor_responsavel: ano === '2026' ? (setores[base(i.artigo_inciso)] || []).join(', ') : setorPorNome(i.eixo, i.requisito),
      valor_premio: i.maximo, pontuacao_obtida: Math.round(i.pontuacao * 100) / 100, percentual_atingido: i.atingido,
      status: statusDe(i), comentario_cnj: i.comentario };
  });
}
// 2027: títulos de 2026 (mais limpos) para o mesmo inciso/alínea; setores pelo mapa de unidades
const t26 = {};
for (const i of sementes['2026']) { const k = i.artigo_inciso + '|' + (i.alinea || ''); if (!t26[k]) t26[k] = i.requisito; if (!t26[i.artigo_inciso]) t26[i.artigo_inciso] = i.requisito.replace(/^Pena Justa - [a-z]\)\s*/, 'Pena Justa'); }
const req27 = lerJson('requisitos-2027.json');
sementes['2027'] = req27.itens.map((i, n) => ({
  numero: n + 1, eixo: i.eixo, artigo_inciso: i.artigo_inciso, alinea: i.alinea,
  requisito: t26[i.artigo_inciso + '|' + (i.alinea || '')] || (i.alinea ? null : t26[i.artigo_inciso]) || i.requisito.replace(/[,:]\s*$/, ''),
  setor_responsavel: (setores[base(i.artigo_inciso)] || []).join(', '), valor_premio: i.maximo, status: 'pendente',
}));
const out2 = `/**
 * Dados oficiais do Prêmio CNJ de Qualidade para o TJAC.
 *  - 2024, 2025 e 2026: Fichas Avaliativas (pontuação máxima, obtida e comentário do CNJ por item);
 *  - 2027: requisitos e pontuações máximas da Portaria Presidência CNJ nº 471/2025, Anexos V a VIII
 *    (incluídos pela Portaria nº 554/2026).
 * Fonte: pasta dados/. Gerado por frontend/scripts/gerar-semente.mjs — não editar à mão.
 */
var RESULTADOS_OFICIAIS = ${JSON.stringify(resultados, null, 1)};
var FONTE_2027 = ${JSON.stringify(req27.fonte)};
var SEMENTES_PREMIO = ${JSON.stringify(sementes)};
`;
fs.writeFileSync(path.join(dir, '../../apps-script/SementesOficiais.gs'), out2);
for (const [a, l] of Object.entries(sementes)) console.log(a, l.length, 'itens; máx', l.reduce((s, i) => s + i.valor_premio, 0), resultados[a] ? '; obtido ' + resultados[a].pontuacao : '', '; não mapeados:', l.filter(i => !i.setor_responsavel || i.setor_responsavel === 'Não mapeado').map(i => i.artigo_inciso + ' ' + i.requisito.slice(0, 30)).join(' | '));
