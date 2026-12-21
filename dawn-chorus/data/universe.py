# Join the bird lists to names and traits.
# usage: python3 -I universe.py <raw dir> <eco.json> <out dir>
#   raw/cells/*.json      GBIF June lists per one-degree square (gbif_cells.py, month 6)
#   raw/cells01/*.json    January lists (month 1)
#   raw/cellsall2/*.json  whole-year lists by block of two degrees (BLOCK=2, month all); raw/cellsall/ holds a few by single square
#   raw/aos.csv           AOS Checklist of North and Middle American Birds
#   raw/avonet/*.csv      AVONET (Tobias et al. 2022), three taxonomies
#   raw/nest.csv          Nest traits (Chia et al. 2023)
#   raw/amniote/...       Amniote life-history database (Myhrvold et al. 2015)
#   raw/song/friis2022.csv   passerine song frequency (Friis et al. 2022)
# Writes birds.json, cells.json and aos_coverage.json (every living species on the AOS checklist: in, or why not).
import sys, os, json, csv, glob, math, re, time, urllib.request, urllib.parse, collections, statistics, concurrent.futures as cf
raw, ecof, out = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(out, exist_ok=True)
MIN_N, MIN_SHARE, MIN_REC = 30, 0.0003, 2

# ---- cells. A species has one of three parts in a square:
#   0 nests here    on the June list: 2+ records and 0.03%+ of the June records, in a square with 30+ June records
#   1 winters here  the same test on the January list, for a species not on the June list
#   2 visits        any record in the square in any month, and on neither list (birds of passage, strays).
#                   A species that is only ever a visitor is kept only if the AOS checklist has it.
def load(d):
    o = {}
    for f in glob.glob(f'{raw}/{d}/*.json'):
        x = json.load(open(f)); o[(x['lat'], x['lon'])] = (sum(c for _, c in x['sp']), dict(x['sp']))
    return o
june, jan, ann, ann2 = load('cells'), load('cells01'), load('cellsall'), load('cellsall2')
# ---- names GBIF's taxonomy could not place (gbif_verbatim.py). Their records carry no species key, so the lists above do not
# have them. They were counted by the name as written, and get a key of their own here (a negative number).
norm = lambda s: re.sub(r'\s+', ' ', (s or '').strip()).lower()
# ---- name tables. The checklist moves faster than GBIF's taxonomy and the trait table. These four tables tie its names to
# theirs. They were written from memory of the checklist's recent changes and checked only against what the files hold
# (does the older name have a row in AVONET, a key at GBIF); see the README.
# SAME: a checklist name and the older name of the same species (a move of genus, nothing split).
SAME = {'astur cooperii': 'accipiter cooperii', 'astur bicolor': 'accipiter bicolor', 'astur gundlachi': 'accipiter gundlachi', 'astur gentilis': 'accipiter gentilis',
        'tachyspiza soloensis': 'accipiter soloensis',
        'anarhynchus nivosus': 'charadrius nivosus', 'anarhynchus wilsonia': 'charadrius wilsonia', 'anarhynchus collaris': 'charadrius collaris',
        'anarhynchus montanus': 'charadrius montanus', 'anarhynchus mongolus': 'charadrius mongolus', 'thinornis dubius': 'charadrius dubius',
        'botaurus exilis': 'ixobrychus exilis', 'botaurus minutus': 'ixobrychus minutus', 'botaurus sinensis': 'ixobrychus sinensis',
        'hesperoburhinus bistriatus': 'burhinus bistriatus', 'driophlox fuscicauda': 'habia fuscicauda', 'driophlox atrimaxillaris': 'habia atrimaxillaris',
        'chrysuronia boucardi': 'amazilia boucardi', 'acrochordopus zeledoni': 'phyllomyias zeledoni', 'neophilydor fuscipenne': 'philydor fuscipenne',
        'rufirallus schomburgkii': 'micropygia schomburgkii', 'troglodytes browni': 'thryorchilus browni',
        'coloeus monedula': 'corvus monedula', 'ardea ibis': 'bubulcus ibis'}
# TAKEN: a checklist species split out of a wider one that the checklist no longer has. On this map the wider species'
# records are the checklist species (GBIF's Xenops minutus in Panama is the checklist's Xenops mexicanus).
TAKEN = {'camptostoma flaviventre': 'camptostoma obsoletum', 'xenops mexicanus': 'xenops minutus', 'saltator grandis': 'saltator coerulescens', 'tyto furcata': 'tyto alba'}
# PAIRED: a checklist species split out of one the checklist still has, both on this map, where the records written before
# the split cannot be told apart. The two share one entry, named for both.
PAIRED = {'cistothorus paludicola': 'cistothorus palustris', 'tringa inornata': 'tringa semipalmata',
          'mitrephanes aurantiiventris': 'mitrephanes phaeocercus'}
# EBIRD_AS: a name eBird writes that is newer than the checklist's name for the same species.
EBIRD_AS = {'daptrius chimachima': 'milvago chimachima', 'antiurus maculicaudus': 'hydropsalis maculicaudus'}
# a written name GBIF cannot place -> the older name whose key holds the rest of that species' records
VERB_TO = {**SAME, **TAKEN, **PAIRED, **EBIRD_AS}
# for gbif_rescue.py: the older name to look a species up by. Not the Eurasian Goshawk: under its older name GBIF's records
# on this map are American Goshawks.
json.dump({**{n: o for n, o in {**SAME, **TAKEN}.items() if n != 'astur gentilis'}, 'ardea coromanda': 'bubulcus coromandus'}, open(f'{out}/older_names.json', 'w'))
del VERB_TO['astur gentilis']      # GBIF's Accipiter gentilis on this map is the American Goshawk; the Eurasian bird keeps its own records
cache_f = f'{raw}/gbif_names.json'
names = json.load(open(cache_f)) if os.path.exists(cache_f) else {}
placed = {}
for k_, n_ in names.items():
    if n_ and n_.get('sci') and n_.get('rank') == 'SPECIES' and not k_.startswith('-'): placed.setdefault(norm(n_['sci']), int(k_))
vkey = {}
def vk(name):          # the key a written name's records go under
    return placed.get(VERB_TO.get(name, '')) or vkey.setdefault(name, -(len(vkey) + 1))
def vload(d, into, share=False, spread=None):
    got = 0
    for f in glob.glob(f'{raw}/verbatim/{d}/*.json'):
        x = json.load(open(f))
        if 'lat' not in x or not x['sp']: continue
        la, lo = x['lat'], x['lon']
        if share:          # a block's month count, shared among its squares in proportion to their own records that month
            four = [(la + j, lo + i) for j in (0, 1) for i in (0, 1) if (la + j, lo + i) in into]
            whole = sum(into[sq][0] for sq in four)
            targets = [(sq, into[sq][0] / whole) for sq in four] if whole else []
        else: targets = [(sq, 1) for sq in [(la, lo)] + (spread(la, lo) if spread else []) if sq in into]
        for sq, w in targets:
            tot, sp = into[sq]
            for name, c in x['sp']:
                k = vk(name); sp[k] = sp.get(k, 0) + c * w; got += 1
            into[sq] = (tot + sum(c for _, c in x['sp']) * w, sp)
    return got
