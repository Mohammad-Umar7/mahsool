import * as THREE from "three";
import { mulberry32, range } from "../lib/random";
import type { Atmosphere } from "./atmosphere";

/**
 * Small things that move: birds wheeling over the grove, and dust drifting
 * through the light at eye level.
 */
export type Life = {
  group: THREE.Group;
  update(dt: number, time: number, atmosphere: Atmosphere, camera: THREE.Camera): void;
  dispose(): void;
};

type Bird = {
  mesh: THREE.Mesh;
  position: THREE.BufferAttribute;
  cx: number;
  cz: number;
  radius: number;
  height: number;
  speed: number;
  phase: number;
  flap: number;
};

export function createLife(seed: number, options: { motes: number }): Life {
  const group = new THREE.Group();
  const rng = mulberry32(seed + 501);

  /* Birds ----------------------------------------------------------------- */
  const birdMaterial = new THREE.MeshBasicMaterial({ color: "#211d1a", side: THREE.DoubleSide });
  const birds: Bird[] = [];
  for (let index = 0; index < 6; index += 1) {
    const geometry = new THREE.BufferGeometry();
    // Left tip, nose, tail, right tip.
    const position = new THREE.Float32BufferAttribute([-0.55, 0, 0.05, 0, 0, -0.16, 0, 0, 0.14, 0.55, 0, 0.05], 3);
    position.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute("position", position);
    geometry.setIndex([0, 1, 2, 1, 3, 2]);
    const mesh = new THREE.Mesh(geometry, birdMaterial);
    mesh.frustumCulled = false;
    group.add(mesh);
    birds.push({
      mesh,
      position,
      cx: range(rng, -22, 22),
      cz: range(rng, -18, 14),
      radius: range(rng, 16, 44),
      height: range(rng, 15, 27),
      speed: range(rng, 0.09, 0.17) * (rng() < 0.5 ? -1 : 1),
      phase: rng() * Math.PI * 2,
      flap: range(rng, 5.5, 8),
    });
  }

  /* Dust ------------------------------------------------------------------ */
  const count = options.motes;
  const BOX = new THREE.Vector3(18, 5.5, 18);
  const seeds = new Float32Array(count * 3);
  for (let index = 0; index < count * 3; index += 1) seeds[index] = rng();
  const moteGeometry = new THREE.BufferGeometry();
  const motePosition = new THREE.Float32BufferAttribute(new Float32Array(count * 3), 3);
  motePosition.setUsage(THREE.DynamicDrawUsage);
  moteGeometry.setAttribute("position", motePosition);
  // A soft round speck, so a mote near the eye is a glow and not a square.
  const speck = document.createElement("canvas");
  speck.width = speck.height = 32;
  const speckContext = speck.getContext("2d")!;
  const glow = speckContext.createRadialGradient(16, 16, 0, 16, 16, 16);
  glow.addColorStop(0, "rgba(255,255,255,1)");
  glow.addColorStop(0.4, "rgba(255,255,255,0.5)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  speckContext.fillStyle = glow;
  speckContext.fillRect(0, 0, 32, 32);
  const speckTexture = new THREE.CanvasTexture(speck);
  const moteMaterial = new THREE.PointsMaterial({
    map: speckTexture,
    size: 0.045,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const motes = new THREE.Points(moteGeometry, moteMaterial);
  motes.frustumCulled = false;
  group.add(motes);

  const wrap = (value: number, size: number) => ((value % size) + size) % size;

  return {
    group,
    update(_dt, time, atmosphere, camera) {
      const daylight = 1 - THREE.MathUtils.smoothstep(atmosphere.stars, 0.3, 0.8);
      for (const bird of birds) {
        bird.mesh.visible = daylight > 0.02;
        if (!bird.mesh.visible) continue;
        const angle = bird.phase + time * bird.speed;
        const x = bird.cx + Math.cos(angle) * bird.radius;
        const z = bird.cz + Math.sin(angle) * bird.radius;
        bird.mesh.position.set(x, bird.height + Math.sin(time * 0.4 + bird.phase) * 1.5, z);
        // Face along the circle.
        bird.mesh.rotation.y = -angle + (bird.speed > 0 ? Math.PI : 0);
        bird.mesh.rotation.z = (bird.speed > 0 ? -1 : 1) * 0.25;
        // Glide most of the time, flap in short bursts.
        const burst = Math.max(0, Math.sin(time * 0.7 + bird.phase * 3));
        const lift = Math.sin(time * bird.flap + bird.phase) * 0.26 * burst + 0.08;
        bird.position.setY(0, lift);
        bird.position.setY(3, lift);
        bird.position.needsUpdate = true;
      }

      moteMaterial.color.copy(atmosphere.sunColor);
      moteMaterial.opacity = 0.16 + 0.4 * atmosphere.disc * THREE.MathUtils.clamp(atmosphere.sunIntensity / 3, 0, 1);
      const cam = camera.position;
      for (let index = 0; index < count; index += 1) {
        const sx = seeds[index * 3]!;
        const sy = seeds[index * 3 + 1]!;
        const sz = seeds[index * 3 + 2]!;
        const driftX = sx * BOX.x + time * (0.12 + sy * 0.1);
        const driftY = sy * BOX.y + Math.sin(time * 0.3 + sx * 20) * 0.25;
        const driftZ = sz * BOX.z + time * 0.05;
        let dx = wrap(driftX - cam.x, BOX.x) - BOX.x / 2;
        const dz = wrap(driftZ - cam.z, BOX.z) - BOX.z / 2;
        // Nothing drifts right in front of the eye.
        if (Math.abs(dx) < 1.4 && Math.abs(dz) < 1.4) dx += dx < 0 ? -1.6 : 1.6;
        motePosition.setXYZ(index, cam.x + dx, Math.max(0.1, cam.y - 1.6 + wrap(driftY, BOX.y)), cam.z + dz);
      }
      motePosition.needsUpdate = true;
    },
    dispose() {
      for (const bird of birds) bird.mesh.geometry.dispose();
      birdMaterial.dispose();
      moteGeometry.dispose();
      moteMaterial.dispose();
      speckTexture.dispose();
    },
  };
}
