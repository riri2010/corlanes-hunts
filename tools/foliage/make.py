"""Draws the foliage sheet used by src/world/vegetation.js:  python make.py   ->  assets/textures/foliage.webp + ground.webp
Everything is drawn as thousands of little strokes at 4x size and shrunk. Sheet (1024x1024), tiles in quarters of 512, last one split in four:
 [spruce bough | pine tuft] / [aspen leaves | bush leaves, grass, dry grass, fern]
bark.webp: conifer | aspen. trees_far.webp (pictures of the finished trees for the distance) comes from capture.js afterwards"""
import os, sys, numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/textures/'); os.makedirs(OUT, exist_ok=True)
R = np.random.default_rng(7); SS = 4
if sys.argv[1:2] == ['far']: # shot.png from capture.js -> 5 tiles of 204x512 in a 1024x512 sheet, edges bled outwards
    a = np.asarray(Image.open(sys.argv[2]).convert('RGBA')).astype(float); out = np.zeros((512, 1024, 4))
    for k in range(5):
        t = a[:, k * 512:(k + 1) * 512]; al = (t[..., 3:] > 127).astype(float); pm = (t[..., :3] * al).reshape(512, 2, 256, 2, 3).mean((1, 3)); den = al.reshape(512, 2, 256, 2).mean((1, 3))[..., None]; rgb = pm / np.maximum(den, 1e-4)
        i = ndimage.distance_transform_edt(den[..., 0] < 0.01, return_distances=False, return_indices=True); t = np.dstack([rgb[i[0], i[1]], np.clip(den[..., 0] * 1.25, 0, 1) * 255]); out[:, k * 204:k * 204 + 204] = t[:, 26:230]
    Image.fromarray(np.clip(out, 0, 255).astype('u1'), 'RGBA').save(OUT + 'trees_far.webp', quality=88, method=6); sys.exit()
