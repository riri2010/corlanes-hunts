"""Anatomy shared by the two-legged creatures: hands, feet, eyelids, teeth."""
from sculpt import *

def frame(d, up):
    y = norm(v3(d)); z = v3(up) - y * np.dot(y, up); z = norm(z); return np.stack([np.cross(y, z), y, z], 1)  # columns: side, along, up

def hand(s, wrist, d, palm_n, size=1.0, finger=0.12, r=0.016, spread=10, skin=None, claw=None, claw_len=0.05, claw_r=0.009, thumb=True, curl=18, knuckle=1.25, bones='fing', fingers=4, palm_fur=0.0, back_fur=0.0):
    """left hand (mirrored). d = direction from wrist to knuckles, palm_n = way the BACK of the hand faces. adds bones hand.L -> fingN.L -> fingNb.L and thumb.L"""
    claw_len *= 1.5; claw_r *= 1.08
    s.bone('hand.L', wrist, 'fore.L'); B = frame(d, palm_n); W = v3(wrist); at = lambda x, y, z: W + B @ (np.array([x, y, z]) * size); kw = dict(color=skin) if skin is not None else {}
    s.meta['handN'] = [round(float(q), 4) for q in B[:, 2]]; s.meta['handD'] = [round(float(q), 4) for q in B[:, 1]]
    pl = 0.105; w = 0.026 * (fingers - 1) / 2
    s.cone('hand.L', at(0, 0, 0), at(0, pl, 0), 0.034 * size, 0.032 * size, flat=((w + 0.022) / 0.034, 0.85), up=B[:, 2], sym=True, k=0.03 * size, fur=back_fur, **kw)
    s.ell('hand.L', at(-w * 0.9, pl * 0.45, -0.012), np.array([0.026, 0.045, 0.022]) * size, B, sym=True, k=0.02 * size, fur=palm_fur, **kw)
    for i in range(fingers):
        x = (i - (fingers - 1) / 2); sp = math.radians(-x * spread); L = finger * (1.0, 1.12, 1.06, 0.86, 0.8)[min(i, 4)] * size; c1, c2 = math.radians(curl), math.radians(curl * 2.4); n = f'{bones}{i}.L'
        dd = B @ np.array([-math.sin(sp), math.cos(sp) * math.cos(c1), -math.sin(c1)]); de = B @ np.array([-math.sin(sp), math.cos(sp) * math.cos(c2), -math.sin(c2)]); a = at(x * 0.029, pl, 0.004); b = a + dd * L * 0.52; c = b + de * L * 0.48
        s.bone(n, a, 'hand.L'); s.bone(f'{bones}{i}b.L', b, n)
        s.cone(n, a, b, r * 1.05 * size, r * 0.95 * size, sym=True, k=0.012 * size, fur=back_fur * 0.6, **kw); s.cone(f'{bones}{i}b.L', b, c, r * 0.95 * size, r * 0.78 * size, sym=True, k=0.008 * size, **kw); s.ell(n, a, np.ones(3) * r * knuckle * size, sym=True, k=0.01 * size, fur=back_fur * 0.6, **kw); s.ell(f'{bones}{i}b.L', b, np.ones(3) * r * knuckle * 0.92 * size, sym=True, k=0.006 * size, **kw)
        if claw is not None: up = B[:, 2]; s.horn(f'{bones}{i}b.L', [c - de * r * 0.4 * size + up * r * 0.35 * size, c + de * claw_len * 0.5 * size + up * r * 0.35 * size, c + de * claw_len * size - up * claw_len * 0.35 * size], [claw_r * size, claw_r * 0.8 * size, claw_r * 0.06 * size], claw, sym=True, up=up, sides=6, ridges=0.07, ridge_n=14)
    if thumb:
        a = at(-w - 0.026, pl * 0.34, -0.008); dd = B @ norm(np.array([-0.75, 0.6, -0.28])); b = a + dd * finger * 0.5 * size; de = B @ norm(np.array([-0.35, 0.85, -0.4])); c = b + de * finger * 0.45 * size; s.bone('thumb.L', a, 'hand.L')
        s.cone('thumb.L', a, b, r * 1.25 * size, r * 1.05 * size, sym=True, k=0.016 * size, **kw); s.cone('thumb.L', b, c, r * 1.05 * size, r * 0.85 * size, sym=True, k=0.008 * size, **kw)
        if claw is not None: s.horn('thumb.L', [c - de * r * 0.4 * size, c + de * claw_len * 0.9 * size], [claw_r * size, claw_r * 0.12 * size], claw, sym=True, sides=6)

