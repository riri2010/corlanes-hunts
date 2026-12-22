"""El Silbon, the Whistler: 3.1 m of dead plainsman. Straw hat, a grey face worn down to the grin, a ragged ruana, arms to his knees, his father's bones in a sack."""
from sculpt import *
from parts import *

SKIN, SKIN_D, PONCHO, SHIRT, TROU, STRAW, SACK, BONE = 0x9b9587, 0x655e56, 0x716561, 0x94866a, 0x6f6250, 0xcfb274, 0xa1865c, 0xe0d4b4
Q = 1.30; H = np.array([0, 2.86, 0.12]); hd = lambda x, y, z: H + np.array([x, y, z]) * Q

class Cloth(Prim):
    """a hanging tube of cloth: from a down to b, elliptical radii r0 -> r1, folds that deepen towards a ragged hem"""
    def set(s, a, b, r0, r1, t=0.010, folds=9, fold=0.10, rag=0.06, seed=0, R=None, top=0.03):
        s.a, s.b = v3(a), v3(b); s.L = np.linalg.norm(s.b - s.a); ax = (s.b - s.a) / s.L; z = v3([0, 0, 1.0]) if R is None else v3(R); z = norm(z - ax * (z @ ax)); s.B = np.stack([np.cross(ax, z), ax, z], 1); s.r0, s.r1, s.t, s.folds, s.fold, s.rag, s.seed, s.top = v3(r0), v3(r1), t, folds, fold, rag, seed, top
        m = max(*r0, *r1) * (1 + fold) + 0.03; s.lo, s.hi = np.minimum(s.a, s.b) - m, np.maximum(s.a, s.b) + m; return s
    def d(s, P):
        q = (P - s.a) @ s.B; u = np.clip(q[..., 1] / s.L, 0, 1); th = np.arctan2(q[..., 0], q[..., 2]); r = s.r0 + (s.r1 - s.r0) * u[..., None]; e = np.stack([q[..., 0], q[..., 2]], -1) / r; k0 = np.sqrt((e * e).sum(-1)); k1 = np.sqrt(((e / r) ** 2).sum(-1))
        f = s.fold * (0.12 + 0.88 * u) * (0.7 * np.cos(th * s.folds + 1.7 * np.sin(th * 2 + s.seed) + s.seed) + 0.3 * np.cos(th * (s.folds * 2 + 1) + s.seed * 2.1)); shell = np.abs(k0 * (k0 - 1 - f) / np.maximum(k1, 1e-9)) * 0.92 - s.t
        hem = s.L - s.rag * (0.5 + 0.5 * np.sin(th * 5 + s.seed * 3)) * (0.5 + 0.5 * np.sin(th * 13 + s.seed)) - s.rag * 0.55 * np.abs(((th * 23 / (2 * math.pi) + s.seed) % 1) * 2 - 1) - s.rag * 0.9 * (np.sin(th * 3 + s.seed * 5) > 0.75)
        return np.maximum(np.maximum(shell, (q[..., 1] - hem) * 0.75), -q[..., 1] - s.top)

class Brim(Prim):
    """the hat brim: a wide drooping disc with waves, bites and a broken edge. local frame R at c"""
    def set(s, c, r, R, t=0.009): s.c, s.r, s.R, s.t = v3(c), r, R, t; s.lo, s.hi = s.c - [r * 1.08, 0.20, r * 1.08], s.c + [r * 1.08, 0.14, r * 1.08]; return s
    def d(s, P): q = (P - s.c) @ s.R; rr = np.hypot(q[..., 0], q[..., 2]); th = np.arctan2(q[..., 0], q[..., 2]); return np.maximum(np.abs(q[..., 1] - brim_y(rr / s.r, th) * s.r) * 0.86 - s.t, (rr - s.r * brim_r(th)) * 0.8)
def brim_y(u, th): return -0.22 * np.clip(u - 0.22, 0, 2) ** 2 + u * u * (0.050 * np.sin(2 * th + 0.8) + 0.030 * np.sin(5 * th + 2.0)) - 0.10 * u ** 3 * np.exp(-((((th - 2.3 + math.pi) % (2 * math.pi)) - math.pi) / 0.55) ** 2)
def brim_r(th):
    w = lambda c, a, b: a * np.exp(-((((th - c + math.pi) % (2 * math.pi)) - math.pi) / b) ** 2)
    return 1 + 0.025 * np.sin(th * 7 + 1) + 0.014 * np.sin(th * 31) + 0.012 * np.sin(th * 53 + 2) - w(-0.75, 0.24, 0.085) - w(1.55, 0.16, 0.13) - w(2.9, 0.28, 0.07) - w(-2.1, 0.12, 0.20)

HAT = H + np.array([0, 0.084, -0.030]) * Q; HR = rot(-4, 0, -5); BR = 0.60; SKULL = np.array([0.232, 2.520, -0.335])

