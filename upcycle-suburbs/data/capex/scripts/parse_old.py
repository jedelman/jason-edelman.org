"""Parse FY2010-FY2024 Norfolk CIP (Uses of Funds + Five-Year Plan Summary + detail pages).

Usage: python3 -I parse_old.py <year> [<year> ...]
Writes BASE/work/fyYYYY.json with rows and check figures.
"""
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import BASE, RAW, DOCS, AMT, layout_pages, to_num, footer_number  # noqa: E402
import detail  # noqa: E402

import pdfplumber  # noqa: E402

WORK = BASE + "/work"
os.makedirs(WORK, exist_ok=True)

SKIP_RE = re.compile(
    r"(Capital Improvement Plan\s*$|^\s*Capital Improvement Plan|Project Title|Uses of Funds|USES OF FUNDS|"
    r"^\s*(Adopted|Approved)\s*$|^\s*(Adopted|Approved)?\s*FY \d{4}\*?\s*$|intentionally left blank|^\s*\d{1,4}\s*$)",
    re.I)

FUND_BY_SECTION = [
    (re.compile(r"parking", re.I), "parking"),
    (re.compile(r"storm\s*water", re.I), "storm water"),
    (re.compile(r"waste\s*water", re.I), "wastewater"),
    (re.compile(r"water", re.I), "water"),
    (re.compile(r"waste management", re.I), "other (waste management)"),
    (re.compile(r"maritime", re.I), "other (maritime facility)"),
]
# codes defined in the FY2021-FY2024 Reader's Guides: General Fund (CP), Parking Facilities (PF),
# Storm Water Utility (SW), Wastewater Utility (SF), Water Utility (WF), Waste Management (WM)
FUND_CODE = {"CP": "general capital", "PF": "parking", "SW": "storm water", "SF": "wastewater",
             "WF": "water", "WM": "other (waste management)"}


def norm(s):
    return re.sub(r"[^a-z0-9]", "", (s or "").lower())


def find_sections(pages):
    uses_start = five_start = None
    for i, t in enumerate(pages):
        if uses_start is None and re.search(r"CIP\s*-\s*Uses of Funds", t, re.I) and "Subtotal" in t:
            uses_start = i
        elif uses_start is not None and re.search(r"Five\s*-\s*Year Plan Summary", t, re.I) and "Originally" in t:
            five_start = i
            break
    uses = [i for i in range(uses_start, five_start)
            if ("Project Title" in pages[i] or "Subtotal" in pages[i] or re.search(r"^\s*Total ", pages[i], re.M))]
    five = []
    i = five_start
    while i < len(pages) and ("Originally" in pages[i] or "intentionally left blank" in pages[i]):
        if "Originally" in pages[i]:
            five.append(i)
        i += 1
    return uses, five


def parse_uses(pages, idxs, has_fund):
    rows, subtotals, totals, cats = [], [], [], []
    cat = None
    fund_section = "general capital"
    after_general_total = False
    proj_re = re.compile(
        r"^(?P<name>\S.*?)\s+" + (r"(?P<fund>[A-Z]{2})\s+" if has_fund else "") +
        r"(?P<page>\d,\d{3}|\d{1,4}|-)\s+(?P<amt>" + AMT + r")\s*$")
    for pi in idxs:
        for line in pages[pi].splitlines():
            if not line.strip():
                continue
            s = line.strip()
            m = re.match(r"^(Subtotal|Total)\s+(.*?)\s+(" + AMT + r")\s*$", s)
            if m:
                rec = {"label": s[: m.start(3)].strip(), "amount": to_num(m.group(3)), "pdf_page": pi + 1}
                if m.group(1) == "Subtotal":
                    subtotals.append(rec)
                else:
                    totals.append(rec)
                    if re.search(r"General Capital", rec["label"], re.I):
                        after_general_total = True
                continue
            if line[0] != " ":
                m = proj_re.match(line.rstrip())
                if m:
                    fund = None
                    if has_fund:
                        fund = FUND_CODE.get(m.group("fund"), "other (" + m.group("fund") + ")")
                    else:
                        fund = fund_section
                    rows.append({"name": m.group("name").strip(), "page": m.group("page").replace(",", ""),
                                 "amount_tok": m.group("amt"), "amount": to_num(m.group("amt")),
                                 "category": cat, "fund": fund, "pdf_page": pi + 1})
                    continue
            if SKIP_RE.search(line) or s.startswith("*") or s.startswith("The Approved") or s.startswith("The Adopted"):
                continue
            if line[0] != " " and not re.search(r"\d[\d,]{2,}\s*$", s):
                cat = s
                cats.append(s)
                if after_general_total:
                    for rx, f in FUND_BY_SECTION:
                        if rx.search(s):
                            fund_section = f
                            break
                    else:
                        fund_section = "other (" + s + ")"
                continue
            # indented, non-matching line (program names in FY2024, wrapped text): keep for audit
            if rows and line[0] == " ":
                rows[-1].setdefault("extra_lines", []).append(s)
    return rows, subtotals, totals, cats


