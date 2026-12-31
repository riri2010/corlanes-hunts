"""Builds the people: python make.py  ->  assets/models/people.bin and assets/textures/people_n.webp, people_m.webp   (about a minute)

Needs Python with numpy, scipy and pillow, and the CC0 shapes from the MakeHuman project:
    git clone --depth 1 https://github.com/makehumancommunity/makehuman tools/people/makehuman      (or point MH= at a copy)
    git clone --depth 1 https://github.com/makehumancommunity/mpfb2 tools/people/mpfb2              (or MPFB=; only the lip and nail masks are used)
body.py fits a MakeHuman body to the game's skeleton, garments.py cuts clothes from it, folds.py paints bumps and shade."""
import gzip, json, os, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as gf
from body import *
import garments as GA, folds as FO

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '../..'); MASK = os.environ.get('MPFB', HERE + '/mpfb2') + '/src/mpfb/data/textures/mpfb_'
BASE = {'m': ('male', dict(muscle=0.2)), 'f': ('female', dict(muscle=0.0))}
VAR = {'thin': dict(weight=-1), 'heavy': dict(weight=1), 'strong': dict(muscle=1), 'old': dict(age=0.85)}
two = lambda n, x: {f'{n.split("/")[0]}/{s}-{n.split("/")[1]}': x for s in 'lr'}
FACES = { # what makes one face different from the next
    'square': {'head/head-square': 0.8, 'chin/chin-width-incr': 0.6, 'nose/nose-scale-horiz-incr': 0.3, 'eyebrows/eyebrows-trans-down': 0.4}, 'round': {'head/head-round': 0.8, 'head/head-fat-incr': 0.5, 'nose/nose-scale-vert-decr': 0.4, 'nose/nose-point-up': 0.4},
    'long': {'head/head-rectangular': 0.6, 'head/head-scale-vert-incr': 0.35, 'nose/nose-scale-vert-incr': 0.6, 'chin/chin-height-incr': 0.5}, 'sharp': {'head/head-triangular': 0.5, 'chin/chin-prominent-incr': 0.4, **two('cheek/cheek-bones-incr', 0.8), 'nose/nose-hump-incr': 0.5, 'nose/nose-width1-decr': 0.4},
    'rugged': {'head/head-diamond': 0.5, 'nose/nose-hump-incr': 0.8, 'nose/nose-scale-horiz-incr': 0.5, 'chin/chin-cleft-incr': 0.8, 'eyebrows/eyebrows-trans-forward': 0.7, 'mouth/mouth-scale-horiz-incr': 0.4}, 'soft': {'head/head-oval': 0.8, **two('eyes/eye-scale-incr', 0.5), 'nose/nose-scale-vert-decr': 0.5, 'nose/nose-scale-horiz-decr': 0.4, 'mouth/mouth-upperlip-volume-incr': 0.3},
    'african': 'african', 'asian': 'asian'}
WGT = np.maximum(W, 0)
def quads(f): return np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]])

