"""Builds assets/sounds/sounds.mp3 (one file holding every sound) and src/data/soundMap.js (where each one starts).

Real recordings are public-domain (CC0) clips by Freesound contributors, fetched from the ESC-50 collection's
repository; only clips its LICENSE file marks [CC0] may be used (this script refuses any other). Guns, engines and
monsters are built here, partly on top of those recordings.
  python3 -m venv ve && ve/bin/pip install numpy scipy soundfile && ve/bin/python tools/sounds/make.py <cache folder>
"""
import os, re, sys, json, subprocess, urllib.request
import numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, sosfiltfilt, fftconvolve, resample_poly, lfilter
SR = 32000; HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..', '..'); CACHE = sys.argv[1]; os.makedirs(CACHE, exist_ok=True)
BASE = 'https://raw.githubusercontent.com/karolpiczak/ESC-50/master/'
rng = np.random.default_rng(1962)
def fetch(p):
    f = os.path.join(CACHE, os.path.basename(p))
    if not os.path.exists(f): urllib.request.urlretrieve(BASE + p, f)
    return f
LIC = {m[1]: m for m in re.finditer(r'- \[(.+?)\.ogg\]: clip derived from (.*) \((http\S+)\) by (.*) \[(.*)\]', open(fetch('LICENSE'), encoding='utf8', errors='replace').read())}
NAMES = {l.split(',')[0].rsplit('-', 1)[0]: l.split(',')[0] for l in open(fetch('meta/esc50.csv')).read().split('\n')[1:] if l}
used, clips = {}, {}
def src(k):
    if k not in clips:
        m = LIC[k]; assert m[5] == 'CC0', f'{k} is {m[5]}'; used[k] = m
        x, sr = sf.read(fetch('audio/' + NAMES[k])); clips[k] = resample_poly(x if x.ndim == 1 else x.mean(1), 320, 441)
    return clips[k]
