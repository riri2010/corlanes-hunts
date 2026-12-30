"""Every four-legged animal in the game: deer, bears, wolves, Hank, Cash, Rocket the cat, cows, horses...
Each one is sculpted with soft-blended shapes (sculpt.py), thinned out by Blender, painted per corner and skinned to a small skeleton.
They all go into one file, assets/models/animals.bin (gzip), read by src/entities/animalModels.js.

    python animals.py                 every animal (4 at a time)
    python animals.py whitetail hank  only these, the others keep the version they had (cached in tools/creatures/out)

Sizes are metres. `S` blows every animal up to the same length while sculpting, so a cat gets as much detail as a moose.
"""
import gzip, json, math, os, pickle, sys, time
import numpy as np
from multiprocessing import Pool
from scipy.spatial import cKDTree
from sculpt import *

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, 'out'); DST = os.path.join(HERE, '../../assets/models/animals.bin')
BONES = ['body', 'neck', 'head', 'jaw', 'ear.L', 'ear.R', 'fhip.L', 'fhip.R', 'fknee.L', 'fknee.R', 'ffoot.L', 'ffoot.R', 'bhip.L', 'bhip.R', 'bknee.L', 'bknee.R', 'bfoot.L', 'bfoot.R', 'tail', 'tail2']
C = lambda h: hexrgb(h) if isinstance(h, int) else v3(h)
def pal(back, side, belly, leg, foot=None, face=None, muzzle=None, ear=None, inner=0xb89a88, tail=None, neck=None, throat=None, nose=0x14100e, rim=0x1a120c, ring=None, hoof=0x1c1713, chest=None):
    side = C(side); return dict(back=C(back), side=side, belly=C(belly), leg=C(leg), foot=C(foot if foot is not None else leg), face=C(face if face is not None else side), muzzle=C(muzzle if muzzle is not None else side), ear=C(ear if ear is not None else side), inner=C(inner), tail=C(tail if tail is not None else side), neck=C(neck if neck is not None else side), throat=C(throat if throat is not None else belly), nose=C(nose), rim=C(rim), ring=None if ring is None else C(ring), hoof=C(hoof), chest=None if chest is None else C(chest))

# L length, H height of the middle of the body, G half its depth, w its width compared with that, T length of the head (metres)
D = {}
def animal(k, **p): D[k] = p
deer = dict(fam='deer', w=0.66, leg=0.034, hoof=1)
animal('whitetail', **deer, L=1.42, H=0.92, G=0.27, neck=0.42, head=0.27, T=0.34, pitch=22, ears=(0.19, 0.085), fur=0.008, tail=('flag', 0.27), pal=pal(0x5f452c, 0x86633f, 0xefe8da, 0x9a7650, 0x8a6a48, 0x7c5d3e, 0x54412f, 0x6e5238, 0xe0d0c0, 0x7a5a3a, throat=0xf0eadc, ring=0xe8dcc6),
       coats=dict(winter=pal(0x453c33, 0x6e6255, 0xe9e4da, 0x7e6c58, 0x74644f, 0x63574a, 0x453a30, 0x574a3d, 0xd8ccbe, 0x5e5042, throat=0xece6da, ring=0xded4c4)))
animal('muledeer', **deer, L=1.48, H=0.98, G=0.3, neck=0.42, head=0.28, T=0.37, pitch=22, ears=(0.27, 0.11), fur=0.009, tail=('rope', 0.2), pal=pal(0x6a5844, 0x8f7a62, 0xe2dacb, 0x98846a, 0x8a765e, 0xb4a692, 0x5a4c40, 0x7c6a58, 0xd8ccc0, 0xece6da, throat=0xe0d8ca, ring=0xe0d6c6),
       coats=dict(winter=pal(0x4c453d, 0x73695d, 0xdcd6ca, 0x7c7060, 0x706454, 0x9d9486, 0x463d35, 0x625850, 0xccc2b8, 0xe6e0d6, throat=0xdad2c6, ring=0xd6cec0)))
animal('elk', **{**deer, 'w': 0.68}, L=2.05, H=1.38, G=0.43, neck=0.42, head=0.3, T=0.5, pitch=18, ears=(0.24, 0.1), fur=0.012, mane=0.05, tail=('stub', 0.13), pal=pal(0x9c7a50, 0xb08d60, 0x5e412a, 0x4e3524, 0x3c2a1e, 0x4e3524, 0x2c1e16, 0x5c4028, 0xb8a084, 0xe0cfa8, neck=0x4a301e, throat=0x3a2618))
animal('moose', **{**deer, 'w': 0.66, 'leg': 0.036}, L=2.4, H=1.72, G=0.52, neck=0.32, head=0.33, T=0.78, pitch=26, hump=0.55, ears=(0.27, 0.12), fur=0.03, mane=0.05, bell=1, tail=('stub', 0.12), pal=pal(0x35271b, 0x2b1f16, 0x1e1610, 0x8f8069, 0x7c6e58, 0x3a2a1e, 0x574638, 0x4a382a, 0x8a7866, 0x2b1f16))
animal('caribou', **{**deer, 'w': 0.72}, L=1.62, H=1.05, G=0.33, neck=0.4, head=0.29, T=0.42, pitch=22, ears=(0.15, 0.075), fur=0.02, mane=0.07, tail=('stub', 0.14), bighoof=1.25, pal=pal(0x4e4035, 0x66564a, 0xe2dacb, 0x54463b, 0x453a31, 0x5a4b40, 0xb0a698, 0x7c6e62, 0xc8bcae, 0xeae4d8, neck=0xe2dacc, throat=0xeae4d8))
animal('pronghorn', **{**deer, 'leg': 0.028, 'w': 0.72}, L=1.2, H=0.9, G=0.22, neck=0.4, head=0.26, T=0.3, pitch=22, ears=(0.15, 0.06), fur=0.008, mane=0.02, tail=('stub', 0.09), pal=pal(0xa87438, 0xbf8a4a, 0xf4eee2, 0xc99a5e, 0xc08e54, 0xb98548, 0x2a201a, 0xb98a52, 0xe8dccc, 0xf6f0e6, throat=0xf2ebde, ring=0x4a3422))
animal('bighorn', **{**deer, 'w': 0.8, 'leg': 0.042}, L=1.25, H=0.95, G=0.3, neck=0.38, head=0.27, T=0.33, pitch=24, ears=(0.1, 0.05), fur=0.009, tail=('stub', 0.09), roman=1, pal=pal(0x6a5139, 0x846a4e, 0xe4dbc9, 0x6a543e, 0x5c4836, 0x7a624a, 0xe6ddcc, 0x7c664e, 0xc8bcae, 0x5a4634, throat=0x9a8266))
animal('mtngoat', **{**deer, 'w': 0.84, 'leg': 0.05}, L=1.22, H=0.9, G=0.3, neck=0.35, head=0.26, T=0.34, pitch=28, hump=0.35, ears=(0.12, 0.05), fur=0.06, mane=0.09, beard=1, pants=1, tail=('stub', 0.1), pal=pal(0xf2ecdf, 0xece5d6, 0xe2d9c8, 0xe9e1d2, 0xded5c4, 0xf0eadd, 0xe4dccc, 0xeee7d9, 0xd8c8b8, 0xeee7d9, hoof=0x1a1613))
animal('bison', fam='bovine', L=2.45, H=1.55, G=0.58, w=0.66, neck=0.3, head=0.34, T=0.66, pitch=52, hump=0.95, leg=0.042, hoof=1, ears=(0.14, 0.07), fur=0.03, mane=0.14, beard=1, pants=1, low=0.5, tail=('rope', 0.5), pal=pal(0x5e4226, 0x47311e, 0x2c1e13, 0x2a1d13, 0x20160f, 0x1f150e, 0x17100c, 0x2a1c12, 0x3a2a20, 0x2a1c12, neck=0x2e1f13, throat=0x1c130d))
bear = dict(fam='bear', w=0.8, leg=0.075, paw=1)
animal('blackbear', **bear, L=1.32, H=0.82, G=0.46 * 0.86, neck=0.25, head=0.3, T=0.37, pitch=8, ears=(0.12, 0.11), fur=0.035, tail=('stub', 0.1), pal=pal(0x17130f, 0x1b1612, 0x15110e, 0x15110e, 0x110e0b, 0x1c1713, 0x8a6847, 0x1b1612, 0x2a221c))
animal('grizzly', **bear, L=1.72, H=1.05, G=0.6 * 0.86, neck=0.25, head=0.3, T=0.48, pitch=8, hump=0.55, dish=1, ears=(0.13, 0.12), fur=0.05, claws=1.8, tail=('stub', 0.12), pal=pal(0xa07d52, 0x72512f, 0x452e1c, 0x3a281a, 0x2a1d13, 0x8a6540, 0x957048, 0x5e4228, 0x4a3524))
canid = dict(fam='canid', w=0.72, paw=1, leg=0.045)
animal('wolf', **canid, L=1.08, H=0.75, G=0.21, neck=0.4, head=0.3, T=0.29, pitch=4, ears=(0.115, 0.085), fur=0.035, mane=0.06, ruff=1, tuck=0.22, tail=('brush', 0.46), eye=0xc8912e, pal=pal(0x35302c, 0x7a736b, 0xcfc8bd, 0xb0a698, 0xbdb4a8, 0x6e665e, 0xc6beb2, 0x6a5646, 0xa89a8c, 0x5a534c, neck=0x857d74, throat=0xd2cbc0))
animal('coyote', **{**canid, 'leg': 0.036}, L=0.87, H=0.58, G=0.16, neck=0.4, head=0.32, T=0.225, pitch=4, ears=(0.115, 0.075), fur=0.03, mane=0.045, ruff=0.6, tuck=0.26, slim=1, tail=('brush', 0.4), eye=0xc89a34, pal=pal(0x4c3f33, 0x957a5c, 0xd9cbb4, 0xa87e52, 0xb08a5e, 0x9a7850, 0xcdbb9f, 0xa06a3c, 0xcbb8a0, 0x76614c, neck=0x9c8264, throat=0xe0d4c0))
animal('redfox', **{**canid, 'leg': 0.028}, L=0.63, H=0.4, G=0.12, neck=0.4, head=0.3, T=0.17, pitch=2, ears=(0.1, 0.065), fur=0.022, mane=0.03, ruff=0.9, tuck=0.26, slim=1, tail=('brush', 0.42), eye=0xd89a2c, pal=pal(0xa8481a, 0xc65f25, 0xeee6da, 0x2a1b13, 0x17100c, 0xcf6a2c, 0xf0e9de, 0x1c120d, 0xe6d6c4, 0xc05a24, neck=0xc65f25, throat=0xf2ece2))
cat = dict(fam='felid', w=0.74, paw=1, leg=0.045)
animal('cougar', **{**cat, 'leg': 0.055}, L=1.2, H=0.7, G=0.2, neck=0.4, head=0.27, T=0.23, pitch=6, ears=(0.075, 0.075), fur=0.007, tuck=0.16, tail=('long', 0.86), eye=0xb8a04c, pal=pal(0x85603a, 0xb08555, 0xeadfc9, 0xb48a5c, 0xc09a6c, 0xb08555, 0xf0e8d8, 0x4c3626, 0xe0d0bc, 0x9a734a, throat=0xf0e6d4, nose=0xa86a5c, ring=0xe8dcc6))
animal('lynx', **{**cat, 'leg': 0.05}, L=0.76, H=0.5, G=0.15, neck=0.4, head=0.3, T=0.155, pitch=6, ears=(0.075, 0.058), tufts=1, fur=0.028, mane=0.035, ruff=1.4, tuck=0.1, bigpaw=1.5, tail=('bob', 0.12), eye=0xc2a848, pal=pal(0x7c6a56, 0x9b8c79, 0xdcd4c6, 0x9e8f7a, 0xb8ab98, 0x978873, 0xe6dfd2, 0x6a5c4c, 0xcfc4b4, 0x8c7c68, throat=0xe4ddd0, nose=0xa87468, ring=0xe6ded0))
animal('cat', **{**cat, 'leg': 0.026}, L=0.42, H=0.25, G=0.085, neck=0.26, head=0.34, T=0.108, pitch=4, ears=(0.042, 0.042), fur=0.0075, tuck=0.06, tail=('long', 0.33), eye=0xa8bc3c, house=1, pal=pal(0xb05e20, 0xd68a46, 0xf3e7d2, 0xe0a064, 0xf6efe2, 0xdc9450, 0xf8f1e4, 0xc97c3c, 0xe8b8a4, 0xc87a38, throat=0xf6efe2, nose=0xd88a84, rim=0x3a2416, ring=0xf2dcb8))
dog = dict(fam='dog', w=0.8, paw=1, leg=0.056)
animal('hank', **dog, L=0.82, H=0.46, G=0.185, neck=0.3, head=0.36, T=0.285, pitch=6, ears=(0.112, 0.082), fur=0.0065, tuck=0.16, tail=('otter', 0.4), eye=0x5a3318, pal=pal(0xc68a3e, 0xdba656, 0xf0d8a6, 0xdfae62, 0xe8c080, 0xdca858, 0xe4b86e, 0xc98f44, 0xe0b890, 0xd49c4a, throat=0xecd09a, nose=0x1c1512, rim=0x2a1a10),
       coats=dict(black=pal(0x100e0d, 0x181513, 0x1a1715, 0x181513, 0x141210, 0x191614, 0x1d1a17, 0x100e0d, 0x3a302a, 0x141210, nose=0x0a0908, rim=0x060505)))