vgot = (vload('06b', june, share=True), vload('01b', jan, share=True), vload('all2', ann2), vload('all2', ann, spread=lambda la, lo: [(la + j, lo + i) for j in (0, 1) for i in (0, 1)]))
print('names GBIF could not place:', len(vkey), '| square entries added (June, January, whole-year blocks, whole-year squares):', vgot, flush=True)
# the whole-year lists are by block of two degrees (a few squares, fetched first, have one of their own)
year = lambda sq: ann.get(sq) or ann2.get((sq[0] // 2 * 2, sq[1] // 2 * 2)) or (0, {})
eco = json.load(open(ecof)); n4 = int(round(1 / eco['step']))
onmap = {(int(eco['latB']) - J - 1, int(eco['lonA']) + I) for J in range(eco['rows'] // n4) for I in range(eco['cols'] // n4)
         if any(eco['grid'][(J * n4 + j) * eco['cols'] + I * n4 + i] > 0 for j in range(n4) for i in range(n4))}
# A lone island: a square that, with the eight around it, holds no more than six quarter-degree cells of land
# (Cocos, Clipperton, Socorro, Midway). Few people reach one in June, and its birds are not the nearest mainland's, so it is
# never lent a list. When its June list is short, every June record counts, and so (further down, once the trait table is read)
# does any bird recorded there in any month that the table calls sedentary.
landq = collections.Counter()
for J_ in range(eco['rows']):
    for I_ in range(eco['cols']):
        if eco['grid'][J_ * eco['cols'] + I_] > 0: landq[(int(eco['latB']) - J_ // n4 - 1, int(eco['lonA']) + I_ // n4)] += 1
lone = {sq for sq in onmap if sum(landq.get((sq[0] + j, sq[1] + i), 0) for j in (-1, 0, 1) for i in (-1, 0, 1)) <= 6}
cells = {}
rawk = {}      # every key with a June or January record in the square, whatever its count: read again at the end, by biome
for sq in onmap:
    jt, jc = june.get(sq, (0, {})); wt_, wc = jan.get(sq, (0, {})); at, ac = year(sq)
    if jc or wc: rawk[sq] = set(jc) | set(wc)
    J = {k: c / jt for k, c in jc.items() if c >= MIN_REC and c / jt >= MIN_SHARE} if jt >= MIN_N else {}
    short = sq in lone and len(J) < 10
    if short and jt: J = {k: c / jt for k, c in jc.items()}
    wshare = {k: c / wt_ for k, c in wc.items() if c >= 2} if wt_ >= MIN_N else None
    W = {k: v for k, v in wshare.items() if v >= MIN_SHARE and k not in J} if wshare else {}
    A = {k: c / at for k, c in ac.items() if c >= 1 and k not in J and k not in W} if at else {}
    if J or W or A or short: cells[sq] = {'jt': jt, 'wt': wt_ if wshare is not None else 0, 'at': at, 'J': J, 'W': W, 'A': A, 'wshare': wshare, 'lone': short}
# ---- the rescue pass (gbif_rescue.py): checklist species on no list, looked for in any year and any kind of record.
# Each record puts the species on its square as a visitor. A species known here only from before 2005, or only from
# skins and the like, is flagged so the game can say so.
rescued = {}      # key -> True when every record is old or not a sighting
# the same lines eco_raster.py and the game draw to leave out what is beside the checklist's area
beside = lambda lat, lon: (lon > -77.4 and lat < 11.8) or (-73 <= lon <= -66 and lat < 13) or (lon > -80 and lat < 7.2) or (-66 < lon < -64 and lat < 12.3) or (lon > -27 and lat < 67.5)
# Two rescued species whose records were read and not believed, in whole or in part (a judgement of mine, from general knowledge):
RESCUE_SKIP = {'Botaurus minutus': 'its only records on the map are three Ohio skins of 1907 and 1909 under the older name Ixobrychus minutus, taken here to be mislabelled Least Bitterns'}
RESCUE_ONLY = {'Zenaida graysoni': lambda la, lo: 17 <= la < 20 and -113 <= lo < -109,      # Socorro Dove: its records in the south-western United States are of captive birds
               # Eurasian Woodcock: kept where the checklist's 7th edition says it has occurred (Greenland, Newfoundland, Pennsylvania and
               # New Jersey); an Ohio sighting of 1935 and a Lake Huron skin of 1987 are outside that account and left out
               'Scolopax rusticola': lambda la, lo: (la >= 59.5 and lo > -55) or (46 <= la < 52 and -60 < lo < -52) or (39.7 <= la < 42.3 and -80.6 < lo < -74.7),
               # Eurasian Blackcap: the 58th supplement gives one record, Ammassalik, 15 November 1916, and GBIF has that skin; four skins
               # labelled from north-west Greenland in 1936 and one from Santa Barbara in 1966 are not in the checklist's account and left out
               'Sylvia atricapilla': lambda la, lo: 65 <= la < 67 and -39 < lo < -36}
for f in glob.glob(f'{raw}/rescue/*.json'):
    x = json.load(open(f))
    if not x.get('key') or not x['records'] or x['sci'] in RESCUE_SKIP: continue
    if x['sci'] in RESCUE_ONLY: x['records'] = [r for r in x['records'] if r[0] is not None and RESCUE_ONLY[x['sci']](r[0], r[1] - 360 if r[1] > 0 else r[1])]
    k = int(x['key']); put = 0; old = True
    for la, lo, yr, basis, means, ds in x['records']:
        if la is None or lo is None: continue
        if lo > 0: lo -= 360
        if beside(la, lo): continue          # South America, the islands off Venezuela, Iceland: beside the map, not offshore of it
        sq = (math.floor(la), math.floor(lo))
        if sq not in onmap:      # a record just offshore goes to the nearest square with land
            near = [(sq[0] + dy, sq[1] + dx) for dy in (-1, 0, 1) for dx in (-1, 0, 1) if (sq[0] + dy, sq[1] + dx) in onmap]
            if not near: continue
            sq = min(near, key=lambda q: (q[0] + 0.5 - la) ** 2 + (q[1] + 0.5 - lo) ** 2)
        c = cells.setdefault(sq, {'jt': 0, 'wt': 0, 'at': 0, 'J': {}, 'W': {}, 'A': {}, 'wshare': None, 'lone': sq in lone})
        if k not in c['J'] and k not in c['W']: c['A'].setdefault(k, 1e-9); put += 1
        if yr and yr >= 2005 and basis in ('HUMAN_OBSERVATION', 'MACHINE_OBSERVATION', 'OBSERVATION'): old = False
    if put: rescued[k] = old
# ---- the same, country by country (gbif_country_rescue.py): where a country's own bird list names a bird that was on no list
# of a square in that country, any GBIF record of it there puts it on that record's square as a visitor. These birds are in
# the game already from elsewhere, so nothing is flagged; the record may be older than 2005 or a skin. A bird whose newest
# record in the country is before 1950, or undated, is left where it was: off that country's squares.
cr_squares = {}
cr = {'files': 0, 'with a record': 0, 'entries added': 0, 'last recorded before 1950 or undated, left out': []}
for f in glob.glob(f'{raw}/country_rescue/*.json'):
    x = json.load(open(f)); cr['files'] += 1; put = 0
    if not x['records']: continue
    newest = max((r[2] or 0) for r in x['records'])
    if newest < 1950: cr['last recorded before 1950 or undated, left out'].append(f"{x['cc']} {x['name']}"); continue
    for la, lo, yr, basis, means, ds in x['records']:
        if la is None or lo is None: continue
        if lo > 0: lo -= 360
        if beside(la, lo): continue
        sq = (math.floor(la), math.floor(lo))
        if sq not in onmap:
            near = [(sq[0] + dy, sq[1] + dx) for dy in (-1, 0, 1) for dx in (-1, 0, 1) if (sq[0] + dy, sq[1] + dx) in onmap]
            if not near: continue
            sq = min(near, key=lambda q: (q[0] + 0.5 - la) ** 2 + (q[1] + 0.5 - lo) ** 2)
        c = cells.setdefault(sq, {'jt': 0, 'wt': 0, 'at': 0, 'J': {}, 'W': {}, 'A': {}, 'wshare': None, 'lone': sq in lone})
        k = int(x['key'])
        if k not in c['J'] and k not in c['W'] and k not in c['A']: c['A'][k] = 1e-9; put += 1
        cr_squares.setdefault(x['cc'], set()).add(f'{sq[0]},{sq[1]}')
    cr['with a record'] += bool(put); cr['entries added'] += put
# One pair placed by hand from gbif_country_second.py's wider look: open records with no coordinates whose label names a town.
# Red Siskin in Puerto Rico: four skins of 1977 labelled Salinas (GBIF, CC0). They go on the square of the town of Salinas.
HAND_PLACED = {'PR_Spinus_cucullatus': (17, -67)}
for name, sq in HAND_PLACED.items():
    f = f'{raw}/country_second/{name}.json'
    if not os.path.exists(f) or sq not in onmap: continue
    x = json.load(open(f)); k = int(x['key'])
    c = cells.setdefault(sq, {'jt': 0, 'wt': 0, 'at': 0, 'J': {}, 'W': {}, 'A': {}, 'wshare': None, 'lone': sq in lone})
    if k not in c['J'] and k not in c['W'] and k not in c['A']: c['A'][k] = 1e-9; cr['entries added'] += 1; cr['placed by hand'] = cr.get('placed by hand', 0) + 1
    cr_squares.setdefault(x['cc'], set()).add(f'{sq[0]},{sq[1]}')
# The pairs still unplaced, with gbif_country_second.py's wider look: a located record since 1950 under any licence, the
# non-commercial ones included (Jason, 12-20: "Non-commercial is fine, let them in! That's been my field experience - no one
# has identified a regular territory for these rarities"), puts the bird on that record's square as a visitor, as the
# country rescue does. Records before 1950, undated, without a position, or fossils (whose year is when they were dug up:
# the Cuban Crow bones from New Providence, 1958-60) still place nothing.
cr_nc = {'pairs placed': [], 'datasets': {}, 'licences': {}}
# Birds the checklist does not hold that a country's own list names (country_newcomers.py): placed here by a record like the
# rest, and let into the game though they are visitors, because two sources agree, the country's list and a located record.
newcomers = set()
for f in sorted(glob.glob(f'{raw}/country_second/*.json')):
    x = json.load(open(f))
    if not isinstance(x.get('records'), list): continue
    k = int(x['key']); put = 0; seen_new = False
    for r in x['records']:
        la, lo, yr, lic, ds = r[0], r[1], r[2], r[4], r[8]
        if la is None or lo is None or not yr or yr < 1950 or r[3] == 'FOSSIL_SPECIMEN': continue   # a fossil's year is the dig's
        if lo > 0: lo -= 360
        if beside(la, lo): continue
        sq = (math.floor(la), math.floor(lo))
        if sq not in onmap:
            near = [(sq[0] + dy, sq[1] + dx) for dy in (-1, 0, 1) for dx in (-1, 0, 1) if (sq[0] + dy, sq[1] + dx) in onmap]
            if not near: continue
            sq = min(near, key=lambda q: (q[0] + 0.5 - la) ** 2 + (q[1] + 0.5 - lo) ** 2)
        c = cells.setdefault(sq, {'jt': 0, 'wt': 0, 'at': 0, 'J': {}, 'W': {}, 'A': {}, 'wshare': None, 'lone': sq in lone})
        if x.get('newcomer'): seen_new = True          # on the square now, by this record or already by a list
        if k not in c['J'] and k not in c['W'] and k not in c['A']:
            c['A'][k] = 1e-9; put += 1
            cr_nc['datasets'][ds] = cr_nc['datasets'].get(ds, 0) + 1; cr_nc['licences'][lic] = cr_nc['licences'].get(lic, 0) + 1
        cr_squares.setdefault(x['cc'], set()).add(f'{sq[0]},{sq[1]}')
    if put: cr_nc['pairs placed'].append(f"{x['cc']} {x['name']}"); cr['entries added'] += put
    if seen_new: newcomers.add(k); cr_nc.setdefault('birds new to the game', []).append(f"{x['cc']} {x['name']} ({x['sci']})")
cr['wider look, any licence'] = cr_nc
# The birds a small country's list names and no open record places (listed_on_word.py, frozen in listed-on-word.json): each
# goes on every square of its country as a visitor. The field guide says it is there on the list's word (pack.py: LISTED).
lw = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'listed-on-word.json')
if os.path.exists(lw):
    for cc, cname, name_, sci_, k, why_, sqs in json.load(open(lw))['rows']:
        for q in sqs:
            sq = tuple(int(v) for v in q.split(','))
            if sq not in onmap: continue
            c = cells.setdefault(sq, {'jt': 0, 'wt': 0, 'at': 0, 'J': {}, 'W': {}, 'A': {}, 'wshare': None, 'lone': sq in lone})
            if k not in c['J'] and k not in c['W'] and k not in c['A']: c['A'][k] = 1e-9; cr['on the list\'s word'] = cr.get('on the list\'s word', 0) + 1
print('country rescue:', cr, flush=True)
json.dump({'about': 'Squares where a record GBIF files under a country put a bird that country\'s list names (gbif_country_rescue.py). country_check.py counts them as squares of that country.', 'squares': {cc: sorted(v) for cc, v in sorted(cr_squares.items())}, 'leftOut': cr['last recorded before 1950 or undated, left out']}, open(f'{out}/country_rescue_squares.json', 'w'), indent=1)
print('rescued from older or other records', len(rescued), '| of them known only from before 2005 or from specimens', sum(rescued.values()), flush=True)
# ---- placed from the checklist's own text. Seven accidentals have no record GBIF can put on the map (five have none there at
# all, GBIF cannot name two, and one has only skins that were not believed). The AOS Check-list gives the place and date of the
# record each is listed on; the species goes on that square as a visitor. The quotations are in SOURCES.md. Latitude and
# longitude are GeoNames' for the town named, or (the three Aleutian islands, Red Bay, the Bay of Panama) from general knowledge.
PUBLISHED = {
    'Chaetura meridionalis': ([(9.04, -79.44)], 'Juan D\u00edaz, Panam\u00e1 province, 4 August 1923', 'AOU Check-list, 52nd supplement, 2011'),
    'Diomedea exulans': ([(38.72, -123.45), (8.6, -79.4)], 'The Sea Ranch, Sonoma County, California, 11 to 12 July 1967, and the Bay of Panama, August 1937', 'AOU Check-list, 7th edition, 1998'),
    'Theristicus caudatus': ([(9.08, -79.29)], 'near Pacora, eastern Panam\u00e1 province', 'AOU Check-list, 7th edition, 1998, citing Wetmore 1965'),
    'Botaurus sinensis': ([(52.9, 172.9)], 'Attu, in the Aleutian Islands, 17 to 22 May 1989, a specimen', 'AOU Check-list, 7th edition, 1998'),
    'Ardea coromanda': ([(52.43, 173.6)], 'Agattu Island, in the Aleutians, 19 June 1988', 'AOS Check-list, 65th supplement, 2024'),
    'Astur gentilis': ([(51.73, -56.43), (52.72, 174.12)], 'Red Bay, Labrador, 11 November 1925, a specimen, and Shemya Island, Alaska, May and September 2001', 'AOS Check-list, 64th supplement, 2023'),
    'Botaurus minutus': ([(13.15, -59.55)], 'Barbados, 10 to 31 December 1995, photographed', 'AOU Check-list, 51st supplement, 2010'),
}
published = {}
for n_, (sci_, (pts_, where_, src_)) in enumerate(PUBLISHED.items()):
    nk = -(200000 + n_ + 1); put = 0
    for la, lo in pts_:
        if lo > 0: lo -= 360
        sq = (math.floor(la), math.floor(lo))
        if sq not in onmap:
            near = [(sq[0] + dy, sq[1] + dx) for dy in (-1, 0, 1) for dx in (-1, 0, 1) if (sq[0] + dy, sq[1] + dx) in onmap]
            if not near: continue
            sq = min(near, key=lambda q: (q[0] + 0.5 - la) ** 2 + (q[1] + 0.5 - lo) ** 2)
        c = cells.setdefault(sq, {'jt': 0, 'wt': 0, 'at': 0, 'J': {}, 'W': {}, 'A': {}, 'wshare': None, 'lone': sq in lone})
        c['A'].setdefault(nk, 1e-9); put += 1
    if put != len(pts_): print('PLACED SHORT', sci_, put, 'of', len(pts_), flush=True)
    names[str(nk)] = {'sci': sci_, 'rank': 'SPECIES', 'family': None, 'order': None, 'status': 'placed from the checklist text', 'vern': None}
    published[nk] = f'{where_} ({src_})'
print('placed from the checklist\'s own text', len(published), flush=True)
def count_keys():
    keys = collections.Counter(); akeys = collections.Counter()
    for c in cells.values():
        for k, v in c['J'].items(): keys[k] += v
        for k, v in c['W'].items(): keys[k] += 0.3 * v
        for k, v in c['A'].items(): akeys[k] += 0.1 * v
    return keys, akeys
keys, akeys = count_keys()
print('squares with a list', len(cells), '| June', sum(1 for c in cells.values() if c['J']), '| species keys on June or January lists', len(keys), '| more on whole-year lists only', len(set(akeys) - set(keys)), flush=True)

# ---- names from GBIF, cached
def lookup(k):
    for attempt in range(4):
        try:
            req = urllib.request.Request(f'https://api.gbif.org/v1/species/{k}', headers={'User-Agent': 'dawn-chorus-data-build/1.0'})
            d = json.load(urllib.request.urlopen(req, timeout=60))
            return str(k), {'sci': d.get('canonicalName') or d.get('species'), 'rank': d.get('rank'), 'family': d.get('family'), 'order': d.get('order'), 'status': d.get('taxonomicStatus'), 'vern': d.get('vernacularName')}
        except Exception as e:
            time.sleep(2 + attempt * 4)
    return str(k), None
for name, k in vkey.items(): names[str(k)] = {'sci': name[:1].upper() + name[1:], 'rank': 'SPECIES', 'family': None, 'order': None, 'status': 'not placed by GBIF', 'vern': None}
todo = [k for k in set(keys) | set(akeys) if str(k) not in names]
if os.environ.get('OFFLINE'): print('OFFLINE: not asking GBIF about', len(todo), 'keys'); todo = []
for k in todo:          # one at a time
    time.sleep(1.0)
    k2, v = lookup(k)
    if v: names[k2] = v
json.dump({k: v for k, v in names.items() if not k.startswith('-')}, open(cache_f, 'w'))          # the made-up keys are not GBIF's and are not cached
print('names looked up', len(todo), '| cached', len(names), flush=True)

# ---- reference tables
aos = {}
for r in csv.DictReader(open(f'{raw}/aos.csv', encoding='utf-8-sig')):
    if r['rank'] == 'species': aos[norm(r['species'])] = r
aos_by_common = {norm(r['common_name']): r for r in aos.values()}
seq = {r['species']: i for i, r in enumerate(aos.values())}          # checklist order
# GBIF's name for a species is not always the checklist's. Ask GBIF which of its species each checklist name is.
match_f = f'{raw}/gbif_match.json'
match = json.load(open(match_f)) if os.path.exists(match_f) else {}
def gmatch(sci):
    for attempt in range(4):
        try:
            req = urllib.request.Request('https://api.gbif.org/v1/species/match?' + urllib.parse.urlencode({'name': sci, 'class': 'Aves', 'rank': 'SPECIES'}), headers={'User-Agent': 'dawn-chorus-data-build/1.0'})
            d = json.load(urllib.request.urlopen(req, timeout=60))
            return sci, {'key': d.get('speciesKey') or d.get('usageKey'), 'type': d.get('matchType'), 'status': d.get('status')}
        except Exception as e:
            time.sleep(2 + attempt * 4)
    return sci, None
known_sci = {norm(n['sci']) for n in names.values() if n and n.get('sci')}
todo = [r['species'] for r in aos.values() if norm(r['species']) not in known_sci and r['species'] not in match]
if os.environ.get('OFFLINE'): print('OFFLINE: not asking GBIF about', len(todo), 'names'); todo = []
for sci in todo:          # one at a time
    time.sleep(1.0)
    sci, v = gmatch(sci)
    if v: match[sci] = v
json.dump(match, open(match_f, 'w'))
syn_by_key = collections.defaultdict(list)
for sci, v in match.items():
    if not (v and v.get('key') and norm(sci) in aos): continue
    held = (names.get(str(v['key'])) or {}).get('sci') or ''
    # a near-miss in spelling counts only inside the same genus (Vireo swainsoni, filed by GBIF as Vireo swainsonii, inside Vireo gilvus)
    if v.get('type') == 'EXACT' or (v.get('type') == 'FUZZY' and held.split(' ')[0] == sci.split(' ')[0]): syn_by_key[int(v['key'])].append(aos[norm(sci)])
# Checklist species split off since GBIF's copy of the records was made, whose records are therefore still under the species
# they came out of. Each joins that species' entry, which then carries both names (see resolve below).
AOS_PARENT = dict(PAIRED)
sci_key = {}
for k, n in names.items():
    if n and n.get('sci') and n.get('rank') == 'SPECIES' and not k.startswith('-'): sci_key.setdefault(norm(n['sci']), int(k))
parented = 0
for child, parent in AOS_PARENT.items():
    if child in aos and parent in sci_key: syn_by_key[sci_key[parent]].append(aos[child]); parented += 1
print('checklist names asked of GBIF', len(todo), '| keys they resolve to', len(syn_by_key), '| checklist species placed inside the species they were split from', parented, flush=True)
# ISLAND: a checklist species that shares one GBIF species with another, and lives only on islands the other does not
# reach. In its squares the shared records are the island bird's; everywhere else the entry does not carry its name.
# The squares were written from memory of where each island is, like the name tables.
box = lambda las, los: {(la, lo) for la in las for lo in los}
ISLAND = {'troglodytes martinicensis': {(15, -62)},                                   # Kalinago Wren: Dominica
          'cynanthus lawrencei': {(21, -107)},                                        # Tres Marias Hummingbird
          'psittacara brevipes': {(18, -111), (18, -112)},                            # Socorro Parakeet
          'melopyrrha taylori': {(19, -82)},                                          # Grand Cayman Bullfinch
          'icterus dominicensis': box((17, 18, 19), range(-74, -68)) | {(18, -75)},   # Hispaniolan Oriole
          'anthracothorax aurulentus': box((17, 18), range(-68, -64)),                # Puerto Rican Mango (and the Virgin Islands)
          'chlorophonia sclateri': box((17, 18), range(-68, -65)),                    # Puerto Rican Euphonia
          'chlorophonia flavifrons': box(range(11, 19), range(-65, -58))}             # Lesser Antillean Euphonia
geo_n = 0
renamed = {}
def rekey(K, sci, squares, inside):          # K's counts become a new key named sci, in the squares (or everywhere but them)
    global geo_n
    geo_n += 1; nk = -(100000 + geo_n); moved = 0
    for sq, c in cells.items():
        if (sq in squares) != inside: continue
        for part in ('J', 'W', 'A'):
            if K in c[part]: c[part][nk] = c[part].pop(K); moved += 1; renamed[(sq, K)] = nk
        if c['wshare'] and K in c['wshare']: c['wshare'][nk] = c['wshare'].pop(K)
    names[str(nk)] = {'sci': sci, 'rank': 'SPECIES', 'family': None, 'order': None, 'status': 'named apart by island', 'vern': None}
    return moved
apart = []
for child, squares in ISLAND.items():
    row = aos.get(child)
    if not row: continue
    K = next((k for k, rows in syn_by_key.items() if row in rows), None)
    if K is None and syn_by_key.get(placed.get(child)): K = placed[child]          # the shared species goes by the island bird's name
    if K is None: continue
    held = norm((names.get(str(K)) or {}).get('sci'))
    others = [r for r in syn_by_key[K] if r is not row] + ([aos[held]] if held in aos and aos[held] is not row else [])
    if not others: continue
    if held == child:          # GBIF's own name for the shared species is the island bird: the one other species takes the rest
        if len(others) != 1: continue
        o = others[0]; moved = rekey(K, o['species'], squares, False); syn_by_key[K] = [r for r in syn_by_key[K] if r is not o]
        apart.append(f"{row['common_name']} kept in {len(squares)} squares, {o['common_name']} given {moved} entries elsewhere")
    else:
        moved = rekey(K, row['species'], squares, True); syn_by_key[K] = [r for r in syn_by_key[K] if r is not row]
        apart.append(f"{row['common_name']} given {moved} entries in {len(squares)} squares")
print('island birds named apart from the species they share a GBIF key with:', '; '.join(apart) or 'none', flush=True)
keys, akeys = count_keys()
# Which checklist species a GBIF key stands for. GBIF's backbone lumps some checklist species together (Northern Harrier
# inside Hen Harrier, Common Gallinule inside Common Moorhen), so one key can answer to several names. The bird takes the
# name that is not an accidental on this continent; the others are kept beside it, because the records cannot tell them apart.
def resolve(k, s, vern):
    direct = aos.get(s)
    cands = ([direct] if direct else []) + [r for r in syn_by_key.get(k, []) if r is not direct]
    cands = [r for r in cands if not r['status_extinct']]
    if not cands: return aos_by_common.get(norm(vern)), [], []
    live = sorted([r for r in cands if not r['status_accidental']] or cands, key=lambda r: seq[r['species']])
    # two or more regular species under one key: the entry is named for all of them, as eBird writes a slash
    return live[0], [r['common_name'] for r in live], [r['common_name'] for r in cands if r not in live]
# Species the checklist has split or renamed since the trait table was made take the measurements of the species they came out of.
AVO_ALIAS = {'numenius hudsonicus': 'numenius phaeopus', 'larus vegae': 'larus argentatus', 'astur atricapillus': 'accipiter gentilis', 'tyto furcata': 'tyto alba',
             'troglodytes musculus': 'troglodytes aedon', 'anthus chii': 'anthus lutescens', 'sturnella lilianae': 'sturnella magna', 'setophaga aestiva': 'setophaga petechia', 'vireo swainsoni': 'vireo gilvus',
             'sula brewsteri': 'sula leucogaster', 'troglodytes mesoleucus': 'troglodytes aedon', 'troglodytes musicus': 'troglodytes aedon', 'troglodytes grenadensis': 'troglodytes aedon',
             'troglodytes martinicensis': 'troglodytes aedon', 'troglodytes beani': 'troglodytes aedon', 'ramphocinclus sanctaeluciae': 'ramphocinclus brachyurus',
             'anthus japonicus': 'anthus rubescens', 'ardea coromanda': 'bubulcus ibis', 'myiarchus flavidior': 'myiarchus nuttingi',
             'cynanthus lawrencei': 'cynanthus latirostris', 'psittacara brevipes': 'psittacara holochlorus', 'melopyrrha taylori': 'melopyrrha nigra',
             'anthracothorax aurulentus': 'anthracothorax dominicus', 'chlorophonia sclateri': 'euphonia musica', 'chlorophonia flavifrons': 'euphonia musica',
             'chlorophonia musica': 'euphonia musica', 'icterus melanopsis': 'icterus dominicensis', **TAKEN, **PAIRED}
# Four Hawaiian birds the checklist keeps as living and the trait table, which holds only birds thought to survive, leaves out.
# Each takes the measurements of a living relative: the same genus for three, and for the Kauai Akialoa the Kauai Nukupuu, in
# whose genus (Hemignathus) the checklist's 7th edition placed the akialoas. Flagged K; the guide names the relative.
AVO_KIN = {'myadestes myadestinus': 'myadestes obscurus', 'paroreomyza flammea': 'paroreomyza montana', 'akialoa stejnegeri': 'hemignathus hanapepe', 'loxops wolstenholmei': 'loxops coccineus'}
# Two birds from beyond the checklist that the trait table does not hold under GBIF's name. Each takes the measurements of the
# species its North American records were long lumped with, flagged K like the Hawaiian four (Jason, 12-21: "all the birds
# should get accurate body measurements"; these are a relative's, and the guide says so).
AVO_KIN_BEYOND = {'tyto javanica': ('tyto alba', 'Barn Owl (Tyto alba, as AVONET\'s eBird taxonomy holds it)'),
                  'himantopus melanurus': ('himantopus mexicanus', 'Black-necked Stilt (Himantopus mexicanus)')}
# The same species under an older genus in the trait table (not a split, so not flagged).
AVO_SYN = dict(SAME)
# A species GBIF keeps apart and the checklist does not: its records are read as the checklist species.
GBIF_AS = {'melanerpes santacruzi': 'melanerpes aurifrons', 'elaenia cherriei': 'elaenia fallax', 'empidonax occidentalis': 'empidonax difficilis',
           'setophaga auduboni': 'setophaga coronata', 'formicivora intermedia': 'formicivora grisea',
           **{old: new for new, old in {**SAME, **TAKEN}.items()}, **EBIRD_AS, 'accipiter gentilis': 'astur atricapillus', 'bubulcus coromandus': 'ardea coromanda',
           # Names GBIF's backbone keeps as species and the checklist does not: each is a bird the checklist
           # holds inside another species, or under another name. Found by listing every species-rank name with
           # records on the map that came out as no bird of the game (out/off_checklist*.json). Left unmapped
           # because the records could belong to more than one checklist species: Troglodytes troglodytes
           # (Winter or Pacific Wren), Pica pica, Lanius excubitor, Anthus spinoletta, Motacilla flava,
           # Momotus momota, Basileuterus tristriatus, Puffinus assimilis, Pterodroma feae.
           'acanthis hornemanni': 'acanthis flammea', 'corvus caurinus': 'corvus brachyrhynchos',
           'passerella megarhyncha': 'passerella iliaca', 'passerella schistacea': 'passerella iliaca',
           'passerella unalaschcensis': 'passerella iliaca', 'thalasseus acuflavidus': 'thalasseus sandvicensis',
           'glaucidium californicum': 'glaucidium gnoma', 'glaucidium hoskinsii': 'glaucidium gnoma',
           'glaucidium cobanense': 'glaucidium gnoma', 'amazilia cyanocephala': 'saucerottia cyanocephala',
           'kittacincla malabarica': 'copsychus malabaricus', 'aulacorhynchus caeruleogularis': 'aulacorhynchus prasinus',
           'ramphocelus icteronotus': 'ramphocelus flammigerus', 'sittasomus griseus': 'sittasomus griseicapillus',
           'xenops genibarbis': 'xenops mexicanus', 'phaethornis superciliosus': 'phaethornis longirostris',
           'trogon violaceus': 'trogon caligatus', 'notharchus macrorhynchos': 'notharchus hyperrhynchus',
           'saucerottia saucerottei': 'saucerottia hoffmanni', 'pampa excellens': 'pampa curvipennis',
           'geothlypis bairdi': 'geothlypis semiflava', 'lampornis cinereicauda': 'lampornis castaneoventris',
           'hylophilus viridiflavus': 'hylophilus flavipes', 'deconychura longicauda': 'deconychura typica',
           'platyrinchus albogularis': 'platyrinchus mystaceus', 'corapipo leucorrhoa': 'corapipo altera',
           'sporophila americana': 'sporophila corvina', 'leptotila battyi': 'leptotila plumbeiceps',
           'saxicola stejnegeri': 'saxicola maurus', 'fulica caribaea': 'fulica americana',
           'thamnophilus punctatus': 'thamnophilus atrinucha', 'myrmeciza immaculata': 'hafferia zeledoni',
           'onychorhynchus mexicanus': 'onychorhynchus coronatus', 'stelgidopteryx ridgwayi': 'stelgidopteryx serripennis'}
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

# Visitors the checklist does not hold: strays from other continents, birds at the edge of their range, escapes from cages,
# parks and zoos. They were left out as strays and escapes the checklist does not count, until Jason, 12-20: "For the non
# checklist birds - why not? Give people some extra weirdness and wonder". They come in as visitors (flag X; the field guide
# says what they are), except hybrids, which are not species; anything the checklist counts extinct; and the names whose
# records here are a checklist bird under GBIF's older lumping, which would put the same birds in twice.
WONDER = True
LUMPED_HERE = {'troglodytes troglodytes': 'Winter and Pacific Wrens', 'lanius excubitor': 'Northern Shrike', 'motacilla flava': 'Eastern Yellow Wagtail',
               'anthus spinoletta': 'American Pipit', 'pica pica': 'Black-billed Magpie', 'puffinus assimilis': "the checklist's small shearwaters",
               'pandion cristatus': 'Osprey', 'momotus momota': "the checklist's motmots", 'basileuterus tristriatus': "the checklist's three-striped warblers",
               'pterodroma feae': "the checklist's Atlantic gadfly petrels"}   # the nine names in GBIF_AS's note above, and the Eastern Osprey
def WONDER_OFF(sci):
    s = norm(sci)
    return ' x ' in s or s in LUMPED_HERE or bool(aos.get(s) and aos[s]['status_extinct'])
birds, miss, no_avonet = [], collections.Counter(), []
dropped_v = []
allk = collections.Counter(keys); allk.update(akeys)
for k, wt in allk.most_common():
    nm = names.get(str(k))
    if not nm or nm.get('rank') != 'SPECIES' or not nm.get('sci'): miss['not a species'] += 1; continue
    sci = nm['sci']; s = norm(sci)
    s = GBIF_AS.get(s, s)
    a, slash, also = resolve(k, s, nm.get('vern'))
    if not a and k not in keys and k not in newcomers and (WONDER_OFF(sci) or not WONDER): miss['a visitor not on the AOS checklist'] += 1; dropped_v.append([sci, nm.get('vern'), round(wt, 4)]); continue      # strays and escapes the checklist does not count
    common = ' / '.join(slash) if len(slash) > 1 else a['common_name'] if a else nm.get('vern')
    if common and not a: common = ' '.join(w[:1].upper() + w[1:] for w in common.split(' '))   # GBIF writes some in lower case: "peach-fronted conure"
    if not common: miss['no English name'] += 1; continue
    c = norm(common)
    v = avo.get(s) or avo.get(AVO_SYN.get(s, '')) or (avo.get(norm(a['species'])) if a else None) or (avo.get(AVO_SYN.get(norm(a['species']), '')) if a else None) or (avo.get(AVO_ALIAS.get(norm(a['species']), '')) if a else None)
    stood_in = bool(a and not (avo.get(s) or avo.get(norm(a['species'])) or avo.get(AVO_SYN.get(s, '')) or avo.get(AVO_SYN.get(norm(a['species']), ''))) and v)
    kin = None
    if not v and a and norm(a['species']) in AVO_KIN:
        kin = AVO_KIN[norm(a['species'])]; v = avo.get(kin); stood_in = False
        kin = f"{aos[kin]['common_name']} ({aos[kin]['species']})" if v and kin in aos else None
    if not v and not a and s in AVO_KIN_BEYOND:
        v = avo.get(AVO_KIN_BEYOND[s][0]); kin = AVO_KIN_BEYOND[s][1] if v else None
    if not v: miss['no AVONET row'] += 1; no_avonet.append(a['species'] if a else sci); continue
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
    if a and a['status_hawaiian']: flags += 'H'
    if not a: flags += 'X'          # not on the AOS checklist under this name
    if stood_in: flags += 'S'       # measurements are those of the species it was split from
    if k in rescued and k not in keys: flags += 'O' if rescued[k] else 'R'      # on the map only by the rescue pass; O = nothing since 2005
    if k in published: flags += 'P'      # on the map only at the place the checklist gives for its record
    if kin: flags += 'K'                 # measurements are a living relative's
    birds.append({'key': k, 'name': common, 'sci': (a['species'] if a else sci), 'family': (a['family'] if a else nm.get('family')), 'order': (a['order'] if a else nm.get('order')),
                  'mass': mass, 'hab': HAB.index(v['Habitat']) if v['Habitat'] in HAB else -1, 'dens': int(v['Habitat.Density']) if v['Habitat.Density'].isdigit() else 0,
                  'niche': NICHE.index(v['Trophic.Niche']) if v['Trophic.Niche'] in NICHE else -1, 'life': LIFE.index(v['Primary.Lifestyle']) if v['Primary.Lifestyle'] in LIFE else -1,
                  'mig': int(v['Migration']) if v['Migration'].isdigit() else 0, 'nest': bits if has_nest else -1,
                  'clutch': clutch, 'broods': broods, 'beak': num(v['Beak.Length_Culmen']), 'tarsus': num(v['Tarsus.Length']), 'tail': num(v['Tail.Length']), 'wing': num(v['Wing.Length']),
                  'hwi': num(v['Hand-Wing.Index']), 'bdepth': num(v['Beak.Depth']), 'song': sg[:3] if sg else None, 'flags': flags, 'also': also, 'slash': slash if len(slash) > 1 else [], 'wt': wt,
                  'placed': published.get(k), 'kin': kin})
print('birds', len(birds), '| dropped', dict(miss), flush=True)
if no_avonet: print('no row in AVONET under any name tried:', ', '.join(no_avonet), flush=True)
# two GBIF keys can land on one checklist species: merge
by_sci = {}
for b in birds:
    if b['sci'] in by_sci: o = by_sci[b['sci']]; o['alias'].append(b['key']); o['wt'] += b['wt']; o['also'] = sorted(set(o['also']) | set(b['also']))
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

# ---- cells: per square, species indexes ascending with a 4-level frequency class, whether a nester stays the winter, and its part
def fclass(share): return 3 if share >= 0.01 else 2 if share >= 0.003 else 1 if share >= 0.001 else 0
# A visitor's share is of a whole year's records, of which it is present for a few weeks: the same four steps, a tenth as high.
# The lowest class is then the strays: under one record in thirty thousand.
def vclass(share): return 3 if share >= 0.001 else 2 if share >= 0.0003 else 1 if share >= 0.00003 else 0
packed = {}
nores = 0; lone_added = 0; sed_added = 0
# ---- a second witness for the nesting lists: the Breeding Bird Survey (bbs_nesters.py), four routes in five.
# A bird found on a survey route in the square, year after year in June, nests there, whatever the GBIF records say:
# it joins the square's nesters, or moves to them from the winter birds or the visitors.
SURVEY_AS = {'Warbling Vireo': 'western warbling-vireo', 'Great Egret': 'american egret', 'Willet': 'prairie willet',
             'Yellow Warbler': 'yellow warbler', 'Herring Gull': 'american herring gull'}
survey = json.load(open(f'{out}/bbs_nesters.json')) if os.path.exists(f'{out}/bbs_nesters.json') else {}
name2idx = {}
for i, b in enumerate(birds):
    name2idx[b['sci'].lower()] = i
    for n in b['name'].split(' / '): name2idx[n.lower()] = i
def survey_idx(tag):
    sci, name = tag.split('|')
    return name2idx.get(SURVEY_AS[name]) if name in SURVEY_AS else name2idx.get(sci, name2idx.get(name.lower()))
sv = {'new to the square': 0, 'moved from the winter birds': 0, 'moved from the visitors': 0, 'already nesting': 0, 'no such bird': 0, 'squares': 0}
for (lat, lon), c in cells.items():
    part = {}      # index -> [share, part, january share]
    for kind, lst in ((0, c['J']), (1, c['W']), (2, c['A'])):
        for k, sh in lst.items():
            i = key2idx.get(k)
            if i is None: continue
            if i not in part or part[i][1] > kind: part[i] = [sh + (part[i][0] if i in part and part[i][1] == kind else 0), kind, 0.0]
            elif part[i][1] == kind: part[i][0] += sh
    if c['wshare'] is not None:
        for k, sh in c['wshare'].items():
            i = key2idx.get(k)
            if i in part and part[i][1] == 0: part[i][2] += sh
    elif c['J']: nores += 1
    # stays the winter: at least a quarter as large a share of the January records as of the June ones.
    # Where a square has too few January records to say, fall back on AVONET's "sedentary".
    res = lambda i, p: int(p[3] or ((p[2] >= 0.25 * p[0]) if c['wshare'] is not None else birds[i]['mig'] == 1)) if p[1] == 0 else 0
    for p in part.values(): p.append(0)
    if f'{lat},{lon}' in survey:
        sv['squares'] += 1
        for tag, share in survey[f'{lat},{lon}'].items():
            i = survey_idx(tag)
            if i is None: sv['no such bird'] += 1; continue
            sh = 0.003 if share >= 0.8 else 0.001      # found four years in five: common; less often: uncommon
            if i not in part: part[i] = [sh, 0, 0.0, 0]; sv['new to the square'] += 1
            elif part[i][1] == 1: part[i] = [sh, 0, part[i][0], 1]; sv['moved from the winter birds'] += 1   # there in January too: it stays
            elif part[i][1] == 2: part[i] = [sh, 0, 0.0, 0]; sv['moved from the visitors'] += 1
            else: sv['already nesting'] += 1
    if c.get('lone'):
        # the island's sedentary birds nest there, whatever month they were written down in (when the whole block is lone islands)
        block = [(lat // 2 * 2 + j, lon // 2 * 2 + i) for j in (0, 1) for i in (0, 1)]
        if all(q in lone for q in block if q in onmap):
            for i, p in part.items():
                if p[1] > 0 and birds[i]['mig'] == 1 and 'A' not in birds[i]['flags'] and 'N' not in birds[i]['flags']: p[1] = 0; p[3] = 1; lone_added += 1
    # A sedentary bird on the square's own January list is there all year, so it nests there though June's records missed it.
    # (Not done for the visitors: those are known only by two-degree block.) The count of nesters before this step is kept,
    # so that a thin square still borrows its summer birds from a neighbour and does not make do with its residents.
    nb = sum(1 for p in part.values() if p[1] == 0)
    for i, p in part.items():
        if p[1] == 1 and birds[i]['mig'] == 1 and not any(f in birds[i]['flags'] for f in 'ANXIORP'): p[2] = p[0]; p[1] = 0; p[3] = 1; sed_added += 1
    if part or c.get('lone'): packed[f'{lat},{lon}'] = {'nb': nb, 'n': round(c['jt']), 'nj': round(c['wt']), 'na': round(c['at']), 'lone': int(bool(c.get('lone'))), 'sp': sorted((i, (vclass if p[1] == 2 else fclass)(p[0]), res(i, p), p[1]) for i, p in part.items())}
print('squares with a June list and no January list', nores, '| lone islands with a short June list', sum(1 for c in cells.values() if c.get('lone')), '| sedentary birds added to them as nesters', lone_added)
print('breeding bird survey:', sv)
print('sedentary birds on a January list moved to the nesters', sed_added)
sv['sedentary birds on a January list moved to the nesters'] = sed_added
json.dump(sv, open(f'{out}/bbs_added.json', 'w'))
json.dump(packed, open(f'{out}/cells.json', 'w'))
used = set(i for c in packed.values() for i, *_ in c['sp'])

# ---- by biome. The June and January lists are fetched square by square and the whole-year lists block by block, and a bird
# with one June record is on the square's list only if the block's whole-year list also has it. So ask, region by region:
# of the checklist birds with any June or January record in a square of the region, is each on a list of some square there?
tab = eco['table']
def regions_of(sq):
    J0 = (int(eco['latB']) - sq[0] - 1) * n4; I0 = (sq[1] - int(eco['lonA'])) * n4
    return {eco['grid'][(J0 + j) * eco['cols'] + I0 + i] for j in range(n4) for i in range(n4)} - {0}
want = collections.defaultdict(set); have = collections.defaultdict(set); nsq = collections.Counter(); offlist = set()
for sq in onmap:
    rs = regions_of(sq)
    h = {i for i, *_ in packed.get(f'{sq[0]},{sq[1]}', {'sp': []})['sp']}
    w = set()
    for k in rawk.get(sq, ()):
        i = key2idx.get(renamed.get((sq, k), k))
        if i is None: offlist.add(k)
        else: w.add(i)
    for r in rs: want[r] |= w; have[r] |= h; nsq[r] += 1
rows_r = []; l1w = collections.defaultdict(set); l1h = collections.defaultdict(set); l1n = collections.Counter()
for r in sorted(nsq, key=lambda r: (tab[r]['l1'], tab[r]['c'])):
    miss = sorted(birds[i]['name'] for i in want[r] - have[r])
    rows_r.append([tab[r]['c'], tab[r]['n'], tab[r]['l1'], nsq[r], len(want[r]), len(want[r] & have[r]), len(have[r]), miss])
    l1w[tab[r]['l1']] |= want[r]; l1h[tab[r]['l1']] |= have[r]; l1n[tab[r]['l1']] += 1
l1names = json.load(open(os.path.join(os.path.dirname(ecof), 'eco_names.json')))['l1']
rows_1 = [[l, l1names[str(l)].title(), l1n[l], len(l1w[l]), len(l1w[l] & l1h[l]), len(l1h[l]), sorted(birds[i]['name'] for i in l1w[l] - l1h[l])] for l in sorted(l1n)]
json.dump({'regions': rows_r, 'l1': rows_1}, open(f'{out}/biome_coverage.json', 'w'), ensure_ascii=False)
short_r = [r for r in rows_r if r[7]]
print('by biome:', len(rows_r), 'regions in', len(rows_1), 'kinds of country | regions where a checklist bird with a June or January record is on no list there:', len(short_r),
      '| such birds in all', sum(len(r[7]) for r in rows_r), '| keys recorded and not birds of the checklist', len(offlist), flush=True)
print('   not birds of the checklist:', collections.Counter((names.get(str(k)) or {}).get('rank') or 'no name' for k in offlist).most_common(), flush=True)
print('   of species rank:', '; '.join(sorted(f"{(names.get(str(k)) or {}).get('sci')} ({(names.get(str(k)) or {}).get('vern')})" for k in offlist if (names.get(str(k)) or {}).get('rank') == 'SPECIES')), flush=True)
offn = collections.Counter(); offq = collections.Counter()
for sq_ in onmap:
    for src_ in (june, jan):
        for k_, c_ in src_.get(sq_, (0, {}))[1].items():
            if k_ in offlist: offn[k_] += c_; offq[k_] += 1
json.dump(dropped_v, open(f'{out}/off_checklist_visitors.json', 'w'), ensure_ascii=False)
json.dump(sorted(([(names.get(str(k)) or {}).get('sci'), (names.get(str(k)) or {}).get('vern'), round(offn[k]), offq[k], k] for k in offlist), key=lambda r: -r[2]), open(f'{out}/off_checklist.json', 'w'), ensure_ascii=False)
for r in short_r[:12]: print('   ', r[0], r[1], '|', r[4], 'recorded,', len(r[7]), 'missing:', ', '.join(r[7][:6]), flush=True)
for r in rows_1: print('   ', r[0], r[1], '| regions', r[2], '| recorded in June or January', r[3], '| of them on a list', r[4], '| on a list in all', r[5], flush=True)

# ---- the checklist against the game: every living species, in or with the reason it is not
insci = {norm(b['sci']): b for i, b in enumerate(birds) if i in used}
within = {}
for i, b in enumerate(birds):
    if i in used:
        for n in b['also']: within[norm(n)] = b['name']
        for n in b['slash']: within[norm(n)] = b['name']
seen_keys = set(allk)
k_of = collections.defaultdict(set)
for k, n in names.items():
    if n and n.get('sci'): k_of[norm(n['sci'])].add(int(k))
for sci, v in match.items():          # a HIGHERRANK match is a genus, not this species
    if v and v.get('key') and v.get('type') in ('EXACT', 'FUZZY'): k_of[norm(sci)].add(int(v['key']))
rows = []; tally = collections.Counter()
for r in aos.values():
    if r['status_extinct']: tally['extinct, left out'] += 1; continue
    sn = norm(r['species'])
    flags = ''.join(f for f, col in (('A', 'status_accidental'), ('H', 'status_hawaiian'), ('I', 'status_introduced'), ('N', 'status_nonbreeding')) if r[col])
    if sn in insci and insci[sn].get('placed'): why = 'in, at the place the checklist gives for its record: ' + insci[sn]['placed']
    elif sn in insci and not insci[sn]['slash']: why = 'in'
    elif norm(r['common_name']) in within: why = 'in, inside the entry for ' + within[norm(r['common_name'])] + ': GBIF does not keep their records apart'
    elif sn in insci: why = 'in'
    elif r['species'] in RESCUE_SKIP: why = 'not placed: ' + RESCUE_SKIP[r['species']]
    elif r['species'] in no_avonet: why = 'no row in the trait table'
    elif not k_of.get(sn): why = 'GBIF has no species of this name'
    elif not (k_of[sn] & seen_keys): why = 'no record in any square with land on the map, 2005 to 2026'
    else: why = 'recorded, but lost in the join'
    tally[why.split(':')[0].split(' inside the entry')[0]] += 1
    rows.append([r['common_name'], r['species'], flags, why])
json.dump({'living': len(rows), 'in': tally['in'], 'tally': dict(tally), 'species': rows}, open(f'{out}/aos_coverage.json', 'w'), ensure_ascii=False)
print('AOS checklist, living species', len(rows), '|', dict(tally), flush=True)
sizes = [len(c['sp']) for c in packed.values()]
nest_sizes = [sum(1 for x in c['sp'] if x[3] == 0) for c in packed.values() if any(x[3] == 0 for x in c['sp'])]
print('cells packed', len(packed), '| species per cell: median', statistics.median(sizes), 'max', max(sizes), '| nesters per cell with a June list: median', statistics.median(nest_sizes), 'max', max(nest_sizes), '| pairs', sum(sizes), '| birds used', len(used), 'of', len(birds), flush=True)
