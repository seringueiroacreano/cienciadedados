"""Extrai os requisitos e pontuações máximas do Prêmio CNJ 2027 (Anexos V a VIII da
Portaria Presidência CNJ nº 471/2025, incluídos pela Portaria nº 554/2026).
Uso: python3 extrair-portaria-2027.py portaria.txt saida.json   (texto de pdftotext -layout)"""
import json, re, sys
L = open(sys.argv[1], encoding='utf-8').read().splitlines()
ini = next(i for i, l in enumerate(L) if 'ANEXO V DA PORTARIA' in l)
fim = next(i for i, l in enumerate(L) if 'ANEXO I DA PORTARIA' in l)
EIXO = {'9': 'Governança', '10': 'Produtividade', '11': 'Transparência', '12': 'Dados e Tecnologia'}
ROW = re.compile(r'^(Art\.\s*(\d+)º?,\s*([IVXL]+))\b\s*(.*)$')
linhas = L[ini:fim]
idx = [i for i, l in enumerate(linhas) if ROW.match(l)]
itens = []
for k, i in enumerate(idx):
    bloco = linhas[i:idx[k + 1] if k + 1 < len(idx) else len(linhas)]
    m = ROW.match(bloco[0])
    art, n, inc = m.group(1), m.group(2), m.group(3)
    # coluna esquerda (requisito): primeiros ~18 caracteres das linhas seguintes
    larg = len(bloco[0]) - len(bloco[0][len(art):].lstrip()) if bloco[0][len(art):].strip() else 19
    titulo = []
    for l in bloco[1:40]:
        esq = l[:larg].strip()
        if not esq: 
            if titulo and titulo[-1] != '|': titulo.append('|')
            continue
        titulo.append(esq)
    t = ' '.join(titulo).split('|')
    t = [re.sub(r'\s+', ' ', x.replace('- ', '')).strip() for x in t if x.strip()]
    requisito = t[0] if t else ''
    texto = ' '.join(l[larg:] for l in bloco)
    texto = re.sub(r'\s+', ' ', texto)
    mx = re.search(r'[Aa]té\s+(\d+(?:,\d+)?)\s+pontos', texto) or re.search(r'(\d+(?:,\d+)?)\s+pontos', texto)
    itens.append({'eixo': EIXO.get(n, n), 'artigo_inciso': f'Art. {n}{"º" if n == "9" else ""}, {inc}', 'requisito': requisito.rstrip('.'),
                  'maximo': float(mx.group(1).replace(',', '.')) if mx else None, 'trecho': texto[:300]})
# Incisos com mais de uma linha (ex.: Pena Justa a-d) viram alíneas a), b), c)...
from collections import Counter
cont, seq = Counter(i['artigo_inciso'] for i in itens), Counter()
for it in itens:
    it['alinea'] = None
    if cont[it['artigo_inciso']] > 1:
        it['alinea'] = 'abcdefgh'[seq[it['artigo_inciso']]] + ')'
        seq[it['artigo_inciso']] += 1
json.dump({'edicao': '2027', 'fonte': 'Portaria Presidência CNJ nº 471/2025, Anexos V a VIII (incluídos pela Portaria nº 554/2026)', 'itens': itens},
          open(sys.argv[2], 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
tot = {}
for it in itens: tot[it['eixo']] = tot.get(it['eixo'], 0) + (it['maximo'] or 0)
print(len(itens), 'incisos', tot, sum(tot.values()))
for it in itens: print(it['artigo_inciso'], '|', it['maximo'], '|', it['requisito'][:70])
