"""Coleta a grade pública de oficiais de justiça do Power BI."""
import argparse
import csv
import os
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "rpa-tjac"))
from extrair import URL, collect_grid


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("saida", type=Path)
    parser.add_argument("--chromium")
    args = parser.parse_args()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=args.chromium)
        page = browser.new_page(viewport={"width": 1600, "height": 1000})
        page.set_default_timeout(60000)
        page.goto(URL, wait_until="domcontentloaded")
        page.get_by_role("button", name="Oficiais de Justiça", exact=True).click()
        page.get_by_role("columnheader", name="Positivos", exact=True).wait_for()
        rows = collect_grid(page, page.locator(".interactive-grid"))
        browser.close()
    fd = os.open(args.saida, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8-sig", newline="") as file:
        writer = csv.DictWriter(file, rows[0], delimiter=";")
        writer.writeheader()
        writer.writerows(rows)
    print(f"{len(rows)} registros de oficiais exportados.")


if __name__ == "__main__":
    main()