animal('cash', **{**dog, 'w': 0.9}, L=0.86, H=0.45, G=0.2, neck=0.29, head=0.37, T=0.295, pitch=8, ears=(0.116, 0.085), fur=0.0085, tuck=0.02, old=1, tail=('otter', 0.4), eye=0x4a3a30, pal=pal(0xd8b47c, 0xe6cb98, 0xf4e8cc, 0xe8d2a6, 0xf0e2c4, 0xeadcc0, 0xf4f0e8, 0xdcbc88, 0xe4c4a4, 0xdcbc88, throat=0xf2e6cc, nose=0x3a2a26, rim=0x3a2a20))
animal('basset', **{**dog, 'w': 0.92, 'leg': 0.062}, L=0.92, H=0.33, G=0.19, neck=0.3, head=0.44, T=0.3, pitch=10, ears=(0.27, 0.12), fur=0.005, tuck=0.0, hound=1, tail=('whip', 0.36), eye=0x4a2a14, pal=pal(0x1e1915, 0xa8652c, 0xf6f1e8, 0xf4eee4, 0xf6f1e8, 0xb06c30, 0xf6f1e8, 0x9a5826, 0xd8a890, 0xb27238, throat=0xf6f1e8))
animal('gsp', **{**dog, 'w': 0.74, 'leg': 0.046}, L=0.86, H=0.53, G=0.19, neck=0.33, head=0.37, T=0.27, pitch=6, ears=(0.14, 0.09), fur=0.003, tuck=0.34, slimhead=1, tail=('dock', 0.2), eye=0x8a5a26, pal=pal(0x6e5f57, 0x85776e, 0xb4a99f, 0x9a8c82, 0x8a7a70, 0x4a2a1d, 0x4a2a1d, 0x40241a, 0x9a7a6a, 0x4a2a1d, nose=0x3a2018, rim=0x2a1810))
cow = dict(fam='bovine', w=0.74, hoof=1, leg=0.046)
animal('cow', **cow, L=1.98, H=1.12, G=0.5, neck=0.26, head=0.3, T=0.54, pitch=28, ears=(0.21, 0.12), fur=0.007, tail=('rope', 0.85), udder=1, dewlap=1, pal=pal(0x5e2a18, 0x74351f, 0xefe8dc, 0x74351f, 0xeae2d4, 0xf2ece0, 0xeab8a4, 0x74351f, 0xdca894, 0x74351f, nose=0xd89c8c, rim=0x6a3a28),
       coats=dict(angus=pal(0x12100f, 0x1a1715, 0x1a1715, 0x181513, 0x141210, 0x1a1715, 0x211c1a, 0x181513, 0x2e2622, 0x141210, nose=0x0e0c0b), redangus=pal(0x552010, 0x6c2c16, 0x6c2c16, 0x642814, 0x562212, 0x6c2c16, 0x7c4430, 0x642814, 0x8a5a48, 0x5e2614, nose=0x4a2a22)))
animal('highland', **{**cow, 'w': 0.8}, L=1.86, H=1.02, G=0.48, neck=0.26, head=0.3, T=0.5, pitch=28, ears=(0.2, 0.11), fur=0.09, mane=0.12, fringe=1, pants=1, tail=('rope', 0.75), horns='highland', pal=pal(0x9a4f22, 0xb0622c, 0x9a5426, 0xa85c2a, 0x8c4a20, 0xb86a32, 0xd8a088, 0xb0622c, 0xc88a60, 0xa85a28, nose=0xb87868))
animal('calf', **{**cow, 'w': 0.68, 'leg': 0.036}, L=1.1, H=0.7, G=0.26, neck=0.28, head=0.32, T=0.34, pitch=26, ears=(0.15, 0.085), fur=0.008, tail=('rope', 0.42), pal=pal(0x14110f, 0x1c1816, 0x1c1816, 0x1a1614, 0x151210, 0x1c1816, 0x24201d, 0x1a1614, 0x3a302a, 0x161311, nose=0x100d0c))
animal('horse', fam='horse', w=0.74, hoof=1, leg=0.04, L=1.98, H=1.25, G=0.42, neck=0.37, head=0.28, T=0.62, pitch=42, ears=(0.14, 0.065), fur=0.004, tail=('fall', 0.85), hair=0x15100d, pal=pal(0x46291a, 0x653c24, 0x5c3822, 0x5c3822, 0x15100d, 0x603a24, 0x2a1a12, 0x5a3016, 0x6a5040, 0x15100d),
       coats=dict(paint=pal(0x4a2a18, 0x5e3820, 0xf0e8da, 0xf0e8da, 0xece4d6, 0x5e3820, 0xe0b8a4, 0x5e3820, 0x8a7060, 0x3a2414), grey=pal(0x56544f, 0x6e6b65, 0x7a7770, 0x54514c, 0x3e3b38, 0x5e5b56, 0x46423e, 0x5a5751, 0x8a847c, 0x3a3836)))

