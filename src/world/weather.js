// Sky dome, sun/moon lighting, dynamic weather, precipitation, wind and temperature.
import * as THREE from 'three';
import { clamp, lerp, smoothstep, rand, pick } from '../core/utils.js';
import { seasonUniforms, hazeUniforms } from '../core/shaders.js';
import { FROSTBITE } from './layout.js';

const SKY_VS = `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }`;
const SKY_FS = `
uniform vec3 uSunDir; uniform vec3 uMoonDir; uniform vec3 uZenith; uniform vec3 uHorizon; uniform vec3 uGround; uniform vec3 uSunCol; uniform vec3 uCloudCol;
uniform sampler2D uNoise; uniform float uCloud; uniform float uNight; uniform float uSunVis; uniform float uFlash; uniform vec2 uWindOff; uniform float uWall; uniform vec3 uWallCol;
varying vec3 vDir;
float hash3(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }
float fbm(vec2 p){ return texture2D(uNoise, p * 0.125).r; } // ready-made cloud noise: a few lookups instead of 20 layers of maths per pixel
void main(){
  vec3 d = normalize(vDir); float h = d.y;
  vec3 col = mix(uHorizon, uZenith, pow(clamp(h,0.0,1.0), 0.45));
  col = mix(col, uGround, smoothstep(0.0, -0.2, h));
  float sd = max(dot(d, uSunDir), 0.0);
  col += uSunCol * (pow(sd, 900.0) * 30.0 + pow(sd, 10.0) * 0.35 + pow(sd, 3.0) * 0.08) * uSunVis * (1.0 - uCloud * 0.85);
  if (h > 0.0 && uNight > 0.01) {
    vec3 p = floor(d * 420.0); float r = hash3(p);
    float star = step(0.9975, r) * (0.5 + 0.5 * hash3(p + 3.1));
    col += vec3(star) * uNight * (1.0 - uCloud) * smoothstep(0.0, 0.25, h) * 1.4;
    float md = dot(d, uMoonDir); col += vec3(0.85, 0.88, 1.0) * smoothstep(0.99955, 0.9998, md) * uNight * 1.5 + vec3(0.06,0.07,0.1) * pow(max(md,0.0), 40.0) * uNight;
  }
  if (h > -0.02) {
    vec2 uv = d.xz / (max(h, 0.0) + 0.12) * 0.9 + uWindOff;
    float n = fbm(uv * 0.55) * 0.7 + fbm(uv * 1.7 + 4.0) * 0.3;
    float c = smoothstep(1.0 - uCloud - 0.18, 1.0 - uCloud + 0.32, n);
    vec2 toSun = uSunDir.xz / (abs(uSunDir.y) + 0.35) * 0.30; float n2 = fbm((uv + toSun) * 0.55) * 0.7 + fbm((uv + toSun) * 1.7 + 4.0) * 0.3; // thinner towards the sun = lit edge, thicker = shaded belly
    vec3 cc = uCloudCol * clamp(0.93 + (n - n2) * 1.9 * uSunVis - max(0.0, n - 0.62) * 0.9, 0.55, 1.28);
    cc += uSunCol * pow(sd, 5.0) * 0.4 * uSunVis;
    col = mix(col, cc, c * smoothstep(-0.02, 0.18, h) * 0.97);
  }
  col += vec3(uFlash);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb = mix(gl_FragColor.rgb, uWallCol, uWall * (1.0 - smoothstep(0.1, 0.5, h))); // short view: the foot of the sky is the same fog that hides the land
}`;

const PRECIP_VS = `
attribute vec3 aOff; attribute float aEnd;
uniform float uTime; uniform vec3 uCam; uniform vec3 uBox; uniform vec3 uVel; uniform float uLen; uniform float uSnow; uniform float uSize;
varying float vA;
void main(){
  vec3 base = uCam - uBox * 0.5;
  vec3 p0 = aOff * uBox + uVel * uTime;
  if (uSnow > 0.5) { p0.x += sin(uTime * 0.9 + aOff.y * 40.0) * 0.6; p0.z += cos(uTime * 0.7 + aOff.x * 40.0) * 0.6; }
  vec3 p = base + mod(p0 - base, uBox);
  p -= normalize(uVel) * uLen * aEnd;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * 60.0 / max(1.0, -mv.z);
  vA = 1.0 - smoothstep(10.0, 30.0, length(p - uCam));
}`;
const PRECIP_FS = `uniform vec3 uColor; uniform float uOpacity; uniform float uSnow; varying float vA;
void main(){ float a = uOpacity * vA; if (uSnow > 0.5) { vec2 c = gl_PointCoord - 0.5; a *= smoothstep(0.5, 0.15, length(c)); } gl_FragColor = vec4(uColor, a); }`;

