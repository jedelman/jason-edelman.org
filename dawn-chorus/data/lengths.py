# Published total lengths of the game's birds, to check that the portraits are drawn to scale (test/places.mjs).
# usage: python3 -I lengths.py <raw dir> <out dir with birds.json> <data dir>
# raw/amniote/Data_Files/Amniote_Database_Aug_2015.csv: Myhrvold et al. 2015, An amniote life-history database to
# perform comparative analyses with birds, mammals, and reptiles, Ecology 96:3109 (doi:10.1890/15-0846R.1).
# Its metadata says "Copyright restrictions: None" and asks that the data paper be cited. For birds its adult_svl_cm
# column holds total length, bill tip to tail tip, whatever the name says: the robin's is 26.5 cm, the bald eagle's 80.
import sys, os, csv, json
raw, out, dest = sys.argv[1], sys.argv[2], sys.argv[3]
game = {b['sci'] for b in json.load(open(f'{out}/birds.json'))['birds']}
L = {}
for r in csv.DictReader(open(f'{raw}/amniote/Data_Files/Amniote_Database_Aug_2015.csv', encoding='latin-1')):
    if r['class'] != 'Aves': continue
    sci, v = r['genus'] + ' ' + r['species'], float(r['adult_svl_cm'])
    if v > 0 and sci in game: L[sci] = round(v * 10, 1)
about = ('Total length in mm, bill tip to tail tip, of the game\'s birds that the Amniote Life History Database lists '
         '(Myhrvold et al. 2015, Ecology 96:3109; its adult_svl_cm column, which for birds holds total length). '
         'Used only by test/places.mjs, to check that the portraits are drawn to scale.')
with open(os.path.join(dest, 'lengths.json'), 'w', encoding='utf-8') as f:
    json.dump({'about': about, 'mm': dict(sorted(L.items()))}, f, ensure_ascii=False, indent=0)
print('lengths for', len(L), 'of', len(game), 'birds')
