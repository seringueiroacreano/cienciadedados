"""Inclui no painel IRASP o monitoramento das inspeções do Prêmio CNJ (CNIEP e CNIUPS).

Uso: python aplicar_premio_cnj.py "C:\\...\\IRASP_TJAC"
     (a pasta que contém IRASP_TJAC.pbip, IRASP_TJAC.SemanticModel e IRASP_TJAC.Report)

Feche o Power BI Desktop antes. O script:
  * cria o parâmetro Premio_Caminho e a função Premio_Ler (lê os CSV que o robô publica no GitHub);
  * cria 3 tabelas: 'Prêmio CNJ · Resumo', 'Prêmio CNJ · Matriz' e 'Prêmio CNJ · Alertas';
  * cria a tabela de medidas '_Medidas Prêmio CNJ';
  * cria 2 páginas no relatório: "Prêmio CNJ · Inspeções" e "Prêmio CNJ · Matriz".
Funciona com o modelo salvo em TMDL (pasta definition/) ou em model.bim. Não altera as tabelas,
medidas e páginas que já existem. Rodar de novo substitui só o que este script criou.
"""
import json
import os
import shutil
import sys
import uuid

MARCA = "premio-cnj"
CAMINHO_PADRAO = "seringueiroacreano/cienciadedados/dados-irasp/irasp"


def guid(nome):
    return str(uuid.uuid5(uuid.NAMESPACE_URL, f"{MARCA}/{nome}"))


def hexid(nome):
    return uuid.uuid5(uuid.NAMESPACE_URL, f"{MARCA}/{nome}").hex[:20]


# ------------------------------------------------------------------------------------------
# Modelo: parâmetro, função, tabelas e medidas
# ------------------------------------------------------------------------------------------
EXPRESSOES = [
    ("Premio_Caminho",
     f'"{CAMINHO_PADRAO}" meta [IsParameterQuery=true, Type="Text", IsParameterQueryRequired=true]',
     "Text", "Repositório/ramificação/pasta do GitHub onde o robô publica os CSV do Prêmio CNJ."),
    ("Premio_Ler", """(arquivo as text, colunas as list) as table =>
    let
        // [premio-cnj] lê um CSV do robô; se o GitHub falhar, devolve tabela vazia (a atualização não quebra)
        Lido = try
            let
                Binario = Web.Contents("https://raw.githubusercontent.com", [RelativePath = Premio_Caminho & "/" & arquivo]),
                Csv = Csv.Document(Binario, [Delimiter = ",", Encoding = 65001, QuoteStyle = QuoteStyle.Csv]),
                Cab = Table.PromoteHeaders(Csv, [PromoteAllScalars = true])
            in
                Table.TransformColumns(Cab, {}, each if _ = "" then null else _)
            otherwise #table(colunas, {}),
        Completo = Table.SelectColumns(Lido, colunas, MissingField.UseNull)
    in
        Table.Buffer(Completo)""", "Function", "Lê um CSV do Prêmio CNJ publicado pelo robô (consulta de apoio)."),
]

NUM = '(v) => if v = null then null else Number.FromText(v, "en-US")'
DATA = '(v) => if v = null then null else Date.FromText(Text.Start(v, 10), [Format = "yyyy-MM-dd"])'
DATAHORA = ('(v) => if v = null then null else DateTime.FromText(v & ":00", '
            '[Format = "yyyy-MM-dd HH:mm:ss"])')

# (nome, tipo M, dataType TMDL/bim, formatString)
COL_RESUMO = [
    ("Componente", "text", "string", None), ("Edição", "text", "string", None),
    ("Período", "text", "string", None), ("Pontos máximos", "num", "int64", "0"),
    ("Universo", "num", "int64", "0"), ("ID exigível", "num", "int64", "0"), ("IPr", "num", "int64", "0"),
    ("IFPr", "num", "int64", "0"), ("Sem inspeção", "num", "int64", "0"),
    ("Aguardando envio", "num", "int64", "0"), ("Cumprimento (%)", "pct", "double", "0.00%"),
    ("Pontos (situação atual)", "num", "double", "0"), ("Regra zero acionada", "text", "string", None),
    ("Próximo prazo", "data", "dateTime", "dd/MM/yyyy"), ("Fonte", "text", "string", None),
    ("Data de referência", "data", "dateTime", "dd/MM/yyyy"),
]
COL_MATRIZ = [
    ("Componente", "text", "string", None), ("Unidade", "text", "string", None),
    ("Município", "text", "string", None), ("Período", "text", "string", None),
    ("Início do período", "data", "dateTime", "dd/MM/yyyy"), ("Prazo", "data", "dateTime", "dd/MM/yyyy"),
    ("Situação", "text", "string", None), ("Enviada em", "datahora", "dateTime", "dd/MM/yyyy HH:mm"),
    ("ID da inspeção", "text", "string", None), ("Dias para o prazo", "num", "int64", "0"),
    ("Conta no ID", "num", "int64", "0"),
]
COL_ALERTAS = [
    ("Nível", "text", "string", None), ("Componente", "text", "string", None),
    ("Unidade", "text", "string", None), ("Mensagem", "text", "string", None),
    ("Prazo", "data", "dateTime", "dd/MM/yyyy"),
]
TIPO_M = {"text": "type text", "num": "type number", "pct": "type number", "data": "type date",
          "datahora": "type datetime"}


