"""Benchmarks and pictures of the running game. Serve the repo first:  python3 tools/serve.py
  python3 tools/bench/run.py load [novsync]      start Firefox and load the game
  python3 tools/bench/run.py bench main|far|all|quick  frame times at each place (cpu/gpu/frame: mean/median/95th percentile, ms)
  python3 tools/bench/run.py prof town forest    where the time goes
  python3 tools/bench/run.py shot town forest    pictures in .bench/
  python3 tools/bench/run.py js file.js          run a script in the page
  python3 tools/bench/run.py stop"""
import json, os, sys, time
import ff
HERE = os.path.dirname(os.path.abspath(__file__))
S = {'town': [40, 240, 0], 'store': [40, 195, 0], 'highway': [-300, 278, 1.57], 'forest': [-420, -420, 0], 'barn': [-385, -300, 0], 'lake': [-508, 60, 0],
     'hay': [575, 560, 0], 'swamp': [-880, 700, 0], 'mountain': [62, -1090, 0], 'driftwood': [1120, 1024, 0], 'whistle': [1290, 130, 0], 'bunkers': [-1221, 150, 0], 'airfield': [1060, -20, 0], 'woods': [-150, -350, 0]}
SETS = {'main': ['town', 'store', 'highway', 'forest', 'barn', 'lake'], 'far': ['hay', 'swamp', 'mountain', 'driftwood', 'whistle', 'bunkers', 'airfield', 'woods']}
SETS['all'] = SETS['main'] + SETS['far']; SETS['quick'] = ['town', 'store', 'forest', 'lake', 'hay', 'swamp']
cmd, args = sys.argv[1], sys.argv[2:]
src = lambda n: open(os.path.join(HERE, n)).read()
names = [n for a in args for n in SETS.get(a, [a] if a in S else [])]
opt = dict(a.split('=', 1) for a in args if '=' in a and not a.startswith('?'))
if cmd == 'stop': ff.stop(); sys.exit()
if cmd == 'load':
    ff.stop(); ff.launch('novsync' in args); f = ff.FF(); q = next((a for a in args if a.startswith('?')), ''); t = time.time()
    f.cmd('WebDriver:Navigate', {'url': 'http://localhost:%s/' % os.environ.get('PORT8', '8000') + opt.get('path', '') + q}); f.cmd('WebDriver:FullscreenWindow')
    f.js("window.__err = []; addEventListener('error', e => __err.push(e.message + ' ' + e.filename + ':' + e.lineno)); addEventListener('unhandledrejection', e => __err.push(String(e.reason && e.reason.stack || e.reason))); for (const k of ['error','warn']) { const o = console[k]; console[k] = (...a) => { __err.push(k + ': ' + a.map(x => x && x.stack || String(x)).join(' ').slice(0, 900)); o.apply(console, a); }; }")
    f.js("const i=document.getElementById('gateIn'); i.value='riley'; i.form.requestSubmit();")
    while time.time() - t < 70:
        r = f.js("return [document.getElementById('loadText').textContent, document.getElementById('loading').classList.contains('hidden') && !document.getElementById('gate')]")
        if r[1] or 'Error' in r[0]: break
        time.sleep(0.4)
    print('loaded in %.1f s' % (time.time() - t), r[0]); e = f.js('return __err.slice(0, 12)'); print('\n'.join(e) or 'no errors')
else:
    f = ff.FF()
    if cmd == 'bench':
        t = time.time(); print(f.ajs(src('bench.js'), [[n] + S[n] for n in names], int(opt.get('ms', 2500)), opt.get('wx', 'partly'), float(opt.get('hour', 13)))); print('took %d s' % (time.time() - t))
    elif cmd == 'prof':
        for n in names: print(f.ajs(src('bench.js') + src('prof.js'), [], 0, 'partly', float(opt.get('hour', 13)), *S[n], int(opt.get('ms', 500)), n))
    elif cmd == 'gecko':  # which functions take the time, from Firefox's own profiler (self time, then time including what they call)
        n = names[0]; f.ajs(src('bench.js') + "await place(A[4], A[5], A[6]); await wait(1200); const y0 = performance.now(); window.__spin = setInterval(() => { g.player.yaw = A[6] + (performance.now() - y0) / 4000 * 6.283; }, 16);", [], 0, opt.get('wx', 'partly'), float(opt.get('hour', 13)), *S[n])
        f.cmd('Marionette:SetContext', {'value': 'chrome'})
        f.ajs("await Services.profiler.StartProfiler(4000000, 1, ['js', 'cpu'], ['GeckoMain', 'Renderer', 'Compositor']);"); time.sleep(4)
        r = f.ajs(src('gecko.js')); f.cmd('Marionette:SetContext', {'value': 'content'}); f.js('clearInterval(window.__spin)'); print(r)
    elif cmd == 'soak': print(f.ajs(src('bench.js') + src('soak.js'), [], 0, 'partly', 13, int(opt.get('s', 50))))
    elif cmd == 'scene':  # winter winterwood rain vision night drive dunes edmonton back
        for n in args:
            if '=' not in n: print(f.ajs(src('bench.js') + src('scene.js'), [], 0, opt.get('wx', 'partly'), float(opt.get('hour', 13)), n, int(opt.get('ms', 2500)))); f.shot(n + opt.get('tag', '') + '.png')
    elif cmd == 'shot':
        for n in names:
            f.ajs(src('bench.js') + "await place(A[4], A[5], A[6]); g.player.pitch = A[7]; await wait(1300);", [], 0, opt.get('wx', 'partly'), float(opt.get('hour', 13)), S[n][0], S[n][1], float(opt.get('yaw', S[n][2])), float(opt.get('pitch', 0))); f.shot(n + opt.get('tag', '') + '.png')
    elif cmd == 'js':
        r = f.ajs(src('bench.js') + open(args[0]).read(), [], 0, opt.get('wx', 'partly'), float(opt.get('hour', 13)), [[n] + S[n] for n in names] or None) if 'bench' in args else f.ajs(open(args[0]).read(), *[a for a in args[1:] if not a.startswith('shot=')]); print(r if isinstance(r, str) else json.dumps(r, indent=1))
        if opt.get('shot'): f.shot(opt['shot'])
    e = f.js('const e = (window.__err || []).splice(0); return e.slice(0, 8)')
    if e: print('ERRORS', '\n'.join(e))
f.close()
