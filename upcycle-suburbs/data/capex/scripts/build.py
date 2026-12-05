"""Combine per-year JSON into norfolk_cip_projects_by_year.csv and compute total checks."""
import csv
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import BASE, RAW, layout_pages, to_num  # noqa: E402

WORK = BASE + "/work"
COLS = ["fiscal_year", "fund", "category_as_published", "project_name", "approved_amount",
        "five_year_amount", "location_text", "source_url", "source_page",
        "wards", "superwards", "department", "account_or_unit_no", "detail_page", "table", "note"]


def five_year_total_row(year, d):
    """Stated five-year 'Total Capital Improvement' row (last token) from the Five-Year Plan Summary.

    Handles a label wrapped onto two lines, amounts on the line after the label, and (FY2023)
    the last two cells run together in the PDF text layer ('118,165,2001061,203,185').
    """
    pages = layout_pages(RAW + "/" + d["pdf"], d["five_pages"][0], d["five_pages"][-1])
    found = None
    lab = re.compile(r"^(?:Total Capital(?: Improvement)?(?: Plan)?|Improvement(?: Plan)?)\b")
    for t in pages:
        lines = [l.strip() for l in t.splitlines() if l.strip()]
        for i, s in enumerate(lines):
            if not lab.match(s):
                continue
            rest = lab.sub("", s).strip()
            if not re.search(r"\d", rest) and i + 1 < len(lines) and re.match(r"^[\d,\s\-]+$", lines[i + 1]):
                rest = lines[i + 1]
            toks = rest.split()
            if len(toks) < 6:
                continue
            note = ""
            if len(toks) == 6:
                m = re.match(r"^(\d{1,3}(?:,\d{3})+?)(\d{1,4}(?:,\d{3})+)$", toks[-1])
                if m:
                    toks = toks[:-1] + [m.group(1), m.group(2)]
                    note = "last two cells run together in the text layer; split as " + m.group(1) + " | " + m.group(2)
            try:
                vals = [to_num(x) for x in toks]
            except ValueError:
                continue
            found = {"adopted": vals[-6], "five_year": vals[-1], "line": s + (" / " + rest if rest not in s else ""),
                     "year_cols_sum": sum(v or 0 for v in vals[-6:-1]), "note": note}
    return found


