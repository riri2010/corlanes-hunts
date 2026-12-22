"""Yeti: 3.4 m of ice-white fur. Shoulders like a truck, a small blue-grey face sunk between them, short dark horns, an underbite with big tusks."""
from sculpt import *
from parts import *

FUR, SHADE, DIRT, SKIN, SKIN_D = 0xfbfdff, 0xbfcedb, 0xdccb9c, 0x7c91a6, 0x55677a
Q = 1.28; H = np.array([0, 3.02, 0.36]); hd = lambda x, y, z: H + np.array([x, y, z]) * Q

def make():
    s = Sculpt('yeti'); s.defaults.update(color=FUR, k=0.11, fur=0.8)
    s.bone('hips', (0, 1.46, -0.04)); s.bone('spine', (0, 1.72, -0.02), 'hips'); s.bone('spine2', (0, 2.05, -0.05), 'spine'); s.bone('chest', (0, 2.38, -0.08), 'spine2'); s.bone('neck', (0, 2.80, 0.12), 'chest'); s.bone('head', (0, 2.90, 0.26), 'neck')
    s.bone('jaw', hd(0, -0.075, 0.0), 'head'); E = hd(0.060, 0.010, 0.148); s.bone('eye.L', E, 'head')
    s.bone('clav.L', (0.14, 2.74, 0.0), 'chest'); S = s.bone('arm.L', (0.62, 2.72, -0.05), 'clav.L'); d1 = norm(v3([0.60, -0.80, -0.03])); El = s.bone('fore.L', S + d1 * 0.70, 'arm.L'); d2 = norm(v3([0.50, -0.86, 0.12])); Wr = El + d2 * 0.66
    L = s.bone('leg.L', (0.25, 1.38, -0.02), 'hips'); K = s.bone('shin.L', (0.315, 0.77, 0.06), 'leg.L'); A = np.array([0.325, 0.15, -0.06])

    # --- trunk: a barrel on top of a barrel, with a hump of muscle behind the head
    s.ell('hips', (0, 1.46, -0.04), (0.37, 0.27, 0.31)); s.ell('hips', (0.15, 1.36, -0.15), (0.19, 0.21, 0.19), sym=True)
    s.ell('spine', (0, 1.72, 0.045), (0.43, 0.31, 0.37)); s.ell('spine2', (0, 2.02, 0.03), (0.47, 0.34, 0.39))
    s.ell('chest', (0, 2.40, -0.05), (0.56, 0.38, 0.41)); s.ell('chest', (0.20, 2.49, 0.215), (0.27, 0.15, 0.125), rot(0, 0, -10), sym=True, k=0.10, fur=0.28, color=SKIN); s.ell('chest', (0, 2.42, 0.27), (0.17, 0.20, 0.09), k=0.08, fur=0.22, color=SKIN)  # rib cage, a slab of leathery chest under thin fur
    s.ell('chest', (0.31, 2.24, -0.17), (0.21, 0.34, 0.17), rot(0, 0, 14), sym=True); s.ell('chest', (0, 2.68, -0.20), (0.47, 0.26, 0.27), fur=1.0)  # lats, hump
    s.cone('neck', (0.03, 2.90, 0.0), (0.50, 2.80, -0.07), 0.20, 0.19, sym=True, fur=1.0, k=0.13, flow=(0.6, -0.8, 0)); s.cone('neck', (0, 2.74, 0.0), (0, 2.92, 0.17), 0.25, 0.215, fur=1.0, flow=(0, -1, -0.2))
    # --- arms: gorilla forearms
    s.ell('arm.L', S + [0.02, 0.0, 0.0], (0.255, 0.26, 0.25), sym=True, fur=1.0, flow=(0.5, -0.9, 0)); s.cone('arm.L', S, El, 0.185, 0.145, sym=True, fur=0.95)
    s.ell('arm.L', mix(S, El, 0.52) + [0, 0, 0.08], (0.115, 0.21, 0.10), frame(d1, (0, 0, 1)), sym=True, k=0.06); s.ell('arm.L', mix(S, El, 0.5) + [0, 0, -0.085], (0.115, 0.24, 0.11), frame(d1, (0, 0, 1)), sym=True, k=0.06)
    s.ell('fore.L', El, (0.14, 0.145, 0.145), sym=True); s.cone('fore.L', El, Wr, 0.158, 0.105, sym=True, fur=1.0); s.ell('fore.L', mix(El, Wr, 0.36) + [0.02, 0, 0.01], (0.160, 0.27, 0.160), frame(d2, (0, 0, 1)), sym=True, fur=1.0, k=0.06)
    s.defaults['fur'] = 0; hand(s, Wr, d2, norm(v3([0.80, 0.42, 0.42])), size=2.35, finger=0.120, r=0.0185, skin=SKIN, claw=0x1c1a1c, claw_len=0.042, claw_r=0.0105, back_fur=0.22, spread=8, curl=20); s.defaults['fur'] = 0.8
    # --- legs
    s.cone('leg.L', L, K, 0.245, 0.155, sym=True); s.ell('leg.L', mix(L, K, 0.42) + [0.045, 0, 0.07], (0.17, 0.29, 0.155), sym=True, k=0.07); s.ell('leg.L', mix(L, K, 0.45) + [0, 0, -0.09], (0.155, 0.28, 0.14), sym=True, k=0.07)
    s.ell('shin.L', K + [0, 0, 0.02], (0.135, 0.14, 0.135), sym=True); s.cone('shin.L', K, A, 0.14, 0.098, sym=True, fur=0.95); s.ell('shin.L', mix(K, A, 0.30) + [0.0, 0, -0.07], (0.125, 0.20, 0.115), sym=True, k=0.06, fur=0.95)
    s.defaults['fur'] = 0; foot(s, A, length=0.56, width=0.26, skin=SKIN, claw=0x1c1a1c, claw_len=0.035, fur=0.25, h=0.125); s.defaults['fur'] = 0.8

    # --- head. sizes below are in head units (Q metres)
    f = dict(color=SKIN, fur=0.0); D = dict(color=SKIN_D, fur=0.0); e = lambda bone, c, r, R=None, k=0.03, **kw: s.ell(bone, hd(*c), np.array(r) * Q, R, k=k * Q, **kw); tb = lambda bone, pts, rr, k=0.02, **kw: s.tube(bone, [hd(*p) for p in pts], [x * Q for x in rr], k=k * Q, **kw)
    e('head', (0, 0.065, -0.055), (0.158, 0.150, 0.180), k=0.06, fur=0.8, flow=(0, -0.2, -1)); e('head', (0, 0.150, -0.08), (0.105, 0.07, 0.13), rot(-12), k=0.08, fur=0.8, flow=(0, 0.1, -1))
    e('head', (0, -0.03, 0.050), (0.132, 0.120, 0.118), k=0.05, **f); e('head', (0.128, -0.04, -0.005), (0.060, 0.135, 0.095), sym=True, k=0.05, fur=0.9, flow=(0.35, -1, -0.1))
    e('head', (0, 0.075, 0.075), (0.112, 0.060, 0.085), k=0.05, **f)  # bare forehead
    tb('head', [(0.0, 0.034, 0.176), (0.048, 0.050, 0.180), (0.092, 0.066, 0.156), (0.126, 0.050, 0.096)], [0.021, 0.029, 0.026, 0.020], k=0.045, sym=True, **f); tb('head', [(0.020, 0.030, 0.190), (0.056, 0.045, 0.194), (0.096, 0.056, 0.160)], [0.009, 0.011, 0.007], k=0.018, sym=True, **D)  # scowling brow with a sharp lower edge
    e('head', (0.093, -0.035, 0.122), (0.044, 0.028, 0.038), rot(0, 32, -22), sym=True, k=0.028, **f)  # cheekbones
    e('head', (0, -0.088, 0.128), (0.098, 0.050, 0.076), k=0.035, **f)  # muzzle
    s.cone('head', hd(0, 0.030, 0.165), hd(0, -0.034, 0.200), 0.019 * Q, 0.027 * Q, k=0.022 * Q, **f); e('head', (0.033, -0.047, 0.192), (0.024, 0.020, 0.023), sym=True, k=0.012, **f); e('head', (0, -0.044, 0.212), (0.022, 0.017, 0.017), k=0.014, **f)  # short broad nose
    e('head', (0.0195, -0.055, 0.222), (0.0115, 0.0095, 0.018), rot(-20, 0, 24), sym=True, op='-', k=0.006)
    tb('head', [(0.040, -0.026, 0.186), (0.074, -0.060, 0.162), (0.096, -0.112, 0.120)], [0.010, 0.0125, 0.009], k=0.016, sym=True, **f)  # snarl folds
    for y, z in ((0.012, 0.186), (0.000, 0.194), (-0.012, 0.200)): tb('head', [(-0.020, y + 0.004, z - 0.006), (0, y, z), (0.020, y + 0.004, z - 0.006)], [0.004, 0.0055, 0.004], k=0.005, **f)  # wrinkles over the bridge
    e('head', (0, -0.140, 0.110), (0.094, 0.034, 0.125), op='-', k=0.012); s.mouth = (hd(0, -0.140, 0.110), np.array([0.102, 0.042, 0.135]) * Q, 0)  # the mouth is a real hole
    tb('head', [(0, -0.112, 0.206), (0.045, -0.114, 0.190), (0.086, -0.128, 0.130)], [0.0125, 0.0130, 0.009], k=0.012, sym=True, **D)
    # jaw: a heavy shovel that sticks out further than the upper lip
    tb('jaw', [(0.118, -0.110, -0.02), (0.108, -0.176, 0.085), (0.066, -0.196, 0.165), (0, -0.200, 0.194)], [0.040, 0.038, 0.038, 0.039], k=0.03, sym=True, **f); e('jaw', (0, -0.205, 0.075), (0.090, 0.028, 0.105), k=0.03, **f); e('jaw', (0, -0.232, 0.150), (0.060, 0.030, 0.050), k=0.03, **f)
    tb('jaw', [(0, -0.166, 0.220), (0.050, -0.163, 0.200), (0.092, -0.146, 0.128)], [0.0135, 0.0135, 0.009], k=0.012, sym=True, **D)
    e('jaw', (0, -0.172, 0.110), (0.046, 0.014, 0.085), k=0.006, color=0xa8606a, fur=0)  # tongue
    e('jaw', (0.100, -0.165, 0.00), (0.055, 0.07, 0.085), sym=True, k=0.05, fur=0.95, flow=(0.1, -1, 0)); e('jaw', (0, -0.250, 0.095), (0.075, 0.035, 0.07), k=0.04, fur=0.9, flow=(0, -1, 0.15))  # beard
    # eyes: deep in the shadow of the brow
    e('head', (0.060, 0.010, 0.172), (0.036, 0.026, 0.026), rot(0, 0, 10), sym=True, op='-', k=0.012); r = 0.0245 * Q
    lidded(s, 'head', E, r, SKIN_D, w=1.0, h=0.36, slant=16, fwd=(0.16, -0.02, 1), shift=-0.12, k=0.012 * Q); s.eye('eye.L', E, r, 0x8fe4ff, sclera=0x26323c, iris_r=0.70, pupil_r=0.24)
    T, T2 = 0xc8b888, 0xe6dcc0; tooth_row(s, 'head', [hd(-0.074, -0.122, 0.140), hd(0, -0.118, 0.192), hd(0.074, -0.122, 0.140)], 12, 0.018 * Q, 0.0075 * Q, T, (0, -1, 0.04), tip=T2, big=(2, 9), bigk=1.9); tooth_row(s, 'jaw', [hd(-0.072, -0.160, 0.146), hd(0, -0.166, 0.204), hd(0.072, -0.160, 0.146)], 10, 0.015 * Q, 0.0075 * Q, T, (0, 1, 0.02), tip=T2, seed=5)
    s.horn('jaw', [hd(0.056, -0.172, 0.200), hd(0.066, -0.135, 0.222), hd(0.078, -0.096, 0.226), hd(0.080, -0.058, 0.208)], np.array([0.0155, 0.0150, 0.0115, 0.0012]) * Q, 0x9c8656, tip=0xf0e8d0, sym=True, sides=9, seg=9)  # tusks
    s.horn('head', [hd(0.105, 0.115, -0.02), hd(0.185, 0.130, -0.035), hd(0.246, 0.180, -0.005), hd(0.246, 0.245, 0.060)], np.array([0.040, 0.035, 0.024, 0.002]) * Q, 0x2c2826, tip=0x6d6458, sym=True, sides=9, seg=20, ridges=0.09, ridge_n=11)  # horns

    rg = np.random.default_rng(12) # icicles in the beard and on the forearms
    for x, y, z, l in ((-0.055, -0.225, 0.165, 0.085), (-0.028, -0.250, 0.150, 0.13), (0.006, -0.255, 0.160, 0.10), (0.034, -0.248, 0.155, 0.15), (0.066, -0.220, 0.150, 0.07)): s.horn('jaw', [hd(x, y, z), hd(x, y - l * 0.5, z + 0.004), hd(x * 1.05, y - l, z)], np.array([0.0085, 0.006, 0.0006]) * Q, 0xb9d8ea, tip=0xf2fbff, sides=6, seg=4)
    for i in range(7): p = mix(El, Wr, 0.25 + 0.1 * i) + np.array([0.02 + 0.03 * rg.uniform(-1, 1), -0.15, 0.03 + 0.06 * rg.uniform(-1, 1)]); l = rg.uniform(0.12, 0.24); s.horn('fore.L', [p, p + [0, -l * 0.5, 0], p + [0.005, -l, 0]], [0.012, 0.008, 0.001], 0xb9d8ea, tip=0xf2fbff, sym=True, sides=5, seg=3)

    def disp(P, N, a):
        f = a['fur']; clump = ridged(P, (20, 4.5, 20), 3, 1) * 0.018 + fbm(P, (45, 11, 45), 2, 5) * 0.008; p = (P - H) / Q; head = smooth(0.30, 0.22, np.linalg.norm(p - [0, -0.05, 0.1], axis=1))
        wr = -np.clip(ridged(P, (30, 46, 30), 2, 9) - 0.35, 0, 1) * 0.0045 + fbm(P, 120, 2, 11) * 0.0012
        ax = np.abs(p[:, 0]); lin = lambda c, w: np.exp(-(c / w) ** 2); up = smooth(-0.02, 0.03, p[:, 1]) * smooth(0.10, 0.04, p[:, 1])
        brow = -lin(ax - 0.011 - 0.05 * np.clip(p[:, 1] - 0.03, 0, 1), 0.0035) * up * smooth(0.10, 0.15, p[:, 2]) * 0.007  # frown lines
        folds = -np.clip(np.sin((ax * 0.8 + p[:, 1] * 0.9 + 0.006 * noise(P, 22, 3)) * 330), 0, 1) ** 2 * lin(ax - 0.085, 0.022) * lin(p[:, 1] + 0.075, 0.035) * 0.0035  # cheek creases
        lipw = -np.clip(np.sin(p[:, 0] * 420 + 3 * noise(P, 16, 4)), 0, 1) ** 3 * lin(p[:, 1] + 0.112, 0.016) * smooth(0.13, 0.17, p[:, 2]) * 0.0030
        return clump * smooth(0.1, 0.6, f) + (wr + (brow + folds + lipw - 0.0045 * scars(p)) * head * Q) * (1 - smooth(0.05, 0.4, f))
    s.disp = disp
    def paint(P, N, a, cav):
        C = a['color'].copy(); f = smooth(0.12, 0.45, a['fur'])[:, None]; st = fbm(P, (55, 7, 55), 3, 21)[:, None]; big = fbm(P, 2.4, 3, 22)[:, None]; p = (P - H) / Q
        fur = mix(hexrgb(SHADE), hexrgb(FUR), np.clip(0.66 + 0.45 * st + 0.35 * big + 0.20 * N[:, 1:2], 0, 1)); fur = mix(fur, np.array([1.0, 1.0, 1.0]), np.clip(N[:, 1:2] * 0.8 + big * 0.5, 0, 0.8))  # snow on top
        dirt = np.clip(smooth(0.9, 0.1, P[:, 1]) * 0.8 + smooth(1.0, 1.35, np.abs(P[:, 0])) * 0.55 + smooth(1.95, 1.3, P[:, 1]) * 0.3 + 0.6 * lin3(p, (0, -0.25, 0.14), (0.10, 0.07, 0.10)), 0, 1)[:, None]; fur = mix(fur, hexrgb(DIRT), dirt * np.clip(0.45 + 1.1 * fbm(P, (8, 3, 8), 3, 25)[:, None], 0, 0.85))
        sk = C * (1 + 0.26 * fbm(P, 36, 3, 31)[:, None]) * (1 + np.clip(cav[:, None] * 60, -0.6, 0.55)); sk = mix(sk, np.array([0.62, 0.70, 0.78]), np.clip(fbm(P, 9, 3, 33)[:, None] - 0.25, 0, 0.45))  # frost-pale patches
        sk = mix(sk, np.array([0.72, 0.62, 0.66]), 0.65 * scars(p)[:, None])
        m = lin3(p, (0, -0.145, 0.085), (0.098, 0.040, 0.112))[:, None]; sk = mix(sk, np.array([0.46, 0.16, 0.17]), smooth(0.35, 0.6, m)); eye = lin3(p * [1, 1, 1], (0.060, 0.008, 0.160), (0.034, 0.024, 0.05), True)[:, None]; sk = sk * (1 - 0.45 * smooth(0.3, 0.9, eye)); return mix(sk, fur, f)
    s.paint = paint
    # long shaggy hair: a cape over the shoulders and back, curtains on the forearms, a skirt, a beard and tufts over the brow
    face = lambda P: smooth(0.05, 0.18, np.linalg.norm((P - hd(0, -0.05, 0.19)) / [1.05, 1.2, 1.2], axis=1) - 0.09); chin = lambda P: lin3((P - H) / Q, (0, -0.27, 0.06), (0.17, 0.12, 0.16)) < 0.35; bare = lambda P: smooth(0.8, 1.2, np.linalg.norm((np.abs(P) * [1, 1, 1] - [0.21, 2.40, 0.33]) / [0.24, 0.20, 0.22], axis=1))
    s.hair(600, (0.24, 0.46), 0.10, lambda P, N: chin(P) * (np.linalg.norm(P - hd(0, 0.05, -0.05), axis=1) > 0.27) * (0.45 + smooth(2.1, 2.8, P[:, 1])) * face(P) * bare(P) * (P[:, 1] > 1.3), lift=0.26, droop=0.55, seed=1, light=(0, 0.4, 0)); s.hair(260, (0.24, 0.46), 0.085, lambda P, N: (np.abs(P[:, 0]) > 0.80) * (P[:, 1] < 2.4) * (P[:, 1] > 1.5) * 1.0, lift=0.30, droop=0.9, seed=2, light=(0, 0.5, 0))
    s.hair(260, (0.18, 0.34), 0.09, lambda P, N: (P[:, 1] < 1.6) * (P[:, 1] > 0.25) * (0.5 + (N[:, 2] < 0.2)), lift=0.24, droop=0.6, seed=3, light=(0, 0.4, 0)); s.hair(240, (0.12, 0.24), 0.045, lambda P, N: chin(P) * (P[:, 1] > 2.80) * (np.linalg.norm(P - hd(0, 0, 0), axis=1) < 0.34) * face(P), lift=0.22, droop=0.6, seed=4, light=(0, 0.6, 0.6)); s.hair(90, (0.18, 0.32), 0.045, lambda P, N: lin3((P - H) / Q, (0, -0.25, 0.10), (0.12, 0.07, 0.10)), lift=0.25, droop=0.9, seed=6, light=(0, 0.9, 0.9))
    return s

