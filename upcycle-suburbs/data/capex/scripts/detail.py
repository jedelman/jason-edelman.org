"""Extract fields from CIP project detail pages with pdfplumber (data only)."""
import re


def build_lines(words, tol=2.5):
    words = sorted(words, key=lambda w: (round(w["top"]), w["x0"]))
    lines = []
    for w in words:
        for ln in lines:
            if abs(ln["top"] - w["top"]) <= tol:
                ln["words"].append(w)
                break
        else:
            lines.append({"top": w["top"], "words": [w]})
    for ln in lines:
        ln["words"].sort(key=lambda w: w["x0"])
        ln["text"] = " ".join(w["text"] for w in ln["words"])
    lines.sort(key=lambda l: l["top"])
    return lines


def fix_cids(s):
    return s.replace("(cid:415)", "ti").replace("(cid:425)", "tt")


def old_detail(page):
    """FY2010-FY2024 detail page: title, department, property address."""
    page = page.filter(lambda o: o.get("object_type") != "char" or o.get("upright", True))
    words = page.extract_words(x_tolerance=1.5, y_tolerance=2)
    for w in words:
        w["text"] = fix_cids(w["text"])
    lines = build_lines(words)
    title = None
    for ln in lines:
        t = ln["text"].strip()
        if not t or t in ("Capital Improvement Plan",):
            continue
        title = t
        break
    def first_segment(ws, max_x0, gap=12):
        """Leftmost run of words (no gap > `gap` pt), if it starts before max_x0."""
        if not ws or ws[0]["x0"] > max_x0:
            return ""
        seg = [ws[0]]
        for w in ws[1:]:
            if w["x0"] - seg[-1]["x1"] > gap:
                break
            seg.append(w)
        return " ".join(w["text"] for w in seg)

    # department: first segment of the line below the "Department" label
    dept = ""
    for idx, ln in enumerate(lines):
        w0 = ln["words"][0] if ln["words"] else None
        if w0 and w0["text"] == "Department" and w0["x0"] < page.width * 0.3:
            if idx + 1 < len(lines):
                dept = first_segment(lines[idx + 1]["words"], w0["x0"] + 40)
            break
    # property address
    addr_parts = []
    label = None
    for ln in lines:
        ws = ln["words"]
        for i in range(len(ws) - 1):
            if ws[i]["text"] == "Property" and ws[i + 1]["text"].startswith("Address"):
                label = (ln, i)
                break
        if label:
            break
    if label:
        ln, pi = label
        ly = ln["top"]
        lx0 = ln["words"][pi]["x0"]
        prev_x1 = ln["words"][pi + 1]["x1"]
        same = []
        for w in ln["words"][pi + 2:]:
            if w["x0"] - prev_x1 > 40:
                break
            same.append(w["text"])
            prev_x1 = w["x1"]
        if same:
            addr_parts.append(" ".join(same))
        cs_top = None
        for l2 in lines:
            if l2["top"] > ly + 1 and l2["text"].startswith("Customers"):
                cs_top = l2["top"]
                break
        if cs_top is not None:
            for l2 in lines:
                if ly + 3 < l2["top"] < cs_top - 1:
                    t = first_segment(l2["words"], lx0 + 40)
                    if t.strip():
                        addr_parts.append(t.strip())
    addr = " ".join(addr_parts).strip()
    if addr.startswith(":"):
        addr = addr[1:].strip()
    return {"title": title, "department": dept, "location": addr, "has_label": bool(label)}


def new_detail(page, glyphfix=None):
    """FY2025-FY2027 detail page: title, dept line, wards, superwards, location."""
    if glyphfix:
        text = glyphfix(page)
    else:
        text = fix_cids(page.extract_text() or "")
    lines = [l.strip() for l in text.splitlines() if l.strip()]
    if not lines:
        return None
    hdr = lines[0]
    if not re.match(r"FY 20\d\d", hdr):
        return None
    title = lines[1] if len(lines) > 1 else ""
    dept = lines[2] if len(lines) > 2 else ""
    wards = superwards = loc = ""
    for i, l in enumerate(lines):
        m = re.match(r"Location:\s*Wards?(?:\(s\))?:\s*(.*?)\s*Superwards?(?:\(s\))?:\s*(.*)$", l)
        if m:
            wards, superwards = m.group(1).strip(), m.group(2).strip()
            # location text: following lines until a known next label
            locs = []
            for l2 in lines[i + 1:]:
                if re.match(r"(FY 20\d\d|Appropriations|Planned Expenditure|Description:|Fund$|Fund |to Date)", l2):
                    break
                locs.append(l2)
            loc = " ".join(locs)
            break
    return {"title": title, "department": dept, "wards": wards, "superwards": superwards,
            "location": loc, "text": text}
