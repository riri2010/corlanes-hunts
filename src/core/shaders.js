// Small shader injections shared by world materials (season tint, snow cover, haze)
import * as THREE from 'three';
import { worldTex } from './textures.js';

// Lamps. The stock shader works out every lamp for every pixel, lit or not (14 of them, even at noon), and is slow to build because the loop is
// written out in full. This one skips lamps that are off or out of reach. (No shadow maps in this game, so that part is gone too.)
{
  const C = THREE.ShaderChunk, s = C.lights_fragment_begin, a = s.indexOf('#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )'), b = s.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )');
  const loop = (N, list, info) => `#if ( ${N} > 0 ) && defined( RE_Direct )
 for ( int i = 0; i < ${N}; i ++ ) {
  if ( ${list}[ i ].color == vec3( 0.0 ) ) continue; vec3 toLamp = ${list}[ i ].position - geometryPosition; if ( dot( toLamp, toLamp ) > ${list}[ i ].distance * ${list}[ i ].distance ) continue;
  ${info}( ${list}[ i ], geometryPosition, directLight ); if ( directLight.visible ) RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
 }
#endif
`;
  if (a > 0 && b > a) C.lights_fragment_begin = s.slice(0, a) + loop('NUM_POINT_LIGHTS', 'pointLights', 'getPointLightInfo') + loop('NUM_SPOT_LIGHTS', 'spotLights', 'getSpotLightInfo') + s.slice(b);
}

export const seasonUniforms = {
  uSnow: { value: 0 },      // 0..1 ground snow cover
  uAutumn: { value: 0 },    // 0..1 autumn colour shift for greens
  uWind: { value: 0 },      // runs with the wind, for sway
  uGust: { value: 0.4 },    // how far things bend, 0..1
  uAmb: { value: 1 },       // extra sky light on foliage and ground (they don't get the sky map that shinier materials do)
};

export function addSeason(material, { autumn = true, snow = true, snowMin = 0.55, snowMax = 0.85, snowAmt = 1, snowTex = '1.0' } = {}) { // snowTex: shader code that shades the snow
  const snowK = { value: new THREE.Vector3(snowMin, snowMax, snowAmt) };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSnowK = snowK; shader.uniforms.uSnow = seasonUniforms.uSnow;
    shader.uniforms.uAutumn = seasonUniforms.uAutumn;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWN;')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n#ifdef USE_INSTANCING\n vWN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal);\n#else\n vWN = normalize(mat3(modelMatrix) * objectNormal);\n#endif');
    let frag = '';
    if (autumn) frag += `
      float greenM = clamp((diffuseColor.g - max(diffuseColor.r, diffuseColor.b)) * 7.0, 0.0, 1.0);
      vec3 autumnC = vec3(diffuseColor.g * 1.3, diffuseColor.g * 0.95, diffuseColor.g * 0.3);
      diffuseColor.rgb = mix(diffuseColor.rgb, autumnC, uAutumn * greenM * 0.75);`;
    if (snow) frag += `
      float snM = uSnow * uSnowK.z * smoothstep(uSnowK.x, uSnowK.y, vWN.y);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.89, 0.94) * ${snowTex}, snM);`;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWN;\nuniform float uSnow;\nuniform float uAutumn;\nuniform vec3 uSnowK;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + frag);
  };
  material.customProgramCacheKey = () => 'season' + autumn + snow + snowTex;
  return material;
}