# ------------------------------------------------------------------ sculpting one animal
class Beast:
    def __init__(s, name, p):
        s.name, s.p, s.S = name, p, 1.9 / p['L']; s.sc = Sculpt(name); s.sc.defaults.update(k=0.05, fur=p['fur'] * s.S); s.hard = []; s.pal = p['pal']; s.cuts = []; s.eyes = []; s.regions = {}
        L, H, G = p['L'], p['H'], p['G']; nl = p['neck'] * L; s.L, s.H, s.G, s.W = L, H, G, G * p['w']; low = p.get('low', 0)
        j = s.j = {}; j['body'] = v3([0, H, 0]); j['neck'] = v3([0, H + G * 0.45, L * 0.42 - (0.02 * L if low else 0)]); hy, hz = {'deer': (0.86, 0.5), 'horse': (0.88, 0.62), 'bovine': (0.42, 0.88), 'bear': (0.34, 1.0), 'canid': (0.4, 0.86), 'dog': (0.8, 0.62), 'felid': (0.42, 0.84) if s.name != 'cat' else (0.6, 0.78)}[p['fam']] if not low else (-0.1, 0.72); j['head'] = j['neck'] + [0, nl * hy, nl * hz]
        LL = H - G * 0.25; paw = p.get('paw'); x1 = s.W * 0.6 if p['fam'] != 'bear' else s.W * 0.66; x2 = s.W * 0.56 if p['fam'] != 'bear' else s.W * 0.64; s.LL = LL
        j['fhip.L'] = v3([x1, LL, L * 0.32]); j['fknee.L'] = v3([x1, LL * (0.45 if not paw else 0.48), L * 0.325]); j['ffoot.L'] = v3([x1, LL * (0.13 if not paw else 0.16), L * 0.325 - LL * 0.02])
        j['bhip.L'] = v3([x2, LL + G * 0.05, -L * 0.33]); j['bknee.L'] = v3([x2 * 1.12, LL * 0.6, -L * 0.33 + LL * 0.1]); j['bfoot.L'] = v3([x2, LL * (0.33 if not paw else 0.27), -L * 0.37 - LL * (0.17 if p['fam'] != 'bear' else 0.1)])
        j['tail'] = v3([0, H + G * 0.42, -L * 0.485])
        for k in list(j):
            if k.endswith('.L'): j[k[:-2] + '.R'] = j[k] * MX
    def P3(s, p): return v3(p) * s.S
    def ell(s, b, c, r, R=None, sym=False, **k): k['k'] = k.get('k', 0.05); k['fur'] = k.get('fur', s.p['fur']) * s.S; s.sc.ell(b, s.P3(c), s.P3(r), R, sym, **k)
    def cone(s, b, a, c, ra, rb, flat=None, up=(0, 0, 1), sym=False, **k): k['k'] = k.get('k', 0.05); k['fur'] = k.get('fur', s.p['fur']) * s.S; s.sc.cone(b, s.P3(a), s.P3(c), ra * s.S, rb * s.S, flat, up, sym, **k)
    def tube(s, b, pts, r, sym=False, **k):
        for i in range(len(pts) - 1): s.cone(b if isinstance(b, str) else b[min(i, len(b) - 1)], pts[i], pts[i + 1], r[i], r[i + 1], sym=sym, **k)
    def cut(s, *a, **k): s.cuts.append((a, k))
    def horn(s, b, pts, radii, color, gloss=0.4, sym=True, **k):
        n0 = len(s.sc.hard); s.sc.horn(b, [s.P3(q) for q in pts], [r * s.S for r in radii], color, sym=sym, **k); s.take(n0, gloss)
    def ball(s, b, c, r, color, gloss=0.4, sym=False, **k): n0 = len(s.sc.hard); s.sc.ball(b, s.P3(c), v3(r) * s.S if hasattr(r, '__len__') else r * s.S, color, sym=sym, **k); s.take(n0, gloss)
    def take(s, n0, gloss, fur=0):
        for h in s.sc.hard[n0:]: s.hard.append((*h, gloss, fur))
        del s.sc.hard[n0:]

    # ------------------------------ body, neck, legs, tail
    def torso(s):
        p, L, H, G, W, q = s.p, s.L, s.H, s.G, s.W, s.pal; tuck = p.get('tuck', 0.08); hump = p.get('hump', 0); f = p['fam']; col = dict(color=q['side'])
        heavy = f in ('bear', 'bovine')
        s.ell('body', [0, H - 0.04 * G, 0.17 * L], [W * 0.98, G * 0.98, L * 0.27], k=0.09, **col)  # ribs
        s.ell('body', [0, H - (0.0 if heavy else -tuck * 0.45) * G - (0.1 * G if f == 'bovine' else 0), -0.09 * L], [W * (1.0 if heavy else 0.93), G * (0.96 if heavy else 0.92 - tuck * 0.75) * (1.08 if f == 'bovine' else 1), L * 0.27], k=0.09, **col)  # belly
        s.ell('body', [0, H + 0.13 * G, -0.35 * L], [W * 0.84, G * 0.74, L * 0.155], k=0.09, **col)  # pelvis
        s.cone('body', [0, H + 0.62 * G, -0.36 * L], [0, H + 0.66 * G, 0.27 * L], W * 0.42, W * 0.4, k=0.08, **col)  # back
        s.ell('body', [0, H + (0.5 + hump * 0.28) * G, 0.25 * L], [W * (0.45 + hump * 0.12), G * (0.44 + hump * 0.34), L * (0.14 + hump * 0.16)], k=0.08 + hump * 0.1, fur=p['fur'] * (1 + hump), **col)  # withers, hump
        s.ell('body', [0, H - 0.2 * G, 0.4 * L], [W * 0.66, G * 0.62, L * 0.1], k=0.08, fur=p.get('mane', p['fur']), color=q['chest'] if q['chest'] is not None else q['throat'] * 0.5 + q['side'] * 0.5)  # breast
        s.ell('body', [W * 0.55, H - 0.02 * G, 0.31 * L], [W * 0.4, G * 0.78, L * 0.105], rot(rx=-12), True, k=0.05, **col)  # shoulders
        s.ell('body', [W * 0.46, H + 0.02 * G, -0.335 * L], [W * 0.45, G * 0.8, L * 0.125], rot(rx=14), True, k=0.06, **col)  # haunches
        if f in ('deer', 'horse', 'bovine'): s.ell('body', [W * 0.4, H + 0.56 * G, -0.29 * L], [W * 0.18, G * 0.16, L * 0.05], None, True, k=0.05, **col)  # hip bones
        if p.get('dewlap'): s.cone('neck', [0, H - 0.45 * G, 0.44 * L], [0, H + 0.35 * G, 0.6 * L], 0.16 * G, 0.1 * G, flat=(0.35, 1.5), k=0.05, color=q['neck'])
        if p.get('udder'): s.ell('body', [0, H - 0.98 * G, -0.24 * L], [W * 0.42, G * 0.2, L * 0.085], k=0.05, fur=0, color=0xd9a092); [s.cone('body', [W * 0.2, H - 1.1 * G, z * L], [W * 0.21, H - 1.28 * G, z * L], 0.014, 0.011, sym=True, k=0.01, fur=0, color=0xd08c80) for z in (-0.27, -0.21)]
    def neck(s):
        p, G, W, q, L = s.p, s.G, s.W, s.pal, s.L; N, Hd = s.j['neck'], s.j['head']; f = p['fam']; T = p['T']; m = p.get('mane', p['fur']); d = Hd - N; u = d / np.linalg.norm(d); c = lambda t, y=0, z=0: N + d * t + [0, y * G, z * G]
        base, end = {'deer': (0.6, 0.2), 'horse': (0.78, 0.225), 'bovine': (0.74, 0.27), 'bear': (0.8, 0.3), 'canid': (0.66, 0.25), 'dog': (0.62, 0.245), 'felid': (0.62, 0.3)}[f]; mb = 1 + min(0.1, (m - p['fur']) / G * 0.35)
        if s.name == 'moose': base, end = 0.72, 0.2
        if s.name == 'cash': end = 0.27
        r = [base * G * mb, 0, end * T * mb]; r[1] = r[0] * 0.42 + r[2] * 0.58; s.neckR = r; flat = (0.72, 1.0) if f in ('deer', 'horse', 'bovine') else (0.9, 1.0)
        s.cone('neck', c(-0.12, -0.38, -0.45), c(0.42, -0.02, 0.03), r[0], r[1], flat, k=0.09, fur=m, color=q['neck'])
        s.cone('neck', c(0.42, -0.02, 0.03), c(0.98, -0.02, -0.06), r[1], r[2], flat, k=0.07, fur=m, color=q['neck'])
        if p.get('mane') and f == 'deer': s.cone('neck', c(0.1, -0.5, 0.2), c(0.72, -0.18, 0.18), r[1] * 0.75, r[2] * 0.7, k=0.06, fur=m * 1.25, color=q['throat'])
        if p.get('ruff') and f in ('canid', 'felid'): s.ell('neck', c(0.72, 0, 0), [G * 0.62 * min(1.15, p['ruff']), G * 0.62, G * 0.42], rot(rx=20), k=0.05, fur=m, color=q['neck'])
        if s.name == 'bison': s.ell('neck', c(0.2, 0.05, 0), [W * 0.9, G * 0.85, L * 0.12], k=0.09, fur=m, color=q['neck'])
    def legs(s):
        p, L, H, G, W, q, LL, S = s.p, s.L, s.H, s.G, s.W, s.pal, s.LL, s.S; f = p['fam']; lt = p['leg'] * L; j = s.j; paw = p.get('paw'); pants = p.get('pants', 0); lf = p['fur'] * (0.55 if not pants else 1)
        mix2 = q['side'] * 0.45 + q['leg'] * 0.55; b = f == 'bear'
        for F in (1, 0):
            h, k, a = (j['fhip.L'], j['fknee.L'], j['ffoot.L']) if F else (j['bhip.L'], j['bknee.L'], j['bfoot.L']); n = 'f' if F else 'b'; x = a[0]
            if F:
                s.cone(n + 'hip.L', h + [0, G * 0.1, -0.01 * L], h * 0.45 + k * 0.55, lt * (1.75 if not b else 1.7), lt * 1.15, sym=True, k=0.06, color=mix2)
                s.cone(n + 'hip.L', h * 0.45 + k * 0.55, k, lt * 1.15, lt * (0.78 if not paw else 0.92), sym=True, k=0.03, fur=lf, color=q['leg'])
                s.ell(n + 'hip.L', h * 0.62 + k * 0.38 + [0, 0, -lt * 0.7], [lt * 0.75, (h[1] - k[1]) * 0.4, lt * 0.9], None, True, k=0.04, color=mix2)  # elbow, forearm muscle
                s.ell(n + 'knee.L', k + [0, 0, lt * 0.08], [lt * 0.72, lt * 0.95, lt * 0.74] if not paw else [lt * 0.85, lt * 0.9, lt * 0.85], None, True, k=0.02, fur=lf, color=q['leg'])
                s.cone(n + 'knee.L', k, a, lt * (0.6 if not paw else 0.85), lt * (0.5 if not paw else 0.8), sym=True, k=0.02, fur=lf, color=q['leg'])
            else:
                s.cone(n + 'hip.L', h + [-W * 0.05, 0, 0], k, lt * (2.5 if f != 'horse' else 3.0), lt * 1.35, (0.62, 1.0), sym=True, k=0.07, color=mix2)
                s.ell(n + 'hip.L', h * 0.5 + k * 0.5 + [0, -LL * 0.02, -L * 0.045], [lt * 1.0, LL * 0.2, L * 0.062], rot(rx=10), True, k=0.05, color=mix2)  # back of the thigh
                m = k * 0.45 + a * 0.55; s.cone(n + 'knee.L', k, m, lt * 1.3, lt * 0.82, sym=True, k=0.04, fur=lf, color=q['leg']); s.cone(n + 'knee.L', m, a, lt * 0.82, lt * 0.6 if not paw else lt * 0.75, sym=True, k=0.02, fur=lf, color=q['leg'])
                s.cone(n + 'knee.L', m + [0, 0, -lt * 0.35], a + [0, LL * 0.012, -lt * 0.45], lt * 0.3, lt * 0.36, sym=True, k=0.015, fur=lf, color=q['leg'])  # hamstring to the point of the hock
            if pants: s.cone(n + 'knee.L', k + [0, LL * 0.08, 0], [x, LL * 0.2, k[2] * 0.5 + a[2] * 0.5], lt * 1.5, lt * 1.15, sym=True, k=0.04, fur=p.get('mane', p['fur']) * 0.8, color=q['leg'])
            end = (0.0 if F else 0.03) * LL
            if not paw:
                bh = p.get('bighoof', 1) * (1.12 if f in ('bovine', 'horse') else 1); hh = lt * 1.15 * bh; fet = v3([x, hh * 1.75, a[2] + end + (0 if F else LL * 0.02)]); toe = v3([x, hh * 0.45, fet[2] + lt * 0.5])
                s.cone(n + ('foot.L' if not F else 'knee.L'), a, fet, lt * 0.5, lt * 0.46, sym=True, k=0.02, fur=lf, color=q['leg'] * 0.4 + q['foot'] * 0.6)
                s.ell(n + 'foot.L', fet + [0, 0, -lt * 0.04], [lt * 0.56, lt * 0.6, lt * 0.62], None, True, k=0.02, fur=lf * (1 if f != 'horse' else 2), color=q['foot'])
                s.cone(n + 'foot.L', fet, toe + [0, hh * 0.35, 0], lt * 0.46, lt * 0.5, sym=True, k=0.02, fur=lf, color=q['foot'])
                if f == 'horse': s.cone(n + 'foot.L', toe + [0, hh * 0.3, 0], toe + [0, -hh * 0.42, lt * 0.18], lt * 0.56 * bh, lt * 0.74 * bh, sym=True, k=0.006, fur=0, color=q['hoof'], tag='hoof')
                else:
                    for sx in (-1, 1): s.cone(n + 'foot.L', toe + [sx * lt * 0.26 * bh, hh * 0.22, -lt * 0.05], toe + [sx * lt * 0.3 * bh, -hh * 0.2, lt * 0.42 * bh], lt * 0.32 * bh, lt * 0.24 * bh, (0.95, 1.5), (0, 1, 0), sym=True, k=0.004, fur=0, color=q['hoof'], tag='hoof'); s.ell(n + 'foot.L', fet + [sx * lt * 0.26, -lt * 0.3, -lt * 0.6], [lt * 0.13, lt * 0.2, lt * 0.13], None, True, k=0.006, fur=0, color=q['hoof'], tag='hoof')
            else:
                pw = lt * (1.0 if not b else 1.12) * p.get('bigpaw', 1); ph = pw * 0.62; c0 = v3([x, ph * 0.95, a[2] + (lt * 0.35 if F else (LL * 0.05 + lt * 0.3))]); bone = n + 'foot.L'
                if not F: s.cone(bone, a, c0 + [0, ph * 0.35, -pw * 0.2], lt * 0.68, lt * 0.62, sym=True, k=0.02, fur=lf, color=q['leg'] * 0.5 + q['foot'] * 0.5)
                else: s.cone(bone, a, c0 + [0, ph * 0.1, 0], lt * 0.78, lt * 0.72, sym=True, k=0.02, fur=lf, color=q['leg'] * 0.5 + q['foot'] * 0.5)
                s.ell(bone, c0 + [0, -ph * 0.05, pw * 0.28], [pw * 0.92, ph * 0.86, pw * (1.0 if not b else 1.25)], None, True, k=0.02, fur=lf, color=q['foot'])
                for i, tx in enumerate((-0.6, -0.21, 0.21, 0.6)):
                    fz = pw * (1.12 if abs(tx) < 0.5 else 0.92) * (1.12 if b else 1); s.ell(bone, c0 + [tx * pw, -ph * 0.33, fz], [pw * 0.235, ph * 0.56, pw * 0.42], None, True, k=0.006, fur=lf * 0.6, color=q['foot'])
                    if not (f == 'felid'): cl = p.get('claws', 1) * (1 if not b else 1.5); s.horn(bone, [c0 + [tx * pw, -ph * 0.22, fz + pw * 0.33], c0 + [tx * pw, -ph * 0.38, fz + pw * (0.4 + 0.16 * cl)], c0 + [tx * pw, -ph * 0.78, fz + pw * (0.42 + 0.24 * cl)]], [pw * 0.085, pw * 0.07, pw * 0.02], 0x2a221c if not b or s.name == 'blackbear' else 0x8a7a60, sides=5, seg=3)
    def tail(s):
        p, L, G, q = s.p, s.L, s.G, s.pal; kind, n = p['tail']; t = s.j['tail']; dn = lambda a, r, x=0: t + [x, -math.cos(a) * r, -math.sin(a) * r]; tc = q['tail']; f = p['fur']; s.j['tail2'] = t + [0, -n * 0.38, -n * 0.24]; b2 = ['tail', 'tail', 'tail2', 'tail2', 'tail2', 'tail2']
        s.cone('body', t + [0, -0.02 * G, 0.06 * L], t, 0.2 * G, 0.12 * G, k=0.05, color=q['side'])
        path = lambda *c: [t + [0, y * n, z * n] for y, z in c]
        if kind == 'flag': s.cone('tail', t, t + [0, -n * 0.45, -n * 0.22], 0.035 * L * 0.5, 0.05 * L * 0.55, (1.35, 0.5), sym=False, k=0.02, fur=0.035, color=tc); s.cone('tail2', t + [0, -n * 0.45, -n * 0.22], t + [0, -n, -n * 0.26], 0.05 * L * 0.55, 0.012, (1.35, 0.5), k=0.02, fur=0.035, color=tc)
        elif kind == 'stub': s.cone('tail', t, t + [0, -n * 0.8, -n * 0.45], 0.1 * G, 0.07 * G, (1.2, 0.8), k=0.02, fur=max(f, 0.015), color=tc); s.cone('tail2', t + [0, -n * 0.75, -n * 0.42], t + [0, -n, -n * 0.45], 0.07 * G, 0.03 * G, k=0.02, fur=max(f, 0.015), color=tc)
        elif kind == 'bob': s.cone('tail', t, t + [0, -n * 0.3, -n * 0.75], 0.14 * G, 0.13 * G, k=0.02, color=tc); s.cone('tail2', t + [0, -n * 0.3, -n * 0.75], t + [0, -n * 0.5, -n], 0.13 * G, 0.1 * G, k=0.02, color=0x16110e)
        elif kind == 'brush': s.tube(b2, path((0, 0), (-0.2, -0.17), (-0.45, -0.3), (-0.72, -0.37), (-0.92, -0.39), (-1.0, -0.39)), [0.1 * G, 0.2 * G, 0.33 * G, 0.35 * G, 0.2 * G, 0.05 * G], k=0.03, fur=p.get('mane', f) * 1.1, color=tc)
        elif kind == 'long': s.tube(b2, path((0, 0), (-0.2, -0.13), (-0.42, -0.24), (-0.66, -0.33), (-0.87, -0.45), (-1.0, -0.6)), [r * G for r in ((0.17, 0.155, 0.14, 0.135, 0.135, 0.11) if not p.get('house') else (0.15, 0.14, 0.135, 0.13, 0.125, 0.09))], k=0.02, fur=f * 1.2, color=tc)
        elif kind == 'otter': s.tube(b2, path((0, 0), (-0.2, -0.2), (-0.42, -0.36), (-0.66, -0.48), (-0.88, -0.56), (-1.0, -0.6)), [r * G for r in (0.24, 0.225, 0.19, 0.15, 0.1, 0.045)], k=0.02, fur=f * 1.3, color=tc)
        elif kind == 'whip': s.tube(b2, path((0, 0), (-0.1, -0.24), (-0.16, -0.5), (-0.06, -0.76), (0.12, -0.94), (0.25, -1.0)), [r * G for r in (0.17, 0.14, 0.11, 0.09, 0.07, 0.04)], k=0.02, color=tc)
        elif kind == 'dock': s.tube(b2, path((0, 0), (-0.25, -0.3), (-0.5, -0.6), (-0.7, -0.9)), [r * G for r in (0.16, 0.13, 0.1, 0.06)], k=0.02, color=tc)
        elif kind == 'rope':
            r = 0.05 if p['fam'] == 'bovine' else 0.09; s.tube(b2, path((0, 0), (-0.28, -0.09), (-0.5, -0.1), (-0.78, -0.1)), [r * 1.9 * G, r * G, r * 0.8 * G, r * 0.8 * G], k=0.02, fur=f, color=tc)
            tip = C(0xefe8dc) if s.name == 'cow' and s.pal is D['cow']['pal'] else tc * (0.55 if s.name != 'muledeer' else 0.08); s.tube('tail2', path((-0.74, -0.1), (-0.9, -0.1), (-1.02, -0.1)), [r * 0.9 * G, r * 1.9 * G, r * 0.6 * G], k=0.02, fur=0.03, color=tip, tag='tuft')
        elif kind == 'fall': s.tube(b2, path((0, 0), (-0.14, -0.13), (-0.38, -0.19), (-0.68, -0.18), (-0.92, -0.15), (-1.02, -0.14)), [r * G for r in (0.12, 0.17, 0.2, 0.2, 0.13, 0.04)], k=0.03, fur=0.03, color=C(p['hair']), tag='hair')

    # ------------------------------ heads. h(x, up, forward) is a point on the head, in head lengths, tipped down by `pitch`
    def head(s):
        p, q = s.p, s.pal; T = p['T']; s.T = T; a = math.radians(p['pitch']); O = s.j['head']; s.HR = rot(rx=p['pitch'])
        s.h = h = lambda x, u, f: O + s.HR @ (v3([x, u, f]) * T); hr = lambda x, u, f: v3([x, u, f]) * T; R = s.HR; s.j['jaw'] = h(0, -0.1, 0.1); face = dict(color=q['face'], fur=p['fur'] * 0.55); mz = dict(color=q['muzzle'], fur=p['fur'] * 0.3); f = p['fam']
        def E(b, c, r, sym=False, k=0.04, r2=None, **o):
            if o.get('tag') == 'nose': s.pads.append((h(*c), hr(*r)))
            s.ell(b, h(*c), hr(*r), R if r2 is None else R @ r2, sym, k=k * T * s.S, **{**face, **o})
        CO = lambda b, c, d, ra, rb, flat=None, k=0.05, sym=False, **o: s.cone(b, h(*c), h(*d), ra * T, rb * T, flat, R @ v3([0, 1, 0]), sym, k=k * T * s.S, **{**face, **o}); G = lambda c, r, r2=None, sym=True, k=0.008: s.cut('head', h(*c), hr(*r), R if r2 is None else R @ r2, sym, op='-', k=k * T * s.S, noweight=True)
        s.pads = []; nose = dict(color=q['nose'], fur=0, tag='nose'); s.mouth = None; eye = None
        if f in ('deer', 'horse', 'bovine'):
            wm = {'deer': 1.0, 'horse': 0.95, 'bovine': 1.35}[f]; moose = s.name == 'moose'; long_ = 0.62
            E('head', (0, 0.03, -0.02), (0.155 * min(wm, 1.25), 0.165, 0.2)); E('head', (0, 0.1, 0.1), (0.12 * wm, 0.075, 0.16), k=0.06)
            CO('head', (0, -0.005, 0.1), (0, -0.03 + 0.03 * p.get('roman', 0), 0.42), 0.13 * min(wm, 1.2), 0.088 * wm, (0.95, 1.05), k=0.07); CO('head', (0, -0.03 + 0.03 * p.get('roman', 0), 0.42), (0, -0.045, long_), 0.088 * wm, {'deer': 0.076, 'horse': 0.082, 'bovine': 0.092}[f] * wm * (1.35 if moose else 1), (1.05, 1.0 if f != 'horse' else 1.15), k=0.05, **mz)
            E('head', (0.085 * wm, -0.07, 0.06), (0.055 * wm, 0.13 if f != 'horse' else 0.155, 0.16), True, k=0.06)  # cheeks
            CO('jaw', (0, -0.13 if f != 'horse' else -0.17, 0.06), (0, -0.115, 0.4), 0.085 * wm, 0.05 * wm, k=0.05, color=q['face'] * 0.6 + q['throat'] * 0.4); CO('jaw', (0, -0.115, 0.4), (0, -0.118, 0.58), 0.052 * wm, 0.045 * wm, k=0.03, color=q['muzzle'] * 0.6 + q['throat'] * 0.4, fur=p['fur'] * 0.3)
            if moose: E('head', (0, -0.05, 0.56), (0.115, 0.115, 0.13), k=0.06, **mz); E('head', (0, -0.12, 0.62), (0.1, 0.08, 0.08), k=0.05, **mz)
            if f == 'bovine': E('head', (0, -0.05, 0.56), (0.152, 0.108, 0.095), k=0.05, **{**mz, 'color': q['muzzle']}); E('head', (0, -0.03, 0.622), (0.125, 0.075, 0.05), k=0.02, **nose); G((0.07, -0.018, 0.672), (0.024, 0.017, 0.03), rot(ry=25))
            elif f == 'horse': E('head', (0.05, -0.02, 0.585), (0.042, 0.05, 0.065), True, k=0.03, **mz); G((0.068, -0.01, 0.632), (0.018, 0.028, 0.034), rot(ry=30, rz=-20)); E('head', (0, -0.075, 0.625), (0.065, 0.04, 0.05), k=0.03, **mz)
            else:
                w = 1.35 if moose else 1.0; E('head', (0, -0.02 if not moose else -0.055, 0.65), (0.066 * w, 0.05, 0.042), k=0.015, **({**nose, 'color': q['muzzle'] * 0.8} if moose or s.name in ('caribou', 'bighorn', 'mtngoat') else nose)); G((0.044 * w, -0.012 if not moose else -0.045, 0.683), (0.018 * w, 0.014 * w, 0.025), rot(ry=25, rz=-20))
                if s.name in ('bighorn', 'mtngoat', 'caribou'): E('head', (0, -0.035, 0.685), (0.03, 0.022, 0.016), k=0.01, color=0x2a201c, fur=0, tag='nose')
            E('head', (0.112 * min(wm, 1.2), 0.075, 0.1), (0.05, 0.036, 0.07), True, k=0.03)  # brow
            eye = ((0.128 * min(wm, 1.18), 0.035, 0.115), 0.036 if f == 'deer' else 0.036 if f == 'horse' else 0.034, (0.92, 0.08, 0.38), p.get('eye', 0x2c180c), 0.86, 0.6, 0.55); s.mouth = (-0.092, 0.66, {'deer': 0.4, 'horse': 0.47, 'bovine': 0.42}[f], 0.13 * wm)
            if p.get('beard'):
                if f == 'bovine': CO('jaw', (0, -0.16, 0.28), (0, -0.5, 0.2), 0.12, 0.03, k=0.05, fur=0.12, color=q['throat']); E('head', (0, 0.14, 0.02), (0.22, 0.13, 0.19), k=0.07, fur=0.08, color=q['face'])
                else: CO('jaw', (0, -0.14, 0.36), (0, -0.44, 0.26), 0.055, 0.018, k=0.03, fur=0.05, color=q['throat'])
            if p.get('bell'): CO('neck', (0, -0.2, 0.02), (0, -0.55, 0.0), 0.06, 0.028, (0.6, 1.2), k=0.04, fur=0.05, color=q['throat'])
            if p.get('fringe'): E('head', (0, 0.15, 0.08), (0.17, 0.1, 0.17), k=0.06, fur=0.13, color=q['face'] * 1.05)
        elif f in ('canid', 'dog'):
            d = f == 'dog'; br = 1.12 if d else 1.0; hound = p.get('hound', 0); sh = p.get('slimhead', 0) or p.get('slim', 0); mw = (1.36 if d else 0.96) * (0.82 if sh and d else 0.86 if sh else 1); st = 0.5 if not d else 0.43 + 0.05 * (hound or sh); q_ = st - 0.5
            E('head', (0, 0.04, -0.05), (0.2 * br, 0.175 + 0.02 * hound, 0.21)); E('head', (0.07, 0.115, 0.03), (0.075, 0.055, 0.1), True, k=0.06)  # skull, forehead
            E('head', (0.12 * br, -0.03, 0.02), (0.085 * br, 0.115, 0.14), True, k=0.05, color=q['face'] * 0.6 + q['throat'] * 0.4 if p.get('ruff') else q['face'])
            CO('head', (0, -0.015, 0.1), (0, -0.035, 0.34 + q_), 0.115 * mw, 0.096 * mw, (1.0, 1.0), k=0.06); CO('head', (0, -0.035, 0.3 + q_), (0, -0.05, st), 0.096 * mw, 0.082 * mw, (1.0, 1.0), k=0.04, **mz)
            E('head', (0.05 * mw, -0.085 - 0.02 * hound, 0.38 + q_), (0.05 * mw, 0.06 + 0.03 * hound, 0.14), True, k=0.03, **mz)  # lips
            CO('jaw', (0, -0.13, 0.05), (0, -0.142, 0.3 + q_), 0.075 * mw, 0.056 * mw, k=0.03, color=q['throat'] * 0.5 + q['muzzle'] * 0.5, fur=p['fur'] * 0.4); CO('jaw', (0, -0.142, 0.3 + q_), (0, -0.135, 0.47 + q_), 0.056 * mw, 0.042 * mw, k=0.02, color=q['throat'] * 0.5 + q['muzzle'] * 0.5, fur=p['fur'] * 0.3)
            E('head', (0, -0.022, 0.575 + q_), (0.05 * (1.2 if d else 1.0), 0.04, 0.038), k=0.01, **nose); G((0.026, -0.024, 0.61 + q_), (0.012, 0.0105, 0.018), rot(ry=25)); G((0.05, -0.03, 0.59 + q_), (0.012, 0.005, 0.016))
            E('head', (0.085, 0.085, 0.13), (0.05, 0.03, 0.05), True, k=0.03)  # brow
            eye = ((0.088 * br, 0.05 - 0.01 * hound, 0.158), 0.041 if d else 0.035, (0.5, 0.08, 0.86) if d else (0.55, 0.1, 0.83), p.get('eye'), 0.95 if d else 0.88, 0.45, 1); s.mouth = (-0.107 - 0.008 * hound, 0.62 + q_, 0.19 if d else 0.24, 0.13 * mw)
            if hound: E('neck', (0, -0.3, 0.02), (0.1, 0.14, 0.14), k=0.06, color=q['throat'])
        elif f == 'felid':
            hs = p.get('house', 0); E('head', (0, 0.05, -0.06), (0.29, 0.255, 0.3)); E('head', (0.13, -0.045, 0.05), (0.14, 0.13, 0.17), True, k=0.06, color=q['face'] * 0.5 + q['throat'] * 0.5)
            CO('head', (0, 0.03, 0.12), (0, -0.045, 0.31), 0.15, 0.085, (1.0, 0.95), k=0.07); E('head', (0.052, -0.09, 0.315), (0.072, 0.058, 0.07), True, k=0.025, **mz)  # muzzle pads
            CO('jaw', (0, -0.18, 0.05), (0, -0.165, 0.29), 0.09, 0.052, k=0.035, **{**mz, 'color': q['throat']}); E('head', (0, -0.028, 0.372), (0.04, 0.024, 0.022), k=0.008, **nose); G((0.023, -0.038, 0.39), (0.009, 0.006, 0.012)); CO('head', (0, 0.1, 0.16), (0, 0.0, 0.34), 0.055, 0.036, k=0.03)
            E('head', (0.12, 0.125, 0.15), (0.075, 0.03, 0.05), True, k=0.03); eye = ((0.122, 0.055, 0.19), 0.056 if hs else 0.048, (0.42, 0.06, 0.9), p.get('eye'), 0.97, 0.5 if hs else 0.4, 0.45 if hs else 0.8); s.mouth = (-0.128, 0.42, 0.19, 0.16)
            if p.get('ruff'): [CO('head', (0.2, -0.06, -0.02), (0.29, -0.34, 0.0), 0.1, 0.03, (0.6, 1.0), k=0.05, sym=True, fur=0.03, color=q['throat'])]
        else:  # bear
            di = p.get('dish', 0); E('head', (0, 0.03, -0.07), (0.235, 0.2, 0.25), fur=p['fur'] * 0.8); E('head', (0.12, -0.045, -0.01), (0.12, 0.15, 0.19), True, k=0.06, fur=p['fur'] * 0.8); E('head', (0.08, 0.125, 0.0), (0.08, 0.05 + di * 0.012, 0.1), True, k=0.06)
            CO('head', (0, -0.0, 0.12), (0, -0.03, 0.34), 0.13, 0.098, (0.95, 1.0), k=0.07); CO('head', (0, -0.03, 0.32), (0, -0.038 + di * 0.012, 0.5), 0.098, 0.082, (0.95, 0.95), k=0.05, **mz)
            CO('jaw', (0, -0.14, 0.05), (0, -0.137, 0.45), 0.085, 0.048, k=0.03, color=q['muzzle'] * 0.75, fur=p['fur'] * 0.3); E('head', (0, -0.008 + di * 0.01, 0.57), (0.058, 0.043, 0.04), k=0.012, **nose); G((0.028, -0.012 + di * 0.01, 0.604), (0.015, 0.014, 0.02), rot(ry=25)); E('head', (0.092, 0.07, 0.14), (0.05, 0.03, 0.05), True, k=0.03)
            eye = ((0.094, 0.034, 0.17), 0.026, (0.62, 0.1, 0.78), 0x5a3218, 0.96, 0.45, 1); s.mouth = (-0.1, 0.63, 0.14, 0.14)
        (c, r, look, iris, ir, pr, slit) = eye; look = norm(v3(look)); s.eye = dict(c=h(*c), r=r * T, look=R @ look, iris=iris, ir=ir, pr=pr, slit=slit, horiz=f in ('deer', 'horse', 'bovine'))
        # eyelids: a soft rim of skin round the ball, open in front
        B = np.stack([norm(np.cross([0, 1, 0], look)), [0, 0, 0], look], 1); B[:, 1] = np.cross(look, B[:, 0]); B = R @ B; ec = s.eye['c']; s.eye['B'] = B; al = 1.28 if f in ('deer', 'horse', 'canid', 'bovine') else 1.12
        s.ell('head', ec - B[:, 2] * r * T * 0.12, v3([al * 1.1, 1.13, 1.02]) * r * T, B, True, k=r * T * 0.5 * s.S, color=q['rim'], fur=0, tag='lid'); s.cut('head', ec + B[:, 2] * r * T * 0.62, v3([al * 0.98, 0.76 if f != 'bear' else 0.85, 0.8]) * r * T, B, True, op='-', k=r * T * 0.12 * s.S, noweight=True)
        # the mouth: a slit from the lips back to the corner of the jaw
        my, mf, mb, mw = s.mouth; c = (mf + mb) / 2; s.cut('head', h(0, my, c), hr(mw * 1.6, 0.0075, (mf - mb) / 2), R, False, op='-', k=0.004 * T * s.S, noweight=True)
        s.ears()
        if f in ('dog', 'canid', 'bear', 'felid'): s.tongue()
        if f in ('felid', 'canid'): s.whiskers()
        s.horns()
    def tongue(s):
        T = s.T; my, mf, mb, mw = s.mouth; n = 7; V, Fc, Co = [], [], []; w = mw * 0.5
        for i in range(n):
            t = i / (n - 1); f = mb + (mf - mb) * (0.1 + 0.68 * t)
            for x in (-1, -0.5, 0, 0.5, 1): ww = w * math.sqrt(max(0.02, 1 - max(0, (t - 0.7) / 0.3) ** 2)); V.append(s.h(x * ww, my - 0.03 + 0.012 * x * x - 0.002 + 0.012 * math.sin(t * 3), f)); Co.append(C(0xc85a62) * (0.72 + 0.28 * abs(x)))
        for i in range(n - 1):
            for k in range(4): a = i * 5 + k; Fc += [[a, a + 5, a + 6], [a, a + 6, a + 1]]
        V = np.array(V); N = np.tile(s.HR @ v3([0, 1, 0.15]), (len(V), 1)); s.hard.append(('jaw', V * s.S, np.array(Fc), np.array(Co), norm(N), 0.35, 0))
    def whiskers(s):
        T = s.T; f = s.p['fam']; r = np.random.default_rng(3); cat = f == 'felid'
        for i in range(9 if cat else 5):
            u, z = (-0.075 - 0.028 * (i % 3), 0.33 - 0.022 * (i // 3)) if cat else (-0.07 - 0.02 * (i % 2), 0.44 - 0.03 * (i // 2)); x0 = 0.115 if cat else 0.075; ln = (0.42 if cat else 0.2) * (0.75 + 0.25 * r.random()); a = s.h(x0, u, z); d = s.HR @ norm(v3([1, 0.18 - 0.16 * (i % 3), 0.12 - 0.12 * (i // 3)])); w = 0.0035 * T; m = a + d * ln * T * 0.55; e = a + d * ln * T + [0, -0.05 * T, 0]; up = v3([0, w, 0])
            V = np.array([a - up, a + up, m - up * 0.7, m + up * 0.7, e]); Fc = np.array([[0, 2, 3], [0, 3, 1], [2, 4, 3]]); N = np.tile([0, 1.0, 0], (5, 1)); c = C(0xf4f0e8) if cat else C(0x1a1512)
            for V2, F2, b in ((V, Fc, 0), (V * MX, Fc[:, ::-1], 0)): s.hard.append(('head', V2 * s.S, np.r_[F2, F2[:, ::-1]], np.tile(c, (5, 1)), N, 0.5, 0))
    def ears(s):
        p, q, T = s.p, s.pal, s.T; f = p['fam']; ln, wd = p['ears']; R = s.HR; h = s.h; F = v3([0, 0, 1]); furry = p['fur']
        # base on the head, then where the ear points, then which way it opens
        if f == 'dog': base, path, face = (0.19, 0.1, -0.1), [(0, 0, 0), (0.42, 0.1, 0.05), (0.5, -0.5, 0.16), (0.42, -1.0, 0.22)], (1, 0.25, 0.1)
        elif f == 'deer': up = {'muledeer': 0.75, 'moose': 0.75}.get(s.name, 0.55); base, path, face = (0.12, 0.13, -0.1), [(0, 0, 0), (0.42, up * 0.55, -0.12), (0.72, up * 0.95, -0.2), (0.95, up * 1.2, -0.2)], (0.25, 0.1, 1)
        elif f == 'horse': base, path, face = (0.075, 0.17, -0.08), [(0, 0, 0), (0.1, 0.4, 0.02), (0.12, 0.75, 0.05), (0.04, 1.0, 0.1)], (0.45, 0, 1)
        elif f == 'bovine': base, path, face = (0.19, 0.09, -0.08), [(0, 0, 0), (0.4, -0.02, -0.08), (0.75, -0.1, -0.12), (1.0, -0.24, -0.1)], (0.05, -0.15, 1)
        elif f == 'canid': base, path, face = (0.115, 0.17, -0.1), [(0, 0, 0), (0.1, 0.38, 0.0), (0.18, 0.72, 0.02), (0.22, 1.0, 0.04)], (0.45, 0, 1)
        elif f == 'felid': base, path, face = (0.175, 0.2, -0.09), [(0, 0, 0), (0.12, 0.36, 0.0), (0.2, 0.7, 0.01), (0.24, 1.0, 0.02)], (0.4, 0.0, 1)
        else: base, path, face = (0.17, 0.155, -0.14), [(0, 0, 0), (0.12, 0.3, 0.02), (0.2, 0.6, 0.03), (0.25, 0.85, 0.04)], (0.35, 0.05, 1)
        if p.get('hound'): base = (0.19, 0.03, -0.06); path = [(0, 0, 0), (0.2, -0.08, 0.02), (0.22, -0.55, 0.1), (0.1, -1.0, 0.16)]
        if s.name in ('bison', 'highland'): path = [(0, 0, 0), (0.4, -0.12, -0.08), (0.7, -0.3, -0.1), (0.9, -0.5, -0.1)]
        b = h(*base); s.j['ear.L'] = b; s.j['ear.R'] = b * MX; pts = np.array(path) * ln; nt, ns = 9, 8; t = np.linspace(0, 1, nt); from scipy.interpolate import CubicSpline; cs = CubicSpline(np.linspace(0, 1, 4), pts); A = cs(t); Tg = norm(cs(t, 1)); fc = norm(v3(face)); st = f in ('dog',)
        shape = {'dog': lambda u: 0.62 + 0.5 * np.sin(np.pi * np.clip(u * 0.95, 0, 1)) if not p.get('hound') else 0.45 + 0.55 * np.sin(np.pi * np.clip(0.1 + u * 0.72, 0, 1)), 'deer': lambda u: 0.42 + 0.62 * np.sin(np.pi * u ** 0.85), 'horse': lambda u: 0.5 + 0.55 * np.sin(np.pi * u ** 0.8), 'bovine': lambda u: 0.42 + 0.6 * np.sin(np.pi * u ** 0.9), 'canid': lambda u: 1.0 - 0.72 * u ** 1.6, 'felid': lambda u: 1.05 - (0.72 if s.name != 'cougar' else 0.4) * u ** 1.5, 'bear': lambda u: 0.85 + 0.15 * np.sin(np.pi * u)}[f]
        wt = shape(t) * np.sqrt(np.clip(1 - np.clip((t - 0.72) / 0.28, 0, 1) ** 2, 0.0, 1)); wt[-1] = 0.06; cup = {'dog': 0.18, 'deer': 0.85, 'horse': 1.0, 'bovine': 0.7, 'canid': 0.75, 'felid': 0.7, 'bear': 0.55}[f]; V, Nn, Co, Fc = [], [], [], []
        for sheet in (0, 1):
            for i in range(nt):
                sd = norm(np.cross(Tg[i], fc)); nn = norm(np.cross(sd, Tg[i])); nn = nn * np.sign(nn @ fc)
                cu = cup * (1 - 0.35 * t[i])
                for k in range(ns):
                    x = -1 + 2 * k / (ns - 1); w = wt[i] * wd * 0.5; th = wd * 0.09 * (1 - x * x) * (1 - 0.6 * t[i]); ang = x * cu * 1.25; rad = w / max(cu * 1.25, 0.2) * 0.98 if cu > 0.3 else 0
                    if cu > 0.3: o = sd * math.sin(ang) * rad * 1.15 + nn * ((1 - math.cos(ang)) * rad); n_ = norm(-sd * math.sin(ang) + nn * math.cos(ang))
                    else: o = sd * x * w + nn * (-cu * x * x * w + (0.02 * wd * math.sin(k * 2.0))); n_ = norm(nn + sd * x * 0.5)
                    V.append(b + A[i] + o - n_ * (th if sheet else 0)); Nn.append(-n_ if sheet else n_)
                    edge = smooth(0.5, 1, abs(x)); c = (q['ear'] * (1 - 0.28 * t[i]) if sheet else mix(q['inner'] * (0.55 + 0.45 * abs(x)) * (0.6 + 0.4 * t[i]), q['ear'], edge * 0.7)) if not (f == 'dog') else (q['inner'] * 0.9 if (sheet if fc[0] < 0 else not sheet) and False else q['ear'] * (1 - 0.18 * t[i]) * (0.92 + 0.08 * abs(x)))
                    if s.name in ('caribou', 'lynx', 'wolf') and sheet and t[i] > 0.8: c = c * 0.5
                    Co.append(c)
        for sheet in (0, 1):
            o = sheet * nt * ns
            for i in range(nt - 1):
                for k in range(ns - 1): a = o + i * ns + k; Fc += [[a, a + ns, a + ns + 1], [a, a + ns + 1, a + 1]]
        V, Fc, Co, Nn = np.array(V), np.array(Fc), np.array(Co), np.array(Nn); n = np.cross(V[Fc[:, 1]] - V[Fc[:, 0]], V[Fc[:, 2]] - V[Fc[:, 0]]); bad = (n * Nn[Fc].mean(1)).sum(1) < 0; Fc[bad] = Fc[bad][:, ::-1]; ef = furry * (0.45 if f != 'bear' else 0.8)
        s.hard.append(('ear.L', V * s.S, Fc, Co, Nn, 0.92, ef)); s.hard.append(('ear.R', V * MX * s.S, Fc[:, ::-1], Co, Nn * MX, 0.92, ef)); s.earBase = b
        if f != 'dog': s.ell('head', b + v3([0, 0, 0]), v3([wd * 0.42, wd * 0.36, wd * 0.36]), None, True, k=0.05 * T * s.S, color=q['ear'], fur=p['fur'] * 0.6)
        if p.get('tufts'): tip = b + A[-1]; [s.horn('ear.L', [tip - Tg[-1] * 0.01, tip + norm(Tg[-1] + [0.1 * i, 0, 0.05 * i]) * 0.032], [0.0035, 0.0006], 0x0e0b0a, 0.9, sides=4, seg=2) for i in (-1, 0, 1)]
    def horns(s):
        p, T = s.p, s.T; h = s.h
        if s.name == 'pronghorn': b = lambda x, u, f: h(x, u, f); s.horn('head', [b(0.1, 0.14, 0.06), b(0.14, 0.45, 0.08), b(0.17, 0.75, 0.06), b(0.12, 0.98, -0.02), b(0.06, 1.02, -0.1)], [0.026, 0.024, 0.018, 0.011, 0.003], 0x15110f, 0.45, sides=8); s.horn('head', [b(0.145, 0.45, 0.1), b(0.155, 0.58, 0.22), b(0.15, 0.68, 0.25)], [0.02, 0.012, 0.003], 0x15110f, 0.45, sides=6)
        if s.name == 'mtngoat': s.horn('head', [h(0.075, 0.14, -0.03), h(0.095, 0.4, -0.08), h(0.12, 0.62, -0.24), h(0.13, 0.72, -0.4)], [0.021, 0.017, 0.01, 0.002], 0x100d0c, 0.3, ridges=0.05, ridge_n=6)
        if s.name == 'bison': s.horn('head', [h(0.2, 0.12, -0.02), h(0.36, 0.13, -0.02), h(0.42, 0.28, 0.02), h(0.37, 0.42, 0.06)], [0.052, 0.045, 0.026, 0.004], 0x1c1713, 0.4, sides=9, seg=12)
        if p.get('horns') == 'highland': s.horn('head', [h(0.14, 0.17, -0.08), h(0.5, 0.2, -0.02), h(0.95, 0.28, 0.14), h(1.2, 0.62, 0.26), h(1.22, 0.9, 0.3)], [0.042, 0.038, 0.03, 0.017, 0.003], 0xd8c8a4, 0.45, tip=C(0x2a221c), sides=9, seg=16)

    # ------------------------------ colours
    def paint(s, P, N, a, cav, q):
        """a['color'] is the blended colour of the shapes; here come the darker back, the pale belly, dirt, streaks and each coat's own marks"""
        p, L, H, G, W, S = s.p, s.L, s.H, s.G, s.W, s.S; X = P / S; bi = {b: i for i, b in enumerate(s.sc.order)}; w = a['W']; g = lambda *b: sum(w[:, bi[k]] for k in b); body, nk, hd = g('body'), g('neck'), g('head', 'jaw'); legs = 1 - np.clip(body + nk + hd + g('tail', 'tail2') + g('ear.L', 'ear.R'), 0, 1); c = a['color'].copy(); x, y, z = X.T; n = s.name; f = p['fam']; skin = a['fur'] < 0.02 * p['fur'] * S
        v = np.clip(0.45 * N[:, 1] + 0.65 * (y - H) / G, -1.2, 1.2) * body + nk * N[:, 1] + (1 - body - nk) * np.clip(N[:, 1] * 0.6 + 0.1, -1, 1); tors = np.clip(body + nk * 0.8, 0, 1)[:, None]
        nz = fbm(P, 5, 3, 3); nf = fbm(P * [1, 1, 0.35], 26, 3, 5); fine = noise(P, 60, 9); line = v + 0.16 * nz
        c = mix(c, q['back'], (smooth(0.25, 0.95, line)[:, None] * tors) * 0.92); under = smooth(-0.22, -0.72, line)[:, None]; c = mix(c, q['belly'], under * body[:, None]); c = mix(c, q['throat'], smooth(-0.1, -0.7, N[:, 1] + 0.2 * nz)[:, None] * nk[:, None])
        inner = smooth(0.15, 0.75, -N[:, 0] * np.sign(x))[:, None] * legs[:, None] * smooth(0.25, 0.65, y / s.LL)[:, None]; c = mix(c, q['belly'] * 0.7 + q['leg'] * 0.3, inner * 0.7); ex = P / S - s.j['head']; T = s.T; hl = (ex @ s.HR) / T; hx, hu, hf = hl.T; ax = np.abs(hx); top = smooth(0.2, 0.8, N[:, 1])[:, None]; hh = hd[:, None]
        c = mix(c, q['back'], top * hh * smooth(0.5, 0.0, hf)[:, None] * (0.45 if f != 'horse' else 0.3)); B = lambda t: np.clip(t, 0, 1)[:, None]
        dot = lambda u0, f0, r, x0=0: smooth(r, r * 0.55, np.sqrt((ax - x0) ** 2 + (hu - u0) ** 2 + (hf - f0) ** 2))
        # ---- the marks that make each one what it is
        if n == 'whitetail': c = mix(c, C(0xf6f1e6), B(g('tail', 'tail2') * smooth(0.25, -0.3, N[:, 1] * 0.4 - N[:, 2] * -1.0 - 0.0))); c = mix(c, C(0xf4eee2), B(body * smooth(-0.46, -0.52, z / L) * smooth(W * 0.55, W * 0.2, np.abs(x)))); c = mix(c, C(0xefe6d6), B(hd * dot(-0.02, 0.56, 0.09, 0.05) * (hf < 0.625))); c = mix(c, C(0xf4eee2), B(nk * smooth(0.2, 0.8, N[:, 2]) * smooth(0.55, 0.8, (y - s.j['neck'][1]) / (s.j['head'][1] - s.j['neck'][1]))))
        if n in ('muledeer', 'pronghorn', 'elk', 'bighorn', 'caribou'): r = smooth(-0.42, -0.485, z / L + 0.05 * np.maximum(0, (y - H) / G - 0.6)) * body * smooth(-1.0, -0.5, (y - H) / G) * smooth(W * (0.95 if n != 'bighorn' else 0.8), W * 0.6, np.abs(x)); c = mix(c, C({'muledeer': 0xefe9dd, 'pronghorn': 0xfaf6ee, 'elk': 0xe4d2ac, 'bighorn': 0xf2ecdf, 'caribou': 0xf0eade}[n]), B(r))
        if n == 'muledeer': c = mix(c, C(0x3a3028), B(hd * smooth(0.12, 0.2, hu) * smooth(0.22, 0.05, hf) * 0.75)); c = mix(c, C(0x1a1512), B(smooth(-0.78, -0.9, (y - s.j['tail'][1]) / 0.2) * g('tail', 'tail2')))
        if n == 'pronghorn':
            nn = (y - s.j['neck'][1]) / (s.j['head'][1] - s.j['neck'][1]); band = (smooth(0.06, 0.03, np.abs(nn - 0.3)) + smooth(0.06, 0.03, np.abs(nn - 0.62))) * smooth(-0.1, 0.4, N[:, 2]); c = mix(c, C(0xf8f3ea), B(nk * band)); c = mix(c, C(0x1c1512), B(hd * dot(-0.08, 0.02, 0.13, 0.13) * 0.9)); c = mix(c, C(0x241b16), B(hd * smooth(0.2, 0.35, hf) * smooth(0.0, 0.05, hu + 0.03) * 0.85))
            c = mix(c, C(0xf4ede0), B(body * smooth(0.05, -0.12, (y - H) / G + 0.12 * nz) * smooth(0.27, 0.2, z / L) * smooth(-0.33, -0.26, z / L)))
        if n == 'caribou': c = mix(c, C(0xe6dece), B(body * smooth(0.1, 0.04, np.abs((y - H) / G + 0.12)) * smooth(0.36, 0.1, z / L) * smooth(-0.3, -0.1, z / L) * 0.5)); c = mix(c, C(0xe9e3d6), B(legs * smooth(0.13, 0.08, y / s.LL) * 0.8 * (y > 0.045)))
        if n == 'moose': c = mix(c, C(0x7a6248), B(body * smooth(0.55, 0.95, line) * 0.45)); c = mix(c, C(0x8d7c66), B(hd * smooth(0.48, 0.62, hf) * 0.45))
        if n == 'grizzly': c = mix(c, C(0xc8a272), B((body + nk) * smooth(0.2, 0.75, v + 0.45 * nf) * 0.5));
        if n == 'blackbear': c = mix(c, C(0xc8b492), B(body * smooth(0.33, 0.37, z / L) * smooth(0.11, 0.07, np.abs((y - H) / G + 0.35 - np.abs(x) / W * 0.5)) * smooth(0.4, 0.8, N[:, 2]) * 0.6))
        if f == 'bear': c = mix(c, q['face'], B(hd * smooth(0.3, 0.2, hf + 0.4 * np.maximum(0, hu)) * 0.6))
        if n in ('wolf', 'coyote'):
            sad = smooth(0.15, 0.6, line + 0.35 * nf); c = mix(c, q['back'] * 0.8, B((body + nk * 0.7) * sad * 0.75)); c = mix(c, C(0xded6ca) if n == 'wolf' else C(0xe4d8c4), B(hd * (smooth(-0.0, -0.08, hu) * smooth(0.5, 0.3, hf) * 0.75 + dot(0.115, 0.15, 0.05, 0.07) * 0.7))); c = mix(c, C(0x4a4038) if n == 'wolf' else C(0x8a5a34), B(hd * smooth(0.12, 0.3, hf) * smooth(-0.02, 0.03, hu) * smooth(0.075, 0.03, ax) * 0.7)); c = mix(c, C(0x141110), B(smooth(-0.8, -0.95, (y - s.j['tail'][1]) / p['tail'][1]) * g('tail', 'tail2') * 0.9))
        if n == 'redfox': c = mix(c, C(0xf6f1e8), B(hd * smooth(-0.015, -0.05, hu + 0.25 * np.maximum(0, 0.2 - hf)) * 0.97)); c = mix(c, C(0xf6f1e8), B(g('tail', 'tail2') * smooth(-0.8, -0.88, (y - s.j['tail'][1]) / p['tail'][1] + 0.05 * nz))); c = mix(c, C(0x2a1a12), B(hd * smooth(0.03, 0.0, np.abs(ax - 0.06 - (hf - 0.4) * -0.12)) * smooth(0.22, 0.28, hf) * smooth(0.47, 0.42, hf) * smooth(-0.05, -0.01, hu) * 0.55)); c = mix(c, q['side'], B(legs * smooth(0.6, 0.85, y / s.LL)))
        if f == 'felid' and n != 'cat': c = mix(c, C(0x2a1c14), B(hd * smooth(0.022, 0.01, np.abs(ax - 0.115)) * smooth(0.25, 0.28, hf) * smooth(-0.13, -0.1, hu) * smooth(-0.02, -0.05, hu) * 0.85)); c = mix(c, C(0xf6f0e4), B(hd * dot(0.0, 0.24, 0.07, 0.07) * 0.8)); c = mix(c, C(0x1a120e), B(smooth(-0.84, -0.92, (y - s.j['tail'][1]) / p['tail'][1]) * g('tail', 'tail2')))
        if n == 'lynx': sp = smooth(0.38, 0.55, noise(P, 13, 4)); c = mix(c, C(0x4a3c30), B((body + legs) * sp * 0.5 * (1 - under[:, 0]))); c = mix(c, C(0x1a1410), B(hd * smooth(0.03, 0.012, np.abs(ax - 0.27 + 0.1 * (hu + 0.2))) * smooth(-0.06, -0.12, hu) * 0.8))
        if n == 'cat':
            wob = 0.018 * noise(P, 7, 2); st = lambda t: smooth(0.25, 0.6, np.sin(t)); dk = C(0x8a3f12); up_ = smooth(-0.55, -0.1, line)
            c = mix(c, dk, B((body * smooth(0.36, 0.3, z / L)) * st((z / L + wob + 0.05 * np.abs(y - H) / G) * 62) * up_ * 0.88)); c = mix(c, dk, B(body * smooth(0.022, 0.008, np.abs(x) / 1.0) * smooth(0.4, 0.8, N[:, 1]) * 0.7)); c = mix(c, dk, B(legs * st((y / s.LL + wob) * 34) * smooth(0.22, 0.4, y / s.LL) * 0.8)); c = mix(c, dk, B(g('tail', 'tail2') * st(((y + z * 0.0) / L + wob) * 78) * 0.72)); c = mix(c, C(0xf6efe2), B(legs * smooth(0.24, 0.16, y / s.LL)))
            c = mix(c, dk, B(hd * st((ax * 46) + 0.8) * smooth(0.14, 0.2, hu) * smooth(-0.35, -0.1, hf) * smooth(0.2, 0.14, ax) * 0.75)); c = mix(c, dk, B(hd * st((hu - 0.35 * ax) * 60 + 1) * smooth(0.17, 0.22, ax) * smooth(0.12, 0.05, hf) * smooth(0.12, 0.02, hu) * 0.6)); c = mix(c, C(0xf8f2e6), B(hd * np.clip(smooth(-0.02, -0.09, hu) + dot(-0.06, 0.32, 0.14, 0.0), 0, 1) * smooth(0.02, 0.12, hf)))
            c = mix(c, C(0xf8f2e6), B((nk + body * smooth(0.3, 0.4, z / L)) * smooth(0.1, 0.6, N[:, 2]) * smooth(W * 0.75, W * 0.4, np.abs(x))))
        if n == 'cash': c = mix(c, C(0xf7f4ee), B(hd * smooth(0.0, 0.24, hf + 0.05 * nz) * 0.85)); c = mix(c, C(0xf4efe4), B(hd * dot(0.1, 0.14, 0.09, 0.09)))
        if n == 'hank' and q is s.p['pal']: c = mix(c, C(0xf0d49a), B(hd * smooth(-0.04, -0.1, hu) * 0.6)); c = mix(c, C(0xeccb8c), B(body * smooth(-0.3, -0.42, z / L) * smooth(0.2, -0.3, line) * 0.6))
        if n == 'basset':
            blan = smooth(-0.15, 0.25, line + 0.35 * nz) * smooth(0.4, 0.33, z / L + 0.08 * nz) * smooth(-0.55, -0.44, z / L); c = mix(c, C(0xf6f1e8), B((body + nk * 0.9) * (1 - blan) * 0.95)); c = mix(c, C(0xa8652c), B(body * blan * smooth(0.45, 0.05, line + 0.3 * nz))); blaze = smooth(0.05, 0.025, ax) * smooth(-0.25, 0.0, hf); c = mix(c, C(0xf8f4ec), B(hd * np.clip(blaze + smooth(0.24, 0.36, hf + 0.04 * nz), 0, 1))); c = mix(c, C(0xf8f4ec), B(g('tail', 'tail2') * smooth(-0.75, -0.9, (z - s.j['tail'][2]) / p['tail'][1]))); pass
        if n == 'gsp':
            tick = smooth(-0.05, 0.35, noise(P, 34, 6) + 0.35 * noise(P, 15, 2)); c = mix(c, C(0x5a3626), B((body + legs + nk) * tick * 0.7)); pt = smooth(0.12, 0.2, noise(P, [2.4, 2.4, 2.0], 11) - 0.12 + 0.1 * nz) * smooth(-0.3, 0.1, line); c = mix(c, C(0x47281c), B(body * pt * 0.95)); c = mix(c, C(0x47281c), B(nk * smooth(0.55, 0.75, (y - s.j['neck'][1]) / (s.j['head'][1] - s.j['neck'][1]) + 0.1 * nz)))
        if n == 'cow' and q is s.p['pal']: c = mix(c, C(0xf4eee2), B(hd * 0.0 + nk * smooth(0.45, 0.8, N[:, 1] + 0.2 * nz) + body * smooth(-0.8, -1.0, (y - H) / G) * 0.8 + body * smooth(0.3, 0.42, z / L) * smooth(0.1, 0.6, N[:, 2]) * 0.9)); c = mix(c, C(0x74351f), B(hd * dot(0.03, 0.12, 0.1, 0.14) * 0.9)); c = mix(c, C(0x74351f), B(legs * smooth(0.3, 0.4, y / s.LL))); c = mix(c, C(0xf0e9dc), B(legs * smooth(0.36, 0.28, y / s.LL) * (a['tags'].get('hoof', 0) < 0.3)))
        if n == 'horse':
            pq = s.p['coats'].get('paint'); gq = s.p['coats'].get('grey'); c = mix(c, C(p['hair']) if q is s.p['pal'] else q['foot'], B(legs * smooth(0.5, 0.36, y / s.LL) * (0.95 if q is not pq else 0) * (a['tags'].get('hoof', 0) < 0.3)))
            if q is s.p['pal']: c = mix(c, C(0xf2ede4), B(hd * dot(0.1, 0.16, 0.05) + legs * smooth(0.15, 0.11, y / s.LL) * (z < 0) * (x > 0) * (a['tags'].get('hoof', 0) < 0.3)))
            if q is pq: pt = smooth(-0.03, 0.03, noise(P, [1.5, 1.6, 1.5], 21) + 0.12 * nz + 0.02); c = mix(c, C(0xf2ece0), B((body + nk) * pt)); c = mix(c, C(0xf4eee4), B(hd * smooth(0.09, 0.055, ax + 0.03 * nz)))
            if q is gq: bl = smooth(-0.08, -0.3, z / L + 0.1 * nz) * body; sp = smooth(0.42, 0.55, noise(P, 11, 8)); c = mix(c, C(0xe6e2da), B(bl * 0.95)); c = mix(c, C(0x3e3b37), B(bl * sp * 0.95)); c = mix(c, C(0x9a968e), B((body + nk) * (1 - bl) * smooth(0.2, 0.7, noise(P, 9, 3)) * 0.35))
            hr = a['tags'].get('hair', 0); c = mix(c, C({id(pq): 0x3a2414, id(gq): 0x3a3836}.get(id(q), p['hair'])), B(np.clip(hr * 1.4, 0, 1)))
        if s.name == 'bison': c = mix(c, C(0x8a6238), B(body * smooth(0.1, 0.8, line) * smooth(0.45, 0.1, z / L) * 0.75))
        if n in ('highland', 'bison', 'mtngoat'): c = c * (1 + 0.28 * fbm(P * [1, 0.3, 1], 16, 2, 8))[:, None]
        # rings round the eyes, bare skin, dirt on the feet, streaks, hollows
        de = np.minimum(np.linalg.norm(X - s.eye['c'], axis=1), np.linalg.norm(X - s.eye['c'] * MX, axis=1)) / s.eye['r']
        if q['ring'] is not None: c = mix(c, q['ring'], B(smooth(2.3, 1.7, de) * 0.5))
        c = mix(c, q['rim'], B(smooth(1.55, 1.2, de))); pad = s.padmask(X); c = mix(c, q['nose'] if s.name not in ('caribou', 'bighorn', 'mtngoat', 'moose') else C(0x2a201c), B(pad))
        my, mf, mb, mw = s.mouth; ins = smooth(0.016, 0.009, np.abs(hu - my)) * smooth(mf, mf - 0.02, hf) * smooth(mb - 0.02, mb, hf) * hd; c = mix(c, C(0x2a1412), B(ins * 0.9)); k = 1 + 0.17 * nf + 0.07 * fine + 0.1 * nz; k = np.where(skin, 1 + 0.06 * fine, k)
        c = c * k[:, None]; c = c * np.clip(1 + cav * 26, 0.55, 1.18)[:, None]; low_ = smooth(0.0, -0.9, N[:, 1])[:, None]; c = c * (1 - 0.16 * low_ * tors)
        return np.clip(c, 0.004, 1), ins

    # ------------------------------ put together
    def build(s, tris=8200):
        t0 = time.time(); p, sc, S = s.p, s.sc, s.S; s.torso(); s.neck(); s.legs(); s.tail(); s.head()
        if p['fam'] == 'horse':  # mane and forelock
            N, Hd = s.j['neck'], s.j['head']; d = Hd - N; top = [N + d * t + v3([0, a * s.G, b * s.G]) for t, a, b in ((-0.08, 0.5, -0.45), (0.25, 0.4, -0.32), (0.55, 0.32, -0.3), (0.85, 0.28, -0.3), (1.0, 0.26, -0.22))]; side = [q + v3([0.3 * s.G, -0.42 * s.G, 0.12 * s.G]) for q in top]
            for i in range(4): s.cone('neck', top[i], top[i + 1], 0.075 * s.G, 0.075 * s.G, k=0.02, fur=0.03, color=C(p['hair']), tag='hair'); s.cone('neck', (top[i] + top[i + 1]) / 2 + [0.04 * s.G, 0, 0], (side[i] + side[i + 1]) / 2 + [0.02, 0, 0], 0.13 * s.G, 0.04 * s.G, (0.45, 1.3), (0, 0.4, 1), k=0.03, fur=0.03, color=C(p['hair']), tag='hair')
            s.cone('head', s.h(0, 0.19, -0.06), s.h(0.01, 0.14, 0.2), 0.05 * s.T, 0.015 * s.T, (1.4, 0.6), k=0.01, fur=0.02, color=C(p['hair']), tag='hair')
        for a, k in s.cuts: s.ell(*a[:3], *a[3:], **k)
        for b in BONES: sc.bones[b] = (s.j[b] * S, None); sc.order.append(b)
        Hd = s.j['head'] * S; T = s.T * S; fl = v3([0.32 * T, 0.34 * T, 0]); f2 = 0.0052 * T / 0.4 if p['fam'] != 'felid' else 0.0045 * T / 0.36; tip = s.h(0, 0, 0.3) * S; foc = [(np.minimum(Hd, tip) - [0.26 * T, 0.3 * T, 0.2 * T], np.maximum(Hd, tip) + [0.26 * T, 0.2 * T, 0.32 * T], f2)]
        lt = p['leg'] * s.L * S; fy = lt * 2.0
        for k in ('ffoot.L', 'bfoot.L', 'ffoot.R', 'bfoot.R'): c = s.j[k] * S; foc.append(([c[0] - lt * 1.2, 0, c[2] - lt], [c[0] + lt * 1.2, fy, c[2] + lt * 3], lt * 0.085))
        ax = sc.axes(0.0165, foc); D_ = sc.field(ax); V, Fc, _, _ = measure.marching_cubes(D_, 0.0); P = np.stack([np.interp(V[:, i], np.arange(len(ax[i])), ax[i]) for i in range(3)], 1); Fc = Fc[:, ::-1]
        from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
        e = np.r_[Fc[:, [0, 1]], Fc[:, [1, 2]]]; nc, lab = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(len(P),) * 2)); keep = lab == np.bincount(lab).argmax(); mp = np.cumsum(keep) - 1; Fc = mp[Fc[keep[Fc].all(1)]]; P = P[keep]
        vol = np.einsum('ij,ij->i', P[Fc[:, 0]], np.cross(P[Fc[:, 1]], P[Fc[:, 2]])).sum(); Fc = Fc[:, ::-1] if vol < 0 else Fc
        A = adjacency(len(P), Fc); Q = A @ P; P = P + 0.5 * (Q - P); Q = A @ P; P = P - 0.52 * (Q - P); N = vnormals(P, Fc); at = sc.attrs(P, soft=0.035); s.fixweights(P, at); cav = cavity(P, Fc, N)
        ed = np.minimum(np.linalg.norm(P - s.eye['c'] * S, axis=1), np.linalg.norm(P - s.eye['c'] * S * MX, axis=1)) / (s.eye['r'] * S); hd = at['W'][:, 2] + at['W'][:, 3]; ft = sum(at['W'][:, i] for i in (10, 11, 16, 17)); dens = np.clip(hd * 0.55 + ft * 0.35 * (P[:, 1] < fy) + 0.4 * (ed < 2) + 0.12, 0, 1)
        lowV, lowF = decimate(P, Fc, dens, tris); kd = cKDTree(P); dd, ii = kd.query(lowV, k=4); wt = 1 / (dd + 1e-5); wt /= wt.sum(1, keepdims=True); pick_ = lambda v: (v[ii] * wt[..., None]).sum(1) if v.ndim > 1 else (v[ii] * wt).sum(1)
        la = dict(W=pick_(at['W'])); lN = norm(pick_(N)); fur = pick_(at['fur']) / S; tags = {k: v for k, v in at['tags'].items()}; coats = {}; nosy = np.clip(s.padmask(lowV / S) + pick_(0.8 * tags.get('hoof', np.zeros(len(P)))), 0, 1); gloss = 0.92 - 0.5 * nosy; fur[nosy > 0.3] = 0
        alts = {'': p['pal'], **p.get('coats', {})}
        for name, q in alts.items():
            cc = at['color'] if name == '' else recolor(s, P, name, at)
            col, ins = s.paint(P, N, {**at, 'color': cc}, cav, q); coats[name] = pick_(col)
        fur[pick_(ins) > 0.3] = 0; fur[(np.minimum(np.linalg.norm(lowV - s.eye['c'] * S, axis=1), np.linalg.norm(lowV - s.eye['c'] * S * MX, axis=1)) < 1.5 * s.eye['r'] * S)] = 0
        # the bony, horny, wet bits
        VV, NN, FF, GG, UU, WW = [lowV / S], [lN], [lowF], [gloss], [fur], [la['W']]; CC = {k: [v] for k, v in coats.items()}; o = len(lowV); bi = {b: i for i, b in enumerate(BONES)}
        parts = s.hard + s.eyeballs()
        for b, V, F_, Co, Nh, gl, fu in parts:
            w = np.zeros((len(V), len(BONES))); w[:, bi[b]] = 1; VV.append(V / S); NN.append(Nh); FF.append(np.asarray(F_) + o); GG.append(np.full(len(V), gl)); UU.append(np.full(len(V), fu)); WW.append(w); o += len(V)
            for k in CC: CC[k].append(s.earcolor(Co, alts[k]) if b.startswith('ear') and gl > 0.9 else np.asarray(Co))
        m = dict(name=s.name, V=np.concatenate(VV), N=np.concatenate(NN), F=np.concatenate(FF), gloss=np.concatenate(GG), fur=np.concatenate(UU), W=np.concatenate(WW), coats={k: np.concatenate(v) for k, v in CC.items()}, joints={k: [round(float(x), 5) for x in s.j[k]] for k in BONES}, info=s.info(P / S))
        m['horns'] = {k: v for k, v in s.racks().items()}; print(f"{s.name:10s} {len(m['V'])} corners {len(m['F'])} triangles {time.time() - t0:.1f}s", flush=True); return m
    def earcolor(s, Co, q):
        a, b = s.p['pal'], q
        if a is b: return np.asarray(Co)
        t = np.clip(np.linalg.norm(np.asarray(Co) - a['ear'], axis=1) / (np.linalg.norm(a['inner'] - a['ear']) + 1e-6), 0, 1)[:, None]; return mix(b['ear'], b['inner'] * 0.8, t)
    def fixweights(s, P, at):
        """legs must not drag the other leg along, and the lips part cleanly"""
        W = at['W']; bi = {b: i for i, b in enumerate(s.sc.order)}; X = P / s.S; right = smooth(-0.12, 0.12, X[:, 0] / s.W)[:, None]
        for b in ('fhip', 'fknee', 'ffoot', 'bhip', 'bknee', 'bfoot', 'ear'):
            l, r = bi[b + '.L'], bi[b + '.R']; t = W[:, l] + W[:, r]; W[:, l] = t * right[:, 0]; W[:, r] = t * (1 - right[:, 0])
        my, mf, mb, mw = s.mouth; hl = ((X - s.j['head']) @ s.HR) / s.T; h, j = bi['head'], bi['jaw']; t = W[:, h] + W[:, j]; lo = smooth(my + 0.003, my - 0.003, hl[:, 1]) * smooth(mb - 0.09, mb + 0.02, hl[:, 2]) + 0; W[:, j] = t * lo; W[:, h] = t * (1 - lo); W /= W.sum(1, keepdims=True)
    def eyeballs(s):
        e = s.eye; r = e['r'] * s.S; c = e['c'] * s.S; B = e['B']; iris, scl = C(e['iris']), C(0x1c120c) if s.p['fam'] != 'dog' else C(0x6a5648); A1 = math.asin(min(0.97, e['ir'] * 0.86)); A0 = A1 * e['pr']; ring = [(0, 0), (A0 * 0.6, 0), (A0 * 0.97, 0), (A0 * 1.03, 1), (A1 * 0.8, 1.05), (A1 * 0.96, 0.55), (A1 * 1.08, 2), (1.35, 2), (1.8, 2)]; n = 14; V, Co, Fc = [], [], []
        for a, k in ring:
            for q in range(n):
                t = q / n * 2 * math.pi; x, y = math.sin(a) * math.cos(t), math.sin(a) * math.sin(t)
                if a <= A0 * 1.031: x, y = (x, y * e['slit']) if e['horiz'] else (x * e['slit'], y)
                z = math.cos(a) if a > 1.5 else math.sqrt(max(0, 1 - x * x - y * y)); V.append([x, y, z]); Co.append(C(0x040303) if k == 0 else scl * 0.7 if k == 2 else iris * k * (0.85 + 0.25 * ((q * 7) % 3) / 2) * (1.25 if y < 0 else 0.8))
        V = np.array(V)
        for i in range(len(ring) - 1):
            for q in range(n): a, b = i * n + q, i * n + (q + 1) % n; Fc += [[a, a + n, b + n], [a, b + n, b]]
        Fc = np.array(Fc); V[:, 2] *= 0.97; N = V @ B.T; W = N * r + c; nn = np.cross(W[Fc[:, 1]] - W[Fc[:, 0]], W[Fc[:, 2]] - W[Fc[:, 0]]); bad = (nn * N[Fc].mean(1)).sum(1) < 0; Fc[bad] = Fc[bad][:, ::-1]; ok = np.linalg.norm(nn, axis=1) > 1e-12; Fc = Fc[ok]; Co = np.array(Co)
        if s.p.get('old'): Co = Co * 0.8 + C(0x9aa4b0) * 0.2  # cloudy
        return [('head', W, Fc, Co, N, 0.06, 0), ('head', W * MX, Fc[:, ::-1], Co, N * MX, 0.06, 0)]
    def padmask(s, X):
        m = np.zeros(len(X))
        for c, r in s.pads: d = np.sqrt((((X - c) @ s.HR / r) ** 2).sum(1)); m = np.maximum(m, smooth(1.32, 1.12, d))
        return m
    def info(s, X):
        """measurements the game needs: where collars, saddles and hats go"""
        N, Hd = s.j['neck'], s.j['head']; d = Hd - N; ln = np.linalg.norm(d); u = d / ln; f = np.cross([1.0, 0, 0], u); t = 0.62; c = N + d * t; r = X - c; al = r @ u; k = (np.abs(al) < 0.05 * ln + 0.004) & (np.linalg.norm(r, axis=1) < s.G * 1.2); fx, xx = r[k] @ f, r[k][:, 0]; q = c + f * (fx.max() + fx.min()) / 2
        top = lambda z: float(X[(np.abs(X[:, 2] - z * s.L) < 0.02 * s.L) & (np.abs(X[:, 0]) < 0.1 * s.G)][:, 1].max()); return dict(collar=[*(round(float(v), 4) for v in q - N), round(float((fx.max() - fx.min()) / 2), 4), round(float(np.abs(xx).max()), 4), round(math.atan2(u[2], u[1]), 4)], back=round(top(0.0) - s.H, 4), nose=[round(float(v), 4) for v in s.h(0, s.mouth[0], s.mouth[1] - 0.06) - Hd], T=s.T, pitch=round(math.radians(s.p['pitch']), 4), min=[round(float(v), 4) for v in X.min(0)], max=[round(float(v), 4) for v in X.max(0)])

    # ------------------------------ antlers and rams' horns (put on by the game: males, in season, small to big)
    def racks(s):
        n, T, h = s.name, s.T, s.h; keep, s.hard = s.hard, []; b0, b1 = 0x7a6242, 0xd8c8a2; O = s.j['head']; P3 = lambda x, u, f: O + v3([x, u, f]) * T
        def beam(pts, r, tines, sides=8):
            pts = [P3(*q) for q in pts]; from scipy.interpolate import CubicSpline; cs = CubicSpline(np.linspace(0, 1, len(pts)), pts); s.horn('head', pts, [q * T for q in r], C(b0), 0.6, tip=C(b1), sides=sides, seg=22, ridges=0.05, ridge_n=9); rr = lambda t: np.interp(t, np.linspace(0, 1, len(r)), r)
            for t, d, ln in tines: a = cs(t); d = norm(v3(d)); e = a + d * ln * T; m = a + d * ln * T * 0.5 + norm(cs(t, 1)) * -0.07 * ln * T; s.horn('head', [a, m, e], [rr(t) * T * 0.78, rr(t) * T * 0.52, 0.006 * T], C(0x8f7650), 0.55, tip=C(0xeee4c8), sides=6, seg=6)
            s.ball('head', pts[0] + v3([0, 0.02 * T, 0]), v3([1.55, 0.8, 1.55]) * r[0] * T, C(b0) * 0.85, 0.75, sym=True, seg=(9, 5))
        if n == 'whitetail': beam([(0.09, 0.17, -0.1), (0.24, 0.52, -0.32), (0.6, 0.86, -0.3), (0.86, 1.04, 0.12), (0.72, 1.12, 0.62)], [0.058, 0.05, 0.045, 0.036, 0.008], [(0.1, (0.05, 1, 0.45), 0.24), (0.42, (-0.05, 1, 0.1), 0.62), (0.6, (-0.1, 1, 0.12), 0.56), (0.78, (-0.1, 1, 0.1), 0.36)])
        elif n == 'muledeer': beam([(0.09, 0.17, -0.1), (0.28, 0.6, -0.3), (0.6, 1.0, -0.26), (0.92, 1.34, 0.02), (1.02, 1.6, 0.3)], [0.055, 0.05, 0.044, 0.032, 0.007], [(0.08, (0.05, 1, 0.5), 0.14), (0.5, (0.02, 1, -0.32), 0.85), (0.72, (0.05, 1, 0.55), 0.5)]); a = P3(0.62, 1.5, -0.4); s.horn('head', [a, a + v3([0.12, 0.2, 0.18]) * T, a + v3([0.16, 0.44, 0.3]) * T], [0.03 * T, 0.022 * T, 0.005 * T], C(0x8f7650), 0.55, tip=C(0xeee4c8), sides=6, seg=6)
        elif n == 'elk': beam([(0.09, 0.15, -0.08), (0.45, 0.75, -0.32), (0.84, 1.5, -0.72), (0.98, 2.2, -1.2), (0.8, 2.75, -1.75)], [0.062, 0.056, 0.05, 0.038, 0.008], [(0.03, (0.35, 0.45, 1), 0.72), (0.13, (0.45, 0.55, 1), 0.66), (0.36, (0.35, 0.7, 0.9), 0.62), (0.56, (0.2, 0.95, 0.75), 0.86), (0.77, (-0.1, 1, 0.45), 0.5)], 9)
        elif n == 'caribou': beam([(0.08, 0.16, -0.1), (0.35, 0.65, -0.6), (0.78, 1.45, -0.85), (0.95, 2.05, -0.5), (0.7, 2.4, 0.1)], [0.05, 0.045, 0.04, 0.034, 0.008], [(0.05, (-0.12, 0.3, 1), 0.62), (0.18, (0.3, 0.55, 1), 0.5), (0.5, (0.1, 0.4, -1), 0.24), (0.72, (0.15, 1, -0.2), 0.42), (0.83, (0.05, 1, -0.05), 0.42), (0.92, (-0.1, 1, 0.15), 0.32)]);
        elif n == 'moose':
            s.horn('head', [P3(0.09, 0.13, -0.08), P3(0.3, 0.2, -0.1), P3(0.52, 0.24, -0.1)], [0.055 * T, 0.05 * T, 0.056 * T], C(b0), 0.6, sides=8, seg=6); nu, nt = 6, 46; st = v3([0.48, 0.22, -0.1]); V, Co, F_, Nn = [], [], [], []
            for sheet in (0, 1):
                for i in range(nu):
                    u = i / (nu - 1)
                    for k in range(nt):
                        v = k / (nt - 1); an = math.radians(-62 + 178 * v); base = 0.62 + 0.42 * math.sin(math.pi * min(1, 0.12 + v * 0.92)); tine = max(0.0, math.cos((v * 8.5 - 0.35) * 2 * math.pi)) ** 1.5; R_ = base * (1 + 0.42 * tine * u ** 6); rr = R_ * u; x = 0.48 + rr * math.cos(an - 0.45) * 0.95 + 0.04 * u; f = -0.1 - rr * math.sin(an - 0.45); y = 0.22 + 0.42 * (rr / 0.9) ** 1.7 + 0.12 * u ** 6 * tine; th = (0.035 * (1 - u ** 3) + 0.006) * (1 if sheet else -1)
                        V.append(O + v3([x, y + th, f]) * T); Co.append(mix(C(b0), C(b1), 0.15 + 0.5 * u ** 3 + 0.35 * tine * u ** 6))
            for sheet in (0, 1):
                for i in range(nu - 1):
                    for k in range(nt - 1): a = sheet * nu * nt + i * nt + k; t = [[a, a + nt, a + nt + 1], [a, a + nt + 1, a + 1]]; F_ += t if sheet else [q[::-1] for q in t]
            for k in range(nt - 1): a, b = (nu - 1) * nt + k, nu * nt + (nu - 1) * nt + k; F_ += [[a, a + 1, b + 1], [a, b + 1, b]]
            V, F_ = np.array(V), np.array(F_); N = vnormals(V, F_); half = nu * nt
            if N[half:].mean(0)[1] < 0: F_ = F_[:, ::-1]; N = -N
            for M in (0, 1): s.hard.append(('head', (V * MX if M else V) * s.S, F_[:, ::-1] if M else F_, np.array(Co), N * MX if M else N, 0.6, 0))
        elif n == 'bighorn':
            pts, rad = [], []; r0 = 0.36
            for i in range(15): t = i / 14; a = math.radians(62 + 372 * t); r_ = r0 * (1 - 0.18 * t) ; pts.append(P3(0.1 + 0.12 * t + 0.26 * t * t, 0.1 + math.sin(a) * r_ - 0.02, -0.26 + math.cos(a) * r_ * 1.0)); rad.append(0.135 * T * (1 - t) ** 0.62 + 0.008 * T)
            s.horn('head', pts, rad, C(0x7c6646), 0.7, tip=C(0x4a3a28), sides=9, seg=64, ridges=0.07, ridge_n=17, squash=0.85)
        r = {}
        if s.hard:
            V = np.concatenate([q[1] for q in s.hard]) / s.S; o = np.cumsum([0] + [len(q[1]) for q in s.hard]); r['rack'] = dict(V=V - O, N=np.concatenate([q[4] for q in s.hard]), F=np.concatenate([np.asarray(q[2]) + a for q, a in zip(s.hard, o)]), C=np.concatenate([np.asarray(q[3]) for q in s.hard]), gloss=np.concatenate([np.full(len(q[1]), q[5]) for q in s.hard]))
        s.hard = keep; return r

