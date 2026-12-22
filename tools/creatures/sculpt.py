"""Sculpting toolkit for the Corlanes Hunts creatures.

A creature is described with soft-blended shapes (signed distance fields). Every shape knows which bone it follows, its colour, how
long the fur on it is and which way that fur lies. From that single description we get: a high-poly sculpt, a decimated and UV-unwrapped
game mesh (Blender), baked normal / AO / colour textures (Cycles), skin weights, fur data, hair cards, and one .glb file.

Space is the game's: metres, +Y up, the creature faces +Z and its LEFT side is +X. Bones have no rest rotation, only positions, so in
the game bone.rotation.x always swings something forward/back. Mirrored parts end in .L / .R.
"""
import json, math, struct, io, sys, time
import numpy as np
from scipy import ndimage
from skimage import measure

F = np.float32
def v3(p): return np.asarray(p, dtype=np.float64)
def norm(v, axis=-1): return v / np.maximum(np.linalg.norm(v, axis=axis, keepdims=True), 1e-9)
def hexrgb(h): return np.array([(h >> 16) & 255, (h >> 8) & 255, h & 255], dtype=np.float64) / 255.0
def rot(rx=0, ry=0, rz=0):
    """degrees; applied X then Y then Z"""
    a, b, c = (math.radians(q) for q in (rx, ry, rz))
    X = np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]])
    Y = np.array([[math.cos(b), 0, math.sin(b)], [0, 1, 0], [-math.sin(b), 0, math.cos(b)]])
    Z = np.array([[math.cos(c), -math.sin(c), 0], [math.sin(c), math.cos(c), 0], [0, 0, 1]])
    return Z @ Y @ X

# ------------------------------------------------------------------ noise
_rng = np.random.default_rng(7)
_LAT = _rng.random((48, 48, 48)).astype(F) * 2 - 1
_LATF = ndimage.spline_filter(_LAT, order=3, mode='grid-wrap').astype(F)
def noise(P, freq, seed=0):
    """smooth 3D noise, roughly -1..1. freq = features per metre (number, or 3 numbers to stretch it)"""
    q = (np.asarray(P) * freq + np.array([seed * 7.13, seed * 3.71, seed * 11.9])).T % 48
    return np.clip(ndimage.map_coordinates(_LATF, q, order=3, mode='grid-wrap', prefilter=False) * 1.6, -1.4, 1.4)
def fbm(P, freq, octaves=4, seed=0, gain=0.5):
    s, a, t = 0, 1, 0
    for i in range(octaves): s = s + a * noise(P, np.asarray(freq) * (2.03 ** i), seed + i); t += a; a *= gain
    return s / t
def ridged(P, freq, octaves=3, seed=0):
    s, a, t = 0, 1, 0
    for i in range(octaves): s = s + a * (1 - np.abs(noise(P, np.asarray(freq) * (2.1 ** i), seed + i)) * 1.6); t += a; a *= 0.5
    return s / t
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, t): return a * (1 - t) + b * t

# ------------------------------------------------------------------ shapes
class Prim:
    def __init__(s, bone, color, k, fur, flow, op, tag, noweight): s.bone, s.color, s.k, s.fur, s.flow, s.op, s.tag, s.noweight = bone, color, k, fur, flow, op, tag, noweight
class Ell(Prim):
    def set(s, c, r, R): s.c, s.r, s.R = v3(c), v3(r), R; ext = np.sqrt(((s.R * s.r) ** 2).sum(1)); s.lo, s.hi = s.c - ext, s.c + ext; return s
    def d(s, P):
        q = (P - s.c) @ s.R; a = q / s.r; k0 = np.sqrt((a * a).sum(-1)); b = a / s.r; k1 = np.sqrt((b * b).sum(-1))
        return np.where(k0 < 1e-5, -s.r.min(), k0 * (k0 - 1) / np.maximum(k1, 1e-9))
class Cone(Prim):
    """tapered capsule from a to b; flat = (sideways, depth) scaling of the cross-section, `up` picks the depth direction"""
    def set(s, a, b, ra, rb, flat, up):
        s.a, s.b, s.ra, s.rb = v3(a), v3(b), ra, rb; s.flat = flat; m = max(ra, rb) * (max(flat) if flat else 1); s.lo, s.hi = np.minimum(s.a, s.b) - m, np.maximum(s.a, s.b) + m
        if flat: y = norm(s.b - s.a); z = v3(up) - y * np.dot(up, y); z = norm(z); x = np.cross(y, z); s.B = np.stack([x, y, z], 1)
        return s
    def d(s, P):
        ab = s.b - s.a; p = P - s.a; t = np.clip((p @ ab) / max(ab @ ab, 1e-12), 0, 1); q = p - t[..., None] * ab
        if s.flat: q = q @ s.B; q = q / np.array([s.flat[0], 1, s.flat[1]]); return (np.sqrt((q * q).sum(-1)) - (s.ra + (s.rb - s.ra) * t)) * min(1, *s.flat)
        return np.sqrt((q * q).sum(-1)) - (s.ra + (s.rb - s.ra) * t)