def make():
    s = Sculpt('elilbon'); s.defaults.update(color=SKIN, k=0.03, fur=0.0)
    s.bone('hips', (0, 1.62, -0.02)); s.bone('spine', (0, 1.80, -0.02), 'hips'); s.bone('spine2', (0, 2.02, -0.04), 'spine'); s.bone('chest', (0, 2.28, -0.05), 'spine2'); s.bone('neck', (0, 2.58, -0.01), 'chest'); s.bone('head', (0, 2.72, 0.05), 'neck')
    s.bone('jaw', hd(0, -0.050, 0.000), 'head'); E = hd(0.0385, 0.002, 0.086); s.bone('eye.L', E, 'head'); s.bone('sack', (0.13, 2.52, -0.20), 'chest')
    s.bone('clav.L', (0.05, 2.53, 0.02), 'chest'); S = s.bone('arm.L', (0.235, 2.51, -0.04), 'clav.L'); d1 = norm(v3([0.56, -0.83, -0.03])); El = s.bone('fore.L', S + d1 * 0.63, 'arm.L'); d2 = norm(v3([0.44, -0.89, 0.12])); Wr = El + d2 * 0.62
    L = s.bone('leg.L', (0.120, 1.56, 0.0), 'hips'); K = s.bone('shin.L', (0.155, 0.86, 0.05), 'leg.L'); A = np.array([0.165, 0.10, -0.05]); fr = lambda d: frame(d, (0, 0, 1)); MXs = ((1, '.L'), (-1, '.R'))
    def cloth(bone, a, b, r0, r1, color, tag, k=0.012, **kw): c = Cloth(bone, hexrgb(color), k, 0.0, norm(v3(b) - v3(a)), '+', tag, False).set(a, b, r0, r1, **kw); s.prims.append(c); return c

    # --- the ruana first (it is hollow; the body goes inside afterwards)
    P_ = dict(color=PONCHO, tag='poncho')
    cloth('chest', (0, 2.60, -0.015), (0, 1.60, 0.005), (0.215, 0.125), (0.250, 0.215), PONCHO, 'poncho', folds=8, fold=0.085, rag=0.20, seed=1.3, t=0.0105)
    for sg, sd in MXs: a = S * [sg, 1, 1] + [-0.10 * sg, 0.035, 0]; cloth('arm' + sd, a, a + d1 * [sg, 1, 1] * 0.46, (0.080, 0.085), (0.118, 0.128), PONCHO, 'poncho', folds=6, fold=0.10, rag=0.13, seed=2.2 + sg, t=0.0100)
    s.cone('chest', (0.02, 2.570, -0.02), S + [0.0, 0.030, 0], 0.088, 0.078, flat=(1.0, 1.15), sym=True, k=0.05, **P_); s.ell('chest', (0, 2.54, -0.055), (0.17, 0.075, 0.105), k=0.05, **P_)
    s.cone('chest', (0, 2.75, 0.10), (0, 2.36, 0.185), 0.105, 0.012, flat=(0.80, 1.3), op='-', k=0.015)  # open neck
    s.tube('chest', [(0.068, 2.63, -0.01), (0.075, 2.585, 0.075), (0.045, 2.47, 0.145), (0, 2.355, 0.165)], [0.016, 0.017, 0.016, 0.014], sym=True, k=0.02, **P_)  # its rolled edge
    # --- body: skin over a coat rack
    s.ell('chest', (0, 2.36, -0.035), (0.150, 0.215, 0.105)); s.ell('spine', (0, 1.98, -0.03), (0.095, 0.26, 0.075), color=SHIRT, tag='shirt'); s.ell('hips', (0, 1.62, -0.02), (0.130, 0.115, 0.095), color=TROU, tag='trou')
    s.tube('chest', [(0.018, 2.525, 0.070), (0.10, 2.555, 0.075), (0.195, 2.555, 0.005)], [0.013, 0.012, 0.014], sym=True, k=0.018); s.tube('chest', [(0, 2.52, 0.062), (0, 2.25, 0.078)], [0.012, 0.012], k=0.02)
    for i in range(4): y = 2.485 - i * 0.052; s.tube('chest', [(0.012, y - 0.02, 0.074), (0.065, y, 0.066), (0.12, y + 0.03, 0.020)], [0.0085, 0.010, 0.009], sym=True, k=0.014)
    s.cone('neck', (0, 2.55, -0.025), (0, 2.76, 0.055), 0.046, 0.042, k=0.04); s.tube('neck', [(0.020, 2.535, 0.055), (0.040, 2.64, 0.058), (0.062, 2.76, 0.062)], [0.0095, 0.0115, 0.010], sym=True, k=0.012); s.tube('neck', [(0, 2.56, 0.035), (0, 2.65, 0.068), (0, 2.74, 0.090)], [0.013, 0.0165, 0.013], k=0.015); s.ell('neck', (0, 2.665, 0.082), (0.014, 0.017, 0.013), k=0.012)
    # --- arms: sleeves in rags, then bare bone and tendon
    s.cone('arm.L', S, El, 0.050, 0.043, sym=True, color=SHIRT, tag='shirt'); s.ell('fore.L', El, (0.045, 0.050, 0.050), sym=True, color=SHIRT, tag='shirt')
    for sg, sd in MXs: cloth('fore' + sd, El * [sg, 1, 1] - d2 * [sg, 1, 1] * 0.02, (El + d2 * 0.36) * [sg, 1, 1], (0.034, 0.036), (0.070, 0.074), SHIRT, 'shirt', folds=5, fold=0.16, rag=0.15, seed=4.1 + sg, t=0.0085)
    s.cone('fore.L', El, Wr, 0.031, 0.0225, sym=True); s.ell('fore.L', mix(El, Wr, 0.26), (0.036, 0.13, 0.033), fr(d2), sym=True, k=0.02); B = fr(d2)
    for x in (0.017, -0.017): s.tube('fore.L', [mix(El, Wr, 0.2) + B @ [x * 1.3, 0, 0.012], Wr + B @ [x * 0.75, 0, 0.007]], [0.0095, 0.0098], sym=True, k=0.010)
    pn = norm(v3([0.80, 0.42, 0.42])); hand(s, Wr, d2, pn, size=1.50, finger=0.185, r=0.0108, skin=SKIN, claw=0x5a5040, claw_len=0.030, claw_r=0.0075, spread=8, curl=17, knuckle=1.5); B = frame(d2, pn)
    for i in range(4): x = (i - 1.5) * 0.029; s.tube('hand.L', [Wr + B @ np.array([x * 0.45, 0.02, 0.025]) * 1.5, Wr + B @ np.array([x, 0.105, 0.019]) * 1.5], [0.0062, 0.0078], sym=True, k=0.008)
    # --- legs: trousers worn to threads below the knee
    s.cone('leg.L', L + [0, 0.02, 0], K, 0.090, 0.064, sym=True, color=TROU, tag='trou', k=0.05); s.ell('shin.L', K + [0, 0, 0.010], (0.062, 0.072, 0.066), sym=True, color=TROU, tag='trou')
    for sg, sd in MXs: cloth('shin' + sd, K * [sg, 1, 1] + [0, 0.02, 0], (K + (A - K) * (0.76 if sg > 0 else 0.62)) * [sg, 1, 1], (0.046, 0.050), (0.088, 0.096), TROU, 'trou', folds=6, fold=0.13, rag=0.20, seed=6.5 + 2 * sg, t=0.0095)
    s.cone('shin.L', K, A, 0.037, 0.027, sym=True); s.ell('shin.L', mix(K, A, 0.3) + [0, 0, -0.026], (0.033, 0.13, 0.034), sym=True, k=0.02); s.tube('shin.L', [mix(K, A, 0.5) + [0, 0, 0.02], A + [0, 0.06, 0.016]], [0.012, 0.011], sym=True, k=0.015); s.ell('shin.L', A + [0.012, 0.025, 0], (0.036, 0.030, 0.034), sym=True, k=0.02)
    foot(s, A, length=0.42, width=0.125, skin=SKIN, claw=0x4e4538, claw_len=0.012, h=0.075)
    for x in (-0.026, -0.008, 0.012, 0.030): s.tube('foot.L', [A + [x * 0.5, -0.015, 0.045], (A[0] + x * 1.1 + 0.022, 0.062, 0.10), (A[0] + x * 1.45 + 0.036, 0.036, 0.185)], [0.0065, 0.0072, 0.0075], sym=True, k=0.010)

    # --- the sack of bones, its rope over his left shoulder
    s_ = dict(color=SACK, tag='sack'); s.ell('sack', (0.075, 1.98, -0.42), (0.225, 0.300, 0.190), rot(0, 0, -6), k=0.06, **s_); s.ell('sack', (0.045, 1.80, -0.43), (0.235, 0.190, 0.195), k=0.08, **s_); s.cone('sack', (0.10, 2.22, -0.38), (0.135, 2.40, -0.31), 0.125, 0.070, k=0.08, **s_)
    s.tube('sack', [(0.135, 2.40, -0.31), (0.14, 2.47, -0.29)], [0.066, 0.108], k=0.03, **s_); s.ell('sack', (0.142, 2.515, -0.285), (0.082, 0.050, 0.080), op='-', k=0.012)
    for c, r in (((0.24, 2.02, -0.50), 0.055), ((-0.06, 1.86, -0.58), 0.060), ((0.12, 1.74, -0.60), 0.062), ((-0.10, 2.05, -0.50), 0.045), ((0.22, 1.80, -0.46), 0.058)): s.ell('sack', c, np.ones(3) * r, k=0.05, **s_)  # skulls and knuckles pressing from inside
    s.tube('sack', [(-0.10, 1.92, -0.585), (0.05, 2.02, -0.605), (0.20, 1.95, -0.590)], [0.020, 0.017, 0.022], k=0.03, **s_)
    rope = dict(color=0x8d7348, tag='rope', k=0.008); s.tube('sack', [np.array([0.135, 2.405, -0.31]) + [0.077 * math.cos(t), 0.010 * math.sin(t * 2), 0.077 * math.sin(t)] for t in np.linspace(0, 2 * math.pi, 13)], 0.0125, **rope)
    s.tube('chest', [(0.135, 2.43, -0.235), (0.160, 2.625, -0.125), (0.150, 2.670, -0.010), (0.105, 2.565, 0.122), (0.015, 2.330, 0.188), (-0.095, 2.080, 0.202), (-0.200, 1.90, 0.140), (-0.232, 1.86, 0.0)], 0.0150, **rope)
    B_ = dict(color=BONE, tag='bone'); c = SKULL; SR = rot(-8, 38, 14); k_ = lambda p: c + SR @ np.array(p); s.ell('sack', c, (0.066, 0.072, 0.082), SR, k=0.01, **B_); s.ell('sack', k_((0, -0.050, 0.045)), (0.042, 0.045, 0.040), SR, k=0.02, **B_)  # his father's skull, looking over his shoulder
    for x in (0.026, -0.026): s.ell('sack', k_((x, -0.008, 0.084)), (0.0195, 0.0185, 0.030), SR, op='-', k=0.006)
    s.ell('sack', k_((0, -0.040, 0.086)), (0.0085, 0.014, 0.020), SR, op='-', k=0.004)
    sbones(s, k_, SR)

    # --- the face. sizes in head units
    f = dict(color=SKIN, fur=0.0); D = dict(color=SKIN_D, fur=0.0); e = lambda bone, c, r, R=None, k=0.02, **kw: s.ell(bone, hd(*c), np.array(r) * Q, R, k=k * Q, **kw); tb = lambda bone, pts, rr, k=0.012, **kw: s.tube(bone, [hd(*p) for p in pts], [x * Q for x in rr], k=k * Q, **kw)
    e('head', (0, 0.050, -0.045), (0.092, 0.105, 0.112), k=0.04, **f); e('head', (0, -0.015, 0.040), (0.076, 0.100, 0.072), k=0.04, **f); e('head', (0, 0.070, 0.045), (0.070, 0.055, 0.060), k=0.03, **f)
    tb('head', [(0, 0.026, 0.112), (0.036, 0.036, 0.110), (0.074, 0.022, 0.072)], [0.0110, 0.0145, 0.0110], k=0.018, sym=True, **f)  # brow bone
    e('head', (0.100, 0.028, 0.040), (0.022, 0.040, 0.040), k=0.03, op='-', sym=True)  # hollow temples
    tb('head', [(0.040, -0.034, 0.098), (0.070, -0.028, 0.076), (0.086, -0.012, 0.020)], [0.0125, 0.0140, 0.0105], k=0.016, sym=True, **f)  # cheekbones
    e('head', (0.074, -0.078, 0.052), (0.026, 0.036, 0.042), rot(0, 0, 14), k=0.022, op='-', sym=True)  # hollow cheeks
    e('head', (0, -0.075, 0.078), (0.052, 0.032, 0.050), k=0.025, **f)  # tooth-bearing bone
    s.cone('head', hd(0, 0.022, 0.110), hd(0, -0.014, 0.131), 0.0085 * Q, 0.0100 * Q, k=0.012 * Q, **f); e('head', (0.0085, -0.034, 0.128), (0.0075, 0.0175, 0.022), rot(-14, 0, 16), k=0.005, op='-', sym=True)  # what is left of the nose
    e('head', (0.0395, 0.001, 0.108), (0.0300, 0.0250, 0.036), rot(0, 0, 8), k=0.012, op='-', sym=True)  # deep sockets
    grin = [(0, -0.1010, 0.132), (0.024, -0.0990, 0.126), (0.046, -0.0900, 0.107), (0.064, -0.0740, 0.080), (0.076, -0.0540, 0.052)]; tb('head', grin, [0.0215, 0.0215, 0.0185, 0.0110, 0.0040], k=0.006, op='-', sym=True); e('head', (0, -0.098, 0.070), (0.052, 0.022, 0.055), k=0.008, op='-')
    s.mouth = (hd(0, -0.098, 0.085), np.array([0.066, 0.026, 0.070]) * Q, 0); V_ = dict(color=0x120a08, tag='void'); e('head', (0, -0.080, 0.050), (0.046, 0.010, 0.050), k=0.004, **V_)
    tb('jaw', [(0.074, -0.052, 0.002), (0.069, -0.108, 0.026), (0.044, -0.140, 0.080), (0, -0.149, 0.107)], [0.0135, 0.0165, 0.0165, 0.0185], k=0.016, sym=True, **f); e('jaw', (0, -0.156, 0.108), (0.030, 0.0165, 0.0185), k=0.016, **f); e('jaw', (0, -0.142, 0.050), (0.050, 0.014, 0.060), k=0.02, **f); e('jaw', (0, -0.124, 0.060), (0.026, 0.009, 0.045), k=0.004, color=0x5a2f30, tag='void')
    lip = lambda dy, dz: [(x * 1.02, y + dy * (1 - i * 0.18), z + dz) for i, (x, y, z) in enumerate(grin)]
    tb('head', lip(0.0215, 0.000), [0.0050, 0.0055, 0.0055, 0.0050, 0.0040], k=0.008, sym=True, **D); tb('jaw', lip(-0.0225, -0.002)[:4], [0.0055, 0.0060, 0.0055, 0.0045], k=0.008, sym=True, **D)  # lips dried back from the teeth
    for i, (x, y) in enumerate(((0.080, -0.075), (0.087, -0.066), (0.093, -0.056))): tb('head', [(x - 0.004, y + 0.030, 0.060 - i * 0.012), (x, y, 0.050 - i * 0.014), (x - 0.008, y - 0.032, 0.042 - i * 0.012)], [0.0025, 0.0045, 0.0025], k=0.006, sym=True, **f)  # creases beyond the corners of the grin
    r = 0.0178 * Q; lidded(s, 'head', E, r, 0x7b7268, w=1.0, h=0.36, slant=11, fwd=(0.10, 0, 1), shift=-0.06, thick=1.13, k=0.008 * Q); s.eye('eye.L', E, r, 0xe6deba, sclera=0x5c4a40, pupil=0x0a0806, iris_r=0.52, pupil_r=0.15)
    from scipy.interpolate import CubicSpline
    G = np.array([(-x, y, z) for x, y, z in grin[:0:-1]] + grin); C_ = CubicSpline(np.linspace(-1, 1, len(G)), G, axis=0); rg = np.random.default_rng(4)
    for row, bone, n in ((1, 'head', 14), (-1, 'jaw', 14)): # long flat teeth, a few stained, two missing
        for i in range(n):
            t = ((i + 0.5) / n * 2 - 1) * 0.86; p = C_(t) + np.array([0, 0, -0.0065]); ln = 0.0205 * (1 - 0.42 * abs(t)) * rg.uniform(0.86, 1.12); w = 0.0052 * (1 - 0.30 * abs(t)); tn = C_(t, 1); tn = norm(tn * [1, 0, 1]); fw = np.array([-tn[2], 0, tn[0]]); fw = fw if fw[2] > 0 else -fw
            if (row, i) in ((1, 9), (-1, 4)): continue
            col = [0xcdb98a, 0xbfa36a, 0xd8c89c, 0x9a7c4a][rg.choice(4, p=[0.4, 0.25, 0.25, 0.1])]; a = hd(*(p + [0, row * ln, 0])); b = hd(*(p + [rg.normal(0, 0.0008), row * 0.0012, rg.normal(0, 0.0012)])); s.horn(bone, [a, mix(a, b, 0.6), b], np.array([w * 0.75, w, w * 0.80]) * Q, 0x7a5c38, tip=col, sides=6, seg=3, squash=0.55, up=fw)

    # --- the hat
    h_ = dict(color=STRAW, tag='hat'); hp = lambda x, y, z: HAT + HR @ np.array([x, y, z]); s.prims.append(Brim('head', hexrgb(STRAW), 0.012, 0.0, v3([0, -1, 0]), '+', 'hat', False).set(HAT, BR, HR))
    s.cone('head', hp(0, 0.01, 0), hp(0, 0.125, -0.010), 0.150, 0.112, k=0.02, flat=(0.92, 1.06), up=HR[:, 2], **h_); s.ell('head', hp(0, 0.122, -0.010), (0.103, 0.068, 0.115), HR, k=0.03, **h_); s.ell('head', hp(0.012, 0.226, 0.01), (0.030, 0.050, 0.095), HR @ rot(0, 6, 0), op='-', k=0.05); s.ell('head', hp(0.085, 0.182, 0.075), (0.030, 0.040, 0.034), HR, op='-', k=0.03)  # pinched, dented crown
    s.tube('head', [hp(0.1425 * math.sin(t) * 0.93, 0.047, 0.1425 * math.cos(t) * 1.07) for t in np.linspace(0, 2 * math.pi, 17)], 0.0115, k=0.008, color=0x6b3428, tag='band')
    e('head', (0, 0.085, -0.035), (0.094, 0.050, 0.108), k=0.01, color=0x201a15, tag='void')  # no gap between scalp and hat

    # loose ends: straw, hair, fringe, threads, twine
    th = np.linspace(-math.pi, math.pi, 130)[:-1]; rim = [HAT + HR @ np.array([math.sin(t) * brim_r(t) * BR * 0.985, brim_y(brim_r(t), t) * BR, math.cos(t) * brim_r(t) * BR * 0.985]) for t in th]; s.tufts('head', rim, (0.03, 0.10), 0.022, 0xd9bf82, each=2, lift=0.0, droop=0.10, spread=0.004, seed=3, light=(0, 1.2, 0), flow=[HR @ np.array([math.sin(t), -0.30, math.cos(t)]) for t in th])
    a0 = np.r_[np.linspace(0.62, math.pi, 11), -np.linspace(0.62, math.pi, 11)]; s.tufts('head', [hd(0.090 * math.sin(t), 0.055, -0.045 + 0.108 * math.cos(t)) for t in a0], (0.26, 0.56), 0.034, 0x5d554a, each=4, lift=0.12, droop=0.55, spread=0.010, seed=5, flow=[(0.30 * math.sin(t), -1, 0.30 * math.cos(t)) for t in a0], light=(0, 0.5, 0.3))
    for bone, c in (('chest', s.prims[0]), ('arm.L', s.prims[1]), ('arm.R', s.prims[2])): # the knotted fringe of the ruana
        t = np.linspace(-math.pi, math.pi, 46 if bone == 'chest' else 20)[:-1]; pts = hem_points(c, t); s.tufts(bone, pts, (0.08, 0.20), 0.030, 0x8a6a50, each=2, lift=0.0, droop=0.8, spread=0.006, seed=11, light=(0, 0.5, 0))
    for i, c in enumerate([p for p in s.prims if isinstance(p, Cloth)][3:]): s.tufts(c.bone, hem_points(c, np.linspace(-math.pi, math.pi, 12)[:-1]), (0.05, 0.15), 0.020, 0x95876c if 'fore' in c.bone else 0x746650, each=2, lift=0.0, droop=0.7, spread=0.006, seed=20 + i, flow=c.b - c.a, light=(0, 0.5, 0))

    def disp(P, N, a):
        T = a['tags']; g = lambda n: T.get(n, np.zeros(len(P))); cl = g('poncho') + g('shirt') + g('trou'); skn = np.clip(1 - cl - g('sack') - g('hat') - g('bone') - g('band') - g('rope') - g('void'), 0, 1); p = (P - H) / Q; face = smooth(0.24, 0.18, np.linalg.norm(p - [0, -0.03, 0.06], axis=1))
        weave = np.sin(P[:, 0] * 420) * np.sin(P[:, 1] * 420) * 0.0005; folds = (ridged(P, (13, 3.0, 13), 3, 1) - 0.35) * 0.013 + fbm(P, (34, 9, 34), 2, 5) * 0.004
        wr = -np.clip(ridged(P, (34, 60, 34), 2, 9) - 0.38, 0, 1) * 0.0028 + fbm(P, 110, 2, 11) * 0.0008; ax = np.abs(p[:, 0]); lin = lambda c, w: np.exp(-(c / w) ** 2)
        lipw = -np.clip(np.sin(p[:, 0] * 520 + 4 * noise(P, 18, 4)), 0, 1) ** 2 * (lin(p[:, 1] + 0.066, 0.013) + lin(p[:, 1] + 0.138, 0.010)) * smooth(0.05, 0.09, p[:, 2]) * 0.0022; fore = -np.clip(np.sin((p[:, 1] + 0.004 * noise(P, 20, 6)) * 560), 0, 1) ** 2 * smooth(0.036, 0.05, p[:, 1]) * smooth(0.06, 0.09, p[:, 2]) * 0.0014; crow = -np.clip(np.sin(np.arctan2(p[:, 1] - 0.002, ax - 0.038) * 15), 0, 1) ** 2 * lin(np.hypot(p[:, 1], ax - 0.040) - 0.036, 0.010) * (p[:, 2] > 0.02) * 0.0018
        cr = rag_cracks(P); q = (P - HAT) @ HR; rr = np.hypot(q[:, 0], q[:, 2]); hat = np.sin(rr * 330) * 0.0012 + np.sin(np.arctan2(q[:, 0], q[:, 2]) * 90 + (np.floor(rr * 330 / math.pi) % 2) * math.pi) * 0.0008 + fbm(P, 26, 2, 15) * 0.003
        return (folds + weave) * cl + (folds * 0.8 + weave * 2.2) * g('sack') + (wr + (lipw + fore + crow) * face * Q) * skn + hat * g('hat') + (fbm(P, 60, 2, 17) * 0.0012 - cr * 0.002) * g('bone') + np.sin((P @ v3([1, 1.6, 0.8])) * 260) * 0.0022 * g('rope')
    s.disp = disp
    def paint(P, N, a, cav):
        T = a['tags']; g = lambda n: T.get(n, np.zeros(len(P)))[:, None]; C = a['color'].copy(); n1 = fbm(P, 28, 3, 31)[:, None]; big = fbm(P, 4.5, 3, 22)[:, None]; p = (P - H) / Q; cv = np.clip(cav[:, None] * 85, -0.6, 0.4); lin = lambda c, w: np.exp(-(c / w) ** 2)
        sk = C * (1 + 0.22 * n1) * (1 + cv); sk = mix(sk, np.array([0.47, 0.43, 0.45]), np.clip(fbm(P, 8, 3, 33)[:, None] * 0.8, 0, 0.45)); ax = np.abs(p[:, 0]); eye = np.exp(-(np.hypot((ax - 0.0390) / 0.031, (p[:, 1] - 0.001) / 0.027)) ** 4) * (p[:, 2] > 0.02); nose = np.exp(-(np.hypot(ax / 0.014, (p[:, 1] + 0.034) / 0.019)) ** 4) * (p[:, 2] > 0.09) * smooth(0.135, 0.122, p[:, 2]); sk = sk * (1 - 0.66 * eye[:, None]); sk = mix(sk, np.array([0.05, 0.03, 0.03]), smooth(0.4, 0.8, nose)[:, None])
        mouth = np.exp(-(np.linalg.norm((np.c_[ax, p[:, 1:]] - [0, -0.099, 0.070]) / [0.062, 0.022, 0.056], axis=1)) ** 6)[:, None]; sk = mix(sk, np.array([0.17, 0.06, 0.055]), smooth(0.3, 0.7, mouth)); sk = mix(sk, sk * [0.72, 0.62, 0.60], np.clip(lin(np.hypot(p[:, 1] + 0.10, (ax - 0.072) * 0.8), 0.020), 0, 1)[:, None] * (p[:, 2:3] > 0.03)); sk = sk * (1 - 0.45 * smooth(0.34, 0.02, P[:, 1])[:, None])
        tex = 1 + 0.10 * np.sign(np.sin(P[:, :1] * 420) * np.sin(P[:, 1:2] * 420)); dust = smooth(0.9, 0.2, P[:, 1])[:, None]
        y = P[:, 1] + 0.012 * noise(P, 5, 7) + 0.06 * np.clip(np.abs(P[:, 0]) - 0.20, 0, 1) * 6; po = hexrgb(PONCHO) * np.ones_like(C)
        for y0, w, c in ((1.735, 0.018, 0xd8b878), (1.790, 0.030, 0xb4543f), (1.840, 0.010, 0xd8b878), (1.955, 0.010, 0xc8c2ae), (2.115, 0.012, 0xd8b878), (2.165, 0.026, 0xb4543f), (2.210, 0.008, 0xd8b878)): po = mix(po, hexrgb(c), (0.85 * smooth(w + 0.006, w - 0.002, np.abs(y - y0)) * np.clip(0.75 + 0.9 * big[:, 0], 0.15, 1))[:, None])
        fade = lambda c, d=0.0: mix(c * (1 + 0.22 * n1 + 0.25 * big) * (1 + cv * 1.1) * tex, np.array([0.60, 0.53, 0.42]), np.clip(0.10 + 0.45 * big + d * dust, 0, 0.55)); po = fade(po); cl = fade(C, 0.7)
        q = (P - HAT) @ HR; rr = np.hypot(q[:, 0], q[:, 2]); an = np.arctan2(q[:, 0], q[:, 2]); hat = mix(hexrgb(0x8f6f3c), hexrgb(0xe2c88c), np.clip(0.55 + 0.28 * np.sin(rr * 330) * np.sign(np.sin(an * 90 + (np.floor(rr * 330 / math.pi) % 2) * math.pi)) + 0.45 * fbm(np.c_[an * 9, rr * 3, q[:, 1]], 1.0, 3, 41) + 0.25 * big[:, 0], 0, 1)[:, None]); hat = hat * (1 - 0.40 * lin(rr - 0.14, 0.05)[:, None]) * (1 - 0.35 * np.clip(-N[:, 1:2], 0, 1)); hat = mix(hat, np.array([0.20, 0.15, 0.10]), np.clip(fbm(P, 9, 3, 43)[:, None] - 0.25, 0, 0.6))
        sa = mix(C * (1 + 0.25 * n1) * (1 + cv) * (1 + 0.16 * np.sign(np.sin(P[:, :1] * 260) * np.sin(P[:, 1:2] * 260))), np.array([0.26, 0.19, 0.13]), np.clip(fbm(P, 5, 3, 45)[:, None] * 1.1 - 0.05, 0, 0.6)); bo = mix(hexrgb(0xefe5ca), hexrgb(0x8a6e48), np.clip(0.30 + 0.8 * n1 - cv, 0, 1)) * (1 - 0.6 * rag_cracks(P)[:, None]); k0 = np.exp(-np.minimum(np.linalg.norm(((P - SKULL) @ rot(-8, 38, 14) * [1, 1, 1] - [0, -0.012, 0.075]) / [0.047, 0.022, 0.028], axis=1), 9) ** 6)[:, None]; bo = mix(bo, np.array([0.06, 0.04, 0.03]), k0 * np.clip(-cav[:, None] * 900, 0, 1))
        W = g('poncho'), g('shirt') + g('trou'), g('hat'), g('sack'), g('bone'), g('band') + g('rope'), g('void'); rest = np.clip(1 - sum(W), 0, 1); return po * W[0] + cl * W[1] + hat * W[2] + sa * W[3] + bo * W[4] + C * (1 + 0.3 * n1) * (1 + cv) * W[5] + C * W[6] + sk * rest
    s.paint = paint
    return s

