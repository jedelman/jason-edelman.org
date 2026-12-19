# Join the June lists to names and traits, and pack everything the game ships.
# usage: python3 -I universe.py <raw dir> <eco.json> <out dir>
#   raw/cells/*.json   GBIF June lists per one-degree cell (gbif_cells.py)
#   raw/aos.csv        AOS Checklist of North and Middle American Birds
#   raw/avonet/*.csv   AVONET (Tobias et al. 2022), three taxonomies
#   raw/nest.csv       Nest traits (Chia et al. 2023)
#   raw/amniote/...    Amniote life-history database (Myhrvold et al. 2015)
#   raw/song/friis2022.csv   passerine song frequency (Friis et al. 2022)
import sys, os, json, csv, glob, math, re, time, urllib.request, collections, statistics, concurrent.futures as cf
raw, ecof, out = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(out, exist_ok=True)
MIN_N, MIN_SHARE, MIN_REC = 30, 0.0003, 2

# ---- cells
cells = {}
for f in glob.glob(f'{raw}/cells/*.json'):
    d = json.load(open(f))
    tot = sum(c for _, c in d['sp'])
    if tot < MIN_N: continue
    keep = [(k, c / tot) for k, c in d['sp'] if c >= MIN_REC and c / tot >= MIN_SHARE]
    # the same square in January: a bird still on the list then is one that stays the winter here
    jf = f"{raw}/cells01/{d['lat']}_{d['lon']}.json"
    jan = json.load(open(jf)) if os.path.exists(jf) else None
    jtot = sum(c for _, c in jan['sp']) if jan else 0
    jshare = {k: c / jtot for k, c in jan['sp'] if c >= 2} if jtot >= 30 else None
    if keep: cells[(d['lat'], d['lon'])] = (tot, keep, jshare, jtot)
keys = collections.Counter()
for tot, keep, _j, _n in cells.values():
    for k, s in keep: keys[k] += s
print('cells with a list', len(cells), '| species keys', len(keys), flush=True)

# ---- names from GBIF, cached
cache_f = f'{raw}/gbif_names.json'
names = json.load(open(cache_f)) if os.path.exists(cache_f) else {}
def lookup(k):
    for attempt in range(4):
        try:
            req = urllib.request.Request(f'https://api.gbif.org/v1/species/{k}', headers={'User-Agent': 'dawn-chorus-data-build/1.0'})
            d = json.load(urllib.request.urlopen(req, timeout=60))
            return str(k), {'sci': d.get('canonicalName') or d.get('species'), 'rank': d.get('rank'), 'family': d.get('family'), 'order': d.get('order'), 'status': d.get('taxonomicStatus'), 'vern': d.get('vernacularName')}
        except Exception as e:
            time.sleep(2 + attempt * 4)
    return str(k), None
todo = [k for k in keys if str(k) not in names]
with cf.ThreadPoolExecutor(4) as ex:
    for k, v in ex.map(lookup, todo):
        if v: names[k] = v
json.dump(names, open(cache_f, 'w'))
print('names looked up', len(todo), '| cached', len(names), flush=True)

# ---- reference tables
norm = lambda s: re.sub(r'\s+', ' ', (s or '').strip()).lower()
aos = {}
for r in csv.DictReader(open(f'{raw}/aos.csv', encoding='utf-8-sig')):
    if r['rank'] == 'species': aos[norm(r['species'])] = r
aos_by_common = {norm(r['common_name']): r for r in aos.values()}
avo = {}
for sheet, col in (('AVONET3_BirdTree', 'Species3'), ('AVONET1_BirdLife', 'Species1'), ('AVONET2_eBird', 'Species2')):   # eBird last: it wins
    for r in csv.DictReader(open(f'{raw}/avonet/{sheet}.csv')): avo[norm(r[col])] = r
nest = {norm(r['Scientific_name']): r for r in csv.DictReader(open(f'{raw}/nest.csv', encoding='utf-8-sig'))}
nest_by_common = {norm(r['Common_name']): r for r in nest.values()}
amn = {}
for r in csv.DictReader(open(f'{raw}/amniote/Data_Files/Amniote_Database_Aug_2015.csv', encoding='latin-1')):
    if r['class'] == 'Aves': amn[norm(r['genus'] + ' ' + r['species'])] = r