def foot(s, ankle, length=0.34, width=0.13, skin=None, claw=None, claw_len=0.03, toes=5, yaw=8, fur=0.0, h=0.075):
    """left plantigrade foot under `ankle`, sole on y = 0. adds foot.L -> toe.L"""
    claw_len *= 1.7
    A = v3(ankle); s.bone('foot.L', A, 'shin.L'); R = rot(0, yaw, 0); at = lambda x, y, z: np.array([A[0], 0, A[2]]) + R @ np.array([x, y, z]); kw = dict(color=skin) if skin is not None else {}
    s.bone('toe.L', at(0, 0.03, length * 0.52), 'foot.L')
    s.ell('foot.L', at(0, h * 0.62, -length * 0.13), (width * 0.38, h * 0.62, length * 0.2), R, sym=True, k=0.03, fur=fur, **kw)
    s.cone('foot.L', A + [0, -0.02, 0.01], at(0, h * 0.55, length * 0.42), width * 0.36, width * 0.3, flat=(1.25, 0.9), up=(0, 1, 0), sym=True, k=0.05, fur=fur, **kw)
    s.ell('foot.L', at(0, h * 0.42, length * 0.45), (width * 0.52, h * 0.44, length * 0.17), R, sym=True, k=0.03, fur=fur * 0.5, **kw)
    for i in range(toes):
        x = (i - (toes - 1) / 2) / ((toes - 1) / 2) * width * 0.42; big = i == 0; r = width * (0.15 if big else 0.115 - 0.006 * i); z = length * (0.66 - 0.022 * i * (5 / toes)); a = at(-x, r * 0.95, z - 0.03); b = at(-x * 1.08, r * 0.9, z + width * 0.13)
        s.cone('toe.L', a, b, r, r * 0.92, sym=True, k=0.012, **kw)
        if claw is not None: s.horn('toe.L', [b + [0, r * 0.4, 0], b + R @ np.array([0, r * 0.5, claw_len * 0.7]), b + R @ np.array([0, -r * 0.5, claw_len * 1.3])], [r * 0.5, r * 0.4, r * 0.08], claw, sym=True, sides=6, up=(0, 1, 0))

def lids(s, bone, c, r, color, open_=0.55, thick=0.30, slant=0.0, fwd=(0, 0, 1), upper=1.0, k=0.008, sym=True):
    """two fleshy lids over an eyeball of radius r at c. open_ = gap as a share of r; slant > 0 = angry (inner corner down)"""
    c = v3(c); out = 1 if c[0] >= 0 else -1; F_ = norm(v3(fwd)); X = norm(np.cross([0, 1, 0], F_)); Y = np.cross(F_, X)
    for sg, lift in ((1, open_ * upper), (-1, open_ * 0.8)):
        pts = []
        for i in range(7):
            t = (i / 6 - 0.5) * 2; arch = lift * (1 - t * t * 0.85); x = t * 1.02; y = sg * arch + slant * t * out * (1 if sg > 0 else 0.4); z = math.sqrt(max(0.06, 1.12 - min(1.0, x * x + y * y))); pts.append(c + (X * x + Y * y + F_ * z) * r)
        s.tube(bone, pts, r * thick, sym=sym, color=color, k=k, fur=0)

def tooth_row(s, bone, pts, n, length, r, color, dirv, tip=None, big=(), bigk=1.8, sym=False, jitter=0.15, seed=3, lean=0.0, curve=0.0, sides=5, taper=0.0):
    """n teeth along the curve pts, pointing along dirv. big = indexes of fangs, taper = how much shorter the teeth at both ends are (0..1)"""
    from scipy.interpolate import CubicSpline
    hx = lambda c: hexrgb(c) if isinstance(c, int) else v3(c); enamel = hx(color if tip is None else tip); gum = hx(color) * np.array([0.46, 0.30, 0.18])  # brown at the gum, worn bright at the point
    jitter = max(jitter, 0.32); length *= 1.16; bad = np.random.default_rng(seed + 91).random(n)  # crooked, uneven, a few snapped off
    pts = np.array([v3(p) for p in pts]); C = CubicSpline(np.linspace(0, 1, len(pts)), pts, axis=0); rg = np.random.default_rng(seed)
    for i in range(n):
        p = C((i + 0.5) / n); L = length * (1 - taper * abs(2 * (i + 0.5) / n - 1) ** 3) * (bigk * 1.12 if i in big else 0.5 if bad[i] < 0.1 else 1) * rg.uniform(1 - jitter, 1 + jitter); rr = r * (1.35 if i in big else 1); d = norm(v3(dirv) + rg.normal(0, 0.11 if i not in big else 0.05, 3) + np.array([0, 0, lean])); e = p + d * L + np.array([0, 0, curve * L]); s.horn(bone, [p - d * L * 0.25, p + d * L * 0.5, e], [rr, rr * 0.74, rr * 0.06], gum, tip=np.clip(enamel * 1.1, 0, 1), sym=sym, sides=sides, seg=4)

def lidded(s, bone, c, r, color, w=0.95, h=0.42, slant=0.0, fwd=(0, 0, 1), thick=1.16, shift=0.0, k=0.012, sym=True):
    """eyelids as a skin dome over the eyeball with an almond slit cut out (finer than lids()). w, h = half size of the slit as a share of r;
    slant in degrees > 0 = angry (inner corner down); shift moves the slit up (+) or down (-)"""
    c = v3(c); F_ = norm(v3(fwd)); X = norm(np.cross([0, 1, 0], F_)); Y = np.cross(F_, X); B = np.stack([X, Y, F_], 1) @ rot(0, 0, slant)
    s.ell(bone, c, np.ones(3) * r * thick, sym=sym, color=color, k=k, fur=0); s.ell(bone, c + F_ * r * 1.0 + Y * shift * r, (r * w, r * h, r * 1.05), B, sym=sym, op='-', k=0.0035)