def hem_points(c, th):
    """points on the lower edge of a Cloth, for fringes and loose threads"""
    out = []
    for t in th:
        u = np.linspace(0.45, 1.0, 40); r = c.r0 + (c.r1 - c.r0) * u[:, None]; f = c.fold * (0.12 + 0.88 * u) * (0.7 * np.cos(t * c.folds + 1.7 * np.sin(t * 2 + c.seed) + c.seed) + 0.3 * np.cos(t * (c.folds * 2 + 1) + c.seed * 2.1)); p = np.c_[np.sin(t) * r[:, 0] * (1 + f), u * c.L, np.cos(t) * r[:, 1] * (1 + f)] @ c.B.T + c.a; i = np.where(c.d(p) < 0)[0]; out.append(p[i[-1] if len(i) else -1] - (c.b - c.a) / c.L * 0.012)
    return out
def rag_cracks(P): return np.exp(-(np.abs(noise(P, 18, 51)) / 0.05) ** 2) * smooth(0.1, 0.5, noise(P, 7, 53))

def sbones(s, k_, SR):
    """long bones, ribs and a jaw sticking out of the mouth of the sack"""
    b, t = 0xc9b58a, 0xefe6cb; o = np.array([0.142, 2.44, -0.285])
    for d, l, r, w in (((0.30, 1, -0.12), 0.46, 0.0135, 1), ((-0.22, 1, -0.10), 0.50, 0.0150, 1), ((0.02, 1, -0.42), 0.40, 0.0125, 1), ((-0.50, 0.9, 0.02), 0.36, 0.0110, 1)):
        d = norm(v3(d)); a, e = o + d * 0.02 + v3([d[0], 0, d[2]]) * 0.10, o + d * l + v3([d[0], 0, d[2]]) * 0.10; x = norm(np.cross(d, [0.3, 0, 1])); s.horn('sack', [a, mix(a, e, 0.5) + x * 0.012, e], [r * 1.25, r * 0.85, r * 1.15], b, tip=t, sides=7, seg=6); [s.ball('sack', e + x * q * r * 1.0 + d * r * 0.2, (r * 1.35, r * 1.25, r * 1.35), t, seg=(8, 5)) for q in (-1, 1)]
    for i in range(3): p = o + [0.045 - 0.05 * i, 0.0, 0.035]; s.horn('sack', [p, p + [0.05 - 0.05 * i, 0.13, 0.055], p + [0.03 - 0.06 * i, 0.25 - 0.03 * i, 0.015], p + [-0.02 - 0.05 * i, 0.31 - 0.04 * i, -0.055]], [0.009, 0.0095, 0.0085, 0.004], b, tip=t, sides=6, seg=8, squash=0.6)
    for i in range(6): x = (i - 2.5) * 0.0098; a = k_((x, -0.080, 0.075 - abs(x) * 0.35)); s.horn('sack', [a, k_((x, -0.098, 0.078 - abs(x) * 0.35))], [0.0050, 0.0042], 0xb8a070, tip=t, sides=5, seg=2)  # the skull's teeth

