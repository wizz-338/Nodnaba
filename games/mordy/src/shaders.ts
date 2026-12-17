// A see-through hole: scenery between the camera and Mordy is dithered away,
// so cliffs, trees and pillars never hide her. One set of uniforms for all.
import * as THREE from 'three'

export const OCC = {
  uPlayer: { value: new THREE.Vector3(0, -999, 0) },
  uCam: { value: new THREE.Vector3(0, 50, 0) },
}

// band: tall props and trees between Mordy and the bottom of the screen
// thin out too (their tops would cover the fight below her on a phone)
export function occlude(mat: THREE.Material, minHeight: number, band = false) {
  const uMinH = { value: minHeight }
  const uBand = { value: band ? 1 : 0 }
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uPlayer = OCC.uPlayer
    sh.uniforms.uCam = OCC.uCam
    sh.uniforms.uMinH = uMinH
    sh.uniforms.uBand = uBand
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vOccW;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 occW = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          occW = instanceMatrix * occW;
        #endif
        vOccW = (modelMatrix * occW).xyz;`)
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vOccW;\nuniform vec3 uPlayer;\nuniform vec3 uCam;\nuniform float uMinH;\nuniform float uBand;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        {
          vec3 seg = uCam - uPlayer;
          float L = length(seg);
          vec3 dir = seg / L;
          vec3 rel = vOccW - uPlayer;
          float t = dot(rel, dir);
          float th = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          if (uBand > 0.5) {
            vec2 dh = normalize(seg.xz);
            float s = dot(rel.xz, dh);
            float kb = smoothstep(1.0, 3.0, s) * (1.0 - smoothstep(4.0, 7.0, s)) * smoothstep(1.4, 2.4, rel.y);
            if (kb > th) discard;
          }
          if (t > 0.6 && t < L && vOccW.y > uPlayer.y + uMinH) {
            float d = length(rel - dir * t);
            float rad = 1.7 + t * 0.1;
            float k = 1.0 - smoothstep(rad * 0.55, rad, d);
            if (k * 1.02 > th) discard;
          }
        }`)
  }
  mat.customProgramCacheKey = () => (band ? 'occb' : 'occ')
  return mat
}
