"""Rebuild the three-tab booking example using XlsxWriter 3.2.9."""
import csv
from datetime import datetime
from pathlib import Path

import xlsxwriter

folder = Path(__file__).resolve().parents[1] / "examples" / "merge"
with xlsxwriter.Workbook(folder / "studio.xlsx", {"strings_to_urls": False, "strings_to_formulas": False}) as book:
    book.set_properties({"title": "Studio bookings", "author": "RowTrail", "created": datetime(2025, 1, 1)})
    for name, filename, color in [
        ("Base", "base", "#194749"), ("A", "left", "#0B6957"), ("B", "right", "#3158A1"),
    ]:
        sheet = book.add_worksheet(name)
        head = book.add_format({"bold": True, "bg_color": color, "font_color": "#FFFFFF"})
        sheet.set_tab_color(color)
        with (folder / (filename + ".csv")).open(encoding="utf-8", newline="") as source:
            for i, row in enumerate(csv.reader(source)):
                for j, cell in enumerate(row):
                    sheet.write_string(i, j, cell, head if not i else None)
        sheet.set_column(0, 4, 17)
        sheet.freeze_panes(1, 0)
        sheet.autofilter(0, 0, i, 4)
        sheet.set_row(0, 25)
