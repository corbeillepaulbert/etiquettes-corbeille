#!/usr/bin/env python3
"""Compare deux dossiers de captures (même nom de fichier). Usage : comparer-captures.py AVANT APRES [préfixe…]
Affiche, pour chaque image, le nombre de pixels différents ; 0 partout = rien n'a changé."""
import sys, os
from PIL import Image, ImageChops
a, b = sys.argv[1], sys.argv[2]; pref = tuple(sys.argv[3:]) or ('',)
diff = 0
for f in sorted(os.listdir(a)):
    if not f.endswith('.png') or not f.startswith(pref): continue
    if not os.path.exists(os.path.join(b, f)): print('absent', f); diff += 1; continue
    x, y = Image.open(os.path.join(a, f)).convert('RGB'), Image.open(os.path.join(b, f)).convert('RGB')
    if x.size != y.size: print('taille', f, x.size, y.size); diff += 1; continue
    d = ImageChops.difference(x, y); n = sum(1 for p in d.getdata() if p != (0, 0, 0))
    print(('IDENTIQUE ' if not n else 'DIFFÉRENT ') + f + (f' ({n} pixels, zone {d.getbbox()})' if n else ''))
    diff += bool(n)
print('Aucune différence.' if not diff else f'{diff} image(s) différente(s).'); sys.exit(1 if diff else 0)
