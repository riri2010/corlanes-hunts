"""Cocaine Bear: a huge grizzly, 1.75 m at the hump, always on four legs. Bulging bloodshot eyes that disagree with each other, a snout
crusted with white powder and a crazed grin with the tongue hanging out."""
from sculpt import *
from parts import *

FUR, FUR_D, FUR_L, TAN, LIP, GUM = 0x7a5434, 0x422b1b, 0xc9ac84, 0xa98660, 0x2e2220, 0x9c4444
H, HS = np.array([0, 1.15, 1.27]), 1.22; hd = lambda x, y, z: H + np.array([x, y, z])

def paw(s, bone, tb, at, w, ln, claw, h=0.075):
    """broad bear foot around `at` (on the ground), five toes with claws `claw` long"""
    at = v3(at); s.ell(bone, at + [0, h, 0], (w * 0.50, h * 0.95, ln * 0.50), sym=True, k=0.05, fur=0.45, color=0x5a3f2b)
    for i in range(5):
        x = (i - 2) / 2; c = at + [x * w * 0.42, h * 0.62, ln * (0.50 - 0.09 * x * x)]; s.ell(tb, c, (w * 0.115, h * 0.60, ln * 0.17), sym=True, k=0.020, fur=0.30, color=0x5a3f2b)
        e = c + [x * 0.006, h * 0.28, ln * 0.10]; s.horn(tb, [e, e + [x * 0.004, claw * 0.10, claw * 0.55], e + [x * 0.008, -h * 0.80, claw]], [0.0165, 0.0135, 0.0020], 0xb8a07a, tip=0xe8dcc0, sym=True, sides=6, up=(0, 1, 0), squash=1.25)

def veins(s, bone, c, r, look, n, seed):
    """thin red vessels creeping over the eyeball towards the iris"""
    rg = np.random.default_rng(seed); z = norm(v3(look)); x = norm(np.cross([0, 1, 0], z)); y = np.cross(z, x)
    for i in range(n):
        p = (i + rg.uniform(-0.3, 0.3)) / n * 2 * math.pi; t0, t1 = 1.35, rg.uniform(0.50, 0.80); pts = []
        for q in range(5): u = q / 4; t = mix(t0, t1, u); pp = p + rg.normal(0, 0.07) * (q > 0); pts.append(c + (z * math.cos(t) + (x * math.cos(pp) + y * math.sin(pp)) * math.sin(t)) * r * 1.004)
        s.horn(bone, pts, [0.0017, 0.0011, 0.0004], 0xb01c18, tip=0xd84a40, sides=4, seg=6)

