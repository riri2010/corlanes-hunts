"""The giant under the mountain (the story's last boss). Sculpted 4 m tall like the others and drawn 7 times bigger in the game. Bark and stone for skin, a mane of
black hair, moss on its back, three-toed feet, a mouth from ear to ear, slit eyes as big as truck wheels and antlers like dead trees."""
from sculpt import *
from parts import *

HIDE, HIDE_D, FUR, MOSS = 0x4a4038, 0x2a2420, 0x15120f, 0x5b6a34
H = np.array([0, 3.04, 0.60]); RH = rot(8); Q = 1.40
hd = lambda x, y, z: H + RH @ (np.array([x, y, z]) * Q)
loc = lambda P: ((P - H) @ RH) / Q

def make():
    s = Sculpt('giant'); s.defaults.update(color=HIDE, k=0.09, fur=0.0); fr = lambda d: frame(d, (0, 0, 1))
    s.bone('hips', (0, 1.52, -0.06)); s.bone('spine', (0, 1.74, -0.08), 'hips'); s.bone('spine2', (0, 2.04, -0.09), 'spine'); s.bone('chest', (0, 2.38, -0.07), 'spine2'); s.bone('neck', (0, 2.84, 0.10), 'chest'); s.bone('head', (0, 2.99, 0.38), 'neck')
    s.bone('jaw', hd(0, -0.06, -0.03), 'head'); E = hd(0.090, 0.030, 0.150); s.bone('eye.L', E, 'head')
    s.bone('clav.L', (0.10, 2.80, 0.02), 'chest'); S = s.bone('arm.L', (0.76, 2.76, -0.04), 'clav.L'); d1 = norm(v3([0.50, -0.86, -0.04])); El = s.bone('fore.L', S + d1 * 0.92, 'arm.L'); d2 = norm(v3([0.34, -0.92, 0.18])); Wr = El + d2 * 0.90
    L = s.bone('leg.L', (0.27, 1.46, -0.02), 'hips'); K = s.bone('shin.L', (0.35, 0.82, 0.14), 'leg.L'); A = np.array([0.37, 0.20, -0.10])

    # --- trunk: a barrel of a chest, a hump of shoulders with the head slung low in front, a hollow gut with ribs above it
    s.ell('chest', (0, 2.46, -0.04), (0.60, 0.45, 0.42)); s.ell('chest', (0, 2.74, -0.20), (0.56, 0.33, 0.34), rot(20)); s.ell('spine2', (0, 2.12, -0.06), (0.47, 0.32, 0.34)); s.ell('spine', (0, 1.80, -0.07), (0.38, 0.30, 0.27)); s.ell('hips', (0, 1.55, -0.06), (0.40, 0.22, 0.27)); s.ell('spine', (0, 1.78, 0.24), (0.22, 0.18, 0.08), op='-', k=0.12)
    s.ell('chest', (0.24, 2.54, 0.285), (0.27, 0.175, 0.11), rot(-10, 16, -8), sym=True, k=0.06); s.ell('chest', (0, 2.52, 0.40), (0.022, 0.20, 0.03), op='-', k=0.06)
    a_ = lambda y: np.interp(y, [1.75, 1.95, 2.15, 2.40, 2.60], [0.35, 0.43, 0.50, 0.585, 0.60])
    for i in range(6):  # ribs that push through the hide
        y0 = 2.50 - i * 0.105; pts = []
        for t in np.linspace(0, 1, 8): an = math.pi * (0.92 - t * 0.74); y = y0 - 0.20 * t ** 1.2 + 0.10 * max(0, t - 0.7) * 3; rx = a_(y) + 0.005; pts.append((rx * math.sin(an), y, -0.05 + rx * 0.72 * math.cos(an)))
        s.tube('chest' if i < 2 else 'spine2', pts, [0.030] * 7 + [0.018], sym=True, k=0.055)
    for i in range(3):
        for x in (0.085,): s.ell('spine', (x, 2.02 - i * 0.125, 0.235 - i * 0.014), (0.088, 0.058, 0.045), sym=True, k=0.04)
    for i in range(12):  # a row of stony plates down the back
        y = 3.00 - i * 0.125; z = np.interp(y, [1.5, 1.8, 2.1, 2.45, 2.75, 3.0], [-0.31, -0.33, -0.40, -0.47, -0.51, -0.38]); b = 'chest' if y > 2.25 else 'spine2' if y > 1.95 else 'spine' if y > 1.65 else 'hips'; r = 0.075 - 0.003 * abs(i - 3); s.cone(b, (0, y, z + 0.04), (0.01 * (-1) ** i, y + 0.07, z - r * 1.5), r, 0.014, flat=(0.62, 1), k=0.03)
    # neck and shoulders
    s.cone('neck', (0, 2.78, 0.02), hd(0, 0.02, -0.12), 0.27, 0.17, k=0.12); s.cone('chest', (0.05, 2.92, -0.10), (0.72, 2.90, -0.09), 0.25, 0.20, sym=True, k=0.10)
    for x in (0.07, 0.14): s.tube('neck', [(x * 1.6, 2.70, 0.27), (x * 1.1, 2.80, 0.36), hd(x * 0.9, -0.12, -0.02)], [0.030, 0.034, 0.026], sym=True, k=0.03)
    # --- arms: as long as it is tall, heavier the further down they go
    s.ell('arm.L', S + [0.02, 0.02, 0], (0.235, 0.235, 0.225), sym=True, k=0.09); s.cone('arm.L', S, El, 0.185, 0.130, sym=True); s.ell('arm.L', mix(S, El, 0.46) + [0, 0, 0.055], (0.118, 0.27, 0.105), fr(d1), sym=True, k=0.05); s.ell('arm.L', mix(S, El, 0.50) + [0.02, 0, -0.075], (0.125, 0.30, 0.100), fr(d1), sym=True, k=0.05)
    s.ell('fore.L', El, (0.125, 0.135, 0.130), sym=True, k=0.05); s.horn('fore.L', [El + [0.03, 0.02, -0.09], El + [0.06, 0.08, -0.22], El + [0.08, 0.19, -0.33]], [0.055, 0.040, 0.004], 0x2a241e, tip=0x7a6a50, sym=True, sides=7, ridges=0.05, ridge_n=6)
    s.cone('fore.L', El, Wr, 0.140, 0.110, sym=True); s.ell('fore.L', mix(El, Wr, 0.32) + [0.03, 0, 0], (0.180, 0.31, 0.155), fr(d2), sym=True, k=0.06); B = fr(d2)
    for x, z in ((0.075, 0.045), (0.02, 0.095), (-0.06, 0.06), (0.05, -0.08)): s.tube('fore.L', [mix(El, Wr, 0.25) + B @ [x * 1.4, 0, z * 1.2], mix(El, Wr, 0.65) + B @ [x * 1.15, 0, z * 1.05], Wr + B @ [x, 0, z]], [0.030, 0.026, 0.020], sym=True, k=0.03)
    pn = norm(v3([0.82, 0.30, 0.48])); hand(s, Wr, d2, pn, size=2.55, finger=0.165, r=0.0205, skin=HIDE_D, claw=0x14100c, claw_len=0.070, claw_r=0.0165, spread=13, curl=20, knuckle=1.32, fingers=3)
    # --- legs: short, thick, planted
    s.ell('leg.L', L + [0.04, 0, 0], (0.225, 0.24, 0.235), sym=True, k=0.10); s.cone('leg.L', L, K, 0.195, 0.130, sym=True); s.ell('leg.L', mix(L, K, 0.45) + [0.02, 0, 0.075], (0.150, 0.28, 0.120), fr(K - L), sym=True, k=0.05); s.ell('leg.L', mix(L, K, 0.45) + [0, 0, -0.09], (0.140, 0.27, 0.110), fr(K - L), sym=True, k=0.05)
    s.ell('shin.L', K + [0, 0, 0.03], (0.125, 0.125, 0.115), sym=True, k=0.05); s.cone('shin.L', K, A, 0.125, 0.105, sym=True); s.ell('shin.L', mix(K, A, 0.32) + [0.01, 0, -0.07], (0.120, 0.21, 0.120), fr(A - K), sym=True, k=0.05); s.tube('shin.L', [K + [0, -0.08, 0.10], mix(K, A, 0.5) + [0, 0, 0.09], A + [0, 0.04, 0.085]], [0.045, 0.040, 0.034], sym=True, k=0.04)
    s.ell('foot.L', A, (0.135, 0.13, 0.15), sym=True, k=0.05); foot(s, A, length=0.66, width=0.36, skin=HIDE_D, claw=0x14100c, claw_len=0.075, toes=3, yaw=10, h=0.17)

    # --- hair: mane, shoulders, forearms and hips
    F_ = dict(color=FUR); s.ell('neck', (0, 2.94, 0.08), (0.27, 0.20, 0.24), rot(25), k=0.10, fur=1, flow=(0, -0.7, -0.5), **F_); s.ell('chest', (0.40, 2.94, -0.12), (0.42, 0.19, 0.28), rot(0, 0, -8), sym=True, k=0.08, fur=1, flow=(0.5, -0.9, -0.1), **F_); s.ell('chest', (0, 2.72, -0.33), (0.54, 0.36, 0.21), k=0.07, fur=1, flow=(0, -1, -0.1), **F_)
    s.ell('arm.L', S + d1 * 0.12 + [0.03, 0.02, -0.02], (0.265, 0.28, 0.255), fr(d1), sym=True, k=0.07, fur=0.95, flow=(0.4, -0.9, 0), **F_); s.ell('fore.L', mix(El, Wr, 0.42) + B @ np.array([0.055, 0, -0.035]), (0.120, 0.30, 0.115), B, sym=True, k=0.05, fur=0.8, flow=d2, **F_)
    s.ell('hips', (0, 1.56, -0.05), (0.42, 0.15, 0.295), k=0.06, fur=1, **F_); s.ell('leg.L', mix(L, K, 0.18) + [0.05, 0, -0.01], (0.225, 0.25, 0.23), fr(K - L), sym=True, k=0.07, fur=0.9, **F_)

    # --- head, in head units
    b = dict(color=HIDE, tag='face'); e = lambda bone, c, r, R=None, k=0.03, sym=False, op='+', **kw: s.ell(bone, hd(*c), np.array(r) * Q, RH if R is None else RH @ R, sym=sym, op=op, k=k * Q, **{**b, **kw}); tb = lambda bone, pts, rr, k=0.02, sym=False, op='+', **kw: s.tube(bone, [hd(*p) for p in pts], [x * Q for x in rr], sym=sym, op=op, k=k * Q, **{**b, **kw})
    e('head', (0, 0.060, -0.030), (0.180, 0.150, 0.200), k=0.05); e('head', (0, 0.010, 0.080), (0.155, 0.105, 0.115), k=0.05); e('head', (0, -0.050, 0.150), (0.120, 0.055, 0.095), rot(10), k=0.045)
    tb('head', [(0.012, 0.040, 0.236), (0.055, 0.068, 0.240), (0.120, 0.104, 0.205), (0.190, 0.120, 0.100), (0.204, 0.080, 0.000)], [0.024, 0.034, 0.040, 0.034, 0.020], k=0.03, sym=True)  # angry brow, like a ledge
    tb('head', [(0.050, -0.035, 0.215), (0.115, -0.045, 0.190), (0.172, -0.025, 0.115), (0.190, -0.010, 0.010)], [0.020, 0.028, 0.030, 0.022], k=0.028, sym=True)  # cheekbones
    tb('head', [(0, 0.070, 0.205), (0, 0.020, 0.232), (0, -0.030, 0.242)], [0.018, 0.020, 0.024], k=0.03)
    fw = norm(v3([0.24, -0.04, 1])); c0 = v3([0.090, 0.030, 0.150]); e('head', c0 + fw * 0.040, (0.052, 0.046, 0.060), k=0.018, op='-', sym=True); e('head', c0 + fw * 0.004, (0.050, 0.046, 0.045), k=0.004, op='-', sym=True)
    e('head', (0.020, -0.028, 0.262), (0.0085, 0.024, 0.026), rot(0, 0, 24), k=0.008, op='-', sym=True)  # two slits for a nose
    for i, (x, y) in enumerate(((0.030, 0.150), (0.075, 0.170), (0.115, 0.165))): tb('head', [(x * 0.6, 0.095, 0.195), (x * 0.9, y - 0.02, 0.145), (x, y + 0.02, 0.060)], [0.012, 0.014, 0.010], k=0.02, sym=True)  # ridges over the forehead
    lip = [(0.0, -0.092, 0.236), (0.055, -0.090, 0.226), (0.110, -0.080, 0.180), (0.155, -0.060, 0.100), (0.178, -0.030, 0.010)]; tb('head', lip, [0.015, 0.016, 0.017, 0.016, 0.012], k=0.016, sym=True, color=0x2c211d)
    V_ = dict(color=0x120705, tag='void'); e('head', (0, -0.095, 0.080), (0.140, 0.035, 0.135), k=0.008, op='-'); e('head', (0, -0.055, 0.060), (0.120, 0.030, 0.12), k=0.004, **V_)
    jl = [(0.176, -0.052, -0.020), (0.182, -0.125, 0.020), (0.160, -0.178, 0.095), (0.108, -0.205, 0.178), (0.050, -0.216, 0.222), (0.0, -0.219, 0.234)]; tb('jaw', jl, [0.030, 0.040, 0.040, 0.038, 0.038, 0.040], k=0.03, sym=True); tb('jaw', [(x, y + 0.036, z + 0.004) for x, y, z in jl[1:]], [0.014, 0.015, 0.016, 0.016, 0.016], k=0.014, sym=True, color=0x2c211d); e('jaw', (0, -0.225, 0.075), (0.150, 0.032, 0.150), k=0.03); e('jaw', (0, -0.178, 0.060), (0.120, 0.018, 0.13), k=0.008, **V_)
    tb('jaw', [(0, -0.172, 0.02), (0, -0.160, 0.10), (0.008, -0.168, 0.175)], [0.045, 0.042, 0.026], k=0.02, color=0x4a1a18, tag='void')
    e('neck', (0, -0.10, -0.06), (0.125, 0.090, 0.075), k=0.03, **V_); tb('jaw', [(0.182, -0.035, -0.030), (0.186, -0.085, 0.020), (0.172, -0.115, 0.075)], [0.008, 0.010, 0.006], k=0.014, sym=True, color=0x3a1c18)  # torn cheeks stretched over the hinge
    s.mouth = (hd(0, -0.128, 0.10), np.array([0.20, 0.050, 0.19]) * Q, 8); T, T2 = 0x8a7048, 0xe6d8b4; R3 = lambda v: RH @ v3(v)
    for sg in (1, -1):
        up = [hd(sg * x, y - 0.004, z - 0.010) for x, y, z in lip]; lo = [hd(sg * x * 0.97, y + 0.046, z - 0.002) for x, y, z in reversed(jl[1:])]
        tooth_row(s, 'head', up, 11, 0.062 * Q, 0.0125 * Q, T, R3((sg * 0.04, -1, 0.06)), tip=T2, big=(1, 4), bigk=1.55, seed=3 + sg, sides=6, taper=0.5); tooth_row(s, 'jaw', lo, 11, 0.056 * Q, 0.0125 * Q, T, R3((sg * 0.08, 1, 0.10)), tip=T2, big=(2, 5), bigk=1.5, seed=7 + sg, sides=6, taper=0.5)
        tooth_row(s, 'head', [p + R3((-sg * 0.022, 0.006, -0.030)) for p in up], 8, 0.040 * Q, 0.009 * Q, T, R3((0, -1, -0.15)), tip=T2, seed=13 + sg, sides=5)
    lidded(s, 'head', E, 0.050 * Q, 0x241a16, w=0.98, h=0.40, slant=21, fwd=RH @ fw, thick=1.13, k=0.014); s.eye('eye.L', E, 0.050 * Q, 0xff7a0a, sclera=0x4a1002, pupil=0x080200, iris_r=0.90, pupil_r=0.66, slit=0.17, look=RH @ fw)
    antlers(s)
    rg = np.random.default_rng(12)  # snapped-off trunks and thorns growing out of its shoulders
    for i in range(9):
        x = 0.14 + 0.066 * i; p = np.array([x, 3.02 - 0.12 * (x / 0.7) ** 2, -0.18 - 0.05 * math.sin(i * 2.1)]); d = norm(v3([0.35 + 0.3 * rg.random(), 1.0, -0.6 + 0.4 * rg.random()])); l = rg.uniform(0.14, 0.38); s.horn('chest' if x < 0.52 else 'arm.L', [p - d * 0.08, p + d * l * 0.5, p + d * l + [0.03, 0.02, 0]], [0.034, 0.024, 0.004 if i % 3 else 0.016], 0x2a221b, tip=0x6b5a44, sym=True, sides=6, ridges=0.05, ridge_n=7)

    def disp(P, N, a):
        f = smooth(0.1, 0.6, a['fur']); bark = ridged(P * [1, 1, 1], (15, 4.2, 15), 3, 9); plate = np.abs(noise(P, 7.5, 31)); hair = ridged(P, (24, 5, 24), 3, 1) * 0.024 + fbm(P, (55, 12, 55), 2, 5) * 0.010; fc = np.clip(a['tags']['face'], 0, 1)
        skin = (bark - 0.55) * 0.024 - np.exp(-(plate / 0.05) ** 2) * 0.018 + fbm(P, 34, 3, 17) * 0.007; face = (ridged(P, 26, 3, 41) - 0.6) * 0.012 - np.exp(-(np.abs(noise(P, 15, 33)) / 0.05) ** 2) * 0.005 + fbm(P, 60, 2, 19) * 0.003
        return hair * f + mix(skin, face, fc) * (1 - f)
    s.disp = disp
    def paint(P, N, a, cav):
        C = a['color'].copy(); f = smooth(0.15, 0.5, a['fur'])[:, None]; void = smooth(0.2, 0.7, a['tags']['void'])[:, None]; big = fbm(P, 2.6, 3, 22)[:, None]; st = fbm(P, (46, 7, 46), 3, 21)[:, None]; fc = np.clip(a['tags']['face'], 0, 1)[:, None]
        skin = C * (1.05 + 0.40 * fbm(P, 11, 4, 31)[:, None] + 0.25 * st) * (1 + np.clip(cav[:, None] * 46, -0.7, 0.55)); skin = mix(skin, np.array([0.50, 0.49, 0.44]), np.clip(fbm(P, 5.5, 4, 33)[:, None] * 1.5 - 0.25, 0, 0.6) * (1 - 0.6 * fc))  # pale lichen
        up = smooth(-0.1, 0.75, N[:, 1:2]); skin = mix(skin, hexrgb(MOSS) * (0.8 + 0.5 * st), np.clip(up * 1.1 + 0.8 * big - 0.15, 0, 0.85) * (1 - fc)); crack = np.exp(-(np.abs(noise(P, 7.5, 31)) / 0.034) ** 2)[:, None] * smooth(-0.05, 0.35, noise(P, 2.1, 71))[:, None] * (1 - 0.85 * fc)  # it is hot inside
        skin = mix(skin, np.array([1.0, 0.36, 0.05]), np.clip(crack * 1.15, 0, 1)); fur = mix(np.array([0.045, 0.040, 0.038]), np.array([0.21, 0.18, 0.155]), np.clip(0.38 + 0.55 * st + 0.3 * big, 0, 1)); fur = mix(fur, hexrgb(MOSS) * (0.75 + 0.6 * st), np.clip(up * 1.5 - 0.55 + 0.9 * big, 0, 0.8) * (P[:, 1:2] > 2.5))
        p = loc(P); q = np.c_[np.abs(p[:, 0]), p[:, 1:]]; sock = np.exp(-(np.linalg.norm((q - [0.092, 0.030, 0.185]) / [0.075, 0.062, 0.075], axis=1)) ** 4)[:, None]; skin = mix(skin, np.array([0.045, 0.028, 0.022]), 0.85 * sock * fc)
        return mix(mix(skin, fur, f), np.array([0.11, 0.030, 0.022]), void)
    s.paint = paint
    s.hair(520, (0.26, 0.62), 0.105, lambda P, N: (P[:, 1] > 2.45) * 1.0, lift=0.26, droop=0.85, seed=1, minfur=0.3, light=(0, 0.4, 0)); s.hair(150, (0.25, 0.5), 0.10, lambda P, N: (P[:, 1] < 1.8) * 1.0, lift=0.12, droop=0.9, seed=2, minfur=0.3, light=(0, 0.4, 0)); s.hair(150, (0.25, 0.6), 0.09, lambda P, N: ((P[:, 1] > 2.6) & (N[:, 1] > 0.1)) * 1.0, lift=0.2, droop=0.95, seed=3, minfur=0.3, color=0x6f7d42, light=(0, 0.6, 0))
    s.tufts('jaw', [hd(x, -0.252, 0.20 - abs(x) * 0.55) for x in np.linspace(-0.13, 0.13, 13)], (0.22, 0.50), 0.024, 0x2c2620, each=10, droop=0.95, spread=0.02, seed=5, light=(0, 0.6, 0.6))
    return s