def main():
    bodies = {}; RACE0 = (0.6, 0.2, 0.2)
    for s, (sex, kw) in BASE.items():
        bodies[s] = fit(person(sex, race=RACE0, **kw), sex)
        for k, x in VAR.items(): bodies[s + k] = fit(person(sex, race=RACE0, **{**kw, **x}), sex)
    for k, x in FACES.items():
        if isinstance(x, str): bodies['face_' + k] = fit(person('male', muscle=0.2, race=(0.1, 0.9, 0) if x == 'african' else (0.1, 0, 0.9)), 'male')
        else: bodies['face_' + k] = fit(person('male', muscle=0.2, race=RACE0, extra={n: y for n, y in x.items() if os.path.exists(f'{MH}/targets/{n}.target') or print('no target', n)}), 'male')
    v = bodies['m'][0]; B = GRP == 'body'; c = lambda *k: WGT[:, [BONES.index(b) for b in k]].sum(1); armw, handw, hd = c('shL', 'shR', 'elL', 'elR', 'handL', 'handR'), c('handL', 'handR'), c('neck', 'skull', 'jaw')
    # ---- the skin that shows: head and neck, hands, teeth
    fb = F[B]; hf = (hd[fb].min(1) > 0.05) & (v[fb][:, :, 1].min(1) > 1.475) & (armw[fb].max(1) < 0.3); ha = handw[fb].min(1) > 0.12; th = np.isin(GRP, ['helper-upper-teeth', 'helper-lower-teeth'])
    parts = {}; sf = np.concatenate([fb[hf], fb[ha], F[th]]); sft = np.concatenate([FT[B][hf], FT[B][ha], FT[th]]); kind = np.concatenate([np.zeros(hf.sum()), np.ones(ha.sum()), np.full(th.sum(), 2)]).astype(int)
    # the face's own layout: angle round the head (stretched at the front) by height
    def headuv(p): a = np.arctan2(p[:, 0], p[:, 2] - 0.005); u = 0.5 + np.sign(a) * (0.36 * np.minimum(np.abs(a), 1.25) / 1.25 + 0.13 * np.maximum(np.abs(a) - 1.25, 0) / (np.pi - 1.25)); y = p[:, 1]; t = np.interp(y, [1.46, 1.60, 1.785, 1.84], [0, 0.17, 0.9, 1.0]); return np.stack([0.5 + 0.5 * np.clip(u, 0.002, 0.998), 0.40 + 0.595 * t], 1), a
    UV = np.zeros((len(sf), 4, 2)); hu, ang = headuv(v)
    for i in range(len(sf)):
        if kind[i] == 0:
            u = hu[sf[i]].copy(); a = ang[sf[i]]
            if a.max() - a.min() > np.pi: u[a < 0, 0] = 0.9995 # the seam at the back
            UV[i] = u
        elif kind[i] == 1: UV[i] = VT[sft[i]] * [0.5, 1]
        else: UV[i] = [0.4995, 0.001]
    def pack(f, uv, tile): # one point per different (vertex, uv, cloth pattern)
        key = np.concatenate([f.reshape(-1, 1), np.round(uv.reshape(-1, 2) * 8192), np.round(tile.reshape(-1, 2) * 2000)], 1).astype(int); u, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); return u[:, 0], uv.reshape(-1, 2)[first], tile.reshape(-1, 2)[first], inv.reshape(f.shape)
    mask = lambda n: np.array(Image.open(f'{MASK}{n}.jpg').convert('L'), float) / 255
    def look(im, uv): h_, w_ = im.shape; return im[np.clip(((1 - uv[:, 1]) * h_).astype(int), 0, h_ - 1), np.clip((uv[:, 0] * w_).astype(int), 0, w_ - 1)]
    vt = np.zeros((len(v), 2)); vt[F.reshape(-1)] = VT[FT.reshape(-1)]; lips, ear, nail, mouth = (look(gf(mask(n), 1.5), vt) for n in ('lips', 'ears', 'fingernails', 'inside-mouth'))
    # shade in the hollows: how much of the sky each point sees, from rays against the body
    ao = occlusion(v, fb)
    base, uv, _, q = pack(sf, UV, UV * 0); knd = np.zeros(len(v), int); knd[sf.reshape(-1)] = np.repeat(kind, 4)
    lid = np.clip(LID / max(LID.max(), 1e-6) * 1.25, 0, 1) * (v[:, 1] > bodies['m'][1]['eyeL'][1] - 0.002); w = WGT.copy(); w *= (1 - lid)[:, None]; w[:, BONES.index('lids')] += lid
    aux = np.stack([ao, np.clip(lips * 1.3, 0, 1), np.clip(np.maximum(mouth, (knd == 2) * 0), 0, 1), np.clip(ear, 0, 1), np.clip(nail * 1.5, 0, 1), (knd == 2) * 1.0], 1)
    parts['skin'] = dict(base=base, uv=uv, q=q, w=w[base], aux=aux[base], pos={k: b[0][base] for k, b in bodies.items()})
    # ---- clothes
    for g in ('shirt', 'pants', 'vest'):
        cuts = {k: GA.cut(g, b[0], 'female' if k[0] == 'f' and not k.startswith('face') else 'male') for k, b in bodies.items() if not k.startswith('face')}; ids, qq, ft = cuts['m'][:3]; gu = VT[ft] * [0.5, 1]
        # the same body points for everybody, whatever their size
        for k in cuts: # region() depends on the body, so cut everyone along the man's lines
            if len(cuts[k][0]) != len(ids) or (cuts[k][0] != ids).any(): cuts[k] = recut(g, bodies[k][0], ids, qq, 'female' if k[0] == 'f' else 'male')
        if g == 'vest': gu = np.stack([0.5 + (VT[ft][..., 0] - 0.08) * 0.8, (VT[ft][..., 1] - 0.5) * 0.76 + 0.005], -1)
        b2, u2, t2, q2 = pack(qq, gu, tiles(cuts['m'][3], qq, WGT[ids], g)); aob = np.ones(len(ids)); rim, inner = turned(qq); n0 = len(b2); P = {k: x[3] for k, x in cuts.items()}; look2 = {i: j for j, i in reversed(list(enumerate(b2)))}
        r1 = sorted(set(rim.reshape(-1))); idx = {i: n0 + j for j, i in enumerate(r1)}; q2 = np.concatenate([q2, np.array([[look2[b], look2[a], idx[a], idx[b]] for a, b in rim])]); allb = np.concatenate([b2, r1]); t2 = np.concatenate([t2, [t2[look2[i]] for i in r1]]); u2 = np.concatenate([u2, [u2[look2[i]] for i in r1]]) # a turned-in edge, so nobody can see it is thin
        pos = {}
        for k, x in P.items():
            nn = GA.normals(x, qq); cen = x - nn * (0.02 if g == 'vest' else 0.012); up = np.zeros_like(x); up[:, 1] = np.where(x[:, 1] < 1.2, 0.012, -0.012); pos[k] = np.concatenate([x[b2], (cen + up)[r1]])
        ww = WGT[ids]; aa = np.ones((len(allb), 6)); aa[:, 0] = np.concatenate([np.clip(ao[ids][b2] * 0.5 + 0.5, 0, 1), np.full(len(r1), 0.25)]); parts[g] = dict(base=allb, uv=u2, q=q2, w=ww[allb], aux=aa, pos=pos, tile=t2); print(g, len(allb), 'points')
    print('skin', len(base)); pictures(parts, v, bodies['m'][1]); write(parts, bodies)

