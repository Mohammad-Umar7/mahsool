import * as THREE from "three";
import type { FarmLayout } from "../lib/layout";
import { mulberry32, range } from "../lib/random";
import { qrTexture, signTexture } from "../lib/textures";
import { box, cylinder, fringe, ground, lathe, mergeMeshes, roundedBox, shadowed } from "./kit";
import type { WorldMaterials } from "./materials";

/**
 * The things people built on the farm. Each builder returns a group placed in
 * world space, plus the spots where a lantern hangs.
 */
export type Built = { group: THREE.Group; lanterns: THREE.Vector3[] };

const DATE_GEOMETRY = new THREE.SphereGeometry(0.026, 7, 5).scale(1, 1.75, 1);
const DATE_BROWNS = ["#5a2c14", "#6b3418", "#7a421c", "#4a2410", "#8a4f20", "#a3611f"];

type DatePlacement = { x: number; y: number; z: number; lying?: boolean };

/** Loose dates (on a mat, in a box, in a basket) as one instanced mesh. */
function looseDates(materials: WorldMaterials, placements: DatePlacement[], seed: number): THREE.InstancedMesh {
  const rng = mulberry32(seed);
  const mesh = new THREE.InstancedMesh(DATE_GEOMETRY, materials.fruit, placements.length);
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const scale = new THREE.Vector3();
  const position = new THREE.Vector3();
  const colour = new THREE.Color();
  placements.forEach((placement, index) => {
    euler.set(placement.lying === false ? range(rng, -0.4, 0.4) : Math.PI / 2 + range(rng, -0.25, 0.25), rng() * Math.PI * 2, 0, "YXZ");
    quaternion.setFromEuler(euler);
    const size = range(rng, 0.85, 1.2);
    scale.set(size, size, size);
    position.set(placement.x, placement.y, placement.z);
    mesh.setMatrixAt(index, matrix.compose(position, quaternion, scale));
    mesh.setColorAt(index, colour.set(DATE_BROWNS[Math.floor(rng() * DATE_BROWNS.length)]!));
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function lantern(materials: WorldMaterials, x: number, y: number, z: number, chain = 0.35): THREE.Group {
  const group = new THREE.Group();
  group.add(cylinder(materials.steel, 0.006, 0.006, chain, 0, chain / 2 + 0.2, 0, 5));
  group.add(cylinder(materials.steel, 0.02, 0.085, 0.07, 0, 0.165, 0, 8));
  group.add(box(materials.lanternGlass, 0.12, 0.2, 0.12, 0, 0.03, 0));
  group.add(cylinder(materials.steel, 0.085, 0.085, 0.02, 0, -0.08, 0, 8));
  for (const [dx, dz] of [
    [0.062, 0.062],
    [-0.062, 0.062],
    [0.062, -0.062],
    [-0.062, -0.062],
  ] as const) {
    group.add(cylinder(materials.steel, 0.006, 0.006, 0.22, dx, 0.03, dz, 4));
  }
  group.position.set(x, y, z);
  return group;
}

/* -------------------------------------------------------------------------- */
/* The areesh majlis: a palm-frond shelter where guests sit                    */
/* -------------------------------------------------------------------------- */

export function buildAreesh(materials: WorldMaterials, layout: FarmLayout): Built {
  const group = new THREE.Group();
  const [cx, cz] = layout.spots.areesh;

  group.add(ground(materials.wovenMat, 6.3, 4.7, 0, 0.025, 0));
  group.add(ground(materials.sadu, 3.3, 2.3, -0.2, 0.04, 0));

  // Posts and beams: rough poles lashed together.
  for (const x of [-3, 0, 3]) {
    for (const z of [-2.2, 2.2]) {
      group.add(cylinder(materials.darkWood, 0.075, 0.095, 2.62, x, 1.31, z, 8));
    }
  }
  group.add(cylinder(materials.darkWood, 0.07, 0.085, 3.14, -3, 1.57, 0, 8));
  group.add(cylinder(materials.darkWood, 0.07, 0.085, 3.14, 3, 1.57, 0, 8));
  for (const z of [-2.2, 2.2]) group.add(box(materials.darkWood, 6.5, 0.11, 0.11, 0, 2.56, z));
  group.add(box(materials.darkWood, 6.7, 0.12, 0.12, 0, 3.1, 0));
  // Rafters under the thatch.
  const angle = Math.atan2(0.6, 2.7);
  for (let x = -3; x <= 3.01; x += 1) {
    for (const side of [-1, 1] as const) {
      const rafter = cylinder(materials.darkWood, 0.035, 0.035, 2.9, x, 2.79, side * 1.35, 6);
      rafter.rotation.x = Math.PI / 2 + side * angle;
      group.add(rafter);
    }
  }

  // Thatched roof, two shallow slopes.
  for (const side of [-1, 1] as const) {
    const slope = box(materials.thatch, 6.9, 0.1, 2.86, 0, 2.86, side * 1.36);
    slope.rotation.x = side * angle;
    group.add(slope);
    group.add(
      fringe(materials.fringe, new THREE.Vector3(-3.45, 2.56, side * 2.76), new THREE.Vector3(3.45, 2.56, side * 2.76), 0.55, 0.3, side + 3),
    );
  }

  // Woven walls: full at the back, half height on the sides, open to the east.
  group.add(box(materials.woven, 0.06, 2.4, 4.4, -3.08, 1.25, 0));
  for (const z of [-2.22, 2.22]) group.add(box(materials.woven, 3.1, 1.25, 0.05, -1.5, 0.66, z));

  // Floor seating in Sadu cloth.
  group.add(roundedBox(materials.sadu, 0.72, 0.2, 3.7, -2.56, 0.13, 0));
  const back = roundedBox(materials.sadu, 0.22, 0.5, 3.7, -2.9, 0.44, 0);
  back.rotation.z = -0.14;
  group.add(back);
  for (const z of [-1.76, 1.76]) {
    group.add(roundedBox(materials.sadu, 2.0, 0.2, 0.7, -1.15, 0.13, z));
    const rest = roundedBox(materials.sadu, 2.0, 0.46, 0.2, -1.15, 0.42, z + Math.sign(z) * 0.3);
    rest.rotation.x = Math.sign(z) * 0.14;
    group.add(rest);
  }
  for (const [x, z] of [
    [-2.5, -1.1],
    [-2.5, 1.1],
    [-0.6, -1.72],
    [-0.6, 1.72],
  ] as const) {
    group.add(roundedBox(materials.sadu, 0.42, 0.26, 0.3, x, 0.36, z, 0.1));
  }

  // Coffee: a brass tray, the dallah, cups and a bowl of dates.
  const tray = new THREE.Group();
  tray.add(cylinder(materials.brass, 0.36, 0.36, 0.015, 0, 0.008, 0, 28));
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.012, 8, 32), materials.brass);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.02;
  tray.add(rim);

  const dallah = new THREE.Group();
  dallah.add(
    lathe(materials.brass, [
      [0.0, 0.0],
      [0.075, 0.0],
      [0.085, 0.012],
      [0.058, 0.05],
      [0.062, 0.08],
      [0.098, 0.135],
      [0.085, 0.175],
      [0.05, 0.225],
      [0.045, 0.25],
      [0.072, 0.275],
      [0.05, 0.3],
      [0.018, 0.325],
      [0.008, 0.37],
      [0.016, 0.385],
      [0.0, 0.4],
    ]),
  );
  const spout = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.2, 8), materials.brass);
  spout.position.set(0.105, 0.225, 0);
  spout.rotation.z = -1.15;
  dallah.add(spout);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.009, 6, 16, Math.PI), materials.brass);
  handle.position.set(-0.075, 0.19, 0);
  handle.rotation.z = Math.PI / 2;
  dallah.add(handle);
  dallah.position.set(-0.1, 0.016, 0.06);
  dallah.rotation.y = 0.6;
  tray.add(dallah);

  for (let cup = 0; cup < 4; cup += 1) {
    const finjan = lathe(materials.porcelain, [
      [0.0, 0.0],
      [0.016, 0.0],
      [0.02, 0.01],
      [0.03, 0.045],
      [0.028, 0.045],
      [0.018, 0.012],
      [0.0, 0.01],
    ], 12);
    finjan.position.set(0.12 + (cup % 2) * 0.075, 0.016, -0.12 + Math.floor(cup / 2) * 0.075);
    tray.add(finjan);
  }
  const bowl = lathe(materials.darkWood, [
    [0.0, 0.0],
    [0.06, 0.0],
    [0.11, 0.045],
    [0.105, 0.05],
    [0.055, 0.012],
    [0.0, 0.012],
  ]);
  bowl.position.set(-0.02, 0.016, -0.2);
  tray.add(bowl);
  const bowlDates: DatePlacement[] = [];
  const bowlRng = mulberry32(3);
  for (let date = 0; date < 16; date += 1) {
    const radius = Math.sqrt(bowlRng()) * 0.075;
    const a = bowlRng() * Math.PI * 2;
    bowlDates.push({ x: -0.02 + Math.cos(a) * radius, y: 0.05 + bowlRng() * 0.025, z: -0.2 + Math.sin(a) * radius });
  }
  tray.add(looseDates(materials, bowlDates, 17));
  tray.position.set(-0.1, 0.05, 0);
  group.add(tray);

  group.add(lantern(materials, 0, 2.55, 0, 0.4));

  group.position.set(cx, 0, cz);
  shadowed(group);
  return { group, lanterns: [new THREE.Vector3(cx, 2.5, cz)] };
}