def filt(x, kind, f, order=2): return sosfilt(butter(order, f, kind, fs=SR, output='sos'), x)
hp = lambda x, f, o=2: filt(x, 'highpass', f, o)
lp = lambda x, f, o=2: filt(x, 'lowpass', min(f, SR * 0.49), o)
bp = lambda x, a, b, o=2: filt(x, 'bandpass', [a, b], o)
def rate(x, r): n = int(len(x) / r); return np.interp(np.arange(n) * r, np.arange(len(x)), lp(x, SR * 0.48 / r, 4) if r > 1 else x)  # r < 1: slower and deeper
def fade(x, a=0.004, b=0.03):
    x = x.copy(); n, m = max(1, int(a * SR)), max(1, int(b * SR)); m = min(m, len(x) // 2); n = min(n, len(x) // 2); x[:n] *= np.linspace(0, 1, n); x[-m:] *= np.linspace(1, 0, m) ** 1.5; return x
def cut(k, a, b, r=1.0, low=60, a0=0.004, b0=0.05): x = src(k)[int(a * SR):int(b * SR)]; return fade(rate(hp(x, low), r), a0, b0)
def level(x, db=-17, pk=0.93): # even loudness, measured on the loud part
    e = np.sqrt(np.convolve(x * x, np.ones(800) / 800, 'same')); r = np.sqrt((x[e > e.max() * 0.25] ** 2).mean()) + 1e-9; x = x * 10 ** (db / 20) / r; m = np.abs(x).max()
    return np.tanh(x / pk) * pk if m > pk else x
def mix(*parts): # (sound, gain, start seconds)
    n = max(len(p[0]) + int((p[2] if len(p) > 2 else 0) * SR) for p in parts); o = np.zeros(n)
    for p in parts: s = int((p[2] if len(p) > 2 else 0) * SR); o[s:s + len(p[0])] += p[0] / (np.abs(p[0]).max() + 1e-9) * p[1]
    return o
def noise(d): return rng.standard_normal(int(d * SR))
def t_(d): return np.arange(int(d * SR)) / SR
def drive(x, k): return np.tanh(x / (np.abs(x).max() + 1e-9) * k)
OUT, LOOPS = {}, {}
def one(name, *xs, db=-17): OUT.setdefault(name, []).extend(level(fade(x, 0.001, 0.02), db) for x in xs)
def loop(name, x, xf=0.5, db=-22): # overlap the end onto the start, so it never clicks
    n = int(xf * SR); w = np.sqrt(np.linspace(0, 1, n)); y = x[:-n].copy(); y[:n] = y[:n] * w + x[-n:] * w[::-1]; r = np.sqrt((y * y).mean()); y = y * 10 ** (db / 20) / r; LOOPS[name] = np.tanh(y / 0.95) * 0.95

# ------------------------------------------------------------------ weather, water, fire
def whole(k, low=60, hi=None): x = hp(src(k), low); return lp(x, hi) if hi else x
loop('wind', whole('3-117504-A', 80)); loop('gust', whole('5-117773-A', 35, 900), db=-20)
loop('rain', whole('1-26222-A', 200)); loop('roof', whole('2-73260-A', 80)); loop('fire', whole('4-182368-A', 60))
loop('crickets', whole('4-202749-A', 1200)); loop('sea', whole('5-208810-B', 50)); loop('frogs', whole('5-187201-B', 500))
one('thunder', cut('3-144891-B', 0.75, 5, low=25, b0=1.2), cut('4-156993-A', 0.65, 5, low=25, b0=1), cut('5-156999-A', 0.85, 4.6, low=25, b0=1.2), db=-14)
one('thunderfar', cut('4-161519-A', 0.8, 5, 0.85, low=22, a0=0.4, b0=1.6), cut('1-101296-B', 0.9, 5, 0.85, low=22, a0=0.4, b0=1.5), db=-16)
one('splash', cut('4-174797-A', 0.85, 1.75), cut('3-164594-A', 0.08, 0.7), db=-16); one('plop', cut('3-156907-A', 0.38, 0.55), cut('3-156907-A', 1.37, 1.55))

# ------------------------------------------------------------------ footsteps: several takes of each, so no two in a row match
def steps(name, k, ts, d=0.26, low=70, r=1.0, hi=None, db=-20):
    for t in ts: x = cut(k, t, t + d, r, low, 0.003, 0.09); one(name, lp(x, hi) if hi else x, db=db)
steps('st_wood', '4-198962-A', [0.245, 0.915, 1.685, 2.355, 2.925], 0.24, 50)
steps('st_hard', '1-155858-D', [0.12, 0.63, 1.16, 1.69, 2.21], 0.2, 90)
steps('st_gravel', '4-218304-A', [0.47, 1.24, 1.93, 2.53, 3.18], 0.34, 90)
steps('st_forest', '3-94342-A', [1.15, 1.93, 2.73, 3.33, 3.99], 0.4, 180)
steps('st_grass', '4-117630-A', [0.47, 1.03, 1.91, 2.72], 0.36, 260, hi=5200)
steps('st_snow', '5-263501-A', [0.21, 1.14, 1.52, 1.89, 2.55], 0.27, 160)
steps('st_wet', '1-51147-A', [0.02, 0.5, 1.08, 1.45, 2.04], 0.3, 120)

# ------------------------------------------------------------------ animals
one('bark', cut('4-191687-A', 0.27, 0.62), cut('4-191687-A', 0.76, 1.1), cut('4-191687-A', 1.76, 2.2), cut('4-191687-A', 4.32, 4.7), db=-15)
one('woof', cut('4-207124-A', 0.05, 0.34, 0.86), cut('4-207124-A', 0.65, 0.95, 0.86), cut('1-59513-A', 0.0, 0.34, 0.92), db=-16)
one('bay', cut('5-231762-A', 0.03, 1.36, 0.88), cut('1-59513-A', 0.8, 1.85, 0.8), db=-16)
one('meow', cut('5-256452-A', 0, 0.85), cut('2-110011-A', 0, 1.05), cut('5-214759-B', 0.1, 0.98), db=-17); one('mrrp', cut('5-177614-A', 1.74, 2.1), db=-19)
one('yowl', cut('3-146972-A', 0.02, 3.3, 0.8), db=-15)
one('moo', cut('3-163727-A', 0.02, 2.0), cut('5-194899-C', 0.72, 2.55), cut('5-194899-D', 0, 2.25), db=-16); one('calf', cut('5-194899-A', 0.62, 1.3, 1.22), cut('5-194899-A', 3.38, 4.3, 1.18), db=-17)
one('moose', cut('5-194899-B', 0.1, 2.52, 0.8), cut('3-163727-A', 0.05, 2.0, 0.72), db=-16)
def grunt(a, b, r): return cut('3-257858-A', a, b, r, 45)
one('moosebull', mix((grunt(0.72, 1.03, 0.55), 1), (grunt(3.45, 3.76, 0.55), 0.9, 1.0), (grunt(4.45, 4.76, 0.52), 1, 2.1)), db=-16)
one('deergrunt', grunt(0.22, 0.48, 0.8), grunt(0.72, 1.03, 0.85), db=-18)
one('crow', cut('4-188287-A', 0.03, 0.34), cut('4-188287-A', 0.64, 0.92), cut('4-188287-A', 1.16, 1.45), db=-18)
one('raven', mix((cut('4-188287-A', 0.03, 0.34, 0.68), 1), (cut('4-188287-A', 0.64, 0.92, 0.66), 0.9, 0.62)), mix((cut('4-188287-A', 1.8, 2.1, 0.7), 1), (cut('4-188287-A', 2.52, 2.8, 0.68), 0.9, 0.55), (cut('4-188287-A', 3.22, 3.5, 0.66), 0.8, 1.1)), db=-18)
one('thrush', cut('2-122616-A', 0.0, 1.5, low=1000), cut('2-122616-A', 2.45, 4.4, low=1000), db=-20)
one('songbird', cut('3-181132-A', 0.36, 1.4, low=1500), cut('3-181132-A', 3.18, 4.4, low=1500), cut('4-182795-A', 1.25, 2.9, low=1500), cut('4-182795-A', 3.0, 4.5, low=1500), db=-21)
one('rooster', cut('4-208021-A', 0.08, 2.05), db=-17); one('hen', cut('4-232495-A', 0.28, 1.5), cut('4-232495-A', 1.6, 2.6), db=-19)

# ------------------------------------------------------------------ bears and monsters: slowed-down animals, stacked, pushed hard and put out in the trees
def ir(d, dark, first=0.0): # an echo made of noise that dies away and gets duller
    n = noise(d); t = t_(d); y = np.zeros_like(n)
    for f0, f1, k in [(150, 600, 1.0), (600, 2000, 1.7), (2000, 7000, 3.2)]: y += bp(n, f0, f1) * np.exp(-t * k * dark)
    y[:int(first * SR)] = 0; return y / np.sqrt((y * y).sum())
def wet(x, d=1.6, dark=2.6, k=0.3, first=0.03): w = fftconvolve(np.concatenate([x, np.zeros(int(d * SR))]), ir(d, dark, first))[:len(x) + int(d * SR)]; x = np.concatenate([x, np.zeros(int(d * SR))]); return fade(x / np.abs(x).max() + w / np.abs(w).max() * k, 0.004, 0.4)
def rasp(x, f, k): return x * (1 - k + k * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * np.cumsum(f + 6 * np.interp(np.arange(len(x)), np.linspace(0, len(x), 40), rng.standard_normal(40))) / SR))))
def swell(x, a=0.15, b=0.5): n = len(x); e = np.minimum(1, np.minimum(np.arange(n) / (a * SR), (n - np.arange(n)) / (b * SR))); return x * e
def beast(cat, pig, cow, r, dirt, sub): # throat (cat) + tearing edge (pig) + chest (cow)
    c = lp(cut('3-146972-A', *cat, r, 40), 4200); p = lp(cut('3-233151-A', *pig, r * 0.86, 50), 3400); m = lp(cut('5-202795-A', *cow, r * 1.05, 30), 900); n = min(len(c), len(m))
    p = np.pad(p, (0, max(0, n - len(p))))[:n]; x = mix((rasp(c[:n], 27, 0.5), 0.9), (swell(p, 0.12, 0.5), 0.62), (m[:n], sub)); return swell(lp(drive(x, dirt), 5200), 0.1, 0.55)
