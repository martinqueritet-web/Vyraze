import os, sys, json, base64
VENDOR = ['eztree.bundle.js', 'tree_assets.js', 'human_data.js', 'bld_textures.js', 'props_data.js', 'env_city.js', 'ground_textures.js', 'ph_props.js', 'rb_people.js', 'kit_bld.js', 'real_cars.js', 'qrcode.js', 'peerjs.js']
src = ''.join(open(f'src/{f}').read() for f in sorted(os.listdir('src')))
ven = {v: open('vendor/' + v).read() for v in VENDOR}
# v46 : atlas des personnages en demi-résolution (2048 px) pour tablettes et téléphones : 4 fois moins de mémoire
import io
from PIL import Image as _Img
def _small_atlases(s):
    i = s.index('const RB_PEOPLE = '); D = json.loads(s[s.index('{', i):s.rindex('}') + 1])
    out = []
    for a in D['atlases']:
        im = _Img.open(io.BytesIO(base64.b64decode(a.split(',', 1)[1]))); im.load()
        im = im.resize((max(1, im.width // 2), max(1, im.height // 2)), _Img.LANCZOS)
        b = io.BytesIO(); im.save(b, 'WEBP', quality=82, method=6); out.append(b.getvalue())
    return out
_rbS = _small_atlases(ven['rb_people.js'])
ven['rb_people.js'] = ven['rb_people.js'].rstrip() + '\nRB_PEOPLE.atlasesS = ' + json.dumps(['data:image/webp;base64,' + base64.b64encode(x).decode() for x in _rbS]) + ';\n'

# 1) fichier unique (téléchargement) : tout est dans la page
CLOUD = json.load(open('cloud.config.json')) if os.path.exists('cloud.config.json') else None
if not CLOUD and os.environ.get('VYRAZE_SUPABASE_URL') and os.environ.get('VYRAZE_SUPABASE_ANON'):   # hébergeur (Render) : clé publique anon dans les variables d'environnement
    CLOUD = {'url': os.environ['VYRAZE_SUPABASE_URL'].rstrip('/'), 'anonKey': os.environ['VYRAZE_SUPABASE_ANON']}   # v52 : sauvegarde par e-mail (Supabase)
if CLOUD and not (CLOUD.get('url') and CLOUD.get('anonKey')): CLOUD = None
src = src.replace('/*__CLOUDCFG__*/null', json.dumps(CLOUD))
js = ''.join(ven[v] + '\n' for v in VENDOR) + src
if not os.environ.get('ASPHALTE_NOGAMEJS'): open('game.js', 'w').write(js)
tpl = open('template.html').read()
# v46 : écran d'accueil : métadonnées des clips + affiches (images) intégrées ; les vidéos .mp4 restent des fichiers à côté de la page
CLIPS = []
if os.path.exists('vendor/clips/clips.json'):
    for c in json.load(open('vendor/clips/clips.json')):
        pj = 'vendor/clips/%s.jpg' % c['id']
        if os.path.exists(pj): c = dict(c, poster='data:image/jpeg;base64,' + base64.b64encode(open(pj, 'rb').read()).decode()); CLIPS.append(c)
tpl = tpl.replace('/*__CLIPS__*/[]', json.dumps(CLIPS, ensure_ascii=False))
t = tpl.replace('/*__GAME__*/\n', js)
SINGLE = os.environ.get('ASPHALTE_SINGLE', '/mnt/user-data/outputs/vyraze.html')   # fichier unique (iPad, hors ligne) ; vide = ne pas l'écrire (Netlify)
if SINGLE and os.path.isdir(os.path.dirname(SINGLE) or '.'): open(SINGLE, 'w').write(t)
print('size KB', len(t) // 1024)
# 2) v41 : version en plusieurs fichiers pour la page publiée (une page ne peut pas dépasser 16 Mo) :
#    textures des bâtiments et des sols, personnages numérisés (maillages en morceaux, atlas en .webp) chargés à part
if len(sys.argv) > 1:
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    EXT = ['bld_textures.js', 'ground_textures.js', 'kit_bld.js']
    files = []
    for v in EXT: open(os.path.join(out, v), 'w').write(ven[v]); files.append(v)
    os.makedirs(os.path.join(out, 'clips'), exist_ok=True)
    clipFiles = []
    for c in CLIPS:
        cpath = 'vendor/clips/%s.mp4' % c['id']
        if os.path.exists(cpath): open(os.path.join(out, 'clips', c['id'] + '.mp4'), 'wb').write(open(cpath, 'rb').read()); clipFiles.append('clips/' + c['id'] + '.mp4')
    print('clips', clipFiles)
    s = ven['rb_people.js']; head = s[:s.index('const RB_PEOPLE = ')]; D = json.loads(s[s.index('{'):s.rindex('}') + 1])
    urls = []
    for k, a in enumerate(D['atlases']):
        open(os.path.join(out, 'rb_atlas%d.webp' % k), 'wb').write(base64.b64decode(a.split(',', 1)[1])); urls.append('rb_atlas%d.webp' % k)
    urlsS = []
    for k, x in enumerate(_rbS):
        open(os.path.join(out, 'rb_atlas%d_s.webp' % k), 'wb').write(x); urlsS.append('rb_atlas%d_s.webp' % k)
    urls += urlsS
    av = D['av']; parts, cur, size = [], [], 0
    for a in av:
        n = len(json.dumps(a, separators=(',', ':')))
        if cur and size + n > 12_000_000: parts.append(cur); cur, size = [], 0
        cur.append(a); size += n
    if cur: parts.append(cur)
    for k, P in enumerate(parts):
        body = (head + 'const RB_PEOPLE = ' + json.dumps({'atlases': urls[:len(D['atlases'])], 'atlasesS': urlsS, 'av': P}, separators=(',', ':')) + ';\n') if k == 0 else ('RB_PEOPLE.av.push(...' + json.dumps(P, separators=(',', ':')) + ');\n')
        f = 'rb_people_%d.js' % k; open(os.path.join(out, f), 'w').write(body); files.append(f)
    js2 = ''.join(ven[v] + '\n' for v in VENDOR if v not in EXT and v != 'rb_people.js') + src
    tags = ''.join('<script src="%s"></script>\n' % f for f in files)
    t2 = tpl.replace('/*__GAME__*/\n', js2)
    i = t2.index('<script>', t2.index('three.min.js'))
    i = t2.index('<script>', i + 1)   # après le diagnostic de chargement de three.js
    t2 = t2[:i] + tags + t2[i:]
    open(os.path.join(out, 'page.html'), 'w').write(t2)
    if os.environ.get('ASPHALTE_INDEX'): open(os.path.join(out, 'index.html'), 'w').write(t2)   # site web (Netlify) : la page d'accueil
    print('page publiée KB', len(t2) // 1024, 'fichiers', files + urls, [os.path.getsize(os.path.join(out, f)) // 1024 for f in files + urls])