def m_tabela(arquivo, colunas, extras):
    nomes = ", ".join(f'"{c[0]}"' for c in colunas)
    conv = []
    for nome, tipo, _, _ in colunas:
        if tipo == "num":
            conv.append(f'{{"{nome}", Num}}')
        elif tipo == "pct":
            conv.append(f'{{"{nome}", each let n = Num(_) in if n = null then null else n / 100}}')
        elif tipo == "data":
            conv.append(f'{{"{nome}", Data}}')
        elif tipo == "datahora":
            conv.append(f'{{"{nome}", DataHora}}')
    tipos = ", ".join(
        f'{{"{n}", {"Int64.Type" if d == "int64" else TIPO_M[t]}}}' for n, t, d, _ in colunas)
    linhas = [
        "let",
        f"    // [premio-cnj] {arquivo}, publicado todo dia pelo robô IRASP",
        f"    Num = {NUM},",
        f"    Data = {DATA},",
        f"    DataHora = {DATAHORA},",
        f'    Lido = Premio_Ler("{arquivo}", {{{nomes}}}),',
        f"    Convertido = Table.TransformColumns(Lido, {{{', '.join(conv)}}}),",
        f"    Tipado = Table.TransformColumnTypes(Convertido, {{{tipos}}}){',' if extras else ''}",
    ]
    linhas += [f"    {e}{',' if i < len(extras) - 1 else ''}" for i, e in enumerate(extras)]
    linhas += ["in", f"    {'Final' if extras else 'Tipado'}"]
    return "\n".join(linhas)


TABELAS = [
    {
        "nome": "Prêmio CNJ · Resumo", "arquivo": "premio_resumo.csv", "colunas": COL_RESUMO,
        "extras": ['Final = Table.AddColumn(Tipado, "Ordem", each List.PositionOf({"CNIEP", "CNIUPS fechado", '
                   '"CNIUPS aberto"}, [Componente]) + 1, Int64.Type)'],
        "calc": [("Ordem", "int64", "0")],
        "descricao": "Uma linha por item do Prêmio CNJ (CNIEP, CNIUPS fechado, CNIUPS aberto): ID, IPr, IFPr, lacunas e pontos.",
        "ordenar": {"Componente": "Ordem"},
    },
    {
        "nome": "Prêmio CNJ · Matriz", "arquivo": "premio_matriz.csv", "colunas": COL_MATRIZ,
        "extras": ['Final = Table.AddColumn(Tipado, "Ordem da situação", each List.PositionOf({"Sem inspeção", '
                   '"Aguardando envio", "Fora do prazo", "Período em curso", "No prazo", "Período futuro"}, '
                   '[Situação]) + 1, Int64.Type)'],
        "calc": [("Ordem da situação", "int64", "0")],
        "descricao": "Uma linha por estabelecimento (ou município) e período de referência, com a situação da inspeção.",
        "ordenar": {"Período": "Início do período", "Situação": "Ordem da situação"},
    },
    {
        "nome": "Prêmio CNJ · Alertas", "arquivo": "premio_alertas.csv", "colunas": COL_ALERTAS,
        "extras": ['Final = Table.AddColumn(Tipado, "Ordem do nível", each List.PositionOf({"Crítico", "Atenção", '
                   '"Info"}, [Nível]) + 1, Int64.Type)'],
        "calc": [("Ordem do nível", "int64", "0")],
        "descricao": "Lacunas, envios pendentes e prazos próximos, do mais grave para o menos grave.",
        "ordenar": {"Nível": "Ordem do nível"},
    },
]

R, M, A = "'Prêmio CNJ · Resumo'", "'Prêmio CNJ · Matriz'", "'Prêmio CNJ · Alertas'"


def _item(comp, coluna, agregacao="SUM"):
    return f'CALCULATE ( {agregacao} ( {R}[{coluna}] ), {R}[Componente] = "{comp}" )'


def _sigla(comp):
    return f"""VAR _s = CALCULATE ( SELECTEDVALUE ( {M}[Situação] ), {M}[Componente] = "{comp}" )
RETURN
    SWITCH (
        _s,
        "No prazo", "✔",
        "Fora do prazo", "½",
        "Sem inspeção", "✖",
        "Aguardando envio", "!",
        "Período em curso", "…",
        "Período futuro", "·"
    )"""


def _cor(comp):
    return f"""VAR _s = CALCULATE ( SELECTEDVALUE ( {M}[Situação] ), {M}[Componente] = "{comp}" )
RETURN
    SWITCH (
        _s,
        "No prazo", "#D6EEF9",
        "Fora do prazo", "#F5EBCB",
        "Sem inspeção", "#F4C7C3",
        "Aguardando envio", "#FFE0B2",
        "Período em curso", "#E8EDF3",
        "Período futuro", "#FFFFFF"
    )"""


