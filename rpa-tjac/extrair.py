"""Coleta o painel público Prêmio de Qualidade TJAC 2026."""
import argparse
import csv
from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation
import json
from pathlib import Path
import re
import tempfile
from unicodedata import normalize

from playwright.sync_api import TimeoutError as PlaywrightTimeoutError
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


BAR_SELECTOR = "[data-automation-type=column-chart-rect]"


def indicator_key(name):
    normalized = " ".join(normalize("NFKC", name).casefold().split())
    return re.sub(r"\s*[-‐‑‒–—−]\s*", "-", normalized)


def deduplicate_indicators(rows):
    unique = {}
    for row in rows:
        name = row["Indicador"]
        key = indicator_key(name)
        previous = unique.get(key)
        if previous is None:
            unique[key] = row
            continue
        fields = ("Situação", "Resultado", "Pontos obtidos", "Pontos possíveis")
        if any(row[field] != previous[field] for field in fields):
            raise ValueError(f"Registros conflitantes para o indicador {name!r}.")
    return list(unique.values())


def points_total(rows):
    return sum(Decimal(row["Pontos obtidos"].replace(",", "."))
               for row in rows if row["Pontos obtidos"])


def reconcile_scores(degree, grid_rows, score_rows, indicators):
    unit_field = "Unidade Judiciária"
    grid_scores = {row[unit_field]: row["Pontos Obtidos"] for row in grid_rows}
    chart_scores = {row[unit_field]: row["Pontos"] for row in score_rows}
    if len(grid_rows) != len(grid_scores) or len(score_rows) != len(chart_scores):
        raise RuntimeError(f"Unidade duplicada na tabela ou no gráfico do grau {degree}.")
    if grid_scores.keys() != chart_scores.keys() or chart_scores.keys() != indicators.keys():
        missing = sorted(grid_scores.keys() - indicators.keys())
        raise RuntimeError(f"A cobertura da tabela, do gráfico e dos tooltips diverge em {degree}. "
                           f"Unidades sem tooltip: {missing}.")

    for unit, grid_value in grid_scores.items():
        earned = points_total(indicators[unit])
        chart_value = chart_scores[unit]
        try:
            chart_points = Decimal(chart_value)
            # A grade pode exibir separadores de agrupamento, ao contrário do valor bruto no gráfico.
            shown = grid_value.strip().replace("\u00a0", "").replace("\u202f", "").replace(" ", "")
            grid_candidates = set()
            for pattern, value in (
                (r"\d+(?:[.,]\d+)?", shown.replace(",", ".")),
                (r"\d{1,3}(?:,\d{3})+(?:\.\d+)?", shown.replace(",", "")),
                (r"\d{1,3}(?:\.\d{3})+(?:,\d+)?", shown.replace(".", "").replace(",", ".")),
            ):
                if re.fullmatch(pattern, shown):
                    grid_candidates.add(Decimal(value))
        except InvalidOperation as exc:
            raise RuntimeError(f"Pontuação ilegível para {degree} – {unit}.") from exc
        if earned != chart_points or chart_points not in grid_candidates:
            raise RuntimeError(f"Pontuação divergente para {degree} – {unit}: "
                               f"indicadores {earned}, gráfico {chart_value}, tabela {grid_value}.")


def parse_indicators(text, degree, unit):
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    results_start = lines.index("● INDICADORES COM RESULTADO")
    deductions_start = lines.index("● INDICADORES DEDUZIDOS")
    total_match = re.fullmatch(r"Total de indicadores:\s*(\d+)", lines[-1])
    if not total_match:
        raise ValueError("Total de indicadores ausente no tooltip.")

    # O Power BI exibe o contador vazio quando a categoria não tem linhas.
    result_label = lines[results_start + 1]
    deduction_label = lines[deductions_start + 1]
    result_count = 0 if result_label == "Resultados apurados e pontuação alcançada" else int(result_label)
    deduction_count = 0 if deduction_label == "Indicadores não considerados na apuração" else int(deduction_label)
    result_lines = []
    if result_count:
        header_end = lines.index("PONTOS", results_start, deductions_start)
        result_lines = lines[header_end + 1:deductions_start]
    deduction_lines = lines[deductions_start + 3:-1] if deduction_count else []
    if (len(result_lines) != result_count * 3 or len(deduction_lines) != deduction_count
            or result_count + deduction_count != int(total_match[1])):
        raise ValueError("A contagem exibida no tooltip não corresponde aos indicadores lidos.")

    def record(name, status, result="", earned="", possible=""):
        return {
            "Grau": degree, "Unidade Judiciária": unit, "Indicador": name,
            "Situação": status, "Resultado": result,
            "Pontos obtidos": earned, "Pontos possíveis": possible,
        }

    rows = []
    for name, result, points in zip(result_lines[::3], result_lines[1::3], result_lines[2::3]):
        match = re.fullmatch(r"(\d+(?:[,.]\d+)?)\s*/\s*(\d+(?:[,.]\d+)?)", points)
        if not match:
            raise ValueError(f"Pontuação inesperada para {name}: {points}.")
        rows.append(record(name, "Com resultado", result, *match.groups()))
    rows.extend(record(name, "Deduzido") for name in deduction_lines)
    return deduplicate_indicators(rows)