/* -------------------------------------------------------------------------- */
/* The farmhouse                                                               */
/* -------------------------------------------------------------------------- */

export function buildHouse(materials: WorldMaterials, layout: FarmLayout): Built {
  const group = new THREE.Group();
  const [cx, cz] = layout.spots.house;
  const W = 9.6;
  const H = 3.3;
  const D = 6.6;

  group.add(box(materials.concrete, W + 0.24, 0.24, D + 0.24, 0, 0.12, 0));
  group.add(box(materials.plaster, W, H, D, 0, H / 2 + 0.1, 0));
  // Parapet around a flat roof.
  for (const z of [-D / 2 + 0.11, D / 2 - 0.11]) group.add(box(materials.plaster, W + 0.06, 0.5, 0.22, 0, H + 0.33, z));
  for (const x of [-W / 2 + 0.11, W / 2 - 0.11]) group.add(box(materials.plaster, 0.22, 0.5, D - 0.4, x, H + 0.33, 0));
  // Rain spouts, the small detail every old roof has.
  for (const x of [-3.2, 3.2]) {
    const spout = cylinder(materials.darkWood, 0.045, 0.045, 0.55, x, H - 0.05, D / 2 + 0.24, 8);
    spout.rotation.x = Math.PI / 2 - 0.25;
    group.add(spout);
  }

  const front = D / 2;
  // Carved door with brass studs.
  group.add(box(materials.darkWood, 1.5, 2.42, 0.14, 0, 1.31, front + 0.02));
  group.add(box(materials.wood, 1.2, 2.2, 0.08, 0, 1.2, front + 0.09));
  group.add(box(materials.darkWood, 0.05, 2.2, 0.1, 0, 1.2, front + 0.1));
  const studs: THREE.Mesh[] = [];
  for (let row = 0; row < 6; row += 1) {
    for (const col of [-0.45, -0.18, 0.18, 0.45]) {
      const stud = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), materials.brass);
      stud.position.set(col, 0.35 + row * 0.34, front + 0.135);
      studs.push(stud);
    }
  }
  group.add(mergeMeshes(studs, materials.brass));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.008, 6, 14), materials.brass);
  ring.position.set(0.3, 1.2, front + 0.15);
  group.add(ring);
  group.add(box(materials.concrete, 2.0, 0.12, 0.6, 0, 0.16, front + 0.4));

  const windowAt = (x: number, z: number, rotation: number) => {
    const frame = new THREE.Group();
    frame.add(box(materials.darkWood, 1.24, 1.34, 0.1, 0, 0, 0));
    frame.add(box(materials.glass, 1.02, 1.12, 0.04, 0, 0, 0.04));
    for (const bar of [-0.3, -0.1, 0.1, 0.3]) frame.add(cylinder(materials.steel, 0.012, 0.012, 1.12, bar, 0, 0.075, 5));
    frame.add(box(materials.darkWood, 1.02, 0.03, 0.05, 0, 0, 0.075));
    for (const side of [-1, 1] as const) {
      const shutter = box(materials.wood, 0.5, 1.12, 0.045, side * 0.88, 0, 0.05);
      shutter.rotation.y = side * 0.22;
      frame.add(shutter);
    }
    frame.position.set(x, 1.85, z);
    frame.rotation.y = rotation;
    return frame;
  };
  group.add(windowAt(-2.95, front + 0.03, 0));
  group.add(windowAt(2.95, front + 0.03, 0));
  group.add(windowAt(W / 2 + 0.03, 0.6, Math.PI / 2));

  // A shaded porch across the front.
  group.add(box(materials.thatch, 6.6, 0.1, 2.5, 0, 2.86, front + 1.3));
  const porch = group.children[group.children.length - 1]!;
  porch.rotation.x = 0.1;
  for (const x of [-3.1, 0, 3.1]) group.add(cylinder(materials.darkWood, 0.07, 0.09, 2.72, x, 1.36, front + 2.35, 8));
  group.add(box(materials.darkWood, 6.6, 0.1, 0.1, 0, 2.7, front + 2.35));
  group.add(fringe(materials.fringe, new THREE.Vector3(-3.3, 2.72, front + 2.56), new THREE.Vector3(3.3, 2.72, front + 2.56), 0.5, 0.3, 9));

  // Bench by the door.
  group.add(box(materials.wood, 1.9, 0.08, 0.5, -2.95, 0.5, front + 0.45));
  for (const x of [-3.75, -2.15]) group.add(box(materials.darkWood, 0.08, 0.42, 0.44, x, 0.31, front + 0.45));
  group.add(roundedBox(materials.sadu, 1.8, 0.1, 0.46, -2.95, 0.59, front + 0.45, 0.04));

  // Water tank on the roof.
  group.add(box(materials.steel, 1.5, 0.3, 1.5, 3.1, H + 0.25, -1.6));
  group.add(cylinder(materials.tank, 0.66, 0.66, 1.15, 3.1, H + 0.98, -1.6, 20));
  group.add(cylinder(materials.tank, 0.2, 0.62, 0.14, 3.1, H + 1.62, -1.6, 20));

  group.add(lantern(materials, 0.95, 2.3, front + 0.22, 0.12));

  group.position.set(cx, 0, cz);
  shadowed(group);
  return { group, lanterns: [new THREE.Vector3(cx + 0.95, 2.3, cz + front + 0.5)] };
}

