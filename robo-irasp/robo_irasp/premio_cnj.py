"""Prêmio CNJ de Qualidade: monitoramento das inspeções do CNIEP e do CNIUPS (nível Tribunal).

Regras (Portaria do Prêmio CNJ, edição em config.json > premio_cnj):

CNIEP, art. 9º, XXV, a (Pena Justa), até 30 pontos
    Cumprimento = (IPr + IFPr/2) ÷ ID, inspeções mensais, prazo até o dia 5 do mês seguinte.
    ID = estabelecimentos ativos x meses do período. No máximo uma inspeção por estabelecimento e mês
    (vale a mais favorável). >= 95% = 30; >= 85% = 15. O percentual não é arredondado.
    Critérios aplicados pelo CNJ no recurso do Prêmio 2026 (art. 16, § 6º), reproduzidos aqui:
      * a inspeção vale no ciclo escolhido no lançamento, não pela data da visita;
      * só conta o que foi enviado até a data-limite de extração; depois dela não conta nem
        como fora do prazo;
      * prazo apurado pela data de envio, no horário de Brasília;
      * no Prêmio 2026, um mês sem inspeção em qualquer estabelecimento zerou o item (Anexo I).
        Aqui a regra é configurável ("regra_zero") e fica ligada por precaução.

CNIUPS, art. 9º, IX, até 30 pontos
    a) Meio fechado (20): mesma fórmula, por bimestre, prazo dia 10 do mês seguinte ao bimestre.
       >= 95% = 20; >= 85% = 10.
    b) Meio aberto (10): % de municípios inspecionados em cada semestre (municípios sem programa
       saem do denominador); média dos dois semestres; UF com até 100 municípios:
       >= 50% = 4; >= 70% = 6; >= 90% = 10.
    O CNIUPS exige login e a exportação não traz a data de finalização: a inspeção finalizada
    conta como "no prazo", salvo se marcada como fora do prazo em config.json.
"""
import calendar
import datetime as dt
import glob
import os
import re
import unicodedata
import zipfile
import xml.etree.ElementTree as ET
from zoneinfo import ZoneInfo

from .cniep import ciclo_para_mes

BRASILIA = ZoneInfo("America/Sao_Paulo")

# Situações da matriz (texto exibido no painel)
NO_PRAZO = "No prazo"
FORA_PRAZO = "Fora do prazo"
SEM = "Sem inspeção"
AGUARDANDO = "Aguardando envio"
EM_CURSO = "Período em curso"
FUTURO = "Período futuro"

MESES_ABREV = ["", "jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"]


# ----------------------------------------------------------------------------------------------
# Utilitários
# ----------------------------------------------------------------------------------------------
def normalizar(texto):
    texto = (texto or "").replace("%U2013", "-").replace("–", "-")
    texto = unicodedata.normalize("NFKD", texto)
    texto = "".join(c for c in texto if not unicodedata.combining(c))
    return " ".join(texto.upper().split())


def data(texto):
    return dt.date.fromisoformat(texto)


def proximo_dia_util(d):
    """Sábado ou domingo passam para a segunda-feira (feriados não são tratados)."""
    while d.weekday() >= 5:
        d += dt.timedelta(days=1)
    return d


def prazo_do_periodo(fim_periodo, dia, recesso=True):
    """Prazo = `dia` do mês seguinte ao fim do período, prorrogado para o próximo dia útil.
    Períodos que terminam em dezembro vencem depois do recesso forense (20/1), como o CNJ
    aceitou no Prêmio 2026 (envios de 8/1/2026 contados no prazo)."""
    ano, mes = (fim_periodo.year + 1, 1) if fim_periodo.month == 12 else (fim_periodo.year, fim_periodo.month + 1)
    limite = dt.date(ano, mes, dia)
    if recesso and fim_periodo.month == 12:
        limite = max(limite, dt.date(ano, 1, 20))
    return proximo_dia_util(limite)