amn_by_common = {norm(r['common_name']): r for r in amn.values()}
song = {}
for r in csv.DictReader(open(f'{raw}/song/friis2022.csv', encoding='latin-1'), delimiter=';'):
    try: song[norm(r['Species'].replace('_', ' '))] = (10 ** float(r['Peak frequency']), 10 ** float(r['Frequency bandwidth']), 10 ** float(r['Duration']), 10 ** float(r['Body mass']))
    except ValueError: pass
song_by_common = {}
for r in csv.DictReader(open(f'{raw}/song/friis2022.csv', encoding='latin-1'), delimiter=';'):
    k = norm(r['Species'].replace('_', ' '))
    if k in song: song_by_common[norm(r['Common name'])] = song[k]
# allometry of song peak frequency on body mass, least squares on the Friis et al. species
xs = [math.log10(v[3]) for v in song.values()]; ys = [math.log10(v[0]) for v in song.values()]
mx, my = statistics.fmean(xs), statistics.fmean(ys)
slope = sum((x - mx) * (y - my) for x, y in zip(xs, ys)) / sum((x - mx) ** 2 for x in xs)
icpt = my - slope * mx
print(f'song allometry over {len(xs)} passerines: log10(Hz) = {icpt:.3f} + {slope:.3f} log10(g)', flush=True)

num = lambda v: (float(v) if v not in ('', 'NA', None, '-999') else None)
HAB = ['Forest', 'Woodland', 'Shrubland', 'Grassland', 'Wetland', 'Riverine', 'Coastal', 'Marine', 'Desert', 'Rock', 'Human Modified']
NICHE = ['Invertivore', 'Granivore', 'Frugivore', 'Nectarivore', 'Vertivore', 'Aquatic predator', 'Omnivore', 'Herbivore terrestrial', 'Herbivore aquatic', 'Scavenger']
LIFE = ['Insessorial', 'Terrestrial', 'Aerial', 'Aquatic', 'Generalist']
NESTBITS = ['NestSite_ground', 'NestSite_tree', 'NestSite_nontree', 'NestSite_cliff_bank', 'NestSite_underground', 'NestSite_waterbody',
            'NestStr_scrape', 'NestStr_platform', 'NestStr_cup', 'NestStr_dome', 'NestStr_dome_tunnel', 'NestStr_primary_cavity', 'NestStr_second_cavity', 'Parasite']

birds, miss = [], collections.Counter()
for k, wt in keys.most_common():
    nm = names.get(str(k))
    if not nm or nm.get('rank') != 'SPECIES' or not nm.get('sci'): miss['not a species'] += 1; continue
    sci = nm['sci']; s = norm(sci)
    a = aos.get(s) or aos_by_common.get(norm(nm.get('vern')))
    common = a['common_name'] if a else nm.get('vern')
    if not common: miss['no English name'] += 1; continue
    c = norm(common)
    v = avo.get(s) or (avo.get(norm(a['species'])) if a else None)
    if not v: miss['no AVONET row'] += 1; continue
    n = nest.get(s) or (nest.get(norm(a['species'])) if a else None) or nest_by_common.get(c)
    m = amn.get(s) or (amn.get(norm(a['species'])) if a else None) or amn_by_common.get(c)
    sg = song.get(s) or (song.get(norm(a['species'])) if a else None) or song_by_common.get(c)
    bits = 0; has_nest = False
    if n:
        for i, col in enumerate(NESTBITS):
            if n.get(col) == '1': bits |= 1 << i; has_nest = True
    mass = num(v['Mass'])
    clutch = num(m['litter_or_clutch_size_n']) if m else None
    broods = num(m['litters_or_clutches_per_y']) if m else None
    flags = (a['status_introduced'] if a else '') and 'I' or ''
    if a and a['status_nonbreeding']: flags += 'N'
    if a and a['status_accidental']: flags += 'A'
    if not a: flags += 'X'          # not on the AOS checklist under this name
    birds.append({'key': k, 'name': common, 'sci': (a['species'] if a else sci), 'family': (a['family'] if a else nm.get('family')), 'order': (a['order'] if a else nm.get('order')),
                  'mass': mass, 'hab': HAB.index(v['Habitat']) if v['Habitat'] in HAB else -1, 'dens': int(v['Habitat.Density']) if v['Habitat.Density'].isdigit() else 0,
                  'niche': NICHE.index(v['Trophic.Niche']) if v['Trophic.Niche'] in NICHE else -1, 'life': LIFE.index(v['Primary.Lifestyle']) if v['Primary.Lifestyle'] in LIFE else -1,
                  'mig': int(v['Migration']) if v['Migration'].isdigit() else 0, 'nest': bits if has_nest else -1,
                  'clutch': clutch, 'broods': broods, 'beak': num(v['Beak.Length_Culmen']), 'tarsus': num(v['Tarsus.Length']), 'tail': num(v['Tail.Length']), 'wing': num(v['Wing.Length']),
                  'hwi': num(v['Hand-Wing.Index']), 'bdepth': num(v['Beak.Depth']), 'song': sg[:3] if sg else None, 'flags': flags, 'wt': wt})
