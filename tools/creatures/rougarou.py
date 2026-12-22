"""Rougarou: 2.5 m swamp werewolf. Wolf head and mane on broad man-like shoulders, long clawed arms, wolf legs, dripping with bog moss."""
from sculpt import *
from parts import *

FUR, FUR_D, FUR_L, SKIN, LIP, GUM = 0x75675a, 0x453b31, 0xb3a48c, 0x3c3431, 0x2a2220, 0x8a3a38
H, HS = np.array([0, 2.205, 0.215]), 1.13; hd = lambda x, y, z: H + np.array([x, y, z])

def make():
    s = Sculpt('rougarou'); s.defaults.update(color=FUR, k=0.08, fur=0.75)
    s.bone('hips', (0, 1.22, -0.05)); s.bone('spine', (0, 1.41, -0.035), 'hips'); s.bone('spine2', (0, 1.62, -0.035), 'spine'); s.bone('chest', (0, 1.82, -0.05), 'spine2'); s.bone('neck', (0, 2.02, 0.01), 'chest'); s.bone('head', hd(0, -0.05, -0.09), 'neck')
    s.bone('jaw', hd(0, -0.062, -0.005), 'head'); E = hd(0.053, 0.021, 0.083); s.bone('eye.L', E, 'head'); s.bone('ear.L', hd(0.066, 0.095, -0.06), 'head')
    s.bone('clav.L', (0.08, 1.99, -0.02), 'chest'); S = s.bone('arm.L', (0.365, 1.955, -0.06), 'clav.L'); d1 = norm(v3([0.58, -0.81, -0.04])); El = s.bone('fore.L', S + d1 * 0.50, 'arm.L'); d2 = norm(v3([0.48, -0.86, 0.15])); Wr = El + d2 * 0.49
    L = s.bone('leg.L', (0.15, 1.18, -0.04), 'hips'); K = s.bone('shin.L', (0.205, 0.735, 0.13), 'leg.L'); A = s.bone('foot.L', (0.205, 0.345, -0.175), 'shin.L'); T = s.bone('toe.L', (0.215, 0.05, 0.03), 'foot.L')
    tail = [(0, 1.25, -0.20), (0, 1.13, -0.34), (0, 0.95, -0.44), (0, 0.75, -0.50), (0, 0.54, -0.53)]
    for i in range(4): s.bone(f'tail{i}', tail[i], f'tail{i - 1}' if i else 'hips')

    # --- trunk: broad chest, narrow hollow waist
    s.ell('hips', (0, 1.22, -0.04), (0.185, 0.16, 0.16)); s.ell('hips', (0.085, 1.16, -0.12), (0.105, 0.14, 0.12), sym=True)
    s.ell('spine', (0, 1.41, -0.015), (0.202, 0.22, 0.155), fur=0.6); s.ell('spine2', (0, 1.60, -0.01), (0.215, 0.19, 0.175), fur=0.6)
    s.ell('chest', (0, 1.80, -0.025), (0.285, 0.235, 0.225)); s.ell('chest', (0.13, 1.855, 0.115), (0.145, 0.105, 0.085), rot(0, 0, 10), sym=True, k=0.05, fur=0.65)  # rib cage, pecs
    s.ell('spine2', (0.05, 1.56, 0.115), (0.05, 0.13, 0.055), sym=True, k=0.035, fur=0.35); s.ell('chest', (0.175, 1.77, -0.09), (0.11, 0.22, 0.12), rot(0, 0, 16), sym=True, k=0.12)  # belly muscles, lats
    s.ell('chest', (0, 1.96, -0.14), (0.24, 0.15, 0.15), fur=1.0); s.cone('neck', (0.02, 2.08, 0.0), (0.29, 2.00, -0.07), 0.115, 0.115, sym=True, fur=1.0, flow=(0.6, -0.8, 0))  # hackles, traps
    s.cone('neck', (0, 1.98, -0.03), hd(0, -0.03, -0.09), 0.155, 0.118, fur=1.0, flow=(0, -1, -0.15)); s.ell('neck', hd(0, -0.18, -0.02), (0.115, 0.13, 0.10), fur=1.0, flow=(0, -1, 0.1))  # neck, throat ruff
    # --- arms: long, ropy
    s.ell('arm.L', S + [0.01, 0.0, 0.0], (0.145, 0.15, 0.145), sym=True, fur=0.95, flow=(0.5, -0.9, 0))
    s.cone('arm.L', S, El, 0.105, 0.078, sym=True); s.ell('arm.L', mix(S, El, 0.55) + [0, 0, 0.045], (0.068, 0.14, 0.062), frame(d1, (0, 0, 1)), sym=True, k=0.04); s.ell('arm.L', mix(S, El, 0.5) + [0, 0, -0.05], (0.068, 0.16, 0.066), frame(d1, (0, 0, 1)), sym=True, k=0.04)
    s.ell('fore.L', El, (0.074, 0.078, 0.08), sym=True); s.cone('fore.L', El, Wr, 0.080, 0.050, sym=True, fur=1.0); s.ell('fore.L', mix(El, Wr, 0.26) + [0.015, 0, 0.01], (0.080, 0.16, 0.082), frame(d2, (0, 0, 1)), sym=True, fur=1.0, k=0.04)
    hand(s, Wr, d2, norm(v3([0.80, 0.42, 0.42])), size=1.42, finger=0.135, r=0.0150, skin=SKIN, claw=0x2a2119, claw_len=0.070, claw_r=0.0125, back_fur=0.28, spread=9, curl=22, knuckle=1.35)
    # --- wolf legs: big thigh, knee forward, high hock, long foot on its toes
    s.cone('leg.L', L, K, 0.140, 0.082, sym=True); s.ell('leg.L', mix(L, K, 0.38) + [0.025, 0, 0.045], (0.100, 0.21, 0.105), rot(-18), sym=True, k=0.05); s.ell('leg.L', mix(L, K, 0.42) + [0.0, 0.01, -0.075], (0.092, 0.21, 0.095), rot(-22), sym=True, k=0.05)
    s.ell('shin.L', K + [0, 0, 0.008], (0.070, 0.080, 0.072), sym=True, k=0.05); s.cone('shin.L', K, A, 0.074, 0.040, sym=True, k=0.05); s.ell('shin.L', mix(K, A, 0.28) + [0.0, -0.01, -0.04], (0.064, 0.15, 0.066), rot(37), sym=True, k=0.045)
    s.ell('foot.L', A + [0, 0.012, -0.012], (0.042, 0.050, 0.046), sym=True, k=0.03, fur=0.6); s.cone('foot.L', A, T + [0, 0.035, -0.02], 0.042, 0.044, flat=(1.1, 0.9), sym=True, k=0.03, fur=0.55)
    s.ell('toe.L', T + [0, 0.012, 0.0], (0.076, 0.056, 0.078), sym=True, k=0.03, fur=0.4)
    for i in range(4):
        x = (i - 1.5) * 0.042; z = 0.085 + 0.022 * (i in (1, 2)); a = T + [x * 0.8, 0.018, 0.02]; b = T + [x * 1.15, -0.016, z]; s.cone('toe.L', a, b, 0.030, 0.031, sym=True, k=0.014, fur=0.25, color=0x50463c)
        s.horn('toe.L', [b + [0, 0.012, 0.014], b + [x * 0.12, 0.008, 0.048], b + [x * 0.2, -0.030, 0.080]], [0.0115, 0.0095, 0.0015], 0x2a2119, tip=0x5a4a38, sym=True, sides=6, up=(0, 1, 0))
    # --- tail
    for i in range(4): s.cone(f'tail{i}', tail[i], tail[i + 1], (0.055, 0.075, 0.085, 0.075)[i], (0.075, 0.085, 0.075, 0.02)[i], fur=1.0, k=0.05)

    # --- wolf head
    sh = dict(fur=0.22, flow=(0, 0.25, -1), k=0.03); back = dict(flow=(0, 0.15, -1))
    s.ell('head', hd(0, 0.030, -0.055), (0.100, 0.090, 0.120), k=0.05, fur=0.6, **back); s.ell('head', hd(0, 0.052, 0.022), (0.066, 0.046, 0.070), k=0.04, fur=0.4, **back)  # skull, forehead
    s.ell('head', hd(0.080, -0.028, 0.012), (0.044, 0.052, 0.078), sym=True, k=0.04, fur=0.45, flow=(0.45, -0.25, -1)); s.ell('head', hd(0.112, -0.060, -0.055), (0.050, 0.095, 0.060), sym=True, k=0.05, fur=1.0, flow=(0.6, -0.7, -0.6))  # cheekbones, ruffs
    s.cone('head', hd(0, -0.004, 0.070), hd(0, -0.036, 0.258), 0.064, 0.043, flat=(1.0, 0.92), up=(0, 1, 0), **sh); s.ell('head', hd(0.034, -0.050, 0.200), (0.026, 0.028, 0.080), rot(0, -5), sym=True, **sh)  # muzzle, whisker pads
    s.ell('head', hd(0.025, -0.054, 0.264), (0.023, 0.023, 0.031), sym=True, **{**sh, 'k': 0.02, 'fur': 0.2})
    s.tube('head', [hd(0.020, 0.030, 0.108), hd(0.052, 0.054, 0.097), hd(0.094, 0.058, 0.048)], [0.017, 0.020, 0.014], sym=True, k=0.022, fur=0.30, color=0x5a4e42, **back)  # angry brow
    # mouth: carved, then lined with gums, tongue and black lips
    s.ell('jaw', hd(0, -0.112, 0.040), (0.066, 0.050, 0.075), k=0.04, fur=0.6, flow=(0, -0.6, -1)); s.cone('jaw', hd(0, -0.118, 0.070), hd(0, -0.147, 0.222), 0.046, 0.027, flat=(1.05, 0.72), up=(0, 1, 0), k=0.03, fur=0.25, flow=(0, -0.3, -1)); s.ell('jaw', hd(0, -0.147, 0.232), (0.030, 0.021, 0.030), k=0.02, fur=0.15, flow=(0, -0.3, -1))
    s.ell('head', hd(0, -0.098, 0.180), (0.060, 0.026, 0.150), rot(9), op='-', k=0.010); s.mouth = (hd(0, -0.092, 0.175), np.array([0.066, 0.032, 0.156]), 9)
    s.ell('head', hd(0, -0.066, 0.165), (0.036, 0.018, 0.110), rot(7), k=0.008, color=GUM, fur=0, tag='mouth'); s.ell('jaw', hd(0, -0.128, 0.165), (0.032, 0.014, 0.090), rot(9), k=0.008, color=GUM, fur=0, tag='mouth')
    s.tube('jaw', [hd(0, -0.114, 0.05), hd(0, -0.115, 0.12), hd(0, -0.121, 0.185), hd(0, -0.131, 0.225)], [0.016, 0.018, 0.016, 0.009], k=0.006, color=0xa85550, fur=0, tag='mouth')
    lp = dict(color=LIP, fur=0, tag='lip')
    s.tube('head', [hd(0, -0.074, 0.284), hd(0.026, -0.073, 0.268), hd(0.045, -0.056, 0.205), hd(0.055, -0.060, 0.135), hd(0.066, -0.092, 0.066)], [0.0085, 0.0095, 0.0090, 0.0090, 0.0090], sym=True, k=0.010, **lp)
    s.tube('jaw', [hd(0, -0.140, 0.256), hd(0.022, -0.137, 0.244), hd(0.037, -0.127, 0.180), hd(0.050, -0.114, 0.115), hd(0.063, -0.100, 0.066)], [0.0085, 0.0085, 0.0085, 0.0085, 0.0090], sym=True, k=0.010, **lp)
    # nose
    s.ell('head', hd(0, -0.022, 0.290), (0.0215, 0.0185, 0.021), k=0.007, color=0x171313, fur=0, tag='nose'); s.ell('head', hd(0.0145, -0.029, 0.289), (0.0125, 0.0130, 0.018), sym=True, k=0.007, color=0x171313, fur=0, tag='nose')
    s.ell('head', hd(0.0105, -0.028, 0.308), (0.0062, 0.0065, 0.012), sym=True, op='-', k=0.005); s.ell('head', hd(0.0205, -0.033, 0.301), (0.008, 0.0030, 0.012), rot(0, 40, -28), sym=True, op='-', k=0.004); s.ell('head', hd(0, -0.046, 0.312), (0.0020, 0.018, 0.010), op='-', k=0.004)
    # eyes
    s.ell('head', E + [0.004, 0.0, 0.018], (0.030, 0.021, 0.026), rot(0, 18, 14), sym=True, op='-', k=0.012)
    lids(s, 'head', E, 0.0225, 0x241c18, open_=0.64, thick=0.24, slant=0.40, fwd=(0.30, 0, 1)); s.eye('eye.L', E, 0.0225, 0xf59312, sclera=0x2a1808, iris_r=0.86, pupil_r=0.24, look=(0.12, 0, 1))
    # ears: tall leaves, hollow in front, one of them torn
    ea, eb = hd(0.066, 0.070, -0.055), hd(0.116, 0.225, -0.080); face = norm(v3([0.34, 0.1, 1])); s.cone('ear.L', ea, eb, 0.062, 0.013, flat=(1.0, 0.36), up=face, sym=True, k=0.03, fur=0.38); s.cone('ear.L', mix(ea, eb, 0.05) + face * 0.026, mix(ea, eb, 0.92) + face * 0.013, 0.043, 0.006, flat=(1.0, 0.50), up=face, sym=True, op='-', k=0.008)
    s.ell('ear.L', mix(ea, eb, 0.60) + [0.047, 0, 0], (0.017, 0.012, 0.05), rot(0, 0, 25), op='-', k=0.004); s.ell('ear.R', mix(ea, eb, 0.86) * MX + [-0.026, 0.004, 0], (0.016, 0.013, 0.05), op='-', k=0.004)
    # teeth
    I, I2 = 0xd8c99c, 0xf0e6c4
    tooth_row(s, 'head', [hd(-0.018, -0.079, 0.272), hd(0, -0.080, 0.281), hd(0.018, -0.079, 0.272)], 6, 0.012, 0.0045, I, (0, -1, 0.1), tip=I2); tooth_row(s, 'jaw', [hd(-0.015, -0.133, 0.247), hd(0, -0.134, 0.253), hd(0.015, -0.133, 0.247)], 6, 0.015, 0.0044, I, (0, 1, 0.1), tip=I2, seed=4)
    s.horn('head', [hd(0.027, -0.066, 0.258), hd(0.031, -0.092, 0.266), hd(0.029, -0.124, 0.258)], [0.0095, 0.0078, 0.0010], I, tip=I2, sym=True); s.horn('jaw', [hd(0.021, -0.132, 0.232), hd(0.026, -0.108, 0.243), hd(0.026, -0.084, 0.240)], [0.0085, 0.0068, 0.0010], I, tip=I2, sym=True)
    tooth_row(s, 'head', [hd(0.034, -0.066, 0.238), hd(0.044, -0.058, 0.185), hd(0.052, -0.074, 0.100)], 7, 0.019, 0.0068, I, (0.05, -1, 0), tip=I2, big=(4,), bigk=1.35, sym=True, seed=6); tooth_row(s, 'jaw', [hd(0.028, -0.130, 0.212), hd(0.036, -0.124, 0.165), hd(0.047, -0.112, 0.100)], 6, 0.016, 0.0062, I, (0.05, 1, 0), tip=I2, big=(3,), bigk=1.35, sym=True, seed=8)

    s.grow(('head', 'jaw', 'eye.L', 'eye.R', 'ear.L', 'ear.R'), H, HS)

    def maw(Q): w = np.interp(Q[:, 2], [0.0, 0.066, 0.27], [0.066, 0.060, 0.030]); return smooth(w + 0.003, w - 0.006, np.abs(Q[:, 0])) * smooth(0.040, 0.026, np.abs(Q[:, 1] + 0.098)) * smooth(-0.02, 0.01, Q[:, 2]) * smooth(0.28, 0.265, Q[:, 2])
    s.bald = lambda P: 1 - maw((P - H) / HS)
    def disp(P, N, a):
        f = a['fur']; Q = (P - H) / HS; clump = ridged(P, (24, 5, 24), 3, 1) * 0.013 + fbm(P, (60, 14, 60), 2, 5) * 0.006
        mz = smooth(0.105, 0.14, Q[:, 2]) * smooth(0.275, 0.24, Q[:, 2]) * smooth(-0.075, -0.045, Q[:, 1]); wr = np.sin((Q[:, 2] + np.abs(Q[:, 0]) * 0.75 + fbm(P, 30, 2, 3) * 0.006) * 330) * 0.0024 * mz  # snarl wrinkles over the nose
        return clump * smooth(0.25, 0.7, f) + wr + fbm(P, 110, 2, 11) * 0.0009 * (1 - smooth(0.2, 0.5, f))
    s.disp = disp
    def paint(P, N, a, cav):
        C = a['color'].copy(); Q = (P - H) / HS; y = P[:, 1]; f = smooth(0.05, 0.2, a['fur'])[:, None]; st = fbm(P, (60, 8, 60), 3, 21)[:, None]; big = fbm(P, 3.2, 3, 22)[:, None]
        fur = mix(hexrgb(FUR_D), hexrgb(FUR_L), np.clip(0.42 + 0.46 * st + 0.32 * big + 0.12 * N[:, 1:2], 0, 1))
        hd_ = np.exp(-np.maximum(np.linalg.norm(Q / [0.17, 0.2, 0.3], axis=1) - 0.8, 0) * 4); mask = hd_ * smooth(0.03, 0.075, Q[:, 1]) * smooth(0.11, 0.05, np.abs(Q[:, 0])); fur = mix(fur, hexrgb(0x3a3029), (mask * 0.45)[:, None])  # dark forehead, pale cheeks and muzzle sides
        fur = mix(fur, hexrgb(0xb8aa94), (hd_ * smooth(0.02, -0.03, Q[:, 1]) * smooth(0.02, 0.05, np.abs(Q[:, 0])) * 0.45)[:, None])
        low = smooth(1.25, 0.25, y)[:, None]; fur = mix(fur, hexrgb(0x5a6034), low * np.clip(0.55 + big * 0.9 + st * 0.3, 0, 1) * 0.75); fur = mix(fur, hexrgb(0x2c2a1c), smooth(0.42, 0.08, y)[:, None] * 0.6)  # swamp water stain, muddy feet
        weed = smooth(0.50, 0.66, noise(P, 78, 40))[:, None] * smooth(-0.05, 0.4, fbm(P, 4, 2, 44))[:, None] * smooth(1.8, 0.8, y)[:, None] * smooth(0.75, 0.55, np.abs(P[:, 0]))[:, None]; fur = mix(fur, hexrgb(0x8fae3c), weed * 0.85)  # duckweed
        m = maw(Q)[:, None] * (1 - np.clip(a['tags'].get('lip', 0) + a['tags'].get('mouth', 0), 0, 1))[:, None]; C = mix(C, hexrgb(0x6a2a2a), m); f = f * (1 - m); sk = C * (1 + 0.28 * fbm(P, 45, 3, 31)[:, None]) * (1 + np.clip(cav[:, None] * 90, -0.6, 0.7)); return mix(sk, fur, f)
    s.paint = paint
    # mane, hackles, elbows, backs of the legs, tail, then hanging moss
    off = lambda P: (P[:, 1] < 2.30) * smooth(0.10, 0.17, np.linalg.norm((P - hd(0, -0.03, 0.12)) / [1.0, 1.1, 1.5], axis=1))
    s.hair(430, (0.14, 0.28), 0.060, lambda P, N: smooth(1.72, 2.05, P[:, 1]) * off(P) * (np.abs(P[:, 0]) < 0.42) + 0.10 * (P[:, 1] > 1.1) * (np.abs(P[:, 0]) < 0.4), lift=0.32, droop=0.55, seed=1, light=(0, 0.4, 0.35)); s.hair(120, (0.14, 0.26), 0.05, lambda P, N: (P[:, 1] > 1.80) * (P[:, 1] < 2.12) * (P[:, 2] > 0.06) * (np.abs(P[:, 0]) < 0.22), lift=0.25, droop=0.7, seed=9, light=(0, 0.7, 1.0), bright=1.25)
    s.hair(170, (0.14, 0.26), 0.05, lambda P, N: (np.abs(P[:, 0]) > 0.40) * (P[:, 1] < 1.95) * (P[:, 1] > 1.18) * 1.0, lift=0.32, droop=0.8, seed=2); s.hair(150, (0.10, 0.20), 0.05, lambda P, N: (P[:, 1] < 1.2) * (P[:, 1] > 0.35) * (np.abs(P[:, 0]) > 0.06) * (0.3 + (N[:, 2] < 0.1)), lift=0.28, droop=0.6, seed=3)
    s.hair(150, (0.14, 0.24), 0.055, lambda P, N: (P[:, 2] < -0.22) * (P[:, 1] < 1.25) * (np.abs(P[:, 0]) < 0.12) * 1.0, lift=0.45, droop=0.35, seed=4); s.hair(70, (0.05, 0.10), 0.024, lambda P, N: (P[:, 1] > 2.12) * (np.linalg.norm(P - H, axis=1) < 0.2) * off(P), lift=0.40, droop=0.3, seed=5)
    s.hair(110, (0.30, 0.70), 0.042, lambda P, N: (P[:, 1] > 1.78) * (P[:, 1] < 2.1) * (np.abs(P[:, 0]) > 0.12) * (0.4 + (N[:, 1] > 0.2)) + 0.5 * (np.abs(P[:, 0]) > 0.5) * (P[:, 1] > 1.2), lift=0.12, droop=1.6, seed=6, minfur=0.5, light=(0, 0.6, 0), color=0x9aa576)
    return s

HEAD = (np.array([-0.17, 2.01, 0.10]), np.array([0.17, 2.52, 0.60]))
def dens(P): h = np.exp(-np.maximum(np.linalg.norm((P - hd(0, -0.03, 0.14)) / [0.13, 0.15, 0.20], axis=1) - 0.85, 0) * 3); ha = 0.7 * ((P[:, 1] < 1.22) & (np.abs(P[:, 0]) > 0.62)); return np.maximum(np.maximum(h, ha), 0.12)
OPTS = dict(h=0.012, focus=[(HEAD[0], HEAD[1], 0.0030), (np.array([0.75, 0.80, -0.1]), np.array([1.2, 1.2, 0.3]), 0.007), (np.array([-1.2, 0.80, -0.1]), np.array([-0.75, 1.2, 0.3]), 0.007)], low=10500, tex=1024, dens=dens, ao=0.6)
QUICK = dict(h=0.02, focus=[(HEAD[0], HEAD[1], 0.0050)])