fb = (hd(-0.105, -0.185, -0.01), hd(0.105, 0.06, 0.155)); hb = (np.array([1 - 0.42, 0.90, -0.05]), np.array([1 + 0.12, 1.46, 0.38]))
def dens(P):
    p = (P - H) / Q; h = 0.80 * np.exp(-np.maximum(np.linalg.norm((p - [0, -0.045, 0.07]) / [0.090, 0.125, 0.085], axis=1) - 0.95, 0) * 4); ha = 0.42 * ((P[:, 1] < 1.44) & (np.abs(P[:, 0]) > 0.66)); q = (P - HAT) @ HR; hat = 0.20 * ((np.abs(q[:, 1]) < 0.3) & (q[:, 1] > -0.2) & (np.hypot(q[:, 0], q[:, 2]) > 0.16) & (P[:, 1] > 2.75)); sk = 0.40 * (np.linalg.norm(P - SKULL, axis=1) < 0.12); return np.maximum.reduce([h, ha, hat, sk, np.full(len(P), 0.12)])
def uvscale(P, fur): return np.where(np.linalg.norm((P - hd(0, -0.05, 0.06)) / [1, 1.2, 1], axis=1) < 0.19, 3.0, 1.0)
OPTS = dict(h=0.0115, focus=[(*fb, 0.0030), (*hb, 0.006), (hb[1] * [-1, 0, 0] + hb[0] * [0, 1, 1], hb[0] * [-1, 0, 0] + hb[1] * [0, 1, 1], 0.006), (HAT - [0.66, 0.20, 0.66], HAT + [0.66, 0.12, 0.66], 0.0085)], low=10900, tex=1024, dens=dens, uvscale=uvscale, ao=0.75, qnormal=76, qcolor=80, soft=0.018, snap=0.006, uvangle='soft', ext=0.007, ray=0.04, rough=0.95)
QUICK = dict(h=0.017, focus=[(*fb, 0.0055), (*hb, 0.010), (HAT - [0.66, 0.20, 0.66], HAT + [0.66, 0.12, 0.66], 0.013)])
