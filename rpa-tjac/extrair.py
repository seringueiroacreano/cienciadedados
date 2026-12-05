"""Coleta o painel público Prêmio de Qualidade TJAC 2026."""
import argparse
import csv
from datetime import datetime, timezone
import json
from pathlib import Path
import re
import tempfile

from playwright.sync_api import expect, sync_playwright

URL = (
    "https://app.powerbi.com/view?r="
    "eyJrIjoiNTY5ZjEzZTYtZjRkZi00ODg0LWI0NDQtMmFkNDlhNGM5NmM5IiwidCI6"
    "IjQzY2JlMDcwLTQyNmItNDkzYS04NDdmLWM1MTUwMmQ0MzViOSJ9"
)

SNAPSHOT = """g => {
    const cell = e => [
        Number(e.getAttribute('aria-colindex')),
        e.innerText.trim() || e.querySelector('img')?.getAttribute('alt') || '',
        e.getAttribute('data-query-ref')
    ];
    const viewport = g.querySelector('.mid-viewport');
    return {
        headers: [...g.querySelectorAll('.top-viewport [role=columnheader]')].map(cell),
        rows: [...viewport.querySelectorAll('[role=row]')].map(row => [
            Number(row.getAttribute('aria-rowindex')),
            [...row.querySelectorAll('[role=gridcell]')].map(cell)
        ]),
        top: viewport.scrollTop,
        height: viewport.clientHeight,
        bottom: viewport.scrollHeight - viewport.clientHeight,
        columns: Number(g.getAttribute('aria-colcount')),
        row_count: Number(g.getAttribute('aria-rowcount'))
    };
}"""


def collect_grid(page, grid):
    headers = {}
    rows = {}
    while True:
        snapshot = grid.evaluate(SNAPSHOT)
        window = [col for col, _, _ in snapshot["headers"]]
        while True:
            for column, label, field in snapshot["headers"]:
                if field:
                    headers[column] = label or field
            for index, cells in snapshot["rows"]:
                rows.setdefault(index, {}).update(
                    (column, value) for column, value, field in cells if field
                )
            if snapshot["top"] >= snapshot["bottom"] - 1:
                if snapshot["rows"] and snapshot["rows"][-1][0] >= snapshot["row_count"]:
                    break
                page.wait_for_function(
                    """({ viewport, bottom }) =>
                        viewport.scrollHeight - viewport.clientHeight > bottom""",
                    arg={"viewport": grid.locator(".mid-viewport").element_handle(),
                         "bottom": snapshot["bottom"]},
                    timeout=15000,
                )
                snapshot = grid.evaluate(SNAPSHOT)
            target = min(snapshot["bottom"], snapshot["top"] + snapshot["height"] * 0.82)
            grid.locator(".mid-viewport").evaluate("(e,y) => e.scrollTop = y", target)
            page.wait_for_timeout(120)
            next_snapshot = grid.evaluate(SNAPSHOT)
            if next_snapshot["top"] <= snapshot["top"]:
                raise RuntimeError("A rolagem vertical da tabela parou antes do fim.")
            snapshot = next_snapshot
        grid.locator(".mid-viewport").evaluate("e => e.scrollTop = 0")
        grid.hover()
        for _ in range(4):
            page.mouse.wheel(900, 0)
            page.wait_for_timeout(65)
        page.wait_for_timeout(200)
        after = grid.evaluate(SNAPSHOT)
        if [col for col, _, _ in after["headers"]] == window:
            break
    expected_columns = set(range(2, snapshot["columns"] + 1))
    expected_rows = set(range(2, snapshot["row_count"] + 1))
    if headers.keys() != expected_columns or rows.keys() != expected_rows:
        raise RuntimeError(
            f"Tabela incompleta. Colunas ausentes: {sorted(expected_columns - headers.keys())}. "
            f"Linhas ausentes: {sorted(expected_rows - rows.keys())}."
        )
    for index, cells in rows.items():
        missing = expected_columns - cells.keys()
        if missing:
            raise RuntimeError(f"Linha {index} incompleta. Colunas ausentes: {sorted(missing)}.")
    ordered = sorted(headers)
    names = [headers[column] for column in ordered]
    if len(names) != len(set(names)):
        raise RuntimeError("A tabela tem cabeçalhos duplicados.")
    return [
        dict(zip(names, (rows[index][column] for column in ordered)))
        for index in sorted(rows)
    ]


CHARTS = {
    "pontuacao": ("📊 Pontuação por Unidade Judiciária", "Pontos"),
    "classificacao": ("🏅 Classificação por Unidade Judiciária (%)", "Proporção"),
}