def _nominal(fim_periodo, dia):
    ano, mes = (fim_periodo.year + 1, 1) if fim_periodo.month == 12 else (fim_periodo.year, fim_periodo.month + 1)
    return dt.date(ano, mes, dia)


def pontuar_faixas(percentual, faixas):
    """Faixas sem arredondamento do percentual (regra expressa do Anexo)."""
    if percentual is None:
        return None
    for f in faixas:
        if percentual >= f["minimo"]:
            return f["pontos"]
    return 0


def meses(inicio, fim):
    """[(ano, mes)] de 'AAAA-MM' até 'AAAA-MM'."""
    a, m = map(int, inicio.split("-"))
    fa, fm = map(int, fim.split("-"))
    saida = []
    while (a, m) <= (fa, fm):
        saida.append((a, m))
        a, m = (a + 1, 1) if m == 12 else (a, m + 1)
    return saida


def fim_do_mes(ano, mes):
    return dt.date(ano, mes, calendar.monthrange(ano, mes)[1])


def situacao_periodo(inicio, fim, prazo, hoje):
    """Situação de um período sem inspeção registrada."""
    if hoje < inicio:
        return FUTURO
    if hoje <= fim:
        return EM_CURSO
    return AGUARDANDO if hoje <= prazo else SEM


# ----------------------------------------------------------------------------------------------
# Leitura das exportações do CNIUPS (xlsx sem dependências externas, ou CSV)
# ----------------------------------------------------------------------------------------------
_NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}


def ler_xlsx(caminho):
    """Primeira planilha do arquivo como lista de linhas (valores em texto)."""
    with zipfile.ZipFile(caminho) as z:
        compartilhadas = []
        if "xl/sharedStrings.xml" in z.namelist():
            raiz = ET.fromstring(z.read("xl/sharedStrings.xml"))
            for si in raiz.findall("m:si", _NS):
                compartilhadas.append("".join(t.text or "" for t in si.iter(f"{{{_NS['m']}}}t")))
        nome = sorted(n for n in z.namelist() if n.startswith("xl/worksheets/sheet"))[0]
        raiz = ET.fromstring(z.read(nome))
    linhas = []
    for row in raiz.iter(f"{{{_NS['m']}}}row"):
        valores = {}
        for c in row.findall("m:c", _NS):
            col = re.match(r"[A-Z]+", c.get("r")).group()
            idx = 0
            for ch in col:
                idx = idx * 26 + ord(ch) - 64
            v = c.find("m:v", _NS)
            if c.get("t") == "s" and v is not None:
                texto = compartilhadas[int(v.text)]
            elif c.get("t") == "inlineStr":
                texto = "".join(t.text or "" for t in c.iter(f"{{{_NS['m']}}}t"))
            else:
                texto = v.text if v is not None else None
            valores[idx - 1] = texto
        if valores:
            linhas.append([valores.get(i) for i in range(max(valores) + 1)])
    return linhas


def ler_tabela(caminho):
    """Lê xlsx ou csv e devolve lista de dicionários a partir da linha de cabeçalho
    (a primeira que tem uma coluna começando por 'Referência')."""
    if caminho.lower().endswith(".csv"):
        import csv
        with open(caminho, encoding="utf-8-sig", newline="") as f:
            linhas = list(csv.reader(f))
    else:
        linhas = ler_xlsx(caminho)
    for i, linha in enumerate(linhas):
        if any((c or "").startswith("Referência") for c in linha):
            cab = [(c or "").strip() for c in linha]
            return [dict(zip(cab, l)) for l in linhas[i + 1:] if any(l)]
    return []


def referencia_bimestre(texto):
    """'2026 / 5º Bimestre (SETEMBRO / OUTUBRO)' -> (2026, 5)."""
    m = re.match(r"\s*(\d{4})\s*/\s*(\d)\s*º?\s*Bimestre", texto or "", re.I)
    return (int(m.group(1)), int(m.group(2))) if m else None


def referencia_semestre(texto):
    """'2026/1º Semestre (JANEIRO / JUNHO)' -> (2026, 1)."""
    m = re.match(r"\s*(\d{4})\s*/\s*(\d)\s*º?\s*Semestre", texto or "", re.I)
    return (int(m.group(1)), int(m.group(2))) if m else None