def antlers(s):
    """moose-heavy beams that fork like dead trees, hung with moss"""
    C0, C1 = 0x4a3a2a, 0xc9b68e; rg = np.random.default_rng(6); drip = []; from scipy.interpolate import CubicSpline
    for sg, warp in ((1, 0.0), (-1, 0.06)):
        P = [hd(sg * 0.125, 0.150, -0.030)] + [H + np.array([sg * x, y, z]) for x, y, z in ((0.36, 0.36, -0.12), (0.74, 0.50 + warp, -0.18), (1.12, 0.78 - warp, -0.10), (1.34, 1.22, 0.06))]; r = [0.082, 0.074, 0.062, 0.044, 0.006]; s.horn('head', P, r, C0, tip=C1, sides=9, seg=20, ridges=0.05, ridge_n=11); c = CubicSpline(np.linspace(0, 1, 5), np.array(P), axis=0); s.ball('head', P[0], (0.105, 0.045, 0.105), 0x3f3226, seg=(10, 6))
        for t, d, l, bend in ((0.13, (0.10, 0.45, 1), 0.46, (0.1, 1, 0.2)), (0.30, (-0.10, 1, 0.45), 0.62, (0.5, 0.6, 0.3)), (0.47, (0.0, 1, 0.05), 0.80, (-0.6, 0.6, 0.2)), (0.62, (0.15, 1, -0.2), 0.72, (-0.6, 0.6, 0.2)), (0.62, (0.7, -0.05, 0.7), 0.40, (0.2, 1, 0.1)), (0.80, (1, 0.35, 0.15), 0.44, (0.0, 1, 0)), (0.86, (-0.6, 0.9, 0.1), 0.38, (0.2, 1, 0))):
            l *= rg.uniform(0.85, 1.12); a = c(t); d = norm(v3([sg * d[0], d[1], d[2]])); b = norm(v3([sg * bend[0], bend[1], bend[2]])); w = np.interp(t, np.linspace(0, 1, 5), r) * 0.78; m = a + d * l * 0.52; s.horn('head', [a, m, a + d * l * 0.94 + b * l * 0.30], [w, w * 0.70, w * 0.05], mix(hexrgb(C0), hexrgb(C1), t * 0.5), tip=C1, sides=7, seg=7); drip.append(a + d * l * 0.3)
            if l > 0.5: d3 = norm(d + v3([sg * 0.9, 0.1, 0.5]) * (1 if rg.random() < 0.5 else -1)); s.horn('head', [m, m + d3 * l * 0.22, m + d3 * l * 0.36 + [0, l * 0.14, 0]], [w * 0.55, w * 0.38, w * 0.04], mix(hexrgb(C0), hexrgb(C1), 0.4), tip=C1, sides=6, seg=5)
        for t in np.linspace(0.12, 0.9, 9): drip.append(c(t))
    dp = np.array(drip) - [0, 0.01, 0]; s.tufts('head', dp, (0.20, 0.62), 0.019, 0x66733f, each=13, droop=0.95, spread=0.04, seed=8, light=(0, 0.9, 0.5)); s.tufts('head', dp[::2], (0.3, 0.75), 0.017, 0x3a3428, each=8, droop=0.95, spread=0.03, seed=9, light=(0, 0.9, 0.5))