/* -------------------------------------------------------------------------- */
/* Water: the basin, the tank and the channels that feed each palm             */
/* -------------------------------------------------------------------------- */

export function buildWaterWorks(materials: WorldMaterials, layout: FarmLayout): Built {
  const group = new THREE.Group();
  const [bx, bz] = layout.spots.basin;

  const basin = new THREE.Group();
  for (const z of [-1.3, 1.3]) basin.add(box(materials.concrete, 4.0, 0.76, 0.2, 0, 0.38, z));
  for (const x of [-1.9, 1.9]) basin.add(box(materials.concrete, 0.2, 0.76, 2.4, x, 0.38, 0));
  basin.add(box(materials.concrete, 3.6, 0.1, 2.4, 0, 0.05, 0));
  shadowed(basin);
  const surface = ground(materials.water, 3.6, 2.4, 0, 0.6, 0);
  surface.receiveShadow = false;
  basin.add(surface);

  // Inlet pipe with water falling into the basin.
  const pipe = cylinder(materials.steel, 0.05, 0.05, 1.5, 2.35, 1.0, -0.7, 10);
  pipe.rotation.z = Math.PI / 2;
  pipe.castShadow = true;
  basin.add(pipe);
  basin.add(cylinder(materials.steel, 0.05, 0.05, 1.0, 3.1, 0.5, -0.7, 10));
  const stream = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.045, 0.42, 8),
    new THREE.MeshStandardMaterial({ color: "#d7eef2", transparent: true, opacity: 0.6, roughness: 0.08 }),
  );
  stream.position.set(1.6, 0.8, -0.7);
  basin.add(stream);
  basin.position.set(bx, 0, bz);
  group.add(basin);

  // Raised plastic tank, pump below.
  const tank = new THREE.Group();
  for (const [x, z] of [
    [-0.85, -0.85],
    [0.85, -0.85],
    [-0.85, 0.85],
    [0.85, 0.85],
  ] as const) {
    tank.add(cylinder(materials.steel, 0.05, 0.05, 1.7, x, 0.85, z, 6));
  }
  tank.add(box(materials.steel, 2.0, 0.08, 2.0, 0, 1.72, 0));
  tank.add(cylinder(materials.tank, 0.95, 0.98, 1.7, 0, 2.62, 0, 28));
  tank.add(cylinder(materials.tank, 0.3, 0.92, 0.2, 0, 3.57, 0, 28));
  for (let rib = 0; rib < 5; rib += 1) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.975, 0.028, 6, 32), materials.tank);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.95 + rib * 0.33;
    tank.add(ring);
  }
  const pumpBody = new THREE.MeshStandardMaterial({ color: "#2c5f8d", roughness: 0.5, metalness: 0.5 });
  tank.add(box(pumpBody, 0.55, 0.38, 0.36, 0, 0.3, 0));
  tank.add(cylinder(pumpBody, 0.13, 0.13, 0.3, 0.38, 0.32, 0, 12));
  tank.position.set(bx + 3.4, 0, bz - 2.6);
  shadowed(tank);
  group.add(tank);

  return { group, lanterns: [] };
}