MEDIDAS = [
    # (nome, expressão, formato, pasta, descrição)
    ("Prêmio · Pontos CNIEP", _item("CNIEP", "Pontos (situação atual)"), "0", "Pontos",
     "Pontos do art. 9º, XXV, a (até 30) com os meses cujo prazo já venceu."),
    ("Prêmio · Pontos CNIUPS fechado", _item("CNIUPS fechado", "Pontos (situação atual)"), "0", "Pontos",
     "Pontos do art. 9º, IX, a (até 20) com os bimestres cujo prazo já venceu."),
    ("Prêmio · Pontos CNIUPS aberto", _item("CNIUPS aberto", "Pontos (situação atual)"), "0", "Pontos",
     "Pontos do art. 9º, IX, b (até 10); vazio até vencer o prazo do primeiro semestre."),
    ("Prêmio · Pontos inspeções",
     "[Prêmio · Pontos CNIEP] + [Prêmio · Pontos CNIUPS fechado] + [Prêmio · Pontos CNIUPS aberto]", "0", "Pontos",
     "Soma dos três itens (até 60 pontos)."),
    ("Prêmio · Pontos máximos", f"SUM ( {R}[Pontos máximos] )", "0", "Pontos", "Teto dos itens exibidos."),
    ("Prêmio · Rótulo CNIEP",
     'FORMAT ( [Prêmio · Pontos CNIEP], "0" ) & " de 30" & IF ( '
     + _item("CNIEP", "Regra zero acionada", "MAX") + ' = "Sim", " · ZERADO", "" )', None, "Pontos",
     "Texto para o cartão do CNIEP."),
    ("Prêmio · Rótulo CNIUPS fechado", 'FORMAT ( [Prêmio · Pontos CNIUPS fechado], "0" ) & " de 20"', None, "Pontos",
     "Texto para o cartão do meio fechado."),
    ("Prêmio · Rótulo CNIUPS aberto",
     'IF ( ISBLANK ( [Prêmio · Pontos CNIUPS aberto] ), "apura em jan/2027", '
     'FORMAT ( [Prêmio · Pontos CNIUPS aberto], "0" ) & " de 10" )', None, "Pontos",
     "Texto para o cartão do meio aberto."),
    ("Prêmio · Cumprimento CNIEP", _item("CNIEP", "Cumprimento (%)", "MAX"), "0.00%", "Cumprimento",
     "(IPr + IFPr/2) ÷ ID, sem arredondamento."),
    ("Prêmio · Cumprimento CNIUPS fechado", _item("CNIUPS fechado", "Cumprimento (%)", "MAX"), "0.00%",
     "Cumprimento", "(IPr + IFPr/2) ÷ ID, sem arredondamento."),
    ("Prêmio · Alertas críticos",
     f'COALESCE ( CALCULATE ( COUNTROWS ( {A} ), {A}[Nível] = "Crítico" ), 0 )', "0", "Alertas",
     "Lacunas (zeram o item) e envios a 3 dias ou menos do prazo."),
    ("Prêmio · Lacunas",
     f'COALESCE ( CALCULATE ( COUNTROWS ( {M} ), {M}[Situação] = "Sem inspeção" ), 0 )', "0", "Alertas",
     "Estabelecimento x período com prazo vencido e sem inspeção."),
    ("Prêmio · Aguardando envio",
     f'COALESCE ( CALCULATE ( COUNTROWS ( {M} ), {M}[Situação] = "Aguardando envio" ), 0 )', "0", "Alertas",
     "Período encerrado, prazo correndo, inspeção ainda não enviada."),
    ("Prêmio · Próximo prazo", f"MIN ( {R}[Próximo prazo] )", "dd/MM/yy", "Alertas",
     "Próximo prazo de envio entre os itens."),
    ("Prêmio · Data de referência",
     f'"Retrato de " & FORMAT ( MAX ( {R}[Data de referência] ), "dd/MM/yyyy" )',
     None, "Alertas", "Data da última carga do robô."),
    ("Prêmio · Cor do alerta",
     f'SWITCH ( SELECTEDVALUE ( {A}[Nível] ), "Crítico", "#F4C7C3", "Atenção", "#F5EBCB", "#F1F4F8" )',
     None, "Formatação", "Cor de fundo da linha de alerta."),
    ("Sigla · CNIEP", _sigla("CNIEP"), None, "Matriz", "✔ no prazo · ½ fora do prazo · ✖ sem inspeção · ! aguardando envio · … em curso · · futuro"),
    ("Sigla · CNIUPS fechado", _sigla("CNIUPS fechado"), None, "Matriz", "Mesma legenda, por bimestre."),
    ("Sigla · CNIUPS aberto", _sigla("CNIUPS aberto"), None, "Matriz", "Mesma legenda, por semestre."),
    ("Cor · CNIEP", _cor("CNIEP"), None, "Formatação", "Fundo da célula da matriz."),
    ("Cor · CNIUPS fechado", _cor("CNIUPS fechado"), None, "Formatação", "Fundo da célula da matriz."),
    ("Cor · CNIUPS aberto", _cor("CNIUPS aberto"), None, "Formatação", "Fundo da célula da matriz."),
]
TABELA_MEDIDAS = "_Medidas Prêmio CNJ"