def tiles(p, q, w, g): # where plaid and camo lie on the cloth, in metres: round the body, round each sleeve and each leg
    arm = w[:, 12:].sum(1)[q].mean(1) > 0.5; leg = (p[q][:, :, 1].mean(1) < 0.86) & (g == 'pants'); out = np.zeros(q.shape + (2,)); x, y, z = (p[q][:, :, i] for i in range(3)); sd = np.sign(x.mean(1))[:, None]; cx = np.where(arm[:, None], sd * 0.191, np.where(leg[:, None], sd * 0.095, 0)); r = np.where(arm, 0.06, np.where(leg, 0.085, 0.165))[:, None]
    a = np.arctan2(x - cx, z); a = np.where(a - a[:, :1] > np.pi, a - 2 * np.pi, np.where(a - a[:, :1] < -np.pi, a + 2 * np.pi, a)); out[..., 0] = a * r; out[..., 1] = y; return out
def recut(g, body, ids, q, sex): # the same as garments.cut, along lines already chosen
    keep = GA.region; full = {i: j for j, i in enumerate(ids)}; GA.region = lambda k, v: (ids[q], ids[q]); r = GA.cut(g, body, sex); GA.region = keep; return r
def turned(q): # the open edges, in order
    e = GA.edges(q); s = np.sort(e, 1); u, inv, cnt = np.unique(s, axis=0, return_inverse=True, return_counts=True); return e[cnt[inv.reshape(-1)] == 1], None