/** Narrow concrete channels along the rows, with a plank bridge over the path. */
export function buildChannels(materials: WorldMaterials, layout: FarmLayout): THREE.Group {
  const group = new THREE.Group();
  const curbs: THREE.Mesh[] = [];
  const waters: THREE.Mesh[] = [];

  const runX = (z: number, fromX: number, toX: number) => {
    const length = toX - fromX;
    const mid = (fromX + toX) / 2;
    curbs.push(box(materials.concrete, length, 0.17, 0.09, mid, 0.085, z - 0.2));
    curbs.push(box(materials.concrete, length, 0.17, 0.09, mid, 0.085, z + 0.2));
    waters.push(ground(materials.water, length, 0.31, mid, 0.11, z));
  };
  const runZ = (x: number, fromZ: number, toZ: number) => {
    const length = toZ - fromZ;
    const mid = (fromZ + toZ) / 2;
    curbs.push(box(materials.concrete, 0.09, 0.17, length, x - 0.2, 0.085, mid));
    curbs.push(box(materials.concrete, 0.09, 0.17, length, x + 0.2, 0.085, mid));
    waters.push(ground(materials.water, 0.31, length, x, 0.11, mid));
  };

  const [bx, bz] = layout.spots.basin;
  // Feeder from the basin's west wall to the line at x = 9, then along it.
  runX(bz - 1.0, 9.2, bx - 2.0);
  runZ(9, -21.5, 2.5);

  const rows: Array<{ z: number; from: number; to: number }> = [
    { z: -21.5, from: -18, to: 34 },
    { z: -13.5, from: -34, to: 34 },
    { z: -5.5, from: -34, to: 34 },
    { z: 2.5, from: -34, to: 34 },
  ];
  for (const row of rows) {
    // Leave a gap where the spine path crosses, bridged by planks.
    runX(row.z, row.from, -1.35);
    runX(row.z, 1.35, row.to);
    const culvert = ground(materials.water, 2.7, 0.31, 0, 0.11, row.z);
    waters.push(culvert);
    const plank = box(materials.wood, 2.5, 0.06, 0.95, 0, 0.2, row.z);
    plank.castShadow = true;
    plank.receiveShadow = true;
    group.add(plank);
  }

  // A short spur from the channel into the basin of each palm beside it.
  for (const palm of layout.palms) {
    const row = rows.find(
      (candidate) => Math.abs(palm.z - 1.5 - candidate.z) < 1.2 && palm.x > candidate.from && palm.x < candidate.to,
    );
    if (!row) continue;
    const length = Math.abs(palm.z - row.z) - 0.2;
    if (length > 0.2) waters.push(ground(materials.water, 0.22, length, palm.x, 0.105, (palm.z + row.z) / 2));
  }

  const curbMesh = mergeMeshes(curbs, materials.concrete);
  curbMesh.castShadow = true;
  curbMesh.receiveShadow = true;
  group.add(curbMesh);
  const waterMesh = mergeMeshes(waters, materials.water);
  group.add(waterMesh);
  return group;
}