# ---------------------------- TMDL ----------------------------------------------------------
def q(nome):
    return f"'{nome}'" if any(c in nome for c in " ·()%-.'") or not nome.isidentifier() else nome


def recuar(texto, n):
    return "\n".join(("\t" * n + l) if l.strip() else "" for l in texto.splitlines())


def tmdl_tabela(t):
    out = [f"/// {t['descricao']}", f"table {q(t['nome'])}", f"\tlineageTag: {guid(t['nome'])}", ""]
    for nome, _, dtype, fmt in t["colunas"] + [(c, None, d, f) for c, d, f in t["calc"]]:
        out.append(f"\tcolumn {q(nome)}")
        out.append(f"\t\tdataType: {dtype}")
        if fmt:
            out.append(f"\t\tformatString: {fmt}")
        out.append(f"\t\tlineageTag: {guid(t['nome'] + '/' + nome)}")
        out.append("\t\tsummarizeBy: none")
        out.append(f"\t\tsourceColumn: {nome}")
        if nome in t["ordenar"]:
            out.append(f"\t\tsortByColumn: {q(t['ordenar'][nome])}")
        out += ["", "\t\tannotation SummarizationSetBy = Automatic", ""]
    out.append(f"\tpartition {q(t['nome'])} = m")
    out.append("\t\tmode: import")
    out.append("\t\tsource =")
    out.append(recuar(m_tabela(t["arquivo"], t["colunas"], t["extras"]), 4))
    out += ["", "\tannotation PBI_ResultType = Table", ""]
    return "\n".join(out)


def tmdl_medidas():
    out = [f"/// Medidas do monitoramento das inspeções do Prêmio CNJ ({MARCA}).", f"table {q(TABELA_MEDIDAS)}",
           f"\tlineageTag: {guid(TABELA_MEDIDAS)}", ""]
    for nome, expr, fmt, pasta, desc in MEDIDAS:
        out.append(f"\t/// {desc}")
        if "\n" in expr:
            out.append(f"\tmeasure {q(nome)} =")
            out.append(recuar(expr, 3))
        else:
            out.append(f"\tmeasure {q(nome)} = {expr}")
        if fmt:
            out.append(f"\t\tformatString: {fmt}")
        out.append(f"\t\tdisplayFolder: {pasta}")
        out.append(f"\t\tlineageTag: {guid('medida/' + nome)}")
        out.append("")
    out += [f"\tcolumn Coluna", "\t\tdataType: string", "\t\tisHidden", f"\t\tlineageTag: {guid('medidas/coluna')}",
            "\t\tsummarizeBy: none", "\t\tsourceColumn: Coluna", "",
            "\t\tannotation SummarizationSetBy = Automatic", "",
            f"\tpartition {q(TABELA_MEDIDAS)} = m", "\t\tmode: import", "\t\tsource =",
            recuar('let\n    Fonte = #table(type table [Coluna = text], {})\nin\n    Fonte', 4), "",
            "\tannotation PBI_ResultType = Table", ""]
    return "\n".join(out)


def tmdl_expressoes():
    out = []
    for nome, expr, tipo, desc in EXPRESSOES:
        out.append(f"/// [{MARCA}] {desc}")
        if "\n" in expr:
            out.append(f"expression {nome} =")
            out.append(recuar(expr, 2))
        else:
            out.append(f"expression {nome} = {expr}")
        out.append(f"\tlineageTag: {guid('expr/' + nome)}")
        out += ["", f"\tannotation PBI_ResultType = {tipo}", ""]
    return "\n".join(out)


def aplicar_tmdl(definicao):
    pasta_tab = os.path.join(definicao, "tables")
    nomes = [t["nome"] for t in TABELAS] + [TABELA_MEDIDAS]
    for t in TABELAS:
        with open(os.path.join(pasta_tab, f"{t['nome']}.tmdl"), "w", encoding="utf-8") as f:
            f.write(tmdl_tabela(t))
    with open(os.path.join(pasta_tab, f"{TABELA_MEDIDAS}.tmdl"), "w", encoding="utf-8") as f:
        f.write(tmdl_medidas())

    # expressions.tmdl: remove bloco antigo do script e acrescenta o novo
    caminho = os.path.join(definicao, "expressions.tmdl")
    texto = open(caminho, encoding="utf-8").read() if os.path.exists(caminho) else ""
    inicio = texto.find(f"/// [{MARCA}]")
    if inicio >= 0:
        texto = texto[:inicio]
    texto = texto.rstrip("\n") + "\n\n" + tmdl_expressoes()
    with open(caminho, "w", encoding="utf-8") as f:
        f.write(texto)

    # model.tmdl: referências às tabelas novas
    caminho = os.path.join(definicao, "model.tmdl")
    linhas = open(caminho, encoding="utf-8").read().rstrip("\n").splitlines()
    for n in nomes:
        ref = f"ref table {q(n)}"
        if ref not in linhas:
            linhas.append(ref)
    with open(caminho, "w", encoding="utf-8") as f:
        f.write("\n".join(linhas) + "\n")