export const WEATHER_TYPES = {
  clear: { label: 'Clear', cloud: 0.08, rain: 0, snow: 0, fog: 0.00034, wind: [3, 14] },
  partly: { label: 'Partly cloudy', cloud: 0.42, rain: 0, snow: 0, fog: 0.00045, wind: [6, 20] },
  overcast: { label: 'Overcast', cloud: 0.86, rain: 0, snow: 0, fog: 0.0008, wind: [8, 22] },
  rain: { label: 'Rain', cloud: 0.95, rain: 0.65, snow: 0, fog: 0.0024, wind: [10, 28] },
  storm: { label: 'Thunderstorm', cloud: 1, rain: 1, snow: 0, fog: 0.003, wind: [28, 55], thunder: true },
  fog: { label: 'Fog', cloud: 0.7, rain: 0, snow: 0, fog: 0.011, wind: [0, 5] },
  snow: { label: 'Snow', cloud: 0.95, rain: 0, snow: 0.6, fog: 0.004, wind: [5, 20] },
  blizzard: { label: 'Snowstorm', cloud: 1, rain: 0, snow: 1, fog: 0.014, wind: [40, 70] },
};
const SEASON_W = {
  summer: { clear: 35, partly: 30, overcast: 10, rain: 12, storm: 8, fog: 5 },
  fall: { clear: 24, partly: 26, overcast: 20, rain: 14, fog: 9, snow: 5, storm: 2 },
  winter: { clear: 25, partly: 18, overcast: 24, snow: 21, blizzard: 7, fog: 5 },
  spring: { clear: 26, partly: 26, overcast: 18, rain: 18, snow: 5, fog: 5, storm: 2 },
};
const MONTH_T = [-17, -13, -7, 3, 9, 13, 16, 15, 9, 3, -6, -14];