print('birds', len(birds), '| dropped', dict(miss), flush=True)
# two GBIF keys can land on one checklist species: merge
by_sci = {}
for b in birds:
    if b['sci'] in by_sci: by_sci[b['sci']]['alias'].append(b['key']); by_sci[b['sci']]['wt'] += b['wt']
    else: b['alias'] = [b['key']]; by_sci[b['sci']] = b
birds = sorted(by_sci.values(), key=lambda b: -b['wt'])
key2idx = {k: i for i, b in enumerate(birds) for k in b['alias']}
# family medians for clutch and broods where the species has none
fam = collections.defaultdict(lambda: ([], []))
for b in birds:
    if b['clutch']: fam[b['family']][0].append(b['clutch'])
    if b['broods']: fam[b['family']][1].append(b['broods'])
for b in birds:
    b['inferred'] = ''
    if not b['clutch']:
        b['clutch'] = statistics.median(fam[b['family']][0]) if fam[b['family']][0] else None; b['inferred'] += 'c'
    if not b['broods']:
        b['broods'] = statistics.median(fam[b['family']][1]) if fam[b['family']][1] else None; b['inferred'] += 'b'
cov = lambda f: sum(1 for b in birds if f(b))
print('coverage of', len(birds), ': nest', cov(lambda b: b['nest'] >= 0), 'clutch', cov(lambda b: b['clutch'] and 'c' not in b['inferred']), 'clutch incl. family', cov(lambda b: b['clutch']),
      'song measured', cov(lambda b: b['song']), 'not on AOS list', cov(lambda b: 'X' in b['flags']), flush=True)
json.dump({'birds': birds, 'allometry': [icpt, slope], 'HAB': HAB, 'NICHE': NICHE, 'LIFE': LIFE, 'NESTBITS': NESTBITS}, open(f'{out}/birds.json', 'w'))

# ---- cells, packed: per cell, species indexes ascending with a 4-level frequency class
def fclass(share): return 3 if share >= 0.01 else 2 if share >= 0.003 else 1 if share >= 0.001 else 0
packed = {}
nores = 0
for (lat, lon), (tot, keep, jshare, jtot) in cells.items():
    agg = collections.defaultdict(float); jagg = collections.defaultdict(float)
    for k, s in keep:
        if k in key2idx:
            agg[key2idx[k]] += s
            if jshare: jagg[key2idx[k]] += jshare.get(k, 0)
    if jshare is None: nores += 1
    # stays the winter: at least a quarter as large a share of the January records as of the June ones.
    # Where a square has too few January records to say, fall back on AVONET's "sedentary".
    res = lambda i, s: (jagg[i] >= 0.25 * s) if jshare is not None else birds[i]['mig'] == 1
    if agg: packed[f'{lat},{lon}'] = {'n': tot, 'nj': jtot if jshare is not None else 0, 'sp': sorted((i, fclass(s), int(res(i, s))) for i, s in agg.items())}
print('squares without a January list', nores)
json.dump(packed, open(f'{out}/cells.json', 'w'))
sizes = [len(c['sp']) for c in packed.values()]
print('cells packed', len(packed), '| species per cell: median', statistics.median(sizes), 'max', max(sizes), '| pairs', sum(sizes), flush=True)
