"""Aplica ao relatório IRASP (formato PBIR) o visual inspirado no Painel de Resultados do Prêmio CNJ.

Uso: python estilo_cnj.py "C:\\...\\IRASP_TJAC\\IRASP_TJAC.Report"
Feche o Power BI Desktop antes. Rodar de novo não acumula alterações (as trocas são idempotentes).

O que muda:
  * tema: paleta azul-marinho / azul / ciano (Diamante) / dourado (Ouro) / cinza (Prata) / bronze;
  * fundo das páginas cinza-claro; cartões e gráficos brancos com cantos arredondados e borda suave;
  * faixa de cabeçalho azul-marinho com cantos arredondados e subtítulo em ciano;
  * títulos dos visuais em caixa alta, azul, negrito (como "EVOLUÇÃO DO PERCENTUAL..." no painel do CNJ);
  * números dos cartões em azul-marinho negrito; rótulos em cinza;
  * tabelas com cabeçalho azul-marinho, linhas horizontais finas e sem grade vertical.
As cores que dependem de medidas (faixas do IRASP e situação das inspeções) mudam no modelo, não aqui.
"""
import glob
import json
import os
import sys

NAVY = "#0B2341"
AZUL = "#1F6FB5"
CIANO = "#00A3E0"
OURO = "#C9A227"
PRATA = "#8C96A3"
BRONZE = "#A9673A"
FUNDO = "#EEF1F5"
BORDA = "#E3E8EF"
TEXTO = "#1B2B3F"
CINZA = "#5B6B7F"

TROCAS = {  # cor antiga -> cor nova (literais nos visuais)
    "#002855": NAVY, "#C8A951": "#7CC4EC", "#D9DEE7": BORDA, "#F2F5F9": FUNDO, "#F7F9FC": "#F6F8FB",
    "#191919": TEXTO, "#666666": CINZA, "#333333": TEXTO, "#B8C2CF": "#C5CEDA",
    "#257DE0": AZUL, "#F47230": OURO, "#00B894": CIANO,
    "#0AAC23": CIANO, "#FBB315": OURO, "#DC3C3D": BRONZE,
    "#D9F2E3": "#D6EEF9", "#FFF1C2": "#F5EBCB", "#FFD9A8": "#FFE0B2", "#E6ECF5": "#E8EDF3",
    "#EEF2F7": "#F1F4F8", "#FFE6B3": "#F5EBCB",
}

TEMA = {
    "name": "TJAC · IRASP (padrão CNJ)",
    "dataColors": [AZUL, OURO, CIANO, PRATA, BRONZE, "#1BAA6E", NAVY, "#7CC4EC", "#D98C5F", "#4C5B70"],
    "foreground": TEXTO, "foregroundNeutralSecondary": CINZA, "background": "#FFFFFF",
    "backgroundLight": "#F6F8FB", "backgroundNeutral": BORDA, "tableAccent": NAVY,
    "good": "#1BAA6E", "neutral": OURO, "bad": BRONZE, "maximum": NAVY, "center": OURO, "minimum": "#F6F8FB",
    "textClasses": {
        "title": {"fontFace": "Segoe UI Semibold", "fontSize": 11, "color": AZUL},
        "header": {"fontFace": "Segoe UI Semibold", "fontSize": 10, "color": NAVY},
        "label": {"fontFace": "Segoe UI", "fontSize": 9, "color": TEXTO},
        "callout": {"fontFace": "Segoe UI Semibold", "fontSize": 24, "color": NAVY},
    },
    "visualStyles": {
        "*": {"*": {
            "border": [{"show": True, "color": {"solid": {"color": BORDA}}, "radius": 12}],
            "dropShadow": [{"show": False}],
            "background": [{"show": True, "color": {"solid": {"color": "#FFFFFF"}}, "transparency": 0}],
            "title": [{"fontColor": {"solid": {"color": AZUL}}, "fontFamily": "Segoe UI Semibold", "fontSize": 10}],
        }},
        "page": {"*": {"background": [{"color": {"solid": {"color": FUNDO}}, "transparency": 0}]}},
        "slicer": {"*": {
            "header": [{"fontColor": {"solid": {"color": CINZA}}, "fontFamily": "Segoe UI Semibold", "textSize": 8}],
            "items": [{"fontColor": {"solid": {"color": NAVY}}, "textSize": 10}],
        }},
        "tableEx": {"*": {
            "columnHeaders": [{"backColor": {"solid": {"color": NAVY}}, "fontColor": {"solid": {"color": "#FFFFFF"}},
                               "fontFamily": "Segoe UI Semibold"}],
            "grid": [{"gridVertical": False, "gridHorizontal": True, "gridHorizontalColor": {"solid": {"color": BORDA}}}],
        }},
    },
}


def lit(v):
    return {"expr": {"Literal": {"Value": v}}}