one('roar', wet(beast((0.15, 1.4), (0.05, 1.0), (1.25, 2.5), 0.52, 3.2, 0.9)), wet(beast((0.5, 2.0), (0.3, 1.5), (2.9, 4.2), 0.6, 3.6, 0.75)), wet(beast((0.2, 1.3), (0.0, 0.9), (1.25, 2.4), 0.44, 4.0, 1.0)), db=-13)
one('bearroar', wet(beast((0.3, 1.5), (0.4, 1.4), (1.25, 2.5), 0.7, 2.4, 0.8), 0.9, 4, 0.2), wet(beast((0.8, 2.1), (0.0, 0.9), (2.9, 4.1), 0.75, 2.2, 0.8), 0.9, 4, 0.2), db=-14)
one('bear', mix((grunt(0.72, 1.03, 0.46), 1), (grunt(3.45, 3.76, 0.43), 0.8, 0.75)), mix((grunt(4.45, 4.76, 0.44), 1), (grunt(0.22, 0.48, 0.42), 0.7, 0.8)), db=-15)
one('growl', *[swell(lp(rasp(cut('3-146972-A', a, a + 0.75, 0.36, 35), 31, 0.75), 1500), 0.25, 0.6) for a in (0.3, 1.4)], db=-17)
def whoop(a, b, r, up): x = lp(cut('3-163727-A', a, b, r, 50), 2600); n = len(x); w = 1 + up * np.sin(np.pi * np.linspace(0, 1, n)) ** 1.5; i = np.cumsum(w); i = i[i < n - 1]; return np.interp(i, np.arange(n), x)
one('bigfoot', wet(swell(drive(whoop(0.05, 1.95, 0.7, 0.7), 2.0), 0.25, 0.7), 2.2, 1.6, 0.6, 0.08), wet(mix((swell(drive(whoop(0.05, 1.5, 0.78, 0.9), 2.0), 0.15, 0.5), 1), (swell(drive(whoop(0.2, 1.2, 0.85, 0.8), 2.0), 0.1, 0.4), 0.8, 1.7)), 2.2, 1.6, 0.6, 0.08), db=-15)