class Box(Prim):
    def set(s, c, h, R, rad): s.c, s.h, s.R, s.rad = v3(c), v3(h), R, rad; ext = np.abs(s.R) @ (s.h + rad); s.lo, s.hi = s.c - ext, s.c + ext; return s
    def d(s, P): q = np.abs((P - s.c) @ s.R) - s.h; return np.sqrt((np.maximum(q, 0) ** 2).sum(-1)) + np.minimum(q.max(-1), 0) - s.rad

MX = np.array([-1.0, 1, 1])
def mirror_bone(b): return b[:-2] + '.R' if b.endswith('.L') else b

class Sculpt:
    def __init__(s, name):
        s.name = name; s.prims = []; s.bones = {}; s.order = []; s.hard = []; s.eyes = []; s.disp = None; s.paint = None; s.bald = None; s.cards = []; s.mouth = None; s.defaults = dict(color=(0.5, 0.5, 0.5), k=0.05, fur=0.0, flow=(0, -1, 0)); s.meta = {}
    # ---- skeleton
    def bone(s, name, pos, parent=None):
        """a joint. '.L' bones also create their '.R' mirror"""
        s.bones[name] = (v3(pos), parent); s.order.append(name)
        if name.endswith('.L'): r = mirror_bone(name); s.bones[r] = (v3(pos) * MX, mirror_bone(parent) if parent else None); s.order.append(r)
        return v3(pos)
    def j(s, name): return s.bones[name][0]
    # ---- shapes. sym=True adds the mirrored copy too
    def _add(s, cls, args, bone, sym, op, kw):
        o = {**s.defaults, **kw}; color = hexrgb(o['color']) if isinstance(o['color'], int) else v3(o['color']); flow = norm(v3(o['flow'])) if o['flow'] is not None else None
        p = cls(bone, color, o['k'], o['fur'], flow, op, o.get('tag'), o.get('noweight', False)).set(*args); s.prims.append(p)
        if sym:
            if cls is Ell: a2 = (args[0] * MX, args[1], np.diag(MX) @ args[2] @ np.diag(MX))
            elif cls is Cone: a2 = (args[0] * MX, args[1] * MX, args[2], args[3], args[4], v3(args[5]) * MX)
            else: a2 = (args[0] * MX, args[1], np.diag(MX) @ args[2] @ np.diag(MX), args[3])
            s.prims.append(cls(mirror_bone(bone), color, o['k'], o['fur'], flow * MX if flow is not None else None, op, o.get('tag'), o.get('noweight', False)).set(*a2))
        return p
    def ell(s, bone, c, r, R=None, sym=False, op='+', **kw): return s._add(Ell, (v3(c), v3(r), np.eye(3) if R is None else R), bone, sym, op, kw)
    def cone(s, bone, a, b, ra, rb, flat=None, up=(0, 0, 1), sym=False, op='+', **kw):
        kw.setdefault('flow', norm(v3(b) - v3(a))); return s._add(Cone, (v3(a), v3(b), ra, rb, flat, up), bone, sym, op, kw)
    def box(s, bone, c, h, R=None, rad=0.01, sym=False, op='+', **kw): return s._add(Box, (v3(c), v3(h), np.eye(3) if R is None else R, rad), bone, sym, op, kw)
    def tube(s, bone, pts, radii, sym=False, op='+', **kw):
        """a chain of tapered capsules through pts"""
        radii = radii if hasattr(radii, '__len__') else [radii] * len(pts)
        for i in range(len(pts) - 1): s.cone(bone if isinstance(bone, str) else bone[min(i, len(bone) - 1)], pts[i], pts[i + 1], radii[i], radii[i + 1], sym=sym, op=op, **kw)
    # ---- hard parts (teeth, claws, horns, bones): plain coloured meshes, rigid on one bone
    def horn(s, bone, pts, radii, color, tip=None, sides=7, ridges=0.0, ridge_n=30, sym=False, squash=1.0, up=(0, 0, 1), smooth_path=True, seg=None):
        """tube along a curved path, tapering through radii. color -> tip is a gradient. ridges = ring depth as a share of the radius"""
        pts = np.array([v3(p) for p in pts]); radii = np.array(radii if hasattr(radii, '__len__') else [radii, radii * 0.05], float); n = seg or max(3, (len(pts) - 1) * 4)
        tt = np.linspace(0, 1, n + 1); u = np.linspace(0, 1, len(pts))
        if smooth_path and len(pts) > 2: from scipy.interpolate import PchipInterpolator as CS, CubicSpline; C = CubicSpline(u, pts, axis=0)(tt)
        else: C = np.stack([np.interp(tt, u, pts[:, i]) for i in range(3)], 1)
        R = np.interp(tt, np.linspace(0, 1, len(radii)), radii)
        T = norm(np.gradient(C, axis=0)); c0 = hexrgb(color) if isinstance(color, int) else v3(color); c1 = c0 if tip is None else (hexrgb(tip) if isinstance(tip, int) else v3(tip))
        V, N, Co, Fc = [], [], [], []; up = v3(up)
        for i in range(n + 1):
            t = T[i]; b = up - t * (up @ t); b = norm(b) if np.linalg.norm(b) > 1e-4 else norm(np.cross(t, [1, 0, 0.01])); a = np.cross(t, b); rr = R[i] * (1 + ridges * math.sin(i / n * ridge_n * 2 * math.pi))
            for q in range(sides): an = q / sides * 2 * math.pi; dr = a * math.cos(an) + b * math.sin(an) * squash; V.append(C[i] + dr * rr); N.append(norm(a * math.cos(an) + b * math.sin(an) / max(squash, 0.2))); Co.append(mix(c0, c1, tt[i]) * (1 - 0.25 * (ridges > 0) * (math.sin(i / n * ridge_n * 2 * math.pi) < 0)))
        for i in range(n):
            for q in range(sides): a0 = i * sides + q; a1 = i * sides + (q + 1) % sides; b0 = a0 + sides; b1 = a1 + sides; Fc += [[a0, a1, b1], [a0, b1, b0]]
        k = len(V); V.append(C[-1] + T[-1] * R[-1]); N.append(T[-1]); Co.append(c1); Fc += [[n * sides + q, n * sides + (q + 1) % sides, k] for q in range(sides)]
        s.mesh(bone, np.array(V), np.array(Fc), np.array(Co), np.array(N), sym)
    def mesh(s, bone, V, Fc, Co, N=None, sym=False):
        V = np.asarray(V, float); Fc = np.asarray(Fc, int); Co = np.broadcast_to(np.asarray(Co, float), V.shape).copy(); n = np.cross(V[Fc[:, 1]] - V[Fc[:, 0]], V[Fc[:, 2]] - V[Fc[:, 0]])
        if N is None: N = np.zeros_like(V); [np.add.at(N, Fc[:, i], n) for i in range(3)]; N = norm(N)
        if (n * N[Fc].mean(1)).sum() < 0: Fc = Fc[:, ::-1]
        s.hard.append((bone, V, Fc, Co, N))
        if sym: s.hard.append((mirror_bone(bone), V * MX, Fc[:, ::-1], Co, N * MX))
    def ball(s, bone, c, r, color, R=None, sym=False, seg=(10, 7)):
        r = np.broadcast_to(v3(r), 3); V, Fc = _sphere(*seg); N = norm(V / r); P = V * r
        if R is not None: P, N = P @ R.T, N @ R.T
        s.mesh(bone, P + v3(c), Fc, hexrgb(color) if isinstance(color, int) else v3(color), N, sym)
    def eye(s, bone, c, r, iris, sclera=0x140c08, pupil=0x020202, iris_r=0.62, pupil_r=0.26, slit=1.0, look=(0, 0, 1), sym=True):
        """eyeball centred on its own bone. iris_r / pupil_r = share of the eyeball radius. slit < 1 makes a cat/goat pupil"""
        s.eyes.append((bone, v3(c), r, hexrgb(iris), hexrgb(sclera), hexrgb(pupil), iris_r, pupil_r, slit, norm(v3(look))))
        if sym: s.eyes.append((mirror_bone(bone), v3(c) * MX, r, hexrgb(iris), hexrgb(sclera), hexrgb(pupil), iris_r, pupil_r, slit, norm(v3(look)) * MX))
    def grow(s, bones, c, k):
        """enlarge everything that hangs on these bones k times around the point c (a bigger head, for example)"""
        c = v3(c); g = lambda p: c + (p - c) * k; bones = set(bones)
        for p in s.prims:
            if p.bone in bones:
                p.k *= k
                if isinstance(p, Ell): p.set(g(p.c), p.r * k, p.R)
                elif isinstance(p, Cone): f = p.flat; B = getattr(p, 'B', None); p.set(g(p.a), g(p.b), p.ra * k, p.rb * k, f, B[:, 2] if f else None)
                else: p.set(g(p.c), p.h * k, p.R, p.rad * k)
        s.hard = [(b, g(V) if b in bones else V, *r) for b, V, *r in s.hard]; s.eyes = [(e[0], g(e[1]), e[2] * k, *e[3:]) if e[0] in bones else e for e in s.eyes]
        for b in bones & set(s.bones): s.bones[b] = (g(s.bones[b][0]), s.bones[b][1])
        if s.mouth and 'jaw' in bones: s.mouth = (g(v3(s.mouth[0])), v3(s.mouth[1]) * k, s.mouth[2])
    # ---- hair cards: long clumps that break up the outline
    def hair(s, n, length, width, where=None, tags=None, lift=0.35, droop=0.5, seed=1, bright=1.0, minfur=0.3, color=None, light=(0, 0, 0)):
        """scatter n clumps on the furry skin. length (lo, hi) m, width m, where(P, N) -> 0..1 density, lift = how far they stand off, droop = pull of gravity, light = turns the shading normal that way (beards face down and go black otherwise), color = instead of the colour of the fur below (moss)"""
        s.cards.append(dict(n=n, length=length, width=width, where=where, lift=lift, droop=droop, seed=seed, bright=bright, minfur=minfur, tags=tags, light=v3(light), color=hexrgb(color) if isinstance(color, int) else color))

    def tufts(s, bone, pts, length, width, color, each=2, lift=0.1, droop=0.8, flow=(0, -1, 0), seed=1, spread=0.01, light=(0, 0.4, 0)):
        """hair clumps hung from given points instead of from the fur: moss on antlers, a frayed hem, loose straw. flow = one direction or one per point"""
        rg = np.random.default_rng(seed); P = np.repeat(np.array([v3(p) for p in pts]), each, 0); n = rg.normal(0, 1, P.shape) * [1, 0.2, 1]; fl = np.repeat(norm(np.broadcast_to(v3(flow), (len(pts), 3))), each, 0)
        s.cards.append(dict(n=len(P), length=length, width=width, where=None, lift=lift, droop=droop, seed=seed, bright=1.0, minfur=0, tags=None, light=v3(light), color=hexrgb(color) if isinstance(color, int) else color, pts=P + rg.normal(0, spread, P.shape), nrm=norm(n), flow=fl, bone=bone))

    # ------------------------------------------------------------------ evaluation
    def axes(s, h, focus=None, pad=0.06):
        """grid lines, denser inside the focus boxes [(lo, hi, h2), ...] (e.g. the head)"""
        lo = np.min([p.lo for p in s.prims if p.op == '+'], 0) - pad; hi = np.max([p.hi for p in s.prims if p.op == '+'], 0) + pad; out = []
        for i in range(3):
            x, a = [lo[i]], lo[i]
            while a < hi[i]:
                st = h
                for f in focus or []:
                    d = max(f[0][i] - a, a - f[1][i], 0); st = min(st, f[2] + d * 0.12)
                a += st; x.append(a)
            out.append(np.array(x))
        return out
    def field(s, ax, band=0.09):
        mk = max(p.k for p in s.prims); band = band if mk < 0.13 else mk * 1.4
        D = np.full([len(a) for a in ax], band * 2, F)
        for p in s.prims:
            m = band + p.k; sl = [slice(max(0, np.searchsorted(ax[i], p.lo[i] - m) - 1), np.searchsorted(ax[i], p.hi[i] + m) + 1) for i in range(3)]
            g = np.stack(np.meshgrid(*[ax[i][sl[i]] for i in range(3)], indexing='ij'), -1)
            if not g.size: continue
            d = np.minimum(p.d(g), band * 2).astype(F); c = D[tuple(sl)]; k = max(p.k, 1e-4)
            if p.op == '+': h = np.maximum(k - np.abs(c - d), 0) / k; D[tuple(sl)] = np.minimum(c, d) - h * h * k * 0.25
            else: e = -d; h = np.maximum(k - np.abs(c - e), 0) / k; D[tuple(sl)] = np.maximum(c, e) + h * h * k * 0.25
        return D
    def surface(s, h=0.012, focus=None):
        t = time.time(); ax = s.axes(h, focus); D = s.field(ax); V, Fc, _, _ = measure.marching_cubes(D, 0.0)
        P = np.stack([np.interp(V[:, i], np.arange(len(ax[i])), ax[i]) for i in range(3)], 1); Fc = Fc[:, ::-1]
        # keep the big connected piece(s) only
        from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
        n, lab = connected_components(coo_matrix((np.ones(len(Fc) * 2), (np.r_[Fc[:, 0], Fc[:, 1]], np.r_[Fc[:, 1], Fc[:, 2]])), shape=(len(P), len(P)))); cnt = np.bincount(lab); keep = cnt[lab] > max(400, cnt.max() * 0.004)
        mp = np.cumsum(keep) - 1; Fc = mp[Fc[keep[Fc].all(1)]]; P = P[keep]
        fn = np.cross(P[Fc[:, 1]] - P[Fc[:, 0]], P[Fc[:, 2]] - P[Fc[:, 0]])
        if (fn * (P[Fc].mean(1))).sum() < 0: Fc = Fc[:, ::-1]
        print(f'[{s.name}] sculpt {D.shape} -> {len(P)} verts {len(Fc)} tris {time.time() - t:.1f}s', flush=True); return P, Fc
    def attrs(s, P, soft=0.03, chunk=200000):
        """blend per-point data from the shapes: colour, fur length, fur direction, bone weights, tag masks"""
        U = [p for p in s.prims if p.op == '+' and not p.noweight]; bi = {b: i for i, b in enumerate(s.order)}; n = len(P); col = np.zeros((n, 3)); fur = np.zeros(n); flow = np.zeros((n, 3)); W = np.zeros((n, len(s.order))); tags = {}
        for a in range(0, n, chunk):
            Q = P[a:a + chunk]; ds = np.stack([p.d(Q) for p in U], 1); m = np.minimum(ds.min(1, keepdims=True), 0.02); w = np.exp(-(ds - m) / (soft * 0.45)); w /= w.sum(1, keepdims=True); wb = np.exp(-(ds - m) / soft); wb /= wb.sum(1, keepdims=True)
            col[a:a + chunk] = w @ np.array([p.color for p in U]); fur[a:a + chunk] = w @ np.array([p.fur for p in U], float); flow[a:a + chunk] = w @ np.array([p.flow for p in U])
            for i, p in enumerate(U):
                W[a:a + chunk, bi[p.bone]] += wb[:, i]
                if p.tag: tags.setdefault(p.tag, np.zeros(n))[a:a + chunk] += w[:, i]
        if s.bald: fur *= s.bald(P)
        return dict(color=col, fur=fur, flow=flow, W=W, tags=tags)

