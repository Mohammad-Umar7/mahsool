import { mulberry32, range, type Rng } from "./random";

/**
 * Where everything stands. A Liwa grove is planted on a grid about eight
 * metres apart, with lanes between the rows. Clearings are cut out of the grid
 * for the majlis, the house, the water basin, the drying mats and the stall.
 *
 *            north (-z)
 *   house ┌───────────────┐
 *         │  grove        │  water
 *  majlis │   spine x=0   │  mats
 *         └──── gate ─────┘  stall
 *            south (+z)
 */

export type StationKey = "gate" | "grove" | "majlis" | "water" | "mats" | "stall";

export type Station = {
  key: StationKey;
  /** Where the visitor stands. */
  stand: [x: number, z: number];
  /** What they look at. */
  look: [x: number, y: number, z: number];
};

export type PalmSpec = {
  id: number;
  x: number;
  z: number;
  yaw: number;
  height: number;
  girth: number;
  crown: number;
  variant: number;
  /** Variety key when this palm carries fruit you can pick. */
  variety: string | null;
};

export type Circle = { x: number; z: number; r: number };
export type Box = { minX: number; minZ: number; maxX: number; maxZ: number };

export type FarmLayout = {
  seed: number;
  palms: PalmSpec[];
  stations: Record<StationKey, Station>;
  circles: Circle[];
  boxes: Box[];
  bounds: Box;
  spots: {
    gate: [number, number];
    areesh: [number, number];
    house: [number, number];
    basin: [number, number];
    mats: [number, number];
    stall: [number, number];
  };
};

export const STATION_ORDER: StationKey[] = ["gate", "grove", "majlis", "water", "mats", "stall"];

export const EYE_HEIGHT = 1.62;
export const SEATED_EYE_HEIGHT = 1.02;

const COLUMNS = [-37, -29, -21, -13, -5, 5, 13, 21, 29, 37];
const ROWS = [-28, -20, -12, -4, 4, 12, 20];
/** Lanes run between the rows; walking along one never meets a trunk. */
export const LANES_Z = [-24, -16, -8, 0, 8, 16, 24];

const SPOTS = {
  gate: [0, 32] as [number, number],
  areesh: [-17, 8] as [number, number],
  house: [-25, -24] as [number, number],
  basin: [17, -8] as [number, number],
  mats: [17, 16] as [number, number],
  stall: [8.5, 25.5] as [number, number],
};

const CLEARINGS: Array<{ at: [number, number]; r: number }> = [
  { at: SPOTS.areesh, r: 6.4 },
  { at: SPOTS.house, r: 6.4 },
  { at: SPOTS.basin, r: 6.4 },
  { at: SPOTS.mats, r: 6.4 },
  { at: SPOTS.stall, r: 6.2 },
];

const STATIONS: Record<StationKey, Station> = {
  gate: { key: "gate", stand: [0, 29.5], look: [0, 3.2, 0] },
  grove: { key: "grove", stand: [0.6, 0.4], look: [5, 2.9, -4] },
  majlis: { key: "majlis", stand: [-10.6, 8], look: [-17, 1.0, 8] },
  water: { key: "water", stand: [11.6, -8], look: [17, 0.4, -8] },
  mats: { key: "mats", stand: [11.8, 16], look: [17, 0.2, 16] },
  stall: { key: "stall", stand: [4.4, 27.2], look: [8.5, 1.2, 25.5] },
};

/** Sitting on the back cushion of the majlis, looking out at the grove. */
export const MAJLIS_SEAT = {
  path: [
    [SPOTS.areesh[0] + 2.6, SPOTS.areesh[1]],
    [SPOTS.areesh[0] + 1.4, SPOTS.areesh[1] + 1.15],
    [SPOTS.areesh[0] - 1.7, SPOTS.areesh[1] + 1.15],
    [SPOTS.areesh[0] - 2.35, SPOTS.areesh[1] + 0.55],
  ] as Array<[number, number]>,
  look: [SPOTS.areesh[0] + 8, 1.2, SPOTS.areesh[1] - 0.8] as [number, number, number],
};

function isCleared(x: number, z: number): boolean {
  return CLEARINGS.some((clearing) => Math.hypot(x - clearing.at[0], z - clearing.at[1]) < clearing.r);
}

function pickFruiting(rng: Rng, x: number, z: number): boolean {
  // The palms along the spine and beside the stations always carry fruit,
  // so there is something to pick wherever the visitor stops.
  if (Math.abs(x) <= 5) return true;
  return rng() < 0.42;
}

