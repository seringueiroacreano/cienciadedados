"""Substitui apenas a seção de lotações do snapshot publicado."""
import argparse
import csv
import json
from pathlib import Path
import shutil


def atualizar(coleta, web):
    manifesto = json.loads((coleta / "manifesto.json").read_text(encoding="utf-8"))
    if manifesto["pagina"] != "Lotações":
        raise ValueError("Use uma coleta isolada da lista definitiva.")

    csv_path = coleta / "lotacoes.csv"
    with csv_path.open(encoding="utf-8-sig", newline="") as file:
        reader = csv.reader(file, delimiter=";")
        colunas = next(reader)
        registros = list(reader)
    esperadas = ["Matrícula", "Servidor", "Unidade Judiciária", "Meses de Permanência"]
    if (
        colunas != esperadas or not registros
        or len(registros) != manifesto["linhas_exportadas_por_arquivo"]["lotacoes.csv"]
        or any(len(row) != len(esperadas) or not all(row[:3]) for row in registros)
        or len({tuple(row) for row in registros}) != len(registros)
    ):
        raise ValueError("A lista de lotações tem colunas, registros ou contagem inconsistentes.")

    snapshot_path = web / "dados.json"
    snapshot = json.loads(snapshot_path.read_text(encoding="utf-8"))
    resumo = {
        "total": len(registros),
        "coletado": manifesto["coletado_em_utc"],
        "atualizado": manifesto["atualizacao_informada_em_lotacoes"],
    }
    snapshot["lotacoes"] = {**resumo, "colunas": colunas, "registros": registros}
    snapshot_path.write_text(json.dumps(snapshot, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    (web / "lotacoes-resumo.json").write_text(json.dumps(resumo, ensure_ascii=False) + "\n", encoding="utf-8")
    shutil.copyfile(csv_path, web / "lotacoes.csv")
    print(f"{len(registros)} lotações em {len({row[2] for row in registros})} unidades.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("coleta", type=Path)
    parser.add_argument("--web", type=Path, default=Path(__file__).parent / "web")
    args = parser.parse_args()
    atualizar(args.coleta, args.web)
