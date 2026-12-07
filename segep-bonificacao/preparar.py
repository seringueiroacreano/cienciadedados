"""Prepara uma simulação versionada da bonificação TJAC, sem autorizar pagamentos."""
import argparse
from collections import Counter, defaultdict
import csv
import hashlib
import json
import os
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
URL = "https://nktvgbzwhqslrgoefmxx.supabase.co"
MONTANTES = {"Excelência": 10_000_000, "Diamante": 7_000_000, "Ouro": 5_000_000}


def consultar(url, key, body=None):
    headers = {"apikey": key, "Content-Type": "application/json"}
    if key.count(".") == 2:
        headers["Authorization"] = f"Bearer {key}"
    request = Request(URL + "/rest/v1/" + url, headers=headers,
                      data=json.dumps(body).encode() if body is not None else None)
    try:
        with urlopen(request, timeout=45) as response:
            return json.load(response)
    except HTTPError as error:
        try:
            code = json.load(error).get("code", "")
        except (ValueError, AttributeError):
            code = ""
        safe_code = code if isinstance(code, str) and code.isalnum() and len(code) <= 12 else "sem código"
        raise RuntimeError(f"Supabase recusou {url.split('?')[0]} (HTTP {error.code}, {safe_code}).") from None


def carregar(snapshot, oficiais, aliases):
    resultados = snapshot["registros"]
    unidades = {r["unidade"]: r for r in resultados}
    if len(unidades) != len(resultados) or not unidades:
        raise ValueError("Unidades duplicadas ou ausentes na coleta.")
    lotacoes = snapshot["lotacoes"]
    if len(lotacoes["registros"]) != lotacoes["total"]:
        raise ValueError("Contagem de lotações divergente do snapshot.")
    vinculos = {}
    pendencias = [{"tipo": "enquadramento_normativo",
                   "referencia": "Portaria 5030/2026, arts. 1º e 2º, e Portaria 1961/2026"},
                  {"tipo": "vencedor_oficial_pendente", "referencia": "Oficial de Justiça Mais Eficiente"}]

    for matriz in lotacoes["registros"]:
        row = dict(zip(lotacoes["colunas"], matriz, strict=True))
        matricula = row["Matrícula"].strip()
        origem = row["Unidade Judiciária"].strip()
        unidade = aliases.get(origem, origem)
        if not origem or not matricula:
            raise ValueError("Lotação sem unidade ou matrícula.")
        registro = {"matricula": matricula, "servidor": row["Servidor"], "unidade_origem": origem,
                    "unidade": unidade if unidade in unidades else None,
                    "meses": row["Meses de Permanência"]}
        chave = (origem, matricula)
        if chave in vinculos and vinculos[chave] != registro:
            raise ValueError(f"Vínculo conflitante em {origem}.")
        vinculos[chave] = registro

    agrupados = defaultdict(set)
    sem_correspondencia = set()
    for row in vinculos.values():
        if row["unidade"]:
            agrupados[row["unidade"]].add(row["matricula"])
        else:
            sem_correspondencia.add(row["unidade_origem"])
    for unidade in sorted(sem_correspondencia):
        tipo = "lotacao_compartilhada" if "/" in unidade else "unidade_sem_correspondencia"
        pendencias.append({"tipo": tipo, "referencia": unidade})

    premiadas = defaultdict(list)
    simulacoes, parcelas = [], []
    for unidade, row in sorted(unidades.items()):
        valor = MONTANTES.get(row["classe"], 0)
        pessoas = sorted(agrupados[unidade])
        if not pessoas:
            pendencias.append({"tipo": "unidade_sem_vinculo", "referencia": unidade})
        simulacoes.append({"unidade": unidade, "centavos": valor,
                           "beneficiarios": len(pessoas), "status": "provisoria" if pessoas else "sem_vinculo"})
        if valor and pessoas:
            quociente, resto = divmod(valor, len(pessoas))
            for ordem, matricula in enumerate(pessoas):
                premiadas[matricula].append(unidade)
                parcelas.append({"unidade": unidade, "matricula": matricula,
                                 "centavos": quociente + (ordem < resto)})
    for matricula, nomes in sorted(premiadas.items()):
        if len(nomes) > 1:
            pendencias.append({"tipo": "matricula_em_multiplas_premiadas", "referencia": matricula, "unidades": nomes})

    chaves_oficiais = [(r["Oficial"].strip(), r["Lotação"].strip()) for r in oficiais]
    if not chaves_oficiais or len(set(chaves_oficiais)) != len(chaves_oficiais):
        raise ValueError("Grade de oficiais vazia ou com identificação ambígua.")
    status = Counter(p["tipo"] for p in pendencias)
    return {"edicao": 2026, "fonte": snapshot["fonte"], "coletado": snapshot["coletado"],
            "atualizacao_painel": snapshot.get("atualizado"),
            "resultados": [{k: r[k] for k in ("unidade", "grau", "classe", "pontos")} for r in resultados],
            "vinculos": list(vinculos.values()), "oficiais": oficiais, "simulacoes": simulacoes,
            "parcelas": parcelas, "pendencias": pendencias,
            "resumo": {"unidades": len(unidades), "lotacoes_fonte": lotacoes["total"],
                       "oficiais": len(oficiais), "unidades_premiadas_simuladas": sum(s["centavos"] > 0 for s in simulacoes),
                       "total_unidades_centavos": sum(s["centavos"] for s in simulacoes),
                       "total_rateado_centavos": sum(s["centavos"] for s in parcelas),
                       "pendencias_por_tipo": dict(status)}}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--snapshot", type=Path)
    parser.add_argument("--oficiais", type=Path, required=True)
    parser.add_argument("--saida", type=Path, required=True)
    parser.add_argument("--publicar", action="store_true")
    args = parser.parse_args()
    if args.snapshot:
        snapshot = json.loads(args.snapshot.read_text())
    else:
        config = json.loads((ROOT / "rpa-tjac/web/supabase.json").read_text())
        snapshot = consultar("qualidade_tjac_snapshot?select=dados&id=eq.2026", config["publishableKey"])[0]["dados"]
    with args.oficiais.open(encoding="utf-8-sig", newline="") as file:
        oficiais = list(csv.DictReader(file, delimiter=";"))
    aliases = json.loads((ROOT / "rpa-tjac/web/unidades-lotacoes.json").read_text())
    coleta = carregar(snapshot, oficiais, aliases)
    raw = json.dumps(coleta, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    coleta["id"] = hashlib.sha256(raw.encode()).hexdigest()
    with os.fdopen(os.open(args.saida, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w", encoding="utf-8") as file:
        json.dump(coleta, file, ensure_ascii=False, indent=2)
    if args.publicar:
        result = consultar("rpc/segep_importar_bonificacao", os.environ["SUPABASE_SERVICE_ROLE_KEY"], {"lote": coleta})
        if result != coleta["id"]:
            raise RuntimeError("Supabase não confirmou o identificador da coleta.")
        print(f"Carga confirmada pelo Supabase: {result}.")
    else:
        print(json.dumps(coleta["resumo"], ensure_ascii=False))


if __name__ == "__main__":
    main()
