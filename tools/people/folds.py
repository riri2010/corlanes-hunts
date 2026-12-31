"""Paints the two pictures every person shares, assets/textures/people_n.webp (bumps) and people_m.webp (R eyebrows and lashes, G stubble, B shade).
Left half: clothes and hands, laid out like the body's own map. Right half: the face on top, the vest below."""
import numpy as np
W_, H_ = 2048, 1024
def raster(uv, tris, vals):
    """vals per corner (T,3,k) painted into the picture; returns picture and mask"""
    k = vals.shape[2]; im = np.zeros((H_, W_, k)); m = np.zeros((H_, W_), bool); px = np.stack([uv[..., 0] * W_, (1 - uv[..., 1]) * H_], -1)
    for t in range(len(px)):
        a, b, c = px[t]; x0, x1 = int(max(0, np.floor(px[t][:, 0].min() - 1))), int(min(W_ - 1, np.ceil(px[t][:, 0].max() + 1))); y0, y1 = int(max(0, np.floor(px[t][:, 1].min() - 1))), int(min(H_ - 1, np.ceil(px[t][:, 1].max() + 1)))
        if x1 < x0 or y1 < y0: continue
        X, Y = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5); d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(d) < 1e-9: continue
        w0 = ((b[1] - c[1]) * (X - c[0]) + (c[0] - b[0]) * (Y - c[1])) / d; w1 = ((c[1] - a[1]) * (X - c[0]) + (a[0] - c[0]) * (Y - c[1])) / d; w2 = 1 - w0 - w1; e = -0.35; ok = (w0 > e) & (w1 > e) & (w2 > e); inside = (w0 >= -0.01) & (w1 >= -0.01) & (w2 >= -0.01); sm = m[y0:y1 + 1, x0:x1 + 1]; put = inside | (ok & ~sm)
        v = w0[..., None] * vals[t, 0] + w1[..., None] * vals[t, 1] + w2[..., None] * vals[t, 2]; im[y0:y1 + 1, x0:x1 + 1][put] = v[put]; sm |= inside
    return im, m
G = lambda x, w: np.exp(-(x / w) ** 2)
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def noise(p, f, seed=0): # smooth, cheap, from a few turned waves
    r = np.random.default_rng(seed); n = 0
    for i in range(7): d = r.normal(size=3); d /= np.linalg.norm(d); n = n + np.sin(p @ d * f * r.uniform(0.6, 1.6) + r.uniform(0, 6.28))
    return n / 3.2
def crease(t, sharp=1.6): return (1 - np.abs(np.sin(np.pi * t))) ** sharp # narrow raised folds with soft valleys
def line(d, w=0.0012): return G(d, w)

