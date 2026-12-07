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
    from relatorios_unidade import unit_books

    units = []
    for grade, (unit_count, *prizes) in demo["graus"].items():
        allocations = [(category, amount) for (category, amount), count in zip(demo["categorias"], prizes)
                       for _ in range(count)]
        allocations.extend([("Sem premiação", 0)] * (unit_count - len(allocations)))
        kind = {"G1": "Unidade", "G2": "Gabinete", "JE": "Juizado", "TR": "Turma"}[grade]
        for i, (category, amount) in enumerate(allocations, start=1):
            code = f"{grade.lower()}-{i:02}"
            name = f"{kind} demonstrativa {i}" if kind in ("Unidade", "Turma") else f"{kind} demonstrativo {i}"
            people = i + 2
            total = amount * 100
            share, remaining = divmod(total, people)
            rows = [(f"DEMO-{grade}-{i:02}-{j + 1:02}", f"Servidor fictício {j + 1:02}",
                     "Provisório" if total else "Sem parcela",
                     share + (j < remaining) if total else None) for j in range(people)]
            units.append({"id": code, "nome": name, "grau": grade, "categoria": category,
                          "centavos": total, "servidores": rows})
            unit_books(name, f"{grade} · {category}", total, rows, demo=True).save(
                str(output / f"rateio-{code}.xls"))
    (web / "unidades-demo.json").write_text(json.dumps(units, ensure_ascii=False, indent=2) + "\n",
                                            encoding="utf-8")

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
