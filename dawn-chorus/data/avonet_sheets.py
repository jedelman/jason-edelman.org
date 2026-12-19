# Write each AVONET sheet of the supplementary workbook to a CSV file. Needs openpyxl.
# usage: python3 avonet_sheets.py <AVONET Supplementary dataset 1.xlsx> <out dir>
import sys
import openpyxl, csv
wb = openpyxl.load_workbook(sys.argv[1], read_only=True)
print(wb.sheetnames)
for name in wb.sheetnames:
    if not name.startswith('AVONET') or 'Raw' in name: continue
    ws = wb[name]
    with open(f"{sys.argv[2]}/{name}.csv", 'w', newline='') as f:
        w = csv.writer(f); n = 0
        for row in ws.iter_rows(values_only=True):
            w.writerow(['' if v is None else v for v in row]); n += 1
    print(name, n)
