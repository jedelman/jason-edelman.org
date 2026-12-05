"""Parse FY2025-FY2027 Norfolk CIP (Capital Improvement Plan Summary + detail pages).

Usage: python3 -I parse_new.py <year> [<year> ...]
"""
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import BASE, RAW, DOCS, to_num  # noqa: E402
import detail  # noqa: E402
import glyphs  # noqa: E402

import pdfplumber  # noqa: E402

WORK = BASE + "/work"
os.makedirs(WORK, exist_ok=True)

D = r"(?:\$[\d,]+|-|\$-|\$ -)"
ROW = re.compile(r"^(?P<name>.+?)\s*(?P<atd>" + D + r")\s+(?P<y>(?:" + D + r"\s+){5})(?P<tot>" + D + r")$")


def norm(s):
    return re.sub(r"[^a-z0-9]", "", (s or "").lower())


def fund_for(cat):
    c = (cat or "").lower()
    if "parking" in c:
        return "parking"
    if "storm water" in c:
        return "storm water"
    if "wastewater" in c:
        return "wastewater"
    if "water" in c and "utilities" in c:
        return "water"
    return "general capital"


def page_text(doc, i, year):
    if year == 2025:
        return glyphs.fix_page_text(doc.pages[i])
    return detail.fix_cids(doc.pages[i].extract_text() or "")


def main(year):
    pdf_name, url = DOCS[year]
    rows, issues, cats = [], [], []
    with pdfplumber.open(RAW + "/" + pdf_name) as doc:
        texts = [page_text(doc, i, year) for i in range(len(doc.pages))]
        summ = [i for i, t in enumerate(texts)
                if re.search(r"Capital Improvement Plan Summary", t.splitlines()[0] if t.strip() else "")
                and "$" in t and "Fund Summary" not in t]
        cat = None
        pending = []
        for i in summ:
            for line in texts[i].splitlines():
                s = line.strip()
                if not s:
                    continue
                if re.match(r"^(FY 20\d\d.*Summary|Planned|Appropriations|to Date|Adopted|Capital Improvement Plan Summary - \d+|\d+ - Capital Improvement Plan Summary)", s):
                    continue
                if re.match(r"^(Appropriations|Planned|Adopted|Five-Year|to Date)\b", s):
                    continue
                m = ROW.match(s)
                if m:
                    name = m.group("name").strip()
                    if pending:
                        issues.append(f"{year} name continuation joined: {pending} + {name}")
                        name = " ".join(pending + [name])
                        pending = []
                    ys = m.group("y").split()
                    rows.append({"name": name, "category": cat, "atd": m.group("atd"),
                                 "adopted": to_num(ys[0].replace("$", "")),
                                 "years": [to_num(x.replace("$", "")) for x in ys],
                                 "total": to_num(m.group("tot").replace("$", "")),
                                 "pdf_page": i + 1})
                    continue
                if "$" in s:
                    issues.append(f"{year} unparsed amount line p{i+1}: {s}")
                    continue
                if re.match(r"^(Total|Grand Total)", s):
                    continue
                cat = s
                cats.append(s)
        # detail pages
        dets = {}
        for i, t in enumerate(texts):
            if i in summ:
                continue
            first = t.strip().splitlines()[0] if t.strip() else ""
            if re.match(r"FY 20\d\d.*(CIP Adopted Projects|Adopted Capital Improvement Plan)$", first):
                if year == 2025:
                    d = detail.new_detail(doc.pages[i], glyphfix=lambda p, t=t: t)
                else:
                    d = detail.new_detail(doc.pages[i])
                if d and d["title"]:
                    d["pdf_page"] = i + 1
                    dets.setdefault(norm(d["title"]), d)
        # fund summary table (intro): capture lines for audit
        fund_lines = []
        for i, t in enumerate(texts[:20]):
            if "Fund Summary" in t:
                grab = False
                for line in t.splitlines():
                    if "Fund Summary" in line:
                        grab = True
                        continue
                    if grab:
                        if re.match(r"^\s*(Guiding|Introduction|CIP|The )", line):
                            break
                        fund_lines.append(line.strip())
                fund_lines.insert(0, f"(pdf p.{i+1})")
                break

    used = set()
    out = []
    for r in rows:
        k = norm(r["name"])
        d = dets.get(k)
        if d is None:
            for kk, dd in dets.items():
                if kk[:20] == k[:20] and kk not in used:
                    d = dd
                    issues.append(f"{year} detail matched by prefix: '{r['name']}' -> '{dd['title']}'")
                    break
        if d is None:
            issues.append(f"{year} no detail page for '{r['name']}'")
        else:
            used.add(norm(d["title"]))
        out.append({
            "fiscal_year": year, "fund": fund_for(r["category"]), "category_as_published": r["category"],
            "project_name": r["name"], "approved_amount": r["adopted"], "five_year_amount": r["total"],
            "five_year_tok": r["total"],
            "location_text": d["location"] if d else "", "department": d["department"] if d else "",
            "wards": d["wards"] if d else "", "superwards": d["superwards"] if d else "",
            "source_url": url, "source_page": f"pdf p.{r['pdf_page']}",
            "detail_page": f"pdf p.{d['pdf_page']}" if d else "",
            "table": "Capital Improvement Plan Summary",
            "note": ("appropriations to date: " + r["atd"]) if r["atd"] not in ("-", "$-") else "",
        })
    unused = [d["title"] for k, d in dets.items() if k not in used]
    res = {"year": year, "url": url, "pdf": pdf_name, "summary_pages": [i + 1 for i in summ],
           "categories": cats, "issues": issues, "rows": out, "fund_summary_lines": fund_lines,
           "unmatched_detail_pages": unused}
    with open(f"{WORK}/fy{year}.json", "w") as fh:
        json.dump(res, fh, indent=1)
    tot = sum(r["approved_amount"] or 0 for r in out)
    t5 = sum(r["five_year_amount"] or 0 for r in out)
    print(f"FY{year}: summary pages {res['summary_pages']}, rows {len(out)}, details {len(dets)}, sum adopted {tot:,}, sum five-year {t5:,}")
    byf = {}
    for r in out:
        byf.setdefault(r["fund"], [0, 0])
        byf[r["fund"]][0] += r["approved_amount"] or 0
        byf[r["fund"]][1] += r["five_year_amount"] or 0
    print("   by fund:", {k: (f"{v[0]:,}", f"{v[1]:,}") for k, v in byf.items()})
    print("   fund summary:", fund_lines[:14])
    for x in issues:
        print("   ", x)
    if unused:
        print("    unmatched detail pages:", unused)


if __name__ == "__main__":
    for y in sys.argv[1:]:
        main(int(y))