/** A ring of banked earth and damp soil around every trunk. */
export function buildPalmBasins(materials: WorldMaterials, layout: FarmLayout): THREE.Group {
  const group = new THREE.Group();
  const ringGeometry = new THREE.TorusGeometry(1.22, 0.12, 6, 30);
  ringGeometry.rotateX(Math.PI / 2);
  ringGeometry.scale(1, 0.55, 1);
  const discGeometry = new THREE.CircleGeometry(1.2, 30);
  discGeometry.rotateX(-Math.PI / 2);

  const rings = new THREE.InstancedMesh(ringGeometry, materials.berm, layout.palms.length);
  const discs = new THREE.InstancedMesh(discGeometry, materials.dampSoil, layout.palms.length);
  const matrix = new THREE.Matrix4();
  layout.palms.forEach((palm, index) => {
    rings.setMatrixAt(index, matrix.makeTranslation(palm.x, 0.04, palm.z));
    discs.setMatrixAt(index, matrix.makeTranslation(palm.x, 0.03, palm.z));
  });
  rings.instanceMatrix.needsUpdate = true;
  discs.instanceMatrix.needsUpdate = true;
  rings.receiveShadow = true;
  discs.receiveShadow = true;
  group.add(rings, discs);
  return group;
}

/* -------------------------------------------------------------------------- */
/* Drying mats and the sorting table                                           */
/* -------------------------------------------------------------------------- */