def read_indicator_tooltip(page, chart, position, degree, unit, points):
    tooltip = page.locator(".tooltip-container canvas-tooltip")
    iframe = tooltip.locator("iframe").content_frame
    title = iframe.get_by_text("ACOMPANHAMENTO DOS INDICADORES", exact=True)
    target = chart.locator(
        f'{BAR_SELECTOR}[aria-posinset="{position}"][aria-label]:not([aria-label="null"]):not([width="0"])'
    )
    for _ in range(2):
        try:
            page.mouse.move(0, 0)
            tooltip.wait_for(state="hidden", timeout=5000)
            target.hover(timeout=8000)
            title.wait_for(timeout=12000)
            rows = parse_indicators(iframe.locator("body").inner_text(), degree, unit)
            earned = points_total(rows)
            if earned != Decimal(points):
                raise ValueError(f"Total do tooltip {earned:g} diverge da pontuação do gráfico {points}.")
            page.mouse.move(0, 0)
            tooltip.wait_for(state="hidden", timeout=5000)
            return rows
        except (PlaywrightTimeoutError, ValueError, InvalidOperation) as error:
            last_error = error
    raise RuntimeError(f"Tooltip não validado para {degree} – {unit}: {last_error}") from last_error


def collect_chart(page, title, column, degree, expected, indicators=None):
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
            if indicators is not None and unit not in indicators and value:
                indicators[unit] = read_indicator_tooltip(page, chart, position, degree, unit, value)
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
    indicators = []
    reference_count = None
    source_version = None
    while pending is None or pending:
        page.goto(URL, wait_until="domcontentloaded")
        heading = page.get_by_role("columnheader", name="Pontos Obtidos", exact=True)
        heading.wait_for()
        version = page.get_by_text(re.compile(r"^Atualizado em:")).first.inner_text().strip()
        if source_version is not None and version != source_version:
            raise RuntimeError("O painel atualizou durante a coleta. Execute novamente.")
        if source_version is None:
            print(version, flush=True)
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
        unit_indicators = {}
        degree_charts = {
            key: collect_chart(page, title, column, degree, expected,
                               unit_indicators if key == "pontuacao" else None)
            for key, (title, column) in CHARTS.items()
        }
        data = collect_grid(page, grid)
        reconcile_scores(degree, data, degree_charts["pontuacao"], unit_indicators)
        for key, chart_rows in degree_charts.items():
            charts[key].extend(chart_rows)
        indicators.extend(row for records in unit_indicators.values() for row in records)
        counts[degree] = len(data)
        rows.extend({"Grau": degree, **row} for row in data)
        print(f"{degree}: {len(data)} unidades reconciliadas; {sum(map(len, unit_indicators.values()))} indicadores únicos", flush=True)
    page.close()
    if not requested and len(rows) != reference_count:
        raise RuntimeError(f"Os graus cobrem {len(rows)} das {reference_count} linhas da tabela geral.")
    return rows, counts, charts, indicators, source_version


def extract_assignments(browser):
    page = browser.new_page(viewport={"width": 1600, "height": 1000})
    try:
        page.set_default_timeout(60000)
        page.goto(URL, wait_until="domcontentloaded")
        page.get_by_role("button", name="Lotações (Definitivo)", exact=True).click()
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
            rows, counts, charts, indicators = [], {}, {}, []
        else:
            rows, counts, charts, indicators, source_version = extract(browser, args.grau)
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
    if indicators:
        charts["indicadores"] = indicators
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
