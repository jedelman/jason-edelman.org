"""Records put right by hand, where a photo of the building shows our reading or our guess was wrong. export.py applies
them last, so a rebuild keeps them. A building is known by its record's origin, in the explorer's metres."""
FIXES = [
    {"o": [186.68, -201.64], "set": {"g": [0, 2], "sp": 40}, "c": {0: "#9c6249", 1: "#a59c8e"}},  # clapboard on a low brick base; was drawn as brick
]


def apply(recs, shift=(0, 0)):
    """shift: taken off the origins first, for records already in the 3D walk's frame."""
    for f in FIXES:
        hit = [r for r in recs if abs(r["o"][0] + shift[0] - f["o"][0]) < .06 and abs(r["o"][1] + shift[1] - f["o"][1]) < .06]
        assert len(hit) == 1, (f["o"], len(hit))
        hit[0].update(f["set"])
        for k, v in f["c"].items(): hit[0]["c"][k] = v
    return recs