export function buildMats(materials: WorldMaterials, layout: FarmLayout): Built {
  const group = new THREE.Group();
  const [cx, cz] = layout.spots.mats;
  const rng = mulberry32(layout.seed + 41);
  const dates: DatePlacement[] = [];

  const mats: Array<{ x: number; z: number; yaw: number }> = [
    { x: -1.9, z: 0.6, yaw: 0.06 },
    { x: 1.8, z: 0.9, yaw: -0.09 },
  ];
  for (const mat of mats) {
    const sheet = ground(materials.wovenMat, 3.2, 2.2, mat.x, 0.03, mat.z);
    sheet.rotation.y = mat.yaw;
    sheet.receiveShadow = true;
    group.add(sheet);
    for (let date = 0; date < 330; date += 1) {
      const lx = range(rng, -1.45, 1.45);
      const lz = range(rng, -0.95, 0.95);
      const cos = Math.cos(mat.yaw);
      const sin = Math.sin(mat.yaw);
      dates.push({ x: mat.x + lx * cos + lz * sin, y: 0.055, z: mat.z - lx * sin + lz * cos });
    }
  }

  // Shade cloth sagging between four poles, over the sorting table.
  const shade = new THREE.Group();
  for (const [x, z] of [
    [-1.7, -1.2],
    [1.7, -1.2],
    [-1.7, 1.2],
    [1.7, 1.2],
  ] as const) {
    shade.add(cylinder(materials.darkWood, 0.045, 0.06, 2.4, x, 1.2, z, 7));
  }
  const cloth = new THREE.PlaneGeometry(3.6, 2.6, 14, 10);
  cloth.rotateX(-Math.PI / 2);
  const clothPosition = cloth.attributes.position as THREE.BufferAttribute;
  for (let index = 0; index < clothPosition.count; index += 1) {
    const x = clothPosition.getX(index) / 1.8;
    const z = clothPosition.getZ(index) / 1.3;
    clothPosition.setY(index, -0.28 * (1 - x * x) * (1 - z * z));
  }
  cloth.computeVertexNormals();
  const canopy = new THREE.Mesh(cloth, materials.cloth);
  canopy.position.y = 2.38;
  shade.add(canopy);

  shade.add(box(materials.wood, 2.4, 0.06, 1.0, 0, 0.86, 0));
  for (const [x, z] of [
    [-1.1, -0.4],
    [1.1, -0.4],
    [-1.1, 0.4],
    [1.1, 0.4],
  ] as const) {
    shade.add(box(materials.darkWood, 0.07, 0.84, 0.07, x, 0.42, z));
  }
  const sortTray = cylinder(materials.wovenMat, 0.42, 0.42, 0.02, -0.5, 0.9, 0, 24);
  shade.add(sortTray);
  for (let carton = 0; carton < 2; carton += 1) {
    const cartonBox = box(materials.carton, 0.42, 0.26, 0.3, 0.55 + carton * 0.06, 1.02 + carton * 0.26, 0.05 * carton);
    cartonBox.rotation.y = carton * 0.2;
    shade.add(cartonBox);
  }
  shade.position.set(0, 0, -2.9);
  group.add(shade);
  for (let date = 0; date < 70; date += 1) {
    const radius = Math.sqrt(rng()) * 0.36;
    const a = rng() * Math.PI * 2;
    dates.push({ x: -0.5 + Math.cos(a) * radius, y: 0.925, z: -2.9 + Math.sin(a) * radius });
  }

  // Cartons stacked for the courier.
  for (let level = 0; level < 3; level += 1) {
    for (let col = 0; col < 3 - level; col += 1) {
      const carton = box(materials.carton, 0.42, 0.26, 0.3, 3.9 + col * 0.44 + level * 0.22, 0.13 + level * 0.26, -2.4 + range(rng, -0.03, 0.03));
      carton.rotation.y = range(rng, -0.08, 0.08);
      group.add(carton);
    }
  }

  // Two woven baskets heaped with dates.
  for (const [x, z] of [
    [-3.9, -1.9],
    [-3.3, -2.5],
  ] as const) {
    const basket = lathe(materials.woven, [
      [0.0, 0.0],
      [0.2, 0.0],
      [0.31, 0.34],
      [0.29, 0.34],
      [0.19, 0.025],
      [0.0, 0.025],
    ], 18);
    basket.position.set(x, 0.02, z);
    group.add(basket);
    for (let date = 0; date < 46; date += 1) {
      const radius = Math.sqrt(rng()) * 0.26;
      const a = rng() * Math.PI * 2;
      dates.push({ x: x + Math.cos(a) * radius, y: 0.3 + (1 - radius / 0.26) * 0.1 + rng() * 0.02, z: z + Math.sin(a) * radius, lying: false });
    }
  }

  group.add(looseDates(materials, dates, layout.seed + 5));
  group.position.set(cx, 0, cz);
  shadowed(group);
  return { group, lanterns: [] };
}

/* -------------------------------------------------------------------------- */
/* The stall by the gate                                                       */
/* -------------------------------------------------------------------------- */

export type StallOptions = {
  nameAr: string;
  nameEn: string;
  /** QR matrix for the farm's link, so the code in the scene really scans. */
  qr?: boolean[][];
  qrCaption?: string;
};