def cor(h):
    return {"solid": {"color": lit(f"'{h}'")}}


def trocar_cores(texto):
    for velha, nova in TROCAS.items():
        for v in (velha, velha.lower()):
            texto = texto.replace(f"'{v}'", f"'{nova}'").replace(f'"{v}"', f'"{nova}"')
    return texto


def props(lista):
    if not lista:
        lista.append({"properties": {}})
    return lista[0]["properties"]


def cabecalho(d):
    """Faixa de título no topo (textbox de largura total)."""
    pos = d["position"]
    if not (d["visual"]["visualType"] == "textbox" and pos["y"] <= 10 and pos["width"] >= 1200 and pos["height"] >= 50):
        return False
    pos.update(x=16, y=4, width=1248, height=64)
    vco = d["visual"].setdefault("visualContainerObjects", {})
    p = props(vco.setdefault("background", []))
    p.update(show=lit("true"), color=cor(NAVY), transparency=lit("0D"))
    b = props(vco.setdefault("border", []))
    b.update(show=lit("true"), color=cor(NAVY), radius=lit("14D"))
    paras = d["visual"]["objects"]["general"][0]["properties"].get("paragraphs", [])
    for i, par in enumerate(paras):
        for run in par.get("textRuns", []):
            st = run.setdefault("textStyle", {})
            if i == 0:
                st.update(color="#FFFFFF", fontFamily="Segoe UI Semibold", fontSize="16pt", fontWeight="bold")
            else:
                st.update(color="#7CC4EC", fontFamily="Segoe UI", fontSize="9pt")
    return True


def estilizar(d):
    v = d["visual"]
    tipo = v["visualType"]
    vco = v.setdefault("visualContainerObjects", {})
    obj = v.setdefault("objects", {})
    if cabecalho(d):
        return
    # moldura: cantos arredondados em tudo que tem borda visível
    bl = vco.get("border")
    if bl:
        b = bl[0]["properties"]
        if b.get("show", {}).get("expr", {}).get("Literal", {}).get("Value") == "true":
            b["radius"] = lit("12D")
            b["color"] = cor(BORDA)
    # títulos em caixa alta, azul, negrito
    tl = vco.get("title")
    if tl:
        t = tl[0]["properties"]
        txt = t.get("text", {}).get("expr", {}).get("Literal", {}).get("Value")
        if txt:
            t["text"] = lit(txt.upper())
            t["fontColor"] = cor(AZUL)
            t["fontFamily"] = lit("'Segoe UI Semibold'")
            t["fontSize"] = lit("10D")
    if tipo == "card":
        lab = props(obj.setdefault("labels", []))
        lab["fontFamily"] = lit("'Segoe UI Semibold'")
        cat = props(obj.setdefault("categoryLabels", []))
        cat["color"] = cor(CINZA)
    if tipo == "slicer":
        h = props(obj.setdefault("header", []))
        h.update(fontColor=cor(CINZA), fontFamily=lit("'Segoe UI Semibold'"), textSize=lit("8D"))
        it = props(obj.setdefault("items", []))
        it["fontColor"] = cor(NAVY)
    if tipo in ("tableEx", "pivotTable"):
        g = props(obj.setdefault("grid", []))
        g.update(gridVertical=lit("false"), gridHorizontal=lit("true"), gridHorizontalColor=cor(BORDA))
        ch = props(obj.setdefault("columnHeaders", []))
        ch["fontFamily"] = lit("'Segoe UI Semibold'")
    if tipo in ("clusteredBarChart", "clusteredColumnChart", "lineChart", "barChart", "columnChart"):
        lab = obj.get("labels")
        if lab:
            lab[0]["properties"]["fontFamily"] = lit("'Segoe UI Semibold'")


def main(pasta):
    defin = os.path.join(pasta, "definition")
    # tema
    rr = os.path.join(pasta, "StaticResources", "RegisteredResources")
    temas = glob.glob(os.path.join(rr, "*.json"))
    for t in temas:
        with open(t, "w", encoding="utf-8") as f:
            json.dump(TEMA, f, ensure_ascii=False, indent=2)
    n = 0
    for caminho in glob.glob(os.path.join(defin, "pages", "*", "page.json")):
        with open(caminho, encoding="utf-8") as f:
            texto = trocar_cores(f.read())
        with open(caminho, "w", encoding="utf-8") as f:
            f.write(texto)
    for caminho in glob.glob(os.path.join(defin, "pages", "*", "visuals", "*", "visual.json")):
        with open(caminho, encoding="utf-8") as f:
            d = json.loads(trocar_cores(f.read()))
        estilizar(d)
        with open(caminho, "w", encoding="utf-8") as f:
            json.dump(d, f, ensure_ascii=False, indent=2)
        n += 1
    print(f"Tema atualizado ({len(temas)} arquivo) e {n} visuais estilizados.")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