# ------------------------------------------------------------------ doors, tools, hands
one('dooropen', cut('1-51805-D', 0, 1.0, 0.95, 120), cut('1-51805-C', 0.05, 1.2, 0.95, 120), db=-23); one('doorclose', cut('2-118624-A', 0.0, 0.76, low=40), db=-16)
one('knock', cut('2-140841-A', 0, 0.78), cut('3-144510-A', 0.04, 0.88), db=-16)
one('treeknock', *[wet(cut('1-103999-A', a, a + 0.16, 0.55, 60), 1.8, 1.8, 0.35, 0.06) for a in (0.02, 0.3)], db=-15)
one('saw', cut('2-184077-A', 1.08, 1.46), cut('2-184077-A', 0.0, 0.36), db=-20); one('drink', cut('5-243635-A', 0.62, 0.84), cut('5-243635-A', 1.33, 1.6), db=-19)
one('horn', cut('5-179866-A', 0.03, 0.56), cut('5-179865-A', 0.32, 1.44), db=-17)
def ring(fs, d, damp, gains=None): t = t_(d); return sum((gains[i] if gains else 1) * np.sin(2 * np.pi * f * t + i) * np.exp(-t * damp * (1 + i * 0.35)) for i, f in enumerate(fs))
def clack(fs, d=0.12, damp=55, n=0.5, nf=(900, 6500)): return mix((ring(fs, d, damp), 1), (bp(noise(d), *nf) * np.exp(-t_(d) * 120), n))
C1, C2, C3, C4 = clack([1450, 2310, 3890, 5230]), clack([980, 1730, 2960, 4400], 0.16, 40), clack([720, 1310, 2200], 0.14, 48, 0.8), clack([2100, 3350, 5100], 0.08, 80)
slide = lambda d, a, b: bp(noise(d), a, b) * np.sin(np.pi * np.linspace(0, 1, int(d * SR))) ** 0.7
one('bolt', mix((C1, 0.8), (slide(0.13, 1500, 6000), 0.22, 0.05), (C2, 0.7, 0.17), (slide(0.12, 1300, 5200), 0.25, 0.3), (C3, 1, 0.42), (C1, 0.6, 0.5)), db=-20)
one('reload', mix((C4, 0.6), (slide(0.1, 1200, 5000), 0.2, 0.05), (C1, 0.5, 0.14), (C4, 0.55, 0.42), (slide(0.1, 1200, 5000), 0.2, 0.47), (C1, 0.5, 0.56), (C2, 0.7, 0.9), (C3, 1, 1.02)), db=-20); one('dry', mix((C4, 1), (C3, 0.4, 0.004)), db=-22)
one('metalhit', *[mix((ring([310 * k, 540 * k, 865 * k, 1390 * k, 2130 * k], 0.7, 9, [1, .8, .7, .5, .3]), 0.7), (lp(noise(0.3), 2600) * np.exp(-t_(0.3) * 22), 1), (bp(noise(0.5), 2500, 9000) * np.exp(-t_(0.5) * 11) * (rng.random(int(0.5 * SR)) > 0.985), 0.5, 0.03)) for k in (0.8, 1.0, 1.22)], db=-14)
one('whoosh', *[bp(noise(d), 350, 3200) * np.sin(np.pi * np.linspace(0, 1, int(d * SR)) ** 0.6) ** 2 for d in (0.3, 0.42)], db=-23)