def scars(p):
    """three old claw marks across the left brow and cheek (head units)"""
    out = 0
    for i, (x0, l0, l1) in enumerate(((0.030, -0.030, 0.085), (0.052, -0.095, 0.095), (0.075, -0.080, 0.070))): y = p[:, 1]; d = p[:, 0] - (x0 + (0.06 - y) * 0.36 + 0.003 * np.sin(y * 90 + i)); out = np.maximum(out, np.exp(-(d / 0.0032) ** 2) * smooth(l0 - 0.012, l0 + 0.012, y) * smooth(l1 + 0.012, l1 - 0.012, y))
    return out * (p[:, 2] > 0.04) * smooth(0.024, 0.032, np.hypot(p[:, 0] - 0.060, p[:, 1] - 0.008))

def lin3(p, c, r, sym=False):
    """soft blob mask, 1 in the middle"""
    q = p.copy(); q[:, 0] = np.abs(q[:, 0]) if sym else q[:, 0]; return np.exp(-(((q - np.array(c)) / np.array(r)) ** 2).sum(1))

fb = (hd(-0.17, -0.27, -0.04), hd(0.17, 0.12, 0.26))
def dens(P): h = np.exp(-np.maximum(np.linalg.norm((P - hd(0, -0.07, 0.15)) / np.array([0.14, 0.17, 0.12]) / Q, axis=1) - 0.8, 0) * 3); ha = 0.55 * ((P[:, 1] < 1.62) & (np.abs(P[:, 0]) > 1.05)); return np.maximum(np.maximum(h, ha), 0.12)
def uvscale(P, fur): return np.where((fur < 0.35) & (np.linalg.norm(P - hd(0, -0.07, 0.12), axis=1) < 0.36), 3.0, np.where(fur < 0.3, 1.5, 1.0))
OPTS = dict(h=0.015, focus=[(*fb, 0.0034), (np.array([1.10, 0.95, -0.15]), np.array([1.75, 1.7, 0.4]), 0.009), (np.array([-1.75, 0.95, -0.15]), np.array([-1.10, 1.7, 0.4]), 0.009)], low=10500, tex=1024, dens=dens, uvscale=uvscale, uvangle='soft', snap=0.012, ao=0.6, qnormal=74, qcolor=78, ext=lambda P, fur: np.where((fur > 0.3) | (P[:, 1] < 0.3), 0.030, 0.008), ray=0.07)
QUICK = dict(h=0.026, focus=[(*fb, 0.0065)])