def carregar_cniups(pasta):
    """Junta todas as exportações da pasta. Devolve {'fechado': set((unidade, (ano, bim))),
    'aberto': set((municipio, (ano, sem))), 'arquivos': {'fechado': [...], 'aberto': [...]}}."""
    fechado, aberto, arquivos = set(), set(), {"fechado": [], "aberto": []}
    for caminho in sorted(glob.glob(os.path.join(pasta, "*"))):
        if not caminho.lower().endswith((".xlsx", ".csv")):
            continue
        linhas = ler_tabela(caminho)
        if not linhas:
            continue
        for l in linhas:
            situacao = normalizar(l.get("Situação") or l.get("Situação da inspeção"))
            if situacao and situacao != "FINALIZADA":
                continue
            ref = l.get("Referência Última Inspeção") or l.get("Referência última inspeção") or ""
            if l.get("Nome Estabelecimento") and referencia_bimestre(ref):
                fechado.add((normalizar(l["Nome Estabelecimento"]), referencia_bimestre(ref)))
                tipo = "fechado"
            elif l.get("Cidade") and referencia_semestre(ref) and "Secretaria" in l:
                aberto.add((normalizar(l["Cidade"]), referencia_semestre(ref)))
                tipo = "aberto"
            else:
                continue
            nome = os.path.basename(caminho)
            if nome not in arquivos[tipo]:
                arquivos[tipo].append(nome)
    return {"fechado": fechado, "aberto": aberto, "arquivos": arquivos}


# ----------------------------------------------------------------------------------------------
# CNIEP
# ----------------------------------------------------------------------------------------------
def _quando(texto):
    if not texto:
        return None
    return dt.datetime.fromisoformat(texto.replace("Z", "+00:00")).astimezone(BRASILIA)


