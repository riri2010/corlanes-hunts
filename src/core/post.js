// Hunter vision (the grey world with golden animals while you crouch). The game itself is drawn straight to the screen. Hunter vision copies that finished picture and recolours it,
// so crouching never needs a second version of every shader (that used to freeze the game for a second or two).
import * as THREE from 'three';
import { updateLamps } from './lite.js';
import { DRAW } from '../world/batch.js';
import { eye, mergeNew } from './rig.js';
import { Flat } from './flat.js';

export const ANIMAL_LAYER = 2;
// tag a model so hunter vision highlights it
export function markAnimal(root) { root.traverse((o) => { if (o.isMesh && !o.userData.part) o.layers.enable(ANIMAL_LAYER); }); }

const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uVig: { value: 0.32 }, uSat: { value: 1.06 }, uContrast: { value: 1.05 }, uGrain: { value: 0.022 }, uShadowTint: { value: new THREE.Vector3(0.985, 1.0, 1.03) }, uHighTint: { value: new THREE.Vector3(1.03, 1.0, 0.96) }, uRes: { value: new THREE.Vector2(1920, 1080) },
    tMask: { value: null }, uSense: { value: 0 }, uMaskTexel: { value: new THREE.Vector2(1 / 960, 1 / 540) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse, tMask; uniform float uTime, uVig, uSat, uContrast, uGrain, uSense; uniform vec3 uShadowTint, uHighTint; uniform vec2 uRes, uMaskTexel; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec4 c = texture2D(tDiffuse, vUv); vec3 col = c.rgb, was = col;
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(l), col, uSat);
      col = mix(col * uShadowTint, col * uHighTint, smoothstep(0.15, 0.75, l));
      col = (col - 0.5) * uContrast + 0.5;
      vec2 d = vUv - 0.5; d.x *= uRes.x / uRes.y; col *= mix(1.0, smoothstep(1.05, 0.25, length(d)), uVig);
      if (uSense > 0.001) {
        // hunter vision: the world drains to a cool dark grey; animals keep their shading but turn gold,
        // with a bright inner rim, a crisp yellow outline and a soft pulsing glow (bigger on far-off animals)
        vec4 mc = texture2D(tMask, vUv); float m = mc.r;
        float r1 = 0.0, r2 = 0.0, far = mc.g;
        for (int i = 0; i < 12; i++) {
          float a = float(i) * 0.5236; vec2 dir = vec2(cos(a), sin(a));
          vec4 s1 = texture2D(tMask, vUv + dir * uMaskTexel * 2.0); vec4 s2 = texture2D(tMask, vUv + dir * uMaskTexel * (6.0 + far * 6.0));
          r1 += s1.r; r2 += s2.r; far = max(far, max(s1.g, s2.g));
        }
        r1 /= 12.0; r2 /= 12.0;
        float outline = (1.0 - m) * smoothstep(0.02, 0.35, r1);
        float rim = m * smoothstep(0.95, 0.55, r1);
        float pulse = 0.82 + 0.18 * sin(uTime * 3.2);
        float glow = (1.0 - m) * (1.0 - outline) * r2 * (0.7 + far * 1.3) * pulse;
        float gl = dot(col, vec3(0.299, 0.587, 0.114));
        vec3 grey = vec3(gl) * vec3(0.7, 0.73, 0.79);
        vec3 gold = mix(vec3(1.0, 0.74, 0.1), vec3(1.0, 0.95, 0.55), smoothstep(0.15, 0.7, gl)) * (0.55 + gl * 1.1);
        vec3 hv = mix(grey, gold, m) + vec3(1.0, 0.97, 0.75) * rim * 0.55 + vec3(1.0, 0.86, 0.18) * outline * 1.1 + vec3(1.0, 0.8, 0.15) * glow * 0.75;
        col = mix(col, hv, uSense);
      }
      col += (h(floor(vUv * uRes) + fract(uTime * 7.31) * 113.0) - 0.5) * uGrain;
      gl_FragColor = vec4(clamp(mix(was, col, min(1.0, uSense * 1.5)), 0.0, 1.0), 1.0);
    }`,
};

export class Post {
  constructor(game) {
    this.game = game; this.DRAW = DRAW; const { renderer } = game;
    this.grade = new THREE.ShaderMaterial({ ...GradeShader, depthTest: false, depthWrite: false }); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.grade); this.quad.frustumCulled = false; this.quadScene = new THREE.Scene(); this.quadScene.add(this.quad);
    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.shot = null;
    // hunter vision: animals are also on layer ANIMAL_LAYER; they're drawn white-on-black into a small mask
    this.maskRT = new THREE.WebGLRenderTarget(4, 4); this.maskMat = new THREE.ShaderMaterial({ // red = animal, green = how far away it is (far ones get a bigger glow)
      vertexShader: '#include <common>\n#include <skinning_pars_vertex>\nvarying float vD; void main(){\n#include <skinbase_vertex>\n#include <begin_vertex>\n#include <skinning_vertex>\nvec4 mv = modelViewMatrix * vec4(transformed, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'varying float vD; void main(){ gl_FragColor = vec4(1.0, clamp((vD - 25.0) / 220.0, 0.0, 1.0), 0.0, 1.0); }', fog: false });
    this.grade.uniforms.tMask.value = this.maskRT.texture; this.sense = 0;
    this.resize();
  }
  // two dummies that make hunter vision's own shaders ready
  sample() {
    const g = new THREE.Group(), box = new THREE.BoxGeometry(0.01, 0.01, 0.01), n = box.attributes.position.count, r = this.game.renderer; box.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(n * 4), 4)); box.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(n * 4), 4));
    const s = new THREE.SkinnedMesh(box, this.maskMat), b = new THREE.Bone(); s.add(b); s.bind(new THREE.Skeleton([b])); g.add(s, new THREE.Mesh(box, this.maskMat));
    r.setRenderTarget(this.maskRT); this.game.warm.begin(g); r.setRenderTarget(null); return this.quadScene;
  }
  resize() {
    const r = this.game.renderer; const s = r.getSize(new THREE.Vector2()), px = r.getDrawingBufferSize(new THREE.Vector2()); this.shot?.dispose(); this.shot = null;
    this.grade.uniforms.uRes.value.set(px.x, px.y);
    const mw = Math.max(4, Math.round(s.x * r.getPixelRatio() / 2)), mh = Math.max(4, Math.round(s.y * r.getPixelRatio() / 2));
    this.maskRT.setSize(mw, mh); this.grade.uniforms.uMaskTexel.value.set(1 / mw, 1 / mh);
  }
  // a small picture from another camera (trail cameras, monster photos), as rows of RGBA from the bottom up. It is drawn in a corner of the screen just before the
  // real frame covers it: drawing it anywhere else would need a second version of every shader, and building those froze the game
  capture(W, H, cam) {
    const r = this.game.renderer, gl = r.getContext(), v = r.getViewport(new THREE.Vector4()), k = r.getPixelRatio(), buf = new Uint8Array(W * H * 4); cam.updateMatrixWorld(); updateLamps(cam); eye.setFromMatrixPosition(cam.matrixWorld); mergeNew(); r.setRenderTarget(null); r.setViewport(0, 0, W / k, H / k); DRAW.on = true;
    try { r.render(this.game.scene, cam); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, buf); } finally { DRAW.on = DRAW.proj = false; r.setViewport(v); } return buf;
  }
  renderMask() {
    const g = this.game, r = g.renderer, scene = g.scene, cam = g.camera;
    const bg = scene.background, ov = scene.overrideMaterial, mask = cam.layers.mask, su = r.shadowMap.needsUpdate, au = r.shadowMap.autoUpdate;
    const cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha();
    scene.background = null; scene.overrideMaterial = this.maskMat; cam.layers.set(ANIMAL_LAYER); r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false;
    r.setRenderTarget(this.maskRT); r.setClearColor(0x000000, 1); r.clear(); r.render(scene, cam); r.setRenderTarget(null);
    scene.background = bg; scene.overrideMaterial = ov; cam.layers.mask = mask; r.shadowMap.autoUpdate = au; r.shadowMap.needsUpdate = su; r.setClearColor(cc, ca);
  }
  frame(dt) {
    const g = this.game, U = this.grade.uniforms, r = g.renderer; U.uTime.value += dt; U.uVig.value = 0.28 + g.weather.night * 0.25;
    // hunter vision fades in while crouched or prone on foot
    const p = g.player; const want = g.playing && !g.modal && p && !p.vehicle && (p.stance === 'crouch' || p.stance === 'prone') && g.settings.hunterVision !== false ? 1 : 0;
    this.sense += (want - this.sense) * Math.min(1, dt * 5); if (this.sense < 0.002) this.sense = 0;
    U.uSense.value = this.sense; mergeNew(); const F = (this.flat ||= new Flat(g.scene, g.camera)); eye.setFromMatrixPosition(g.camera.matrixWorld);
    try { if (g.noFlat) { g.camera.updateMatrixWorld(); updateLamps(g.camera); DRAW.on = true; r.render(g.scene, g.camera); return; } // the long way round, for comparing
      F.prepare(dt); updateLamps(g.camera); DRAW.flat = true; g.scene.matrixWorldAutoUpdate = false; r.render(g.scene, g.camera); if (this.sense > 0) this.vision(); }
    finally { DRAW.on = DRAW.proj = DRAW.flat = false; g.scene.matrixWorldAutoUpdate = true; }
  }
  vision() {
    const r = this.game.renderer, px = r.getDrawingBufferSize(new THREE.Vector2());
    if (!this.shot) { this.shot = new THREE.FramebufferTexture(px.x, px.y); this.shot.format = THREE.RGBFormat; this.shot.internalFormat = 'RGB8'; /* the screen has no see-through channel, and the browser refuses to copy it into a picture that does */ this.shot.minFilter = this.shot.magFilter = THREE.LinearFilter; this.grade.uniforms.tDiffuse.value = this.shot; }
    r.copyFramebufferToTexture(this.shot); this.renderMask(); r.render(this.quadScene, this.quadCam);
  }
}
