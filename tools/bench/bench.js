// A: [list of [name, x, z, yaw], ms at each, weather, hour, ...]
const g = game, r = g.renderer, gl = r.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2') || gl.getExtension('EXT_disjoint_timer_query'), wait = (ms) => new Promise((s) => setTimeout(s, ms));
if (!g.playing) { document.querySelector('[data-sandbox]').click(); await wait(300); }
g.ui.close?.(); g.modal = false; g.paused = false; g.input.requestLock = () => {};
if (!window.__b) {
  const B = window.__b = { on: false, pend: [] }, T = ext?.TIME_ELAPSED_EXT || 0x88BF, raf = window.requestAnimationFrame.bind(window); B.clear = () => Object.assign(B, { cpu: [], gpu: [], ft: [], calls: [], tris: [], last: 0 }); B.clear();
  window.requestAnimationFrame = (cb) => cb.name === 'loop' && window.__hold ? (window.__kept = cb, 0) : raf((t) => {
    if (!B.on || cb.name !== 'loop') return cb(t);
    const q = gl.createQuery(); r.info.autoReset = false; r.info.reset(); gl.beginQuery(T, q); const t0 = performance.now(); cb(t); const t1 = performance.now(); gl.endQuery(T);
    B.cpu.push(t1 - t0); B.pend.push(q); B.calls.push(r.info.render.calls); B.tris.push(r.info.render.triangles); if (B.last) B.ft.push(t0 - B.last); B.last = t0; r.info.autoReset = true;
    while (B.pend.length && gl.getQueryParameter(B.pend[0], gl.QUERY_RESULT_AVAILABLE)) { const p = B.pend.shift(); B.gpu.push(gl.getQueryParameter(p, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(p); }
  });
}
const B = window.__b, mean = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1), st = (a) => { a = [...a].sort((x, y) => x - y); return [mean(a), a[a.length >> 1] || 0, a[Math.floor(a.length * 0.95)] || 0].map((v) => v.toFixed(1)).join('/'); };
g.weather.setType(A[2], true);
const place = async (x, z, yaw) => { g.time.total = g.time.fromDate(9, 8, Math.floor(A[3]), 0); g.player.health = 100; g.player.teleport(x, z, yaw); g.player.yaw = yaw; g.player.pitch = 0; g.playing = true; g.modal = false; };
const out = [];
for (const [name, x, z, yaw] of A[0]) {
  await place(x, z, yaw); await wait(700); B.clear(); B.on = true; const t0 = performance.now(); let t; while ((t = performance.now() - t0) < A[1]) { g.player.yaw = yaw + t / A[1] * 6.283; await wait(16); } B.on = false;
  const late = B.ft.filter((v) => v > 20).length / B.ft.length * 100, worst = Math.max(...B.ft);
  out.push(`${name.padEnd(10)} cpu ${st(B.cpu)}  gpu ${st(B.gpu)}  frame ${st(B.ft)}  fps ${(1000 / mean(B.ft)).toFixed(0)}  late ${late.toFixed(0)}% worst ${worst.toFixed(0)}  calls ${mean(B.calls).toFixed(0)}  ktris ${(mean(B.tris) / 1000).toFixed(0)}`);
}
if (A[0].length) return out.join('\n') + `\nbuffer ${gl.drawingBufferWidth}x${gl.drawingBufferHeight}, ${r.info.programs.length} shaders`;