def main():
    allrows = []
    checks = []
    for year in range(2010, 2028):
        f = f"{WORK}/fy{year}.json"
        if not os.path.exists(f):
            checks.append({"year": year, "got": False})
            continue
        d = json.load(open(f))
        rows = d["rows"]
        dpages = layout_pages(RAW + "/" + d["pdf"])
        for r in rows:
            acct = ""
            if r.get("detail_page"):
                t = dpages[int(r["detail_page"].split(".")[-1]) - 1]
                if year <= 2024:
                    m = re.search(r"\b(\d{4} \d{2} \d{4})\b", t)
                    acct = ("Account # " + m.group(1)) if m else ""
                else:
                    m = re.search(r"Project Unit #\s*(\d+)", t)
                    acct = ("Project Unit #" + m.group(1)) if m else ""
            r["account_or_unit_no"] = acct
            note = r.get("note", "")
            if r["approved_amount"] is None:
                note = (note + "; " if note else "") + "approved amount shown as TBD"
            allrows.append({**{c: r.get(c, "") for c in COLS}, "note": note})
        s_adopted = sum(r["approved_amount"] or 0 for r in rows)
        s_five = sum(r["five_year_amount"] or 0 for r in rows)
        n_pos = sum(1 for r in rows if (r["approved_amount"] or 0) > 0)
        n_zero = sum(1 for r in rows if r["approved_amount"] == 0)
        n_tbd = sum(1 for r in rows if r["approved_amount"] is None)
        chk = {"year": year, "got": True, "url": d["url"], "pdf": d["pdf"], "rows": len(rows),
               "rows_funded": n_pos, "rows_zero": n_zero, "rows_tbd": n_tbd,
               "sum_adopted": s_adopted, "sum_five": s_five}
        if year <= 2024:
            tot = [t for t in d["totals"] if re.match(r"Total Capital Improvement", t["label"])]
            chk["stated_total"] = tot[-1]["amount"] if tot else None
            chk["stated_total_label"] = tot[-1]["label"] if tot else None
            chk["stated_total_page"] = tot[-1]["pdf_page"] if tot else None
            gen = [t for t in d["totals"] if re.search(r"General Capital", t["label"])]
            chk["stated_general"] = gen[-1]["amount"] if gen else None
            chk["sum_general"] = sum(r["approved_amount"] or 0 for r in rows if r["fund"] == "general capital")
            ft = five_year_total_row(year, d)
            chk["stated_five"] = ft["five_year"] if ft else None
            chk["stated_five_line"] = ft["line"] if ft else None
            chk["stated_five_note"] = ft["note"] if ft else None
            chk["stated_five_year_cols_sum"] = ft["year_cols_sum"] if ft else None
            # subtotal checks
            bad = []
            for st in d["subtotals"]:
                c = st["label"].replace("Subtotal ", "", 1).strip()
                ssum = sum(r["approved_amount"] or 0 for r in rows
                           if (r["category_as_published"] or "").lower() == c.lower()
                           and r["table"] == "Uses of Funds")
                if ssum != (st["amount"] or 0):
                    bad.append(f"{st['label']}: stated {st['amount']:,} vs rows {ssum:,}")
            chk["subtotal_mismatches"] = bad
            chk["n_subtotals"] = len(d["subtotals"])
            chk["issues"] = [x for x in d["issues"] if "detail page by title for" not in x]
            chk["n_title_matched"] = sum(1 for x in d["issues"] if "detail page by title for" in x)
            chk["summary_pages"] = d["uses_pages"] + d["five_pages"]
        else:
            # Fund Summary table on the CIP introduction page
            lines = d["fund_summary_lines"]
            tl = [l for l in lines if l.startswith("Total")]
            toks = re.findall(r"\$[\d,]+", tl[-1]) if tl else []
            chk["stated_total"] = to_num(toks[0]) if toks else None
            chk["stated_five"] = to_num(toks[-1]) if toks else None
            chk["stated_total_label"] = "Fund Summary 'Total' (adopted year)"
            chk["stated_total_page"] = lines[0] if lines else None
            chk["fund_summary_lines"] = lines
            chk["issues"] = d["issues"]
            chk["summary_pages"] = d["summary_pages"]
        chk["diff_total"] = (s_adopted - chk["stated_total"]) if chk.get("stated_total") is not None else None
        chk["diff_five"] = (s_five - chk["stated_five"]) if chk.get("stated_five") is not None else None
        checks.append(chk)

    with open(BASE + "/norfolk_cip_projects_by_year.csv", "w", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=COLS)
        w.writeheader()
        for r in allrows:
            w.writerow(r)
    with open(WORK + "/checks.json", "w") as fh:
        json.dump(checks, fh, indent=1)
    for c in checks:
        if not c.get("got"):
            print(c["year"], "NOT FOUND")
            continue
        print(f"FY{c['year']}: rows {c['rows']} (funded {c['rows_funded']}, zero {c['rows_zero']}, TBD {c['rows_tbd']}); "
              f"adopted sum {c['sum_adopted']:,} vs stated {c.get('stated_total') or 0:,} diff {c['diff_total']}; "
              f"five-yr sum {c['sum_five']:,} vs stated {c.get('stated_five') or 0:,} diff {c['diff_five']}; "
              f"subtotal mismatches {len(c.get('subtotal_mismatches', []))}")
        for x in c.get("subtotal_mismatches", []):
            print("    ", x)
    print("total rows", len(allrows))


if __name__ == "__main__":
    main()
