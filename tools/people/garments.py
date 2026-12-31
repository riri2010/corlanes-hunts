"""Clothes, cut out of the body's own surface and pushed out to a loose fit. The folds and seams are in folds.py."""
import numpy as np
from body import *

def region(kind, v):
    b = GRP == 'body'; arm = W[:, [BONES.index(k) for k in ('elL', 'elR', 'handL', 'handR')]].sum(1); hand = W[:, [BONES.index('handL'), BONES.index('handR')]].sum(1); hd = W[:, [BONES.index(k) for k in ('neck', 'skull', 'jaw')]].sum(1); foot = W[:, [BONES.index('footL'), BONES.index('footR')]].sum(1); sh = W[:, [BONES.index('shL'), BONES.index('shR')]].sum(1); y = v[:, 1]
    if kind == 'shirt': ok = (hand < 0.5) & (hd < 0.72) & ((y > 0.945) | (arm > 0.4))
    elif kind == 'pants': ok = (y < 1.035) & (arm + hand + sh < 0.3) & (y > 0.095)
    elif kind == 'vest': ok = (sh < 0.62) & (arm < 0.01) & (hd < 0.5) & (y > 0.96)
    f = F[b]; keep = ok[f].all(1); return f[keep], FT[b][keep]
def compact(f): ids, inv = np.unique(f, return_inverse=True); return ids, inv.reshape(f.shape)
def normals(v, f):
    n = np.zeros_like(v); a, b, c, d = (v[f[:, i]] for i in range(4)); k = np.cross(c - a, d - b)
    for i in range(4): np.add.at(n, f[:, i], k)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
def edges(f): e = np.concatenate([f[:, [i, (i + 1) % 4]] for i in range(4)]); return e
def border(f):
    e = np.sort(edges(f), 1); u, c = np.unique(e, axis=0, return_counts=True); return np.unique(u[c == 1])
def smooth(v, f, it, k=0.5, fix=None):
    e = edges(f); e = np.concatenate([e, e[:, ::-1]]); e = np.unique(e, axis=0); cnt = np.bincount(e[:, 0], minlength=len(v))[:, None]; v = v.copy()
    for _ in range(it):
        s = np.zeros_like(v); np.add.at(s, e[:, 0], v[e[:, 1]]); m = v + k * (s / np.maximum(cnt, 1) - v)
        if fix is not None: m[fix] = v[fix]
        v = m
    return v

LOOSE = {'arm': ([0.95, 1.0, 1.1, 1.19, 1.3, 1.4, 1.46], [0.043, 0.047, 0.053, 0.058, 0.062, 0.068, 0.07]), 'leg': ([0.09, 0.2, 0.35, 0.49, 0.6, 0.75, 0.86], [0.079, 0.076, 0.077, 0.079, 0.084, 0.094, 0.1])}
def cut(kind, body, sex='male'):
    """the pattern: which part of the body, pushed out to a loose fit"""
    f, ft = region(kind, body); ids, q = compact(f); bn = normals(smooth(body, F[GRP == 'body'], 3), F[GRP == 'body'])[ids]; w = W[ids]; col = lambda *k: w[:, [BONES.index(x) for x in k]].sum(1); armw, legw = col('shL', 'shR', 'elL', 'elR', 'handL', 'handR'), col('hipL', 'hipR', 'kneeL', 'kneeR', 'footL', 'footR'); sx, hx = (0.172, 0.1) if sex == 'female' else (0.191, 0.095)
    p = body[ids] + bn * ({'shirt': 0.012, 'pants': 0.011, 'vest': 0.026}[kind]); rim = border(q); y0 = body[ids][:, 1].copy()
    for name, k, x in (('arm', armw, sx), ('leg', legw, hx)):
        if kind == 'vest' or (name == 'arm') != (kind == 'shirt'): continue
        c = np.stack([np.sign(p[:, 0]) * x, np.zeros(len(p)) + (0.004 if name == 'arm' else -0.004)], 1); d = p[:, [0, 2]] - c; r = np.linalg.norm(d, axis=1); want = np.interp(p[:, 1], *LOOSE[name]) * (0.9 if sex == 'female' else 1); full = np.clip((k - 0.75) / 0.25, 0, 1); nr = r + (np.maximum(r, want) - r) * full; p[:, [0, 2]] = c + d * (nr / r)[:, None]
    if kind != 'pants': # the cloth hangs straight down from the chest instead of following the waist
        t = armw < 0.35; a = np.arctan2(p[:, 0], p[:, 2]); r = np.hypot(p[:, 0], p[:, 2]); ab = ((a + np.pi) / (2 * np.pi) * 36).astype(int) % 36; ch = np.array([np.max(r[t & (np.abs((ab - i + 18) % 36 - 18) <= 1) & (p[:, 1] > 1.2) & (p[:, 1] < 1.36)], initial=0.1) for i in range(36)]); k = np.interp(p[:, 1], [0.95, 1.0, 1.1, 1.25, 1.32], [0.9, 0.92, 0.95, 0.96, 0]) * (0.95 if sex == 'female' else 1); u = (a + np.pi) / (2 * np.pi) * 36 - 0.5; i0 = np.floor(u).astype(int); want = (ch[i0 % 36] * (1 - u + i0) + ch[(i0 + 1) % 36] * (u - i0)) * k; nr = np.where(t, np.maximum(r, want), r); p[:, [0, 2]] *= (nr / r)[:, None]
    p = smooth(p, q, 5, 0.5, None if kind == 'vest' else None)
    for i in rim:
        if kind == 'shirt': p[i, 1] = p[i, 1] if y0[i] > 1.3 else 0.95 if armw[i] < 0.3 else 0.948
        elif kind == 'pants': p[i, 1] = 1.04 if p[i, 1] > 0.7 else 0.1
        elif y0[i] < 1.02: p[i, 1] = 0.985
    return ids, q, ft, p