CHART_SNAPSHOT = """g => ({
    units: [...g.querySelectorAll('[data-automation-type=axis-tick-text][aria-posinset]')]
        .map(e => [Number(e.getAttribute('aria-posinset')),
                   Number(e.getAttribute('aria-setsize')),
                   e.querySelector('title')?.textContent || e.firstChild.textContent]),
    bars: [...g.querySelectorAll('[data-automation-type=column-chart-rect][aria-posinset]')]
        .map(e => [Number(e.getAttribute('aria-posinset')),
                   e.closest('[role=listbox]')?.getAttribute('aria-label'),
                   e.getAttribute('aria-label')])
})"""


def collect_chart(page, title, column, degree, expected):
    chart = page.get_by_role("group", name=title, exact=True)
    ticks = chart.locator("[data-automation-type=axis-tick-text][aria-posinset]")
    expect(ticks.first).to_have_attribute("aria-setsize", str(expected), timeout=60000)
    rows = {}
    previous_y = None
    while True:
        snapshot = chart.evaluate(CHART_SNAPSHOT)
        values = {}
        for position, series, value in snapshot["bars"]:
            if value not in (None, "null"):
                if not series or position in values:
                    raise RuntimeError(f"Séries inesperadas no visual {title}.")
                values[position] = (series, value)
        for position, total, unit in snapshot["units"]:
            series, value = values.get(position, ("", ""))
            rows[position] = {
                "Grau": degree, "Unidade Judiciária": unit,
                "Classificação": series, column: value,
            }
        if rows.keys() == set(range(1, total + 1)):
            return [rows[position] for position in sorted(rows)]

        track = chart.locator(".brush .overlay").bounding_box()
        thumb = chart.locator(".brush .selection").bounding_box()
        if not track or not thumb:
            raise RuntimeError(f"Não foi possível ler todas as unidades do visual {title}.")
        if thumb["y"] == previous_y:
            missing = sorted(set(range(1, total + 1)) - rows.keys())
            raise RuntimeError(f"Cobertura incompleta no visual {title}. Posições ausentes: {missing}.")
        previous_y = thumb["y"]
        distance = min(thumb["height"] * 0.65, track["y"] + track["height"] - thumb["y"])
        x = thumb["x"] + thumb["width"] / 2
        y = thumb["y"] + thumb["height"] / 2
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x, y + distance, steps=4)
        page.mouse.up()
        page.wait_for_timeout(250)


def open_degrees(page):
    page.get_by_role("combobox", name="Grau", exact=True).click()
    popup = page.locator(".slicer-dropdown-popup:visible").get_by_role("listbox", name="Grau")
    popup.get_by_role("option").first.wait_for()
    return popup


def extract(browser, requested):
    page = browser.new_page(viewport={"width": 1600, "height": 1000})
    page.set_default_timeout(60000)
    rows = []
    counts = {}
    pending = None
    charts = {name: [] for name in CHARTS}
    reference_count = None
    source_version = None
    while pending is None or pending:
        page.goto(URL, wait_until="domcontentloaded")
        heading = page.get_by_role("columnheader", name="Pontos Obtidos", exact=True)
        heading.wait_for()
        version = page.get_by_text(re.compile(r"^Atualizado em:")).first.inner_text().strip()
        if source_version is not None and version != source_version:
            raise RuntimeError("O painel atualizou durante a coleta. Execute novamente.")
        source_version = version
        popup = open_degrees(page)
        if pending is None:
            options = popup.get_by_role("option")
            available = options.all_text_contents()
            available = [degree.strip() for degree in available]
            if len(available) != int(options.first.get_attribute("aria-setsize")):
                raise RuntimeError("O filtro de Grau contém opções fora da área visível.")
            pending = list(dict.fromkeys(requested or available))
            unknown = set(pending) - set(available)
            if unknown:
                raise RuntimeError(f"Grau inválido: {sorted(unknown)}. Opções: {available}.")
        degree = pending.pop(0)
        option = popup.get_by_role("option", name=degree, exact=True)
        grid = page.locator(".interactive-grid")
        original_count = grid.get_attribute("aria-rowcount")
        if reference_count is None:
            reference_count = int(original_count) - 1
        option.click()
        page.get_by_role("combobox", name="Grau", exact=True).click()
        page.wait_for_function(
            """original => {
                const count = document.querySelector('.interactive-grid')?.getAttribute('aria-rowcount');
                return Number(count) > 1 && count !== original;
            }""", arg=original_count
        )
        expected = int(grid.get_attribute("aria-rowcount")) - 1
        for key, (title, column) in CHARTS.items():
            charts[key].extend(collect_chart(page, title, column, degree, expected))
        data = collect_grid(page, grid)
        counts[degree] = len(data)
        rows.extend({"Grau": degree, **row} for row in data)
        print(f"{degree}: {len(data)} linhas lidas", flush=True)
    page.close()
    if not requested and len(rows) != reference_count:
        raise RuntimeError(f"Os graus cobrem {len(rows)} das {reference_count} linhas da tabela geral.")
    return rows, counts, charts, source_version


