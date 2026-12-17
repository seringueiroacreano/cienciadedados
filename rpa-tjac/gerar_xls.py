"""Gera planilhas BIFF8 (.xls) e o índice de downloads do painel."""
import argparse
from collections import Counter
from datetime import datetime
from itertools import product
from math import ceil
import json
from pathlib import Path
from zoneinfo import ZoneInfo

import xlwt

from importar import load_run

COLUMNS = ("Matrícula", "Servidor", "Unidade Judiciária", "Meses de Permanência")
COLORS = {"teal": (0x12, 0x00, 0x6e, 0x73), "navy": (0x14, 0x0b, 0x25, 0x43),
          "pale": (0x1a, 0xe7, 0xf4, 0xf3), "stripe": (0x1f, 0xf3, 0xf8, 0xf8)}
for name, (index, *_rgb) in COLORS.items():
    xlwt.add_palette_colour("tjac_" + name, index)


def style(size=10, *, bold=False, color="navy", fill=None, align="left", wrap=False):
    content = f"font: name Arial, height {size * 20}, colour tjac_{color}; align: vert center, horiz {align}"
    if bold:
        content = content.replace("; align:", ", bold on; align:")
    if wrap:
        content += ", wrap on"
    if fill:
        content += f"; pattern: pattern solid, fore_colour tjac_{fill}"
    return xlwt.easyxf(content)


LABEL = style(9, bold=True, color="teal")
TITLE = style(19, bold=True, wrap=True)
SUBTITLE = style(10, wrap=True)
METRIC = style(12, bold=True, color="teal", fill="pale", wrap=True)
HEADER = xlwt.easyxf("font: name Arial, height 180, bold on, colour white; "
                    "align: vert center, wrap on; pattern: pattern solid, fore_colour tjac_teal")
CELLS = [[style(9, fill=fill, align=align, wrap=True) for align in ("left", "right")]
         for fill in ("stripe", None)]


def workbook():
    book = xlwt.Workbook()
    for index, red, green, blue in COLORS.values():
        book.set_colour_RGB(index, red, green, blue)
    return book


def sheet(book, name, widths, page_number=1):
    tab = book.add_sheet(name)
    tab.paper_size_code = 9
    tab.portrait = True
    tab.left_margin = tab.right_margin = 17 / 25.4
    tab.top_margin, tab.bottom_margin = 33 / 25.4, 25 / 25.4
    tab.header_margin, tab.footer_margin = 10 / 25.4, 22 / 25.4
    tab.header_str = b""
    tab.footer_str = b"&R&P / &N"
    tab.start_page_number = page_number
    tab.fit_num_pages = True
    tab.fit_width_to_pages = tab.fit_height_to_pages = 1
    tab.print_grid = False
    tab.show_grid = False
    tab.panes_frozen = True
    tab.horz_split_pos = 6
    for index, count in enumerate(widths):
        tab.col(index).width = count * 256
    return tab


def banner(tab, label, title, subtitle, info):
    for row, (value, appearance, height) in enumerate(
        [(label, LABEL, 17), (title, TITLE, 43), (subtitle, SUBTITLE, 26), (info, METRIC, 25)]
    ):
        tab.write_merge(row, row, 0, 3, value, appearance)
        tab.row(row).height_mismatch = True
        tab.row(row).height = height * 20


def table(tab, columns, rows, *, right=()):
    tab.row(5).height_mismatch = True
    tab.row(5).height = 24 * 20
    for col, label in enumerate(columns):
        tab.write(5, col, label, HEADER)
    for row, values in enumerate(rows, start=6):
        for col, value in enumerate(values):
            tab.write(row, col, value, CELLS[(row - 6) % 2][col in right])
        tab.row(row).height_mismatch = True
        lines = max(ceil(len(str(value)) / (tab.col(col).width / 256 * .92))
                    for col, value in enumerate(values))
        tab.row(row).height = max(13, lines * 11 + 3) * 20


def number(value):
    return f"{value:,}".replace(",", ".")


def indicator_book(units, date):
    book = workbook()
    index_pages = 0
    if len(units) > 1:
        tab = sheet(book, "Resumo executivo", (23, 23, 23, 23))
        count = Counter(i["situacao"] for u in units for i in u["indicadores"])
        banner(tab, "RPA DE EXTRAÇÃO DE DADOS", "Metas e indicadores",
               "Prêmio de Qualidade TJAC 2026  ·  Coleta em " + date,
               f"{len(units)} unidades  ·  {number(count.total())} indicadores  ·  {number(count['Deduzido'])} deduzidos")
        awards = Counter(u["classe"] for u in units)
        table(tab, ("Classificação", "Unidades", "", ""), [
            (label, awards[label], "", "") for label in
            ("Excelência", "Diamante", "Ouro", "Prata", "Sem Premiação")
        ], right=(1,))
        tab.write_merge(13, 13, 0, 3, "A pontuação dos indicadores foi conferida com o painel por unidade.", SUBTITLE)
        rows_per_index = 34
        for offset in range(0, len(units), rows_per_index):
            index_pages += 1
            tab = sheet(book, f"Índice {index_pages:02}", (11, 66, 15, 9), index_pages + 1)
            banner(tab, "CONSULTA POR UNIDADE", "Índice de unidades",
                   "Prêmio de Qualidade TJAC 2026  ·  Coleta em " + date,
                   f"{len(units)} unidades")
            table(tab, ("Grau", "Unidade Judiciária", "Aba", ""), [
                (unit["grau"], unit["unidade"], f"{unit['grau']} {index:02}", "")
                for index, unit in enumerate(units[offset:offset + rows_per_index], start=offset + 1)
            ])

    for index, unit in enumerate(units, start=1):
        tab = sheet(book, f"{unit['grau']} {index:02}", (52, 17, 15, 17), index + index_pages + int(len(units) > 1))
        indicators = unit["indicadores"]
        deducted = sum(row["situacao"] == "Deduzido" for row in indicators)
        percent = f"{unit['proporcao'] * 100:.2f}".replace(".", ",") + "%"
        banner(tab, "INDICADORES POR UNIDADE  /  " + unit["grau"],
               unit["unidade"], f"{unit['classe']}  ·  {percent}  ·  Coleta em {date}",
               f"{unit['pontos']:g} pontos  ·  {len(indicators)} indicadores  ·  {deducted} deduzidos")
        table(tab, ("Indicador", "Situação", "Resultado", "Obtidos / possíveis"), [
            (row["nome"], row["situacao"], row["resultado"] or "—",
             f"{row['obtidos']} / {row['possiveis']}" if row["obtidos"] else "—")
            for row in indicators
        ], right=(2, 3))
    return book