def occlusion(v, f):
    """0 dark .. 1 open, for every vertex: short rays through a coarse grid of the body"""
    from scipy.spatial import cKDTree; n = GA.normals(v, f); ids = np.unique(f); t = cKDTree(v[ids]); r = np.random.default_rng(3); d = r.normal(size=(40, 3)); d /= np.linalg.norm(d, axis=1, keepdims=True); out = np.zeros(len(v)); wt = np.zeros(len(v))
    for x in d:
        c = n[ids] @ x; ok = c > 0.15; hit = np.zeros(len(ids), bool)
        for s in (0.006, 0.011, 0.018, 0.028, 0.045): p = v[ids] + n[ids] * 0.002 + x * s; dist, j = t.query(p); hit |= ((p - v[ids][j]) * n[ids][j]).sum(1) < -0.0004
        out[ids] += np.where(ok, c * ~hit, 0); wt[ids] += np.where(ok, c, 0)
    o = out / np.maximum(wt, 1e-6); return np.clip(GA.smooth(o[:, None], f, 2, 0.5)[:, 0], 0, 1)

def pictures(parts, v, info):
    Hh, Ww = FO.H_, FO.W_; N = np.zeros((Hh, Ww, 3)); N[..., 2] = 1; M = np.zeros((Hh, Ww, 3)); M[..., 2] = 0.86; done = np.zeros((Hh, Ww), bool)
    def lay(name, sel=None):
        # the outside of the face is painted over what lies behind it
        p = parts[name]; t = quads(p['q'][sel] if sel is not None else p['q']); P = p['pos']['m']; nn = GA.normals(P, p['q']); vals = np.concatenate([P, nn, p['w']], 1); t = t[np.argsort(np.hypot(P[t][:, :, 0], P[t][:, :, 2] - 0.02).mean(1))] if name == 'skin' else t;
        im, m = FO.raster(p['uv'][t], t, vals[t]); return im[..., :3], im[..., 3:6], im[..., 6:], m
    for g in ('shirt', 'pants'):
        P, n, w, m = lay(g); h = np.zeros((Hh, Ww)); any_ = np.abs(P).sum(2) > 0; h[any_] = FO.cloth(P[any_], n[any_], w[any_], BONES); nm = FO.to_normals(P, h, any_); N[any_] = nm[any_]; M[..., 2][any_] = FO.shade(P, h, any_)[any_]
    P, n, w, m = lay('vest'); a_ = np.abs(P).sum(2) > 0; h = np.zeros((Hh, Ww)); h[a_] = FO.vest(P[a_]); N[a_] = FO.to_normals(P, h, a_)[a_]; M[..., 2][a_] = np.clip(0.55 + h / 0.0095 * 0.42, 0, 1)[a_]
    # ---- the face
    q = parts['skin']['q']; face_ = np.where((parts['skin']['uv'][q][:, :, 0] > 0.5).all(1) & (parts['skin']['uv'][q][:, :, 1] > 0.39).all(1))[0]; P, n, w, m = lay('skin', face_); a_ = np.abs(P).sum(2) > 0; p = P[a_]; eye = info['eyeL']; r = np.random.default_rng(5)
    S = 10000; Z = np.zeros((int(0.16 * S), int(0.2 * S))); x0, y0 = -0.1, eye[1] - 0.09 # hairs are drawn on a flat front view, 0.1 mm a dot
    def hair(x, y, dx, dy, w_, k): # a tapering stroke
        for t in np.linspace(0, 1, 26): cx, cy = (x + dx * t - x0) * S, (y + dy * t + 0.0012 * t * t - y0) * S; rr = max(1.0, w_ * S * (1 - t * 0.75)); a, b = int(cy - rr), int(cx - rr); s = int(2 * rr) + 1; Z[max(a, 0):a + s, max(b, 0):b + s] = np.maximum(Z[max(a, 0):a + s, max(b, 0):b + s], k * (1 - t * 0.35))
    for sd in (-1, 1):
        for i in range(330): u = r.uniform(0, 1); x = 0.0115 + 0.043 * u; yb = eye[1] + 0.0175 + 0.0075 * np.sin(min(u / 0.72, 1) * 1.57) - 0.0085 * max(0, u - 0.62) / 0.38; th = 0.0042 * np.interp(u, [0, 0.2, 0.7, 1], [0.8, 1, 0.75, 0.2]); y = yb + r.uniform(-1, 1) * th; an = np.interp(u, [0, 0.25, 1], [1.35, 0.6, -0.25]) + r.normal(0, 0.16) - (y - yb) / th * 0.35; L = r.uniform(0.0055, 0.0085) * (1 - 0.25 * u); hair(sd * x, y, sd * np.cos(an) * L, np.sin(an) * L, 0.00034, r.uniform(0.55, 1))
    Z = gf(Z, 2.2); iy, ix = np.clip(((p[:, 1] - y0) * S).astype(int), 0, Z.shape[0] - 1), np.clip(((p[:, 0] - x0) * S).astype(int), 0, Z.shape[1] - 1); inb = (np.abs(p[:, 0]) < 0.099) & (p[:, 1] > y0) & (p[:, 1] < y0 + 0.159) & (p[:, 2] > 0.06); brow = np.where(inb, np.minimum(Z[iy, ix] * 1.25, 1), 0)
    # lashes: a dark line where the lids open
    ed = np.hypot(np.abs(p[:, 0]) - eye[0], p[:, 1] - eye[1]); R_ = np.linalg.norm(p - np.stack([np.sign(p[:, 0]) * eye[0], np.full(len(p), eye[1]), np.full(len(p), eye[2])], 1), axis=1); lash = np.where(p[:, 2] > eye[2], FO.ss(info['eyeR'] + 0.0016, info['eyeR'] + 0.0004, R_), 0) * (p[:, 1] > eye[1] - 0.012); brow = np.maximum(brow, lash * np.where(p[:, 1] > eye[1], 0.95, 0.55))
    y = p[:, 1] - 1.71; an = np.abs(np.arctan2(p[:, 0], p[:, 2])); mo = info['mouth']; area = FO.ss(-0.03, -0.055, y + 0.02 * FO.ss(0.7, 1.35, an)) * FO.ss(1.75, 1.45, an) * FO.ss(-0.165, -0.13, y); area *= 1 - 0.9 * np.exp(-(p[:, 0] / 0.03) ** 2 - ((p[:, 1] - mo[1]) / 0.0095) ** 2) * (p[:, 2] > 0.06); area = np.maximum(area, 0.85 * np.exp(-(p[:, 0] / 0.027) ** 4 - ((p[:, 1] - mo[1] - 0.0155) / 0.0065) ** 2) * (p[:, 2] > 0.06))
    dots = np.zeros((Hh, Ww)); rnd = r.random((Hh, Ww)); dots = gf((rnd > 0.86).astype(float), 0.6); dots = np.clip(dots * 2.4, 0, 1); f3 = np.zeros((Hh, Ww)); f3[a_] = area; stub = f3 * (0.35 + 0.65 * dots); k = np.zeros((Hh, Ww)); k[a_] = brow; M[..., 0] = np.where(a_, k, 0); M[..., 1] = np.where(a_, stub, 0)
    h = np.zeros((Hh, Ww)); pore = gf(r.random((Hh, Ww)), 0.8) - gf(r.random((Hh, Ww)) * 0 + 0.5, 1); lipm = np.exp(-(p[:, 0] / 0.027) ** 4 - ((p[:, 1] - mo[1]) / 0.0095) ** 4) * (p[:, 2] > 0.06); hh = np.zeros((Hh, Ww)); hh[a_] = pore[a_] * 0.0006 * (1 - lipm) + lipm * 0.00022 * np.sin(p[:, 0] * 2600 + 2 * np.sin(p[:, 0] * 700)) + brow * 0.0004; N[a_] = FO.to_normals(P, hh, a_)[a_]
    blot = FO.noise(p, 90, 7) * 0.02 + FO.noise(p, 260, 8) * 0.015; M[..., 2] = np.where(a_, 0.86, M[..., 2]); M[..., 2][a_] += blot + (pore[a_]) * 0.10
    np.save('/tmp/people_mask.npy', a_); out = os.path.join(ROOT, 'assets/textures'); Image.fromarray(((N * 0.5 + 0.5) * 255).round().astype('uint8')).save(out + '/people_n.webp', quality=88, method=6); Image.fromarray((np.clip(M, 0, 1) * 255).round().astype('uint8')).save(out + '/people_m.webp', quality=84, method=6)
    print({k: os.path.getsize(f'{out}/people_{k}.webp') for k in 'nm'})

