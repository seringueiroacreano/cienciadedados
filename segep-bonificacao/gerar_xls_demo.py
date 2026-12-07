"""Gera os XLS públicos exclusivamente a partir dos dados fictícios da prévia."""
import json
from pathlib import Path
import sys

base = Path(__file__).resolve().parent
sys.path.insert(0, str(base.parent / "rpa-tjac"))
from gerar_xls import banner, sheet, table, workbook


def main():
    web = base / "web"
    demo = json.loads((web / "demo.json").read_text(encoding="utf-8"))
    output = web / "relatorios"
    output.mkdir(exist_ok=True)
    for name in ("geral", *demo["graus"]):
        selected = (list(demo["graus"].values()) if name == "geral" else [demo["graus"][name]])
        rows = []
        for index, (category, amount) in enumerate(demo["categorias"], start=1):
            count = sum(item[index] for item in selected)
            rows.append((category, count, count * amount, ""))
        units = sum(item[0] for item in selected)
        included = sum(row[1] for row in rows)
        book = workbook()
        tab = sheet(book, "Simulação", (36, 16, 24, 10))
        banner(tab, "SECRETARIA DE GESTÃO DE PESSOAS", "Bonificação do Prêmio TJAC",
               "Demonstração com dados fictícios · " + ("Todos os graus" if name == "geral" else name),
               f"{units} unidades analisadas · {included} na simulação")
        total = sum(row[2] for row in rows)
        table(tab, ("Categoria", "Unidades", "Valor simulado (R$)", ""),
              [*rows, ("Total", included, total, "")], right=(1, 2))
        book.save(str(output / f"segep-{name.lower()}.xls"))


if __name__ == "__main__":
    main()