export function buildStall(materials: WorldMaterials, layout: FarmLayout, options: StallOptions): Built {
  const group = new THREE.Group();
  const [cx, cz] = layout.spots.stall;
  const rng = mulberry32(layout.seed + 77);
  const dates: DatePlacement[] = [];

  group.add(box(materials.wood, 2.9, 0.06, 1.05, 0, 0.92, 0));
  for (const [x, z] of [
    [-1.35, -0.45],
    [1.35, -0.45],
    [-1.35, 0.45],
    [1.35, 0.45],
  ] as const) {
    group.add(box(materials.darkWood, 0.08, 0.9, 0.08, x, 0.45, z));
  }
  const skirt = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 0.78), materials.sadu);
  skirt.position.set(0, 0.52, 0.53);
  group.add(skirt);

  // Open boxes of dates, tilted toward the customer.
  const kraft = new THREE.MeshStandardMaterial({ color: "#b98f5b", roughness: 0.92 });
  for (let index = 0; index < 5; index += 1) {
    const x = -1.12 + index * 0.56;
    const crate = new THREE.Group();
    crate.add(box(kraft, 0.46, 0.03, 0.32, 0, 0, 0));
    crate.add(box(kraft, 0.46, 0.09, 0.02, 0, 0.045, -0.16));
    crate.add(box(kraft, 0.46, 0.09, 0.02, 0, 0.045, 0.16));
    crate.add(box(kraft, 0.02, 0.09, 0.32, -0.23, 0.045, 0));
    crate.add(box(kraft, 0.02, 0.09, 0.32, 0.23, 0.045, 0));
    crate.position.set(x, 1.0, 0.1);
    crate.rotation.x = 0.22;
    group.add(crate);
    for (let row = 0; row < 5; row += 1) {
      for (let col = 0; col < 8; col += 1) {
        const lx = -0.19 + col * 0.054;
        const lz = -0.12 + row * 0.06;
        dates.push({
          x: x + lx + range(rng, -0.006, 0.006),
          y: 1.0 + 0.04 - lz * Math.sin(0.22) + 0.012,
          z: 0.1 + lz * Math.cos(0.22),
        });
      }
    }
  }

  // Jars of date syrup.
  const syrup = new THREE.MeshStandardMaterial({ color: "#2e1508", roughness: 0.12, metalness: 0.1 });
  for (let jar = 0; jar < 4; jar += 1) {
    group.add(cylinder(syrup, 0.05, 0.05, 0.17, -1.2 + jar * 0.13, 1.035, -0.33, 12));
    group.add(cylinder(materials.brass, 0.045, 0.045, 0.025, -1.2 + jar * 0.13, 1.133, -0.33, 12));
  }

  // The painted board with the farm's name.
  const sign = signTexture(options.nameAr, options.nameEn);
  const signFace = new THREE.MeshStandardMaterial({ map: sign, roughness: 0.7 });
  for (const x of [-1.55, 1.55]) group.add(cylinder(materials.darkWood, 0.06, 0.075, 2.95, x, 1.475, -0.5, 8));
  group.add(
    box([materials.darkWood, materials.darkWood, materials.darkWood, materials.darkWood, signFace, materials.darkWood], 3.0, 0.92, 0.06, 0, 2.38, -0.5),
  );

  // A small thatched awning.
  const awning = box(materials.thatch, 3.4, 0.09, 1.9, 0, 2.98, 0.2);
  awning.rotation.x = 0.16;
  group.add(awning);
  for (const x of [-1.55, 1.55]) group.add(cylinder(materials.darkWood, 0.05, 0.06, 2.75, x, 1.375, 0.95, 8));
  group.add(fringe(materials.fringe, new THREE.Vector3(-1.7, 2.84, 1.14), new THREE.Vector3(1.7, 2.84, 1.14), 0.42, 0.3, 5));

  // The QR placard on the table.
  if (options.qr) {
    const placard = new THREE.Group();
    const face = new THREE.MeshStandardMaterial({ map: qrTexture(options.qr, options.qrCaption ?? ""), roughness: 0.6 });
    placard.add(box(materials.darkWood, 0.3, 0.02, 0.12, 0, 0.01, 0));
    const card = box([materials.cloth, materials.cloth, materials.cloth, materials.cloth, face, materials.cloth], 0.27, 0.32, 0.012, 0, 0.18, 0);
    card.rotation.x = -0.22;
    placard.add(card);
    placard.position.set(1.18, 0.95, 0.3);
    placard.rotation.y = -0.2;
    group.add(placard);
  }

  // Cartons waiting beside the table.
  for (let level = 0; level < 2; level += 1) {
    for (let col = 0; col < 2; col += 1) {
      group.add(box(materials.carton, 0.42, 0.26, 0.3, 1.95 + col * 0.44, 0.13 + level * 0.26, 0.1 + level * 0.03));
    }
  }

  group.add(lantern(materials, -1.2, 2.5, 0.75, 0.3));
  group.add(looseDates(materials, dates, layout.seed + 9));

  // Face the visitor standing at the stall station.
  const stand = layout.stations.stall.stand;
  group.position.set(cx, 0, cz);
  group.rotation.y = Math.atan2(stand[0] - cx, stand[1] - cz);
  shadowed(group);
  group.updateMatrixWorld(true);
  const lamp = new THREE.Vector3(-1.2, 2.4, 0.75).applyMatrix4(group.matrixWorld);
  return { group, lanterns: [lamp] };
}

/* -------------------------------------------------------------------------- */
/* Fence, gate and the worn path                                               */
/* -------------------------------------------------------------------------- */