def parse_five(pages, idxs, has_fund, known_cats):
    out = []
    dash_rows = []
    kc = {norm(c): c for c in known_cats}
    cat = None
    rx = re.compile(r"(?:^|\s)(?:(?P<fund>[A-Z]{2})\s+)?(?P<page>\d,\d{3}|\d{2,4}|-)\s+(?P<a>(?:" + AMT + r"\s+){6}" + AMT + r")\s*$")
    for pi in idxs:
        lines = pages[pi].splitlines()
        for li, line in enumerate(lines):
            s = line.strip()
            if norm(s) in kc:
                cat = kc[norm(s)]
                continue
            if s.startswith("Subtotal") or s.startswith("Total"):
                continue
            m = rx.search(line)
            if not m:
                continue
            toks = m.group("a").split()
            rec = {"page": m.group("page").replace(",", ""), "orig": to_num(toks[0]), "adopted_tok": toks[1],
                   "adopted": to_num(toks[1]), "years": [to_num(t) for t in toks[1:6]],
                   "total_tok": toks[6], "total": to_num(toks[6]), "category": cat,
                   "fund": FUND_CODE.get(m.group("fund")) if m.group("fund") else None,
                   "prefix": line[: m.start()].strip(), "pdf_page": pi + 1}
            if not rec["prefix"]:
                for back in range(li - 1, -1, -1):
                    if lines[back].strip():
                        rec["prefix"] = lines[back].strip()
                        break
            if rec["page"] == "-":
                dash_rows.append(rec)
            else:
                out.append(rec)
    return out, dash_rows


