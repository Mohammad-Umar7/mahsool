import * as THREE from "three";
import type { Atmosphere } from "./atmosphere";

/**
 * The sky dome: a gradient from the horizon haze to the zenith, the sun's disc
 * and glow, thin high cloud, and at night the moon and stars.
 */
export type Sky = {
  mesh: THREE.Mesh;
  update(atmosphere: Atmosphere, camera: THREE.Camera, time: number): void;
  dispose(): void;
};

export function createSky(): Sky {
  const uniforms = {
    uTop: { value: new THREE.Color() },
    uHorizon: { value: new THREE.Color() },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uSunColor: { value: new THREE.Color() },
    uDisc: { value: 1 },
    uStars: { value: 0 },
    uTime: { value: 0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop;
      uniform vec3 uHorizon;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uDisc;
      uniform float uStars;
      uniform float uTime;
      varying vec3 vDir;

      float hash3(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }
      float hash2(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x),
                   mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
        return v;
      }

      void main() {
        vec3 d = normalize(vDir);
        vec3 sun = normalize(uSunDir);
        float h = d.y;

        vec3 col = mix(uHorizon, uTop, pow(smoothstep(-0.02, 0.85, h), 0.55));
        // Dust hangs low: a brighter band just above the dunes.
        col = mix(col, uHorizon * 1.05, exp(-max(h, 0.0) * 9.0) * 0.55);
        col = mix(col, uHorizon * 0.8, smoothstep(0.0, -0.2, h));

        float sd = max(dot(d, sun), 0.0);
        col += uSunColor * (pow(sd, 5.0) * 0.1 + pow(sd, 42.0) * 0.3) * uDisc;
        col += uSunColor * smoothstep(0.99952, 0.99974, sd) * 7.0 * uDisc;

        // Thin, wind-drawn cloud high up.
        vec2 cp = d.xz / max(h, 0.07) * 0.55 + vec2(uTime * 0.0035, 0.0);
        float cloud = smoothstep(0.52, 0.86, fbm(cp * vec2(0.9, 2.4))) * smoothstep(0.04, 0.32, h);
        vec3 cloudLit = mix(uHorizon, uSunColor, 0.55) * (0.35 + 0.75 * uDisc) + pow(sd, 8.0) * uSunColor * 0.3 * uDisc;
        col = mix(col, cloudLit, cloud * 0.4);

        // Night: the moon where the light comes from, and stars.
        float night = uStars * (1.0 - uDisc);
        col += vec3(0.86, 0.9, 1.0) * smoothstep(0.99962, 0.99978, sd) * 1.9 * night;
        col += vec3(0.42, 0.52, 0.86) * pow(sd, 70.0) * 0.22 * night;
        if (uStars > 0.01) {
          vec3 cell = d * 300.0;
          float seed = hash3(floor(cell));
          float falloff = smoothstep(0.42, 0.0, length(fract(cell) - 0.5));
          float twinkle = 0.72 + 0.28 * sin(uTime * 2.2 + seed * 80.0);
          float star = step(0.9962, seed) * falloff * twinkle;
          col += vec3(1.0, 0.95, 0.88) * star * uStars * smoothstep(-0.02, 0.3, h) * (1.0 - cloud) * 1.5;
        }

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const geometry = new THREE.SphereGeometry(900, 48, 24);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  mesh.matrixAutoUpdate = true;

  return {
    mesh,
    update(atmosphere, camera, time) {
      mesh.position.copy(camera.position);
      uniforms.uTop.value.copy(atmosphere.skyTop);
      uniforms.uHorizon.value.copy(atmosphere.skyHorizon);
      uniforms.uSunDir.value.copy(atmosphere.sunDir);
      uniforms.uSunColor.value.copy(atmosphere.sunColor);
      uniforms.uDisc.value = atmosphere.disc;
      uniforms.uStars.value = atmosphere.stars;
      uniforms.uTime.value = time;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
