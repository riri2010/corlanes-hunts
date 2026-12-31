"""Reads MakeHuman's base body (CC0 shapes) and fits it to the game's skeleton: standing straight, arms hanging down, joints where human.js wants them."""
import json, os
import numpy as np

MH = os.environ.get('MH', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'makehuman')) + '/makehuman/data'
HIP, THIGH, SHIN, ANKLE, SHY, UPPER, FORE = 0.95, 0.46, 0.40, 0.09, 1.46, 0.27, 0.265
BONES = ['hips', 'torso', 'neck', 'skull', 'jaw', 'lids', 'hipR', 'kneeR', 'footR', 'hipL', 'kneeL', 'footL', 'shR', 'elR', 'handR', 'shL', 'elL', 'handL'] # R is -x, first in the game's lists

def obj():
    v, vt, f, ft, grp, g = [], [], [], [], [], ''
    for l in open(MH + '/3dobjs/base.obj'):
        p = l.split()
        if not p: continue
        if p[0] == 'v': v.append([float(x) for x in p[1:4]])
        elif p[0] == 'vt': vt.append([float(x) for x in p[1:3]])
        elif p[0] == 'g': g = p[1]
        elif p[0] == 'f': q = [x.split('/') for x in p[1:]]; f.append([int(x[0]) - 1 for x in q]); ft.append([int(x[1]) - 1 for x in q]); grp.append(g)
    return np.array(v) * 0.1, np.array(vt), np.array(f), np.array(ft), np.array(grp)
V0, VT, F, FT, GRP = obj()
_t = {}
def target(name):
    if name not in _t:
        d = np.zeros_like(V0)
        for l in open(f'{MH}/targets/{name}.target'):
            p = l.split()
            if len(p) == 4 and p[0] != '#': d[int(p[0])] = [float(x) * 0.1 for x in p[1:]]
        _t[name] = d
    return _t[name]
SK = json.load(open(MH + '/rigs/default.mhskel')); WT = json.load(open(MH + '/rigs/default_weights.mhw'))['weights']
def person(sex='male', age=0.0, muscle=0.0, weight=0.0, race=(0.5, 0.25, 0.25), extra={}):
    """age 0 young .. 1 old; muscle and weight -1 .. 1; race = caucasian, african, asian"""
    v = V0.copy(); m = ['minmuscle', 'averagemuscle', 'maxmuscle']; w = ['minweight', 'averageweight', 'maxweight']
    for a, ak in (('young', 1 - age), ('old', age)):
        if ak <= 0: continue
        for r, rk in zip(('caucasian', 'african', 'asian'), race): v += target(f'macrodetails/{r}-{sex}-{a}') * rk * ak
        for i in range(3):
            for j in range(3):
                km = max(0, 1 - abs(muscle - (i - 1))); kw = max(0, 1 - abs(weight - (j - 1)))
                if km * kw > 0: v += target(f'macrodetails/universal-{sex}-{a}-{m[i]}-{w[j]}') * km * kw * ak
    for k, x in {'mouth/mouth-angles-up': 0.4, 'mouth/mouth-dimples-in': 0.25, **extra}.items(): v += target(k) * x # everyone looks a little friendly
    return v
def joint(v, name): return v[SK['joints'][name]].mean(0)
def head(v, b): return joint(v, SK['bones'][b]['head'])
def tail(v, b): return joint(v, SK['bones'][b]['tail'])

def group(b):
    s = '' if '.' not in b else b[-1]; n = b.split('.')[0]
    if n in ('root', 'pelvis', 'spine05'): return {'hips': 1}
    if n == 'spine04': return {'hips': 0.5, 'torso': 0.5}
    if n.startswith('spine') or n in ('breast', 'clavicle'): return {'torso': 1}
    if n == 'shoulder01': return {'torso': 0.45, 'sh' + s: 0.55}
    if n.startswith('upperarm'): return {'sh' + s: 1}
    if n.startswith('lowerarm'): return {'el' + s: 1}
    if n.startswith(('wrist', 'metacarpal', 'finger')): return {'hand' + s: 1}
    if n == 'neck01': return {'torso': 0.5, 'neck': 0.5}
    if n in ('neck02', 'neck03'): return {'neck': 1}
    if n.startswith('upperleg'): return {'hip' + s: 1}
    if n.startswith('lowerleg'): return {'knee' + s: 1}
    if n.startswith(('foot', 'toe')): return {'foot' + s: 1}
    if n == 'jaw' or n.startswith('tongue') or n in ('oris05', 'oris06', 'oris07', 'special04'): return {'jaw': 1}
    return {'skull': 1} # the rest of the face
W = np.zeros((len(V0), len(BONES)))
for b, L in WT.items():
    for i, x in L:
        for k, y in group(b).items(): W[i, BONES.index(k)] += x * y
W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
LID = np.zeros(len(V0))
for s in 'LR':
    for i, x in WT['orbicularis03.' + s]: LID[i] = max(LID[i], x)

