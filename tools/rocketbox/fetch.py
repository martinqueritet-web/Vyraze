# Télécharge les avatars Microsoft Rocketbox (licence MIT) choisis : FBX + textures couleur (corps, tête, opacité)
import os, sys, subprocess, concurrent.futures as cf
FILES = open(sys.argv[1]).read().split('\n')
SEL = [l.strip() for l in open('avatars.txt') if l.strip() and not l.startswith('#')]
RAW = 'https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/master/'
jobs = []
for a in SEL:
    name = a.split('/')[-1]; d = 'cache/' + name; os.makedirs(d, exist_ok=True)
    pre = 'Assets/Avatars/' + a + '/'
    want = [f for f in FILES if f.startswith(pre) and (f == pre + 'Export/' + name + '.fbx' or (f.startswith(pre + 'Textures/') and f.endswith('.tga') and '_color' in os.path.basename(f)))]
    for f in want: jobs.append((RAW + f, d + '/' + os.path.basename(f)))
def get(j):
    u, p = j
    if os.path.exists(p) and os.path.getsize(p) > 1000: return 0
    r = subprocess.run(['curl', '-s', '--retry', '3', '-o', p, u]); return r.returncode
with cf.ThreadPoolExecutor(6) as ex: res = list(ex.map(get, jobs))
print('fichiers', len(jobs), 'erreurs', sum(1 for r in res if r))
