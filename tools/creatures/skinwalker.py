"""Skinwalker: 2.6 m of pale starved something that goes on all fours. Human face gone wrong, needle grin from ear to ear, pin-prick pupils in
white eyes, every rib and vertebra showing, and a torn deer hide still stuck to one shoulder."""
from sculpt import *
from parts import *

SKIN = 0xc6bab0
H, HS = np.array([0, 2.44, 0.115]), 1.20; hd = lambda x, y, z: H + np.array([x, y, z])

def hide(P):
    """1 where the stolen deer hide still clings: left shoulder and down the back, with a ragged edge"""
    x, y, z = P.T; e = fbm(P, 11, 3, 71) * 1.5 + noise(P, 40, 72) * 0.35
    back = np.minimum(np.minimum((-0.045 - z) / 0.03, (y - 1.62 - 0.55 * np.abs(x - 0.05)) / 0.05), np.minimum((x + 0.035 + (2.0 - y) * 0.10) / 0.03, (2.15 - y) / 0.04)); sh = (1 - np.linalg.norm((P - [0.195, 2.05, -0.05]) / [0.115, 0.125, 0.115], axis=1)) * 5
    return smooth(-0.15, 0.25, np.maximum(back, sh) + e) * smooth(2.17, 2.13, y)

def make():
    s = Sculpt('skinwalker'); s.defaults.update(color=SKIN, k=0.045, fur=0.85, flow=(0, -1, 0))
    s.bone('hips', (0, 1.33, -0.03)); s.bone('spine', (0, 1.50, -0.045), 'hips'); s.bone('spine2', (0, 1.70, -0.055), 'spine'); s.bone('chest', (0, 1.89, -0.05), 'spine2'); s.bone('neck', (0, 2.12, -0.01), 'chest'); s.bone('head', hd(0, -0.045, -0.035), 'neck')
    s.bone('jaw', hd(0, -0.028, -0.008), 'head'); E = hd(0.0335, 0.000, 0.0610); s.bone('eye.L', E, 'head')
    s.bone('clav.L', (0.03, 2.07, 0.03), 'chest'); S = s.bone('arm.L', (0.205, 2.06, -0.04), 'clav.L'); d1 = norm(v3([0.56, -0.83, -0.03])); El = s.bone('fore.L', S + d1 * 0.61, 'arm.L'); d2 = norm(v3([0.46, -0.88, 0.12])); Wr = El + d2 * 0.61
    L = s.bone('leg.L', (0.105, 1.29, -0.02), 'hips'); K = s.bone('shin.L', (0.140, 0.690, 0.045), 'leg.L'); A = np.array([0.145, 0.105, -0.055])

    # --- trunk: a rib cage, a spine and very little else
    s.ell('chest', (0, 1.90, -0.015), (0.150, 0.200, 0.110)); s.ell('spine2', (0, 1.785, -0.018), (0.137, 0.135, 0.096), k=0.05); s.ell('chest', (0, 2.03, -0.035), (0.150, 0.085, 0.082)); s.ell('spine2', (0, 1.66, -0.058), (0.076, 0.16, 0.050)); s.ell('spine', (0, 1.51, -0.050), (0.066, 0.16, 0.046))
    s.ell('hips', (0, 1.35, -0.035), (0.106, 0.090, 0.066)); s.tube('hips', [(0.030, 1.33, -0.105), (0.095, 1.415, -0.075), (0.128, 1.385, 0.005), (0.105, 1.315, 0.045)], [0.013, 0.014, 0.014, 0.011], sym=True, k=0.04); s.ell('hips', (0.055, 1.27, -0.075), (0.052, 0.065, 0.050), sym=True)  # pelvis with sharp crests
    for i in range(9): # ribs, wrapping round and dropping towards the front
        y = 2.045 - i * 0.043; w = (0.105, 0.128, 0.142, 0.150, 0.153, 0.151, 0.145, 0.134, 0.118)[i]; d = (0.080, 0.095, 0.104, 0.109, 0.111, 0.108, 0.101, 0.090, 0.074)[i]; dr = 0.045 + 0.007 * i; pts = []
        for a in np.linspace(-80, (72, 74, 74, 72, 68, 60, 48, 32, 14)[i], 9): t = math.radians(a); pts.append((math.cos(t) * w * 0.985, y - dr * (math.sin(t) + 1) * 0.75, -0.015 + math.sin(t) * d * 1.0))
        s.tube('chest' if i < 6 else 'spine2', pts, 0.0092, sym=True, k=0.018)
    s.tube('chest', [(0, 2.055, 0.055), (0, 1.95, 0.092), (0, 1.86, 0.098)], [0.015, 0.013, 0.010], k=0.02); s.tube('clav.L', [(0.018, 2.070, 0.066), (0.085, 2.082, 0.060), (0.150, 2.092, 0.015), (0.200, 2.088, -0.025)], [0.0135, 0.0115, 0.0115, 0.013], sym=True, k=0.016)  # breastbone, collarbones
    s.tube('chest', [(0.045, 2.075, -0.105), (0.115, 2.070, -0.118), (0.190, 2.085, -0.075)], [0.010, 0.012, 0.014], sym=True, k=0.018); s.ell('chest', (0.090, 1.985, -0.112), (0.052, 0.098, 0.017), rot(8, 14, 10), sym=True, k=0.014); s.tube('chest', [(0.045, 2.065, -0.115), (0.058, 1.98, -0.133), (0.088, 1.885, -0.130)], [0.008, 0.009, 0.009], sym=True, k=0.012)  # shoulder blades
    sp = [(2.27, -0.045), (2.20, -0.062), (2.13, -0.085), (2.07, -0.105), (2.01, -0.122), (1.95, -0.131), (1.89, -0.135), (1.83, -0.134), (1.77, -0.129), (1.71, -0.122), (1.65, -0.115), (1.585, -0.108), (1.52, -0.105), (1.455, -0.108), (1.39, -0.114)]
    for y, z in sp: s.ell('neck' if y > 2.1 else 'chest' if y > 1.8 else 'spine2' if y > 1.6 else 'spine' if y > 1.42 else 'hips', (0, y, z), (0.0125, 0.0190, 0.0190), rot(-20), k=0.014)  # vertebrae
    # --- long neck with standing tendons
    s.cone('neck', (0, 2.08, -0.03), hd(0, -0.055, -0.045), 0.050, 0.043, flat=(1.0, 1.05), k=0.035); s.tube('neck', [(0.016, 2.075, 0.062), (0.034, 2.20, 0.050), hd(0.056, -0.055, -0.030)], [0.0095, 0.0110, 0.0120], sym=True, k=0.016); s.tube('neck', [(0, 2.09, 0.035), (0, 2.20, 0.050), (0, 2.31, 0.075)], [0.015, 0.018, 0.016], k=0.016)
    s.cone('neck', (0.02, 2.17, -0.05), (0.150, 2.085, -0.060), 0.030, 0.024, sym=True, k=0.04)
    # --- arms: bone, cord and big knuckly joints
    U = lambda a, b, t: mix(a, b, t)
    s.ell('arm.L', S + [0.006, 0.006, 0], (0.046, 0.050, 0.046), sym=True, k=0.03); s.cone('arm.L', S, El, 0.036, 0.026, sym=True, k=0.03); s.ell('arm.L', U(S, El, 0.42) + [0, 0, 0.012], (0.030, 0.150, 0.030), frame(d1, (0, 0, 1)), sym=True, k=0.025); s.ell('arm.L', U(S, El, 0.40) + [0, 0, -0.018], (0.027, 0.170, 0.025), frame(d1, (0, 0, 1)), sym=True, k=0.02)
    s.ell('fore.L', El, (0.036, 0.036, 0.036), sym=True, k=0.02); s.ell('fore.L', El + [0, 0.004, -0.028], (0.017, 0.022, 0.018), sym=True, k=0.014); x_ = norm(np.cross(d2, (0, 0, 1)))
    s.cone('fore.L', El + x_ * 0.012, Wr + x_ * 0.014, 0.024, 0.0145, sym=True, k=0.012); s.cone('fore.L', El - x_ * 0.012, Wr - x_ * 0.014, 0.024, 0.0145, sym=True, k=0.012); s.ell('fore.L', U(El, Wr, 0.24), (0.034, 0.130, 0.030), frame(d2, (0, 0, 1)), sym=True, k=0.025); s.ell('fore.L', Wr - d2 * 0.01, (0.030, 0.026, 0.024), sym=True, k=0.015)
    hand(s, Wr, d2, norm(v3([0.80, 0.42, 0.42])), size=0.98, finger=0.285, r=0.0118, skin=0xa89a92, claw=0x1c1512, claw_len=0.062, claw_r=0.0080, spread=9, curl=15, knuckle=1.42, back_fur=0)
    # --- legs
    s.cone('leg.L', L, K, 0.052, 0.029, sym=True, k=0.04); s.ell('leg.L', U(L, K, 0.42) + [0.010, 0.02, 0.020], (0.034, 0.21, 0.034), sym=True, k=0.03); s.ell('leg.L', U(L, K, 0.40) + [-0.006, 0, -0.026], (0.028, 0.20, 0.030), sym=True, k=0.025)
    s.ell('shin.L', K + [0, 0.004, 0.010], (0.043, 0.048, 0.042), sym=True, k=0.022); s.cone('shin.L', K, A, 0.029, 0.019, sym=True, k=0.02); s.tube('shin.L', [K + [0, -0.04, 0.026], U(K, A, 0.5) + [0, 0, 0.018], A + [0, 0.05, 0.010]], [0.012, 0.012, 0.010], sym=True, k=0.014); s.ell('shin.L', U(K, A, 0.28) + [0, 0, -0.026], (0.030, 0.130, 0.030), sym=True, k=0.025)
    foot(s, A, length=0.37, width=0.112, skin=0xb7a9a0, claw=0x1c1512, claw_len=0.022, fur=0, h=0.062); s.ell('foot.L', A + [0.028, -0.004, 0], (0.014, 0.017, 0.016), sym=True, k=0.012, color=0xb7a9a0)
    for i in range(4): s.tube('foot.L', [A + [(i - 1.5) * 0.010, -0.018, 0.045], (0.158 + (i - 1.5) * -0.021, 0.036, 0.125)], [0.006, 0.007], sym=True, k=0.010, color=0xb7a9a0)  # tendons

    # --- the face
    s.ell('head', hd(0, 0.058, -0.022), (0.077, 0.084, 0.100), k=0.03); s.ell('head', hd(0, 0.052, 0.040), (0.060, 0.050, 0.046), k=0.03)  # skull, forehead
    s.ell('head', hd(0, -0.032, 0.040), (0.052, 0.050, 0.050), k=0.025); s.ell('head', hd(0, -0.048, 0.055), (0.050, 0.030, 0.044), k=0.02); s.ell('head', hd(0.082, 0.028, 0.046), (0.020, 0.034, 0.030), sym=True, op='-', k=0.030)  # mid face, upper jaw, hollow temples
    s.tube('head', [hd(0.010, 0.036, 0.086), hd(0.036, 0.034, 0.080), hd(0.064, 0.014, 0.052)], [0.0070, 0.0085, 0.0070], sym=True, k=0.030); s.ell('head', hd(0.053, -0.026, 0.058), (0.015, 0.011, 0.026), rot(0, 32, -14), sym=True, k=0.034)  # worried brow, cheekbones
    s.ell('jaw', hd(0, -0.102, 0.036), (0.040, 0.026, 0.050), k=0.02); s.ell('jaw', hd(0, -0.121, 0.074), (0.018, 0.018, 0.016), k=0.016); s.tube('jaw', [hd(0.064, -0.030, -0.012), hd(0.055, -0.084, 0.004), hd(0.030, -0.116, 0.050), hd(0.007, -0.126, 0.076)], [0.0095, 0.0105, 0.0100, 0.0095], sym=True, k=0.014)
    s.ell('head', hd(0.074, -0.066, 0.030), (0.017, 0.022, 0.024), sym=True, op='-', k=0.020)  # sunken cheeks
    s.cone('head', hd(0, 0.020, 0.082), hd(0, -0.018, 0.093), 0.0085, 0.0095, k=0.014)  # a bridge that stops where the nose should start
    s.ell('head', hd(0.0072, -0.032, 0.100), (0.0028, 0.0125, 0.012), rot(0, 0, 14), sym=True, op='-', k=0.004); s.ell('head', hd(0, -0.028, 0.094), (0.013, 0.012, 0.007), k=0.008)
    s.ell('head', hd(0.0072, -0.032, 0.102), (0.0026, 0.0115, 0.012), rot(0, 0, 14), sym=True, op='-', k=0.003)
    s.ell('head', E + [0.001, 0.001, 0.024], (0.0245, 0.0220, 0.029), sym=True, op='-', k=0.016)  # deep sockets
    # mouth: a slit from ear to ear
    s.ell('head', hd(0, -0.0580, 0.050), (0.079, 0.0125, 0.073), rot(26), op='-', k=0.006); s.mouth = (hd(0, -0.0590, 0.050), np.array([0.085, 0.0185, 0.079]), 26)
    s.ell('jaw', hd(0, -0.0800, 0.046), (0.030, 0.0085, 0.038), rot(20), k=0.004, color=0x5a2a2c, tag='mouth')  # tongue
    lp = dict(color=0x8a6f6c, k=0.007, tag='lip'); s.tube('head', [hd(0, -0.0700, 0.0985), hd(0.026, -0.0660, 0.0900), hd(0.050, -0.0530, 0.0640), hd(0.066, -0.0365, 0.0300), hd(0.0735, -0.0220, 0.0040)], [0.0032, 0.0035, 0.0034, 0.0032, 0.0028], sym=True, **lp)
    s.tube('jaw', [hd(0, -0.0960, 0.0900), hd(0.025, -0.0920, 0.0820), hd(0.047, -0.0770, 0.0570), hd(0.063, -0.0555, 0.0260), hd(0.0725, -0.0320, 0.0010)], [0.0034, 0.0037, 0.0034, 0.0032, 0.0028], sym=True, **lp)
    lids(s, 'head', E, 0.0165, 0x6a5254, open_=0.86, thick=0.13, slant=-0.10, fwd=(0.10, 0, 1), k=0.010); s.eye('eye.L', E, 0.0165, 0xd8dcdc, sclera=0xf2eee6, pupil=0x050505, iris_r=0.21, pupil_r=0.125, look=(-0.02, 0, 1))
    s.ell('head', hd(0.081, 0.000, -0.016), (0.0075, 0.028, 0.016), rot(0, 24, -8), sym=True, k=0.007, color=0xc09a92); s.ell('head', hd(0.0875, 0.002, -0.008), (0.0045, 0.019, 0.009), rot(0, 24, -8), sym=True, op='-', k=0.005)  # shrivelled ears
    for q, r in ((0.0125, 0.0026), (0.0230, 0.0022)):  # skin stretched into folds by the grin
        s.tube('head', [hd(0.022, -0.0640 + q * 0.7, 0.0930 + q * 0.1), hd(0.047, -0.0530 + q, 0.0700), hd(0.063, -0.0370 + q * 1.1, 0.0390), hd(0.0640, -0.0260 + q, 0.0200)], [r * 0.8, r, r, r], sym=True, k=0.008)
    # teeth: two uneven rows of needles
    T, T2 = 0xb9a878, 0xf0e8d0; U_ = [hd(-0.064, -0.0370, 0.0270), hd(-0.047, -0.0560, 0.0590), hd(-0.025, -0.0690, 0.0840), hd(0, -0.0735, 0.0925), hd(0.025, -0.0690, 0.0840), hd(0.047, -0.0560, 0.0590), hd(0.064, -0.0370, 0.0270)]; D_ = [p + [0, -0.0225 + 0.0085 * (abs(p[0]) / 0.066) ** 2, -0.0060] for p in U_]
    tooth_row(s, 'head', U_, 23, 0.0235, 0.0023, T, (0, -1, 0.02), tip=T2, jitter=0.35, seed=3, big=(7, 11, 15), bigk=1.35, sides=4, taper=0.55); tooth_row(s, 'jaw', D_, 22, 0.0215, 0.0022, T, (0, 1, 0.10), tip=T2, jitter=0.35, seed=9, big=(7, 14), bigk=1.35, sides=4, taper=0.65)
    tooth_row(s, 'head', [p * [0.86, 1, 1] + [0, 0.002, -0.011] - H * [0, 0, 0] for p in U_], 18, 0.0170, 0.0022, T, (0, -1, -0.10), tip=T2, jitter=0.4, seed=13, sides=4, taper=0.5)
    s.grow(('head', 'jaw', 'eye.L', 'eye.R'), H, HS)
    # torn strips of hide trailing down the back
    rg = np.random.default_rng(12)
    for i in range(6):
        x = -0.035 + 0.027 * i + rg.uniform(-0.01, 0.01); y0 = 1.70 + 0.02 * abs(i - 3) + rg.uniform(-0.03, 0.05); l = rg.uniform(0.12, 0.26); z0 = -0.126 + 0.8 * max(0, x - 0.05); s.horn('chest' if y0 > 1.8 else 'spine2', [(x, y0, z0), (x + rg.uniform(-0.02, 0.02), y0 - l * 0.5, z0 - 0.012), (x + rg.uniform(-0.03, 0.03), y0 - l, z0 + rg.uniform(-0.02, 0.012))], [0.017, 0.013, 0.002], 0x5f4a38, tip=0x3f3028, squash=0.22, sides=6)

    scalp = lambda P: smooth(0.055, 0.10, (P - H)[:, 1] / HS) * smooth(-0.005, -0.040, (P - H)[:, 2] / HS); body = lambda P: (P[:, 1] < 2.18)
    s.bald = lambda P: np.maximum(hide(P) * body(P), 0.078 * scalp(P))
    def maw(Q): d = (Q - [0, -0.058, 0.046]) @ rot(26); return smooth(1.05, 0.92, np.linalg.norm(d / [0.074, 0.020, 0.066], axis=1))
    def disp(P, N, a):
        hi = hide(P) * body(P); Q = (P - H) / HS; far = smooth(0.10, 0.16, np.linalg.norm(Q, axis=1))
        fh = np.sin((Q[:, 1] + np.abs(Q[:, 0]) * 0.25 + 0.004 * noise(P, 40, 5)) * 560) * 0.0011 * smooth(0.045, 0.060, Q[:, 1]) * smooth(0.112, 0.090, Q[:, 1]) * smooth(0.02, 0.05, Q[:, 2]) * smooth(0.16, 0.12, np.linalg.norm(Q, axis=1)); wr = fh - np.clip(ridged(P, (50, 95, 50), 2, 9) - 0.45, 0, 1) * 0.0020 - np.clip(ridged(P, (70, 26, 70), 2, 19) - 0.55, 0, 1) * 0.0022 * far  # fine dry wrinkles, slack folds
        return wr * (1 - hi) + fbm(P, 170, 2, 11) * 0.0004 + hi * (0.0075 + 0.0045 * ridged(P, (18, 8, 18), 2, 73))
    s.disp = disp
    def paint(P, N, a, cav):
        C = a['color'].copy(); Q = (P - H) / HS; hi = (hide(P) * body(P))[:, None]; tg = a['tags']; lipm = np.clip(tg.get('lip', 0) + tg.get('mouth', 0), 0, 1)[:, None]
        b1, b2, b3 = fbm(P, 9, 3, 31)[:, None], fbm(P, 22, 3, 32)[:, None], fbm(P, 60, 3, 33)[:, None]
        sk = mix(C, hexrgb(0x8a7f8c), np.clip(b1 * 1.5 + 0.10, 0, 0.80)); sk = mix(sk, hexrgb(0xded4c2), np.clip(b2 * 1.0, 0, 0.5)); sk = mix(sk, hexrgb(0xa5766c), np.clip(-b1 * 1.1 - 0.1, 0, 0.50)) * (1 + 0.16 * b3)  # bruised, waxy and raw blotches
        vn = np.abs(noise(P + 0.012 * np.stack([noise(P, 30, 41), noise(P, 30, 42), noise(P, 30, 43)], 1), 11, 40)); vn2 = np.abs(noise(P, 24, 45)); v = np.maximum(smooth(0.055, 0.015, vn), 0.7 * smooth(0.05, 0.012, vn2)) * smooth(-0.35, 0.2, fbm(P, 6, 2, 46)); sk = mix(sk, hexrgb(0x555c7c), v[:, None] * 0.62)  # veins
        ext = np.clip(smooth(1.02, 0.80, P[:, 1]) * (np.abs(P[:, 0]) > 0.6) + smooth(0.22, 0.03, P[:, 1]), 0, 1)[:, None]; sk = mix(sk, sk * [0.50, 0.44, 0.42], ext * 0.85)  # dead dark fingers and feet
        sk = sk * (1 + np.clip(cav[:, None] * 170, -0.65, 0.22))
        ey = np.minimum(np.linalg.norm((Q - (E - H)) / [1.0, 1.0, 1.6], axis=1), np.linalg.norm((Q - (E - H) * MX) / [1.0, 1.0, 1.6], axis=1)); near = (np.linalg.norm(Q, axis=1) < 0.2)[:, None]; sk = mix(sk, hexrgb(0x4a3a40), (smooth(0.047, 0.013, ey) * 0.80)[:, None] * near)  # bruise-dark sockets
        mw = maw(Q)[:, None] * (1 - lipm) * near; sk = mix(sk, hexrgb(0x3a1214), mw); st = np.exp(-(np.abs(Q[:, 1] + 0.075) / 0.03) ** 2) * smooth(-0.1, 0.5, fbm(P, (60, 20, 60), 2, 51)); sk = mix(sk, hexrgb(0x6a4644), (st * 0.4)[:, None] * near)
        hf = mix(hexrgb(0x5c4733), hexrgb(0x9c7c5c), np.clip(0.5 + 0.5 * fbm(P, (50, 12, 50), 3, 61)[:, None] + 0.3 * b1, 0, 1)); hf = mix(hf, hexrgb(0xe6d8bc), smooth(0.45, 0.62, noise(P, 19, 62))[:, None] * 0.7); rim = hi * (1 - hi) * 4; hf = mix(hf, hexrgb(0x5f4e40), np.clip(rim, 0, 1)); return mix(sk, hf, smooth(0.25, 0.6, hi))
    s.paint = paint
    s.hair(44, (0.55, 1.35), 0.019, lambda P, N: scalp(P) * (N[:, 1] < 0.62) * (N[:, 2] < 0.35), lift=0.06, droop=1.6, seed=1, minfur=0.03, color=0x1a1513); s.hair(70, (0.06, 0.11), 0.030, lambda P, N: body(P) * 1.0, lift=0.15, droop=0.5, seed=2, minfur=0.4, light=(0, 0.3, 0))
    return s

