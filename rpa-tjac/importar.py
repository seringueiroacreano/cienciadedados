"""Converte a saída validada da RPA e, quando configurado, envia ao Supabase."""
import argparse
import csv
from collections import defaultdict
from decimal import Decimal
import json
import os
from pathlib import Path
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
    assignment_summary = (
        {"lotacoes": {"total": total_assignments, "coletado": manifest["coletado_em_utc"]}}
        if isinstance(total_assignments, int) and total_assignments >= 0 else {}
    )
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


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pasta", type=Path)
    parser.add_argument("--json", type=Path)
    parser.add_argument("--supabase", action="store_true")
    args = parser.parse_args()
    payload = load_run(args.pasta)
    if not (args.json or args.supabase):
        parser.error("Informe --json ou --supabase.")
    if args.json:
        args.json.write_text(json.dumps(payload, ensure_ascii=False) + "\n", encoding="utf-8")
    if args.supabase:
        url = os.environ["SUPABASE_URL"].rstrip("/")
        key = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
        if not url.startswith("https://") or not url.endswith(".supabase.co"):
            parser.error("Informe a URL HTTPS do projeto Supabase.")
        request = urllib.request.Request(
            f"{url}/rest/v1/qualidade_tjac_snapshot?on_conflict=id",
            data=json.dumps({"id": "2026", "dados": payload}).encode(),
            headers={
                "apikey": key,
                "Authorization": f"Bearer {key}",
                "Content-Type": "application/json",
                "Prefer": "resolution=merge-duplicates,return=minimal",
            },
            method="POST",
        )
        with urllib.request.urlopen(request, timeout=30) as response:
            print(f"Supabase HTTP {response.status}. {len(payload['registros'])} unidades.")


if __name__ == "__main__":
    main()
