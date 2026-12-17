"""Extrai as Fichas Avaliativas do TJAC nos Prêmios CNJ 2024 e 2025 (texto de pdftotext -layout).

Uso:
  python3 extrair-fichas-antigas.py 2025 ficha2025.txt saida.json   # formato "Art... Pontuação / Item: x) obtido / máximo"
  python3 extrair-fichas-antigas.py 2024 ficha2024.txt saida.json   # formato em tabela "obtido/máximo"
"""
import json, re, sys

ano, entrada, saida = sys.argv[1], sys.argv[2], sys.argv[3]
L = open(entrada, encoding='utf-8').read().splitlines()
EIXO = {'9': 'Governança', '10': 'Produtividade', '11': 'Transparência', '12': 'Dados e Tecnologia'}
num = lambda s: float(s.replace('.', '').replace(',', '.')) if ',' in s else float(s.replace('.', '')) if re.fullmatch(r'-?\d{1,3}(\.\d{3})+', s) else float(s)


def inciso(art):
    m = re.match(r'Art\.\s*(\d+)º?,\s*([IVXL]+)', art)
    n = m.group(1)
    return EIXO[n], f'Art. {n}{"º" if n == "9" else ""}, {m.group(2)}'


def limpar_titulo(t):
    t = re.sub(r'\s+', ' ', t).strip()
    t = re.split(r',?\s*\(?Resolu[çc]|,?\s*\(?Recomenda|,?\s*\(?Portaria|,?\s*\(?Provimento|,?\s*\(?Lei n', t)[0]
    return t.strip(' ,.-')


itens = []
if ano == '2025':
    CAB = re.compile(r'^\s*(Art\.\s*\d+º?,\s*[IVXL]+)\s*-\s*(.*?)\s+Pontuação\s*$')
    ITEM = re.compile(r'^\s*Item:\s*(\S+)\s+([\d.,]+)\s*/\s*([\d.,]+)\s*$')
    art = titulo = None
    atual = None
    for l in L:
        m = CAB.match(l)
        if m:
            art, titulo = m.group(1), limpar_titulo(m.group(2))
            atual = None
            continue
        m = ITEM.match(l)
        if m and art:
            eixo, inc = inciso(art)
            al = None if m.group(1) == '-' else m.group(1)
            atual = {'eixo': eixo, 'artigo_inciso': inc, 'requisito': titulo, 'alinea': al,
                     'maximo': num(m.group(3)), 'pontuacao': num(m.group(2)), 'comentario': []}
            itens.append(atual)
            continue
        if atual is not None and l.strip() and not l.strip().startswith('Justificativa'):
            atual['comentario'].append(l.strip())
    total_oficial = None
else:
    ROW = re.compile(r'^(Art\.\s*\d+º?,\s*[IVXL]+)\s*-\s*(.*?)\s{2,}(-|[a-z](?:\.\d)?\))\s+(-?[\d.,]+)\s+(-?[\d.,]+)/([\d.,]+)\s*(.*)$')
    NA = re.compile(r'^(Art\.\s*\d+º?,\s*[IVXL]+)\s*-\s*(.*?)\s{2,}(-|[a-z](?:\.\d)?\))\s+(?:[\d.,]+\s+)?Não se aplica\s*(.*)$')
    CONT = re.compile(r'^\s{20,}([a-z](?:\.\d)?\))\s+(-?[\d.,]+)\s+(-?[\d.,]+)/([\d.,]+)\s*(.*)$')
    PEN = re.compile(r'^\s{20,}Penalidade\s+(-?[\d.,]+)\s*(.*)$')
    art = titulo = None
    atual = None
    for l in L:
        m = ROW.match(l)
        if m:
            art, titulo = m.group(1), m.group(2)
            eixo, inc = inciso(art)
            atual = {'eixo': eixo, 'artigo_inciso': inc, 'requisito': titulo, 'alinea': None if m.group(3) == '-' else m.group(3),
                     'maximo': num(m.group(6)), 'pontuacao': num(m.group(4)), 'comentario': [m.group(7).strip()] if m.group(7).strip() else []}
            itens.append(atual)
            continue
        m = NA.match(l)
        if m:
            art, titulo = m.group(1), m.group(2)
            eixo, inc = inciso(art)
            atual = {'eixo': eixo, 'artigo_inciso': inc, 'requisito': titulo, 'alinea': None if m.group(3) == '-' else m.group(3),
                     'maximo': 0.0, 'pontuacao': 0.0, 'comentario': ['Não se aplica. ' + m.group(4).strip()]}
            itens.append(atual)
            continue
        m = CONT.match(l)
        if m and art:
            eixo, inc = inciso(art)
            atual = {'eixo': eixo, 'artigo_inciso': inc, 'requisito': itens[-1]['requisito'], 'alinea': m.group(1),
                     'maximo': num(m.group(4)), 'pontuacao': num(m.group(2)), 'comentario': [m.group(5).strip()] if m.group(5).strip() else []}
            itens.append(atual)
            continue
        m = PEN.match(l)
        if m and atual is not None:
            v = num(m.group(1))
            if v:
                atual['penalidade'] = v
                atual['pontuacao'] += v  # penalidades são negativas
            atual['comentario'].append('Penalidade: ' + m.group(1))
            continue
        if atual is not None:
            esq, dir_ = l[:45], l[45:]
            # continuação do nome do requisito (coluna esquerda) apenas na linha inicial do inciso
            if esq.strip() and not re.match(r'^\s*(Art\.|Eixo|Resultado|Requisitos)', l) and atual['alinea'] in (None, 'a)') and len(atual['comentario']) < 8:
                atual['requisito'] += ' ' + esq.strip()
            texto = re.sub(r'^\s*\(\d+,\d%\)\s*', '', dir_.strip() if esq.strip() else l.strip())
            if texto and not re.match(r'^[\d.]+/[\d.]+$', texto):
                atual['comentario'].append(texto)
    for i in itens:
        i['requisito'] = limpar_titulo(i['requisito'])
    m = re.search(r'Resultado Final\s+([\d.]+)', '\n'.join(L))
    total_oficial = num(m.group(1)) if m else None

for i in itens:
    i['comentario'] = '\n'.join(i['comentario']).strip()
    i['atingido'] = 'N/A' if i['maximo'] == 0 else f"{round(100 * i['pontuacao'] / i['maximo'])}%"

tot = {}
for i in itens:
    t = tot.setdefault(i['eixo'], [0, 0])
    t[0] += i['pontuacao']
    t[1] += i['maximo']
pt, mx = sum(v[0] for v in tot.values()), sum(v[1] for v in tot.values())
json.dump({'edicao': ano, 'tribunal': 'TJAC', 'pontuacao': pt, 'maximo': mx,
           'cumprimento': f'{100 * pt / mx:.2f}%'.replace('.', ','), 'itens': itens},
          open(saida, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(ano, len(itens), 'itens', {k: [round(a, 2), b] for k, (a, b) in tot.items()}, 'total', round(pt, 2), '/', mx,
      ('(oficial: %s)' % total_oficial) if total_oficial else '')
