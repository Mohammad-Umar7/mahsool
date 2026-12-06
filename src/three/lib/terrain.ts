import * as THREE from "three";
import { fbm, ridged, smoothstep } from "./random";

/**
 * The land. A farm in Liwa sits in a flat hollow between dunes, so the height
 * is close to zero around the grove and climbs into tall, sharp-crested dunes
 * further out. The same function drives the mesh and the walker's feet.
 */

/** Half-size of the flat farm hollow, in metres. */
export const FARM_HALF_X = 46;
export const FARM_HALF_Z = 38;

const WIND = 0.55; // radians; crests run across this direction
const COS = Math.cos(WIND);
const SIN = Math.sin(WIND);

export function groundHeight(x: number, z: number, seed: number): number {
  // Distance from the farm, measured so the hollow is a soft rectangle.
  const dx = Math.max(0, Math.abs(x) - FARM_HALF_X);
  const dz = Math.max(0, Math.abs(z) - FARM_HALF_Z);
  const outside = Math.hypot(dx, dz);
  const rise = smoothstep(4, 70, outside);
  const far = smoothstep(60, 260, outside);

  const u = x * COS + z * SIN;
  const v = -x * SIN + z * COS;

  const crests = Math.pow(ridged(u * 0.0085, v * 0.0042, seed, 4), 1.7);
  const swell = fbm(u * 0.021, v * 0.012, seed + 91, 3);
  const dunes = crests * (20 + 26 * far) + swell * 7;

  // Even "flat" sand is never flat: a few centimetres of roll underfoot.
  const roll = (fbm(x * 0.09, z * 0.09, seed + 7, 2) - 0.5) * 0.22;

  return rise * dunes + roll * (0.35 + 0.65 * rise);
}

const sandLit = new THREE.Color("#d9a066");
const sandDeep = new THREE.Color("#b9703c");
const sandFarm = new THREE.Color("#c9a57a");
const scratch = new THREE.Color();

/** Build the dune field as one mesh with baked colour variation. */
export function buildTerrainGeometry(seed: number, size = 760, segments = 230): THREE.BufferGeometry {
  const geometry = new THREE.PlaneGeometry(size, size, segments, segments);
  geometry.rotateX(-Math.PI / 2);

  const position = geometry.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(position.count * 3);

  for (let index = 0; index < position.count; index += 1) {
    const x = position.getX(index);
    const z = position.getZ(index);
    const y = groundHeight(x, z, seed);
    position.setY(index, y);

    const dx = Math.max(0, Math.abs(x) - FARM_HALF_X);
    const dz = Math.max(0, Math.abs(z) - FARM_HALF_Z);
    const outside = Math.hypot(dx, dz);
    const inFarm = 1 - smoothstep(0, 14, outside);

    // Crests catch more light and bleach; hollows hold redder, coarser sand.
    const heightTone = smoothstep(0, 38, y);
    const grain = fbm(x * 0.05, z * 0.05, seed + 300, 3);
    scratch.copy(sandDeep).lerp(sandLit, 0.35 + 0.5 * heightTone + 0.25 * (grain - 0.5));
    scratch.lerp(sandFarm, inFarm * 0.75);

    colors[index * 3] = scratch.r;
    colors[index * 3 + 1] = scratch.g;
    colors[index * 3 + 2] = scratch.b;
  }

  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}