# ------------------------------------------------------------------ guns: crack, muzzle blast, chest thump, then the hills answer
def gun(crack, body, sub, dur, tail, bright):
    t = t_(0.5); c = noise(0.5) * np.exp(-t / 0.0016); c[:14] += np.linspace(8, -8, 14); c = hp(c, 900)
    b = lp(noise(0.5), bright) * np.exp(-t / dur); f = src('2-117616-A')[int(1.93 * SR):int(2.6 * SR)]; f = lp(hp(f, 45), bright * 1.1) * np.exp(-np.arange(len(f)) / SR / (dur * 1.8))
    s = np.sin(2 * np.pi * np.cumsum(34 + 75 * np.exp(-t / 0.035)) / SR) * np.exp(-t / (dur * 1.6)); near = drive(mix((c, crack), (b, body), (f, body * 0.8), (s, sub)), 2.6)
    if not tail: return near
    T = 2.6; r = ir(T, 1.5, 0.05); w = fftconvolve(near, r)[:int(T * SR)]; w /= np.abs(w).max(); o = np.zeros(int(T * SR)); o[:len(near)] = near; o += w * 0.3 * tail
    for d, g, h in [(0.42, 0.17, 1500), (0.93, 0.1, 900), (1.55, 0.055, 600)]: i = int(d * SR); e = fftconvolve(lp(near, h), ir(0.35, 6))[:len(o) - i]; o[i:i + len(e)] += e / np.abs(e).max() * g * tail # slap off the far ridges
    return fade(o, 0.0003, 0.6)
one('g_rifle', gun(1, 0.9, 0.9, 0.05, 1, 5200), gun(1, 0.95, 0.85, 0.055, 1, 4800), db=-10); one('g_magnum', gun(1, 1, 1.2, 0.075, 1.2, 4600), db=-9); one('g_shotgun', gun(0.55, 1, 1.15, 0.085, 0.9, 3300), db=-9.5)
one('g_pistol', gun(1, 0.8, 0.5, 0.035, 0.7, 6200), db=-11); one('g_small', gun(0.9, 0.5, 0.12, 0.016, 0.4, 7500), db=-14); one('g_boom', gun(0.6, 1, 1.5, 0.13, 1.5, 3000), db=-8.5); one('g_muzzle', gun(0.4, 1, 1.2, 0.1, 1.3, 2600), db=-9)
one('bow', mix((ring([92, 184, 301], 0.3, 22), 1), (bp(noise(0.05), 500, 3000) * np.exp(-t_(0.05) * 90), 0.8), (slide(0.28, 1200, 5200), 0.16, 0.02)), db=-19)

