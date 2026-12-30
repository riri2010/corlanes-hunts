// Small shader injections shared by world materials (season tint, snow cover, haze)
import * as THREE from 'three';
import { groundTex } from './textures.js';

// The base lighting is in lite.js: `lite_wrap` is how far light reaches round a surface, `lite_normal` may bend the normal first.
const soft = (sh, k = '0.32') => { sh.vertexShader = sh.vertexShader.replace('#include <lite_wrap>', '#define LITE_WRAP ' + k).replace('#include <lite_normal>', ''); }; // light passes through leaves

export const seasonUniforms = {
  uSnow: { value: 0 },      // 0..1 ground snow cover
  uAutumn: { value: 0 },    // 0..1 autumn colour shift for greens
  uWind: { value: 0 },      // runs with the wind, for sway
  uGust: { value: 0.4 },    // how far things bend, 0..1
};

export function addSeason(material, { autumn = true, snow = true, snowMin = 0.55, snowMax = 0.85, snowAmt = 1, snowTex = '1.0' } = {}) { // snowTex: shader code that shades the snow
  const snowK = { value: new THREE.Vector3(snowMin, snowMax, snowAmt) }; if (snowTex === '1.0') material.userData.snow = snow ? snowAmt : 0; // lets the baker (world/batch.js) do the same
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSnowK = snowK; shader.uniforms.uSnow = seasonUniforms.uSnow;
    shader.uniforms.uAutumn = seasonUniforms.uAutumn;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vUp, vSnow; uniform float uSnow; uniform vec3 uSnowK;')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n#ifdef USE_INSTANCING\n vUp = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal).y;\n#else\n vUp = normalize(mat3(modelMatrix) * objectNormal).y;\n#endif\n vSnow = uSnow * uSnowK.z * smoothstep(uSnowK.x, uSnowK.y, vUp);');
    let frag = '';
    if (autumn) frag += `
      float greenM = clamp((diffuseColor.g - max(diffuseColor.r, diffuseColor.b)) * 7.0, 0.0, 1.0);
      vec3 autumnC = vec3(diffuseColor.g * 1.3, diffuseColor.g * 0.95, diffuseColor.g * 0.3);
      diffuseColor.rgb = mix(diffuseColor.rgb, autumnC, uAutumn * greenM * 0.75);`;
    if (snow) frag += `
      if (vSnow > 0.0) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.89, 0.94) * ${snowTex}, vSnow);`;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vUp, vSnow;\nuniform float uAutumn;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + frag);
  };
  material.customProgramCacheKey = () => 'season' + autumn + snow + snowTex;
  return material;
}