def assignment_book(rows, scope, date):
    book = workbook()
    count = 26
    for index in range(0, len(rows), count):
        tab = sheet(book, f"Lotações {index // count + 1:02}", (13, 35, 41, 14), index // count + 1)
        banner(tab, "RPA DE EXTRAÇÃO DE DADOS", "Lotações",
               (scope or "Todas as unidades") + "  ·  Coleta em " + date,
               f"{number(len(rows))} registros  ·  Prêmio de Qualidade TJAC 2026")
        table(tab, COLUMNS, rows[index:index + count], right=(3,))
    return book


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("coleta", type=Path, nargs="?")
    source.add_argument("--snapshot", type=Path)
    parser.add_argument("--destino", type=Path, required=True)
    args = parser.parse_args()

    payload = json.loads(args.snapshot.read_text(encoding="utf-8")) if args.snapshot else load_run(args.coleta)
    units = payload["registros"]
    if not all(u.get("indicadores") for u in units):
        parser.error("A coleta deve incluir os indicadores de todas as unidades.")
    raw = payload["lotacoes"]
    records = raw["registros"]
    dest = args.destino
    dest.mkdir(parents=True, exist_ok=True)

    def date(value):
        return datetime.fromisoformat(value).astimezone(ZoneInfo("America/Rio_Branco")).strftime("%d/%m/%Y")

    exports = {}
    files = {}

    def add(key, cache_key, create):
        if cache_key not in files:
            filename = f"{cache_key[0]}-{len(files) + 1:03}.xls"
            create().save(str(dest / filename))
            files[cache_key] = filename
        exports[json.dumps(key, ensure_ascii=False, separators=(",", ":"))] = files[cache_key]

    degrees = ["", *sorted({u["grau"] for u in units})]
    classes = ["", *sorted({u["classe"] for u in units})]
    collected = date(payload["coletado"])
    for degree, prize in product(degrees, classes):
        indices = tuple(i for i, unit in enumerate(units)
                        if (not degree or unit["grau"] == degree) and (not prize or unit["classe"] == prize))
        if indices:
            add(["metas", degree, "", prize], ("metas", indices),
                lambda: indicator_book([units[i] for i in indices], collected))
    for unit in sorted({u["unidade"] for u in units}):
        matches = [(i, u) for i, u in enumerate(units) if u["unidade"] == unit]
        for degree, prize in product(["", *sorted({u["grau"] for _, u in matches})],
                                     ["", *sorted({u["classe"] for _, u in matches})]):
            indices = tuple(i for i, u in matches if (not degree or u["grau"] == degree)
                            and (not prize or u["classe"] == prize))
            if indices:
                add(["metas", degree, unit, prize], ("metas", indices),
                    lambda: indicator_book([units[i] for i in indices], collected))

    selected = ["", *sorted({row[2] for row in records if row[2]})]
    assignments_date = date(raw["coletado"])
    for unit in selected:
        rows = [row for row in records if not unit or row[2] == unit]
        add(["lotacoes", unit], ("lotacoes", unit), lambda: assignment_book(rows, unit, assignments_date))

    aliases = json.loads((Path(__file__).parent / "web/unidades-lotacoes.json").read_text(encoding="utf-8"))
    names = [aliases.get(row[2], row[2]) for row in records]
    units_by_name = {unit["unidade"]: unit for unit in units}
    for degree, unit, prize in product(degrees, ["", *sorted(set(names) - {""})], classes):
        matched = {
            name for name, row in units_by_name.items()
            if (not degree or row["grau"] == degree) and (not prize or row["classe"] == prize)
        }
        indices = tuple(i for i, name in enumerate(names)
                        if (not unit or name == unit) and (not (degree or prize) or name in matched))
        if indices:
            selected_names = {names[i] for i in indices}
            scope = next(iter(selected_names)) if len(selected_names) == 1 else "Unidades selecionadas"
            legacy = ("lotacoes", unit)
            cache_key = legacy if not (degree or prize) and legacy in files else ("lotacoes", indices)
            add(["lotacoes", degree, unit, prize], cache_key,
                lambda: assignment_book([records[i] for i in indices], scope, assignments_date))

    index = {"coletado": payload["coletado"], "lotacoes_coletado": raw["coletado"], "arquivos": exports}
    (dest / "manifesto.json").write_text(json.dumps(index, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"{len(files)} planilhas XLS para {len(exports)} seleções.")


if __name__ == "__main__":
    main()