# ------------------------------------------------------------------ engines: every cylinder fires on its own, down a pipe that rings; three speeds of each, blended in the game
def engine(fire, rpm, pipe, body, rough, rasp_, two=False, clatter=0, dual=False):
    cyc = 60 / rpm * (1 if two else 2); N = max(4, int(round(0.95 / cyc))); n = int(round(N * cyc * SR)); banks = [np.zeros(n), np.zeros(n)]; load = np.clip((rpm - 700) / 4500, 0, 1); mech = np.zeros(n)
    plen = min(0.05, cyc * 0.55); tp = t_(plen); amp = 1 + rough * rng.standard_normal(len(fire)) * 0.5
    for c in range(N):
        for i, a in enumerate(fire):
            s = int(((c + a) * cyc + rng.normal(0, 0.0045 * rough) * cyc) * SR); k = amp[i] * (1 + rng.normal(0, 0.12 * rough + 0.03)); w = 0.0016 + 0.0024 * (1 - load)
            p = (np.exp(-tp / (w * 3.2)) - np.exp(-tp / (w * 0.5))) * k; p += rng.standard_normal(len(tp)) * np.exp(-tp / (w * 1.6)) * (0.05 + rasp_ * 0.16) * k; idx = (s + np.arange(len(tp))) % n; np.add.at(banks[i % 2 if dual else 0], idx, p)
            if clatter: np.add.at(mech, idx, bp(rng.standard_normal(len(tp)), 1400, 5200) * np.exp(-tp / 0.0022) * clatter * k)
    o = np.zeros(n)
    for j, b in enumerate(banks if dual else banks[:1]):
        B = np.fft.rfft(b); f = np.fft.rfftfreq(n, 1 / SR); L = pipe * (1 + 0.07 * j); H = 1 / (1 + 0.62 * np.exp(-f / 1700) * np.exp(-2j * np.pi * f * L)) # sound bouncing back and forth in the exhaust pipe
        for fc, q, g in body: H = H * (1 + g / (1 + 1j * q * (f / fc - fc / np.maximum(f, 1)))) # muffler and body boom
        H *= (f / (f + 55)) ** 2 * (1 + (f / 150) ** 2) ** 0.36 / (1 + (f / (520 + 750 * rasp_ + 500 * load)) ** 2) ** 1.1; o += np.fft.irfft(B * H, n) * (1 if j == 0 else 0.85)
    o = o / np.abs(o).max(); o = np.tanh(o * (1.3 + rasp_ * 1.6)); o -= o.mean(); return o + (mech / (np.abs(mech).max() + 1e-9) * 0.3 * clatter if clatter else 0)
V8 = [0, .125, .25, .375, .5, .625, .75, .875]; BUR = [0, .13, .24, .385, .495, .63, .755, .865]; I6 = [i / 6 for i in range(6)]; I4 = [0, .25, .5, .75]
ENG = {'v8': dict(fire=BUR, pipe=.0105, body=[(72, 2, 2.6), (165, 2, 1.6), (420, 2, .7)], rough=.55, rasp_=.5, dual=True, at=(780, 2300, 5200)), 'v8hot': dict(fire=[0, .137, .232, .39, .49, .64, .75, .855], pipe=.0082, body=[(62, 1.6, 3.2), (150, 2, 2), (360, 2, 1)], rough=1.0, rasp_=.8, dual=True, at=(850, 2600, 5800)),
  'truck': dict(fire=V8, pipe=.013, body=[(80, 2, 2.2), (190, 2, 1)], rough=.3, rasp_=.2, dual=True, at=(700, 2000, 4300)), 'diesel': dict(fire=I6, pipe=.012, body=[(70, 2, 2.2), (240, 2, 1.2)], rough=.4, rasp_=.3, clatter=1, at=(680, 1500, 2900)),
  'four': dict(fire=I4, pipe=.009, body=[(110, 2, 1.8), (310, 2, 1.1)], rough=.4, rasp_=.55, at=(900, 2700, 5600)), 'thumper': dict(fire=[0], pipe=.006, body=[(120, 2, 1.8), (380, 2, 1.4), (900, 3, .6)], rough=.5, rasp_=.7, at=(1500, 4200, 8200)),
  'twostroke': dict(fire=[0, .5], pipe=.0045, body=[(210, 2, 1.5), (620, 2.5, 1.6), (1300, 3, .8)], rough=.7, rasp_=.85, two=True, at=(1500, 4200, 7600)), 'vtwin': dict(fire=[0, .4375], pipe=.0088, body=[(78, 1.8, 2.8), (190, 2, 1.8), (520, 2, .7)], rough=.7, rasp_=.6, dual=True, at=(780, 2200, 4800)),
  'plane': dict(fire=I6, pipe=.004, body=[(95, 2, 2.4), (240, 2, 1.4)], rough=.35, rasp_=.5, at=(700, 1700, 2700))}