hx = lambda h: np.array([h >> 16 & 255, h >> 8 & 255, h & 255], float)
def col(a, b, t, v=0.12): c = hx(a) + (hx(b) - hx(a)) * np.clip(t, 0, 1); return tuple(int(x) for x in np.clip(c * (1 + R.normal(0, v)), 0, 255)) + (255,)
class Tile:
    def __init__(s, n): s.n = n * SS; s.im = Image.new('RGBA', (s.n, s.n), (0, 0, 0, 0)); s.d = ImageDraw.Draw(s.im)
    def line(s, a, b, c, w): s.d.line([tuple(np.asarray(a) * s.n), tuple(np.asarray(b) * s.n)], fill=c, width=max(1, int(w * s.n)))
    def leaf(s, p, r, ang, c, asp=0.8, vein=None):
        t = np.linspace(0, 2 * np.pi, 14); x = np.cos(t) * r; y = np.sin(t) * r * asp * (1 - 0.35 * np.cos(t)); ca, sa = np.cos(ang), np.sin(ang)
        s.d.polygon([((p[0] + x_ * ca - y_ * sa) * s.n, (p[1] + x_ * sa + y_ * ca) * s.n) for x_, y_ in zip(x, y)], fill=c)
        if vein: s.line((p[0] - ca * r * .8, p[1] - sa * r * .8), (p[0] + ca * r * .8, p[1] + sa * r * .8), vein, r * 0.08)
    def out(s):
        a = np.asarray(s.im.resize((s.n // SS,) * 2, Image.BOX)).astype(float); al = a[..., 3:] / 255; rgb = np.where(al > 0.02, a[..., :3], 0)
        prem = np.asarray(s.im).astype(float); pm = prem[..., :3] * (prem[..., 3:] / 255); k = SS; h = s.n // k
        num = pm.reshape(h, k, h, k, 3).mean((1, 3)); den = (prem[..., 3] / 255).reshape(h, k, h, k).mean((1, 3))[..., None]; rgb = np.where(den > 0.004, num / np.maximum(den, 1e-4), 0)
        m = den[..., 0] > 0.004  # bleed colour outwards, so mip levels never fade to black at the edges
        i = ndimage.distance_transform_edt(~m, return_distances=False, return_indices=True); return np.dstack([rgb[i[0], i[1]], den[..., 0] * 255]).astype('u1')

def spruce(n=512):
    """a drooping bough seen from above: base at the left edge, tip at the right"""
    t = Tile(n)
    def twig(p, a, ln, w, depth, sh):
        k = max(3, int(ln * 26)); q = np.array(p, float); segs = []
        for i in range(k): d = np.array([np.cos(a), np.sin(a)]) * ln / k; segs.append((q.copy(), q + d, i / k)); q += d; a += R.normal(0, 0.03)
        for u, v, f in segs: t.line(u, v, col(0x3a2a1c, 0x5b4630, f), w * (1 - 0.6 * f))
        for u, v, f in segs: # needles, dark below, light above
            for lay in range(2):
                for _ in range(int(9 + 6 * depth)):
                    m = u + (v - u) * R.random(); s_ = R.choice([-1, 1]); an = a + s_ * R.uniform(0.45, 1.05); l_ = R.uniform(0.020, 0.036) * (1 - 0.35 * f); e = m + np.array([np.cos(an), np.sin(an)]) * l_
                    t.line(m, e, col(0x16301d, 0x24472a, R.random() + sh) if lay == 0 else col(0x2c5534, 0x6d9560, R.random() * 0.8 + 0.25 * f + sh), 0.0030)
        return segs
    main = twig((0.0, 0.5), 0.0, 0.96, 0.016, 1, 0)
    for u, v, f in main[1:]:
        for s_ in (-1, 1):
            if R.random() < 0.8:
                ln = 0.43 * (1 - f) ** 0.8 * R.uniform(0.75, 1.1) + 0.05; sub = twig(u, s_ * R.uniform(0.75, 1.0), ln, 0.007, 0, 0.05)
                for uu, vv, ff in sub[2::3]:
                    if ln > 0.15: twig(uu, np.arctan2(*(vv - uu)[::-1]) + R.choice([-1, 1]) * 0.7, ln * 0.4 * (1 - ff) + 0.03, 0.004, 0, 0.12)
    return t.out()
def pine(n=512):
    """a round tuft of long needles"""
    t = Tile(n)
    for lay in range(3):
        for _ in range(26 - lay * 5):
            r = np.sqrt(R.random()) * (0.33 - 0.07 * lay); a = R.random() * 6.28; c = np.array([0.5 + r * np.cos(a), 0.5 + r * np.sin(a) * 0.85]); up = a if r > 0.08 else R.random() * 6.28
            for _ in range(110):
                an = up + R.normal(0, 1.05); l_ = R.uniform(0.07, 0.14); e = c + np.array([np.cos(an), np.sin(an)]) * l_
                t.line(c, e, col([0x1b3018, 0x2f5128, 0x4d7a3a][lay], [0x2c4a24, 0x4a7436, 0x8fb060][lay], R.random() + (0.5 - c[1]) * 0.8), 0.0034)
            t.leaf(c, 0.009, 0, col(0x6a4a2c, 0x8a6238, R.random()))
    return t.out()
def leaves(n, cols, N, size, stem=0x55452f, asp=0.85, spread=0.40):
    t = Tile(n)
    for _ in range(16):
        a = R.random() * 6.28; l_ = R.uniform(0.2, spread); t.line((0.5, 0.52), (0.5 + np.cos(a) * l_, 0.5 + np.sin(a) * l_), col(stem, stem, 0), 0.006)
    for i in range(N):
        f = i / N; r = np.sqrt(R.random()) * (spread + 0.05 - 0.1 * f); a = R.random() * 6.28; p = (0.5 + np.cos(a) * r, 0.5 + np.sin(a) * r); k = int(min(2, f * 3)); c = col(cols[k][0], cols[k][1], R.random() * 0.7 + (0.5 - p[1]) * 0.6 + 0.2)
        t.leaf(p, size * R.uniform(0.75, 1.2), R.random() * 6.28, c, asp * R.uniform(0.5, 1), tuple(int(x * 0.8) for x in c[:3]) + (255,))
    return t.out()
def grass(n, lo, hi, N=90, seed=False):
    """a tuft growing from the bottom edge"""
    t = Tile(n)
    for i in range(N):
        f = i / N; x = 0.5 + R.normal(0, 0.16); h = R.uniform(0.45, 0.97) * (1 - 0.5 * f); lean = (x - 0.5) * 0.9 + R.normal(0, 0.13); w = R.uniform(0.007, 0.013); pts = []; L_ = []; K = 9
        for k in range(K + 1): u = k / K; pts.append(np.array([x + lean * u ** 2 * h, 1.0 - h * u])); L_.append(w * (1 - u) ** 0.7)
        c0 = R.random() * 0.5 + 0.35 * f
        for k in range(K): t.line(pts[k], pts[k + 1], col(lo, hi, c0 + 0.5 * k / K, 0.05), max(L_[k], 0.0026))
        if seed and R.random() < 0.4:
            for k in range(8): p = pts[-1] - (pts[-1] - pts[-3]) * k / 8; t.leaf(p, 0.009, R.random() * 6, col(0xa58a52, 0xd8c48a, R.random()), 0.5)
    return t.out()
def fern(n):
    t = Tile(n)
    for i in range(11):
        a = -np.pi / 2 + (i - 5) * 0.27 + R.normal(0, 0.05); q = np.array([0.5, 0.98]); ln = R.uniform(0.62, 0.86) - abs(i - 5) * 0.035
        for k in range(26):
            f = k / 26; d = np.array([np.cos(a), np.sin(a)]) * ln / 26; t.line(q, q + d, col(0x4a5a26, 0x6a7a36, f), 0.006)
            for s_ in (-1, 1): an = a + s_ * 1.15; l_ = 0.10 * np.sin(np.pi * min(1, f * 0.95 + 0.12)) ** 0.8; t.leaf(q + np.array([np.cos(an), np.sin(an)]) * l_ / 2, l_ / 2, an, col(0x35591f, 0x86a848, f * 0.6 + R.random() * 0.4), 0.28)
            q = q + d; a += (i - 5) * 0.012
    return t.out()

sheet = np.zeros((1024, 1024, 4), 'u1')
sheet[:512, :512] = spruce(); sheet[:512, 512:] = pine()
sheet[512:, :512] = leaves(512, [(0x3a5a1e, 0x54782a), (0x5c842e, 0x86ae44), (0x86ac40, 0xc2d873)], 620, 0.030)
sheet[512:768, 512:768] = leaves(256, [(0x2c4a1a, 0x3f6224), (0x4a6f2a, 0x6a8f3c), (0x6d9440, 0xa0bd62)], 330, 0.046, asp=0.6)
sheet[512:768, 768:] = grass(256, 0x33491a, 0x8fae4a); sheet[768:, 512:768] = grass(256, 0x5c5528, 0xd0bb74, seed=True); sheet[768:, 768:] = fern(256)
Image.fromarray(sheet, 'RGBA').save(OUT + 'foliage.webp', quality=88, method=6)

# ground: tileable. rgb is detail around middle grey, one square each for  [turf | rock and dirt]
def tile_noise(n, f, seed): r = np.random.default_rng(seed); g = r.normal(size=(n, n)); F = np.fft.fft2(g); k = np.hypot(*np.meshgrid(np.fft.fftfreq(n) * n, np.fft.fftfreq(n) * n)); x = np.real(np.fft.ifft2(F * np.exp(-((k - f) / (f * 0.45)) ** 2))); return x / x.std()
def turf(n=512):
    N = n * 3; im = Image.new('RGB', (N, N), (84, 88, 70)); d = ImageDraw.Draw(im); m = tile_noise(n, 6, 3)
    for lay in range(5):
        for _ in range(9000):
            x, y = R.random(2) * N; a = R.random() * 6.28; l_ = R.uniform(14, 34); v = 52 + lay * 26 + R.normal(0, 12) + m[int(y / 3) % n, int(x / 3) % n] * 9; c = (int(v * R.uniform(0.92, 1.1)), int(v * 1.04), int(v * 0.80))
            if R.random() < 0.10: c = (int(v * 1.22), int(v * 1.08), int(v * 0.72))
            for ox in (-N, 0, N):
                for oy in (-N, 0, N):
                    if -40 < x + ox < N + 40 and -40 < y + oy < N + 40: d.line([(x + ox, y + oy), (x + ox + np.cos(a) * l_, y + oy + np.sin(a) * l_)], fill=c, width=3)
    return np.asarray(im.resize((n, n), Image.LANCZOS)).astype(float)
def dirt(n=512):
    h = sum(tile_noise(n, f, 20 + f) * (6 / f) ** 0.65 for f in (6, 11, 23, 47, 95)); gy, gx = np.gradient(np.pad(h, 1, 'wrap')); v = 116 + h * 9 + (gx + gy)[1:-1, 1:-1] * 52; im = np.dstack([v * 1.05, v, v * 0.92])
    Y, X = np.mgrid[:n, :n]
    for _ in range(900): # pebbles, lit from the upper left
        x, y = R.random(2) * n; r = R.uniform(1.6, 6.5) ** 1.0; dx = (X - x + n / 2) % n - n / 2; dy = (Y - y + n / 2) % n - n / 2; q = np.hypot(dx * R.uniform(0.8, 1.2), dy) / r; m = q < 1; b = R.uniform(95, 165); s = b * (0.92 - 0.42 * (dx + dy)[m] / r * 0.7); im[m] = np.c_[s * 1.03, s, s * 0.95]
    return im
def bark(n=256, h=512):
    """left half: furrowed conifer bark, right half: aspen. Tiles top to bottom"""
    def nz(fx, fy, seed): r = np.random.default_rng(seed); F = np.fft.fft2(r.normal(size=(h, n))); kx, ky = np.meshgrid(np.fft.fftfreq(n) * n / fx, np.fft.fftfreq(h) * h / fy); x = np.real(np.fft.ifft2(F * np.exp(-(np.hypot(kx, ky) ** 2)))); return x / x.std()
    a = 1 - np.abs(nz(13, 6, 1)) * 0.8; b_ = 1 - np.abs(nz(30, 20, 2)) * 0.8; v = np.clip(0.52 + 0.26 * a + 0.14 * b_ + 0.05 * nz(60, 90, 3), 0.25, 1.1); con = np.dstack([v * 196, v * 178, v * 160])
    w = 218 + 9 * nz(4, 30, 4) + 5 * nz(40, 60, 5); asp = np.dstack([w, w * 0.985, w * 0.90]); im = Image.fromarray(np.clip(asp, 0, 255).astype('u1')); d = ImageDraw.Draw(im)
    for _ in range(95): x, y = R.random() * n, R.random() * h; l_ = R.uniform(4, 26); q = int(R.uniform(60, 130)); [d.line([(x, y + o), (x + l_, y + o + R.normal(0, 0.6))], fill=(q, q - 6, q - 16), width=int(R.integers(1, 3))) for o in (-h, 0, h)]
    for _ in range(6): # the black eye-shaped knots
        x, y = R.uniform(20, n - 20), R.uniform(30, h - 30); rx, ry = R.uniform(9, 20), R.uniform(5, 9); d.ellipse([x - rx * 1.5, y - ry * 1.7, x + rx * 1.5, y + ry * 1.7], fill=(120, 114, 102)); d.ellipse([x - rx, y - ry, x + rx, y + ry], fill=(44, 40, 36))
    return np.concatenate([con, np.asarray(im).astype(float)], 1)
Image.fromarray(np.clip(bark(), 0, 255).astype('u1')).save(OUT + 'bark.webp', quality=84, method=6)
g = np.concatenate([turf(), dirt()], 1)
for k in (0, 1): p = g[:, k * 512:(k + 1) * 512]; p *= 128 / p.mean((0, 1)); lo = ndimage.gaussian_filter(p, (60, 60, 0), mode='wrap'); p += (128 - lo) * 0.8
Image.fromarray(np.clip(g[:, :512], 0, 255).astype('u1')).save(OUT + 'turf.webp', quality=84, method=6); Image.fromarray(np.clip(g[:, 512:], 0, 255).astype('u1')).save(OUT + 'dirt.webp', quality=84, method=6)
bg = Image.new('RGBA', (1024, 1024), (120, 140, 160, 255)); bg.alpha_composite(Image.fromarray(sheet, 'RGBA')); prev = Image.new('RGB', (1536, 1024)); prev.paste(bg.convert('RGB'), (0, 0)); prev.paste(Image.open(OUT + 'turf.webp'), (1024, 0)); prev.paste(Image.open(OUT + 'dirt.webp'), (1024, 512)); prev.save(os.environ.get('PREVIEW', '/tmp/foliage.png'))
