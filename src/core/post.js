// Post-processing for a more photographic look: HDR render → soft bloom → ACES tone map →
// colour grade (gentle contrast, saturation, warm/cool split toning, vignette, fine film grain).
// Also builds the sky-based environment map that lights every PBR material (image-based lighting).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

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
      vec4 c = texture2D(tDiffuse, vUv); vec3 col = c.rgb;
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
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), c.a);
    }`,
};

export class Post {
  constructor(game) {
    this.game = game; const { renderer, scene, camera } = game; this.enabled = false; // only hunter vision needs it
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: game.lowSpec ? 0 : 4 }); // no MSAA buffer on weak GPUs (saves memory)
    this.composer = new EffectComposer(renderer, rt);
    this.render = new RenderPass(scene, camera); this.composer.addPass(this.render);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.32, 0.55, 0.92); this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.grade = new ShaderPass(GradeShader); this.composer.addPass(this.grade);
    // hunter vision: animals are also on layer ANIMAL_LAYER; they're drawn white-on-black into a small mask
    this.maskRT = new THREE.WebGLRenderTarget(4, 4); this.maskMat = new THREE.ShaderMaterial({ // red = animal, green = how far away it is (far ones get a bigger glow)
      vertexShader: '#include <common>\n#include <skinning_pars_vertex>\nvarying float vD; void main(){\n#include <skinbase_vertex>\n#include <begin_vertex>\n#include <skinning_vertex>\nvec4 mv = modelViewMatrix * vec4(transformed, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'varying float vD; void main(){ gl_FragColor = vec4(1.0, clamp((vD - 25.0) / 220.0, 0.0, 1.0), 0.0, 1.0); }', fog: false });
    this.grade.uniforms.tMask.value = this.maskRT.texture; this.sense = 0;
    this.resize();
    // image-based lighting from the sky
    this.pmrem = new THREE.PMREMGenerator(renderer); this.envScene = new THREE.Scene(); this.envRT = null; this.envT = 0; this.envKey = '';
  }
  resize() {
    const r = this.game.renderer; const s = r.getSize(new THREE.Vector2());
    this.composer.setPixelRatio(r.getPixelRatio()); this.composer.setSize(s.x, s.y);
    this.grade.uniforms.uRes.value.set(s.x * r.getPixelRatio(), s.y * r.getPixelRatio());
    const mw = Math.max(4, Math.round(s.x * r.getPixelRatio() / 2)), mh = Math.max(4, Math.round(s.y * r.getPixelRatio() / 2));
    this.maskRT.setSize(mw, mh); this.grade.uniforms.uMaskTexel.value.set(1 / mw, 1 / mh);
  }
  renderMask() {
    const g = this.game, r = g.renderer, scene = g.scene, cam = g.camera;
    const bg = scene.background, ov = scene.overrideMaterial, mask = cam.layers.mask, su = r.shadowMap.needsUpdate, au = r.shadowMap.autoUpdate;
    const cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha();
    scene.background = null; scene.overrideMaterial = this.maskMat; cam.layers.set(ANIMAL_LAYER); r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false;
    r.setRenderTarget(this.maskRT); r.setClearColor(0x000000, 1); r.clear(); r.render(scene, cam); r.setRenderTarget(null);
    scene.background = bg; scene.overrideMaterial = ov; cam.layers.mask = mask; r.shadowMap.autoUpdate = au; r.shadowMap.needsUpdate = su; r.setClearColor(cc, ca);
  }
  // Re-bake the environment from the live sky every few seconds (cheap: sky dome only).
  updateEnv(dt, force = false) {
    const g = this.game, W = g.weather; this.envT -= dt;
    const key = `${(W.daylight * 20) | 0}_${(W.cur.cloud * 10) | 0}_${(W.night * 10) | 0}`;
    if (!force && this.envT > 0 && key === this.envKey) return;
    this.envT = 20; this.envKey = key;
    const sky = W.sky; const parent = sky.parent; const pos = sky.position.clone();
    this.envScene.add(sky); sky.position.set(0, 0, 0);
    const prevFog = this.envScene.fog; const rt = this.pmrem.fromScene(this.envScene, 0, 1, 6000);
    parent.add(sky); sky.position.copy(pos); this.envScene.fog = prevFog;
    if (this.envRT) this.envRT.dispose(); this.envRT = rt; g.scene.environment = rt.texture;
  }
  frame(dt) {
    const g = this.game; this.grade.uniforms.uTime.value += dt;
    const W = g.weather; // stronger vignette & cooler grade at night, a touch warmer in golden hour
    this.grade.uniforms.uVig.value = 0.28 + W.night * 0.25;
    this.bloom.strength = 0.26 + W.night * 0.25 + (g.player?.interior ? 0.05 : 0);
    // hunter vision fades in while crouched or prone on foot
    const p = g.player; const want = g.playing && !g.modal && p && !p.vehicle && (p.stance === 'crouch' || p.stance === 'prone') && g.settings.hunterVision !== false ? 1 : 0;
    this.sense += (want - this.sense) * Math.min(1, dt * 5); if (this.sense < 0.002) this.sense = 0;
    this.grade.uniforms.uSense.value = this.sense;
    if (this.sense > 0) this.renderMask();
    if (this.enabled || this.sense > 0) this.composer.render(dt); else g.renderer.render(g.scene, g.camera);
  }
}
