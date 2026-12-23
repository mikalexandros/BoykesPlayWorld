"""Snijdt de armen van een Meshy-model los van de romp.

De export is een gesloten huid waarin mouw en jas aan elkaar gegroeid zijn; gaat de arm omhoog, dan rekt dat stuk mee.
Dit script zoekt de plooi tussen arm en romp (minimale snede langs holle randen), knipt die open tot aan de oksel, sluit beide
kanten met een bol vlak in de kleur eromheen en rekent de botgewichten opnieuw uit, zodat alleen de schouder nog buigt.

  pip install numpy scipy pillow triangle PyMaxflow
  python3 tools/free-arms.py export.glb los.glb
"""
import io, json, struct, sys
from collections import defaultdict
import maxflow, numpy as np, triangle
from PIL import Image
from scipy.sparse import coo_matrix, diags
from scipy.sparse.linalg import spsolve
from scipy.spatial import cKDTree

Image.MAX_IMAGE_PIXELS = None
TEX, STRIP, PATCH = 1024, 128, 128          # atlas, extra strook onderaan voor de nieuwe vlakken, tegel per vlak
CT = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NC = dict(SCALAR=1, VEC2=2, VEC3=3, VEC4=4, MAT4=16)
smooth = lambda a, b, v: (lambda u: u * u * (3 - 2 * u))(np.clip((v - a) / (b - a), 0, 1))
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)

src, dst = sys.argv[1:3]
raw = open(src, 'rb').read()
jl = struct.unpack_from('<I', raw, 12)[0]; G = json.loads(raw[20:20 + jl]); O = 28 + jl
def acc(i):
    a = G['accessors'][i]; v = G['bufferViews'][a['bufferView']]; k = NC[a['type']]
    return np.frombuffer(raw, CT[a['componentType']], a['count'] * k, O + v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, k)