def make():
    s = Sculpt('cocainebear'); s.defaults.update(color=FUR, k=0.12, fur=0.75, flow=(0, -0.55, -0.85))
    s.bone('hips', (0, 1.10, -0.78)); s.bone('spine', (0, 1.15, -0.45), 'hips'); s.bone('spine2', (0, 1.17, -0.08), 'spine'); s.bone('chest', (0, 1.17, 0.30), 'spine2'); s.bone('neck', (0, 1.27, 0.72), 'chest'); s.bone('head', hd(0, 0.04, -0.17), 'neck')
    s.bone('jaw', hd(0, -0.095, 0.03), 'head'); E = hd(0.090, 0.040, 0.108); ER = 0.044; s.bone('eye.L', E, 'head'); s.bone('ear.L', hd(0.155, 0.150, -0.08), 'head')
    s.bone('clav.L', (0.12, 1.32, 0.45), 'chest'); S = s.bone('arm.L', (0.285, 1.05, 0.60), 'clav.L'); El = s.bone('fore.L', (0.335, 0.67, 0.43), 'arm.L'); Wr = s.bone('hand.L', (0.325, 0.165, 0.565), 'fore.L')
    L = s.bone('leg.L', (0.235, 1.00, -0.80), 'hips'); K = s.bone('shin.L', (0.315, 0.62, -0.60), 'leg.L'); A = s.bone('foot.L', (0.295, 0.160, -0.86), 'shin.L'); s.bone('toe.L', (0.305, 0.04, -0.62), 'foot.L')
    s.meta['handN'] = [0, 1, 0]; s.meta['handD'] = [0, 0, 1]
    dn = (0, -1, -0.12)

    # --- barrel body, big rump, sagging belly, the grizzly hump
    s.ell('hips', (0, 1.10, -0.80), (0.33, 0.35, 0.38)); s.ell('hips', (0.15, 1.00, -0.93), (0.21, 0.31, 0.26), sym=True, flow=(0, -0.9, -0.4)); s.ell('hips', (0, 1.12, -1.20), (0.055, 0.09, 0.055), k=0.06, fur=1.0)
    s.ell('spine', (0, 1.06, -0.45), (0.365, 0.38, 0.36)); s.ell('spine2', (0, 1.03, -0.05), (0.395, 0.41, 0.40)); s.ell('spine2', (0, 0.80, -0.22), (0.26, 0.20, 0.45), fur=1.0, flow=(0, -1, -0.3))
    s.ell('chest', (0, 1.08, 0.36), (0.365, 0.42, 0.36)); s.ell('chest', (0, 1.44, 0.38), (0.20, 0.245, 0.33), fur=1.0, flow=(0, -0.2, -1)); s.ell('chest', (0.0, 0.84, 0.50), (0.24, 0.22, 0.26), fur=0.9, flow=dn)
    s.ell('clav.L', (0.205, 1.24, 0.47), (0.165, 0.30, 0.21), rot(-18), sym=True, fur=0.9, flow=(0.1, -0.8, -0.6))  # shoulder blades
    s.cone('neck', (0, 1.32, 0.60), hd(0, 0.05, -0.20), 0.290, 0.250, fur=1.0, flow=(0, -0.45, -0.9)); s.ell('neck', (0, 1.02, 0.86), (0.19, 0.21, 0.27), fur=1.0, flow=dn)
    # --- front legs: pillars with shaggy sleeves
    s.cone('arm.L', S, El, 0.190, 0.135, sym=True, fur=0.9, flow=dn); s.ell('arm.L', mix(S, El, 0.5) + [0.01, 0, -0.08], (0.115, 0.22, 0.125), rot(20), sym=True, k=0.08, fur=0.9, flow=dn)
    s.ell('fore.L', El, (0.120, 0.13, 0.125), sym=True, k=0.08, fur=1.0, flow=dn); s.cone('fore.L', El, Wr, 0.132, 0.093, sym=True, k=0.08, fur=1.0, color=0x6e4a30, flow=dn); s.cone('hand.L', Wr, Wr + [0, -0.06, 0.05], 0.092, 0.090, sym=True, k=0.06, fur=0.6, color=0x60432d, flow=dn)
    paw(s, 'hand.L', 'hand.L', (0.330, 0, 0.665), 0.265, 0.27, 0.125)
    # --- hind legs: heavy thighs, flat feet
    s.cone('leg.L', L, K, 0.245, 0.150, sym=True, fur=0.85, flow=dn); s.ell('leg.L', mix(L, K, 0.45) + [0.02, 0, -0.10], (0.145, 0.28, 0.17), rot(-20), sym=True, k=0.1, flow=dn)
    s.ell('shin.L', K, (0.135, 0.14, 0.135), sym=True, k=0.08, flow=dn); s.cone('shin.L', K, A, 0.140, 0.082, sym=True, k=0.08, fur=0.95, color=0x6e4a30, flow=dn); s.ell('foot.L', A + [0, -0.065, -0.035], (0.088, 0.088, 0.105), sym=True, k=0.06, fur=0.5, color=0x60432d, flow=dn)
    paw(s, 'foot.L', 'toe.L', (0.305, 0, -0.69), 0.235, 0.34, 0.075, h=0.070)

    # --- head: massive skull, dished face, long muzzle
    bk = (0, 0.2, -1); s.ell('head', hd(0, 0.065, -0.085), (0.178, 0.160, 0.195), k=0.07, fur=0.60, flow=bk); s.ell('head', hd(0, 0.112, 0.025), (0.118, 0.075, 0.098), k=0.05, fur=0.35, flow=bk)
    s.ell('head', hd(0.150, -0.070, -0.060), (0.095, 0.140, 0.125), sym=True, k=0.07, fur=0.95, flow=(0.55, -0.6, -0.75)); s.ell('head', hd(0.112, -0.040, 0.055), (0.060, 0.058, 0.090), sym=True, k=0.05, fur=0.40, flow=(0.5, -0.1, -1))
    mz = dict(k=0.04, fur=0.20, color=TAN, flow=(0, 0.25, -1)); s.cone('head', hd(0, -0.020, 0.080), hd(0, -0.052, 0.320), 0.102, 0.074, flat=(1.12, 0.90), up=(0, 1, 0), **mz); s.ell('head', hd(0.052, -0.088, 0.295), (0.042, 0.040, 0.078), rot(0, -6), sym=True, **{**mz, 'k': 0.025})
    s.tube('head', [hd(0.030, 0.100, 0.134), hd(0.088, 0.132, 0.118), hd(0.146, 0.104, 0.060)], [0.017, 0.020, 0.016], sym=True, k=0.03, fur=0.32, flow=bk, color=0x5e4028)  # surprised brow
    # jaw and grin
    s.ell('jaw', hd(0, -0.180, 0.030), (0.115, 0.080, 0.110), k=0.06, fur=0.75, flow=(0, -0.7, -0.8)); s.cone('jaw', hd(0, -0.195, 0.080), hd(0, -0.243, 0.275), 0.078, 0.046, flat=(1.08, 0.72), up=(0, 1, 0), k=0.04, fur=0.22, color=TAN, flow=(0, -0.3, -1)); s.ell('jaw', hd(0, -0.244, 0.285), (0.050, 0.033, 0.044), k=0.03, fur=0.20, color=TAN, flow=(0, -0.3, -1))
    s.ell('head', hd(0, -0.134, 0.250), (0.106, 0.043, 0.205), rot(19), op='-', k=0.014); s.ell('head', hd(0.108, -0.072, 0.130), (0.030, 0.022, 0.055), rot(38, 20, 0), sym=True, op='-', k=0.012); s.mouth = (hd(0, -0.130, 0.245), np.array([0.120, 0.052, 0.212]), 19)
    s.ell('head', hd(0, -0.083, 0.235), (0.060, 0.026, 0.150), rot(13), k=0.012, color=GUM, fur=0, tag='mouth'); s.ell('jaw', hd(0, -0.205, 0.215), (0.052, 0.020, 0.115), rot(16), k=0.012, color=GUM, fur=0, tag='mouth')
    tg = dict(color=0xd0707a, fur=0, tag='mouth', k=0.010); s.tube('jaw', [hd(0, -0.165, 0.10), hd(0.004, -0.186, 0.20), hd(0.020, -0.202, 0.290), hd(0.044, -0.222, 0.342), hd(0.056, -0.272, 0.356), hd(0.058, -0.325, 0.346)], [0.030, 0.033, 0.031, 0.029, 0.029, 0.019], flat=(1.15, 0.45), up=(0, 0.75, 0.65), **tg)  # lolling tongue
    lp = dict(color=LIP, fur=0, tag='lip', k=0.014)
    s.tube('head', [hd(0, -0.122, 0.372), hd(0.040, -0.122, 0.352), hd(0.077, -0.106, 0.268), hd(0.104, -0.080, 0.175), hd(0.134, -0.034, 0.090)], [0.0115, 0.0125, 0.0120, 0.0115, 0.0110], sym=True, **lp)
    s.tube('jaw', [hd(0, -0.220, 0.322), hd(0.036, -0.215, 0.304), hd(0.071, -0.190, 0.225), hd(0.102, -0.132, 0.150), hd(0.134, -0.050, 0.086)], [0.0120, 0.0125, 0.0120, 0.0115, 0.0110], sym=True, **lp)
    # nose
    ns = dict(color=0x191414, fur=0, tag='nose'); s.ell('head', hd(0, -0.026, 0.378), (0.042, 0.033, 0.030), k=0.014, **ns); s.ell('head', hd(0.026, -0.036, 0.376), (0.024, 0.025, 0.026), sym=True, k=0.012, **ns)
    s.ell('head', hd(0.0195, -0.034, 0.404), (0.0110, 0.0115, 0.018), sym=True, op='-', k=0.006); s.ell('head', hd(0.040, -0.043, 0.392), (0.014, 0.0045, 0.018), rot(0, 35, -25), sym=True, op='-', k=0.005); s.ell('head', hd(0, -0.070, 0.396), (0.0030, 0.032, 0.013), op='-', k=0.005)
    # eyes: popping out, never looking the same way
    s.ell('head', E + [0.004, 0, 0.026], (0.046, 0.042, 0.034), rot(0, 20, 0), sym=True, op='-', k=0.018)
    lids(s, 'head', E, ER, 0x8a4a40, open_=1.18, thick=0.17, slant=-0.10, fwd=(0.30, 0.02, 1), k=0.010)
    lk = norm(v3([0.42, -0.16, 1])), norm(v3([0.02, 0.26, 1])); eye = dict(sclera=0xf2dcd2, iris_r=0.38, pupil_r=0.135, sym=False); s.eye('eye.L', E, ER, 0xa8742c, look=lk[0], **eye); s.eye('eye.R', E * MX, ER, 0xa8742c, look=lk[1] , **eye)
    veins(s, 'eye.L', E, ER, lk[0], 13, 3); veins(s, 'eye.R', E * MX, ER, lk[1], 13, 5)
    # small round ears
    ec = hd(0.176, 0.205, -0.080); s.ell('ear.L', ec, (0.072, 0.078, 0.032), rot(-8, 18, -20), sym=True, k=0.035, fur=0.60, flow=(0.3, 1, -0.2)); s.ell('ear.L', ec + [0.010, 0.004, 0.032], (0.046, 0.052, 0.024), rot(-8, 18, -20), sym=True, op='-', k=0.012)
    # teeth: yellowed, and all of them showing
    I, I2 = 0xd2bd86, 0xf0e4bc
    tooth_row(s, 'head', [hd(-0.033, -0.122, 0.349), hd(0, -0.124, 0.362), hd(0.033, -0.122, 0.349)], 6, 0.022, 0.0085, I, (0, -1, 0.05), tip=I2); tooth_row(s, 'jaw', [hd(-0.029, -0.212, 0.300), hd(0, -0.214, 0.311), hd(0.029, -0.212, 0.300)], 6, 0.019, 0.0078, I, (0, 1, 0.05), tip=I2, seed=4)
    s.horn('head', [hd(0.056, -0.105, 0.322), hd(0.064, -0.146, 0.334), hd(0.060, -0.188, 0.322)], [0.0165, 0.0135, 0.0018], I, tip=I2, sym=True); s.horn('jaw', [hd(0.047, -0.212, 0.278), hd(0.053, -0.172, 0.293), hd(0.052, -0.136, 0.288)], [0.0150, 0.0120, 0.0018], I, tip=I2, sym=True)
    tooth_row(s, 'head', [hd(0.069, -0.103, 0.285), hd(0.090, -0.090, 0.215), hd(0.114, -0.062, 0.125)], 6, 0.024, 0.0115, I, (0.05, -1, 0), tip=I2, sym=True, seed=6); tooth_row(s, 'jaw', [hd(0.062, -0.194, 0.240), hd(0.083, -0.163, 0.180), hd(0.108, -0.108, 0.120)], 5, 0.021, 0.0105, I, (0.05, 1, 0), tip=I2, sym=True, seed=8)
    # drool, and crumbs of powder that never made it
    for x, y, z, l, r in ((0.030, -0.232, 0.312, 0.15, 0.0042), (-0.040, -0.228, 0.302, 0.21, 0.0048), (0.062, -0.335, 0.346, 0.13, 0.0040), (-0.072, -0.200, 0.215, 0.09, 0.0034)):
        s.horn('jaw', [hd(x, y, z), hd(x, y - l * 0.5, z + 0.004), hd(x, y - l, z)], [r, r * 0.35, r * 0.45, r * 1.3], 0xe6ecea, sides=5, seg=7); s.ball('jaw', hd(x, y - l, z), (r * 1.4, r * 2.1, r * 1.4), 0xf4f8f6, seg=(6, 5))

    s.grow(('head', 'jaw', 'eye.L', 'eye.R', 'ear.L', 'ear.R'), H, HS)

    def snow(Q): d = np.linalg.norm((Q - [0, -0.070, 0.385]) / [1.0, 0.85, 1.25], axis=1); top = np.exp(-(np.linalg.norm((Q - [0, -0.010, 0.392]) / [1.25, 0.9, 1.0], axis=1) / 0.034) ** 4); return np.clip(smooth(0.120, 0.050, d + fbm(Q, 26, 3, 61) * 0.060 + top * 0.055) + 0.55 * smooth(0.55, 0.75, noise(Q, 120, 63)) * smooth(0.26, 0.10, d), 0, 1)
    def maw(Q): z = Q[:, 2]; w = np.interp(z, [0.05, 0.10, 0.34], [0.128, 0.120, 0.052]); c = np.interp(z, [0.09, 0.17, 0.34], [-0.050, -0.104, -0.170]); g = np.interp(z, [0.09, 0.34], [0.022, 0.050]); return np.maximum.reduce([smooth(w + 0.004, w - 0.008, np.abs(Q[:, 0])) * smooth(g + 0.004, g - 0.008, np.abs(Q[:, 1] - c)), smooth(w - 0.022, w - 0.034, np.abs(Q[:, 0])) * smooth(g + 0.010, g, np.abs(Q[:, 1] - c - 0.035)), smooth(1.08, 0.96, np.linalg.norm(((Q - [0, -0.128, 0.235]) @ rot(19)) / [0.080, 0.066, 0.215], axis=1))]) * smooth(0.0, 0.04, z) * smooth(0.355, 0.335, z)
    s.bald = lambda P: (1 - maw((P - H) / HS)) * (1 - 0.9 * smooth(0.35, 0.7, snow((P - H) / HS)))
    def disp(P, N, a):
        f = a['fur']; Q = (P - H) / HS; clump = ridged(P, (14, 9, 9), 3, 1) * 0.020 + fbm(P, (36, 22, 22), 2, 5) * 0.010
        soft = 1 - np.clip(a['tags'].get('lip', 0) + a['tags'].get('mouth', 0), 0, 1); sn = snow(Q) * soft * (np.linalg.norm(Q, axis=1) < 0.55); return clump * smooth(0.28, 0.75, f) + sn * (0.0020 + 0.0016 * noise(P, 150, 9)) + fbm(P, 70, 2, 11) * 0.0014 * (1 - smooth(0.2, 0.5, f))
    s.disp = disp
    def paint(P, N, a, cav):
        C = a['color'].copy(); Q = (P - H) / HS; y = P[:, 1]; f = smooth(0.05, 0.18, a['fur'])[:, None]; st = fbm(P, (44, 26, 7), 3, 21)[:, None]; big = fbm(P, 2.4, 3, 22)[:, None]; face = smooth(0.42, 0.28, np.linalg.norm(Q - [0, 0, 0.12], axis=1))[:, None]
        body = mix(hexrgb(FUR_D), hexrgb(0xa87a4c), np.clip(0.50 + 0.42 * st + 0.35 * big + 0.12 * N[:, 1:2], 0, 1)); tint = np.clip(C / hexrgb(FUR), 0.45, 1.6); fur = body * tint
        grz = smooth(0.95, 1.45, y + 0.12 * big[:, 0])[:, None] * np.clip(0.42 + 0.8 * st, 0, 1) * (1 - face * 0.8); fur = mix(fur, hexrgb(FUR_L), grz * 0.75)  # silver tips
        fur = mix(fur, fur * 0.85, smooth(0.62, 0.20, y)[:, None]); fur = mix(fur, C * (1 + 0.35 * st) * 0.98, face * 0.6)
        rim = np.exp(-(np.maximum(np.linalg.norm((Q * [1, 1, 1] - (E - H) * [1, 1, 1]) * [1, 1, 1], axis=1), 0) / 0.055) ** 4) + np.exp(-(np.linalg.norm(Q - (E - H) * MX, axis=1) / 0.055) ** 4); fur = mix(fur, hexrgb(0x5a3a2c), np.clip(rim, 0, 1)[:, None] * 0.7)  # sleepless rings
        m = maw(Q)[:, None] * (1 - np.clip(a['tags'].get('lip', 0) + a['tags'].get('mouth', 0), 0, 1))[:, None]; C = mix(C, hexrgb(0x7a3030), m); f = f * (1 - m); sk = C * (1 + 0.24 * fbm(P, 38, 3, 31)[:, None]) * (1 + np.clip(cav[:, None] * 60, -0.5, 0.6)); out = mix(sk, fur, f)
        sn = snow(Q)[:, None] * (np.linalg.norm(Q, axis=1) < 0.55)[:, None] * (1 - np.clip(a['tags'].get('mouth', 0), 0, 1))[:, None] * (1 - m); return mix(out, np.array([1.0, 1.0, 0.99]), np.clip(sn * 1.05, 0, 1))
    s.paint = paint
    # heavy coat: hump, ruff, back, belly, trousers
    hf = lambda P: smooth(0.34, 0.46, np.linalg.norm(P - hd(0, -0.02, 0.14), axis=1))
    s.hair(420, (0.14, 0.27), 0.075, lambda P, N: (0.25 + smooth(1.05, 1.5, P[:, 1])) * hf(P) * (P[:, 1] > 0.85) * (P[:, 2] < 0.70), lift=0.18, droop=0.45, seed=1, bright=1.15, light=(0, 0.8, 0.1)); s.hair(260, (0.15, 0.28), 0.07, lambda P, N: hf(P) * (P[:, 2] > 0.55) * (P[:, 1] > 0.8) * (P[:, 1] < 1.22), lift=0.26, droop=0.6, seed=2, light=(0, 0.4, 0.3))
    s.hair(170, (0.14, 0.26), 0.07, lambda P, N: (P[:, 1] < 0.85) * (P[:, 1] > 0.5) * 1.0, lift=0.22, droop=0.8, seed=3, light=(0, 0.6, 0)); s.hair(150, (0.10, 0.18), 0.055, lambda P, N: (P[:, 1] < 0.65) * (P[:, 1] > 0.2) * (0.3 + (N[:, 2] < 0.1)), lift=0.25, droop=0.7, seed=4)
    return s

HEAD = (np.array([-0.26, 0.72, 1.18]), np.array([0.26, 1.50, 1.80]))
def dens(P): h = lambda c, r, w: w * np.exp(-np.maximum(np.linalg.norm((P - c) / r, axis=1) - 0.9, 0) * 4); return np.max([h(hd(0.02, -0.17, 0.42), [0.15, 0.25, 0.16], 1.0), h(hd(0, -0.03, 0.16), [0.24, 0.22, 0.26], 0.6), 0.40 * (P[:, 1] < 0.14), np.full(len(P), 0.09)], 0)
OPTS = dict(h=0.014, focus=[(HEAD[0], HEAD[1], 0.0045)], low=10500, tex=1024, dens=dens, ao=0.6)
QUICK = dict(h=0.025, focus=[(HEAD[0], HEAD[1], 0.0075)])
