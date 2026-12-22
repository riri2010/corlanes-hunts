"""Old Gnash: a sixty-foot sea serpent. Sculpted straight along -Z; the game hangs it on a chain of 25 free bones (seg0 at the skull .. seg24 at the tail)."""
from sculpt import *
from parts import tooth_row

SKIN, SKIN_L, BELLY, FIN = 0x3d6f6c, 0x6b9a86, 0xb9c4a0, 0x8a3b34
N, SP, NECK = 24, 1.25, 7
def radius(i): return (0.62 + (1.05 - 0.62) * i / (NECK - 1)) if i < NECK else max(0.16, 1.5 * (1 - ((i - NECK) / (N - NECK + 0.8)) ** 1.7))

def make():
    s = Sculpt('seamonster'); s.defaults.update(color=SKIN, k=0.35, fur=0); Z = lambda i: -i * SP
    for i in range(N + 1): s.bone(f'seg{i}', (0, 0, Z(i)))
    s.bone('head', (0, 0, 0.15)); s.bone('jaw', (0, -0.22, 0.25), 'head'); E = np.array([0.50, 0.40, 0.98]); s.bone('eye.L', E, 'head')
    # body: overlapping links, deeper than wide, with a paler belly
    for i in range(N):
        a, b = radius(i), radius(i + 1); s.cone(f'seg{i}', (0, 0, Z(i)), (0, 0, Z(i) - SP * 0.98), a, b, flat=(0.86, 1.06), up=(0, 1, 0), k=0.3)
    for i in range(2, N, 1): # ridge of the back
        r = radius(i); s.ell(f'seg{i}', (0, r * 0.98, Z(i) - 0.2), (r * 0.16, r * 0.30, SP * 0.55), k=0.25)
    for i in (4, 9): # two pairs of flippers
        r = radius(i); L = 1.5 if i == 9 else 1.15; s.cone(f'seg{i}', (r * 0.6, -r * 0.35, Z(i)), (r * 0.6 + L * 0.8, -r * 0.35 - L * 0.45, Z(i) - L * 0.75), 0.30, 0.09, flat=(1.5, 0.35), up=(0.3, 1, 0), sym=True, k=0.2, color=FIN)
    z = Z(N); s.cone(f'seg{N}', (0, 0, z + 0.3), (0, 0.95, z - 1.7), 0.22, 0.10, flat=(0.4, 1.9), up=(0, 1, 1), k=0.2, color=FIN); s.cone(f'seg{N}', (0, 0, z + 0.3), (0, -0.75, z - 1.3), 0.20, 0.08, flat=(0.4, 1.7), up=(0, 1, -1), k=0.2, color=FIN)  # tail fluke
    # head: long crocodile-dragon skull
    s.ell('head', (0, 0.10, 0.25), (0.62, 0.58, 0.80), k=0.3); s.ell('head', (0, 0.12, 1.15), (0.44, 0.33, 0.80), k=0.25); s.ell('head', (0, 0.09, 1.95), (0.33, 0.24, 0.55), k=0.2); s.ell('head', (0.17, 0.24, 2.28), (0.13, 0.10, 0.17), sym=True, k=0.10)  # skull, snout, nostril bumps
    s.tube('head', [(0.50, 0.62, 0.45), (0.50, 0.66, 0.95), (0.33, 0.47, 1.45), (0.18, 0.36, 2.0)], [0.15, 0.17, 0.11, 0.06], sym=True, k=0.10, color=0x31595a)  # brow ridges running down the snout
    s.ell('head', (0.52, -0.02, 0.30), (0.24, 0.36, 0.45), sym=True, k=0.2)  # jaw muscle
    s.ell('jaw', (0, -0.36, 1.05), (0.42, 0.17, 1.10), k=0.12, color=BELLY); s.ell('jaw', (0, -0.33, 1.95), (0.27, 0.13, 0.42), k=0.12, color=BELLY); s.ell('jaw', (0, -0.46, 0.45), (0.45, 0.24, 0.6), k=0.2, color=BELLY)
    s.ell('head', (0, -0.165, 1.45), (0.36, 0.085, 1.05), op='-', k=0.05); s.ell('jaw', (0, -0.225, 1.2), (0.15, 0.045, 0.85), k=0.04, color=0xa85a58)  # mouth, tongue
    s.tube('head', [(0.10, -0.08, 2.46), (0.31, -0.09, 2.1), (0.40, -0.08, 1.5), (0.46, -0.06, 0.95)], [0.06, 0.06, 0.055, 0.05], sym=True, k=0.05, color=0x4d5a50); s.tube('jaw', [(0.08, -0.26, 2.36), (0.27, -0.25, 2.05), (0.38, -0.25, 1.5), (0.44, -0.24, 0.95)], [0.05, 0.05, 0.05, 0.05], sym=True, k=0.05, color=0x5f6a58)
    s.ell('head', (0.17, 0.27, 2.42), (0.055, 0.045, 0.08), sym=True, op='-', k=0.03); s.ell('head', (0.56, 0.40, 1.02), (0.15, 0.13, 0.17), rot(0, 25, 0), sym=True, op='-', k=0.05)
    s.mouth = (np.array([0, -0.170, 1.35]), np.array([0.44, 0.10, 1.15]), 0)
    s.eye('eye.L', E, 0.135, 0xffc23a, sclera=0x5a3208, iris_r=0.95, pupil_r=0.55, slit=0.16, look=norm(v3([0.72, 0.12, 0.68])))
    for up, y, o in ((1, 0.115, 0.0), (-1, -0.115, 0.0)): s.tube('head', [E + [-0.06, y * 0.75, 0.15], E + [0.075, y * 1.15, 0.05], E + [0.07, y * 0.8, -0.13]], [0.035, 0.045, 0.035], sym=True, k=0.03, color=0x31595a)  # lids
    # teeth, horns, spines, cheek frills
    T = 0xe6dcb8; tooth_row(s, 'head', [(-0.40, -0.10, 1.0), (-0.36, -0.12, 1.6), (-0.22, -0.12, 2.25), (0, -0.12, 2.42), (0.22, -0.12, 2.25), (0.36, -0.12, 1.6), (0.40, -0.10, 1.0)], 24, 0.17, 0.045, T, (0, -1, 0), big=(8, 10, 13, 15), bigk=1.9, tip=0xfff8e0, curve=-0.15, jitter=0.3); tooth_row(s, 'jaw', [(-0.38, -0.23, 1.05), (-0.33, -0.23, 1.6), (-0.19, -0.24, 2.18), (0, -0.24, 2.32), (0.19, -0.24, 2.18), (0.33, -0.23, 1.6), (0.38, -0.23, 1.05)], 22, 0.15, 0.042, T, (0, 1, 0), big=(7, 9, 12, 14), bigk=1.8, tip=0xfff8e0, curve=-0.15, jitter=0.3, seed=8)
    s.horn('head', [(0.42, 0.55, 0.15), (0.72, 0.95, -0.35), (0.85, 1.05, -1.15)], [0.13, 0.10, 0.015], 0x8f846a, tip=0xd9ceb0, sym=True, sides=8, ridges=0.10, ridge_n=10, seg=14); s.horn('head', [(0.58, 0.10, -0.1), (0.95, 0.18, -0.5), (1.05, 0.16, -1.0)], [0.08, 0.06, 0.01], 0x8f846a, tip=0xd9ceb0, sym=True, sides=6, seg=6)
    fr, frd = hexrgb(FIN), hexrgb(0x3a1a1c)
    def fan(bone, root, tips, sym=False): # webbed fin: spines with a scalloped membrane between them
        root = [v3(q) for q in root]; tips = [v3(q) for q in tips]; V, F_, C = [], [], []
        for i in range(len(root) - 1):
            m = mix(mix(tips[i], tips[i + 1], 0.5), mix(root[i], root[i + 1], 0.5), 0.28); k = len(V); V += [root[i], root[i + 1], tips[i + 1], m, tips[i]]; C += [frd, frd, fr * 1.25, fr, fr * 1.25]; F_ += [[k, k + 1, k + 3], [k + 1, k + 2, k + 3], [k, k + 3, k + 4]]
        n = len(V); V = np.array(V); F_ = np.array(F_); s.mesh(bone, np.r_[V, V], np.r_[F_, F_[:, ::-1] + n], np.r_[C, C], sym=sym)
        for q, t in zip(root, tips): s.horn(bone, [q, mix(q, t, 0.55), t], [0.035, 0.025, 0.006], 0x5a2a28, tip=0xc8a080, sym=sym, sides=5, seg=3)
    fan('head', [(0.55, 0.42, -0.05), (0.62, 0.2, -0.15), (0.62, -0.05, -0.2), (0.55, -0.3, -0.15)], [(1.05, 1.0, -0.75), (1.45, 0.45, -0.85), (1.42, -0.2, -0.8), (1.0, -0.7, -0.6)], sym=True)
    for i in range(1, N - 1): # sail along the back
        r = radius(i); h = 0.75 * math.sin(min(1, i / 5) * 1.57) * (1 - 0.45 * i / N) + 0.12 * math.sin(i * 2.3); y = r * 1.12; fan(f'seg{i}', [(0, y, Z(i) + 0.55), (0, y + 0.05, Z(i) + 0.12), (0, y, Z(i) - 0.4), (0, y - 0.02, Z(i) - 0.68)], [(0, y + h * 0.75, Z(i) + 0.05), (0, y + h, Z(i) - 0.45), (0, y + h * 0.85, Z(i) - 0.95), (0, y + h * 0.45, Z(i) - 1.05)])
    rg = np.random.default_rng(4)
    for i in range(46): # barnacles
        b = int(rg.integers(3, 18)); a = rg.uniform(-0.2, 3.3); r = radius(b); c = np.array([math.cos(a) * r * 0.86, math.sin(a) * r * 1.03, Z(b) + rg.uniform(-0.5, 0.5)]); q = rg.uniform(0.04, 0.09); s.horn(f'seg{b}', [c * [0.97, 0.97, 1], c * [1 + q / r, 1 + q / r, 1]], [q, q * 0.55], 0xb8b09a, tip=0x4a463c, sides=6, seg=2)

    def disp(P, N_, a):
        body = smooth(0.5, -0.6, P[:, 2]); ang = np.arctan2(P[:, 1], P[:, 0]); u = P[:, 2] * 5.5; v = ang * 7; row = np.floor(u); c = np.abs(((v + 0.5 * (row % 2)) % 1) - 0.5) * 2; d = u - row; scale = np.maximum(0, 1 - np.sqrt(c * c * 0.9 + (d - 0.35) ** 2 * 1.4)); bel = smooth(-0.35, -0.8, N_[:, 1]) * smooth(1.9, 0.5, P[:, 2])
        plates = np.abs(np.sin(P[:, 2] * 8.0)) ** 0.5
        cr = np.clip(ridged(P, 6.5, 3, 5) - 0.2, 0, 1); return body * (1 - bel) * scale * 0.05 + bel * (plates - 0.6) * 0.055 + (1 - body) * (-cr * 0.020 + fbm(P, 22, 2, 3) * 0.006) + fbm(P, 1.6, 3, 2) * 0.05 * body
    s.disp = disp
    def paint(P, N_, a, cav):
        C = a['color'].copy(); big = fbm(P, 0.9, 4, 7)[:, None]; sm = fbm(P, 7, 3, 9)[:, None]; bel = smooth(-0.25, -0.75, N_[:, 1])[:, None]; top = smooth(0.2, 0.9, N_[:, 1])[:, None]; fin = np.clip((C[:, :1] - C[:, 1:2]) * 4, 0, 1)
        C = mix(C, hexrgb(SKIN_L), np.clip(0.30 + 0.9 * big + 0.35 * sm, 0, 0.8) * (1 - fin)); C = mix(C, hexrgb(0x1d3c42), top * np.clip(0.45 + big, 0, 0.85) * (1 - fin)); C = mix(C, hexrgb(BELLY), bel * 0.85 * (1 - fin)); st = np.clip(np.sin(P[:, 2:3] * 2.4 + big * 3) * 2 - 0.9, 0, 1) * (1 - bel) * (1 - fin); C = mix(C, hexrgb(0x18343a), st * 0.6)
        mouth = (1 - smooth(0.85, 1.05, np.linalg.norm((P - [0, -0.165, 1.35]) / [0.35, 0.13, 1.08], axis=1)))[:, None]; C = mix(C, C * [1.0, 0.35, 0.35] * 0.6, mouth); return C * (1 + np.clip(cav[:, None] * 9, -0.55, 0.6)) * (1 + 0.12 * sm)
    s.paint = paint
    return s

def dens(P): return np.clip(np.where(P[:, 2] > -0.3, 0.8, 0.6), 0, 1)
OPTS = dict(h=0.055, focus=[(np.array([-0.7, -0.6, 0.2]), np.array([0.7, 0.8, 2.6]), 0.017)], low=21000, tex=1536, dens=dens, soft=0.18, weight_smooth=2, rough=0.42)
QUICK = dict(h=0.09, focus=[(np.array([-0.7, -0.6, 0.2]), np.array([0.7, 0.8, 2.6]), 0.026)])
