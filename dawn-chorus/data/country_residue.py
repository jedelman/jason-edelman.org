# Says why each bird a country's list names is still on no square of that country, from what gbif_country_second.py found.
#   python3 country_residue.py raw out        (writes out/country_residue.json; copy to country-residue.json)
import sys, json, glob, collections
raw, out = sys.argv[1], sys.argv[2]
still = {(cc, name) for cc, name, _, _ in json.load(open(f'{out}/country_absent.json'))}
rows, tally = [], collections.Counter()
opn = lambda r: r[4].startswith('by/') or r[4].startswith('zero/')          # CC BY or CC0: the licences the game's lists are built from
loc = lambda r: r[0] is not None and r[1] is not None and not r[6]          # has a position, and GBIF does not flag it as outside the country
yr = lambda rs: max([r[2] or 0 for r in rs] or [0])
for f in sorted(glob.glob(f'{raw}/country_second/*.json')):
    x = json.load(open(f)); R = x['records']
    if (x['cc'], x['name']) not in still: continue
    ol = [r for r in R if opn(r) and loc(r)]; ou = [r for r in R if opn(r) and not loc(r)]; nc = [r for r in R if not opn(r)]
    if not R: why = 'no record of the bird in the country'
    elif ol and yr(ol) >= 1950: why = 'an open record since 1950, too far offshore for a land square'
    elif (ol or ou) and yr(ol + ou) >= 1950: why = 'open records since 1950, none with a usable position'
    elif nc and yr(nc) >= 1950: why = 'records since 1950 only under a non-commercial licence, not used'
    elif ol or ou: why = 'open records, the newest before 1950 or undated'
    else: why = 'records only under a non-commercial licence, the newest before 1950 or undated'
    tally[why] += 1; rows.append([x['cc'], x['name'], why, len(R), yr(R) or None]); still.discard((x['cc'], x['name']))
# 'squares' in the file: the game's squares of each country named, for residue_by_biome.mjs
for cc, name in sorted(still): tally['not asked'] += 1; rows.append([cc, name, 'not asked', 0, None])
json.dump({'about': 'Each bird a country\'s list names that is on no list of a square of that country in the game, with what GBIF holds of it there '
                    '(gbif_country_second.py: any licence, located or not, under every name the records may be filed by). '
                    'Rows are [country, bird, why it is not placed, GBIF records of it in the country (up to 300 a name), newest year]. Written by data/country_residue.py.',
           'tally': dict(tally.most_common()), 'pairs': rows,
           'squares': json.load(open(f'{out}/country_squares.json'))}, open(f'{out}/country_residue.json', 'w'), indent=0, ensure_ascii=False)
for k, v in tally.most_common(): print(v, k)
