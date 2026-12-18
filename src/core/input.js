// Keyboard / mouse input with pointer lock (falls back to drag-to-look if lock is refused)
export class Input {
  constructor(canvas) {
    this.canvas = canvas; this.keys = new Set(); this.pressed = new Set(); this.mouse = { dx: 0, dy: 0, wheel: 0, buttons: 0, clicked: new Set(), released: new Set() };
    this.locked = false; this.dragLook = false; this.enabled = true; this.uiOpen = false; this.sensitivity = 1;
    addEventListener('keyup', (e) => { if (e.key === 'Alt') e.preventDefault(); });
    addEventListener('keydown', (e) => {
      if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (e.key === 'Alt' && !e.repeat) { e.preventDefault(); if (!this.uiOpen) this.toggleLock(); return; }
      if (['Tab', 'Space', 'F5', 'F9', 'ArrowUp', 'ArrowDown'].includes(e.code) || (e.code === 'KeyS' && e.ctrlKey)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.mouse.buttons = 0; });
    // Some embedded browsers forbid pointer lock entirely; there we use free-look (no button needed).
    this.lockAllowed = !(document.featurePolicy && document.featurePolicy.allowsFeature && !document.featurePolicy.allowsFeature('pointer-lock'));
    this.freeLook = !this.lockAllowed; this.cx = innerWidth / 2; this.cy = innerHeight / 2; this.inWin = false;
    addEventListener('mousemove', (e) => {
      this.cx = e.clientX; this.cy = e.clientY; this.inWin = true;
      if (this.locked || (this.freeLook && !this.uiOpen) || (this.dragLook && (this.mouse.buttons & 1) && !this.uiOpen)) { this.mouse.dx += e.movementX || 0; this.mouse.dy += e.movementY || 0; }
    });
    document.addEventListener('mouseleave', () => (this.inWin = false));
    canvas.addEventListener('mousedown', (e) => {
      this.mouse.buttons |= 1 << e.button; this.mouse.clicked.add(e.button);
      if (!this.locked && !this.uiOpen && this.enabled) this.requestLock();
    });
    addEventListener('mouseup', (e) => { this.mouse.buttons &= ~(1 << e.button); this.mouse.released.add(e.button); });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('wheel', (e) => { if (!this.uiOpen) this.mouse.wheel += Math.sign(e.deltaY); }, { passive: true });
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === canvas; if (this.locked) this.dragLook = false; this.lostAt = this.locked ? 0 : performance.now(); });
    document.addEventListener('pointerlockerror', () => { this.dragLook = true; });
  }
  // Ask for pointer lock. Retried on every click: browsers refuse a re-lock for ~1 s after Esc,
  // so a refusal only switches on drag-to-look until the next successful lock.
  // per-frame look extras: arrow keys always turn; in free-look, holding the cursor near an edge keeps turning
  beginFrame(dt) {
    if (this.uiOpen) return; const k = 900 * dt;
    if (this.keys.has('ArrowLeft')) this.mouse.dx -= k; if (this.keys.has('ArrowRight')) this.mouse.dx += k;
    if (this.keys.has('ArrowUp')) this.mouse.dy -= k * 0.6; if (this.keys.has('ArrowDown')) this.mouse.dy += k * 0.6;
    if (this.freeLook && this.inWin && !this.locked) {
      const ex = this.cx / innerWidth, ey = this.cy / innerHeight; const zone = 0.08;
      if (ex < zone) this.mouse.dx -= (1 - ex / zone) * 700 * dt; else if (ex > 1 - zone) this.mouse.dx += (1 - (1 - ex) / zone) * 700 * dt;
      if (ey < zone * 0.8) this.mouse.dy -= (1 - ey / (zone * 0.8)) * 350 * dt; else if (ey > 1 - zone * 0.8) this.mouse.dy += (1 - (1 - ey) / (zone * 0.8)) * 350 * dt;
    }
  }
  // Alt: capture / release the mouse. Where pointer lock is forbidden, Alt switches free-look on and off.
  toggleLock() {
    if (this.locked) { this.altReleased = true; this.exitLock(); this.onToggle?.(false); return; }
    if (!this.lockAllowed) { this.freeLook = !this.freeLook; this.lookOff = !this.freeLook; this.onToggle?.(this.freeLook); return; }
    this.lostAt = 0; this.lookOff = false; this.requestLock(); this.onToggle?.(true);
  }
  requestLock() {
    if (!this.lockAllowed) { if (!this.lookOff) this.freeLook = true; return; }
    if (this.locked || document.pointerLockElement === this.canvas) return;
    if (this.lostAt && performance.now() - this.lostAt < 1100) { this.dragLook = true; return; }
    const fail = () => { this.dragLook = true; };
    try { const p = this.canvas.requestPointerLock({ unadjustedMovement: false }); if (p && p.catch) p.catch(() => { try { const q = this.canvas.requestPointerLock(); if (q && q.catch) q.catch(fail); } catch (e) { fail(); } }); } catch (e) { fail(); }
  }
  exitLock() { if (document.pointerLockElement) document.exitPointerLock(); }
  down(code) { return this.enabled && this.keys.has(code); }
  hit(code) { return this.enabled && this.pressed.has(code); }
  btn(b) { return this.enabled && (this.mouse.buttons & (1 << b)) !== 0; }
  click(b) { return this.enabled && this.mouse.clicked.has(b); }
  release(b) { return this.mouse.released.has(b); }
  endFrame() { this.pressed.clear(); this.mouse.dx = 0; this.mouse.dy = 0; this.mouse.wheel = 0; this.mouse.clicked.clear(); this.mouse.released.clear(); }
}
