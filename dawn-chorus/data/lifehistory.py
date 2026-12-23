# How long each bird sits on its eggs and keeps its young, and which parent does it.
# usage: python3 -I lifehistory.py <raw dir> <out dir with birds.json> <data dir>
#
# Days: raw/amniote/Data_Files/Amniote_Database_Aug_2015.csv, incubation_d and fledging_age_d. Myhrvold et al. 2015,
# An amniote life-history database to perform comparative analyses with birds, mammals, and reptiles, Ecology 96:3109
# (doi:10.1890/15-0846R.1); its metadata says "Copyright restrictions: None" and asks that the data paper be cited.
# For a precocial bird fledging_age_d is the age the young first fly, long after they left the nest on foot.
#
# Care: raw/wang/src.xlsx, the Source Data file of Wang et al. 2023, Sex differences in avian parental care patterns vary
# across the breeding cycle, Nature Communications 14:6980 (doi:10.1038/s41467-023-42767-5), CC BY 4.0. Its sheet
# "Fig 1 & Fig 2" gives for 1,533 species who builds the nest, who incubates and who feeds the young, each female, male or
# pair ("incubator2" and "provisoner2", where helpers at the nest are counted as the pair).
#
# A bird missing from a table takes the middle of its genus, then of its family, then of its order (days), or, for care,
# its genus's answer where at least three quarters of its measured species agree, else the answer of at least half its
# family's (three or more measured), else of half its order's (two or more), else both parents, the commonest
# arrangement (81% of species: Cockburn 2006, Proc. R. Soc. B 273:1375). The source letter says which.
import sys, os, csv, json, statistics, collections
raw, out, dest = sys.argv[1], sys.argv[2], sys.argv[3]
birds = json.load(open(f'{out}/birds.json'))['birds']

# ---- days
days = {}
gen_d, fam_d, ord_d = (collections.defaultdict(lambda: ([], [])) for _ in range(3))
for r in csv.DictReader(open(f'{raw}/amniote/Data_Files/Amniote_Database_Aug_2015.csv', encoding='latin-1')):
    if r['class'] != 'Aves': continue
    def num(k):
        try:
            v = float(r[k]); return v if v > 0 else None
        except ValueError: return None
    inc, fl = num('incubation_d'), num('fledging_age_d')
    sci = f"{r['genus']} {r['species']}"
    days[sci] = (inc, fl)
    for tbl, key in ((gen_d, r['genus']), (fam_d, r['family']), (ord_d, r['order'])):
        if inc: tbl[key][0].append(inc)
        if fl: tbl[key][1].append(fl)

def day_for(b, k):
    v = days.get(b['sci'], (None, None))[k]
    if v: return round(v, 1), 's'
    for tbl, key, src in ((gen_d, b['sci'].split()[0], 'g'), (fam_d, b['family'], 'f'), (ord_d, b['order'], 'o')):
        a = tbl.get(key)
        if a and a[k]: return round(statistics.median(a[k]), 1), src
    return (12.0 if k == 0 else 12.0), 'd'

# ---- care
import openpyxl
ws = openpyxl.load_workbook(f'{raw}/wang/src.xlsx', read_only=True)['Fig 1 & Fig 2']
rows = list(ws.iter_rows(values_only=True)); H = rows[0]
L = {'female': 'f', 'male': 'm', 'pair': 'p'}
# orders as the game's own taxonomy draws them: the care table's Caprimulgiformes hold the hummingbirds, whose females raise
# their young alone, and a nightjar must not inherit that
fam2ord = {b['family']: b['order'] for b in birds}
care, gen_c, fam_c, ord_c = {}, collections.defaultdict(list), collections.defaultdict(list), collections.defaultdict(list)
for row in rows[1:]:
    r = dict(zip(H, row))
    if not r['Scinam_HBW'] or r['incubator2'] not in L or r['provisoner2'] not in L: continue
    c = L[r['incubator2']] + L[r['provisoner2']]
    for k in ('Scinam_HBW', 'scinam_Jetz'):
        if r[k]: care[r[k].replace('_', ' ')] = c
    gen_c[r['Scinam_HBW'].split('_')[0]].append(c); fam_c[r['family']].append(c); ord_c[fam2ord.get(r['family'], (r['Order'] or '').capitalize())].append(c)

def agree(a, n, share):
    if len(a) < n: return None
    c, k = collections.Counter(a).most_common(1)[0]
    return c if k >= share * len(a) else None

def care_for(b):
    for s in [b['sci']] + list(b.get('also') or []):
        if s in care: return care[s], 's'
    for tbl, key, n, share, src in ((gen_c, b['sci'].split()[0], 2, 0.75, 'g'), (fam_c, b['family'], 3, 0.5, 'f'), (ord_c, b['order'].capitalize(), 2, 0.5, 'o')):
        c = agree(tbl.get(key, []), n, share)
        if c: return c, src
    return 'pp', 'd'

life, tally = {}, collections.Counter()
for b in birds:
    (inc, si), (fl, sf), (c, sc) = day_for(b, 0), day_for(b, 1), care_for(b)
    life[b['sci']] = [inc, fl, c, si + sf + sc]
    tally['inc ' + si] += 1; tally['fl ' + sf] += 1; tally['care ' + sc] += 1; tally['care=' + c] += 1
json.dump({'about': 'Per species: [incubation days, days to fledging, care (who incubates, who feeds: f female, m male, p both), '
           'sources (s species, g genus, f family, o order, d default) for the three]. Days from Myhrvold et al. 2015 (Ecology 96:3109); '
           'care from Wang et al. 2023 (Nature Communications 14:6980, CC BY 4.0). Written by data/lifehistory.py.',
           'life': life}, open(f'{dest}/lifehistory.json', 'w'), separators=(',', ':'))
print(len(life), dict(sorted(tally.items())))
