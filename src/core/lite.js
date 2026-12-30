// The one lighting model for the whole game. Sun and sky are worked out per corner, not per pixel; lamps are added per pixel only while one is lit.
// No reflections, no shine, no shadow maps. three.js builds its lit materials from ShaderLib, so replacing the text here changes them all.
import * as THREE from 'three-core';

export const MAXP = 4, MAXS = 2; // lamps that count at once: round ones, then beams
const F = (n) => new Float32Array(n);
// shared by every material (three.js copies plain numbers and vectors, but hands typed arrays on as they are)
export const lampU = { uLampK: { value: F(4) }, uLampP: { value: F((MAXP + MAXS) * 4) }, uLampC: { value: F((MAXP + MAXS) * 4) }, uLampD: { value: F(MAXS * 4) } };

const VERT = `
#define LAMBERT
varying vec3 vLit, vVp, vVn;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <skinning_pars_vertex>
#include <lights_pars_begin>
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
	#include <lite_vertex_end>
}`;
const FRAG = `
#define LAMBERT
uniform vec3 diffuse, emissive; uniform float opacity;
varying vec3 vLit, vVp, vVn;
uniform vec4 uLampK[1], uLampP[${MAXP + MAXS}], uLampC[${MAXP + MAXS}], uLampD[${MAXS}];
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphatest_pars_fragment>
#include <emissivemap_pars_fragment>
#include <fog_pars_fragment>
float lampK( vec4 L, vec3 d ) { float q = dot( d, d ), a = max( 0.0, 1.0 - q * L.w ), iv = min( inversesqrt( q ), 1.6 ); return a * a * iv * ( 0.25 + 0.8 * iv ) * max( 0.0, dot( vVn, d ) * iv * 0.75 + 0.25 ); }
#define LAMP( i ) sum += uLampC[ i ].rgb * lampK( uLampP[ i ], uLampP[ i ].xyz - vVp );
#define BEAM( j, k ) { vec4 D = uLampD[ j ]; vec3 d = uLampP[ k ].xyz - vVp; sum += uLampC[ k ].rgb * lampK( uLampP[ k ], d ) * smoothstep( D.w, mix( D.w, 1.0, 0.45 ), dot( normalize( d ), D.xyz ) ); }
vec3 lampLight() { // written out: loops with a changing length are slow on small graphics chips
	vec3 sum = vec3( 0.0 );
	if ( uLampK[ 0 ].y > 0.5 ) { LAMP( 0 ) LAMP( 1 ) if ( uLampK[ 0 ].y > 2.5 ) { LAMP( 2 ) LAMP( 3 ) } }
	if ( uLampK[ 0 ].z > 0.5 ) { BEAM( 0, 4 ) if ( uLampK[ 0 ].z > 1.5 ) BEAM( 1, 5 ) }
	return sum;
}
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <map_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	vec3 totalEmissiveRadiance = emissive;
	#include <emissivemap_fragment>
	vec3 lit = vLit; if ( uLampK[ 0 ].x > 0.0 ) lit += lampLight();
	vec3 outgoingLight = diffuseColor.rgb * lit + totalEmissiveRadiance;
	#ifdef SHEEN // hard things reflect a little sky
		outgoingLight += vec3( 0.7, 0.8, 1.0 ) * uLampK[ 0 ].w;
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
export function updateLamps(camera) {
  const V = camera.matrixWorldInverse, P = lampU.uLampP.value, Cc = lampU.uLampC.value, D = lampU.uLampD.value; P.fill(0); Cc.fill(0); let np = 0, ns = 0; const cp = _t.setFromMatrixPosition(camera.matrixWorld), cx = cp.x, cy = cp.y, cz = cp.z, pts = [];
  for (const l of all) {
    if (!(l.intensity > 0.001) || !l.visible) continue; _p.setFromMatrixPosition(l.matrixWorld);
    if (l.isPointLight) { const d = Math.hypot(_p.x - cx, _p.y - cy, _p.z - cz); if (d < l.distance + 70) pts.push([d - l.distance * 0.5, l]); }
    else if (ns < MAXS) { const i = (MAXP + ns) * 4, k = l.intensity / Math.PI; _t.setFromMatrixPosition(l.target.matrixWorld); const dir = _t.sub(_p).negate().normalize().transformDirection(V); D.set([dir.x, dir.y, dir.z, Math.cos(l.angle)], ns * 4); _p.applyMatrix4(V); P.set([_p.x, _p.y, _p.z, 1 / (l.distance * l.distance)], i); Cc.set([l.color.r * k, l.color.g * k, l.color.b * k, 0], i); ns++; }
  }
  pts.sort((a, b) => a[0] - b[0]);
  for (const [, l] of pts) { if (np >= MAXP) break; const k = l.intensity / Math.PI, i = np * 4; _p.setFromMatrixPosition(l.matrixWorld).applyMatrix4(V); P.set([_p.x, _p.y, _p.z, 1 / (l.distance * l.distance)], i); Cc.set([l.color.r * k, l.color.g * k, l.color.b * k, 0], i); np++; }
  lampU.uLampK.value.set([np + ns, np, ns]);
}