# ---------------------------- model.bim -----------------------------------------------------
def aplicar_bim(caminho):
    with open(caminho, encoding="utf-8-sig") as f:
        bim = json.load(f)
    modelo = bim["model"]
    nomes = {t["nome"] for t in TABELAS} | {TABELA_MEDIDAS}
    modelo["tables"] = [t for t in modelo["tables"] if t["name"] not in nomes]
    modelo["expressions"] = [e for e in modelo.get("expressions", []) if e["name"] not in {x[0] for x in EXPRESSOES}]
    for nome, expr, tipo, desc in EXPRESSOES:
        modelo["expressions"].append({
            "name": nome, "kind": "m", "expression": expr.splitlines(), "lineageTag": guid("expr/" + nome),
            "description": f"[{MARCA}] {desc}", "annotations": [{"name": "PBI_ResultType", "value": tipo}]})
    for t in TABELAS:
        cols = []
        for nome, _, dtype, fmt in t["colunas"] + [(c, None, d, f) for c, d, f in t["calc"]]:
            c = {"name": nome, "dataType": dtype, "sourceColumn": nome, "summarizeBy": "none",
                 "lineageTag": guid(t["nome"] + "/" + nome)}
            if fmt:
                c["formatString"] = fmt
            if nome in t["ordenar"]:
                c["sortByColumn"] = t["ordenar"][nome]
            cols.append(c)
        modelo["tables"].append({
            "name": t["nome"], "description": t["descricao"], "lineageTag": guid(t["nome"]), "columns": cols,
            "partitions": [{"name": t["nome"], "mode": "import", "source": {
                "type": "m", "expression": m_tabela(t["arquivo"], t["colunas"], t["extras"]).splitlines()}}],
            "annotations": [{"name": "PBI_ResultType", "value": "Table"}]})
    medidas = []
    for nome, expr, fmt, pasta, desc in MEDIDAS:
        m = {"name": nome, "expression": expr.splitlines() if "\n" in expr else expr, "displayFolder": pasta,
             "description": desc, "lineageTag": guid("medida/" + nome)}
        if fmt:
            m["formatString"] = fmt
        medidas.append(m)
    modelo["tables"].append({
        "name": TABELA_MEDIDAS, "lineageTag": guid(TABELA_MEDIDAS),
        "columns": [{"name": "Coluna", "dataType": "string", "isHidden": True, "sourceColumn": "Coluna",
                     "summarizeBy": "none", "lineageTag": guid("medidas/coluna")}],
        "partitions": [{"name": TABELA_MEDIDAS, "mode": "import", "source": {
            "type": "m", "expression": ["let", "    Fonte = #table(type table [Coluna = text], {})", "in", "    Fonte"]}}],
        "measures": medidas})
    with open(caminho, "w", encoding="utf-8") as f:
        json.dump(bim, f, ensure_ascii=False, indent=2)


# ------------------------------------------------------------------------------------------
# Relatório (formato PBIR): duas páginas
# ------------------------------------------------------------------------------------------
ESQUEMA_VISUAL = "https://developer.microsoft.com/json-schemas/fabric/item/report/definition/visualContainer/2.15.0/schema.json"
ESQUEMA_PAGINA = "https://developer.microsoft.com/json-schemas/fabric/item/report/definition/page/2.1.0/schema.json"
AZUL = "#002855"


def lit(v):
    return {"expr": {"Literal": {"Value": v}}}


def cor(hexa):
    return {"solid": {"color": lit(f"'{hexa}'")}}


def cor_medida(medida):
    return {"solid": {"color": {"expr": {"Measure": {"Expression": {"SourceRef": {"Entity": TABELA_MEDIDAS}},
                                                     "Property": medida}}}}}


def moldura(fundo=True, borda=True, titulo=None):
    obj = {
        "background": [{"properties": {"show": lit("true" if fundo else "false"), "color": cor("#FFFFFF"),
                                       "transparency": lit("0D")}}],
        "border": [{"properties": {"show": lit("true" if borda else "false"), "color": cor("#D9DEE7")}}],
        "dropShadow": [{"properties": {"show": lit("false")}}],
        "title": [{"properties": {"show": lit("false")}}],
    }
    if titulo:
        obj["title"] = [{"properties": {"show": lit("true"), "text": lit(f"'{titulo}'"), "fontColor": cor(AZUL),
                                        "fontSize": lit("11D"), "bold": lit("true")}}]
    return obj


def campo_medida(medida, apelido=None):
    p = {"field": {"Measure": {"Expression": {"SourceRef": {"Entity": TABELA_MEDIDAS}}, "Property": medida}},
         "queryRef": f"{TABELA_MEDIDAS}.{medida}", "nativeQueryRef": medida}
    if apelido:
        p["displayName"] = apelido
    return p


