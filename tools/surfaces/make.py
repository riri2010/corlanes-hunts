"""Paints the building and road surfaces in assets/textures: python3 tools/surfaces/make.py [name...]
Every picture tiles, and (roads aside) averages 0.5 grey in linear light, so one picture serves every paint colour:
the game multiplies it by the colour * 2 (see surf() in src/world/buildings.js). *_n are the matching normal maps."""
import sys, os
import numpy as np
from PIL import Image
OUT = os.path.join(os.path.dirname(__file__), '../../assets/textures')

def noise(h, w, fy, fx, seed, power=1.0):
    """Tiling noise with features about 1/fy by 1/fx of the picture; roughly -1..1."""
    r = np.random.default_rng(seed); f = np.fft.fft2(r.standard_normal((h, w)))
    ky, kx = np.fft.fftfreq(h) * h, np.fft.fftfreq(w) * w
    k = np.sqrt((ky[:, None] / fy) ** 2 + (kx[None, :] / fx) ** 2)
    n = np.fft.ifft2(f * np.exp(-(k ** 2) * 0.5) if power == 1.0 else f / (1 + k ** 2) ** power).real
    return n / (n.std() * 2.2 + 1e-9)
def grid(h, w): return np.meshgrid(np.arange(h) + 0.5, np.arange(w) + 0.5, indexing='ij')
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def tint(v, warm): return np.stack([v * (1 + 0.05 * warm), v, v * (1 - 0.09 * warm)], -1)
def save(name, lin, height=None, strength=1.0, level=True, q=84):
    if level: lin = lin * (0.5 / lin.mean(axis=(0, 1)))
    lin = np.clip(lin, 0, 1); s = np.where(lin <= 0.0031308, lin * 12.92, 1.055 * np.power(np.maximum(lin, 1e-6), 1 / 2.4) - 0.055)
    Image.fromarray((s * 255 + 0.5).astype(np.uint8)).save(f'{OUT}/{name}.webp', quality=q, method=6)
    if height is not None:
        dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * strength; dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * strength
        n = np.stack([-dx, dy, np.ones_like(dx)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
        Image.fromarray(((n * 0.5 + 0.5) * 255 + 0.5).astype(np.uint8)).save(f'{OUT}/{name}_n.webp', quality=88, method=6)
    print(name, [os.path.getsize(f'{OUT}/{name}{e}.webp') // 1024 for e in (['', '_n'] if height is not None else [''])], 'KB')

def grain(h, w, seed, along_v=True, coarse=1.0):
    """Wood: long fibres plus the wavy growth rings. Runs down the picture (or across it)."""
    a, b = (h, w) if along_v else (w, h)
    fib = noise(a, b, 3, 170, seed) * 0.5 + noise(a, b, 6, 80, seed + 1) * 0.5
    wob = noise(a, b, 2.2, 7, seed + 2); _, x = grid(a, b)
    ring = np.sin((x / b * 9 * coarse + wob * 1.3) * 2 * np.pi)
    g = fib * 0.75 + np.sign(ring) * np.abs(ring) ** 0.6 * 0.35
    return g if along_v else g.T

def boards(n, seed, S=512, cuts=1, knots=16):
    """n floor boards side by side, running down the picture. Returns (light, height, warmth)."""
    r = np.random.default_rng(seed); y, x = grid(S, S); bw = S / n; i = (x // bw).astype(int) % n; fx = x % bw
    g = grain(S, S, seed); g = np.take_along_axis(g, ((y.astype(int) + r.integers(0, S, n)[i]) % S), 0)
    seam = np.zeros((S, S)); part = i * 1.0
    if cuts:
        for b in range(n):
            cs = np.sort(r.integers(0, S, cuts)); m = i == b
            for c in cs: d = np.abs((y - c + S / 2) % S - S / 2); seam = np.maximum(seam, np.where(m, smooth(2.0, 0.6, d), 0))
    edge = np.minimum(fx, bw - fx); gap = np.maximum(smooth(2.2, 0.7, edge), seam)
    tone = r.uniform(-1, 1, n)[i]; warm = r.uniform(-1, 1, n)[i]
    k = np.zeros((S, S))
    for _ in range(knots):
        b = r.integers(0, n); cx = (b + r.uniform(0.25, 0.75)) * bw; cy = r.uniform(0, S); rad = r.uniform(2.5, 5.5)
        dy = (y - cy + S / 2) % S - S / 2; d = np.sqrt(((x - cx) / rad) ** 2 + (dy / (rad * 1.7)) ** 2)
        k = np.maximum(k, np.where(i == b, np.exp(-d ** 2 * 0.9) + 0.35 * np.exp(-(d - 2) ** 2 * 3), 0))
    light = (0.5 + tone * 0.075 + g * 0.085) * (1 - 0.6 * np.clip(k, 0, 1)) * (1 - 0.82 * gap)
    height = g * 0.35 - gap * 3.2 + smooth(0, 5, edge) * 0.9 - k * 0.5
    return light, height, warm + g * 0.5

def planks(): l, h, w = boards(9, 3); save('planks', tint(l, w * 0.8), h, 0.55)
def wood(): # one clean piece of timber: posts, shelves, counters
    g = grain(512, 512, 21, coarse=1.4); b = noise(512, 512, 2, 5, 25); l = 0.5 + g * 0.1 + b * 0.05; save('wood', tint(l, g * 0.6 + b), g, 0.32)
def siding(): # lap siding: each board leans out over the one below
    S, n = 512, 10; r = np.random.default_rng(5); y, x = grid(S, S); bh = S / n; i = (y // bh).astype(int); f = (y % bh) / bh
    g = grain(S, S, 31, False, 0.8); g = np.take_along_axis(g, (x.astype(int) + r.integers(0, S, n)[i]) % S, 1)
    shadow = smooth(0.17, 0.0, f); lip = smooth(0.93, 0.98, f); joint = np.zeros((S, S))
    for b in range(n): c = r.integers(0, S); joint = np.maximum(joint, np.where((i == b), smooth(1.8, 0.5, np.abs((x - c + S / 2) % S - S / 2)), 0))
    wear = noise(S, S, 3, 4, 36); l = (0.52 + r.uniform(-1, 1, n)[i] * 0.045 + g * 0.05 + wear * 0.035) * (1 - 0.68 * shadow) * (1 + 0.12 * lip) * (1 - 0.6 * joint)
    save('siding', tint(l, g * 0.4 + r.uniform(-1, 1, n)[i] * 0.5), f * 7 * (1 - smooth(0.96, 1, f)) + g * 0.18 - joint * 2, 0.5)
def battens(): # barn boards with a strip over each joint, paint wearing off at the bottom of the strokes
    S, n = 512, 7; r = np.random.default_rng(8); y, x = grid(S, S); bw = S / n; f = np.abs((x % bw) - bw / 2); i = (x // bw).astype(int)
    bat = smooth(8.5, 7.0, f); sh = smooth(12.5, 8.5, f) * (1 - bat); g = grain(S, S, 41); worn = smooth(0.35, 1.0, noise(S, S, 7, 40, 45) + g * 0.35)
    l = (0.5 + r.uniform(-1, 1, n)[i] * 0.05 + g * 0.06) * (1 - 0.5 * sh) * (1 + 0.08 * bat); l = l * (1 - worn * 0.22)
    save('battens', tint(l, g * 0.4), bat * 3 + g * 0.25, 0.7)
def logs(): # a wall of peeled logs with pale chinking between them
    S, n = 512, 7; r = np.random.default_rng(9); y, x = grid(S, S); bh = S / n; i = (y // bh).astype(int); f = (y % bh) / bh * 2 - 1
    f = np.clip(f + noise(S, S, 3, 3, 53) * 0.03, -1, 1); round_ = np.sqrt(np.clip(1 - (f * 0.98) ** 2, 0, 1)); g = grain(S, S, 51, False, 1.2); chink = smooth(0.86, 0.93, np.abs(f)); crack = smooth(0.72, 1.0, noise(S, S, 60, 5, 56))
    l = (0.42 + r.uniform(-1, 1, n)[i] * 0.05 + g * 0.075) * (0.35 + 0.75 * round_) * (1 - 0.55 * crack); l = l * (1 - chink) + chink * (0.5 + noise(S, S, 60, 60, 57) * 0.06) * (0.55 + 0.45 * smooth(1.0, 0.9, np.abs(f)))
    save('logs', tint(l, (1 - chink) * (0.6 + g * 0.5)), round_ * 16 * (1 - chink) + chink * 5 + g * 0.3 - crack, 0.45)
def shingles():
    S, rows, cols = 512, 12, 10; r = np.random.default_rng(12); y, x = grid(S, S); rh, cw = S / rows, S / cols; j = (y // rh).astype(int); fy = (y % rh) / rh
    xx = (x + (j % 2) * cw / 2 + r.uniform(-4, 4, rows)[j]) % S; i = (xx // cw).astype(int) % cols; fx = xx % cw; e = np.minimum(fx, cw - fx)
    drop = r.uniform(0, 0.09, (rows, cols))[j, i]; shadow = smooth(0.2 + drop, drop, fy); slot = smooth(2.2, 0.8, e); grit = noise(S, S, 200, 200, 61)
    l = (0.5 + r.uniform(-1, 1, (rows, cols))[j, i] * 0.12 + grit * 0.09 + noise(S, S, 3, 3, 63) * 0.05) * (1 - 0.62 * shadow) * (1 - 0.6 * slot)
    save('shingles', tint(l, r.uniform(-1, 1, (rows, cols))[j, i] * 0.8), fy * 5 + grit * 0.4 - slot * 3, 0.45)
def rib(): # painted steel roofing: a raised rib every 25 cm, faint streaks where water runs
    S, n = 512, 8; y, x = grid(S, S); bw = S / n; f = np.abs((x % bw) - bw / 2); h = smooth(9, 4, f) + 0.18 * smooth(3, 1, np.abs(f - 20)); st = noise(S, S, 2, 60, 71); d = noise(S, S, 4, 4, 72); scr = noise(S, S, 120, 120, 73)
    l = 0.5 + st * 0.035 + d * 0.03 + scr * 0.015 + 0.07 * h - 0.14 * smooth(13, 9, f) * smooth(8, 9.5, f); save('rib', tint(l, d * 0.3), h * 7 + scr * 0.05, 0.4)
def concrete():
    S = 512; m = noise(S, S, 3, 3, 81); f = noise(S, S, 14, 14, 82); g = noise(S, S, 180, 180, 83); pore = smooth(0.95, 1.25, noise(S, S, 60, 60, 84)); c = smooth(0.022, 0.004, np.abs(noise(S, S, 3.5, 3.5, 85))) * smooth(0.1, 0.7, noise(S, S, 2, 2, 86))
    save('concrete', tint((0.5 + m * 0.05 + f * 0.04 + g * 0.03) * (1 - 0.35 * pore) * (1 - 0.45 * c), m * 0.4))
def brick():
    S, rows, cols = 512, 24, 8; r = np.random.default_rng(15); y, x = grid(S, S); rh, cw = S / rows, S / cols; j = (y // rh).astype(int); fy = y % rh; xx = (x + (j % 2) * cw / 2) % S; i = (xx // cw).astype(int) % cols; fx = xx % cw
    e = np.minimum(np.minimum(fx, cw - fx), np.minimum(fy, rh - fy)) + noise(S, S, 60, 60, 91) * 0.7; b = smooth(1.2, 2.8, e); g = noise(S, S, 120, 120, 92); t = r.uniform(-1, 1, (rows, cols))[j, i]
    l = b * (0.48 + t * 0.12 + g * 0.05) + (1 - b) * (0.72 + g * 0.05); c = tint(l, b * (t * 1.2)); save('brick', c, b * 3 + g * 0.3, 0.6)

def tarmac(S, seed, scale=1.0): # worn asphalt: stones in tar, sealed cracks, patches
    st = noise(S, S, 330 * scale, 330 * scale, seed); m = noise(S, S, 5, 5, seed + 1); f = noise(S, S, 28, 28, seed + 2)
    l = 0.052 + st * 0.017 + m * 0.007 + f * 0.004 + 0.05 * smooth(1.0, 1.5, st); w = noise(S, S, 4, 4, seed + 3) + noise(S, S, 22, 22, seed + 4) * 0.16
    crack = smooth(0.02, 0.006, np.abs(w)) * smooth(0.0, 0.5, noise(S, S, 3, 3, seed + 5)); return np.clip(l, 0.012, 1), crack
def asphalt(): # 8 m of parking lot
    S = 1024; l, c = tarmac(S, 101); oil = smooth(0.95, 1.6, noise(S, S, 8, 8, 109)); l = l * (1 - 0.6 * c) * (1 - 0.45 * oil); save('asphalt', tint(l, 0.15 + 0 * l), level=False, q=78)
def road(): # u across the highway, 10 m along it
    S = 1024; r = np.random.default_rng(113); l, c = tarmac(S, 111); y, x = grid(S, S); u = x / S
    wheel = sum(np.exp(-((u - a) / 0.045) ** 2) for a in (0.17, 0.35, 0.65, 0.83)); drip = sum(np.exp(-((u - a) / 0.03) ** 2) for a in (0.26, 0.74)); edge = smooth(0.06, 0.0, np.minimum(u, 1 - u) + noise(S, S, 12, 12, 118) * 0.012)
    l = l * (1 + 0.2 * wheel) * (1 - 0.2 * drip) * (1 - 0.6 * c) * (1 - 0.35 * edge)
    for a, b, p, q in ((0.56, 0.7, 0.12, 0.33),): e = np.minimum(np.minimum(u - a, b - u), np.minimum(y / S - p, q - y / S)); l = l * (1 - 0.24 * smooth(0, 0.002, e)) * (1 - 0.4 * smooth(0.004, 0.001, np.abs(e)))
    cx = 0.5 + np.cumsum(noise(S, S, 9, 1, 121)[:, 0])[:, None] * 0; rgb = tint(l, 0.12 + 0 * l); chip = smooth(0.75, 0.15, noise(S, S, 90, 90, 125) + noise(S, S, 9, 9, 126) * 0.5) * (1 - 0.7 * c); v = y / S * 10
    dash = smooth(0.0045, 0.0038, np.abs(u - 0.5)) * smooth(0, 0.05, (v % 5) - 0.6) * smooth(0, 0.05, 3.6 - (v % 5)); side = np.maximum(smooth(0.0045, 0.0038, np.abs(u - 0.065)), smooth(0.0045, 0.0038, np.abs(u - 0.935)))
    for m, col, k in ((dash, (0.62, 0.36, 0.035), 0.92), (side, (0.6, 0.59, 0.55), 0.82)): a = (m * chip * k)[..., None]; rgb = rgb * (1 - a) + a * np.array(col) * (0.8 + 6 * np.clip(l, 0, 0.1))[..., None]
    save('road', rgb, level=False, q=80)

ALL = dict(planks=planks, wood=wood, siding=siding, battens=battens, logs=logs, shingles=shingles, rib=rib, concrete=concrete, brick=brick, asphalt=asphalt, road=road)
for k in (sys.argv[1:] or ALL): ALL[k]()