def cloth(p, n, w, B):
    """height in metres at points p (N,3) of the shirt and trousers"""
    x, y, z = p.T; ax = np.abs(x); sd = np.sign(x); col = lambda *k: w[:, [B.index(b) for b in k]].sum(1); arm = ss(0.35, 0.9, col('shL', 'shR', 'elL', 'elR', 'handL', 'handR')); q1, q2, q3 = noise(p, 16, 1), noise(p, 30, 2), noise(p, 9, 3); h = np.zeros(len(p)); up = (y > 0.945) & (col('hipL', 'hipR', 'kneeL', 'kneeR') < 0.5)
    th = np.arctan2((x - sd * 0.191) * sd, z) # sleeves: 0 front, + outside
    a = 0.0052 * G(y - 1.2, 0.075) * crease(y / 0.034 + 0.55 * np.cos(th) + q1 * 0.55 + q2 * 0.15) * (0.55 + 0.45 * np.cos(th)) + 0.0036 * G(y - 0.985, 0.05) * crease(y / 0.024 + 0.35 * np.sin(th) + q1 * 0.5) + 0.0034 * crease((y + 0.045 * th) / 0.085 + q3 * 0.8 + q1 * 0.25) * G(y - 1.3, 0.13) + 0.002 * crease((y - 0.05 * th) / 0.07 + q3) * G(y - 1.08, 0.09)
    front = z > 0; ox, oy = 0.158, 1.372; dx, dy = ax - ox, y - oy; ph, d = np.arctan2(dy, -dx), np.hypot(dx, dy) # pulls spreading from the armpits
    b = 0.0027 * crease(ph * 2.3 + q1 * 0.35 + (0.4 if True else 0)) * np.exp(-((d - 0.045) / 0.07) ** 2) * np.where(front, 1, 0.75)
    aa = np.arctan2(x, z); b += 0.0048 * G(y - 1.035, 0.055) * crease(aa * 2.6 + q3 * 0.9 + (y - 1.0) * 6 * np.sin(aa * 3)) + 0.0040 * G(y - 1.10, 0.075) * crease((y + 0.03 * np.cos(aa * 2 + 0.6)) / 0.052 + q3 * 0.9 + q1 * 0.2) * (0.6 + 0.4 * ss(0.03, 0.12, ax)) + 0.0028 * G(y - 1.24, 0.08) * crease((y - 0.4 * ax) / 0.075 + q3 * 1.1) * ss(0.03, 0.12, ax)
    b += -0.0016 * line(y - 1.425 - 0.01 * np.cos(x * 9), 0.0016) * (z < -0.02) - 0.0012 * line(y - 0.962, 0.0014) # yoke across the back, hem stitching
    seam = -0.0022 * line(col('shL', 'shR', 'elL', 'elR', 'handL', 'handR') - 0.5, 0.045) # the sleeve is sewn on here
    h = np.where(up, a * arm + b * (1 - arm) + seam * (y > 1.25), h)
    # trousers
    c = np.sign(x) * 0.095; tl = np.arctan2((x - c) * sd, z); leg = ss(0.93, 0.80, y); lo = ~up; e = 0.0055 * G(y - 0.485, 0.07) * crease(y / 0.036 + 0.5 * np.cos(tl) + q1 * 0.5) * (0.55 - 0.45 * np.cos(tl)) + 0.0036 * G(y - 0.53, 0.05) * crease((y + 0.02 * np.abs(tl)) / 0.045 + q1 * 0.6) * (0.5 + 0.5 * np.cos(tl)) + 0.0065 * G(y - 0.155, 0.055) * crease(y / 0.037 + 0.35 * np.sin(tl + 0.6 * sd) + q1 * 0.5) + 0.0030 * G(y - 0.29, 0.09) * crease((y + 0.05 * tl) / 0.07 + q3)
    e += 0.0026 * crease(tl * 1.1 + q3 * 0.5) * G(y - 0.7, 0.14); dd, pp = np.hypot(ax, y - 0.865), np.arctan2(y - 0.865, ax); k = 0.0046 * crease(pp * 2.7 + q1 * 0.25) * np.exp(-((dd - 0.06) / 0.055) ** 2) * front + 0.0040 * crease(y / 0.04 + q1 * 0.5) * G(y - 0.80, 0.045) * ~front * ss(0.02, 0.07, ax)
    s = -0.0016 * line(tl - 1.5, 0.022) * (y < 0.93) - 0.0012 * line(tl + 1.5, 0.022) * (y < 0.84) - 0.0012 * line(y - 0.113, 0.0014)
    s += front * (-0.0018 * line(ax - 0.093 - (1.0 - y) * 0.42, 0.0016) * (y > 0.885) * (y < 1.0) - 0.0014 * line(x - 0.022 - 0.0 * y, 0.0014) * (y > 0.915) - 0.0016 * line(x, 0.0016) * (y > 0.865) * (y < 1.0)) # slanted pockets, fly, middle seam
    px, py = (ax - 0.075) / 0.052, (y - 0.905) / 0.058; r = np.maximum(np.abs(px), np.abs(py) + 0.18 * np.maximum(0, -py) * np.abs(px)); s += ~front * (0.0018 * ss(1.03, 0.97, r) - 0.0014 * line(r - 0.9, 0.03) - 0.0016 * line(x, 0.0016) * (y > 0.85)) # back pockets
    return np.where(lo, e * leg + k + s, h)
def vest(p):
    x, y, z = p.T; k = (y - 0.985) / 0.062; q = noise(p, 40, 5); return 0.0095 * np.abs(np.sin(np.pi * k)) ** 0.55 + 0.0012 * crease(np.arctan2(x, z) * 9 + q * 0.8) * np.abs(np.cos(np.pi * k)) ** 2 * (np.abs(x) > 0.02)
def to_normals(P, h, m, strength=1.0):
    """bumps from height, measured along the surface"""
    def dif(a, ax):
        f, b = np.roll(a, -1, ax), np.roll(a, 1, ax); mf, mb = np.roll(m, -1, ax), np.roll(m, 1, ax); e = (None,) * (a.ndim - 2); f = np.where(mf[(...,) + e], f, a); b = np.where(mb[(...,) + e], b, a); return (f - b) / np.maximum(mf.astype(float) + mb, 1)[(...,) + e]
    du, dv = np.linalg.norm(dif(P, 1), axis=2), np.linalg.norm(dif(P, 0), axis=2); gx, gy = dif(h, 1) / np.maximum(du, 2e-4), -dif(h, 0) / np.maximum(dv, 2e-4); n = np.stack([-gx * strength, -gy * strength, np.ones_like(gx)], -1); return n / np.linalg.norm(n, axis=2, keepdims=True)
def shade(P, h, m):
    from scipy.ndimage import gaussian_filter as gf; mm = gf(m.astype(float), 5) + 1e-6; mean = gf(np.where(m, h, 0), 5) / mm; return np.clip(0.86 + (h - mean) * 170, 0.45, 1.0)