def calcular_cniep(cfg, brutos, hoje):
    """cfg = premio_cnj.cniep. Devolve (matriz, resumo, alertas)."""
    limite = data(cfg["data_limite"])
    universo = {}
    for e in brutos["estabelecimentos"]:
        naturezas = {n.get("nome") for n in e.get("naturezas") or []}
        if e["seq_estabelecimento"] in cfg.get("fora_do_calculo", []):
            continue
        if naturezas and naturezas <= {"Delegacia"}:
            continue
        if e.get("flg_ativo", "S") != "S":
            continue
        universo[e["seq_estabelecimento"]] = e["dsc_identificacao"]

    # melhor registro por estabelecimento e ciclo
    melhor = {}
    ignoradas_limite = []
    for i in brutos["inspecoes"]:
        if i.get("excluida") or not i.get("status_submissao"):
            continue
        ciclo = ciclo_para_mes(i.get("ciclo"))
        envio = _quando(i.get("data_submissao"))
        if not ciclo or not envio:
            continue
        if envio.date() > limite:
            ignoradas_limite.append((i, ciclo, envio))
            continue
        prazo = prazo_do_periodo(fim_do_mes(*ciclo), cfg["prazo_dia"])
        fora = bool(i.get("fora_do_prazo")) or envio.date() > prazo
        chave = (i["seq_estabelecimento"], ciclo)
        atual = melhor.get(chave)
        if atual is None or (atual["fora"] and not fora):
            melhor[chave] = {"fora": fora, "envio": envio, "id": i.get("id"),
                             "divergente": bool(i.get("fora_do_prazo")) != (envio.date() > prazo),
                             "retificacao": bool(i.get("em_retificacao"))}

    matriz, alertas = [], []
    ipr = ifpr = sem = aguardando = 0
    proximo = None
    for (ano, mes) in meses(cfg["inicio"], cfg["fim"]):
        fim = fim_do_mes(ano, mes)
        prazo = prazo_do_periodo(fim, cfg["prazo_dia"])
        for seq, nome in sorted(universo.items(), key=lambda x: x[1]):
            reg = melhor.get((seq, (ano, mes)))
            if reg:
                sit = FORA_PRAZO if reg["fora"] else NO_PRAZO
            else:
                sit = situacao_periodo(dt.date(ano, mes, 1), fim, prazo, hoje)
            exigivel = hoje > prazo
            if sit == NO_PRAZO and exigivel:
                ipr += 1
            elif sit == FORA_PRAZO and exigivel:
                ifpr += 1
            elif sit == SEM:
                sem += 1
                alertas.append(_alerta("Crítico", "CNIEP", nome,
                                       f"Sem inspeção enviada em {MESES_ABREV[mes]}/{ano}. "
                                       + ("Zera o item (regra do mês sem inspeção)." if cfg.get("regra_zero") else ""),
                                       prazo))
            elif sit == AGUARDANDO:
                aguardando += 1
                proximo = prazo if proximo is None else min(proximo, prazo)
                dias = (prazo - hoje).days
                alertas.append(_alerta("Crítico" if dias <= 3 else "Atenção", "CNIEP", nome,
                                       f"Inspeção de {MESES_ABREV[mes]}/{ano} ainda não enviada. Prazo nominal "
                                       f"{_nominal(fim, cfg['prazo_dia']):%d/%m/%Y}"
                                       + (f" (prorrogação para {prazo:%d/%m/%Y} só se o dia cair em fim de semana ou recesso)"
                                          if prazo != _nominal(fim, cfg['prazo_dia']) else "") + ".", prazo))
            elif sit == EM_CURSO:
                proximo = prazo if proximo is None else min(proximo, prazo)
            if reg and reg["divergente"]:
                alertas.append(_alerta("Atenção", "CNIEP", nome,
                                       f"{MESES_ABREV[mes]}/{ano}: marca 'fora do prazo' do CNIEP difere da data de envio "
                                       f"({reg['envio']:%d/%m/%Y}); conferir feriado ou retificação.", prazo))
            matriz.append(_linha("CNIEP", nome, "", f"{MESES_ABREV[mes]}/{ano}", dt.date(ano, mes, 1), prazo, sit,
                                 reg["envio"].strftime("%Y-%m-%d %H:%M") if reg else "",
                                 reg["id"] if reg else "", hoje, exigivel))
    for i, (ano, mes), envio in ignoradas_limite:
        alertas.append(_alerta("Info", "CNIEP", universo.get(i["seq_estabelecimento"], "?"),
                               f"Inspeção {i.get('id')} de {MESES_ABREV[mes]}/{ano} enviada em {envio:%d/%m/%Y}, depois "
                               f"da data-limite ({limite:%d/%m/%Y}): não conta.", limite))
    resumo = _resumo("CNIEP", cfg, len(universo), ipr, ifpr, sem, aguardando, proximo,
                     "API de dados abertos do CNIEP/CNJ (Geopresídios)")
    return matriz, resumo, alertas


# ----------------------------------------------------------------------------------------------
# CNIUPS
# ----------------------------------------------------------------------------------------------
def bimestres(inicio, fim):
    a, b = map(int, inicio.split("-"))
    fa, fb = map(int, fim.split("-"))
    saida = []
    while (a, b) <= (fa, fb):
        saida.append((a, b))
        a, b = (a + 1, 1) if b == 6 else (a, b + 1)
    return saida