// tileable layered noise, 256 x 256
function cloudNoise() {
  const S = 256, d = new Uint8Array(S * S), v = new Float32Array(S * S); let amp = 0.5;
  for (let o = 0, n = 8; o < 5; o++, n *= 2, amp /= 2) { const g = Float32Array.from({ length: n * n }, (_, i) => { const q = Math.sin(i * 127.1 + o * 311.7) * 43758.5453; return q - Math.floor(q); }), st = n / S;
    for (let y = 0; y < S; y++) { const fy = y * st, j = fy | 0; let ty = fy - j; ty *= ty * (3 - 2 * ty); const r0 = j * n, r1 = ((j + 1) % n) * n; for (let x = 0; x < S; x++) { const fx = x * st, i = fx | 0, i1 = (i + 1) % n; let tx = fx - i; tx *= tx * (3 - 2 * tx); const a = g[r0 + i] + (g[r0 + i1] - g[r0 + i]) * tx, b = g[r1 + i] + (g[r1 + i1] - g[r1 + i]) * tx; v[y * S + x] += amp * (a + (b - a) * ty); } } }
  for (let i = 0; i < d.length; i++) d[i] = Math.min(255, v[i] * 255);
  const t = new THREE.DataTexture(d, S, S, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

export class Weather {
  constructor(game) {
    this.game = game; const scene = game.scene;
    this.type = 'partly'; this.target = { ...WEATHER_TYPES.partly }; this.cur = { ...WEATHER_TYPES.partly };
    this.nextChange = 0; this.windDir = 0.8; this.windSpeed = 10; this.windTarget = 10; this.flash = 0; this.nextBolt = 10; this.thunders = [];
    this.windOff = new THREE.Vector2(); this.temp = 8; this.lockedType = null;

    this.skyU = {
      uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uMoonDir: { value: new THREE.Vector3(0, 1, 0) }, uZenith: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() },
      uGround: { value: new THREE.Color(0.08, 0.09, 0.08) }, uSunCol: { value: new THREE.Color(1, 0.9, 0.7) }, uCloudCol: { value: new THREE.Color(1, 1, 1) },
      uCloud: { value: 0.3 }, uNight: { value: 0 }, uSunVis: { value: 1 }, uFlash: { value: 0 }, uWindOff: { value: this.windOff }, uNoise: { value: cloudNoise() }, uWall: { value: 0 }, uWallCol: { value: new THREE.Color() },
    };
    const sky = new THREE.Mesh(new THREE.SphereGeometry(4500, 32, 16), new THREE.ShaderMaterial({ uniforms: this.skyU, vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false, fog: false }));
    sky.frustumCulled = false; sky.renderOrder = -10; this.sky = sky; scene.add(sky);

    this.sun = new THREE.DirectionalLight(0xffffff, 2.5);
    this.sun.castShadow = false;
    const sc = this.sun.shadow.camera; sc.left = -70; sc.right = 70; sc.top = 70; sc.bottom = -70; sc.near = 5; sc.far = 340;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.6;
    scene.add(this.sun); scene.add(this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xbfd8ff, 0x4a4030, 0.8); scene.add(this.hemi);
    scene.fog = new THREE.FogExp2(0xaabbcc, 0.0007);

    // precipitation
    this.rain = this.makePrecip(7000, false); this.snowP = this.makePrecip(9000, true);
    scene.add(this.rain); scene.add(this.snowP);
    this.indoor = 0;
  }
  makePrecip(N, snow) {
    const g = new THREE.BufferGeometry(); const verts = snow ? N : N * 2;
    const off = new Float32Array(verts * 3), end = new Float32Array(verts);
    for (let i = 0; i < N; i++) {
      const x = Math.random(), y = Math.random(), z = Math.random();
      if (snow) { off.set([x, y, z], i * 3); } else { off.set([x, y, z, x, y, z], i * 6); end[i * 2 + 1] = 1; }
    }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(verts * 3), 3));
    g.setAttribute('aOff', new THREE.BufferAttribute(off, 3)); g.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
    const u = { uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector3(60, 30, 60) }, uVel: { value: new THREE.Vector3(0, snow ? -1.4 : -14, 0) }, uLen: { value: snow ? 0 : 0.55 }, uSnow: { value: snow ? 1 : 0 }, uSize: { value: 3.2 }, uColor: { value: new THREE.Color(snow ? 0xffffff : 0xaab4c0) }, uOpacity: { value: 0 } };
    const m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: PRECIP_VS, fragmentShader: PRECIP_FS, transparent: true, depthWrite: false });
    const obj = snow ? new THREE.Points(g, m) : new THREE.LineSegments(g, m);
    obj.frustumCulled = false; obj.userData.N = N; obj.userData.u = u; return obj;
  }
  pickWeather() {
    const time = this.game.time; const W = SEASON_W[time.season]; const h = time.hour;
    const entries = Object.entries(W).map(([k, w]) => [k, k === 'fog' && h > 3 && h < 9 ? w * 3 : w]);
    let tot = entries.reduce((a, e) => a + e[1], 0), r = Math.random() * tot, t = 'clear';
    for (const [k, w] of entries) { r -= w; if (r <= 0) { t = k; break; } }
    this.setType(t);
  }
  setType(t, instant = false) {
    const temp = this.baseTemp();
    if (t === 'rain' && temp < 0.5) t = 'snow'; if (t === 'storm' && temp < 3) t = 'snow';
    if ((t === 'snow' || t === 'blizzard') && temp > 3) t = 'rain';
    this.type = t; this.target = { ...WEATHER_TYPES[t] };
    this.windTarget = rand(...this.target.wind);
    this.nextChange = this.game.time.total + rand(120, 480);
    if (instant) Object.assign(this.cur, this.target);
  }
  baseTemp() {
    const t = this.game.time; const m = t.month - 1; const dfrac = t.date.day / 30;
    const mt = lerp(MONTH_T[m], MONTH_T[(m + 1) % 12], clamp(dfrac - 0.5, 0, 1) * 0.5);
    const diurnal = Math.cos((t.hour - 15) / 24 * Math.PI * 2) * 6;
    return mt + diurnal * (1 - (this.cur?.cloud || 0) * 0.6);
  }
  tempAt(y) { return this.temp - Math.max(0, y - 30) * 0.0065; }
  windVec() { return new THREE.Vector2(Math.sin(this.windDir), Math.cos(this.windDir)); } // direction wind blows TOWARD (x,z)
  get windKmh() { return this.windSpeed; }
  get precip() { return Math.max(this.cur.rain, this.cur.snow); }

  update(dt, camPos) {
    const time = this.game.time;
    if (!this.lockedType && time.total > this.nextChange) this.pickWeather();
    const k = 1 - Math.exp(-dt * time.scale / 60 / 35); // blend over ~35 game min
    if (this.raw) for (const key of ['cloud', 'rain', 'snow', 'fog']) this.cur[key] = this.raw[key]; // undo last frame's Frostbite override
    for (const key of ['cloud', 'rain', 'snow', 'fog']) this.cur[key] = lerp(this.cur[key], this.target[key], k);
    // Frostbite Basin has its own climate: it is always a cold, snowy, foggy winter day in there
    const zf = smoothstep(FROSTBITE.r + FROSTBITE.blend, FROSTBITE.r * 0.7, Math.hypot(camPos.x - FROSTBITE.x, camPos.z - FROSTBITE.z)); this.game.terrain.zoneF = zf; this.zoneF = zf;
    this.raw = { cloud: this.cur.cloud, rain: this.cur.rain, snow: this.cur.snow, fog: this.cur.fog };
    if (zf > 0) { const c = this.cur; c.rain *= 1 - zf; c.snow = Math.max(c.snow, 0.55 * zf + (this.type === 'blizzard' ? 0.4 * zf : 0)); c.fog = Math.max(c.fog, 0.0042 * zf); c.cloud = Math.max(c.cloud, 0.9 * zf); }
    // wind
    this.windDir += (Math.sin(time.total * 0.013) * 0.02 + (Math.random() - 0.5) * 0.02) * dt;
    this.windSpeed = lerp(this.windSpeed, this.windTarget * (1 + 0.25 * Math.sin(performance.now() * 0.0007) * Math.sin(performance.now() * 0.0013)), k * 3);
    const wv = this.windVec();
    seasonUniforms.uWind.value += dt * (0.7 + this.windSpeed * 0.045); seasonUniforms.uGust.value = clamp(0.18 + this.windSpeed * 0.022, 0.2, 1.3);
    this.windOff.x += wv.x * this.windSpeed * dt * 0.00012; this.windOff.y += wv.y * this.windSpeed * dt * 0.00012;
    this.temp = this.baseTemp() - this.cur.rain * 2 - this.cur.snow * 1 - zf * 22; // the basin sits around -10 °C even in July

    // seasons: autumn tint and ground snow
    const { month, day: dom } = time.date;
    const autumn = month === 9 ? smoothstep(1, 30, dom) * 0.8 : month === 10 ? 1 : month === 11 ? 0.7 : 0;
    seasonUniforms.uAutumn.value = autumn;
    const T = this.game.terrain;
    const winterBase = (month === 12 || month <= 2) ? 1 : month === 11 ? smoothstep(5, 25, dom) : month === 3 ? 1 - smoothstep(10, 31, dom) * 0.6 : month === 4 ? 0.4 * (1 - smoothstep(1, 20, dom)) : 0;
    const gdt = dt * time.scale / 3600; // game hours
    const outT = this.temp + zf * 22; // the world's real temperature, without Frostbite's private climate, so basin snow never spills out
    if (this.raw.snow > 0.1 && outT < 1) T.groundSnow = Math.min(1, T.groundSnow + this.raw.snow * gdt * 0.25);
    else if (outT > 2) T.groundSnow = Math.max(winterBase, T.groundSnow - gdt * 0.03 * (outT - 1));
    T.groundSnow = Math.max(T.groundSnow, winterBase);
    seasonUniforms.uSnow.value = Math.max(T.groundSnow, zf);

    // sun position
    const h = time.hour, sr = time.sunrise, ss = time.sunset; const doy = time.dayOfYear;
    const maxElev = (34 + 23.4 * Math.sin((doy - 80) / 365 * Math.PI * 2)) * Math.PI / 180;
    let dayT = (h - sr) / (ss - sr); // 0..1 during day
    const elev = Math.sin(clamp(dayT, -0.5, 1.5) * Math.PI) * maxElev * (dayT < 0 || dayT > 1 ? 0.6 : 1);
    const az = Math.PI * dayT; // east (+x) -> south (+z) -> west (-x)
    const sunDir = new THREE.Vector3(Math.cos(az) * Math.cos(elev), Math.sin(elev), Math.abs(Math.sin(az)) * Math.cos(elev) + 0.15).normalize();
    this.sunDir = sunDir; this.skyU.uSunDir.value.copy(sunDir);
    const moonDir = sunDir.clone().multiplyScalar(-1); moonDir.y = Math.abs(moonDir.y) * 0.8 + 0.25; moonDir.normalize();
    this.skyU.uMoonDir.value.copy(moonDir);
    const sElev = sunDir.y;
    const day = smoothstep(-0.12, 0.18, sElev); const golden = smoothstep(0.35, 0.02, sElev) * smoothstep(-0.12, 0.02, sElev);
    const night = 1 - smoothstep(-0.2, 0.02, sElev); this.daylight = day; this.night = night;
    const cloud = this.cur.cloud, fogAmt = smoothstep(0.002, 0.012, this.cur.fog);
    // colours
    const zen = new THREE.Color(0.16, 0.36, 0.78), hor = new THREE.Color(0.6, 0.72, 0.88);
    zen.lerp(new THREE.Color(0.22, 0.27, 0.48), golden * 0.6); hor.lerp(new THREE.Color(1.0, 0.55, 0.28), golden * 0.85);
    const grey = new THREE.Color(0.55, 0.58, 0.62); zen.lerp(grey, cloud * 0.75); hor.lerp(new THREE.Color(0.66, 0.68, 0.7), cloud * 0.7);
    hor.lerp(new THREE.Color(0.75, 0.77, 0.78), fogAmt);
    const nz = new THREE.Color(0.006, 0.01, 0.028), nh = new THREE.Color(0.02, 0.03, 0.055);
    zen.lerp(nz, night); hor.lerp(nh, night);
    zen.multiplyScalar(lerp(1, 0.45, (1 - day) * (1 - night))); hor.multiplyScalar(lerp(1, 0.55, (1 - day) * (1 - night))); // dusk dim
    this.skyU.uZenith.value.copy(zen); this.skyU.uHorizon.value.copy(hor);
    this.skyU.uCloud.value = cloud; this.skyU.uNight.value = night; this.skyU.uSunVis.value = smoothstep(-0.05, 0.05, sElev);
    const sunCol = new THREE.Color(1, 0.95, 0.85).lerp(new THREE.Color(1, 0.55, 0.25), golden);
    this.skyU.uSunCol.value.copy(sunCol);
    const cloudCol = new THREE.Color(1, 1, 1).lerp(new THREE.Color(0.45, 0.47, 0.5), cloud * 0.7).lerp(new THREE.Color(1, 0.7, 0.55), golden * 0.5).multiplyScalar(Math.max(0.04, day));
    this.skyU.uCloudCol.value.copy(cloudCol);
    this.skyU.uGround.value.copy(hor).multiplyScalar(0.35);

    // lights
    const indoor = this.indoor;
    this.sun.position.copy(camPos).addScaledVector(sElev > -0.05 ? sunDir : moonDir, 170);
    this.sun.target.position.copy(camPos);
    if (sElev > -0.05) { this.sun.color.copy(sunCol); this.sun.intensity = 2.9 * day * (1 - cloud * 0.78) * (1 - fogAmt * 0.5); }
    else { this.sun.color.setRGB(0.55, 0.7, 1.0); this.sun.intensity = 0.62 * smoothstep(-0.05, -0.16, sElev) * (1 - cloud * 0.7); } // moonlight
    this.sun.castShadow = false;
    this.hemi.color.copy(zen).lerp(new THREE.Color(1, 1, 1), 0.35).lerp(new THREE.Color(0.3, 0.42, 0.75), 1 - day); // the sky still glows blue after sunset
    this.hemi.groundColor.setRGB(0.32, 0.28, 0.2).lerp(new THREE.Color(0.07, 0.09, 0.14), 1 - day);
    const ibl = !!this.game.scene.environment; // sky image-based lighting carries most of the ambient when on
    // (Lambert foliage/terrain props still rely on the hemisphere light; PBR materials also get the sky map)
    this.hemi.intensity = lerp(lerp(0.75, 0.34, night), ibl ? 0.78 : 1.05, day) * (1 - indoor * 0.35) + this.flash * 3;
    this.game.scene.environmentIntensity = lerp(0.3, 0.6, day) * (1 - indoor * 0.6) + night * 0.3;
    seasonUniforms.uAmb.value = lerp(1.3, 1.8, day);
    // fog
    const fog = this.game.scene.fog; fog.color.copy(hor).lerp(zen, 0.32 * (1 - cloud) * day);
    fog.density = this.cur.fog * (this.game.settings?.fogMul || 1);
    hazeUniforms.uHazeColor.value.copy(fog.color); hazeUniforms.uHaze.value = clamp(0.38 + cloud * 0.3 + fogAmt * 0.6 + night * 0.2, 0, 1);
    this.game.renderer.toneMappingExposure = lerp(1.9, 1.0, day);

    // precipitation
    const t = performance.now() / 1000;
    const wx = wv.x * this.windSpeed / 3.6 * 0.6, wz = wv.y * this.windSpeed / 3.6 * 0.6;
    for (const [obj, amt, snow] of [[this.rain, this.cur.rain, false], [this.snowP, this.cur.snow, true]]) {
      const u = obj.userData.u; u.uTime.value = t; u.uCam.value.copy(camPos);
      u.uVel.value.set(wx * (snow ? 0.6 : 1), snow ? -1.3 : -14, wz * (snow ? 0.6 : 1));
      const a = amt * (1 - indoor);
      u.uOpacity.value = snow ? clamp(a * 1.2, 0, 0.95) : clamp(a * 0.55, 0, 0.5);
      obj.visible = a > 0.02;
      const N = obj.userData.N; obj.geometry.setDrawRange(0, Math.floor(N * clamp(amt, 0, 1)) * (snow ? 1 : 2));
      if (!snow) u.uColor.value.setRGB(0.6, 0.65, 0.72).multiplyScalar(lerp(0.25, 1, day));
    }
    // lightning
    this.flash = Math.max(0, this.flash - dt * 4);
    if (this.target.thunder && this.cur.rain > 0.6) {
      this.nextBolt -= dt;
      if (this.nextBolt <= 0) { this.nextBolt = rand(7, 26); this.flash = rand(0.5, 1.2); const dist = rand(300, 3000); this.thunders.push({ t: dist / 343, dist }); }
    }
    for (let i = this.thunders.length - 1; i >= 0; i--) { const th = this.thunders[i]; th.t -= dt; if (th.t <= 0) { this.game.audio?.thunder(th.dist); this.thunders.splice(i, 1); } }
    this.skyU.uFlash.value = this.flash * 0.6;
    this.sky.position.copy(camPos);

    // water colour follows sky
    if (T.waterMat) { T.waterMat.color.copy(hor).multiplyScalar(0.35).lerp(new THREE.Color(0.08, 0.16, 0.2), 0.5); const o = T.waterMat.normalMap.offset; o.x += dt * 0.004 * (1 + this.windSpeed * 0.05); o.y += dt * 0.002; }
  }
  label() { return WEATHER_TYPES[this.type].label; }
  serialize() { return { type: this.type, windDir: this.windDir, next: this.nextChange, snow: this.game.terrain.groundSnow }; }
  load(d) { this.setType(d.type || 'partly', true); this.windDir = d.windDir || 0; this.nextChange = d.next || 0; this.game.terrain.groundSnow = d.snow || 0; }
}