def extract_assignments(browser):
    page = browser.new_page(viewport={"width": 1600, "height": 1000})
    try:
        page.set_default_timeout(60000)
        page.goto(URL, wait_until="domcontentloaded")
        page.get_by_role("button", name="Lotações", exact=True).click()
        heading = page.get_by_role("columnheader", name="Meses de Permanência", exact=True)
        heading.wait_for()
        source_version = page.get_by_text(re.compile(r"^Atualizado em:")).first.inner_text().strip()
        rows = collect_grid(page, page.locator(".interactive-grid"))
        print(f"Lotações: {len(rows)} linhas lidas", flush=True)
        return rows, source_version
    finally:
        page.close()

def write_run(output, tables, metadata):
    output.mkdir(parents=True, exist_ok=True)
    name = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S.%fZ")
    with tempfile.TemporaryDirectory(dir=output, prefix=".coleta-") as temporary:
        staging = Path(temporary) / name
        staging.mkdir()
        for table, rows in tables.items():
            with (staging / f"{table}.csv").open("w", encoding="utf-8-sig", newline="") as file:
                writer = csv.DictWriter(file, fieldnames=list(rows[0]), delimiter=";")
                writer.writeheader()
                writer.writerows(rows)
        (staging / "manifesto.json").write_text(
            json.dumps(metadata, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
        destination = output / name
        staging.rename(destination)
    return destination


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--saida", type=Path, default=Path("saidas"))
    parser.add_argument("--chromium", help="Caminho para um Chromium já instalado.")
    parser.add_argument("--grau", action="append", help="Grau a coletar. Pode ser repetido.")
    parser.add_argument("--unidade", help="Nome exato da unidade, sem distinção de maiúsculas.")
    parser.add_argument("--visivel", action="store_true", help="Mostra a janela do navegador.")
    parser.add_argument("--somente-lotacoes", action="store_true", help="Exporta apenas a lista de Lotações.")
    args = parser.parse_args()
    if args.somente_lotacoes and (args.grau or args.unidade):
        parser.error("--somente-lotacoes exporta a lista integral e não aceita --grau ou --unidade.")

    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=not args.visivel, executable_path=args.chromium)
        if args.somente_lotacoes:
            rows, counts, charts = [], {}, {}
        else:
            rows, counts, charts, source_version = extract(browser, args.grau)
        assignments, assignments_version = extract_assignments(browser)
        browser.close()
    if args.somente_lotacoes:
        source_version = assignments_version

    wanted = args.unidade.strip().casefold() if args.unidade else None
    if wanted:
        rows = [row for row in rows if row["Unidade Judiciária"].casefold() == wanted]
        if not rows:
            parser.error(f"Unidade não encontrada nos graus selecionados: {args.unidade}")

    tables = {"unidades_judiciarias": rows} if rows else {}
    for name, chart_rows in charts.items():
        selected = [
            row for row in chart_rows
            if not wanted or row["Unidade Judiciária"].casefold() == wanted
        ]
        if selected:
            tables[name] = selected
    for table in tables.values():
        table.sort(key=lambda row: (row["Grau"], row["Unidade Judiciária"].casefold()))
    tables["lotacoes"] = assignments
    destination = write_run(args.saida, tables, {
        "fonte": URL,
        "coletado_em_utc": datetime.now(timezone.utc).isoformat(),
        "pagina": "Lotações" if args.somente_lotacoes else "Unidades Judiciárias",
        "paginas": ["Lotações"] if args.somente_lotacoes else ["Unidades Judiciárias", "Lotações"],
        "atualizacao_informada_em_lotacoes": assignments_version,
        "atualizacao_informada_pelo_painel": source_version,
        "linhas_lidas_por_grau": counts,
        "filtro_unidade": args.unidade,
        "linhas_exportadas_por_arquivo": {f"{name}.csv": len(table) for name, table in tables.items()},
    })
    print(destination)


if __name__ == "__main__":
    main()
