import * as THREE from "three";
import { mulberry32, range, type Rng } from "./random";

/**
 * A date palm, built from its parts:
 *  - a trunk that flares at the ground and swells under the crown,
 *  - a crown of about sixty fronds, upright in the middle and hanging at the
 *    rim, each one a folded strip textured with leaflets,
 *  - bunches of dates on long stalks under the crown.
 */

export const TRUNK_BEND = 0.5; // sideways lean at the top, in trunk radii
const TRUNK_RADIUS = 0.3;

/** Unit-height trunk; instances scale it to each palm's height and girth. */
export function buildTrunkGeometry(): THREE.BufferGeometry {
  const radial = 12;
  const rings = 14;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const profile = (t: number): number => {
    if (t < 0.06) return 1.22 - (t / 0.06) * 0.26; // root flare
    if (t < 0.84) return 0.96 - (t - 0.06) * 0.1;
    if (t < 0.95) return 0.88 + ((t - 0.84) / 0.11) * 0.42; // old leaf bases
    return 1.3 - ((t - 0.95) / 0.05) * 0.55;
  };

  for (let ring = 0; ring <= rings; ring += 1) {
    const t = ring / rings;
    const radius = TRUNK_RADIUS * profile(t);
    const bend = TRUNK_BEND * TRUNK_RADIUS * 2 * t * t;
    for (let segment = 0; segment <= radial; segment += 1) {
      const angle = (segment / radial) * Math.PI * 2;
      positions.push(Math.cos(angle) * radius + bend, t, Math.sin(angle) * radius);
      uvs.push(segment / radial, t);
    }
  }
  for (let ring = 0; ring < rings; ring += 1) {
    for (let segment = 0; segment < radial; segment += 1) {
      const a = ring * (radial + 1) + segment;
      const b = a + radial + 1;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** Sideways offset of the trunk top for a palm of this girth, before its yaw. */
export function trunkTopOffset(girth: number): number {
  return TRUNK_BEND * TRUNK_RADIUS * 2 * girth;
}

type Buffers = { positions: number[]; uvs: number[]; colors: number[]; indices: number[] };

type FrondOptions = {
  length: number;
  halfWidth: number;
  /** Angle above the horizon where the frond leaves the trunk. */
  elevation: number;
  /** How far it bends down along its length, in radians. */
  droop: number;
  azimuth: number;
  fold: number;
  color: THREE.Color;
  startRadius: number;
};

const SEGMENTS = 9;

function addFrond(buffers: Buffers, options: FrondOptions): void {
  const { length, halfWidth, elevation, droop, azimuth, fold, color, startRadius } = options;
  const dirX = Math.cos(azimuth);
  const dirZ = Math.sin(azimuth);
  // Horizontal vector across the frond.
  const sideX = -dirZ;
  const sideZ = dirX;

  const spine: Array<{ p: THREE.Vector3; up: THREE.Vector3 }> = [];
  let x = dirX * startRadius;
  let y = 0;
  let z = dirZ * startRadius;
  const step = length / SEGMENTS;
  for (let segment = 0; segment <= SEGMENTS; segment += 1) {
    const t = segment / SEGMENTS;
    const angle = elevation - droop * Math.pow(t, 1.45);
    const tangent = new THREE.Vector3(dirX * Math.cos(angle), Math.sin(angle), dirZ * Math.cos(angle));
    const side = new THREE.Vector3(sideX, 0, sideZ);
    const up = new THREE.Vector3().crossVectors(side, tangent).normalize();
    if (up.y < 0 && angle > -Math.PI / 2) up.negate();
    spine.push({ p: new THREE.Vector3(x, y, z), up });
    x += tangent.x * step;
    y += tangent.y * step;
    z += tangent.z * step;
  }

  for (const sign of [-1, 1] as const) {
    const base = buffers.positions.length / 3;
    for (let segment = 0; segment <= SEGMENTS; segment += 1) {
      const t = segment / SEGMENTS;
      const { p, up } = spine[segment]!;
      // Leaflets rise from the midrib in a shallow V.
      const ex = p.x + sign * halfWidth * (sideX * Math.cos(fold)) + up.x * halfWidth * Math.sin(fold);
      const ey = p.y + up.y * halfWidth * Math.sin(fold);
      const ez = p.z + sign * halfWidth * (sideZ * Math.cos(fold)) + up.z * halfWidth * Math.sin(fold);
      buffers.positions.push(p.x, p.y, p.z, ex, ey, ez);
      buffers.uvs.push(0.5, t, sign < 0 ? 0 : 1, t);
      // Tips are a little paler and drier than the base.
      const tip = 1 + t * 0.12;
      buffers.colors.push(color.r * tip, color.g * tip, color.b * (1 - t * 0.1), color.r * tip, color.g * tip, color.b * (1 - t * 0.1));
    }
    for (let segment = 0; segment < SEGMENTS; segment += 1) {
      const a = base + segment * 2;
      if (sign > 0) buffers.indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      else buffers.indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
}

const GREEN_A = new THREE.Color("#8fb060");
const GREEN_B = new THREE.Color("#5d8c4e");
const FRESH = new THREE.Color("#b2cc72");
const DRY = new THREE.Color("#bfa26a");

type Ring = { count: number; elev: [number, number]; droop: [number, number]; len: [number, number]; tone: "fresh" | "green" | "dry" };

const RINGS: Ring[] = [
  { count: 7, elev: [1.15, 1.45], droop: [0.25, 0.55], len: [2.3, 3.1], tone: "fresh" },
  { count: 12, elev: [0.85, 1.12], droop: [0.7, 1.0], len: [3.3, 4.1], tone: "green" },
  { count: 15, elev: [0.5, 0.82], droop: [0.95, 1.3], len: [3.9, 4.7], tone: "green" },
  { count: 14, elev: [0.15, 0.48], droop: [1.05, 1.4], len: [4.0, 4.8], tone: "green" },
  { count: 10, elev: [-0.2, 0.14], droop: [1.0, 1.35], len: [3.8, 4.5], tone: "green" },
  { count: 6, elev: [-0.7, -0.3], droop: [0.7, 1.0], len: [3.0, 3.7], tone: "dry" },
];

/** One crown. Three variants are enough to stop the eye spotting repeats. */
export function buildCrownGeometry(variantSeed: number): THREE.BufferGeometry {
  const rng = mulberry32(variantSeed * 131 + 5);
  const buffers: Buffers = { positions: [], uvs: [], colors: [], indices: [] };
  const golden = Math.PI * (3 - Math.sqrt(5));
  let index = 0;

  for (const ring of RINGS) {
    for (let frond = 0; frond < ring.count; frond += 1) {
      const color =
        ring.tone === "fresh"
          ? FRESH.clone()
          : ring.tone === "dry"
            ? DRY.clone().multiplyScalar(range(rng, 0.8, 1.1))
            : GREEN_A.clone().lerp(GREEN_B, rng()).multiplyScalar(range(rng, 0.88, 1.1));
      addFrond(buffers, {
        length: range(rng, ring.len[0], ring.len[1]),
        halfWidth: range(rng, 0.62, 0.84),
        elevation: range(rng, ring.elev[0], ring.elev[1]),
        droop: range(rng, ring.droop[0], ring.droop[1]),
        azimuth: index * golden + range(rng, -0.25, 0.25),
        fold: range(rng, 0.28, 0.5),
        color,
        startRadius: 0.16,
      });
      index += 1;
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(buffers.positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(buffers.uvs, 2));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(buffers.colors, 3));
  geometry.setIndex(buffers.indices);
  geometry.computeVertexNormals();
  return geometry;
}

export type BunchSpec = {
  /** Centre of the fruit cluster, relative to the top of the trunk. */
  center: THREE.Vector3;
  /** Points along the stalk, from the trunk to the cluster. */
  stalk: THREE.Vector3[];
  dates: Array<{ position: THREE.Vector3; rotation: THREE.Euler; scale: number }>;
};

/** Bunches hanging under one crown. */
export function buildBunches(rng: Rng, count: number, datesPerBunch: number): BunchSpec[] {
  const bunches: BunchSpec[] = [];
  const offset = rng() * Math.PI * 2;
  for (let bunch = 0; bunch < count; bunch += 1) {
    const azimuth = offset + (bunch / count) * Math.PI * 2 + range(rng, -0.3, 0.3);
    const reach = range(rng, 0.85, 1.25);
    const drop = range(rng, 1.15, 1.7);
    const dx = Math.cos(azimuth);
    const dz = Math.sin(azimuth);
    const start = new THREE.Vector3(dx * 0.3, -0.25, dz * 0.3);
    const mid = new THREE.Vector3(dx * reach * 0.8, 0.15, dz * reach * 0.8);
    const end = new THREE.Vector3(dx * reach, -drop + 0.5, dz * reach);
    const center = new THREE.Vector3(dx * reach, -drop, dz * reach);

    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    const dates: BunchSpec["dates"] = [];
    for (let date = 0; date < datesPerBunch; date += 1) {
      // A hanging teardrop: wider in the middle, tapering below.
      const v = rng();
      const widen = Math.sin(v * Math.PI) * 0.24 + 0.04;
      const angle = rng() * Math.PI * 2;
      const radius = Math.sqrt(rng()) * widen;
      dates.push({
        position: new THREE.Vector3(
          center.x + Math.cos(angle) * radius,
          center.y + 0.5 - v * 0.95,
          center.z + Math.sin(angle) * radius,
        ),
        rotation: new THREE.Euler(range(rng, -0.5, 0.5), rng() * Math.PI, range(rng, -0.5, 0.5)),
        scale: range(rng, 0.85, 1.2),
      });
    }
    bunches.push({ center, stalk: curve.getPoints(8), dates });
  }
  return bunches;
}

/** Fruit colour for a variety at the stage shown in the scene (ripening on the palm). */
export function fruitColor(variety: string | null): THREE.Color {
  switch (variety) {
    case "khenaizi":
      return new THREE.Color("#a3261c");
    case "fardh":
    case "medjool":
      return new THREE.Color("#8a3b1c");
    case "barhi":
    case "bu_maan":
    case "sukkari":
      return new THREE.Color("#e3ac2c");
    case "dabbas":
    case "lulu":
      return new THREE.Color("#c8771f");
    default:
      return new THREE.Color("#d9952a");
  }
}
