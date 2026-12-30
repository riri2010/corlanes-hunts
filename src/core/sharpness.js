// Keeps the picture smooth when the graphics chip can't keep up (small laptops slow down as they get warm): the game is drawn with a few pixels fewer, one small
// step at a time. It goes back up when there has been time to spare for a while. If that turns out to be too much after all, it stays down for good.
export class Sharpness {
  constructor(game, renderer, steps) { this.g = game; this.r = renderer; this.steps = steps; this.i = 0; this.floor = 0; this.fine = 0; this.bad = 0; this.reset(); renderer.setPixelRatio(steps[0]); }
  get ratio() { return this.steps[this.i]; }
  reset() { this.t = this.n = this.cpu = this.late = 0; }
  set(i) { this.i = i; this.r.setPixelRatio(this.steps[i]); this.g.post?.resize(); this.hold = 60; this.fine = this.bad = 0; }
  // ms: since the last frame, cpu: how much of that the game itself worked
  frame(ms, cpu, live) {
    if (!live || document.hidden || ms > 250) { this.reset(); return; } if (this.hold > 0) { this.hold--; return; }
    this.t += ms; this.n++; this.cpu += cpu; if (ms > 25) this.late++; if (this.t < 2500) return;
    const late = this.late / this.n, busy = this.cpu / this.n; this.reset();
    if (late > 0.08 && busy < 12.5) { this.fine = 0; if (++this.bad >= 2 && this.i < this.steps.length - 1) { if (this.rose) { this.floor = this.i + 1; this.rose = false; } this.set(this.i + 1); } } // the processor was done in time, so it is the graphics
    else { this.bad = 0; if (late < 0.01) this.fine++; else this.fine = 0; if (this.fine >= 24 && this.i > this.floor) { this.rose = true; this.set(this.i - 1); } }
  }
}
