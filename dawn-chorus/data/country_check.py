# An outside check for the country the Breeding Bird Survey does not reach: each country's own bird list.
#
#   python3 country_check.py raw out [an earlier out/country_check.json, kept as "before"]
#
# raw/wiki/XX.txt are the English Wikipedia pages "List of birds of ..." (wiki_lists.py), which follow the AOS
# Check-list and take their species from Bird Checklists of the World (Avibase). For each country, every species the
# page does not tag as accidental, vagrant, rare, hypothetical, extirpated or extinct is looked for on the lists of
# the game's squares in that country (a square belongs to a country when a GeoNames town of that country is in it,
# with a few townless islands added by hand; Hawaii is the whole chain). Writes out/country_check.json.
import csv, json, math, os, re, sys
raw, out = sys.argv[1], sys.argv[2]
birds = json.load(open(f'{out}/birds.json'))['birds']
cells = json.load(open(f'{out}/cells.json'))
norm = lambda s: re.sub(r'[^a-z ]', '', s.lower().replace('-', ' ').replace('grey', 'gray')).strip()
by_sci, by_name = {}, {}
for i, b in enumerate(birds):
    by_sci[b['sci'].lower()] = i
    for n in b['name'].split(' / ') + list(b.get('also') or []): by_name[norm(n)] = i
# Names the pages still use that the checklist has since changed: [the page's English name] -> the game's entry.
RENAMED = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'country_names.json'))) if os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'country_names.json')) else {}
# The page links each bird to its article, whose title is the bird's current English name, so the English name is
# tried before the scientific one (the pages still write Numenius phaeopus for the Hudsonian Whimbrel).
# Returns every entry of the game the page's bird could be.
def find(english, sci):
    e = norm(english)
    if e in RENAMED: return [by_name[norm(x)] for x in RENAMED[e] if norm(x) in by_name]
    i = by_name.get(e, by_sci.get(sci.lower()))
    return [] if i is None else [i]
squares = {}
for r in csv.reader(open(f'{raw}/cities1000/cities1000.txt', encoding='utf-8'), delimiter='\t', quoting=csv.QUOTE_NONE):
    cc = 'HI' if (r[8] == 'US' and r[10] == 'HI') else r[8]
    squares.setdefault(cc, set()).add(f'{math.floor(float(r[4]))},{math.floor(float(r[5]))}')
# Islands with birds of their own and no town of 1,000 people: Socorro, Clarion, Guadalupe and the Tres Marias (Mexico),
# Cocos Island (Costa Rica), and every square of the Hawaiian chain out to Midway and Kure.
for cc, more in (('MX', [(18, -111), (18, -112), (19, -111), (18, -115), (28, -119), (29, -119), (21, -107), (21, -106)]), ('CR', [(5, -88), (5, -87)])):
    squares.setdefault(cc, set()).update(f'{a},{b}' for a, b in more)
squares.setdefault('HI', set()).update(k for k in cells if 18 <= int(k.split(',')[0]) <= 29 and -179 <= int(k.split(',')[1]) <= -154)
# Squares where a record GBIF files under the country put one of that country's listed birds (gbif_country_rescue.py, read by
# universe.py): the record's own country field says the square is in the country, town or no town.
if os.path.exists(f'{out}/country_rescue_squares.json'):
    for cc, more in json.load(open(f'{out}/country_rescue_squares.json'))['squares'].items(): squares.setdefault(cc, set()).update(more)
SKIP = {'A', 'V', 'R', 'VR', 'H', 'Ex', 'Er', 'X', 'Xt', 'xd', 'PE'}
rows, unmatched, absent, pairs = [], {}, {}, []      # pairs: [country, the game's name, the page's English name, the page's scientific name]
for f in sorted(os.listdir(f'{raw}/wiki')):
    cc = f[:-4]
    if not f.endswith('.txt') or cc not in squares: continue
    here = {}
    for sq in squares[cc]:
        for i, cls, res, kind in cells.get(sq, {'sp': []})['sp']: here[i] = min(here.get(i, 9), kind)
    n = listed = nesting = skipped = nomatch = 0
    for line in open(f'{raw}/wiki/{f}', encoding='utf-8'):
        # one bird a line: a single bullet or a table cell (a double bullet is a subspecies), the scientific name before any footnote
        m = re.match(r"^(?:\*(?!\*)|\|+)\s*\[\[([^\]|]+)(?:\|[^\]]*)?\]\][^<]*?''([A-Z][a-z]+ [a-z-]+)''", line)
        if not m: continue
        tags = set(re.findall(r'\(([A-Za-z]{1,2})\??\)', line[m.end():]))      # "(A?)" and "(Ex?)" count as tagged
        if tags & SKIP or re.search(r'extinct|extirpated|uncertain origin', line[m.end():], re.I): skipped += 1; continue
        n += 1
        ii = find(m[1], m[2])
        if not ii: nomatch += 1; unmatched.setdefault(f'{m[1]} ({m[2]})', []).append(cc); continue
        on = [i for i in ii if i in here]
        if on:
            listed += 1; nesting += any(here[i] == 0 for i in on)
        else: absent.setdefault(birds[ii[0]]['name'], []).append(cc); pairs.append([cc, birds[ii[0]]['name'], m[1], m[2]])
    rows.append([cc, len(squares[cc]), n, listed, nesting, nomatch, skipped])
tot = [sum(r[k] for r in rows) for k in (2, 3, 4, 5)]
res = {'about': 'Each country\'s bird list (English Wikipedia, "List of birds of ...", which follow the AOS Check-list and cite Bird Checklists of the World, Avibase) against the lists of the game\'s squares in that country. '
                'Species the page tags as accidental, vagrant, rare, hypothetical, extirpated or extinct are left out. Each row of "countries" is [code, squares, species on the page, of them on a list of a square there, nesting there, name not matched, left out]. '
                '"onNoListThere" names each matched bird on no list in a country that lists it. Written by data/country_check.py.',
       'countries': rows, 'total': {'species entries': tot[0], 'on a list there': tot[1], 'nesting there': tot[2], 'name not matched': tot[3]},
       'onNoListThere': sorted(absent.items(), key=lambda kv: -len(kv[1])), 'nameNotMatched': sorted(unmatched.items(), key=lambda kv: -len(kv[1]))}
# An earlier run's totals, kept as "before": the lists as they were before gbif_country_rescue.py's records were added.
if len(sys.argv) > 3:
    b = json.load(open(sys.argv[3])); res['before'] = b.get('before') or {'total': b['total'], 'note': 'before any record found by gbif_country_rescue.py was added to a list'}
if os.path.exists(f'{out}/country_rescue_squares.json'): res['recordsLeftOut'] = json.load(open(f'{out}/country_rescue_squares.json'))['leftOut']
json.dump(res, open(f'{out}/country_check.json', 'w'), indent=1, ensure_ascii=False)
json.dump(pairs, open(f'{out}/country_absent.json', 'w'), indent=0, ensure_ascii=False)
json.dump({cc: sorted(v) for cc, v in squares.items() if any(p[0] == cc for p in pairs)}, open(f'{out}/country_squares.json', 'w'))
for r in rows: print(*r)
print('total', res['total'])
print('NOT MATCHED', len(unmatched), ':', '; '.join(f'{k} x{len(v)}' for k, v in res['nameNotMatched'][:40]))
print('ON NO LIST', len(absent), ':', '; '.join(f'{k} {",".join(v)}' for k, v in res['onNoListThere'][:150]))