def campo_coluna(tabela, coluna, apelido=None):
    p = {"field": {"Column": {"Expression": {"SourceRef": {"Entity": tabela}}, "Property": coluna}},
         "queryRef": f"{tabela}.{coluna}", "nativeQueryRef": coluna}
    if apelido:
        p["displayName"] = apelido
    return p


def container(nome, x, y, w, h, z, visual):
    return {"$schema": ESQUEMA_VISUAL, "name": hexid(nome),
            "position": {"x": x, "y": y, "z": z, "height": h, "width": w, "tabOrder": z}, "visual": visual}


NAVY = "#0B2341"


def faixa_navy(vco):
    """Fundo azul-marinho com cantos arredondados (cabeçalho no padrão do painel do CNJ)."""
    vco["background"] = [{"properties": {"show": lit("true"), "color": cor(NAVY), "transparency": lit("0D")}}]
    vco["border"] = [{"properties": {"show": lit("true"), "color": cor(NAVY), "radius": lit("14D")}}]
    return vco


def texto(nome, x, y, w, h, z, partes, faixa=False):
    runs = [{"value": t, "textStyle": {"fontFamily": "Segoe UI Semibold" if neg else "Segoe UI",
                                       "fontSize": f"{tam}pt", "color": c}} for t, tam, c, neg in partes]
    vco = moldura(False, False)
    if faixa:
        faixa_navy(vco)
    return container(nome, x, y, w, h, z, {
        "visualType": "textbox",
        "objects": {"general": [{"properties": {"paragraphs": [{"textRuns": runs}]}}]},
        "visualContainerObjects": vco, "drillFilterOtherVisuals": True})


def cartao(nome, x, y, w, h, z, medida, rotulo):
    return container(nome, x, y, w, h, z, {
        "visualType": "card",
        "query": {"queryState": {"Values": {"projections": [campo_medida(medida, rotulo)]}}},
        "objects": {
            "labels": [{"properties": {"color": cor(AZUL), "fontSize": lit("20D"),
                                       "fontFamily": lit("'Segoe UI Semibold'")}}],
            "categoryLabels": [{"properties": {"show": lit("true"), "color": cor("#666666"), "fontSize": lit("9D")}}],
            "wordWrap": [{"properties": {"show": lit("true")}}]},
        "visualContainerObjects": moldura(), "drillFilterOtherVisuals": True})


def rotulo_faixa(nome, x, y, w, h, z, medida):
    """Cartão de texto claro sobre a faixa azul-marinho (ex.: data do retrato)."""
    vco = moldura(False, False)
    return container(nome, x, y, w, h, z, {
        "visualType": "card",
        "query": {"queryState": {"Values": {"projections": [campo_medida(medida)]}}},
        "objects": {
            "labels": [{"properties": {"color": cor("#7CC4EC"), "fontSize": lit("12D"),
                                       "fontFamily": lit("'Segoe UI Semibold'")}}],
            "categoryLabels": [{"properties": {"show": lit("false")}}]},
        "visualContainerObjects": vco, "drillFilterOtherVisuals": True})


def estilo_tabela(larguras=None, fundo_por=None):
    obj = {
        "columnHeaders": [{"properties": {"fontColor": cor("#FFFFFF"), "backColor": cor(AZUL),
                                          "wordWrap": lit("true"), "fontSize": lit("9D")}}],
        "values": [{"properties": {"fontColorPrimary": cor("#191919"), "backColorPrimary": cor("#FFFFFF"),
                                   "backColorSecondary": cor("#F7F9FC"), "wordWrap": lit("true"),
                                   "fontSize": lit("9D")}}],
        "total": [{"properties": {"totals": lit("false")}}],
        "grid": [{"properties": {"gridHorizontal": lit("true"), "gridHorizontalColor": cor("#D9DEE7"),
                                 "rowPadding": lit("3D")}}],
    }
    for ref, medida in (fundo_por or []):
        obj["values"].append({"properties": {"backColor": cor_medida(medida)},
                              "selector": {"data": [{"dataViewWildcard": {"matchingOption": 1}}], "metadata": ref}})
    if larguras:
        obj["columnWidth"] = [{"properties": {"value": lit(f"{w}D")}, "selector": {"metadata": ref}}
                              for ref, w in larguras]
    return obj


def tabela(nome, x, y, w, h, z, campos, titulo, larguras=None, fundo_por=None, ordenar=None):
    vis = {"visualType": "tableEx",
           "query": {"queryState": {"Values": {"projections": campos}}},
           "objects": estilo_tabela(larguras, fundo_por),
           "visualContainerObjects": moldura(titulo=titulo), "drillFilterOtherVisuals": True}
    if ordenar:  # a coluna precisa estar na tabela; a ordem vem do sortByColumn do modelo
        tab, col = ordenar
        vis["query"]["sortDefinition"] = {"sort": [{"field": {"Column": {"Expression": {"SourceRef": {"Entity": tab}},
                                                                          "Property": col}},
                                                    "direction": "Ascending"}], "isDefaultSort": True}
    return container(nome, x, y, w, h, z, vis)