def recolor(s, P, coat, at):
    """the same shapes with another coat's colours"""
    b = Beast(s.name, {**s.p, 'pal': s.p['coats'][coat]}); b.torso(); b.neck(); b.legs(); b.tail(); b.head(); h = b.p
    if h['fam'] == 'horse': [setattr(q, 'color', C({'paint': 0x3a2414, 'grey': 0x3a3836}[coat])) for q in s.sc.prims if q.tag == 'hair' and False]
    for a, o in zip([q for q in b.sc.prims if q.op == '+'], [q for q in s.sc.prims if q.op == '+']): a.keep = o.color; o.color, a.color = a.color, o.color
    s.sc.bones and None; r = s.sc.attrs(P, soft=0.035)['color']
    for a, o in zip([q for q in b.sc.prims if q.op == '+'], [q for q in s.sc.prims if q.op == '+']): o.color = a.keep
    return r

def decimate(P, Fc, dens, tris):
    import bpy; from build import _obj, _tris
    bpy.ops.wm.read_factory_settings(use_empty=True); o = _obj(bpy, 'lo', P, Fc); bpy.context.view_layer.objects.active = o; o.select_set(True); vg = o.vertex_groups.new(name='dens')
    q = np.round(dens * 20) / 20
    for v in np.unique(q): vg.add(np.nonzero(q == v)[0].tolist(), float(v), 'REPLACE')
    for _ in range(3):
        n = len(o.data.polygons)
        if n > tris * 1.03: md = o.modifiers.new('d', 'DECIMATE'); md.ratio = tris / n; md.use_collapse_triangulate = True; md.vertex_group = 'dens'; md.invert_vertex_group = True; md.vertex_group_factor = 1.0; bpy.ops.object.modifier_apply(modifier='d')
    V, T, _ = _tris(o); d, i = cKDTree(P).query(V); V = np.where(d[:, None] > 0.012, P[i], V); return V, T

