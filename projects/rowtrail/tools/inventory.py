"""Rebuild the two-tab sample with Python 3 and XlsxWriter 3.2.9. No network access."""
import csv
from datetime import datetime
from pathlib import Path

import xlsxwriter

folder = Path(__file__).resolve().parents[1] / "examples"
with xlsxwriter.Workbook(folder / "inventory.xlsx", {"strings_to_urls":False, "strings_to_formulas":False}) as book:
    book.set_properties({"title":"RowTrail · Compare stock", "author":"RowTrail",
                         "created":datetime(2025, 1, 1)})
    header = book.add_format({"bold":True,"bg_color":"#165747","font_color":"#FFFFFF"})
    for name in ["Before","After"]:
        sheet = book.add_worksheet(name)
        sheet.set_tab_color("#195B9C" if name=="Before" else "#008C71")
        with (folder/(name.lower()+".csv")).open(encoding="utf-8",newline="") as src:
            for i,row in enumerate(csv.reader(src)):
                for j,cell in enumerate(row):
                    if i and j==3:
                        sheet.write_number(i,j,int(cell))
                    else:
                        sheet.write_string(i,j,cell,header if not i else None)
        for j,width in enumerate([14,26,18,12,13,17]):
            sheet.set_column(j,j,width)
        sheet.freeze_panes(1,1)
        sheet.autofilter(0,0,i,5)
        sheet.set_row(0,24)