eng = {}
for k, e in ENG.items():
    a = dict(e); at = a.pop('at'); eng[k] = list(at)
    for i, r in enumerate(at): x = engine(rpm=r, **a); x = x * 10 ** (-16 / 20) / np.sqrt((x * x).mean()); LOOPS[f'e_{k}{i}'] = np.tanh(x / 0.95) * 0.95
# a real starter motor is hard to come by: gear whine + six slow compressions
t = t_(0.95); st = np.sign(np.sin(2 * np.pi * np.cumsum(95 + 22 * np.abs(np.sin(2 * np.pi * 3.6 * t))) / SR)) * (0.55 + 0.45 * np.abs(np.sin(2 * np.pi * 3.6 * t))); one('starter', bp(st, 140, 2600) * np.minimum(1, t * 30) + bp(noise(0.95), 700, 3000) * 0.1, db=-22)

# ------------------------------------------------------------------ pack them: a click to line up on, then every sound with a bit of silence round it
gap = np.zeros(int(0.07 * SR)); sync = np.zeros(int(0.25 * SR)); sync[3200] = 0.98; sync[3201] = -0.98; parts, pos, sprite, loops = [sync], len(sync), {}, {}
def put(x):
    global pos
    parts.append(gap); pos += len(gap); s = pos; parts.append(x); pos += len(x); return [round((s - 3200) / SR, 4), round(len(x) / SR, 4)]
for k, xs in OUT.items(): sprite[k] = [put(x) for x in xs]
for k, x in LOOPS.items():
    m = int(0.09 * SR); reps = np.concatenate([x[-m:], x, x[:m]]); a, d = put(reps); loops[k] = [round(a + m / SR, 5), round(len(x) / SR, 5)] # a little extra each side, so packing cannot leave a gap at the join
allx = np.concatenate(parts + [gap]); wav = os.path.join(CACHE, 'sounds.wav'); sf.write(wav, allx, SR, subtype='PCM_16'); os.makedirs(os.path.join(ROOT, 'assets/sounds'), exist_ok=True)
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-ac', '1', '-b:a', '80k', os.path.join(ROOT, 'assets/sounds/sounds.mp3')], check=True)
open(os.path.join(ROOT, 'src/data/soundMap.js'), 'w').write('// Written by tools/sounds/make.py: [start, length] in seconds after the sync click\nexport const SOUND_FILE = \'assets/sounds/sounds.mp3\';\nexport const SOUNDS = ' + json.dumps(sprite, separators=(',', ':')) + ';\nexport const LOOPS = ' + json.dumps(loops, separators=(',', ':')) + ';\nexport const ENGINE_RPM = ' + json.dumps(eng, separators=(',', ':')) + ';\n')
open(os.path.join(HERE, 'CREDITS.md'), 'w').write('# Sound recordings\n\nEvery recording used is public domain (CC0), from [Freesound](https://freesound.org) by way of [ESC-50](https://github.com/karolpiczak/ESC-50). No credit is required; thank you anyway to:\n\n' + '\n'.join(f'- [{m[2]}]({m[3]}) by {m[4]}' for m in sorted(used.values(), key=lambda m: m[4].lower())) + '\n')
print(f'{len(allx) / SR:.1f} s, {os.path.getsize(os.path.join(ROOT, "assets/sounds/sounds.mp3")) / 1e6:.2f} MB, {len(sprite)} sounds, {len(loops)} loops, {len(used)} recordings')
