"""Wendigo: 3.7 m of famine. Grey skin shrink-wrapped over ribs, spine and hips, arms that nearly reach the ground, and a weathered deer skull for a head."""
from sculpt import *
from parts import *

SKIN, SKIN_D, FUR, BONE, BONE_D = 0x9d978c, 0x5d5750, 0x51473d, 0xdccfb0, 0x8a7350
Q = 1.22; H = np.array([0, 3.46, 0.24]); RH = rot(24)          # skull: its own frame, z along the snout, tipped nose-down
hd = lambda x, y, z: H + RH @ (np.array([x, y, z]) * Q)
loc = lambda P: ((P - H) @ RH) / Q                             # world -> skull frame

def make():
    s = Sculpt('wendigo'); s.defaults.update(color=SKIN, k=0.05, fur=0.0)
    s.bone('hips', (0, 1.86, -0.03)); s.bone('spine', (0, 2.06, -0.04), 'hips'); s.bone('spine2', (0, 2.34, -0.06), 'spine'); s.bone('chest', (0, 2.66, -0.07), 'spine2'); s.bone('neck', (0, 3.04, -0.02), 'chest'); s.bone('head', (0, 3.36, 0.14), 'neck')
    s.bone('jaw', hd(0, -0.020, -0.030), 'head'); E = hd(0.066, 0.008, 0.060); s.bone('eye.L', E, 'head')
    s.bone('clav.L', (0.06, 2.98, 0.02), 'chest'); S = s.bone('arm.L', (0.345, 2.97, -0.05), 'clav.L'); d1 = norm(v3([0.56, -0.83, -0.03])); El = s.bone('fore.L', S + d1 * 0.80, 'arm.L'); d2 = norm(v3([0.44, -0.89, 0.12])); Wr = El + d2 * 0.82
    L = s.bone('leg.L', (0.165, 1.80, -0.01), 'hips'); K = s.bone('shin.L', (0.215, 1.10, 0.15), 'leg.L'); A = np.array([0.230, 0.47, -0.19])
    fr = lambda d: frame(d, (0, 0, 1))

    # --- trunk: a rib cage in a skin bag, almost no waist, flaring hip bones
    s.ell('chest', (0, 2.70, -0.045), (0.215, 0.30, 0.165)); s.ell('spine2', (0, 2.46, -0.037), (0.203, 0.24, 0.155)); s.ell('spine', (0, 2.12, -0.075), (0.092, 0.26, 0.072), k=0.10); s.ell('hips', (0, 1.91, -0.030), (0.170, 0.110, 0.100), k=0.07)
    s.ell('spine2', (0, 2.16, 0.055), (0.095, 0.13, 0.05), op='-', k=0.07)  # the hollow belly
    a_ = lambda y: np.interp(y, [2.08, 2.20, 2.30, 2.45, 2.62, 2.80, 2.95, 3.02], [0.090, 0.140, 0.180, 0.205, 0.222, 0.205, 0.150, 0.110])
    for i in range(8): # ribs: from the spine, round the side, down to the breastbone
        y0 = 2.985 - i * 0.072; drop = 0.05 + 0.022 * i; end = 0.16 if i < 6 else 0.16 + 0.28 * (i - 5); pts = []
        for t in np.linspace(0, 1, 9): an = math.pi * (0.95 - t * (0.95 - end)); y = y0 - drop * 2.0 * t ** 1.1 + 0.055 * max(0, t - 0.72) * 3; rx = a_(y) + 0.003; pts.append((rx * math.sin(an), y, -0.045 + (rx * 0.76 + 0.008) * math.cos(an)))
        s.tube('chest' if i < 5 else 'spine2', pts, [0.0125] * 8 + [0.009], sym=True, k=0.030, flow=(0, -1, 0))
    s.tube('chest', [(0, 2.97, 0.075), (0, 2.80, 0.112), (0, 2.60, 0.122), (0, 2.52, 0.112)], [0.017, 0.022, 0.018, 0.008], k=0.03)  # breastbone
    s.tube(('chest', 'clav.L', 'clav.L'), [(0.025, 2.965, 0.085), (0.13, 2.985, 0.105), (0.24, 3.02, 0.055), (0.335, 3.015, -0.03)], [0.018, 0.016, 0.017, 0.020], sym=True, k=0.022)  # collar bones
    s.ell('chest', (0.150, 2.80, -0.205), (0.075, 0.135, 0.028), rot(-6, -22, 14), sym=True, k=0.03); s.tube('chest', [(0.075, 2.90, -0.225), (0.20, 2.955, -0.195), (0.315, 3.00, -0.09)], [0.013, 0.017, 0.022], sym=True, k=0.03)  # shoulder blades
    for i in range(17): # the knobs of the spine
        y = 3.06 - i * 0.072; z = np.interp(y, [1.88, 2.06, 2.34, 2.66, 2.90, 3.08], [-0.150, -0.145, -0.185, -0.222, -0.205, -0.120]); b = 'chest' if y > 2.55 else 'spine2' if y > 2.25 else 'spine' if y > 2.0 else 'hips'; s.ell(b, (0, y, z), (0.017, 0.024, 0.024), rot(18), k=0.022)
    s.tube('hips', [(0.035, 1.94, -0.125), (0.100, 2.005, -0.098), (0.155, 1.995, -0.020), (0.156, 1.940, 0.045), (0.110, 1.875, 0.070)], [0.022, 0.022, 0.024, 0.022, 0.016], sym=True, k=0.05); s.ell('hips', (0, 1.80, -0.01), (0.115, 0.085, 0.085), k=0.05)  # pelvis
    s.ell('hips', (0.075, 1.80, -0.095), (0.075, 0.10, 0.065), sym=True, k=0.05)
    # neck: long, corded
    s.cone('neck', (0, 2.98, -0.04), (0, 3.38, 0.105), 0.085, 0.062, k=0.06); s.tube('neck', [(0.045, 2.98, 0.085), (0.05, 3.14, 0.085), (0.052, 3.34, 0.13)], [0.014, 0.019, 0.013], sym=True, k=0.02); s.tube('neck', [(0, 3.00, 0.045), (0, 3.18, 0.095), (0, 3.33, 0.155)], [0.020, 0.024, 0.020], k=0.025)
    s.cone('chest', (0.03, 3.05, -0.08), (0.29, 3.01, -0.075), 0.072, 0.052, sym=True, k=0.06)
    # --- arms: bone, tendon and skin
    s.ell('arm.L', S + [0.0, 0.0, 0.0], (0.068, 0.070, 0.070), sym=True); s.cone('arm.L', S, El, 0.050, 0.037, sym=True); s.ell('arm.L', mix(S, El, 0.40) + [0, 0, 0.018], (0.040, 0.17, 0.038), fr(d1), sym=True, k=0.03); s.ell('arm.L', mix(S, El, 0.52) + [0, 0, -0.024], (0.036, 0.18, 0.034), fr(d1), sym=True, k=0.03)
    s.ell('fore.L', El, (0.050, 0.056, 0.054), sym=True, k=0.03); s.ell('fore.L', El + [0.005, 0.01, -0.045], (0.024, 0.036, 0.026), sym=True, k=0.02)
    s.cone('fore.L', El, Wr, 0.043, 0.028, sym=True); s.ell('fore.L', mix(El, Wr, 0.24), (0.052, 0.17, 0.046), fr(d2), sym=True, k=0.03); B = fr(d2); s.tube('fore.L', [mix(El, Wr, 0.15) + B @ [0.026, 0, 0.012], mix(El, Wr, 0.6) + B @ [0.019, 0, 0.010], Wr + B @ [0.014, 0, 0.006]], [0.013, 0.013, 0.014], sym=True, k=0.012); s.tube('fore.L', [mix(El, Wr, 0.2) + B @ [-0.028, 0, 0.0], mix(El, Wr, 0.6) + B @ [-0.020, 0, 0.0], Wr + B @ [-0.016, 0, 0.0]], [0.013, 0.012, 0.013], sym=True, k=0.012)
    pn = norm(v3([0.80, 0.42, 0.42])); hand(s, Wr, d2, pn, size=1.75, finger=0.215, r=0.0115, skin=SKIN_D, claw=0x17130f, claw_len=0.085, claw_r=0.0098, spread=9, curl=16, knuckle=1.5); B = frame(d2, pn)
    for i in range(4): x = (i - 1.5) * 0.029; s.tube('hand.L', [Wr + B @ np.array([x * 0.45, 0.03, 0.026]) * 1.75, Wr + B @ np.array([x, 0.105, 0.020]) * 1.75], [0.008, 0.010], sym=True, k=0.010, color=SKIN_D)  # tendons on the back of the hand
    # --- legs: a starved stag's, bent the wrong way, on long clawed toes
    s.ell('leg.L', L + [0.020, 0.02, -0.02], (0.082, 0.10, 0.098), sym=True, k=0.06); s.cone('leg.L', L, K, 0.074, 0.048, sym=True); s.ell('leg.L', mix(L, K, 0.36) + [0.008, 0, 0.026], (0.062, 0.25, 0.066), fr(K - L), sym=True, k=0.04); s.ell('leg.L', mix(L, K, 0.36) + [0, 0, -0.055], (0.050, 0.25, 0.058), fr(K - L), sym=True, k=0.04)
    s.ell('shin.L', K + [0, 0, 0.012], (0.058, 0.070, 0.062), sym=True, k=0.03); s.cone('shin.L', K, A, 0.046, 0.030, sym=True); s.ell('shin.L', mix(K, A, 0.26) + [0, 0, -0.030], (0.044, 0.18, 0.052), fr(A - K), sym=True, k=0.03); s.tube('shin.L', [K + [0, -0.05, 0.045], mix(K, A, 0.5) + [0, 0, 0.030], A + [0, 0.05, 0.028]], [0.016, 0.014, 0.012], sym=True, k=0.02); s.tube('shin.L', [mix(K, A, 0.45) + [0, 0, -0.060], A + [0, 0.05, -0.060]], [0.013, 0.014], sym=True, k=0.022)
    s.bone('foot.L', A, 'shin.L'); Tb = s.bone('toe.L', (0.240, 0.060, 0.045), 'foot.L'); D_ = dict(color=SKIN_D); s.ell('foot.L', A + [0, 0.022, -0.045], (0.027, 0.045, 0.036), sym=True, k=0.03); s.ell('foot.L', A, (0.040, 0.050, 0.048), sym=True, k=0.03); s.cone('foot.L', A, Tb, 0.034, 0.036, sym=True, k=0.03, **D_); s.tube('foot.L', [A + [0, -0.03, -0.045], mix(A, Tb, 0.6) + [0, 0, -0.034]], [0.014, 0.012], sym=True, k=0.02, **D_)
    s.ell('toe.L', Tb + [0, -0.015, 0.005], (0.056, 0.040, 0.060), sym=True, k=0.03, **D_)
    for i, (yw, ln) in enumerate(((-26, 0.17), (-4, 0.215), (18, 0.205), (42, 0.155))):
        dd = rot(0, yw, 0) @ np.array([0, 0, 1.0]); a0 = Tb + dd * 0.035 + [0, -0.012, 0]; a1 = a0 + dd * ln * 0.45 + [0, 0.012, 0]; a2 = a0 + dd * ln; a2[1] = 0.021; s.cone('toe.L', a0, a1, 0.024, 0.0195, sym=True, k=0.014, **D_); s.cone('toe.L', a1, a2, 0.0195, 0.0165, sym=True, k=0.008, **D_); s.ell('toe.L', a1, np.ones(3) * 0.0235, sym=True, k=0.008, **D_)
        s.horn('toe.L', [a2 + [0, 0.008, 0], a2 + dd * 0.045 + [0, 0.014, 0], a2 + dd * 0.092 + [0, -0.018, 0]], [0.0125, 0.0100, 0.001], 0x17130f, tip=0x4a4036, sym=True, sides=6, up=(0, 1, 0), seg=5)

    # --- pelt: what is left of its fur hangs round the neck, shoulders, back and hips
    P_ = dict(color=FUR); s.ell('neck', (0, 3.14, -0.045), (0.155, 0.17, 0.115), rot(18), k=0.07, fur=1.0, flow=(0, -1, -0.1), **P_); s.ell('neck', (0, 3.31, 0.035), (0.105, 0.13, 0.085), rot(22), k=0.06, fur=0.9, flow=(0, -1, -0.2), **P_)
    s.ell('chest', (0.185, 3.03, -0.085), (0.165, 0.080, 0.110), rot(0, 0, -12), sym=True, k=0.06, fur=1.0, flow=(0.5, -0.9, -0.1), **P_); s.ell('chest', (0, 2.93, -0.165), (0.20, 0.17, 0.075), k=0.05, fur=0.95, flow=(0, -1, -0.1), **P_); s.ell('arm.L', S + d1 * 0.03 + [0.008, 0.012, 0], (0.090, 0.085, 0.088), sym=True, k=0.05, fur=0.9, flow=(0.5, -0.9, 0), **P_)
    s.ell('hips', (0, 1.90, -0.055), (0.180, 0.050, 0.115), k=0.04, fur=0.8, **P_); s.ell('hips', (0, 1.795, 0.0), (0.140, 0.10, 0.115), k=0.05, fur=0.9, **P_)
    s.ell('leg.L', L + [0.030, -0.02, -0.025], (0.098, 0.150, 0.112), sym=True, k=0.05, fur=0.95, **P_); s.ell('leg.L', mix(L, K, 0.30) + [0.030, 0, -0.050], (0.060, 0.16, 0.070), fr(K - L), sym=True, k=0.05, fur=0.6, **P_); s.ell('arm.L', mix(S, El, 0.20) + [0.012, 0.006, -0.006], (0.052, 0.13, 0.052), fr(d1), sym=True, k=0.04, fur=0.55, flow=(0.4, -0.9, 0), **P_)

    # --- the skull. all sizes in skull units (Q metres), z runs along the snout
    b = dict(color=BONE, fur=0.0, flow=(0, 0, 1), tag='skull'); e = lambda bone, c, r, R=None, k=0.02, sym=False, op='+', **kw: s.ell(bone, hd(*c), np.array(r) * Q, RH if R is None else RH @ R, sym=sym, op=op, k=k * Q, **{**b, **kw}); tb = lambda bone, pts, rr, k=0.012, sym=False, op='+', **kw: s.tube(bone, [hd(*p) for p in pts], [x * Q for x in rr], sym=sym, op=op, k=k * Q, **{**b, **kw})
    e('head', (0, 0.026, -0.060), (0.076, 0.070, 0.092)); e('head', (0, 0.040, 0.035), (0.070, 0.046, 0.085), k=0.03); e('head', (0, 0.072, -0.015), (0.050, 0.030, 0.06), k=0.03)  # brain case, forehead
    s.cone('head', hd(0, 0.012, 0.085), hd(0, -0.018, 0.285), 0.050 * Q, 0.030 * Q, flat=(1.0, 0.95), up=RH[:, 1], k=0.03 * Q, **b); s.cone('head', hd(0, -0.018, 0.285), hd(0, -0.032, 0.385), 0.029 * Q, 0.017 * Q, flat=(1.15, 0.62), up=RH[:, 1], k=0.012 * Q, **b)  # muzzle, front plate
    tb('head', [(0.017, 0.052, 0.090), (0.0165, 0.036, 0.190), (0.013, 0.014, 0.300), (0.008, 0.004, 0.335)], [0.013, 0.0125, 0.009, 0.004], k=0.010, sym=True)  # nasal bones
    tb('head', [(0.036, -0.030, 0.090), (0.037, -0.036, 0.180), (0.028, -0.038, 0.270), (0.022, -0.040, 0.330)], [0.017, 0.015, 0.012, 0.009], k=0.014, sym=True)  # tooth-bearing ridge
    e('head', (0.0, -0.004, 0.350), (0.0165, 0.0200, 0.052), rot(14), k=0.006, op='-'); e('head', (0.012, -0.012, 0.318), (0.0105, 0.0150, 0.045), rot(12, 6), k=0.005, op='-', sym=True)  # the nose hole
    e('head', (0.052, 0.012, 0.128), (0.011, 0.014, 0.030), rot(0, -16, 0), k=0.010, op='-', sym=True)  # tear pit in front of the eye
    fw = norm(v3([0.62, 0.10, 0.78])); X_ = norm(np.cross([0, 1, 0], fw)); Y_ = np.cross(fw, X_); c0 = v3([0.072, 0.014, 0.060])  # sockets look outward and forward
    ring = [c0 + (X_ * math.cos(t) * 0.041 + Y_ * math.sin(t) * 0.036) + fw * 0.002 for t in np.linspace(0, 2 * math.pi, 13)]; tb('head', ring, [0.0085] * 13, k=0.012, sym=True); tb('head', [(0.028, 0.036, 0.122), (0.058, 0.050, 0.104), (0.092, 0.060, 0.062), (0.108, 0.044, 0.026)], [0.010, 0.0150, 0.0150, 0.010], k=0.016, sym=True)  # rim and a heavy brow bone
    tb('head', [(0.066, -0.022, 0.105), (0.094, -0.022, 0.050), (0.098, -0.010, -0.010), (0.076, 0.000, -0.055)], [0.013, 0.0105, 0.009, 0.012], k=0.014, sym=True)  # cheek arch
    e('head', c0 + fw * 0.012, (0.0345, 0.0290, 0.060), np.stack([X_, Y_, fw], 1) @ rot(0, 0, 14), k=0.007, op='-', sym=True); e('head', c0 - fw * 0.02, (0.036, 0.033, 0.035), k=0.008, op='-', sym=True)
    V_ = dict(color=0x0d0a08, tag='void'); e('head', (0, 0.012, 0.020), (0.043, 0.034, 0.055), k=0.004, **V_); e('head', (0, -0.012, 0.30), (0.011, 0.012, 0.05), k=0.003, **V_); e('head', (0.060, 0.008, 0.008), (0.044, 0.040, 0.030), k=0.004, sym=True, **V_); e('head', (0, -0.040, 0.030), (0.040, 0.026, 0.085), k=0.01, **V_); e('neck', (0, -0.055, -0.050), (0.058, 0.070, 0.062), k=0.02, **V_)  # darkness inside
    tb('head', [(0.046, 0.082, -0.040), (0.062, 0.112, -0.052)], [0.021, 0.022], k=0.016, sym=True); e('head', (0, 0.012, -0.145), (0.050, 0.030, 0.018), k=0.02)  # antler stumps, back of the skull
    # lower jaw: two thin blades that meet at the front
    tb('jaw', [(0.074, 0.010, -0.040), (0.070, -0.050, -0.028), (0.064, -0.100, 0.000), (0.050, -0.112, 0.080), (0.034, -0.110, 0.180), (0.018, -0.102, 0.280), (0.010, -0.098, 0.345)], [0.010, 0.014, 0.018, 0.0165, 0.0135, 0.012, 0.0105], k=0.012, sym=True); tb('jaw', [(0.071, -0.030, -0.036), (0.062, -0.075, 0.018)], [0.014, 0.020], k=0.02, sym=True)
    s.mouth = (hd(0, -0.066, 0.17), np.array([0.085, 0.030, 0.21]) * Q, 24)
    T, T2 = 0xb39a68, 0xe9dfc2; R3 = lambda v: RH @ v3(v)
    for sg in (1, -1): # cheek teeth, then a gap, then the wrong ones: fangs
        tooth_row(s, 'head', [hd(sg * 0.040, -0.046, 0.095), hd(sg * 0.040, -0.050, 0.170), hd(sg * 0.031, -0.050, 0.250)], 8, 0.020 * Q, 0.0072 * Q, T, R3((0, -1, 0.05)), tip=T2, seed=3 + sg); tooth_row(s, 'jaw', [hd(sg * 0.049, -0.097, 0.085), hd(sg * 0.036, -0.096, 0.170), hd(sg * 0.026, -0.092, 0.240)], 8, 0.020 * Q, 0.0070 * Q, T, R3((0, 1, 0.05)), tip=T2, seed=5 + sg)
        s.horn('head', [hd(sg * 0.027, -0.036, 0.292), hd(sg * 0.031, -0.076, 0.306), hd(sg * 0.030, -0.120, 0.290)], np.array([0.0095, 0.0080, 0.0008]) * Q, T, tip=T2, sides=7, seg=6); s.horn('jaw', [hd(sg * 0.017, -0.094, 0.318), hd(sg * 0.024, -0.062, 0.336), hd(sg * 0.024, -0.028, 0.330)], np.array([0.0080, 0.0065, 0.0008]) * Q, T, tip=T2, sides=6, seg=5)
    tooth_row(s, 'jaw', [hd(-0.014, -0.092, 0.345), hd(0, -0.090, 0.356), hd(0.014, -0.092, 0.345)], 5, 0.030 * Q, 0.0050 * Q, T, R3((0, 0.75, 0.6)), tip=T2, seed=9); tooth_row(s, 'head', [hd(-0.016, -0.038, 0.360), hd(0, -0.038, 0.392), hd(0.016, -0.038, 0.360)], 6, 0.024 * Q, 0.0048 * Q, T, R3((0, -1, 0.15)), tip=T2, seed=11)
    s.eye('eye.L', E, 0.0110 * Q, 0xff5a14, sclera=0x5a1404, pupil=0xffd890, iris_r=0.95, pupil_r=0.40, look=(0.25, 0, 1))
    antlers(s)

    def disp(P, N, a):
        f = a['fur']; p = loc(P); sk = np.clip(a['tags']['skull'] * 1.3 - 0.15, 0, 1); clump = ridged(P, (30, 7, 30), 3, 1) * 0.013 + fbm(P, (70, 16, 70), 2, 5) * 0.006
        skin = -np.clip(ridged(P, (22, 48, 22), 2, 9) - 0.40, 0, 1) * 0.0040 + fbm(P, 90, 2, 11) * 0.0012 + np.clip(ridged(P, (14, 5, 14), 2, 14) - 0.55, 0, 1) * 0.006  # wrinkles, veins and tendons
        bone = -crack(p) * 0.0035 + fbm(P, 55, 3, 17) * 0.0016 - np.clip(fbm(P, 38, 2, 19) - 0.35, 0, 1) * 0.004 + np.sin(p[:, 2] * 260 + noise(P, 12, 2) * 3) * 0.0002
        return clump * smooth(0.1, 0.6, f) + mix(skin, bone, sk) * (1 - smooth(0.05, 0.4, f))
    s.disp = disp
    def paint(P, N, a, cav):
        C = a['color'].copy(); f = smooth(0.15, 0.5, a['fur'])[:, None]; p = loc(P); sk = np.clip((a['tags']['skull'] + a['tags']['void']) * 1.3 - 0.15, 0, 1)[:, None]; void = smooth(0.2, 0.7, a['tags']['void'])[:, None]; st = fbm(P, (70, 9, 70), 3, 21)[:, None]; big = fbm(P, 3.4, 3, 22)[:, None]
        fur = mix(np.array([0.25, 0.215, 0.18]), np.array([0.62, 0.55, 0.46]), np.clip(0.42 + 0.5 * st + 0.35 * big, 0, 1))
        skin = C * (1 + 0.22 * fbm(P, 30, 3, 31)[:, None]) * (1 + np.clip(cav[:, None] * 75, -0.6, 0.28)); skin = mix(skin, np.array([0.33, 0.30, 0.33]), np.clip(fbm(P, 6, 3, 33)[:, None] * 0.9, 0, 0.55)); skin = mix(skin, np.array([0.50, 0.33, 0.29]), np.clip(fbm(P, 9, 3, 35)[:, None] - 0.35, 0, 0.25))  # bruised and frost-bitten
        dark = np.clip(smooth(1.55, 0.95, P[:, 1]) * (np.abs(P[:, 0]) > 0.7) + smooth(0.55, 0.05, P[:, 1]), 0, 1)[:, None]; skin = skin * (1 - 0.55 * dark); maw = np.exp(-(np.linalg.norm((p - [0, -0.13, -0.02]) / [0.085, 0.13, 0.12], axis=1)) ** 4)[:, None]; skin = mix(skin, np.array([0.07, 0.045, 0.04]), 0.92 * maw)
        age = np.clip(0.30 + 0.75 * fbm(P, 11, 4, 41)[:, None] + 0.5 * smooth(0.02, -0.14, p[:, 2:3]) + 0.35 * smooth(0.02, -0.06, p[:, 1:2]), 0, 1); bn = mix(hexrgb(0xf0e6cc), hexrgb(BONE_D), age); ring_ = np.exp(-(np.linalg.norm((np.c_[np.abs(p[:, 0]), p[:, 1:]] - [0.070, 0.010, 0.060]) / [0.060, 0.058, 0.070], axis=1)) ** 4)[:, None]; gum = np.exp(-((p[:, 1] + 0.05) / 0.016) ** 2)[:, None] * (p[:, 2:3] > 0.05); bn = mix(bn, hexrgb(0x5a4226), np.clip(0.55 * ring_ + 0.55 * gum + 0.5 * np.clip(fbm(P, 20, 3, 47)[:, None], 0, 1), 0, 0.75)); bn = bn * (1 + np.clip(cav[:, None] * 110, -0.65, 0.3)) * (1 - 0.75 * crack(p)[:, None])
        bn = mix(bn, np.array([0.33, 0.36, 0.20]), np.clip(fbm(P, 14, 3, 43)[:, None] * 1.5 - 0.1, 0, 0.7) * smooth(0.05, 0.10, p[:, 1:2]) * smooth(0.06, -0.02, p[:, 2:3]))  # moss round the antlers
        q = np.c_[np.abs(p[:, 0]), p[:, 1:]]; hole = np.maximum(np.exp(-((np.linalg.norm((q - [0.068, 0.012, 0.050]) / [0.040, 0.038, 0.050], axis=1)) ** 4)), np.exp(-(np.linalg.norm((q - [0.004, -0.004, 0.325]) / [0.021, 0.021, 0.055], axis=1)) ** 4)); bn = mix(bn, np.array([0.035, 0.025, 0.02]), np.maximum(smooth(0.25, 0.75, hole)[:, None], void))
        return mix(mix(skin, bn, sk), fur, f * (1 - sk))
    s.paint = paint
    # ragged mane and pelt
    s.hair(420, (0.16, 0.40), 0.062, lambda P, N: (P[:, 1] > 2.6) * 1.0, lift=0.28, droop=0.75, seed=1, minfur=0.3, light=(0, 0.4, 0)); s.hair(230, (0.20, 0.46), 0.058, lambda P, N: (P[:, 1] < 2.1) * 1.0, lift=0.10, droop=0.9, seed=2, minfur=0.3, light=(0, 0.4, 0))
    return s