export function buildFence(materials: WorldMaterials, layout: FarmLayout): Built {
  const group = new THREE.Group();
  const rng = mulberry32(layout.seed + 3);
  const halfX = 40;
  const halfZ = 32;
  const step = 4;

  type Segment = { x: number; z: number; yaw: number };
  const panels: Segment[] = [];
  const posts: Array<[number, number]> = [];
  for (let x = -halfX; x < halfX; x += step) {
    const mid = x + step / 2;
    panels.push({ x: mid, z: -halfZ, yaw: 0 });
    if (Math.abs(mid) > 3.1) panels.push({ x: mid, z: halfZ, yaw: 0 });
    posts.push([x, -halfZ]);
    if (Math.abs(x) > 2.9) posts.push([x, halfZ]);
  }
  for (let z = -halfZ; z < halfZ; z += step) {
    const mid = z + step / 2;
    panels.push({ x: -halfX, z: mid, yaw: Math.PI / 2 });
    panels.push({ x: halfX, z: mid, yaw: Math.PI / 2 });
    posts.push([-halfX, z], [halfX, z]);
  }
  posts.push([halfX, halfZ], [halfX, -halfZ]);

  const panelMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(step, 1.35), materials.woven, panels.length);
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const scale = new THREE.Vector3();
  const position = new THREE.Vector3();
  panels.forEach((panel, index) => {
    const tall = range(rng, 0.9, 1.1);
    quaternion.setFromAxisAngle(up, panel.yaw);
    position.set(panel.x, 0.68 * tall, panel.z);
    scale.set(1, tall, 1);
    panelMesh.setMatrixAt(index, matrix.compose(position, quaternion, scale));
  });
  panelMesh.instanceMatrix.needsUpdate = true;
  panelMesh.castShadow = true;
  panelMesh.receiveShadow = true;
  group.add(panelMesh);

  const postMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.075, 1.62, 7), materials.darkWood, posts.length);
  posts.forEach(([x, z], index) => {
    postMesh.setMatrixAt(index, matrix.makeTranslation(x, 0.81, z));
  });
  postMesh.instanceMatrix.needsUpdate = true;
  postMesh.castShadow = true;
  group.add(postMesh);

  // The gate: two palm-trunk posts and a beam.
  const gate = new THREE.Group();
  for (const x of [-3, 3]) gate.add(cylinder(materials.trunk, 0.17, 0.21, 3.4, x, 1.7, halfZ, 12));
  gate.add(box(materials.darkWood, 6.8, 0.18, 0.2, 0, 3.3, halfZ));
  gate.add(lantern(materials, -2.4, 2.75, halfZ, 0.4));
  shadowed(gate);
  group.add(gate);

  // The worn path down the middle of the grove, soft at the edges.
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 4;
  const context = canvas.getContext("2d")!;
  const gradient = context.createLinearGradient(0, 0, 64, 0);
  gradient.addColorStop(0, "#000");
  gradient.addColorStop(0.3, "#fff");
  gradient.addColorStop(0.7, "#fff");
  gradient.addColorStop(1, "#000");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 4);
  materials.path.alphaMap = new THREE.CanvasTexture(canvas);
  materials.path.needsUpdate = true;
  const path = ground(materials.path, 3.2, 62, 0, 0.012, 2);
  path.receiveShadow = true;
  group.add(path);

  return { group, lanterns: [new THREE.Vector3(-2.4, 2.7, halfZ)] };
}

/** A harvest ladder leaning on a palm by the grove station, with a basket at its foot. */
export function buildLadder(materials: WorldMaterials, layout: FarmLayout): THREE.Group {
  const group = new THREE.Group();
  const target = layout.palms.reduce((best, palm) =>
    Math.hypot(palm.x - 5, palm.z + 4) < Math.hypot(best.x - 5, best.z + 4) ? palm : best,
  );
  const lean = 0.36;
  const length = Math.min(4.9, (target.height - 0.35) / Math.cos(lean));
  const ladder = new THREE.Group();
  for (const x of [-0.22, 0.22]) ladder.add(box(materials.wood, 0.05, length, 0.07, x, length / 2, 0));
  const rungs = Math.floor((length - 0.5) / 0.42);
  for (let rung = 0; rung < rungs; rung += 1) ladder.add(box(materials.darkWood, 0.48, 0.035, 0.05, 0, 0.35 + rung * 0.42, 0));
  // Foot of the ladder toward the path, top resting on the trunk.
  const reach = length * Math.sin(lean) + 0.22;
  const footX = target.x - reach * 0.85;
  const footZ = target.z + reach * 0.53;
  ladder.position.set(footX, 0, footZ);
  ladder.rotation.order = "YXZ";
  ladder.rotation.y = Math.atan2(target.x - footX, target.z - footZ);
  ladder.rotation.x = lean;
  group.add(ladder);

  const basket = lathe(materials.woven, [
    [0.0, 0.0],
    [0.2, 0.0],
    [0.3, 0.32],
    [0.28, 0.32],
    [0.19, 0.025],
    [0.0, 0.025],
  ], 18);
  basket.position.set(footX - 0.6, 0.02, footZ + 0.5);
  group.add(basket);
  shadowed(group);
  return group;
}
