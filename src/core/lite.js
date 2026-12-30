// The one lighting model for the whole game. Sun, sky and round lamps are worked out per corner, not per pixel; only beams (headlights) are added per pixel, and only while one is lit.
// No reflections, no shine, no shadow maps. three.js builds its lit materials from ShaderLib, so replacing the text here changes them all.
import * as THREE from 'three-core';

export const MAXP = 4, MAXS = 2; // lamps that count at once: round ones, then beams
const F = (n) => new Float32Array(n);
// shared by every material (three.js copies plain numbers and vectors, but hands typed arrays on as they are)
// One vec4 each, not arrays: three.js remembers those and only sends them on when they changed
export const lampU = { uLampK: { value: F(4) } }; const lp = [], lc = [], ld = [];
for (let i = 0; i < MAXP + MAXS; i++) { lampU['uLp' + i] = { value: (lp[i] = F(4)) }; lampU['uLc' + i] = { value: (lc[i] = F(4)) }; } for (let i = 0; i < MAXS; i++) lampU['uLd' + i] = { value: (ld[i] = F(4)) };
const LK = 'float lampK( vec4 L, vec3 d, vec3 n ) { float q = dot( d, d ), a = max( 0.0, 1.0 - q * L.w ), iv = min( inversesqrt( q ), 1.6 ); return a * a * iv * ( 0.25 + 0.8 * iv ) * max( 0.0, dot( n, d ) * iv * 0.75 + 0.25 ); }';

const VERT = `
#define LAMBERT
varying vec3 vLit, vVp, vVn;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <skinning_pars_vertex>
#include <lights_pars_begin>
uniform vec4 uLampK, uLp0, uLp1, uLp2, uLp3, uLc0, uLc1, uLc2, uLc3;
${LK}
#include <lite_wrap>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <beginnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <fog_vertex>
	vec3 liteN = normalize( transformedNormal );
	#include <lite_normal>
	vVp = mvPosition.xyz; vVn = liteN; vLit = ambientLightColor;
	#if ( NUM_HEMI_LIGHTS > 0 )
	vLit += mix( hemisphereLights[ 0 ].groundColor, hemisphereLights[ 0 ].skyColor, 0.5 * dot( liteN, hemisphereLights[ 0 ].direction ) + 0.5 );
	#endif
	#if ( NUM_DIR_LIGHTS > 0 )
	vLit += directionalLights[ 0 ].color * clamp( dot( liteN, directionalLights[ 0 ].direction ) * ( 1.0 - LITE_WRAP ) + LITE_WRAP, 0.0, 1.0 );
	#endif
	vLit *= RECIPROCAL_PI;
	if ( uLampK.y > 0.5 ) { vLit += uLc0.rgb * lampK( uLp0, uLp0.xyz - vVp, liteN ) + uLc1.rgb * lampK( uLp1, uLp1.xyz - vVp, liteN ); if ( uLampK.y > 2.5 ) vLit += uLc2.rgb * lampK( uLp2, uLp2.xyz - vVp, liteN ) + uLc3.rgb * lampK( uLp3, uLp3.xyz - vVp, liteN ); }
	#include <lite_vertex_end>
}`;
const FRAG = `
#define LAMBERT
uniform vec3 diffuse, emissive; uniform float opacity;
varying vec3 vLit, vVp, vVn;
uniform vec4 uLampK, uLp4, uLp5, uLc4, uLc5, uLd0, uLd1;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphatest_pars_fragment>
#include <emissivemap_pars_fragment>
#include <fog_pars_fragment>
${LK}
vec3 beam( vec4 P, vec4 C, vec4 D ) { vec3 d = P.xyz - vVp; return C.rgb * lampK( P, d, vVn ) * smoothstep( D.w, mix( D.w, 1.0, 0.45 ), dot( normalize( d ), D.xyz ) ); }
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <map_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	vec3 totalEmissiveRadiance = emissive;
	#include <emissivemap_fragment>
	vec3 lit = vLit; if ( uLampK.z > 0.5 ) { lit += beam( uLp4, uLc4, uLd0 ); if ( uLampK.z > 1.5 ) lit += beam( uLp5, uLc5, uLd1 ); }
	vec3 outgoingLight = diffuseColor.rgb * lit + totalEmissiveRadiance;
	#ifdef SHEEN // hard things reflect a little sky
		outgoingLight += vec3( 0.7, 0.8, 1.0 ) * uLampK.w;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <dithering_fragment>
}`;