def crack(p):
    """fine dark cracks and the seam down the middle of the skull"""
    c = np.exp(-(np.abs(noise(p, 24, 51)) / 0.045) ** 2) * smooth(0.1, 0.5, noise(p, 9, 53)); seam = np.exp(-((p[:, 0] + 0.0022 * np.sin(p[:, 2] * 520)) / 0.0016) ** 2) * (p[:, 1] > 0.0) * smooth(0.30, 0.25, p[:, 2]); return np.clip(c + 0.8 * seam, 0, 1)
def skull(P):
    """1 on the bare skull, 0 on the body"""
    p = loc(P); return smooth(-0.165, -0.135, p[:, 2]) * smooth(-0.30, -0.22, p[:, 1] - 0.6 * np.minimum(p[:, 2] + 0.02, 0)) * smooth(0.20, 0.14, np.abs(p[:, 0]))

def antlers(s):
    """two different beams with tines, one of them broken off, hung with moss and rags of old velvet"""
    C0, C1 = 0x6b533a, 0xe0d2ae; rg = np.random.default_rng(4); drip = []
    def beam(sg, pts, r, tines):
        P = [hd(sg * 0.055, 0.105, -0.050)] + [H + np.array([sg * x, y, z]) for x, y, z in pts]; s.horn('head', P, r, C0, tip=C1, sides=8, seg=16, ridges=0.05, ridge_n=9); from scipy.interpolate import CubicSpline; c = CubicSpline(np.linspace(0, 1, len(P)), np.array(P), axis=0); rr = lambda t: np.interp(t, np.linspace(0, 1, len(r)), r)
        for t, d, l, bend, snap in tines:
            a = c(t); d = norm(v3([sg * d[0], d[1], d[2]])); b = norm(v3([sg * bend[0], bend[1], bend[2]])); w = rr(t) * 0.80; s.horn('head', [a, a + d * l * 0.5, a + d * l * 0.92 + b * l * 0.30], [w, w * 0.72, w * (0.5 if snap else 0.06)], mix(hexrgb(C0), hexrgb(C1), t * 0.6), tip=C1 if not snap else 0xb8a47a, sides=6, seg=6); drip.append(a + d * l * rg.uniform(0.1, 0.4))
        for t in (0.25, 0.42, 0.55, 0.7, 0.84): drip.append(c(t))
        s.ball('head', P[0] + [0, 0.012, 0], (0.044, 0.018, 0.044), 0x5a452f, seg=(9, 5))
    beam(1, [(0.21, 0.30, -0.16), (0.44, 0.46, -0.20), (0.62, 0.70, -0.10), (0.60, 0.98, 0.06)], [0.036, 0.032, 0.028, 0.021, 0.004], [(0.10, (0.25, 0.45, 1), 0.30, (0, 1, 0.2), 0), (0.34, (0.15, 1, 0.35), 0.40, (-0.6, 0.4, 0.4), 0), (0.55, (0.1, 1, 0.1), 0.42, (-0.7, 0.5, 0.3), 0), (0.70, (1, 0.45, 0.1), 0.26, (0.2, 1, 0), 0), (0.84, (-0.8, 0.8, 0.3), 0.24, (0, 1, 0), 0)])
    beam(-1, [(0.24, 0.27, -0.14), (0.47, 0.36, -0.12), (0.70, 0.52, 0.02), (0.76, 0.76, 0.16)], [0.036, 0.033, 0.029, 0.022, 0.005], [(0.10, (0.35, 0.35, 1), 0.26, (0.2, 1, 0), 0), (0.30, (0.05, 1, 0.15), 0.20, (0, 1, 0), 1), (0.48, (0.0, 1, -0.1), 0.50, (-0.6, 0.6, 0.4), 0), (0.66, (0.3, 1, -0.2), 0.36, (-0.5, 0.7, 0.2), 0), (0.80, (1, 0.25, 0.2), 0.24, (0.1, 1, 0), 0)])
    dp = np.array(drip) + [0, 0.02, 0]; s.tufts('head', dp, (0.10, 0.44), 0.020, 0x9a9c7c, each=8, droop=0.9, spread=0.026, seed=8, light=(0, 0.9, 0.5)); s.tufts('head', dp[::3], (0.2, 0.5), 0.020, 0x8a705a, each=4, droop=0.9, spread=0.02, seed=9, light=(0, 0.9, 0.5))

