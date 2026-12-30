"""Bigfoot: 2.9 m of old forest ape. Hunched, barrel-chested, arms to the knees, bare leathery face sunk between the shoulders."""
from sculpt import *
from parts import *

FUR, FUR_D, FUR_L, SKIN = 0x5a3e28, 0x3b2716, 0x8f6540, 0x4a352a

def make():
    s = Sculpt('bigfoot'); s.defaults.update(color=FUR, k=0.09, fur=0.8)
    s.bone('hips', (0, 1.36, -0.02)); s.bone('spine', (0, 1.58, -0.01), 'hips'); s.bone('spine2', (0, 1.84, -0.03), 'spine'); s.bone('chest', (0, 2.08, -0.05), 'spine2'); s.bone('neck', (0, 2.36, 0.05), 'chest'); s.bone('head', (0, 2.45, 0.15), 'neck')
    H = np.array([0, 2.53, 0.21]); hd = lambda x, y, z: H + np.array([x, y, z])
    s.bone('jaw', hd(0, -0.07, 0.03), 'head'); E = hd(0.057, 0.012, 0.150); s.bone('eye.L', E, 'head')
    s.bone('clav.L', (0.10, 2.30, 0.0), 'chest'); S = s.bone('arm.L', (0.445, 2.25, -0.04), 'clav.L'); d1 = norm(v3([0.60, -0.80, -0.03])); El = s.bone('fore.L', S + d1 * 0.54, 'arm.L'); d2 = norm(v3([0.50, -0.86, 0.12])); Wr = El + d2 * 0.50
    L = s.bone('leg.L', (0.19, 1.30, -0.01), 'hips'); K = s.bone('shin.L', (0.235, 0.735, 0.045), 'leg.L'); A = np.array([0.245, 0.125, -0.045])

    # --- trunk
    s.ell('hips', (0, 1.36, -0.02), (0.262, 0.21, 0.23)); s.ell('hips', (0.11, 1.28, -0.115), (0.145, 0.17, 0.15), sym=True)  # pelvis, buttocks
    s.ell('spine', (0, 1.58, 0.035), (0.305, 0.25, 0.275)); s.ell('spine2', (0, 1.80, 0.02), (0.33, 0.27, 0.28))  # gut
    s.ell('chest', (0, 2.08, -0.035), (0.385, 0.29, 0.295)); s.ell('chest', (0.155, 2.09, 0.155), (0.175, 0.135, 0.105), sym=True, fur=0.55, k=0.07)  # rib cage, pecs
    s.ell('chest', (0.21, 1.96, -0.13), (0.15, 0.27, 0.12), rot(0, 0, 14), sym=True); s.ell('chest', (0.0, 2.27, -0.13), (0.31, 0.18, 0.19), fur=1.0)  # lats, hump
    s.cone('neck', (0.02, 2.42, 0.02), (0.35, 2.33, -0.05), 0.14, 0.13, sym=True, fur=1.0, k=0.1, flow=(0.6, -0.8, 0))  # traps
    s.cone('neck', (0, 2.33, -0.01), (0, 2.47, 0.10), 0.17, 0.155, fur=1.0, flow=(0, -1, -0.2))
    # --- arms
    s.ell('arm.L', S + [0.015, 0.0, 0.0], (0.18, 0.185, 0.18), sym=True, fur=1.0, flow=(0.5, -0.9, 0))
    s.cone('arm.L', S, El, 0.135, 0.104, sym=True, fur=0.9); s.ell('arm.L', mix(S, El, 0.52) + [0, 0, 0.055], (0.085, 0.16, 0.075), frame(d1, (0, 0, 1)), sym=True, k=0.05); s.ell('arm.L', mix(S, El, 0.5) + [0, 0, -0.06], (0.085, 0.18, 0.08), frame(d1, (0, 0, 1)), sym=True, k=0.05)
    s.ell('fore.L', El, (0.095, 0.10, 0.10), sym=True); s.cone('fore.L', El, Wr, 0.106, 0.068, sym=True, fur=1.0); s.ell('fore.L', mix(El, Wr, 0.27) + [0.02, 0, 0.01], (0.104, 0.18, 0.106), frame(d2, (0, 0, 1)), sym=True, fur=1.0, k=0.05)
    hand(s, Wr, d2, norm(v3([0.80, 0.42, 0.42])), size=1.62, finger=0.125, r=0.0165, skin=SKIN, claw=0x15100c, claw_len=0.022, claw_r=0.0095, back_fur=0.45, spread=7, curl=20)
    # --- legs
    s.cone('leg.L', L + [0.0, 0.0, 0], K, 0.178, 0.112, sym=True); s.ell('leg.L', mix(L, K, 0.42) + [0.035, 0, 0.055], (0.125, 0.25, 0.115), sym=True, k=0.06); s.ell('leg.L', mix(L, K, 0.45) + [0, 0, -0.07], (0.115, 0.24, 0.10), sym=True, k=0.06)
    s.ell('shin.L', K + [0, 0, 0.015], (0.098, 0.105, 0.10), sym=True); s.cone('shin.L', K, A, 0.10, 0.066, sym=True, fur=0.9); s.ell('shin.L', mix(K, A, 0.30) + [0.0, 0, -0.055], (0.092, 0.175, 0.088), sym=True, k=0.05, fur=0.9)
    foot(s, A, length=0.43, width=0.185, skin=SKIN, claw=0x1a1410, claw_len=0.014, fur=0.35, h=0.10)

    # --- head: sagittal crest, heavy brow, wide flat nose, long upper lip
    f = dict(color=SKIN, fur=0.0)
    s.ell('head', hd(0, 0.075, -0.055), (0.150, 0.165, 0.185), k=0.06, fur=0.75, flow=(0, -0.3, -1)); s.ell('head', hd(0, 0.195, -0.10), (0.070, 0.075, 0.135), rot(-14), k=0.09, fur=0.7, flow=(0, -0.2, -1))
    s.ell('head', hd(0, -0.03, 0.055), (0.122, 0.115, 0.115), k=0.05, **f); s.ell('head', hd(0.118, -0.03, 0.0), (0.058, 0.13, 0.095), sym=True, k=0.05, fur=0.8, flow=(0.2, -1, -0.1))  # face block, cheeks in hair
    s.tube('head', [hd(0.0, 0.046, 0.180), hd(0.05, 0.068, 0.180), hd(0.108, 0.052, 0.130)], [0.029, 0.037, 0.026], sym=True, k=0.03, color=0x43302a, fur=0.0)  # brow ridge
    s.ell('head', hd(0.086, -0.037, 0.128), (0.042, 0.030, 0.034), rot(0, 30, -18), sym=True, k=0.03, **f)  # cheekbones
    s.ell('head', hd(0, -0.100, 0.135), (0.088, 0.058, 0.074), k=0.04, **f)  # upper muzzle
    s.cone('head', hd(0, 0.035, 0.160), hd(0, -0.038, 0.196), 0.019, 0.026, k=0.025, **f); s.ell('head', hd(0.030, -0.049, 0.192), (0.021, 0.017, 0.021), sym=True, k=0.014, **f); s.ell('head', hd(0, -0.052, 0.206), (0.020, 0.015, 0.018), k=0.014, **f)
    s.ell('head', hd(0.019, -0.063, 0.214), (0.0095, 0.007, 0.014), rot(0, 0, 25), sym=True, op='-', k=0.007)
    # jaw and lips: a wide thin mouth, slightly open
    s.ell('jaw', hd(0, -0.183, 0.090), (0.098, 0.048, 0.108), k=0.035, **f); s.ell('jaw', hd(0, -0.215, 0.120), (0.055, 0.032, 0.05), k=0.04, color=FUR, fur=0.7, flow=(0, -1, 0.2)); s.ell('jaw', hd(0.085, -0.165, 0.02), (0.045, 0.06, 0.08), sym=True, k=0.05, fur=0.8, flow=(0, -1, 0))
    s.ell('head', hd(0, -0.146, 0.140), (0.078, 0.021, 0.082), rot(4), op='-', k=0.010); lip = 0x553830
    s.tube('head', [hd(0, -0.127, 0.208), hd(0.045, -0.117, 0.190), hd(0.078, -0.140, 0.138)], [0.0105, 0.011, 0.007], sym=True, k=0.014, color=lip, fur=0)
    s.tube('jaw', [hd(0, -0.160, 0.196), hd(0.042, -0.160, 0.178), hd(0.074, -0.150, 0.134)], [0.0115, 0.011, 0.007], sym=True, k=0.014, color=lip, fur=0)
    s.ell('head', hd(0, -0.1455, 0.172), (0.069, 0.0085, 0.066), rot(4), op='-', k=0.004)  # cut the lips apart
    s.mouth = (hd(0, -0.146, 0.140), np.array([0.078, 0.026, 0.082]), 4)
    s.ell('jaw', hd(0, -0.163, 0.125), (0.042, 0.010, 0.058), k=0.004, color=0x8a4440, fur=0)  # tongue
    s.ell('head', hd(0.057, 0.012, 0.170), (0.033, 0.025, 0.028), sym=True, op='-', k=0.014)  # sockets
    lids(s, 'head', E, 0.0215, 0x443028, open_=0.80, thick=0.24, slant=0.20, fwd=(0.12, 0, 1))
    s.eye('eye.L', E, 0.0215, 0xa85a1a, sclera=0x2a1a12, iris_r=0.72, pupil_r=0.30, look=(0.0, 0, 1))
    T = 0xb09a68; tooth_row(s, 'head', [hd(-0.060, -0.139, 0.150), hd(0, -0.133, 0.196), hd(0.060, -0.139, 0.150)], 12, 0.015, 0.0066, T, (0, -1, 0.05), big=(2, 9), bigk=3.1); tooth_row(s, 'jaw', [hd(-0.056, -0.155, 0.146), hd(0, -0.156, 0.187), hd(0.056, -0.155, 0.146)], 12, 0.013, 0.0062, T, (0, 1, 0.05), big=(1, 10), bigk=2.5, seed=5)

    def disp(P, N, a):
        f = a['fur']; clump = ridged(P, (26, 6, 26), 3, 1) * 0.012 + fbm(P, (60, 14, 60), 2, 5) * 0.006
        wr = -np.clip(ridged(P, (38, 60, 38), 2, 9) - 0.35, 0, 1) * 0.0035 + fbm(P, 160, 2, 11) * 0.0008
        return clump * smooth(0.1, 0.6, f) + wr * (1 - smooth(0.05, 0.4, f))
    s.disp = disp
    def paint(P, N, a, cav):
        C = a['color'].copy(); f = smooth(0.12, 0.45, a['fur'])[:, None]; st = fbm(P, (70, 9, 70), 3, 21)[:, None]; big = fbm(P, 3.0, 3, 22)[:, None]
        fur = mix(hexrgb(FUR_D), hexrgb(FUR_L), np.clip(0.42 + 0.42 * st + 0.30 * big + 0.16 * N[:, 1:2], 0, 1)); fur = mix(fur, np.array([0.42, 0.24, 0.12]), np.clip(N[:, 1:2] * 0.35 + big * 0.25, 0, 0.35))  # sun-bleached rust on the shoulders
        leg = smooth(0.75, 0.05, P[:, 1])[:, None]; fur = mix(fur, np.array([0.16, 0.12, 0.085]), leg * np.clip(0.5 + big, 0, 1) * 0.75)  # muddy shins
        sk = C * (1 + 0.30 * fbm(P, 45, 3, 31)[:, None]) * (1 + np.clip(cav[:, None] * 90, -0.6, 0.7)); mth = 1 - smooth(0.75, 1.1, np.linalg.norm((P - hd(0, -0.146, 0.135)) / [0.074, 0.026, 0.074], axis=1))[:, None]; sk = mix(sk, sk * [0.55, 0.22, 0.2], mth)
        for off, wide in ((0.0, 0.0056), (0.024, 0.0036)):  # claw scar from the forehead, over the eye, down the cheek
            a_, b_ = hd(0.030 + off, 0.105, 0.150)[:2], hd(0.092 + off, -0.085, 0.150)[:2]; d_ = b_ - a_; t_ = np.clip(((P[:, :2] - a_) @ d_) / (d_ @ d_), 0, 1); q_ = np.linalg.norm(P[:, :2] - a_ - d_ * t_[:, None], axis=1) + noise(P, 130, 77) * 0.0025
            m_ = (smooth(wide, wide * 0.35, q_) * (P[:, 2] > H[2] + 0.07))[:, None]; sk = mix(sk, hexrgb(0xd89c8c), m_); fur = mix(fur, hexrgb(0xd89c8c), m_); f = f * (1 - m_)
        return mix(sk, fur, f)
    s.paint = paint
    # long shaggy hair: shoulders, back, forearms, back of the thighs, a beard
    face = lambda P: smooth(0.05, 0.16, np.linalg.norm((P - hd(0, -0.06, 0.20)) / [1.0, 1.25, 1.1], axis=1) - 0.04)
    s.hair(520, (0.16, 0.30), 0.075, lambda P, N: (0.4 + smooth(1.75, 2.35, P[:, 1])) * face(P) * (P[:, 1] > 1.0), lift=0.30, droop=0.55, seed=1); s.hair(230, (0.16, 0.30), 0.06, lambda P, N: (np.abs(P[:, 0]) > 0.55) * (P[:, 1] < 2.0) * (P[:, 1] > 1.45) * 1.0, lift=0.35, droop=0.8, seed=2); s.hair(200, (0.12, 0.22), 0.06, lambda P, N: (P[:, 1] < 1.35) * (P[:, 1] > 0.2) * (0.4 + (N[:, 2] < 0.2)), lift=0.28, droop=0.6, seed=3)
    s.hair(130, (0.08, 0.15), 0.035, lambda P, N: (P[:, 1] > 2.40) * (P[:, 2] > 0.08) * face(P), lift=0.42, droop=0.55, seed=4)
    return s

HEAD = (np.array([-0.16, 2.29, 0.14]), np.array([0.16, 2.80, 0.46]))
def dens(P): h = np.exp(-np.maximum(np.linalg.norm((P - [0, 2.49, 0.34]) / [0.16, 0.20, 0.16], axis=1) - 0.8, 0) * 3); ha = 0.75 * ((P[:, 1] < 1.50) & (np.abs(P[:, 0]) > 0.75)); return np.maximum(np.maximum(h, ha), 0.12)
OPTS = dict(h=0.012, focus=[(HEAD[0], HEAD[1], 0.0034), (np.array([0.85, 1.05, -0.1]), np.array([1.35, 1.5, 0.3]), 0.007), (np.array([-1.35, 1.05, -0.1]), np.array([-0.85, 1.5, 0.3]), 0.007)], low=9500, tex=1024, dens=dens)
QUICK = dict(h=0.02, focus=[(HEAD[0], HEAD[1], 0.006)])
