# Country bird lists from English Wikipedia, one request a country, two seconds apart.
#
#   python3 wiki_lists.py raw/wiki
#
# Each "List of birds of X" page says it follows the AOS Check-list and takes its species from Bird Checklists of the
# World (Avibase, D. Lepage), and tags accidentals (A) and introduced birds (I). Text is CC BY-SA; only counts and the
# names of birds not found are kept in the repository (country_check.py), not the pages.
import os, sys, time, urllib.parse, urllib.request
dest = sys.argv[1]; os.makedirs(dest, exist_ok=True)
PAGES = {'MX': 'Mexico', 'GT': 'Guatemala', 'BZ': 'Belize', 'SV': 'El Salvador', 'HN': 'Honduras', 'NI': 'Nicaragua', 'CR': 'Costa Rica', 'PA': 'Panama',
         'CU': 'Cuba', 'JM': 'Jamaica', 'HT': 'Haiti', 'DO': 'the Dominican Republic', 'PR': 'Puerto Rico', 'BS': 'the Bahamas', 'KY': 'the Cayman Islands',
         'BM': 'Bermuda', 'GL': 'Greenland', 'HI': 'Hawaii', 'AG': 'Antigua and Barbuda', 'BB': 'Barbados', 'DM': 'Dominica', 'GD': 'Grenada', 'GP': 'Guadeloupe',
         'MQ': 'Martinique', 'MS': 'Montserrat', 'KN': 'Saint Kitts and Nevis', 'LC': 'Saint Lucia', 'VC': 'Saint Vincent and the Grenadines',
         'TC': 'the Turks and Caicos Islands', 'VG': 'the British Virgin Islands', 'VI': 'the United States Virgin Islands', 'AI': 'Anguilla'}
def get(title):
    url = 'https://en.wikipedia.org/w/index.php?' + urllib.parse.urlencode({'title': title, 'action': 'raw'})
    req = urllib.request.Request(url, headers={'User-Agent': 'dawn-chorus-data-build/1.0 (bird game; one request per country)'})
    return urllib.request.urlopen(req, timeout=40).read().decode('utf-8')
for code, name in PAGES.items():
    f = f'{dest}/{code}.txt'
    if os.path.exists(f) and os.path.getsize(f) > 2000: continue
    try:
        t = get(f'List of birds of {name}')
        if t.lstrip().upper().startswith('#REDIRECT'):
            time.sleep(2); t = get(t.split('[[')[1].split(']]')[0])
        open(f, 'w', encoding='utf-8').write(t); print(code, name, len(t), flush=True)
    except Exception as e: print(code, name, 'FAILED', e, flush=True)
    time.sleep(2)