fb = (hd(-0.13, -0.08, -0.12), hd(0.13, 0.08, 0.40)); fb = (np.minimum(*fb) - [0, 0.14, 0.05], np.maximum(*fb) + [0, 0.05, 0.05])
def dens(P):
    p = loc(P); h = 0.72 * np.exp(-np.maximum(np.linalg.norm((p - [0, -0.02, 0.12]) / [0.14, 0.14, 0.28], axis=1) - 0.9, 0) * 5); ha = 0.45 * ((P[:, 1] < 1.62) & (np.abs(P[:, 0]) > 0.9)); return np.maximum(np.maximum(h, ha), 0.12 + 0.10 * ((P[:, 1] > 2.2) & (P[:, 2] > 0)))
def uvscale(P, fur): return np.where((fur < 0.35) & (skull(P) > 0.5) & (P[:, 1] > 3.0), 2.4, 1.0)
hb = (np.array([1.02, 0.95, -0.05]), np.array([1.65, 1.68, 0.50])); OPTS = dict(h=0.011, focus=[(*fb, 0.0034), (*hb, 0.006), (np.array([-1.65, 0.95, -0.05]), np.array([-1.02, 1.68, 0.50]), 0.006)], low=10900, tex=1024, dens=dens, uvscale=uvscale, ao=0.7, qnormal=76, qcolor=80, soft=0.022, snap=0.006, uvangle='soft', ext=lambda P, fur: np.where(fur > 0.3, 0.025, 0.007), ray=0.06)
QUICK = dict(h=0.018, focus=[(*fb, 0.0065), (*hb, 0.010)])