// Distant mountains: haze and grain are worked out per corner, so they cost next to nothing
export const hazeUniforms = { uHazeColor: { value: new THREE.Color(0.7, 0.75, 0.8) }, uHaze: { value: 0.5 } };
export function addHaze(material) {
  material.fog = false;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, hazeUniforms, { uGround: { value: groundTex() } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vHazeW; varying float vHz; uniform float uHaze;')
      .replace('#include <project_vertex>', `#include <project_vertex>
 { vec3 w = (modelMatrix * vec4(transformed, 1.0)).xyz; vHazeW = vec2(w.x + w.z * 0.6, w.z * 0.8 + w.y * 1.4) * 0.0036; float hd = length(w.xz - cameraPosition.xz);
 vHz = clamp(uHaze * (0.25 + 0.95 * smoothstep(1500.0, 4000.0, hd)) * mix(1.0, 0.6, smoothstep(80.0, 900.0, w.y)), 0.0, 0.92); }`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uHazeColor; varying vec2 vHazeW; varying float vHz; uniform sampler2D uGround;')
      .replace('#include <map_fragment>', 'diffuseColor.rgb *= 0.3 + 1.4 * texture2D(uGround, vHazeW).g;')
      .replace('#include <dithering_fragment>', 'gl_FragColor.rgb = mix(gl_FragColor.rgb, uHazeColor, vHz);');
  };
  material.customProgramCacheKey = () => 'haze4';
  return material;
}

const onTop = (m, key, fn) => { const base = m.onBeforeCompile, k = m.customProgramCacheKey(); m.onBeforeCompile = (sh) => { base(sh); fn(sh); }; m.customProgramCacheKey = () => k + key; return m; };
const wind = { uWind: seasonUniforms.uWind, uGust: seasonUniforms.uGust };
export const farUniforms = { uFar: { value: 2300 }, uBare: { value: 0 } };

// Trees far away: one upright picture each, turned to the camera by the GPU. aPos: x y z width, aTree: picture, height, shade, random
export function addFarTrees(m, near0, near1) {
  return onTop(m, 'far', (sh) => {
    Object.assign(sh.uniforms, farUniforms); soft(sh);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aPos, aTree; uniform float uFar, uBare; varying float vTint; vec3 tRt; vec2 tF; float tShow;')
      .replace('#include <uv_vertex>', `{ vec2 e = cameraPosition.xz - aPos.xz; float d = length(e); tF = e / max(d, 0.01); tRt = vec3(tF.y, 0.0, -tF.x); tShow = step(mix(${near0.toFixed(1)}, ${near1.toFixed(1)}, aTree.w), d) * step(d, uFar * (0.8 + 0.2 * aTree.w)); }
 vMapUv = vec2((aTree.x + (aTree.x > 2.5 ? uBare : 0.0) + 0.01 + uv.x * 0.98) * 204.0 / 1024.0, uv.y); vTint = aTree.z;`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(tRt * (uv.x - 0.5) * 1.6 + vec3(tF.x, 0.0, tF.y) * 0.4 + vec3(0.0, 0.5 + 0.4 * uv.y, 0.0));')
      .replace('#include <begin_vertex>', 'vec3 transformed = aPos.xyz + (tRt * position.x * 6.375 * aPos.w + vec3(0.0, position.y * 16.0 * aTree.y, 0.0)) * tShow;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTint;')
      .replace('#include <map_fragment>', '{ vec4 t = texture2D(map, vMapUv, -0.7); diffuseColor *= t; diffuseColor.rgb *= vTint; }');
  });
}
// Trees close by: the same pictures on crossed cards that stand still, so you can walk round them. aPos and aTree as above, aTree.w is the turn
export function addNearTrees(m) {
  return onTop(m, 'near', (sh) => {
    Object.assign(sh.uniforms, farUniforms, wind); soft(sh);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aPos, aTree; uniform float uBare, uWind, uGust; varying float vTint; vec2 tR;')
      .replace('#include <uv_vertex>', 'tR = vec2(cos(aTree.w), sin(aTree.w)); vMapUv = vec2((aTree.x + (aTree.x > 2.5 && aTree.x < 3.5 ? uBare : 0.0) + 0.01 + uv.x * 0.98) * 204.0 / 1024.0, uv.y); vTint = aTree.z * (0.86 + 0.2 * uv.y);')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(vec3(position.x * tR.x - position.z * tR.y, 0.32 + 0.4 * uv.y, position.x * tR.y + position.z * tR.x));')
      .replace('#include <begin_vertex>', `vec3 transformed = vec3((position.x * tR.x - position.z * tR.y) * 6.375 * aPos.w, position.y * 16.0 * aTree.y, (position.x * tR.y + position.z * tR.x) * 6.375 * aPos.w);
 { float a = uWind + aPos.x * 0.05 + aPos.z * 0.07, b = position.y * position.y * 0.3 * uGust; transformed.x += (0.4 + sin(a)) * b; transformed.z += cos(a * 0.83 + 1.3) * b * 0.7; } transformed += aPos.xyz;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTint;')
      .replace('#include <map_fragment>', '{ vec4 t = texture2D(map, vMapUv); diffuseColor *= t; diffuseColor.rgb *= vTint; }');
  });
}
// Grass tufts and bushes. aPos: x y z size, aTint: colour, kind (0 green, 1 dry, 2 fern, 3 bush) + random turn. They shrink away at the edge of the patch
export function addGrass(m, R) {
  return onTop(m, 'grass' + R, (sh) => {
    Object.assign(sh.uniforms, wind); soft(sh, '0.2');
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aPos, aTint; uniform float uWind, uGust; varying vec3 vTint;')
      .replace('#include <uv_vertex>', `float kind = floor(aTint.w), turn = fract(aTint.w) * 6.98; { vec2 o = kind < 0.5 ? vec2(0.75, 0.25) : kind < 1.5 ? vec2(0.5, 0.0) : kind < 2.5 ? vec2(0.75, 0.0) : vec2(0.5, 0.25); vMapUv = o + 0.004 + uv * 0.242; } vTint = aTint.rgb * mix(0.42, 1.12, uv.y);`)
      .replace('#include <begin_vertex>', `float gk = aPos.w * (1.0 - smoothstep(${(R * 0.72).toFixed(1)}, ${R.toFixed(1)}, distance(aPos.xz, cameraPosition.xz)));
 float gc = cos(turn), gs = sin(turn); vec3 transformed = vec3(position.x * gc - position.z * gs, position.y * 0.9, position.x * gs + position.z * gc) * gk * (kind > 2.5 ? vec3(1.25, 1.0, 1.25) : vec3(1.7, 1.0, 1.7));
 { float a = uWind * 1.7 + aPos.x * 0.35 + aPos.z * 0.3; vec2 b = vec2(0.5 + sin(a), cos(a * 0.8)) * position.y * gk * (kind > 2.5 ? 0.05 : 0.2) * uGust; transformed.xz += b; } transformed += aPos.xyz;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTint;')
      .replace('#include <map_fragment>', 'diffuseColor *= texture2D(map, vMapUv, -0.4); diffuseColor.rgb *= vTint;');
  });
}
// Ground. One small picture holds both patterns (red: turf, green: dirt). 'land': turf where the ground is green, dirt where it isn't or where it's steep.
// 'gravel': pebbles with two wheel tracks. 'paved': patches over the asphalt picture
export function addGround(m, kind) {
  return onTop(m, 'ground' + kind, (sh) => {
    sh.uniforms.uGround = { value: groundTex() };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vGw; varying float vGreen;').replace('#include <project_vertex>', `#include <project_vertex>
 vGw = (modelMatrix * vec4(transformed, 1.0)).xz; vGreen = 0.0;
#ifdef USE_COLOR
 vGreen = smoothstep(0.004, 0.035, vColor.g - max(vColor.r * 0.93, vColor.b)) * smoothstep(0.62, 0.8, vUp);
#endif`);
    const land = 'vec2 gFar = texture2D(uGround, vGw.yx * 0.021).rg; { vec2 a = texture2D(uGround, vGw * 0.31).rg; diffuseColor.rgb *= 2.0 * mix(a.g, a.r, vGreen) * (0.5 + 1.0 * gFar.g); }';
    const gravel = `{ float u = abs(vMapUv.x - 0.5), rut = smoothstep(0.13, 0.05, abs(u - 0.19)); float b = texture2D(uGround, vGw * 0.37).g, f = texture2D(uGround, vGw.yx * 0.031).g;
 diffuseColor.rgb *= mix(b, 0.44, rut * 0.45) * 2.0 * (0.62 + 0.76 * f) * (1.0 - 0.18 * rut) * mix(0.8, 1.0, smoothstep(0.5, 0.4, u)); }`;
    const paved = 'diffuseColor *= texture2D(map, vMapUv); diffuseColor.rgb *= 0.62 + 0.76 * texture2D(uGround, vGw.yx * 0.06).g;';
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vGw; varying float vGreen; uniform sampler2D uGround;').replace('#include <map_fragment>', kind === 'land' ? land : kind === 'gravel' ? gravel : paved);
  });
}
// City streets and walls: grain on everything, real grass on the green lots, and darker walls near the ground
export const streetUniforms = { uLamps: { value: 0 } }; // street lights, 0..1
export function addStreet(m) {
  return onTop(m, 'street', (sh) => {
    Object.assign(sh.uniforms, streetUniforms, { uGround: { value: groundTex() } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSt; varying vec2 vBl; varying float vGreen, vWall;').replace('#include <project_vertex>', `#include <project_vertex>
 vBl = transformed.xz; { vec3 w = (modelMatrix * vec4(transformed, 1.0)).xyz, n = abs(normal); w.xz = mod(w.xz, 4096.0); vSt = vec3(n.y > 0.6 ? w.xz : n.x > n.z ? w.zy : w.xy, w.y); vWall = 1.0 - step(0.6, n.y); vGreen = smoothstep(0.004, 0.03, vColor.g - max(vColor.r, vColor.b)) * (1.0 - vWall); }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSt; varying vec2 vBl; varying float vGreen, vWall; uniform sampler2D uGround; uniform float uLamps;')
      .replace('#include <emissivemap_fragment>', 'if (uLamps > 0.0) { vec3 L = vec3(26.0, 58.0, 90.0) - 48.0, q = abs(mod(vBl.x - L, 96.0) - 48.0), w = abs(mod(vBl.y - L, 96.0) - 48.0); float a = min(q.x, min(q.y, q.z)), b = min(w.x, min(w.y, w.z)), h = vSt.z * 0.6; vec2 e = mod(vBl + 38.5, 96.0) - 48.0; float d = min(a * a + e.y * e.y, b * b + e.x * e.x) + h * h; totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.72, 0.38) * uLamps * 1.7 / (1.0 + d * 0.06); }')
      .replace('#include <map_fragment>', `{ vec2 a = texture2D(uGround, vSt.xy * 0.6).rg; float f = texture2D(uGround, vSt.yx * 0.043).g; diffuseColor.rgb *= mix((0.5 + a.g) * (0.62 + 0.76 * f), a.r * 2.2 * (0.6 + 0.8 * f), vGreen) * (1.0 - vWall * 0.38 * (1.0 - clamp(vSt.z * 0.2, 0.0, 1.0))); }`);
  });
}
// Water: its own colour looking down, the sky's colour looking across, broken up by one moving ripple picture
// (the haze colour is a finished screen colour: squared, it is light again)
export function addWater(m, chop = 1) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uHazeColor = hazeUniforms.uHazeColor;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D normalMap; uniform vec3 uHazeColor;')
      .replace('#include <emissivemap_fragment>', `{ vec2 w = texture2D(normalMap, vNormalMapUv).xy - 0.5; float up = 1.0 - abs(dot(normalize(vVp), vVn)), k = clamp(0.05 + 0.85 * up * up * up * up + (w.x + w.y) * ${chop.toFixed(2)}, 0.0, 0.95); diffuseColor.rgb *= 1.0 - k; totalEmissiveRadiance += uHazeColor * uHazeColor * vec3(0.88, 0.9, 0.92) * k; }`);
  };
  m.customProgramCacheKey = () => 'water' + chop; return m;
}