export function buildLayout(seed: number, varieties: string[]): FarmLayout {
  const rng = mulberry32(seed * 7919 + 13);
  const palms: PalmSpec[] = [];
  let fruitIndex = 0;

  for (const rowZ of ROWS) {
    for (const colX of COLUMNS) {
      if (isCleared(colX, rowZ)) continue;
      const x = colX + range(rng, -0.7, 0.7);
      const z = rowZ + range(rng, -0.7, 0.7);
      const fruiting = pickFruiting(rng, colX, rowZ);
      const variety = fruiting && varieties.length > 0 ? varieties[fruitIndex++ % varieties.length]! : null;
      palms.push({
        id: palms.length,
        x,
        z,
        yaw: rng() * Math.PI * 2,
        // Younger palms line the path, with fruit you can reach from the ground.
        height: Math.abs(colX) <= 5 ? range(rng, 3.5, 4.5) : range(rng, 5.4, 8.8),
        girth: range(rng, 0.88, 1.16),
        crown: range(rng, 0.9, 1.14),
        variant: Math.floor(rng() * 3),
        variety,
      });
    }
  }

  const circles: Circle[] = palms.map((palm) => ({ x: palm.x, z: palm.z, r: 0.62 * palm.girth }));
  // Majlis posts, the water tank, the ladder palm.
  const [ax, az] = SPOTS.areesh;
  for (const [ox, oz] of [
    [-3, -2.2],
    [3, -2.2],
    [-3, 2.2],
    [3, 2.2],
  ] as const) {
    circles.push({ x: ax + ox, z: az + oz, r: 0.28 });
  }
  const [bx, bz] = SPOTS.basin;
  circles.push({ x: bx + 3.4, z: bz - 2.6, r: 1.1 });

  const [hx, hz] = SPOTS.house;
  const [sx, sz] = SPOTS.stall;
  const boxes: Box[] = [
    { minX: hx - 4.9, minZ: hz - 3.4, maxX: hx + 4.9, maxZ: hz + 3.4 },
    { minX: bx - 2.1, minZ: bz - 1.5, maxX: bx + 2.1, maxZ: bz + 1.5 },
    { minX: sx - 1.5, minZ: sz - 0.8, maxX: sx + 1.5, maxZ: sz + 0.8 },
    // Back wall of the majlis (its open side faces east) and its two half walls.
    { minX: ax - 3.4, minZ: az - 2.5, maxX: ax - 3.0, maxZ: az + 2.5 },
    { minX: ax - 3.05, minZ: az - 2.3, maxX: ax + 0.05, maxZ: az - 2.14 },
    { minX: ax - 3.05, minZ: az + 2.14, maxX: ax + 0.05, maxZ: az + 2.3 },
  ];

  return {
    seed,
    palms,
    stations: STATIONS,
    circles,
    boxes,
    bounds: { minX: -38.6, minZ: -30.6, maxX: 38.6, maxZ: 30.8 },
    spots: SPOTS,
  };
}

/** Push a point out of every obstacle and keep it inside the fence. */
export function resolveCollisions(layout: FarmLayout, x: number, z: number, radius = 0.4): [number, number] {
  let px = Math.min(layout.bounds.maxX, Math.max(layout.bounds.minX, x));
  let pz = Math.min(layout.bounds.maxZ, Math.max(layout.bounds.minZ, z));

  for (const circle of layout.circles) {
    const dx = px - circle.x;
    const dz = pz - circle.z;
    const distance = Math.hypot(dx, dz);
    const min = circle.r + radius;
    if (distance < min) {
      const push = distance < 1e-4 ? [1, 0] : [dx / distance, dz / distance];
      px = circle.x + push[0]! * min;
      pz = circle.z + push[1]! * min;
    }
  }

  for (const box of layout.boxes) {
    const inside =
      px > box.minX - radius && px < box.maxX + radius && pz > box.minZ - radius && pz < box.maxZ + radius;
    if (!inside) continue;
    // Leave through the nearest wall.
    const exits = [
      { d: px - (box.minX - radius), apply: () => (px = box.minX - radius) },
      { d: box.maxX + radius - px, apply: () => (px = box.maxX + radius) },
      { d: pz - (box.minZ - radius), apply: () => (pz = box.minZ - radius) },
      { d: box.maxZ + radius - pz, apply: () => (pz = box.maxZ + radius) },
    ].sort((a, b) => a.d - b.d);
    exits[0]!.apply();
  }
  return [px, pz];
}

/**
 * A walking route between two points that keeps to the lanes: step onto the
 * nearest lane, follow it to the spine, walk the spine, then step off.
 */
export function routeBetween(from: [number, number], to: [number, number]): Array<[number, number]> {
  const nearestLane = (z: number) =>
    z > 25 ? z : LANES_Z.reduce((best, lane) => (Math.abs(lane - z) < Math.abs(best - z) ? lane : best), LANES_Z[0]!);

  const points: Array<[number, number]> = [from];
  const fromLane = nearestLane(from[1]);
  const toLane = nearestLane(to[1]);

  if (fromLane === toLane) {
    // Same lane: walk straight along it.
    points.push([from[0], fromLane], [to[0], toLane]);
  } else {
    points.push([from[0], fromLane], [0, fromLane], [0, toLane], [to[0], toLane]);
  }
  points.push(to);

  // Drop points that repeat or barely move.
  const tidy: Array<[number, number]> = [];
  for (const point of points) {
    const last = tidy[tidy.length - 1];
    if (!last || Math.hypot(point[0] - last[0], point[1] - last[1]) > 0.35) tidy.push(point);
  }
  return tidy.length >= 2 ? tidy : [from, to];
}

export function routeLength(points: Array<[number, number]>): number {
  let total = 0;
  for (let index = 1; index < points.length; index += 1) {
    total += Math.hypot(points[index]![0] - points[index - 1]![0], points[index]![1] - points[index - 1]![1]);
  }
  return total;
}

/** Point at distance `d` along a route. */
export function pointAlong(points: Array<[number, number]>, d: number): [number, number] {
  let left = d;
  for (let index = 1; index < points.length; index += 1) {
    const a = points[index - 1]!;
    const b = points[index]!;
    const segment = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (left <= segment || index === points.length - 1) {
      const t = segment < 1e-6 ? 1 : Math.min(1, left / segment);
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    }
    left -= segment;
  }
  return points[points.length - 1]!;
}