prim = G['meshes'][0]['primitives'][0]; at = prim['attributes']
P, U, JI, W = (acc(at[k]).astype(float if k != 'JOINTS_0' else int) for k in ('POSITION', 'TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0'))
N = acc(at['NORMAL']).astype(float); F = acc(prim['indices']).reshape(-1, 3).astype(int)
names = [G['nodes'][i]['name'].split(':')[-1] for i in G['skins'][0]['joints']]
bind = acc(G['skins'][0]['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1)
joint = {n: np.linalg.inv(m)[:3, 3] for n, m in zip(names, bind)}
def image(i):
    v = G['bufferViews'][G['images'][G['textures'][i]['source']]['bufferView']]
    return Image.open(io.BytesIO(raw[O + v.get('byteOffset', 0):O + v.get('byteOffset', 0) + v['byteLength']])).convert('RGB').resize((TEX, TEX), Image.LANCZOS)
mat = G['materials'][0]; colour = np.asarray(image(mat['pbrMetallicRoughness']['baseColorTexture']['index'])).astype(float); bumps = np.asarray(image(mat['normalTexture']['index']))
colour = np.vstack([colour, np.zeros((STRIP, TEX, 3))]); bumps = np.vstack([bumps, np.full((STRIP, TEX, 3), (128, 128, 255), np.uint8)])
U = np.c_[U[:, 0], U[:, 1] * TEX / (TEX + STRIP)]
sample = lambda uv: colour[np.clip((uv[:, 1] * (TEX + STRIP)).astype(int), 0, TEX - 1), np.clip((uv[:, 0] * TEX).astype(int), 0, TEX - 1)]

# Gewichten als volle matrix; hoekpunten op dezelfde plek (UV-naden) delen een positie-id.
full = np.zeros((len(P), len(names))); np.add.at(full, (np.arange(len(P))[:, None], JI), W); full /= full.sum(1, keepdims=True)
_, pid = np.unique(P.round(5), axis=0, return_inverse=True); pid = pid.ravel(); np_ = pid.max() + 1
pos = np.zeros((np_, 3)); pos[pid] = P; pw = np.zeros((np_, len(names))); pw[pid] = full
T = pid[F]; ok = (T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 2] != T[:, 0]); F, T = F[ok], T[ok]
centre = pos[T].mean(1); fn = np.cross(pos[T[:, 1]] - pos[T[:, 0]], pos[T[:, 2]] - pos[T[:, 0]]); fn = unit(fn)
torso_bones = np.array([not any(n.startswith(s + b) for s in ('Left', 'Right') for b in ('Arm', 'ForeArm', 'Hand')) for n in names])

pairs = defaultdict(list)
for f, t in enumerate(T):
    for k in range(3): a, b = t[k], t[(k + 1) % 3]; pairs[min(a, b), max(a, b)].append(f)

def seg(q, a, b):
    d = b - a; t = np.clip((q - a) @ d / (d @ d), 0, 1); return np.linalg.norm(q - a - t[:, None] * d, axis=1), t

def cut(side):
    """Verdeelt de vlakken in arm en rest; de grens loopt het liefst door de diepste plooi."""
    s = 1 if side == 'Left' else -1; A, B, C = (joint[side + n] for n in ('Arm', 'ForeArm', 'Hand')); tip = C + unit(C - B) * 0.2
    d = np.c_[seg(centre, A, B)[0], seg(centre, B, C)[0], seg(centre, C, tip)[0]]; near = d.min(1); x = centre[:, 0] * s
    axis_x = np.interp(centre[:, 1], [tip[1], C[1], B[1], A[1]], [tip[0] * s, C[0] * s, B[0] * s, A[0] * s])
    arm = (near < 0.2) & (x > axis_x + 0.03) & (centre[:, 1] < A[1] - 0.02) & (centre[:, 2] > A[2] - 0.17) & (pw[T].mean(1)[:, ~torso_bones].sum(1) > 0.6)
    body = (x < abs(A[0]) - 0.1) | (near > 0.3) | (pw[T].mean(1)[:, ~torso_bones].sum(1) < 0.12)
    body &= ~arm
    g = maxflow.Graph[float](); g.add_nodes(len(T))
    for f in np.flatnonzero(arm): g.add_tedge(f, 1e6, 0)
    for f in np.flatnonzero(body): g.add_tedge(f, 0, 1e6)
    for (a, b), fs in pairs.items():
        if len(fs) != 2: continue
        i, k = fs; L = np.linalg.norm(pos[a] - pos[b]); hollow = fn[i] @ (centre[k] - centre[i]) / max(np.linalg.norm(centre[k] - centre[i]), 1e-9)
        c = L * (0.03 + np.exp(-hollow * 9) if hollow > 0.02 else 1.0) + 1e-5; g.add_edge(i, k, c, c)
    g.maxflow(); return np.array([g.get_segment(f) == 0 for f in range(len(T))])

part = np.zeros(len(T), int)
for k, side in enumerate(('Left', 'Right')): part[cut(side)] = k + 1

# Nieuwe hoekpunten per deel. `key` = (positie, deel, waaier) zodat elk deel een nette rand krijgt.
verts = []; tris = T.copy()
corner = defaultdict(list)
for f, t in enumerate(T):
    for k in range(3): corner[t[k]].append((f, k))
border = {v for e, fs in pairs.items() if len({part[f] for f in fs}) > 1 for v in e}
new_pos = list(pos); origin = list(range(np_)); owner = np.zeros(np_, int)
for v, cs in corner.items(): owner[v] = part[cs[0][0]]
owner = list(owner)
for v in border:
    left = list(cs := corner[v]); first = True
    while left:
        fan = [left.pop()]; grew = True
        while grew:
            grew = False
            for c in list(left):
                if any(part[c[0]] == part[o[0]] and len(set(T[c[0]]) & set(T[o[0]])) >= 2 for o in fan): fan.append(c); left.remove(c); grew = True
        i = v if first else len(new_pos); first = False
        if i == len(new_pos): new_pos.append(pos[v]); origin.append(v); owner.append(0)
        owner[i] = part[fan[0][0]]
        for f, k in fan: tris[f, k] = i
merge = {}; caps = []
corner_uv = {}
def loops(p):
    """Gerichte randen van arm p, met per rand het overeenkomstige paar in de romp."""
    nxt = {}
    for (a, b), fs in pairs.items():
        ins = [f for f in fs if part[f] == p]; out = [f for f in fs if part[f] != p]
        if len(ins) != 1 or len(out) != 1: continue
        f, o = ins[0], out[0]; k = [i for i in range(3) if {T[f][i], T[f][(i + 1) % 3]} == {a, b}][0]
        i, j = tris[f][k], tris[f][(k + 1) % 3]; oi, oj = (next(tris[o][m] for m in range(3) if T[o][m] == origin[v]) for v in (i, j))
        nxt[i] = (j, oi, oj)
    res = []
    while nxt:
        i = next(iter(nxt)); loop = []
        while i in nxt: j, oi, oj = nxt.pop(i); loop.append((i, oi)); i = j
        res.append(loop)
    return res

for p, side in ((1, 'Left'), (2, 'Right')):
    pit = joint[side + 'Arm'][1] - 0.055; found = sorted(loops(p), key=len, reverse=True); print(side, 'vlakken', (part == p).sum(), 'randen', [len(l) for l in found][:8])
    for n, loop in enumerate(found):
        y = np.array([new_pos[i][1] for i, _ in loop])
        if n == 0:
            top = int(y.argmax()); loop = loop[top:] + loop[:top]; y = np.roll(y, -top); below = np.flatnonzero(y < pit); a, b = below[0], below[-1]
            for i, o in loop[:a + 1] + loop[b:]: merge[o] = i
            chain = loop[a:b + 1]; q0, q1 = new_pos[chain[-1][0]], new_pos[chain[0][0]]; m = max(2, int(np.linalg.norm(q1 - q0) / 0.018)); extra = []
            for t in np.linspace(0, 1, m + 1)[1:-1]: new_pos.append(q0 + (q1 - q0) * t + np.array([0, 0.03 * np.sin(np.pi * t), 0])); origin.append(-1); owner.append(p); extra.append(len(new_pos) - 1)
            inner = [i for i, _ in chain] + extra; outer = [chain[0][0]] + [o for _, o in chain[1:-1]] + [chain[-1][0]] + extra
        else: inner, outer = [i for i, _ in loop], [o for _, o in loop]
        if len(inner) >= 3: caps += [(p, inner, p, n), (p, outer[::-1], 0, n)]
R = np.arange(len(new_pos))
for a, b in merge.items(): R[a] = b
tris = R[tris]; new_pos = np.array(new_pos); origin = np.array(origin); owner = np.array(owner)

def fill(loop, bulge):
    """Sluit een lus met een fijn, licht bol vlak. Geeft nieuwe punten, driehoeken en vlakke coordinaten."""
    q = new_pos[loop]; c = q.mean(0); area = sum(np.cross(q[i] - c, q[(i + 1) % len(q)] - c) for i in range(len(q))); n = -unit(area)
    e1 = unit(np.cross(n, [0, 0, 1.0]) if abs(n[2]) < 0.9 else np.array([1.0, 0, 0])); e1 = unit(np.cross([0, 1.0, 0], n)) if abs(n[1]) < 0.9 else e1; e2 = np.cross(n, e1)
    flat = np.c_[(q - c) @ e1, (q - c) @ e2]; k = len(loop)
    # Krult de lus over zichzelf heen, leg hem dan op een cirkel.
    def crosses():
        a, b = flat, np.roll(flat, -1, 0); z = lambda o, p_, r: (p_[..., 0] - o[..., 0]) * (r[..., 1] - o[..., 1]) - (p_[..., 1] - o[..., 1]) * (r[..., 0] - o[..., 0])
        A, B, C, D = a[:, None], b[:, None], a[None], b[None]; hit = (z(A, B, C) * z(A, B, D) < 0) & (z(C, D, A) * z(C, D, B) < 0); return hit.any()
    if crosses():
        print('   lus op cirkel', k); w = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; w = w / (w[-1] + np.linalg.norm(q[0] - q[-1])) * 2 * np.pi; r = np.sqrt(np.linalg.norm(area) / 2 / np.pi) + 1e-3; flat = np.c_[np.cos(w), -np.sin(w)] * r
    tri = triangle.triangulate(dict(vertices=flat, segments=np.c_[np.arange(k), np.roll(np.arange(k), -1)]), 'pYYq20a0.00025'); V, D = tri['vertices'], tri['triangles']; m = len(V)
    e = np.vstack([D[:, [0, 1]], D[:, [1, 2]], D[:, [2, 0]]]); L = coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (m, m)).tocsr(); L.data[:] = 1; deg = np.asarray(L.sum(1)).ravel(); L = (diags(deg) - L).tocsr()
    X = np.zeros((m, 3)); X[:k] = q
    if m > k:
        X[k:] = np.column_stack([spsolve(L[k:, k:].tocsc(), -(L[k:, :k] @ q[:, a])) for a in range(3)])
        h = spsolve(L[k:, k:].tocsc(), np.ones(m - k)); X[k:] += n * (np.sqrt(h / h.max()) * bulge * np.sqrt(np.linalg.norm(area) / 2))[:, None]
    a, b, c_ = X[D[:, 0]], X[D[:, 1]], X[D[:, 2]]
    if (np.cross(b - a, c_ - a) @ n).sum() < 0: D = D[:, ::-1]
    return X[k:], np.r_[np.array(loop), np.arange(len(new_pos), len(new_pos) + m - k)][D], V, D, X