def calcular_cniups_fechado(cfg, dados, hoje):
    universo = cfg["estabelecimentos"]
    chaves = {normalizar(u): u for u in universo}
    fora = {(normalizar(f["unidade"]), tuple(f["periodo"])) for f in cfg.get("fora_do_prazo", [])}
    vistos = {u for u, _ in dados["fechado"]}
    alertas = [_alerta("Atenção", "CNIUPS fechado", u, "Unidade na exportação do CNIUPS e fora de config.json.", None)
               for u in sorted(vistos - set(chaves))]
    matriz = []
    ipr = ifpr = sem = aguardando = 0
    proximo = None
    for (ano, bim) in bimestres(cfg["inicio"], cfg["fim"]):
        ini = dt.date(ano, 2 * bim - 1, 1)
        fim = fim_do_mes(ano, 2 * bim)
        prazo = prazo_do_periodo(fim, cfg["prazo_dia"], recesso=False)
        rotulo = f"{bim}º bim/{ano}"
        for chave, nome in sorted(chaves.items()):
            feito = (chave, (ano, bim)) in dados["fechado"]
            if feito:
                sit = FORA_PRAZO if (chave, (ano, bim)) in fora else NO_PRAZO
            else:
                sit = situacao_periodo(ini, fim, prazo, hoje)
            exigivel = hoje > prazo
            if sit == NO_PRAZO and exigivel:
                ipr += 1
            elif sit == FORA_PRAZO and exigivel:
                ifpr += 1
            elif sit == SEM:
                sem += 1
                alertas.append(_alerta("Crítico", "CNIUPS fechado", nome, f"Sem inspeção finalizada no {rotulo}.", prazo))
            elif sit == AGUARDANDO:
                aguardando += 1
                proximo = prazo if proximo is None else min(proximo, prazo)
            elif sit == EM_CURSO:
                proximo = prazo if proximo is None else min(proximo, prazo)
            matriz.append(_linha("CNIUPS fechado", nome, "", rotulo, ini, prazo, sit, "", "", hoje, exigivel))
    pendentes = sum(1 for l in matriz if l["Situação"] in (AGUARDANDO, EM_CURSO) and l["Prazo"] == (proximo.isoformat() if proximo else ""))
    if pendentes:
        alertas.append(_alerta("Crítico" if (proximo - hoje).days <= 5 else "Atenção", "CNIUPS fechado",
                               f"{pendentes} unidade(s)",
                               f"Inspeções do bimestre pendentes; prazo em {_nominal(proximo - dt.timedelta(days=15), cfg['prazo_dia']):%d/%m/%Y} "
                               f"({(proximo - hoje).days} dias).", proximo))
    resumo = _resumo("CNIUPS fechado", cfg, len(universo), ipr, ifpr, sem, aguardando, proximo,
                     "Exportação do CNIUPS (meio fechado): " + ", ".join(dados["arquivos"]["fechado"]))
    return matriz, resumo, alertas


def calcular_cniups_aberto(cfg, dados, hoje):
    municipios = {normalizar(m): m for m in cfg["municipios_com_programa"]}
    matriz, alertas, percentuais = [], [], []
    feitos_total = devidos = pendentes = 0
    proximo = None
    for ano, sem in [tuple(p) for p in cfg["semestres"]]:
        ini = dt.date(ano, 1 if sem == 1 else 7, 1)
        fim = fim_do_mes(ano, 6 if sem == 1 else 12)
        prazo = prazo_do_periodo(fim, cfg["prazo_dia"], recesso=False)
        rotulo = f"{sem}º sem/{ano}"
        feitos = 0
        for chave, nome in sorted(municipios.items()):
            feito = (chave, (ano, sem)) in dados["aberto"]
            sit = NO_PRAZO if feito else situacao_periodo(ini, fim, prazo, hoje)
            feitos += feito
            if sit == AGUARDANDO:
                pendentes += 1
            if sit in (AGUARDANDO, EM_CURSO):
                proximo = prazo if proximo is None else min(proximo, prazo)
            matriz.append(_linha("CNIUPS aberto", nome, nome, rotulo, ini, prazo, sit, "", "", hoje, hoje > prazo))
        if hoje > prazo:
            percentuais.append(100.0 * feitos / len(municipios))
            feitos_total += feitos
            devidos += len(municipios)
        if hoje <= prazo and feitos < len(municipios) and hoje > ini:
            alertas.append(_alerta("Atenção", "CNIUPS aberto", f"{len(municipios) - feitos} município(s)",
                                   f"Inspeções do {rotulo} pendentes; prazo em {_nominal(fim, cfg['prazo_dia']):%d/%m/%Y} "
                                   f"({(prazo - hoje).days} dias).", prazo))
    media = sum(percentuais) / len(percentuais) if percentuais else None
    return matriz, {
        "Componente": "CNIUPS aberto", "Edição": cfg["edicao"], "Período": cfg["periodo_texto"],
        "Pontos máximos": cfg["pontos_maximos"], "Universo": len(municipios),
        "ID exigível": devidos, "IPr": feitos_total, "IFPr": 0, "Sem inspeção": devidos - feitos_total,
        "Aguardando envio": pendentes,
        "Cumprimento (%)": None if media is None else round(media, 4),
        "Pontos (situação atual)": pontuar_faixas(media, cfg["faixas"]),
        "Regra zero acionada": "Não se aplica",
        "Próximo prazo": proximo.isoformat() if proximo else "",
        "Fonte": "Exportação do CNIUPS (meio aberto): " + ", ".join(dados["arquivos"]["aberto"]),
    }, alertas


