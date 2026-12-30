"""Drives Firefox through its built-in Marionette port. Only the Python standard library is needed."""
import base64, json, os, signal, socket, subprocess, sys, time
import heat

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, '.bench')
PORT = 2828
PREFS = {'marionette.port': PORT, 'browser.shell.checkDefaultBrowser': False, 'browser.startup.homepage_override.mstone': 'ignore', 'browser.aboutwelcome.enabled': False,
         'datareporting.policy.dataSubmissionEnabled': False, 'toolkit.telemetry.reportingpolicy.firstRun': False, 'browser.sessionstore.resume_from_crash': False,
         'dom.max_script_run_time': 0, 'webgl.enable-privileged-extensions': True, 'dom.disable_beforeunload': True, 'privacy.reduceTimerPrecision': False}


def launch(novsync=False):
    """Starts a separate Firefox with its own throwaway profile; remembers its process id so stop() ends only that one."""
    heat.wait_cool(rest=1); prof = os.path.join(OUT, 'profile'); os.makedirs(prof, exist_ok=True)
    with open(os.path.join(prof, 'user.js'), 'w') as f:
        for k, v in dict(PREFS, **{'layout.frame_rate': 0 if novsync else -1, 'browser.cache.check_doc_frequency': 1}).items(): f.write('user_pref(%s, %s);\n' % (json.dumps(k), json.dumps(v)))
    p = subprocess.Popen(['firefox', '--marionette', '--remote-allow-system-access', '--no-remote', '--profile', prof, 'about:blank'], stdout=open(os.path.join(OUT, 'ff.log'), 'w'), stderr=subprocess.STDOUT, start_new_session=True)
    open(os.path.join(OUT, 'pid'), 'w').write(str(p.pid))
    subprocess.Popen([sys.executable, heat.__file__, 'watch', str(p.pid)], start_new_session=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); return p  # it ends when the browser does


def stop():
    try: pid = int(open(os.path.join(OUT, 'pid')).read())
    except (OSError, ValueError): return
    try:
        if os.path.join(OUT, 'profile') not in open('/proc/%d/cmdline' % pid).read(): return
        heat.send(pid, signal.SIGCONT); os.kill(pid, 15)
        for _ in range(60):
            if not os.path.exists('/proc/%d' % pid) or open('/proc/%d/stat' % pid).read().split()[2] == 'Z': break
            time.sleep(0.1)
    except OSError: pass


class FF:
    def __init__(self, timeout=40):
        end = time.time() + timeout
        while True:
            try:
                self.s = socket.create_connection(('127.0.0.1', PORT), timeout=5); self.s.settimeout(900); self.buf = b''; self._recv(); break
            except OSError:
                if time.time() > end: raise
                time.sleep(0.3)
        self.n = 0; self.cmd('WebDriver:NewSession', {}); self.cmd('WebDriver:SetTimeouts', {'script': 140000, 'pageLoad': 60000})

    def _recv(self):
        while b':' not in self.buf:
            d = self.s.recv(65536)
            if not d: raise OSError('closed')
            self.buf += d
        n, rest = self.buf.split(b':', 1); n = int(n)
        while len(rest) < n:
            d = self.s.recv(1 << 20)
            if not d: raise OSError('closed')
            rest += d
        self.buf = rest[n:]; return json.loads(rest[:n])

    def cmd(self, name, params=None):
        self.n += 1; m = json.dumps([0, self.n, name, params or {}]).encode(); self.s.sendall(str(len(m)).encode() + b':' + m)
        while True:
            r = self._recv()
            if r[1] == self.n: break
        if r[2]: raise RuntimeError(r[2].get('message', '') + '\n' + r[2].get('stacktrace', '')[:600])
        return r[3]

    def js(self, script, *args): return self.cmd('WebDriver:ExecuteScript', {'script': script, 'args': list(args), 'newSandbox': False, 'sandbox': None})['value']

    def ajs(self, script, *args):
        """`script` is the body of an async function with its arguments in A."""
        w = 'const done = arguments[arguments.length-1], A = [...arguments].slice(0,-1); (async () => {' + script + '})().then(v => done({v}), e => done({e: String(e) + "\\n" + (e && e.stack)}));'
        r = self.cmd('WebDriver:ExecuteAsyncScript', {'script': w, 'args': list(args), 'newSandbox': False, 'sandbox': None})['value']
        if r and r.get('e'): raise RuntimeError(r['e'])
        return r.get('v') if r else None

    def shot(self, name):
        with open(os.path.join(OUT, name), 'wb') as f: f.write(base64.b64decode(self.cmd('WebDriver:TakeScreenshot', {'full': False, 'hash': False})['value']))

    def close(self):
        try: self.cmd('WebDriver:DeleteSession')
        except Exception: pass
        self.s.close()