fb = (H + [-0.30, -0.36, -0.25], H + [0.30, 0.30, 0.36]); hb = [(np.array([1.00, 0.55, -0.25]), np.array([1.95, 1.35, 0.55])), (np.array([-1.95, 0.55, -0.25]), np.array([-1.00, 1.35, 0.55]))]
def dens(P): p = loc(P); return np.maximum(0.75 * np.exp(-np.maximum(np.linalg.norm((p - [0, -0.04, 0.10]) / [0.23, 0.24, 0.24], axis=1) - 0.9, 0) * 5), 0.16 + 0.10 * (P[:, 1] > 2.0))
def uvscale(P, fur): p = loc(P); return np.where((np.linalg.norm((p - [0, -0.04, 0.10]) / [0.24, 0.25, 0.25], axis=1) < 1) & (fur < 0.35), 2.0, 1.0)
OPTS = dict(h=0.018, focus=[(*fb, 0.0060)] + [(*q, 0.012) for q in hb], low=13000, tex=1024, dens=dens, uvscale=uvscale, ao=0.75, qnormal=78, qcolor=82, soft=0.035, snap=0.010, uvangle='soft', ext=lambda P, fur: np.where(fur > 0.3, 0.04, 0.012), ray=0.10)
QUICK = dict(h=0.028, focus=[(*fb, 0.010)])