def _sphere(nu, nv):
    V = [[0, 0, 1.0]]
    for i in range(1, nv):
        t = i / nv * math.pi
        for k in range(nu): p = k / nu * 2 * math.pi; V.append([math.sin(t) * math.cos(p), math.sin(t) * math.sin(p), math.cos(t)])
    V.append([0, 0, -1.0]); Fc = [[0, 1 + k, 1 + (k + 1) % nu] for k in range(nu)]
    for i in range(nv - 2):
        for k in range(nu): a, b = 1 + i * nu + k, 1 + i * nu + (k + 1) % nu; Fc += [[a, a + nu, b + nu], [a, b + nu, b]]
    e = len(V) - 1; o = 1 + (nv - 2) * nu; Fc += [[o + k, e, o + (k + 1) % nu] for k in range(nu)]; return np.array(V), np.array(Fc)

def vnormals(P, Fc):
    n = np.cross(P[Fc[:, 1]] - P[Fc[:, 0]], P[Fc[:, 2]] - P[Fc[:, 0]]); N = np.zeros_like(P); [np.add.at(N, Fc[:, i], n) for i in range(3)]; return norm(N)
def adjacency(n, Fc):
    from scipy.sparse import coo_matrix; e = np.r_[Fc[:, [0, 1]], Fc[:, [1, 2]], Fc[:, [2, 0]]]; A = coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(n, n)).tocsr(); A.data[:] = 1; d = np.asarray(A.sum(1)).ravel(); from scipy.sparse import diags; return diags(1 / np.maximum(d, 1)) @ A
def cavity(P, Fc, N, it=6):
    """concave (-) to convex (+), from how far the surface sits from its own smoothed copy"""
    A = adjacency(len(P), Fc); Q = P
    for _ in range(it): Q = A @ Q
    return ((P - Q) * N).sum(1)
