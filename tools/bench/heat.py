"""Keeps the benchmarks from overheating the laptop (one run once made it shut itself down).
  wait_cool()   returns when the laptop is cool enough to start the next measurement
  watch PID     runs beside the test browser: freezes it when it gets hot, lets it go on when it has cooled, closes it if that isn't enough
The limits keep well clear of the temperatures at which this laptop switches itself off: 95 C for the chip (acpitz), 80 C for the board (SEN4)."""
import glob, os, signal, sys, time
ROOT = os.environ.get('HEAT_ROOT', '/sys/class/thermal')
START = {'chip': 60, 'board': 56}   # cool enough to begin
FREEZE = {'chip': 80, 'board': 64}  # stop everything and wait
CLOSE = {'chip': 87, 'board': 69}   # give up: close the browser
KIND = {'acpitz': 'chip', 'TCPU': 'chip', 'x86_pkg_temp': 'chip', 'SEN4': 'board'}
MARK = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), '.bench', 'heat.log')


def read():
    t = {'chip': 0, 'board': 0}
    for z in glob.glob(ROOT + '/thermal_zone*'):
        try: k = KIND.get(open(z + '/type').read().strip()); v = int(open(z + '/temp').read()) / 1000
        except (OSError, ValueError): continue
        if k: t[k] = max(t[k], v)
    if not t['chip']: raise RuntimeError('no temperature sensor found: not running anything heavy without one')
    return t


def over(t, lim): return any(t[k] >= lim[k] for k in lim)
def text(t): return 'chip %d C, board %d C' % (t['chip'], t['board'])
def note(s): open(MARK, 'a').write('%.1f %s\n' % (time.time(), s))


def wait_cool(rest=6, limit=420, quiet=False):
    """rest: at least this many seconds of break, however cool it is"""
    t0 = time.time(); time.sleep(rest); ok = 0
    while True:
        t = read(); ok = ok + 1 if not over(t, START) else 0
        if ok >= 3: break
        if time.time() - t0 > limit: raise RuntimeError('still warm after %d s (%s): stopping here' % (limit, text(t)))
        time.sleep(1)
    if not quiet: print('  (rested %d s: %s)' % (time.time() - t0, text(t)), flush=True)
    return t


def family(sid):
    """the browser and all the processes it started"""
    out = []
    for p in glob.glob('/proc/[0-9]*/stat'):
        try: f = open(p).read().rsplit(')', 1)[1].split()
        except OSError: continue
        if int(f[3]) == sid and f[0] != 'Z': out.append(int(p.split('/')[2]))
    return out


def send(sid, sig):
    for p in family(sid):
        try: os.kill(p, sig)
        except OSError: pass


def watch(pid):
    frozen = False
    while family(pid):
        try: t = read()
        except RuntimeError: t = {'chip': 999, 'board': 999}
        if over(t, CLOSE):
            note('CLOSED ' + text(t)); send(pid, signal.SIGCONT); send(pid, signal.SIGTERM); time.sleep(1.5); send(pid, signal.SIGKILL); return
        if not frozen and over(t, FREEZE): frozen = True; note('FROZEN ' + text(t)); send(pid, signal.SIGSTOP)
        elif frozen and not over(t, START): frozen = False; note('RESUMED ' + text(t)); send(pid, signal.SIGCONT)
        time.sleep(0.25)


if __name__ == '__main__':
    if len(sys.argv) > 2 and sys.argv[1] == 'watch': watch(int(sys.argv[2]))
    else: print(text(read()))
