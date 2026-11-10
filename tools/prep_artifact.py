"""Prépare asphalte.html pour la page Claude (v27).
N'enlève QUE les balises de structure du document (doctype, html, head, body) et les balises meta
du <head> — jamais rien dans le code. (Avant v27, un motif trop large supprimait aussi
« <metalnessmap_fragment> » dans les shaders, ce qui cassait les façades et les voitures.)"""
import re, sys
src, dst = sys.argv[1], sys.argv[2]
s = open(src, encoding='utf-8').read()
i = s.find('<script')   # tout ce qui suit est du code : on n'y touche pas, sauf les balises de fin
head, rest = s[:i], s[i:]
head = re.sub(r'<!DOCTYPE html>\s*', '', head, flags=re.I)
head = re.sub(r'<html[^>]*>\s*', '', head, count=1)
head = re.sub(r'</?head>\s*', '', head)
head = re.sub(r'<body>\s*', '', head, count=1)
head = re.sub(r'<meta charset="utf-8">\s*', '', head)
head = re.sub(r'<meta name="theme-color"[^>]*>\s*', '', head)
# le viewport est gardé (écran de téléphone : largeur réelle, pas de zoom)
head = re.sub(r'<title>.*?</title>', '<title>Asphalte</title>', head, flags=re.S)
if 'color-scheme: dark' not in head: head = head.replace(':root {', ':root { color-scheme: dark;', 1)
rest = re.sub(r'</body>\s*</html>\s*$', '', rest.rstrip())
out = head + rest
assert out.count('<metalnessmap_fragment>') == s.count('<metalnessmap_fragment>'), 'code modifié !'
assert len(out) > len(s) - 2000
open(dst, 'w', encoding='utf-8').write(out)
print('ok', len(out), 'viewport' in out)