def rot_to(a, b):
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b); c = a @ b; x = np.cross(a, b); K = np.array([[0, -x[2], x[1]], [x[2], 0, -x[0]], [-x[1], x[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
def fingers(v): # a relaxed curl, done on the T-shaped hand before the arm is turned
    v = v.copy()
    for s in 'LR':
        wr, mid = head(v, 'wrist.' + s), head(v, 'finger3-1.' + s); fwd = mid - wr; fwd /= np.linalg.norm(fwd); across = head(v, 'finger2-1.' + s) - head(v, 'finger5-1.' + s); across -= fwd * (across @ fwd); across /= np.linalg.norm(across)
        ax = across * (-1 if s == 'L' else 1)
        for f in range(1, 6):
            for k in range(3, 0, -1):
                b = f'finger{f}-{k}'; piv = head(v, b + '.' + s); ang = np.radians({1: [6, 8, 14], 2: [16, 24, 16], 3: [22, 28, 18], 4: [26, 30, 18], 5: [28, 30, 18]}[f][k - 1]); axis = ax if f > 1 else fwd * (-0.7 if s == 'L' else 0.7) + ax * 0.5; axis = axis / np.linalg.norm(axis)
                w = np.zeros(len(v))
                for q in range(k, 4):
                    for i, x in WT.get(f'finger{f}-{q}.{s}', []): w[i] += x
                a = ang * np.clip(w, 0, 1)[:, None]; p = v - piv; v = piv + p * np.cos(a) + np.cross(axis, p) * np.sin(a) + axis * (p @ axis)[:, None] * (1 - np.cos(a))
    return v

def mouth_(o): u, l = (o[np.unique(F[GRP == f'helper-{k}-teeth'])] for k in ('upper', 'lower')); return np.array([0, (u[:, 1].min() + l[:, 1].max()) / 2, u[:, 2].max()])
def fit(v, sex):
    """returns the fitted vertices. The female joints sit at 0.9 of the male shoulder width and 1.05 of the hip width, like human.js"""
    v = v - 0; v[:, 1] -= v[F[GRP == 'body']].reshape(-1, 3)[:, 1].min(); v = fingers(v); body = np.unique(F[GRP == 'body']); H = v[body, 1].max(); S = 1.83 / H; v = v * S
    j = lambda b: head(v, b); sx, hx = 0.191 * (0.9 if sex == 'female' else 1), 0.095 * (1.05 if sex == 'female' else 1); T = {}
    hipm = (j('upperleg01.L') + j('upperleg01.R')) / 2; shm = (j('upperarm01.L') + j('upperarm01.R')) / 2
    def seg(name, a, b, A, B, k=1.0): # maps the line a-b onto A-B; across it, k
        d, D = b - a, B - A; R = rot_to(d, D); u = D / np.linalg.norm(D); sc = np.linalg.norm(D) / np.linalg.norm(d); M = (np.eye(3) * k + np.outer(u, u) * (sc - k)) @ R; T[name] = (M, A - M @ a)
    zc = 0.0
    for s, sg in (('R', -1), ('L', 1)):
        seg('hip' + s, j('upperleg01.' + s), j('lowerleg01.' + s), np.array([sg * hx, HIP, zc]), np.array([sg * hx, HIP - THIGH, zc]))
        seg('knee' + s, j('lowerleg01.' + s), j('foot.' + s), np.array([sg * hx, HIP - THIGH, zc]), np.array([sg * hx, ANKLE, zc]))
        T['foot' + s] = (np.eye(3), np.array([sg * hx, ANKLE, zc]) - j('foot.' + s))
        seg('sh' + s, j('upperarm01.' + s), j('lowerarm01.' + s), np.array([sg * sx, SHY, zc]), np.array([sg * sx, SHY - UPPER, zc]))
        seg('el' + s, j('lowerarm01.' + s), j('wrist.' + s), np.array([sg * sx, SHY - UPPER, zc]), np.array([sg * sx, SHY - UPPER - FORE, 0.004]))
        R = rot_to(j('finger3-1.' + s) - j('wrist.' + s), np.array([0, -1.0, 0.02])); T['hand' + s] = (R, np.array([sg * sx, SHY - UPPER - FORE, 0.004]) - R @ j('wrist.' + s))
    kx = sx / ((j('upperarm01.L') - j('upperarm01.R'))[0] / 2); ky = (SHY - HIP) / (shm - hipm)[1]; khx = hx / ((j('upperleg01.L') - j('upperleg01.R'))[0] / 2)
    M = np.diag([kx, ky, 1.0]); M[2, 1] = -(shm - hipm)[2] / (shm - hipm)[1]; zz = np.array([0, HIP, 0.0]); T['torso'] = (M, zz - M @ hipm); Mh = np.diag([(1 + khx) / 2, ky, 1.0]); T['hips'] = (Mh, zz - Mh @ hipm)
    tor = lambda p: T['torso'][0] @ p + T['torso'][1]
    top = v[body, 1].max(); hb = j('head'); headM = np.eye(3); eye = (j('eye.L') + j('eye.R')) / 2; T['skull'] = (headM, np.array([0, 1.83 - top, tor(j('neck01'))[2] - j('neck01')[2] - 0.012])); sk = lambda p: p + T['skull'][1]
    T['jaw'] = T['lids'] = T['skull']; seg('neck', j('neck01'), hb, tor(j('neck01')), sk(hb))
    out = np.zeros_like(v)
    for i, b in enumerate(BONES): out += W[:, i:i + 1] * (v @ T[b][0].T + T[b][1])
    info = dict(S=S, hip=hipm, sh=shm, kx=kx, ky=ky, khx=khx, eyeL=(eyb := out[np.unique(F[GRP == 'helper-l-eye'])]).min(0) / 2 + eyb.max(0) / 2, eyeR=float((eyb.max(0) - eyb.min(0))[:2].mean() / 2), mouth=mouth_(out), jaw=sk(j('jaw')), neck=tor(j('neck01')), skull=sk(hb), legs=[np.linalg.norm(j('lowerleg01.L') - j('upperleg01.L')), np.linalg.norm(j('foot.L') - j('lowerleg01.L'))], arms=[np.linalg.norm(j('lowerarm01.L') - j('upperarm01.L')), np.linalg.norm(j('wrist.L') - j('lowerarm01.L'))])
    return out, info
