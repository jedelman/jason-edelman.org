"""Download each year's adopted CIP document (common.DOCS) into data/capex/raw/, which is gitignored. The parsers
(parse_old.py for FY2010-FY2024, parse_new.py for FY2025-FY2027) read them from there, and build.py writes
norfolk_cip_projects_by_year.csv and work/checks.json.

    python3 data/capex/scripts/fetch.py && python3 data/capex/scripts/parse_old.py && \
        python3 data/capex/scripts/parse_new.py && python3 data/capex/scripts/build.py
"""
import os
import sys
import time
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import DOCS, RAW  # noqa: E402

UA = {"User-Agent": "upcycle-suburbs/0.1 (+https://github.com/jedelman/jason-edelman.org)"}

os.makedirs(RAW, exist_ok=True)
for fy, (name, url) in sorted(DOCS.items()):
    path = os.path.join(RAW, name)
    if os.path.exists(path):
        continue
    for i in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=300) as r:
                open(path, "wb").write(r.read())
            break
        except Exception as e:  # noqa: BLE001 - retry any transport error
            if i == 3:
                raise
            time.sleep(2 ** i)
            print(f"retry {fy}: {e}", file=sys.stderr)
    print(fy, name)
