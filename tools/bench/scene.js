// extra situations, used after bench.js: A[4] = name, A[5] = ms to measure. Leaves the scene standing for a picture
const T = async (ms) => { B.clear(); B.on = true; const y = g.player.yaw, t0 = performance.now(); let t; while ((t = performance.now() - t0) < ms) { if (!g.player.vehicle) g.player.yaw = y + t / ms * 6.283; await wait(16); } B.on = false; g.player.yaw = y; const late = B.ft.filter((v) => v > 20).length / B.ft.length * 100; return `${A[4].padEnd(10)} cpu ${st(B.cpu)}  gpu ${st(B.gpu)}  fps ${(1000 / mean(B.ft)).toFixed(0)}  late ${late.toFixed(0)}% worst ${Math.max(...B.ft).toFixed(0)}  calls ${mean(B.calls).toFixed(0)}  ktris ${(mean(B.tris) / 1000).toFixed(0)}`; };
const p = g.player, say = A[4];
if (p.vehicle) p.vehicle.speed = 0, g.vehicles.exit?.(); p.stance = 'stand';
if (say === 'winter') { await place(40, 240, 0); g.time.total = g.time.fromDate(1, 15, 13, 0); g.vegetation.setSeasonLeaves(1); g.weather.setType('snow', true); await wait(2500); }
else if (say === 'winterwood') { await place(-150, -350, 0); g.time.total = g.time.fromDate(1, 15, 13, 0); g.vegetation.setSeasonLeaves(1); g.weather.setType('blizzard', true); await wait(2500); }
else if (say === 'rain') { await place(40, 240, 0); g.weather.setType('rain', true); await wait(2500); }
else if (say === 'vision') { await place(-385, -300, 0.4); p.stance = 'crouch'; await wait(1500); }
else if (say === 'night') { await place(-385, -300, 0.4); g.time.total = g.time.fromDate(9, 8, 23, 0); await wait(1500); }
else if (say === 'drive') { await place(-300, 278, 1.57); const v = g.vehicles.list.find((o) => o.def.type === 'truck' || o.def.type === 'car') || g.vehicles.list[0]; v.pos.set(-300, g.terrain.heightAt(-300, 283) + 0.3, 283); v.yaw = Math.PI / 2; v.speed = 0; v.fuel = 50; g.vehicles.enter(v); v.on = true; const d = g.input.down; g.input.down = (k) => (k === 'KeyW' ? true : d.call(g.input, k)); setTimeout(() => { g.input.down = d; }, A[5] + 3500); await wait(3000); }
else if (say === 'dunes' || say === 'edmonton') { const R = g.regions, k = say === 'dunes' ? 'B' : 'C'; if (R.at !== k) await R.cross(k); await wait(4000); }
else if (say === 'back') { await g.regions.cross('A'); await wait(2500); }
return await T(A[5]);