# ----------------------------------------------------------------------------------------------
def _alerta(nivel, componente, unidade, mensagem, prazo):
    return {"Nível": nivel, "Componente": componente, "Unidade": unidade, "Mensagem": mensagem,
            "Prazo": prazo.isoformat() if prazo else ""}


def _linha(componente, unidade, municipio, rotulo, inicio, prazo, sit, envio, ident, hoje, conta):
    return {"Componente": componente, "Unidade": unidade, "Município": municipio, "Período": rotulo,
            "Início do período": inicio.isoformat(), "Prazo": prazo.isoformat(), "Situação": sit,
            "Enviada em": envio, "ID da inspeção": ident, "Dias para o prazo": (prazo - hoje).days,
            "Conta no ID": 1 if conta else 0}


def _resumo(componente, cfg, universo, ipr, ifpr, sem, aguardando, proximo, fonte):
    devidas = ipr + ifpr + sem
    pct = 100.0 * (ipr + ifpr / 2) / devidas if devidas else None
    pts = pontuar_faixas(pct, cfg["faixas"])
    zero = bool(cfg.get("regra_zero")) and sem > 0
    return {
        "Componente": componente, "Edição": cfg["edicao"], "Período": cfg["periodo_texto"],
        "Pontos máximos": cfg["pontos_maximos"], "Universo": universo, "ID exigível": devidas,
        "IPr": ipr, "IFPr": ifpr, "Sem inspeção": sem, "Aguardando envio": aguardando,
        "Cumprimento (%)": None if pct is None else round(pct, 4),
        "Pontos (situação atual)": 0 if zero else pts,
        "Regra zero acionada": "Sim" if zero else "Não",
        "Próximo prazo": proximo.isoformat() if proximo else "", "Fonte": fonte,
    }


def calcular(cfg, brutos_cniep, pasta_cniups, hoje):
    """Roda os três componentes. Cada um falha sozinho, sem derrubar os outros."""
    matriz, resumo, alertas, erros = [], [], [], []
    if brutos_cniep:
        m, r, a = calcular_cniep(cfg["cniep"], brutos_cniep, hoje)
        matriz += m; resumo.append(r); alertas += a
    try:
        dados = carregar_cniups(pasta_cniups)
        if not (dados["arquivos"]["fechado"] or dados["arquivos"]["aberto"]):
            raise RuntimeError(f"nenhuma exportação do CNIUPS em {pasta_cniups}")
        m, r, a = calcular_cniups_fechado(cfg["cniups_fechado"], dados, hoje)
        matriz += m; resumo.append(r); alertas += a
        m, r, a = calcular_cniups_aberto(cfg["cniups_aberto"], dados, hoje)
        matriz += m; resumo.append(r); alertas += a
    except Exception as erro:
        erros.append(f"CNIUPS: {erro}")
    for r in resumo:
        r["Data de referência"] = hoje.isoformat()
    ordem = {"Crítico": 0, "Atenção": 1, "Info": 2}
    alertas.sort(key=lambda a: (ordem[a["Nível"]], a["Prazo"] or "9999", a["Componente"], a["Unidade"]))
    return matriz, resumo, alertas, erros
