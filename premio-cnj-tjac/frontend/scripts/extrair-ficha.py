"""Extrai a Ficha Avaliativa (pdftotext -layout) do Prêmio CNJ em JSON.
Uso: python3 extrair-ficha.py ficha.txt saida.json"""
import json, re, sys
txt = open(sys.argv[1], encoding='utf-8').read().splitlines()
ROW = re.compile(r'^(Art\. \d+º?,\s*[IVXL]+,?)\s{2,}(.*?)\s{2,}(-|[a-z](?:\.\d)?\))\s+([\d.]+,\d\d)\s+([\d.]+,\d\d)\s+(\d+%|N/A)\s*(.*)$')
EIXOS = {'Governança': 'Governança', 'Produtividade': 'Produtividade', 'Transparência': 'Transparência', 'Dados e Tecnologia': 'Dados e Tecnologia'}
num = lambda s: float(s.replace('.', '').replace(',', '.'))
itens, atual, eixo, pos = [], None, None, None
for l in txt:
    m_eixo = re.match(r'^(Governança|Produtividade|Transparência|Dados e Tecnologia)\s{5,}[\d.,]+ de', l)
    if m_eixo:
        eixo = EIXOS[m_eixo.group(1)]; continue
    m = ROW.match(l)
    if not m and re.search(r'Página \d+\s*$|^\s*PRÊMIO CNJ DE QUALIDADE|^\s*Ficha Avaliativa\s*$|^\s*TJAC · Tribunal|^Inciso\s+Descrição', l):
        continue
    if m:
        art, desc, alinea, mx, pt, at, com = m.groups()
        atual = {'eixo': eixo, 'artigo_inciso': re.sub(r',\s*$', '', art.strip()), 'requisito': desc.strip(),
                 'alinea': None if alinea == '-' else alinea, 'maximo': num(mx), 'pontuacao': num(pt),
                 'atingido': at, 'comentario': [com.strip()] if com.strip() else []}
        pos = (l.index(desc), l.index(alinea, l.index(desc) + len(desc)), l.index(com) if com.strip() else len(l))
        itens.append(atual); continue
    if atual is None or not l.strip():
        if atual is not None and atual['comentario'] and atual['comentario'][-1] != '': atual['comentario'].append('')
        continue
    # continuação: descrição (colunas da descrição) e comentário (resto)
    if l.startswith('Art. '):
        l = ' ' * len(l.split('  ')[0]) + l[len(l.split('  ')[0]):]
    d = l[pos[0]:pos[1]].strip() if len(l) > pos[0] else ''
    if d and len(l[:pos[0]].strip()) == 0 and not re.match(r'^[a-z]\)|^Art\.|^\d', d) and len(atual['comentario']) <= 4:
        atual['requisito'] += ' ' + d
        resto = l[pos[1]:].strip()
    else:
        resto = l.strip()
    if resto: atual['comentario'].append(resto)
for i in itens:
    i['comentario'] = re.sub(r'\n{3,}', '\n\n', '\n'.join(i['comentario'])).strip()
    i['requisito'] = re.sub(r'\s+', ' ', i['requisito']).strip()
tot = {}
for i in itens:
    t = tot.setdefault(i['eixo'], [0, 0]); t[0] += i['pontuacao']; t[1] += i['maximo']
json.dump({'edicao': '2026', 'tribunal': 'TJAC', 'premiacao': 'Diamante', 'cumprimento': '87,79%', 'pontuacao': 2085.0, 'maximo': 2375.0, 'itens': itens}, open(sys.argv[2], 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(len(itens), 'itens'); print({k: v for k, v in tot.items()}); print(sum(v[0] for v in tot.values()), sum(v[1] for v in tot.values()))
