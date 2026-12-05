"""Shared helpers for Norfolk CIP extraction. Reads PDFs/text as data only."""
import os
import re
import subprocess

BASE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")   # data/capex
RAW = BASE + "/raw"
TXT = BASE + "/text"

DC = "https://www.norfolk.gov/DocumentCenter/View/"
AC = "https://www.norfolk.gov/ArchiveCenter/ViewFile/Item/"

# fiscal year -> (pdf filename, source url)
DOCS = {
    2010: ("FY2010_Approved_Budget_Book_full.pdf", AC + "238"),
    2011: ("FY2011_Approved_Budget_Book_full.pdf", AC + "237"),
    2012: ("FY2012_Approved_Budget_Book_full.pdf", AC + "242"),
    2013: ("FY2013_Approved_Budget_Book_full.pdf", AC + "1153"),
    2014: ("FY2014_Approved_Budget_Book_full.pdf", AC + "1155"),
    2015: ("FY2015_Approved_Budget_Book_full.pdf", AC + "1156"),
    2016: ("FY2016_Approved_Budget_Book_full.pdf", AC + "1157"),
    2017: ("FY2017_CIP.pdf", DC + "25712"),
    2018: ("FY2018_CIP.pdf", DC + "30304"),
    2019: ("FY2019_CIP.pdf", DC + "37879"),
    2020: ("FY2020_CIP.pdf", DC + "50346"),
    2021: ("FY2021_15_CIP.pdf", DC + "61539/15-Capital-Improvement-Plan"),
    2022: ("FY2022_15_CIP.pdf", DC + "66551/15-Capital-Improvement-Plan"),
    2023: ("FY2023_14_CIP.pdf", DC + "71620/14-Capital-Improvement-Plan"),
    2024: ("FY2024_15_CIP.pdf", DC + "78199/15-Capital-Improvement-Plan"),
    2025: ("FY2025_14_CIP.pdf", DC + "88672/14-Capital-Improvement-Plan"),
    2026: ("FY2026_14_CIP.pdf", DC + "102269/14-Capital-Improvement-Plan"),
    2027: ("FY2027_14_CIP.pdf", DC + "113999/14-Capital-Improvement-Plan"),
}


def layout_pages(pdf, first=None, last=None):
    """Return list of page texts (pdftotext -layout), 1-indexed via list[i-1]."""
    args = ["pdftotext", "-layout"]
    if first:
        args += ["-f", str(first)]
    if last:
        args += ["-l", str(last)]
    args += [pdf, "-"]
    out = subprocess.run(args, capture_output=True, check=True).stdout.decode("utf-8", "replace")
    pages = out.split("\f")
    if pages and pages[-1].strip() == "":
        pages = pages[:-1]
    return pages


AMT = r"(?:\(?\$?[\d,]+\)?|-|TBD|N/A)"


def to_num(tok):
    """'1,000' -> 1000; '-' -> 0; 'TBD' -> None; '(5,000)' -> -5000."""
    if tok is None:
        return None
    t = tok.strip().replace("$", "")
    if t in ("-", "", "0"):
        return 0
    if t in ("TBD", "N/A"):
        return None
    neg = t.startswith("(") and t.endswith(")")
    t = t.strip("()").replace(",", "")
    if not re.fullmatch(r"\d+", t):
        raise ValueError(tok)
    v = int(t)
    return -v if neg else v


def footer_number(page_text):
    """Printed page number from the last non-empty line(s) of a layout page."""
    lines = [l for l in page_text.splitlines() if l.strip()]
    for l in reversed(lines[-2:]):
        s = l.strip()
        m = re.search(r"(?:^|[\s\-–])(\d{2,4})$", s)
        if m:
            return int(m.group(1))
        m = re.match(r"^(\d{2,4})(?:\s|$)", s)
        if m:
            return int(m.group(1))
    return None