// Distant scenery: blend toward haze colour (ignores scene fog)
export const hazeUniforms = { uHazeColor: { value: new THREE.Color(0.7, 0.75, 0.8) }, uHaze: { value: 0.5 } };
export function addHaze(material) {
  material.fog = false; const dirt = worldTex('dirt');
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uHazeColor = hazeUniforms.uHazeColor; shader.uniforms.uHaze = hazeUniforms.uHaze; shader.uniforms.uSnow = seasonUniforms.uSnow; shader.uniforms.uDirt = { value: dirt };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vHazeW;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n vHazeW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    // aerial perspective: further ranges fade more into the sky colour; high peaks sit in thinner, clearer air
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uHazeColor;\nuniform float uHaze;\nvarying vec3 vHazeW;\nuniform sampler2D uDirt;')
      .replace('#include <map_fragment>', 'diffuseColor.rgb *= 0.25 + 0.9 * texture2D(uDirt, vHazeW.xz * 0.0023).g + 0.6 * texture2D(uDirt, vec2(vHazeW.x + vHazeW.z, vHazeW.y * 1.6) * 0.0061).g;')
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
 float hd = length(vHazeW.xz - cameraPosition.xz);
 float hz = uHaze * (0.25 + 0.95 * smoothstep(1500.0, 4000.0, hd)) * mix(1.0, 0.6, smoothstep(80.0, 900.0, vHazeW.y));
 gl_FragColor.rgb = mix(gl_FragColor.rgb, uHazeColor, clamp(hz, 0.0, 0.92));`);
  };
  material.customProgramCacheKey = () => 'haze3';
  return material;
}

// Two-sided leaves: lit by their own (rounded) normals from either side, bark texture where uv.x < 0,
// alpha that doesn't thin out with distance, and wind. `sway`: bend of the whole plant, `flutter`: of its tips
export function addFoliage(m, bark, { sway = 0.0014, flutter = 0.02, cut = true } = {}) {
  const base = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (sh) => {
    base(sh); Object.assign(sh.uniforms, { uWind: seasonUniforms.uWind, uGust: seasonUniforms.uGust, uAmb: seasonUniforms.uAmb, uBark: { value: bark } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWind, uGust;').replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
 { vec3 o = instanceMatrix[3].xyz; float a = uWind + o.x * 0.05 + o.z * 0.07, y2 = max(position.y, 0.0); y2 *= y2 * ${sway.toFixed(5)} * uGust;
   transformed.x += (0.4 + sin(a)) * y2; transformed.z += cos(a * 0.83 + 1.3) * y2 * 0.7;
   transformed.y += sin(uWind * 3.1 + position.x * 1.7 + position.z * 2.3 + o.x) * length(position.xz) * ${flutter.toFixed(4)} * uGust; }
#endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uBark; uniform float uAmb;')
      .replace('#include <map_fragment>', `{ vec4 leaf = texture2D(map, vMapUv), wood = texture2D(uBark, vec2(-vMapUv.x, vMapUv.y));
 vec2 dx = dFdx(vMapUv) * 1024.0, dy = dFdy(vMapUv) * 1024.0; leaf.a *= 1.0 + max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy)))) * 0.22; wood.a = 1.0;
 diffuseColor *= vMapUv.x < 0.0 ? wood : leaf; }`)
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <lights_lambert_pars_fragment>', WRAP) // light passes through leaves
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n irradiance *= uAmb;');
  };
  m.customProgramCacheKey = () => key + 'fol' + sway + flutter; return m;
}

const WRAP = THREE.ShaderChunk.lights_lambert_pars_fragment.replace('saturate( dot( geometryNormal, directLight.direction ) )', 'saturate( dot( geometryNormal, directLight.direction ) * 0.68 + 0.32 )');
const onTop = (m, key, fn) => { const base = m.onBeforeCompile, k = m.customProgramCacheKey(); m.onBeforeCompile = (sh) => { base(sh); fn(sh); }; m.customProgramCacheKey = () => k + key; return m; };

// Trees in the distance: one upright picture each, turned to the camera by the GPU. aPos: x y z width, aTree: picture, height, shade, random
export const farUniforms = { uFar: { value: 2300 }, uBare: { value: 0 } };
export function addFarTrees(m, near0, near1) {
  return onTop(m, 'far', (sh) => {
    Object.assign(sh.uniforms, farUniforms, { uAmb: seasonUniforms.uAmb });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aPos, aTree; uniform float uFar, uBare; varying float vTint; vec3 tRt; vec2 tF; float tShow;')
      .replace('#include <uv_vertex>', `{ vec2 e = cameraPosition.xz - aPos.xz; float d = length(e); tF = e / max(d, 0.01); tRt = vec3(tF.y, 0.0, -tF.x); tShow = step(mix(${near0.toFixed(1)}, ${near1.toFixed(1)}, aTree.w), d) * step(d, uFar); }
 vMapUv = vec2((aTree.x + (aTree.x > 2.5 ? uBare : 0.0) + 0.01 + uv.x * 0.98) * 204.0 / 1024.0, uv.y); vTint = aTree.z;`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(tRt * (uv.x - 0.5) * 1.6 + vec3(tF.x, 0.0, tF.y) * 0.4 + vec3(0.0, 0.5 + 0.4 * uv.y, 0.0));')
      .replace('#include <begin_vertex>', 'vec3 transformed = aPos.xyz + (tRt * position.x * 6.375 * aPos.w + vec3(0.0, position.y * 16.0 * aTree.y, 0.0)) * tShow;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTint; uniform float uAmb;')
      .replace('#include <map_fragment>', `{ vec4 t = texture2D(map, vMapUv); vec2 dx = dFdx(vMapUv) * vec2(1024.0, 512.0), dy = dFdy(vMapUv) * vec2(1024.0, 512.0); t.a *= 1.0 + max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy)))) * 0.3; diffuseColor *= t; diffuseColor.rgb *= vTint; }`)
      .replace('#include <lights_lambert_pars_fragment>', WRAP).replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n irradiance *= uAmb;');
  });
}
// Grass tufts. aPos: x y z size, aTint: colour, kind (0 green, 1 dry, 2 fern) + random turn. They shrink away at the edge of the patch
export const grassPart = { value: 0 }; // 1 = you're down low: the grass right in front of your eyes lies flat so you can see out
export function addGrass(m, R) {
  return onTop(m, 'grass', (sh) => {
    Object.assign(sh.uniforms, { uAmb: seasonUniforms.uAmb, uWind: seasonUniforms.uWind, uGust: seasonUniforms.uGust, uPart: grassPart });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aPos, aTint; uniform float uWind, uGust, uPart; varying vec3 vTint;')
      .replace('#include <uv_vertex>', `float kind = floor(aTint.w), turn = fract(aTint.w) * 6.98; { vec2 o = kind < 0.5 ? vec2(0.75, 0.25) : kind < 1.5 ? vec2(0.5, 0.0) : vec2(0.75, 0.0); vMapUv = o + 0.004 + uv * 0.242; } vTint = aTint.rgb * mix(0.42, 1.12, uv.y);`)
      .replace('#include <begin_vertex>', `float near = distance(aPos.xz, cameraPosition.xz), gk = aPos.w * mix(1.0, 0.25 + 0.75 * smoothstep(0.8, 4.5, near), uPart) * (1.0 - smoothstep(${(R * 0.68).toFixed(1)}, ${R.toFixed(1)}, near));
 float gc = cos(turn), gs = sin(turn); vec3 transformed = vec3(position.x * gc - position.z * gs, position.y * 0.9, position.x * gs + position.z * gc) * gk * vec3(1.7, 1.0, 1.7);
 { float a = uWind * 1.7 + aPos.x * 0.35 + aPos.z * 0.3; vec2 b = vec2(0.5 + sin(a), cos(a * 0.8)) * position.y * gk * 0.22 * uGust; transformed.xz += b; transformed.y -= dot(b, b) * 0.5; } transformed += aPos.xyz;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTint; uniform float uAmb;')
      .replace('#include <map_fragment>', 'diffuseColor *= texture2D(map, vMapUv, -0.4); diffuseColor.rgb *= vTint;')
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n irradiance *= uAmb;');
  });
}
// Ground. 'land': turf where the ground is green, dirt and rock where it isn't or where it's steep. 'gravel': pebbles with two wheel tracks. 'paved': grain and patches over the asphalt picture
export function addGround(m, kind, turf, dirt) {
  return onTop(m, 'ground' + kind, (sh) => {
    Object.assign(sh.uniforms, { uAmb: seasonUniforms.uAmb, uTurf: { value: turf }, uDirt: { value: dirt } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGw;').replace('#include <project_vertex>', '#include <project_vertex>\n vGw = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    const land = `{ float green = smoothstep(0.004, 0.035, vColor.g - max(vColor.r * 0.93, vColor.b)) * smoothstep(0.62, 0.8, vWN.y); float sand = smoothstep(0.24, 0.36, vColor.r);
 vec3 a = texture2D(uTurf, vGw.xz * 0.43).rgb, b = texture2D(uDirt, vGw.xz * 0.21).rgb, far = texture2D(uDirt, vGw.zx * 0.017).rgb, mid = texture2D(uTurf, vGw.zx * 0.061).rgb;
 if (vWN.y < 0.75) b = mix(texture2D(uDirt, vec2(vGw.x + vGw.z, vGw.y) * 0.13).rgb, b, smoothstep(0.55, 0.75, vWN.y));
 vec3 g = mix(mix(b, vec3(0.5), sand * 0.55), a, green); diffuseColor.rgb *= g * 2.0 * (0.55 + 0.45 * mid * 2.0) * (0.6 + 0.8 * far); }`;
    const gravel = `{ float u = abs(vMapUv.x - 0.5); float rut = smoothstep(0.13, 0.05, abs(u - 0.19)); vec3 b = texture2D(uDirt, vGw.xz * 0.37).rgb, f = texture2D(uDirt, vGw.zx * 0.031).rgb;
 diffuseColor.rgb *= mix(b, vec3(0.44), rut * 0.45) * 2.0 * (0.62 + 0.76 * f) * mix(1.0, 0.82, rut) * mix(0.8, 1.0, smoothstep(0.5, 0.4, u)); }`;
    const paved = `{ vec4 t = texture2D(map, vMapUv); vec3 b = texture2D(uDirt, vGw.xz * 0.9).rgb, f = texture2D(uDirt, vGw.zx * 0.045).rgb; diffuseColor *= t; diffuseColor.rgb *= (0.45 + 1.1 * b) * (0.62 + 0.76 * f); }`;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGw; uniform sampler2D uTurf, uDirt; uniform float uAmb;').replace('#include <map_fragment>', kind === 'land' ? land : kind === 'gravel' ? gravel : paved)
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n irradiance *= uAmb;');
  });
}
// City streets and walls: grain on everything, real grass on the green lots, and darker walls near the ground
export const streetUniforms = { uLamps: { value: 0 } }; // street lights, 0..1
export function addStreet(m, turf, dirt) {
  return onTop(m, 'street', (sh) => {
    Object.assign(sh.uniforms, streetUniforms, { uAmb: seasonUniforms.uAmb, uTurf: { value: turf }, uDirt: { value: dirt } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGw, vGn; varying vec2 vBl;').replace('#include <project_vertex>', '#include <project_vertex>\n vBl = transformed.xz; vGw = (modelMatrix * vec4(transformed, 1.0)).xyz; vGw.xz = mod(vGw.xz, 4096.0); vGn = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGw, vGn; varying vec2 vBl; uniform sampler2D uTurf, uDirt; uniform float uAmb, uLamps;')
      .replace('#include <emissivemap_fragment>', 'if (uLamps > 0.0) { vec3 L = vec3(26.0, 58.0, 90.0) - 48.0, q = abs(mod(vBl.x - L, 96.0) - 48.0), w = abs(mod(vBl.y - L, 96.0) - 48.0); float a = min(q.x, min(q.y, q.z)), b = min(w.x, min(w.y, w.z)), h = vGw.y * 0.6; vec2 e = mod(vBl + 38.5, 96.0) - 48.0; float d = min(a * a + e.y * e.y, b * b + e.x * e.x) + h * h; totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.72, 0.38) * uLamps * (1.5 * exp(-d / 22.0) + 0.35 * exp(-d / 120.0)); }').replace('#include <map_fragment>', `{ vec3 n = abs(vGn); vec2 p = n.y > 0.6 ? vGw.xz : n.x > n.z ? vGw.zy : vGw.xy; float green = smoothstep(0.004, 0.03, vColor.g - max(vColor.r, vColor.b)) * step(0.6, n.y);
 vec3 b = texture2D(uDirt, p * 0.7).rgb, f = texture2D(uDirt, p.yx * 0.043).rgb, t = texture2D(uTurf, p * 0.43).rgb; diffuseColor.rgb *= mix((0.5 + b) * (0.62 + 0.76 * f), t * 2.2 * (0.6 + 0.8 * f), green); if (n.y < 0.6) diffuseColor.rgb *= mix(0.62, 1.0, smoothstep(0.0, 5.0, vGw.y)); }`)
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n irradiance *= mix(1.0, uAmb, 0.6);');
  });
}