const C = THREE.ShaderChunk;
C.lite_wrap = '#define LITE_WRAP 0.0';
C.lite_normal = '#ifdef DOUBLE_SIDED\n if ( dot( liteN, mvPosition.xyz ) > 0.0 ) liteN = - liteN;\n#endif'; // thin sheets are lit on the side you see
C.lite_vertex_end = '';
// film curve and screen gamma in one go, without a single pow()
export const TONE = 'vec3 liteTone( vec3 c ) { c *= 1.6667 * toneMappingExposure; c = mix( vec3( dot( c, vec3( 0.33 ) ) ), c, 0.9 ); c = ( c * ( c + 0.0246 ) ) / ( c * ( 0.984 * c + 0.433 ) + 0.238 ); return clamp( 1.13 * sqrt( c ) - 0.13 * c, 0.0, 1.0 ); }';
C.tonemapping_pars_fragment += '\n' + TONE;
C.tonemapping_fragment = '#if defined( TONE_MAPPING )\n gl_FragColor.rgb = liteTone( gl_FragColor.rgb );\n#endif';
C.colorspace_fragment = '#if ! defined( TONE_MAPPING )\n gl_FragColor = linearToOutputTexel( gl_FragColor );\n#endif';
C.fog_vertex = '#ifdef USE_FOG\n vFogDepth = - mvPosition.z;\n#endif';
C.fog_fragment = '#ifdef USE_FOG\n { float f = vFogDepth * fogDensity; f *= f; f = f * ( 1.0 + 0.5 * f ); gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, f / ( 1.0 + f ) ); }\n#endif';

for (const k of ['physical', 'lambert', 'phong', 'standard']) { const L = THREE.ShaderLib[k]; if (!L) continue; L.vertexShader = VERT; L.fragmentShader = FRAG; Object.assign(L.uniforms, lampU); }

// lamps: ordinary three.js lights as far as the game can tell, but the renderer never sees them. Each frame the ones that matter are copied into lampU
export const unlist = (l) => { l.isLight = false; return l; };
const _p = new THREE.Vector3(), _t = new THREE.Vector3(), all = [];
export function trackLamps(list) { all.push(...list); }
const pts = [], nearer = (a, b) => a._d - b._d;
function put(i, l, V) { const P = lp[i], C = lc[i], k = l.intensity / Math.PI; _p.applyMatrix4(V); P[0] = _p.x; P[1] = _p.y; P[2] = _p.z; P[3] = 1 / (l.distance * l.distance); C[0] = l.color.r * k; C[1] = l.color.g * k; C[2] = l.color.b * k; }
export function updateLamps(camera) {
  const V = camera.matrixWorldInverse; let np = 0, ns = 0; const cp = _t.setFromMatrixPosition(camera.matrixWorld), cx = cp.x, cy = cp.y, cz = cp.z; pts.length = 0;
  for (const l of all) {
    if (!(l.intensity > 0.001) || !l.visible) continue; _p.setFromMatrixPosition(l.matrixWorld);
    if (l.isPointLight) { const d = Math.hypot(_p.x - cx, _p.y - cy, _p.z - cz); if (d < l.distance + 70) { l._d = d - l.distance * 0.5; pts.push(l); } }
    else if (ns < MAXS) { const i = MAXP + ns; _t.setFromMatrixPosition(l.target.matrixWorld); const dir = _t.sub(_p).negate().normalize().transformDirection(V), D = ld[ns]; D[0] = dir.x; D[1] = dir.y; D[2] = dir.z; D[3] = Math.cos(l.angle); put(i, l, V); ns++; }
  }
  if (pts.length > 1) pts.sort(nearer);
  for (const l of pts) { if (np >= MAXP) break; _p.setFromMatrixPosition(l.matrixWorld); put(np++, l, V); }
  for (let i = np; i < MAXP; i++) { lp[i].fill(0); lc[i].fill(0); }
  const K = lampU.uLampK.value; K[0] = np + ns; K[1] = np; K[2] = ns;
}