def matriz(nome, x, y, w, h, z, componente, linha, titulo):
    sigla, fundo = f"Sigla · {componente}", f"Cor · {componente}"
    ref = f"{TABELA_MEDIDAS}.{sigla}"
    obj = estilo_tabela(fundo_por=[(ref, fundo)])
    obj["values"][0]["properties"]["fontSize"] = lit("10D")
    obj["rowHeaders"] = [{"properties": {"fontSize": lit("9D"), "wordWrap": lit("true")}}]
    obj["subTotals"] = [{"properties": {"rowSubtotals": lit("false"), "columnSubtotals": lit("false")}}]
    obj.pop("total")
    return container(nome, x, y, w, h, z, {
        "visualType": "pivotTable",
        "query": {"queryState": {
            "Rows": {"projections": [campo_coluna("Prêmio CNJ · Matriz", linha)]},
            "Columns": {"projections": [campo_coluna("Prêmio CNJ · Matriz", "Período")]},
            "Values": {"projections": [campo_medida(sigla, "Situação")]}}},
        "objects": obj, "visualContainerObjects": moldura(titulo=titulo), "drillFilterOtherVisuals": True})


RODAPE = ("Fonte: API de dados abertos do CNIEP/CNJ (diária, robô IRASP) e exportações do CNIUPS · Prêmio CNJ de Qualidade, "
          "art. 9º, IX e XXV, a · Cumprimento = (IPr + IFPr/2) ÷ ID, sem arredondamento do percentual · DIGED/SUMAE")


def pagina_visao():
    v = [
        texto("v-titulo", 16, 4, 1248, 48, 1000, [("Prêmio CNJ · Inspeções em estabelecimentos penais e socioeducativos",
                                                   16, "#FFFFFF", True)], faixa=True),
        rotulo_faixa("v-ref", 940, 12, 316, 32, 1500, "Prêmio · Data de referência"),
        cartao("v-cniep", 16, 64, 300, 92, 2000, "Prêmio · Rótulo CNIEP", "CNIEP · art. 9º, XXV, a (mensal)"),
        cartao("v-fech", 332, 64, 300, 92, 3000, "Prêmio · Rótulo CNIUPS fechado", "CNIUPS meio fechado · art. 9º, IX, a"),
        cartao("v-aber", 648, 64, 300, 92, 4000, "Prêmio · Rótulo CNIUPS aberto", "CNIUPS meio aberto · art. 9º, IX, b"),
        cartao("v-crit", 964, 64, 148, 92, 5000, "Prêmio · Alertas críticos", "Alertas críticos"),
        cartao("v-prazo", 1128, 64, 136, 92, 6000, "Prêmio · Próximo prazo", "Próximo prazo"),
        tabela("v-resumo", 16, 172, 1248, 150, 7000, [
            campo_coluna("Prêmio CNJ · Resumo", "Componente", "Item"),
            campo_coluna("Prêmio CNJ · Resumo", "Período"),
            campo_coluna("Prêmio CNJ · Resumo", "Universo"),
            campo_coluna("Prêmio CNJ · Resumo", "ID exigível", "ID (prazo vencido)"),
            campo_coluna("Prêmio CNJ · Resumo", "IPr", "No prazo"),
            campo_coluna("Prêmio CNJ · Resumo", "IFPr", "Fora do prazo"),
            campo_coluna("Prêmio CNJ · Resumo", "Sem inspeção"),
            campo_coluna("Prêmio CNJ · Resumo", "Aguardando envio"),
            campo_coluna("Prêmio CNJ · Resumo", "Cumprimento (%)", "Cumprimento"),
            campo_coluna("Prêmio CNJ · Resumo", "Pontos (situação atual)", "Pontos"),
            campo_coluna("Prêmio CNJ · Resumo", "Pontos máximos", "Máx."),
            campo_coluna("Prêmio CNJ · Resumo", "Regra zero acionada", "Zerado?"),
            campo_coluna("Prêmio CNJ · Resumo", "Próximo prazo"),
        ], "Situação de cada item (somente períodos com prazo vencido entram no ID)",
            ordenar=("Prêmio CNJ · Resumo", "Componente")),
        tabela("v-alertas", 16, 334, 1248, 350, 8000, [
            campo_coluna("Prêmio CNJ · Alertas", "Nível"),
            campo_coluna("Prêmio CNJ · Alertas", "Prazo"),
            campo_coluna("Prêmio CNJ · Alertas", "Componente", "Item"),
            campo_coluna("Prêmio CNJ · Alertas", "Unidade", "Estabelecimento / município"),
            campo_coluna("Prêmio CNJ · Alertas", "Mensagem", "O que fazer"),
        ], "Alertas: lacunas zeram o CNIEP; envios pendentes têm prazo correndo",
            larguras=[("Prêmio CNJ · Alertas.Nível", 70), ("Prêmio CNJ · Alertas.Prazo", 80),
                      ("Prêmio CNJ · Alertas.Componente", 110), ("Prêmio CNJ · Alertas.Unidade", 300),
                      ("Prêmio CNJ · Alertas.Mensagem", 640)],
            fundo_por=[("Prêmio CNJ · Alertas.Nível", "Prêmio · Cor do alerta")],
            ordenar=("Prêmio CNJ · Alertas", "Nível")),
        texto("v-rodape", 16, 694, 1248, 22, 9000, [(RODAPE, 8, "#666666", False)]),
    ]
    return "Prêmio CNJ · Inspeções", 1280, 720, v