# Bouw de nieuwe vlakken en teken hun kleur in de strook onderaan de atlas.
out_uv = {}; cap_tris = []; tile = 0
for p, loop, own, n in caps:
    X, D, V, local, full_x = fill(loop, 0.32 if own else 0.12); start = len(new_pos)
    new_pos = np.vstack([new_pos, X]) if len(X) else new_pos; origin = np.r_[origin, -np.ones(len(X), int)]; owner = np.r_[owner, np.full(len(X), own)]
    size = PATCH if n == 0 else 32; side = 'Left' if p == 1 else 'Right'
    x0 = tile % 4 * PATCH if n == 0 else 4 * PATCH + (tile - 4) % 16 * 32; y0 = TEX if n == 0 else TEX + (tile - 4) // 16 * 32
    tile = tile + 1 if n == 0 else max(tile, 4) + 1
    if n and tile > 68: raise SystemExit('Te veel losse sneden')
    lo, hi = V.min(0), V.max(0); T2 = (V - lo) / (hi - lo).max() * (size - 7) + 3
    # Kleurbron: de huid van hetzelfde deel vlak naast de snede, met voorrang voor dezelfde hoogte langs de arm of het lijf.
    near = cKDTree(new_pos[loop]).query(centre)[0]; mask = (part == own) & (near < 0.055) & (near > 0.012)
    if mask.sum() < 8: mask = (part == own) & (near < 0.1)
    s_uv = U[F[mask]].mean(1); s_col = sample(s_uv); s_pos = centre[mask]
    along = unit(joint[side + 'Hand'] - joint[side + 'Arm']) if own else np.array([0, 1.0, 0]); stretch = lambda q: q + np.outer(q @ along, along) * 3
    knn = cKDTree(stretch(s_pos)); gx, gy = np.meshgrid(np.arange(size), np.arange(size)); g2 = np.c_[gx.ravel(), gy.ravel()] + 0.5
    kk = cKDTree(T2).query(g2, k=3); w = 1 / (kk[0] + 1e-3); w /= w.sum(1, keepdims=True); g3 = (full_x[kk[1]] * w[..., None]).sum(1)
    d, i = knn.query(stretch(g3), k=min(24, len(s_pos))); w = 1 / (d + 0.01) ** 2; w /= w.sum(1, keepdims=True)
    colour[y0:y0 + size, x0:x0 + size] = (s_col[i] * w[..., None]).sum(1).reshape(size, size, 3)
    uv = np.c_[(T2[:, 0] + x0) / TEX, (T2[:, 1] + y0) / (TEX + STRIP)]
    for a, b in zip(D, local): cap_tris.append((a, uv[b]))

