import * as THREE from "three";
import {
  cartonTexture,
  concreteTexture,
  frondTexture,
  plasterTexture,
  saduTexture,
  sandRippleNormal,
  thatchTexture,
  trunkTextures,
  waterNormal,
  woodTexture,
  wovenTexture,
} from "../lib/textures";

/**
 * Real finishes, not clay: rough sand, fibrous bark, dry thatch, woven frond,
 * oiled timber, brass, glass, concrete and water.
 */
export type WorldMaterials = ReturnType<typeof createMaterials>;

export function createMaterials() {
  const frond = frondTexture();
  const trunk = trunkTextures();
  const water = waterNormal();

  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uSunColor: { value: new THREE.Color("#ffffff") },
    uSunIntensity: { value: 1 },
    uSkyTop: { value: new THREE.Color("#3a5890") },
    uSkyHorizon: { value: new THREE.Color("#f3b9a2") },
  };

  const sand = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 1,
    metalness: 0,
    normalMap: sandRippleNormal(),
    normalScale: new THREE.Vector2(0.55, 0.55),
  });

  const trunkMaterial = new THREE.MeshStandardMaterial({
    map: trunk.map,
    bumpMap: trunk.bump,
    bumpScale: 2.2,
    roughness: 0.95,
  });

  const crown = new THREE.MeshStandardMaterial({
    map: frond,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    vertexColors: true,
    roughness: 0.72,
  });
  // Fronds move: a slow sway that grows toward the tips.
  crown.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float phase = instanceMatrix[3].x * 0.31 + instanceMatrix[3].z * 0.17;
        #else
          float phase = 0.0;
        #endif
        float reach = length(position.xz);
        float sway = sin(uTime * 1.15 + phase + position.y * 0.9) * 0.045 * reach
                   + sin(uTime * 2.7 + phase * 1.7 + reach * 2.0) * 0.012 * reach;
        transformed.x += sway;
        transformed.z += sway * 0.6;
        transformed.y += sway * 0.35;`,
      );
  };

  const crownDepth = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: frond,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
  });

  const fruit = new THREE.MeshStandardMaterial({ roughness: 0.32, metalness: 0 });
  const stalk = new THREE.MeshStandardMaterial({ color: "#d9a13c", roughness: 0.7 });

  const thatch = new THREE.MeshStandardMaterial({ map: thatchTexture(), roughness: 1, side: THREE.DoubleSide });
  const woven = new THREE.MeshStandardMaterial({ map: wovenTexture(), roughness: 0.92, side: THREE.DoubleSide });
  const wovenMat = new THREE.MeshStandardMaterial({
    map: wovenTexture("#d2b37a", "#96743f", 6, 4),
    roughness: 0.95,
  });
  const fringe = new THREE.MeshStandardMaterial({
    map: frond,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    color: "#b89a62",
    roughness: 0.95,
  });
  const wood = new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: 0.85 });
  const darkWood = new THREE.MeshStandardMaterial({ map: woodTexture("#4d321d"), roughness: 0.8 });
  const sadu = new THREE.MeshStandardMaterial({ map: saduTexture(), roughness: 0.95 });
  const plaster = new THREE.MeshStandardMaterial({ map: plasterTexture(), roughness: 0.96 });
  const concrete = new THREE.MeshStandardMaterial({ map: concreteTexture(), roughness: 0.9 });
  const brass = new THREE.MeshStandardMaterial({ color: "#c79a3b", roughness: 0.28, metalness: 0.95 });
  const porcelain = new THREE.MeshStandardMaterial({ color: "#f3efe6", roughness: 0.25 });
  const glass = new THREE.MeshStandardMaterial({ color: "#16262e", roughness: 0.12, metalness: 0.4 });
  const steel = new THREE.MeshStandardMaterial({ color: "#6f757a", roughness: 0.45, metalness: 0.85 });
  const tank = new THREE.MeshStandardMaterial({ color: "#e9e7df", roughness: 0.5 });
  const dampSoil = new THREE.MeshStandardMaterial({
    color: "#6a4a31",
    roughness: 1,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const berm = new THREE.MeshStandardMaterial({ color: "#a98058", roughness: 1 });
  const carton = new THREE.MeshStandardMaterial({ map: cartonTexture("تمر ليوا"), roughness: 0.9 });
  const cloth = new THREE.MeshStandardMaterial({ color: "#efe7d6", roughness: 0.95, side: THREE.DoubleSide });
  const lanternGlass = new THREE.MeshStandardMaterial({
    color: "#ffd9a0",
    emissive: "#ffb347",
    emissiveIntensity: 0,
    roughness: 0.4,
  });
  const path = new THREE.MeshStandardMaterial({
    color: "#b08c64",
    roughness: 1,
    transparent: true,
    opacity: 0.55,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    depthWrite: false,
  });

  // Water has its own shader: sky colour at a glancing angle, depth when you
  // look straight down, and a hard glint where it faces the sun.
  const waterMaterial = new THREE.ShaderMaterial({
    uniforms: {
      ...uniforms,
      uNormal: { value: water },
      uDeep: { value: new THREE.Color("#12383a") },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      varying vec2 vUv;
      #include <common>
      #include <fog_pars_vertex>
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        vUv = world.xz * 0.35;
        vec4 mvPosition = viewMatrix * world;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform sampler2D uNormal;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uSunIntensity;
      uniform vec3 uSkyTop;
      uniform vec3 uSkyHorizon;
      uniform vec3 uDeep;
      varying vec3 vWorld;
      varying vec2 vUv;
      #include <common>
      #include <fog_pars_fragment>
      void main() {
        vec3 n1 = texture2D(uNormal, vUv + uTime * vec2(0.021, 0.034)).xyz * 2.0 - 1.0;
        vec3 n2 = texture2D(uNormal, vUv * 1.7 - uTime * vec2(0.03, 0.012)).xyz * 2.0 - 1.0;
        vec3 n = normalize(vec3((n1.x + n2.x) * 0.22, 1.0, (n1.y + n2.y) * 0.22));
        vec3 v = normalize(cameraPosition - vWorld);
        float fresnel = pow(1.0 - max(dot(n, v), 0.0), 3.0);
        vec3 r = reflect(-v, n);
        vec3 sky = mix(uSkyHorizon, uSkyTop, clamp(r.y * 1.4, 0.0, 1.0));
        vec3 colour = mix(uDeep, sky, 0.22 + 0.74 * fresnel);
        vec3 h = normalize(normalize(uSunDir) + v);
        float glint = pow(max(dot(n, h), 0.0), 220.0);
        colour += uSunColor * glint * uSunIntensity * 1.6;
        gl_FragColor = vec4(colour, 0.96);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
    transparent: true,
    fog: true,
  });
  // The fog uniforms have to exist on the material for `fog: true` to work.
  Object.assign(waterMaterial.uniforms, THREE.UniformsUtils.clone(THREE.UniformsLib.fog));

  const all: THREE.Material[] = [
    sand, trunkMaterial, crown, crownDepth, fruit, stalk, thatch, woven, wovenMat, fringe, wood, darkWood,
    sadu, plaster, concrete, brass, porcelain, glass, steel, tank, dampSoil, berm, carton, cloth,
    lanternGlass, path, waterMaterial,
  ];

  return {
    uniforms,
    sand,
    trunk: trunkMaterial,
    crown,
    crownDepth,
    fruit,
    stalk,
    thatch,
    woven,
    wovenMat,
    fringe,
    wood,
    darkWood,
    sadu,
    plaster,
    concrete,
    brass,
    porcelain,
    glass,
    steel,
    tank,
    dampSoil,
    berm,
    carton,
    cloth,
    lanternGlass,
    path,
    water: waterMaterial,
    dispose() {
      for (const material of all) {
        for (const value of Object.values(material)) {
          if (value instanceof THREE.Texture) value.dispose();
        }
        material.dispose();
      }
    },
  };
}
