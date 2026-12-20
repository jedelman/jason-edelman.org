# The birds a small country's own bird list names that no open record puts on any of its squares, frozen into
# listed-on-word.json so that universe.py can put them on that country's squares as visitors, labelled as there on the
# list's word. "Small" is three squares or fewer: there every square is near anywhere the bird could be. In a larger
# country the list says nothing about where, so those pairs stay off the map's squares.
# The file is frozen rather than read live because country_check.py, run after universe.py, would stop counting a pair
# as unplaced once it is placed, and the next build would drop it again.
#   python3 listed_on_word.py <raw dir> <out dir> <listed-on-word.json>
import sys, json, glob
raw, out, dest = sys.argv[1], sys.argv[2], sys.argv[3]
MAX_SQUARES = 3
res = json.load(open(f'{out}/country_residue.json')); sq = json.load(open(f'{out}/country_squares.json'))
country = {}
for ln in open(f'{raw}/resolve/countryInfo.txt', encoding='utf-8'):
    if ln.startswith('#'): continue
    p = ln.rstrip('\n').split('\t'); country[p[0]] = p[4]
second = {}
for f in glob.glob(f'{raw}/country_second/*.json'):
    x = json.load(open(f)); second[(x['cc'], x['name'])] = x
rows, left = [], {}
for cc, name, why, n, newest in res['pairs']:
    squares = sq.get(cc, [])
    if not squares or len(squares) > MAX_SQUARES: left[cc] = left.get(cc, 0) + 1; continue
    x = second.get((cc, name))
    if not x: print('no lookup for', cc, name); continue
    rows.append([cc, country.get(cc, cc), name, x['sci'], int(x['key']), why, sorted(squares)])
rows.sort()
json.dump({'about': 'Birds a country\'s own bird list names (English Wikipedia, "List of birds of ...", species tagged accidental, vagrant, rare, '
           'hypothetical or extinct left out) that no open record puts on any square of that country, in countries of at most '
           f'{MAX_SQUARES} squares. universe.py puts each on every square of its country as a visitor, and the field guide says it is there on '
           'the list\'s word. Rows are [country code, country, bird, scientific name, GBIF key, why no record placed it, squares]. '
           '"leftOff" counts the pairs in larger countries, which stay off. Written by data/listed_on_word.py.',
           'maxSquares': MAX_SQUARES, 'rows': rows, 'leftOff': dict(sorted(left.items()))}, open(dest, 'w'), indent=0, ensure_ascii=False)
print(len(rows), 'pairs placed on the list\'s word;', sum(left.values()), 'left off in', len(left), 'larger countries')