# Gewichten: ver van de schouder hoort een punt helemaal bij arm of romp; ertussen loopt het vloeiend over het oppervlak.
M = len(new_pos); all_t = np.vstack([tris, [a for a, _ in cap_tris]]); e = np.unique(np.sort(np.vstack([all_t[:, [0, 1]], all_t[:, [1, 2]], all_t[:, [2, 0]]]), 1), axis=0)
w = 1 / np.maximum(np.linalg.norm(new_pos[e[:, 0]] - new_pos[e[:, 1]], axis=1), 2e-3); K = coo_matrix((np.r_[w, w], (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (M, M)).tocsr(); L = (diags(np.asarray(K.sum(1)).ravel()) - K).tocsr()
def solve(fixed, value):
    free = ~fixed; r = value.copy(); r[free] = spsolve((L[free][:, free] + diags(np.full(free.sum(), 1e-9))).tocsc(), -(L[free][:, fixed] @ value[fixed])); return r
base = np.zeros((M, len(names))); has = origin >= 0; base[has] = pw[origin[has]]
final = np.zeros_like(base); share = np.zeros((M, 3))
for p, side in ((1, 'Left'), (2, 'Right')):
    A, B = joint[side + 'Arm'], joint[side + 'ForeArm']; axis = unit(B - A); t = (new_pos - A) @ axis / np.linalg.norm(B - A); d = np.linalg.norm(new_pos - A, axis=1)
    one = (owner == p) & (t > 0.55); zero = (owner != p) & ((d > 0.2) | (np.abs(new_pos[:, 0]) < abs(A[0]) - 0.12)); share[:, p] = solve(one | zero, one.astype(float))
share[:, 1:] = smooth(0, 1, np.clip(share[:, 1:], 0, 1)); share[:, 0] = 1 - share[:, 1:].sum(1)
def bones(group, member, fallback):
    """Verdeling binnen een groep botten; punten zonder eigen waarde krijgen die van hun buren."""
    v = base * group; s = v.sum(1); good = member & has & (s > 0.25); r = v / np.maximum(s, 1e-9)[:, None]; bad = ~good
    near = cKDTree(new_pos[good]).query(new_pos[bad], k=6); ww = 1 / (near[0] + 5e-3) ** 2; ww /= ww.sum(1, keepdims=True); r[bad] = (r[good][near[1]] * ww[..., None]).sum(1); return r
final += bones(torso_bones, owner == 0, 'Spine2') * share[:, :1]
for p, side in ((1, 'Left'), (2, 'Right')):
    grp = np.array([any(n.startswith(side + b) for b in ('Arm', 'ForeArm', 'Hand')) for n in names]); final += bones(grp, owner == p, side + 'Arm') * share[:, p:p + 1]

# Normalen: de bestaande blijven; nieuwe vlakken krijgen hun eigen.
c_t = np.array([a for a, _ in cap_tris]); cn = np.cross(new_pos[c_t[:, 1]] - new_pos[c_t[:, 0]], new_pos[c_t[:, 2]] - new_pos[c_t[:, 0]]); vn = np.zeros((M, 3)); [np.add.at(vn, c_t[:, k], cn) for k in range(3)]; vn = unit(vn)
rec = {}; oP, oN, oU, oI, idx = [], [], [], [], []
def emit(i, uv, n):
    k = (i, *np.round(uv, 6), *np.round(n, 2))
    if k not in rec: rec[k] = len(oP); oP.append(new_pos[i]); oN.append(n); oU.append(uv); oI.append(i)
    return rec[k]
for f in range(len(tris)): idx.append([emit(tris[f, k], U[F[f, k]], N[F[f, k]]) for k in range(3)])
for t_, uv in cap_tris: idx.append([emit(t_[k], uv[k], vn[t_[k]]) for k in range(3)])
oI = np.array(oI); fw = final[oI]; j4 = np.argsort(-fw, 1)[:, :4]; w4 = np.take_along_axis(fw, j4, 1); w4 /= w4.sum(1, keepdims=True); j4[w4 < 1e-6] = 0

# Terug naar GLB: nieuwe gegevens achteraan, oude mesh en texturen eruit.
used = {at[k] for k in at} | {prim['indices']}; drop = {G['accessors'][i]['bufferView'] for i in used} | {i['bufferView'] for i in G['images']}
blob = bytearray(); views = []
def view(b):
    while len(blob) % 4: blob.append(0)
    views.append(dict(buffer=0, byteOffset=len(blob), byteLength=len(b))); blob.extend(b); return len(views) - 1
remap = {}
for i, v in enumerate(G['bufferViews']):
    if i not in drop: o = O + v.get('byteOffset', 0); remap[i] = view(raw[o:o + v['byteLength']]); views[-1].update({k: v[k] for k in ('byteStride',) if k in v})
for i, a in enumerate(G['accessors']):
    if i not in used: a['bufferView'] = remap[a['bufferView']]
def put(i, arr, ct, typ):
    a = dict(bufferView=view(arr.tobytes()), componentType=ct, count=len(arr), type=typ)
    if typ == 'VEC3': a.update(min=arr.min(0).tolist(), max=arr.max(0).tolist())
    G['accessors'][i] = a
put(at['POSITION'], np.array(oP, np.float32), 5126, 'VEC3'); put(at['NORMAL'], np.array(oN, np.float32), 5126, 'VEC3'); put(at['TEXCOORD_0'], np.array(oU, np.float32), 5126, 'VEC2')
put(at['JOINTS_0'], j4.astype(np.uint16), 5123, 'VEC4'); put(at['WEIGHTS_0'], w4.astype(np.float32), 5126, 'VEC4'); put(prim['indices'], np.array(idx, np.uint32).reshape(-1, 1), 5125, 'SCALAR')
def png(a): b = io.BytesIO(); Image.fromarray(a.clip(0, 255).astype(np.uint8)).save(b, 'PNG'); return dict(mimeType='image/png', bufferView=view(b.getvalue()))
G['images'] = [png(colour), png(bumps)]; s0 = G['textures'][0].get('sampler'); G['textures'] = [dict(source=0), dict(source=1)]
if s0 is not None: [t.update(sampler=s0) for t in G['textures']]
G['materials'] = [dict(name='huid', doubleSided=True, pbrMetallicRoughness=dict(baseColorTexture=dict(index=0)), normalTexture=dict(index=1))]
G['bufferViews'] = views; G['buffers'] = [dict(byteLength=len(blob))]
js = json.dumps(G).encode(); js += b' ' * (-len(js) % 4); blob += b'\0' * (-len(blob) % 4)
open(dst, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(blob)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(blob), b'BIN\0') + blob)
print('punten', len(oP), 'driehoeken', len(idx))