HEAD = (np.array([-0.115, 2.27, 0.02]), np.array([0.115, 2.62, 0.26]))
def dens(P): h = lambda c, r, w: w * np.exp(-np.maximum(np.linalg.norm((P - c) / r, axis=1) - 0.9, 0) * 4); return np.max([h(hd(0, -0.04, 0.05), [0.11, 0.13, 0.11], 1.0), h(hd(0, 0.04, -0.02), [0.13, 0.13, 0.15], 0.75), 0.48 * ((np.abs(P[:, 0]) > 0.74) & (P[:, 1] < 1.10)), 0.36 * ((P[:, 1] > 1.6) & (np.abs(P[:, 0]) < 0.2)), 0.3 * (P[:, 1] < 0.09), np.full(len(P), 0.21)], 0)
hb = lambda s_: (np.array([min(0.72 * s_, 1.16 * s_), 0.62, -0.08]), np.array([max(0.72 * s_, 1.16 * s_), 1.08, 0.24]))
OPTS = dict(h=0.011, focus=[(HEAD[0], HEAD[1], 0.0024), (*hb(1), 0.0055), (*hb(-1), 0.0055), (np.array([-0.2, 1.35, -0.16]), np.array([0.2, 2.15, 0.12]), 0.0060)], low=11000, tex=1024, dens=dens, ao=0.65, soft=0.020, rough=0.6)
QUICK = dict(h=0.018, focus=[(HEAD[0], HEAD[1], 0.0038), (*hb(1), 0.009), (*hb(-1), 0.009), (np.array([-0.2, 1.35, -0.16]), np.array([0.2, 2.15, 0.12]), 0.010)])