def write(parts, bodies):
    """gzip of: header length, header (json), then the numbers. Positions are 1/15000 m steps, stored as the change from the point before."""
    blob = bytearray(); head = dict(bones=BONES, parts={}, eyes={k: [*map(float, b[1]['eyeL']), float(b[1]['eyeR'])] for k, b in bodies.items()}, mouth={k: [*map(float, b[1]['mouth'])] for k, b in bodies.items()}, faces=[k for k in FACES])
    def put(a, wide): # zigzag steps, low and high bytes apart
        a = np.asarray(np.round(a), np.int64).reshape(len(a), -1); d = np.diff(a, axis=0, prepend=0).T.reshape(-1); z = np.where(d < 0, -2 * d - 1, 2 * d); at = len(blob); assert z.max() < (65536 if wide else 256), z.max(); blob.extend((z & 255).astype(np.uint8).tobytes()); wide and blob.extend((z >> 8).astype(np.uint8).tobytes()); return at
    for g, p in parts.items():
        order = np.argsort(-p['w'], 1)[:, :4]; w4 = np.take_along_axis(p['w'], order, 1); w4 = np.round(w4 / w4.sum(1, keepdims=True) * 127); order = np.where(w4 > 0, order, 0); t = quads(p['q']); e = dict(n=len(p['uv']), t=len(t), nb=int(p['base'].max() + 1))
        e['idx'] = put(t, True); b = p['base']; u, inv = np.unique(b, return_inverse=True); e['weld'] = put(inv, True); e['uv'] = put(p['uv'] * 16383, True); e['si'] = raw(blob, order); e['tile'] = put(p['tile'] * 4000, True) if 'tile' in p else 0; e['sw'] = raw(blob, w4); e['aux'] = raw(blob, p['aux'] * 255); e['pos'] = {}; m0 = p['pos']['m']; f0 = p['pos']['f']
        for k, x in p['pos'].items(): ref = 0 if k in ('m', 'f') else m0 if k[0] == 'm' or k.startswith('face') else f0; e['pos'][k] = put((x - ref) * 15000, True)
        head['parts'][g] = e
    j = json.dumps(head, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); data = gzip.compress(len(j).to_bytes(4, 'little') + j + bytes(blob), 9, mtime=0); open(os.path.join(ROOT, 'assets/models/people.bin'), 'wb').write(data); print('people.bin', len(data))
def raw(blob, a): at = len(blob); blob.extend(np.clip(np.round(a), 0, 255).astype(np.uint8).T.tobytes()); return at
if __name__ == '__main__': main()