# ------------------------------------------------------------------ one small file
def order(F, n):
    """triangles and corners in the order the graphics card likes, which also squeezes best"""
    from collections import deque
    adj = [[] for _ in range(n)]; [adj[v].append(i) for i, t in enumerate(F) for v in t]; done = np.zeros(len(F), bool); out = []; q = deque()
    for s0 in range(len(F)):
        if done[s0]: continue
        q.append(s0); done[s0] = True
        while q:
            t = q.popleft(); out.append(t)
            for v in F[t]:
                for k in adj[v]:
                    if not done[k]: done[k] = True; q.append(k)
    F = F[out]; mp = np.full(n, -1); c = 0; fl = F.ravel()
    for v in fl:
        if mp[v] < 0: mp[v] = c; c += 1
    inv = np.zeros(c, int); inv[mp[mp >= 0]] = np.nonzero(mp >= 0)[0]; return mp[F], inv
def delta(a, bits):  # a: (n, k) unsigned; every column stored as steps from the corner before, high and low bytes apart
    m = (1 << bits) - 1; d = np.diff(a.astype(np.int64), axis=0, prepend=0) & m; d = np.where(d > m // 2, ((m + 1 - d) << 1) - 1, d << 1) & m; d = d.T.ravel(); return (d & 255).astype('u1').tobytes() + ((d >> 8).astype('u1').tobytes() if bits == 16 else b'')
srgb = lambda c: np.where(c <= 0.0031308, c * 12.92, 1.055 * np.clip(c, 0, 1) ** (1 / 2.4) - 0.055)
def pack(models):
    head, blob = [], b''
    def put(b): nonlocal blob; o = len(blob); blob += b; return o
    for m in models:
        F, inv = order(m['F'], len(m['V'])); V = m['V'][inv]; lo, hi = V.min(0), V.max(0); e = dict(name=m['name'], n=len(V), t=len(F), lo=[float(x) for x in lo], hi=[float(x) for x in hi], joints=m['joints'], info={**m['info'], 'fam': D[m['name']]['fam'], 'L': D[m['name']]['L'], 'H': D[m['name']]['H'], 'G': D[m['name']]['G'], 'W': D[m['name']]['G'] * D[m['name']]['w']}, fur=float(m['fur'].max()))
        e['pos'] = put(delta(np.round((V - lo) / (hi - lo) * 65535), 16)); e['nor'] = put(delta(np.round(m['N'][inv] * 127) + 128, 8)); w = m['W'][inv]; ix = np.argsort(-w, axis=1)[:, :3]; ww = np.take_along_axis(w, ix, 1); ww[ww < 0.03] = 0; ww /= ww.sum(1, keepdims=True); wq = np.round(ww * 255).astype(int); wq[:, 0] += 255 - wq.sum(1); ix[wq == 0] = 0
        e['si'] = put(delta(ix, 8)); e['sw'] = put(delta(wq[:, :3], 8)); e['aux'] = put(delta(np.c_[np.round(m['fur'][inv] / max(e['fur'], 1e-6) * 255), np.round(m['gloss'][inv] * 255)], 8)); e['idx'] = put(delta(F, 16)); e['coats'] = {k: put(delta(np.round(np.clip(c[inv], 0, 1) * 255), 8)) for k, c in m['coats'].items()}
        r = m['horns'].get('rack')
        if r: F, inv = order(r['F'], len(r['V'])); V = r['V'][inv]; lo, hi = V.min(0), V.max(0); e['rack'] = dict(n=len(V), t=len(F), lo=[float(x) for x in lo], hi=[float(x) for x in hi], pos=put(delta(np.round((V - lo) / (hi - lo) * 65535), 16)), nor=put(delta(np.round(r['N'][inv] * 127) + 128, 8)), col=put(delta(np.round(np.clip(r['C'][inv], 0, 1) * 255), 8)), gloss=put(delta(np.round(r['gloss'][inv] * 255)[:, None], 8)), idx=put(delta(F, 16)))
        head.append(e)
    j = json.dumps(dict(bones=BONES, models=head), separators=(',', ':')).encode(); raw = struct.pack('<I', len(j)) + j + blob; z = gzip.compress(raw, 9, mtime=0); open(DST, 'wb').write(z); print(f'{len(head)} animals, {len(raw) // 1024} KB, {len(z) // 1024} KB squeezed')

def make(k):
    try: m = Beast(k, D[k]).build(); pickle.dump(m, open(os.path.join(OUT, k + '.pkl'), 'wb')); return k
    except Exception: import traceback; print(k); traceback.print_exc(); return None
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); want = sys.argv[1:] or list(D)
    if len(want) == 1: make(want[0])
    else:
        with Pool(4) as pool: pool.map(make, sorted(want, key=lambda k: D[k]["leg"]), chunksize=1)
    pack([pickle.load(open(os.path.join(OUT, k + '.pkl'), 'rb')) for k in D if os.path.exists(os.path.join(OUT, k + '.pkl'))])
