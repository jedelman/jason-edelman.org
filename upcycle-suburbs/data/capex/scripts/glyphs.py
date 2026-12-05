"""FY2025 CIP PDF: Calibri ligature glyphs carry wrong ToUnicode values.

Observed (single glyph objects whose text has 2-3 chars): 'fi' is the 'ti' ligature
(e.g. 'Introducfion', 'Operafing'); 'ff' is 'tf' ('Ou[ff]all' = Outfall); 'fti' is 'tti'
('permi[fti]ng'); 'ft' is usually 'tt' ('a[ft]ract', 'Pre[ft]y Lake') but is a real 'ft'
in a few words ('shift', 'often'). Genuine fi/ff ligatures use U+FB01/U+FB00.
"""

MAP = {"fi": "ti", "ff": "tf", "fti": "tti", "ft": "tt"}
REAL_FT = ("shi", "o")  # words where 'ft' glyph is genuine: shift, often


def fix_page_text(page):
    chars = page.chars
    for i, ch in enumerate(chars):
        t = ch["text"]
        if t in MAP:
            if t == "ft":
                prev = "".join(c["text"] for c in chars[max(0, i - 4):i]).lower()
                if prev.endswith(" shi") or prev.endswith("shi") or prev.endswith(" o"):
                    continue
            ch["text"] = MAP[t]
    return page.extract_text() or ""
