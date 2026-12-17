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

// Resultado oficial 2026 (Ficha Avaliativa do TJAC) → itens da edição 2026 com pontuação máxima e obtida.
const ficha = JSON.parse(fs.readFileSync(path.join(dir, '../../dados/ficha-avaliativa-tjac-2026.json'), 'utf8'));
const base = (ref) => ref.replace(/\s*\(.*\)\s*$/, '').replace(/,\s*$/, '').trim();
const setores = {};
for (const i of itens) {
  const k = base(i.artigo_inciso);
  setores[k] = [...new Set([...(setores[k] || []), ...i.setor_responsavel.split(', ').filter(Boolean)])];
}
const resultado = ficha.itens.map((i, n) => {
  let alinea = i.alinea;
  const mPena = /^Pena Justa - ([a-z])\)/.exec(i.requisito);
  if (!alinea && mPena) alinea = mPena[1] + ')';
  const status = i.atingido === 'N/A' ? 'nao_aplicavel' : i.pontuacao >= i.maximo ? 'concluido' : i.pontuacao > 0 ? 'em_andamento' : 'pendente';
  return {
    numero: n + 1, eixo: i.eixo, artigo_inciso: i.artigo_inciso, requisito: i.requisito, alinea,
    setor_responsavel: (setores[base(i.artigo_inciso)] || []).join(', '),
    valor_premio: i.maximo, pontuacao_obtida: i.pontuacao, percentual_atingido: i.atingido, status,
    comentario_cnj: i.comentario,
  };
});
const out2 = `/**\n * Resultado oficial do Prêmio CNJ de Qualidade 2026 para o TJAC (Ficha Avaliativa),\n * extraído de dados/ficha-avaliativa-tjac-2026.json — ${ficha.premiacao}, ${ficha.pontuacao} de ${ficha.maximo} pontos (${ficha.cumprimento}).\n * Gerado por frontend/scripts/gerar-semente.mjs. Não editar à mão.\n */\nvar RESULTADO_2026 = ${JSON.stringify({ premiacao: ficha.premiacao, pontuacao: ficha.pontuacao, maximo: ficha.maximo, cumprimento: ficha.cumprimento })};\nvar SEMENTE_RESULTADO_2026 = ${JSON.stringify(resultado, null, 1)};\n`;
fs.writeFileSync(path.join(dir, '../../apps-script/SementeResultado2026.gs'), out2);
console.log(resultado.length + ' itens do resultado 2026; sem setor: ' + resultado.filter(r => !r.setor_responsavel).map(r => r.artigo_inciso).join(', '));
