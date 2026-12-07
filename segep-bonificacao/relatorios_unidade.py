"""Exporta as fichas provisórias por unidade sem publicar dados nominais."""
import argparse
from collections import defaultdict
import csv
from decimal import Decimal
import json
import os
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile
from xml.sax.saxutils import escape

from reportlab.lib.colors import HexColor, white
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent / "rpa-tjac"))
from gerar_xls import banner, sheet, table, workbook

COLUMNS = ("Matrícula", "Servidor", "Situação", "Valor provisório (R$)")


def currency(cents):
    return "R$ " + f"{Decimal(cents) / 100:,.2f}".translate(str.maketrans(",.", ".,"))


def unit_books(name, context, total, rows, demo=False):
    book = workbook()
    row_count = 29
    label = "DEMONSTRAÇÃO COM DADOS FICTÍCIOS" if demo else "CONFERÊNCIA RESTRITA · SEGEP / SEGOV"
    for offset in range(0, max(len(rows), 1), row_count):
        page = offset // row_count + 1
        tab = sheet(book, f"Rateio {page:02}", (17, 42, 23, 23), page)
        banner(tab, label, name, context, f"{len(rows)} vínculos  ·  Total simulado {currency(total)}")
        table(tab, COLUMNS, [(r[0], r[1], r[2], Decimal(r[3]) / 100 if r[3] is not None else "")
                            for r in rows[offset:offset + row_count]], right=(3,))
    return book


def unit_pdf(path, name, context, total, rows):
    doc = SimpleDocTemplate(str(path), pagesize=A4, leftMargin=17*mm, rightMargin=17*mm,
                            topMargin=33*mm, bottomMargin=25*mm, title="Rateio provisório · " + name)
    styles = getSampleStyleSheet()
    styles["Heading1"].textColor = HexColor("#0b2543")
    styles["Heading1"].fontSize = 19
    styles["Heading1"].leading = 23
    widths = [24*mm, 62*mm, 47*mm, 43*mm]
    detail = Table([list(COLUMNS), *[
        [escape(r[0]), Paragraph(escape(r[1]), styles["Normal"]),
         Paragraph(escape(r[2]), styles["Normal"]), currency(r[3]) if r[3] is not None else "—"]
        for r in rows
    ]], colWidths=widths, repeatRows=1)
    detail.setStyle(TableStyle([
        ("BACKGROUND", (0,0), (-1,0), HexColor("#006e73")), ("TEXTCOLOR", (0,0), (-1,0), white),
        ("FONTNAME", (0,0), (-1,0), "Helvetica-Bold"), ("FONTSIZE", (0,0), (-1,-1), 9),
        ("ROWBACKGROUNDS", (0,1), (-1,-1), [HexColor("#f3f8f8"), white]),
        ("ALIGN", (-1,1), (-1,-1), "RIGHT"), ("VALIGN", (0,0), (-1,-1), "TOP"),
    ]))
    def footer(canvas, layout):
        canvas.setFont("Helvetica", 8)
        canvas.setFillColor(HexColor("#465e66"))
        canvas.drawString(17*mm, 26*mm, "Simulação para conferência")
        canvas.drawRightString(193*mm, 26*mm, str(layout.page))
    doc.build([
        Paragraph("CONFERÊNCIA RESTRITA · SEGEP / SEGOV", styles["Normal"]),
        Paragraph(escape(name), styles["Heading1"]),
        Paragraph(escape(context), styles["Normal"]),
        Paragraph(f"{len(rows)} vínculos · Total simulado <b>{currency(total)}</b>", styles["Normal"]),
        Spacer(1, 5*mm), detail,
        Spacer(1, 4*mm), Paragraph("Valores provisórios sujeitos à conferência de elegibilidade e dos vínculos.", styles["Normal"]),
    ], onFirstPage=footer, onLaterPages=footer)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("coleta", type=Path)
    parser.add_argument("saida", type=Path)
    args = parser.parse_args()
    payload = json.loads(args.coleta.read_text(encoding="utf-8"))
    units = {row["unidade"]: row for row in payload["resultados"]}
    people, awards = defaultdict(dict), defaultdict(dict)
    for row in payload["vinculos"]:
        if row["unidade"] is not None:
            people[row["unidade"]][row["matricula"]] = row["servidor"]
    for row in payload["parcelas"]:
        unit, key = row["unidade"], row["matricula"]
        if key in awards[unit] or key not in people[unit]:
            raise ValueError(f"Parcela inválida em {unit}.")
        awards[unit][key] = row["centavos"]
    flagged = {p["referencia"] for p in payload["pendencias"] if p["tipo"] == "matricula_em_multiplas_premiadas"}

    with TemporaryDirectory() as temporary:
        folder = Path(temporary)
        summary = []
        for index, simulation in enumerate(payload["simulacoes"], 1):
            name = simulation["unidade"]
            info = units[name]
            total = simulation["centavos"]
            if sum(awards[name].values()) != (total if people[name] else 0):
                raise ValueError(f"Soma divergente em {name}.")
            if total and people[name] and awards[name].keys() != people[name].keys():
                raise ValueError(f"Cobertura de parcelas divergente em {name}.")
            rows = [
                (key, person, "Vínculo múltiplo" if key in flagged else "Provisório" if key in awards[name] else "Sem parcela",
                 awards[name].get(key))
                for key, person in sorted(people[name].items())
            ]
            context = f"{info['grau']} · {info['classe']} · Simulação provisória"
            stem = f"{index:02}-{info['grau']}"
            dest = folder / stem
            dest.mkdir()
            with (dest / "rateio.csv").open("w", encoding="utf-8-sig", newline="") as file:
                writer = csv.writer(file, delimiter=";")
                writer.writerow(["Unidade", "Grau", "Categoria", *COLUMNS])
                writer.writerows([name, info["grau"], info["classe"], key, person, state,
                                  currency(amount) if amount is not None else ""]
                                 for key, person, state, amount in rows)
            unit_books(name, context, total, rows).save(str(dest / "rateio.xls"))
            unit_pdf(dest / "rateio.pdf", name, context, total, rows)
            summary.append([stem, name, info["grau"], info["classe"], len(rows),
                            currency(total), currency(sum(awards[name].values())), simulation["status"]])
        with (folder / "indice-unidades.csv").open("w", encoding="utf-8-sig", newline="") as file:
            writer = csv.writer(file, delimiter=";")
            writer.writerow(["Pasta", "Unidade", "Grau", "Categoria", "Vínculos",
                             "Total simulado", "Total das parcelas", "Situação"])
            writer.writerows(summary)
        fd = os.open(args.saida, os.O_RDWR | os.O_CREAT | os.O_TRUNC, 0o600)
        with os.fdopen(fd, "w+b") as file, ZipFile(file, "w", compression=ZIP_DEFLATED) as archive:
            for path in sorted(folder.rglob("*")):
                if path.is_file():
                    archive.write(path, path.relative_to(folder))
    print(f"{len(summary)} fichas restritas com rateio conferido.")


if __name__ == "__main__":
    main()
