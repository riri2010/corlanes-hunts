// Small shader injections shared by world materials (season tint, snow cover, haze)
import * as THREE from 'three';

export const seasonUniforms = {
  uSnow: { value: 0 },      // 0..1 ground snow cover
  uAutumn: { value: 0 },    // 0..1 autumn colour shift for greens
  uWind: { value: 0 },      // time*windspeed for sway
};

export function addSeason(material, { autumn = true, snow = true, snowMin = 0.55, snowMax = 0.85, snowAmt = 1 } = {}) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSnow = seasonUniforms.uSnow;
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
      float snM = uSnow * ${snowAmt.toFixed(2)} * smoothstep(${snowMin.toFixed(2)}, ${snowMax.toFixed(2)}, vWN.y);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.89, 0.94), snM);`;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWN;\nuniform float uSnow;\nuniform float uAutumn;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + frag);
  };
  material.customProgramCacheKey = () => 'season' + autumn + snow + snowMin + snowMax + snowAmt;
  return material;
}

// Distant scenery: blend toward haze colour (ignores scene fog)
export const hazeUniforms = { uHazeColor: { value: new THREE.Color(0.7, 0.75, 0.8) }, uHaze: { value: 0.5 } };
export function addHaze(material) {
  material.fog = false;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uHazeColor = hazeUniforms.uHazeColor; shader.uniforms.uHaze = hazeUniforms.uHaze; shader.uniforms.uSnow = seasonUniforms.uSnow;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vHazeW;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n vHazeW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    // aerial perspective: further ranges fade more into the sky colour; high peaks sit in thinner, clearer air
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uHazeColor;\nuniform float uHaze;\nvarying vec3 vHazeW;')
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
 float hd = length(vHazeW.xz - cameraPosition.xz);
 float hz = uHaze * (0.25 + 0.95 * smoothstep(1500.0, 4000.0, hd)) * mix(1.0, 0.6, smoothstep(80.0, 900.0, vHazeW.y));
 gl_FragColor.rgb = mix(gl_FragColor.rgb, uHazeColor, clamp(hz, 0.0, 0.92));`);
  };
  material.customProgramCacheKey = () => 'haze2';
  return material;
}
