"""Converte a saída validada da RPA e, quando configurado, envia ao Supabase."""
import argparse
import csv
from collections import defaultdict
from datetime import datetime
from decimal import Decimal
import json
import os
from pathlib import Path
from urllib.parse import urlencode, urlsplit
import urllib.request


def load_run(directory):
    manifest = json.loads((directory / "manifesto.json").read_text(encoding="utf-8"))

    def read(filename):
        with (directory / filename).open(encoding="utf-8-sig", newline="") as file:
            return list(csv.DictReader(file, delimiter=";"))

    def key(row):
        return row["Grau"], row["Unidade Judiciária"].casefold()

    table = read("unidades_judiciarias.csv")
    chart = {key(row): row for row in read("classificacao.csv")}
    points = {key(row): row for row in read("pontuacao.csv")}
    if (
        not table or manifest["filtro_unidade"] or
        len(table) != len({key(row) for row in table}) or
        {key(row) for row in table} != chart.keys() or chart.keys() != points.keys()
    ):
        raise ValueError("Use uma coleta integral da RPA, com os três CSVs reconciliados.")
    indicators = defaultdict(list)
    if (directory / "indicadores.csv").is_file():
        from extrair import indicator_key

        seen = set()
        for entry in read("indicadores.csv"):
            unit = key(entry)
            name = entry["Indicador"]
            identity = (*unit, indicator_key(name))
            if identity in seen:
                raise ValueError(f"Indicador duplicado em {unit}: {name}.")
            seen.add(identity)
            indicators[unit].append({
                "nome": name,
                "situacao": entry["Situação"],
                "resultado": entry["Resultado"],
                "obtidos": entry["Pontos obtidos"],
                "possiveis": entry["Pontos possíveis"],
            })
        if indicators.keys() != points.keys():
            raise ValueError("A cobertura dos indicadores diverge das unidades do painel.")
        for unit, entries in indicators.items():
            total = sum(Decimal(entry["obtidos"].replace(",", "."))
                        for entry in entries if entry["obtidos"])
            if total != Decimal(points[unit]["Pontos"]):
                raise ValueError(f"Indicadores com pontos divergentes em {unit}.")

    total_assignments = manifest.get("linhas_exportadas_por_arquivo", {}).get("lotacoes.csv")
    assignment_summary = {}
    if isinstance(total_assignments, int) and total_assignments >= 0:
        assignment_data = {"total": total_assignments, "coletado": manifest["coletado_em_utc"]}
        if (directory / "lotacoes.csv").is_file():
            columns = ["Matrícula", "Servidor", "Unidade Judiciária", "Meses de Permanência"]
            assignments = read("lotacoes.csv")
            if len(assignments) != total_assignments or any(
                set(row) != set(columns) or None in row.values() for row in assignments
            ):
                raise ValueError("A lista de lotações diverge das colunas ou do total do manifesto.")
            assignment_data.update(colunas=columns, registros=[
                [row[column] for column in columns] for row in assignments
            ])
        assignment_summary["lotacoes"] = assignment_data
    return {
        **assignment_summary,
        "fonte": manifest["fonte"],
        "atualizado": manifest.get("atualizacao_informada_pelo_painel"),
        "coletado": manifest["coletado_em_utc"],
        "registros": [
            {
                "grau": row["Grau"],
                "unidade": row["Unidade Judiciária"],
                "classe": chart[key(row)]["Classificação"],
                "proporcao": float(chart[key(row)]["Proporção"] or 0),
                "pontos": float(points[key(row)]["Pontos"] or 0),
                **({"indicadores": indicators[key(row)]} if indicators else {}),
                "metas": {k: v for k, v in row.items() if k not in {
                    "Grau", "Unidade Judiciária", "Sum(Table1.ordem)",
                    "Table1.selo_comp_final", "Pontos Obtidos",
                }},
            }
            for row in table
        ],
    }


def publish_snapshot(payload):
    url = os.environ["SUPABASE_URL"].rstrip("/")
    key = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
    base = urlsplit(url)
    if base.scheme != "https" or not base.hostname or not base.hostname.endswith(".supabase.co") or base.path:
        raise ValueError("Informe a URL HTTPS do projeto Supabase.")
    endpoint = f"{url}/rest/v1/qualidade_tjac_snapshot"
    headers = {"apikey": key, "Content-Type": "application/json"}
    if not key.startswith("sb_secret_"):
        headers["Authorization"] = f"Bearer {key}"

    def request(method, query, data=None):
        req = urllib.request.Request(
            endpoint + "?" + urlencode(query),
            data=json.dumps(data).encode() if data is not None else None,
            headers={**headers, "Prefer": "return=representation"},
            method=method,
        )
        with urllib.request.urlopen(req, timeout=30) as response:
            return json.load(response)

    by_id = {"id": "eq.2026"}
    stored = request("GET", {**by_id, "select": "dados"})
    if not stored:
        request("POST", {}, {"id": "2026", "dados": payload})
    elif stored[0]["dados"] != payload:
        version = stored[0]["dados"].get("coletado")
        if version and datetime.fromisoformat(version) > datetime.fromisoformat(payload["coletado"]):
            raise ValueError("O Supabase já tem uma coleta mais recente.")
        request("PATCH", {**by_id, "dados->>coletado": f"eq.{version}" if version else "is.null"},
                {"dados": payload})
    if request("GET", {**by_id, "select": "dados"}) != [{"dados": payload}]:
        raise RuntimeError("O conteúdo retornado pelo Supabase difere da coleta enviada.")
    print(f"Supabase conferido. {len(payload['registros'])} unidades e "
          f"{payload.get('lotacoes', {}).get('total', 0)} lotações.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("pasta", type=Path, nargs="?")
    source.add_argument("--snapshot", type=Path, help="Snapshot JSON já validado na publicação.")
    parser.add_argument("--json", type=Path)
    parser.add_argument("--supabase", action="store_true")
    args = parser.parse_args()
    payload = (
        json.loads(args.snapshot.read_text(encoding="utf-8"))
        if args.snapshot else load_run(args.pasta)
    )
    if not (args.json or args.supabase):
        parser.error("Informe --json ou --supabase.")
    if args.json:
        args.json.write_text(json.dumps(payload, ensure_ascii=False) + "\n", encoding="utf-8")
    if args.supabase:
        publish_snapshot(payload)


if __name__ == "__main__":
    main()