def main(year):
    pdf_name, url = DOCS[year]
    pdf = RAW + "/" + pdf_name
    pages = layout_pages(pdf)
    uses_idx, five_idx = find_sections(pages)
    head = pages[uses_idx[0]]
    has_fund = bool(re.search(r"Project Title\s+Fund\s+Page", head))
    uses, subtotals, totals, cats = parse_uses(pages, uses_idx, has_fund)
    five, five_dash = parse_five(pages, five_idx, has_fund, cats)

    # printed page -> pdf page index, over the CIP section
    lo = uses_idx[0]
    hi = min(len(pages), lo + 260)
    pmap = {}
    for i in range(lo, hi):
        n = footer_number(pages[i])
        if n is not None and n not in pmap:
            pmap[n] = i
    # offset fallback from the Uses page footer
    off = None
    fn = footer_number(pages[uses_idx[0]])
    if fn is not None:
        off = uses_idx[0] - fn

    five_by_page = {}
    for r in five:
        five_by_page.setdefault(r["page"], []).append(r)
    uses_pages = {r["page"] for r in uses}

    rows = []
    issues = []
    with pdfplumber.open(pdf) as doc:
        cache = {}

        def det(i):
            if i not in cache:
                cache[i] = detail.old_detail(doc.pages[i]) if 0 <= i < len(doc.pages) else None
            return cache[i]

        # title index over the CIP section (detail pages follow the summary tables)
        sec_lo = five_idx[-1] + 1
        sec_hi = min(len(doc.pages), sec_lo + 260)
        title_idx = {}
        for i in range(sec_lo, sec_hi):
            d = det(i)
            if d and d["title"] and (d["has_label"] or "Financial Summary" in pages[i]):
                title_idx.setdefault(norm(d["title"]), i)

        def get_detail(page_no, name):
            """Find the detail page: printed page number first, verified by title."""
            key = norm(name)[:25] if name else ""
            cands = []
            if page_no not in (None, "-"):
                p = int(page_no)
                if p in pmap:
                    cands.append(pmap[p])
                if off is not None:
                    cands.append(p + off)
            for i in cands:
                d = det(i)
                if d and d["title"] and (not key or norm(d["title"]).startswith(key) or norm(d["title"])[:25] == key):
                    return d, i + 1, "page"
            if key:
                for t, i in title_idx.items():
                    if t[:25] == key:
                        return det(i), i + 1, "title"
                if len(key) >= 10:
                    for t, i in title_idx.items():
                        if t.startswith(key[:12]):
                            return det(i), i + 1, "title-prefix"
            return None, None, None

        for r in uses:
            f = five_by_page.get(r["page"], [])
            fy5 = f[0]["total"] if f else None
            five_tok = f[0]["total_tok"] if f else None
            if f and f[0]["adopted"] != r["amount"]:
                issues.append(f"{year} adopted mismatch uses vs five-year for p{r['page']} {r['name']}: {r['amount']} vs {f[0]['adopted']}")
            if not f and r["page"] != "-":
                # fallback: a five-year line for this page with fewer than 7 amount columns
                rxp = re.compile(r"(?:^|\s)(?:[A-Z]{2}\s+)?" + re.escape(r["page"]) + r"\s+((?:" + AMT + r"\s+){1,6}" + AMT + r")\s*$")
                for pi in five_idx:
                    for line in pages[pi].splitlines():
                        mm = rxp.search(line)
                        if mm:
                            toks = mm.group(1).split()
                            fy5, five_tok = to_num(toks[-1]), toks[-1]
                            r.setdefault("extra_notes", []).append(
                                "five-year row has blank columns: " + " ".join(toks))
                            break
                    if five_tok:
                        break
                issues.append(f"{year} no standard five-year row for p{r['page']} {r['name']}; fallback total={fy5}")
            d, dpage, how = get_detail(r["page"], r["name"])
            if not d:
                issues.append(f"{year} no detail page found for p{r['page']} {r['name']}")
            elif how != "page":
                issues.append(f"{year} detail page by {how} for p{r['page']} {r['name']} -> '{d['title']}' (pdf {dpage})")
            note = []
            if r["amount_tok"] == "TBD":
                note.append("amount TBD in document")
            if r.get("extra_lines"):
                note.append("program: " + " / ".join(r["extra_lines"]))
            note.extend(r.get("extra_notes", []))
            rows.append({
                "fiscal_year": year, "fund": r["fund"], "category_as_published": r["category"],
                "project_name": r["name"], "approved_amount": r["amount"],
                "five_year_amount": fy5, "five_year_tok": five_tok,
                "location_text": d["location"] if d else "",
                "department": d["department"] if d else "",
                "wards": "", "superwards": "",
                "source_url": url, "source_page": f"pdf p.{r['pdf_page']}",
                "detail_page": f"pdf p.{dpage}" if dpage else "",
                "table": "Uses of Funds", "note": "; ".join(note),
            })
        # projects in the five-year summary but absent from Uses of Funds (zero in adopted year)
        for p, recs in five_by_page.items():
            if p in uses_pages:
                continue
            for f in recs:
                frag = re.sub(r"^\s*([A-Z]{2}\s+)?$", "", f["prefix"] or "")
                d, dpage, how = get_detail(p, frag if len(norm(frag)) >= 8 else None)
                if d and how != "page":
                    issues.append(f"{year} five-year-only detail by {how} for p{p} '{frag}' -> '{d['title']}' (pdf {dpage})")
                if not d:
                    issues.append(f"{year} five-year-only row p{p} '{frag}': no detail page")
                name = d["title"] if d else frag
                # fund: from five-year fund col or category position
                fund = f["fund"]
                if fund is None:
                    fund = "general capital"
                    c = f["category"] or ""
                    for rx, fl in FUND_BY_SECTION:
                        if rx.search(c) and re.search(r"utility|facilit|fund", c, re.I):
                            fund = fl
                            break
                rows.append({
                    "fiscal_year": year, "fund": fund, "category_as_published": f["category"],
                    "project_name": name, "approved_amount": f["adopted"],
                    "five_year_amount": f["total"], "five_year_tok": f["total_tok"],
                    "location_text": d["location"] if d else "",
                    "department": d["department"] if d else "",
                    "wards": "", "superwards": "",
                    "source_url": url, "source_page": f"pdf p.{f['pdf_page']}",
                    "detail_page": f"pdf p.{dpage}" if dpage else "",
                    "table": "Five-Year Plan Summary only",
                    "note": "not in Uses of Funds; name from project detail page title" if d else "not in Uses of Funds",
                })
    res = {"year": year, "url": url, "pdf": pdf_name, "uses_pages": [i + 1 for i in uses_idx],
           "five_pages": [i + 1 for i in five_idx], "has_fund": has_fund,
           "subtotals": subtotals, "totals": totals, "categories": cats,
           "five_dash_rows": five_dash, "issues": issues, "rows": rows,
           "n_uses": len(uses), "n_five": len(five)}
    with open(f"{WORK}/fy{year}.json", "w") as fh:
        json.dump(res, fh, indent=1)
    s_uses = sum(r["amount"] or 0 for r in uses)
    tot = [t for t in totals]
    print(f"FY{year}: uses rows {len(uses)}, five rows {len(five)} (dash {len(five_dash)}), sum uses {s_uses:,}; totals {[(t['label'], t['amount']) for t in tot]}; issues {len(issues)}")
    for x in issues:
        print("   ", x)


if __name__ == "__main__":
    for y in sys.argv[1:]:
        main(int(y))