def pagina_matriz():
    legenda = "Legenda: ✔ no prazo · ½ fora do prazo (vale metade) · ✖ sem inspeção (no CNIEP zera o item) · ! período encerrado, aguardando envio · … período em curso · · período futuro"
    v = [
        texto("m-titulo", 16, 4, 1248, 42, 1000, [("Prêmio CNJ · Matriz de inspeções por estabelecimento e período", 14, "#FFFFFF", True)],
              faixa=True),
        texto("m-legenda", 16, 48, 1248, 24, 1500, [(legenda, 9, "#333333", False)]),
        matriz("m-cniep", 16, 76, 1248, 300, 2000, "CNIEP", "Unidade",
               "CNIEP · inspeção mensal, envio até o dia 5 do mês seguinte"),
        matriz("m-fech", 16, 388, 700, 300, 3000, "CNIUPS fechado", "Unidade",
               "CNIUPS meio fechado · bimestral, envio até o dia 10"),
        matriz("m-aber", 728, 388, 536, 620, 4000, "CNIUPS aberto", "Município",
               "CNIUPS meio aberto · semestral, por município com programa"),
        texto("m-rodape", 16, 700, 700, 40, 5000, [(RODAPE, 8, "#666666", False)]),
    ]
    return "Prêmio CNJ · Matriz", 1280, 1020, v


def aplicar_relatorio(pasta_relatorio):
    paginas_dir = os.path.join(pasta_relatorio, "definition", "pages")
    if not os.path.isdir(paginas_dir):
        print("Relatório não está no formato PBIR (definition/pages): páginas não criadas. "
              "Monte as páginas à mão com as medidas da pasta '_Medidas Prêmio CNJ'.")
        return
    meta_caminho = os.path.join(paginas_dir, "pages.json")
    meta = json.load(open(meta_caminho, encoding="utf-8"))
    for gerar in (pagina_visao, pagina_matriz):
        titulo, larg, alt, visuais = gerar()
        nome = "ReportSection" + hexid("pagina/" + titulo)
        destino = os.path.join(paginas_dir, nome)
        if os.path.isdir(destino):
            shutil.rmtree(destino)
        os.makedirs(os.path.join(destino, "visuals"))
        pagina = {"$schema": ESQUEMA_PAGINA, "name": nome, "displayName": titulo,
                  "displayOption": "FitToPage" if alt == 720 else "FitToWidth", "height": alt, "width": larg,
                  "objects": {"background": [{"properties": {"color": cor("#F2F5F9"), "transparency": lit("0D")}}]}}
        with open(os.path.join(destino, "page.json"), "w", encoding="utf-8") as f:
            json.dump(pagina, f, ensure_ascii=False, indent=2)
        for vis in visuais:
            pasta_v = os.path.join(destino, "visuals", vis["name"])
            os.makedirs(pasta_v)
            with open(os.path.join(pasta_v, "visual.json"), "w", encoding="utf-8") as f:
                json.dump(vis, f, ensure_ascii=False, indent=2)
        if nome not in meta["pageOrder"]:
            meta["pageOrder"].append(nome)
    with open(meta_caminho, "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=2)


def main(pasta):
    modelos = [d for d in os.listdir(pasta) if d.endswith(".SemanticModel")]
    relatorios = [d for d in os.listdir(pasta) if d.endswith(".Report")]
    if not modelos:
        sys.exit(f"Não achei a pasta *.SemanticModel em {pasta}")
    modelo = os.path.join(pasta, modelos[0])
    if os.path.isdir(os.path.join(modelo, "definition")):
        aplicar_tmdl(os.path.join(modelo, "definition"))
        print("Modelo (TMDL): parâmetro, 3 tabelas e 22 medidas do Prêmio CNJ incluídos.")
    elif os.path.exists(os.path.join(modelo, "model.bim")):
        aplicar_bim(os.path.join(modelo, "model.bim"))
        print("Modelo (model.bim): parâmetro, 3 tabelas e 22 medidas do Prêmio CNJ incluídos.")
    else:
        sys.exit("Modelo sem definition/ nem model.bim.")
    if relatorios:
        aplicar_relatorio(os.path.join(pasta, relatorios[0]))
        print("Relatório: páginas 'Prêmio CNJ · Inspeções' e 'Prêmio CNJ · Matriz' incluídas.")
    print("Abra o .pbip no Power BI Desktop e clique em Atualizar. Na primeira vez, a fonte "
          "https://raw.githubusercontent.com pede credencial: Anônimo, nível de privacidade Público.")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
