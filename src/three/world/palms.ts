import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { FarmLayout } from "../lib/layout";
import { buildBunches, buildCrownGeometry, buildTrunkGeometry, fruitColor, trunkTopOffset } from "../lib/palm";
import { mulberry32, range } from "../lib/random";
import type { WorldMaterials } from "./materials";

/** A bunch of dates on a palm that the visitor can pick. */
export type Bunch = {
  key: string;
  palmId: number;
  variety: string;
  center: THREE.Vector3;
  radius: number;
  picked: boolean;
};

type BunchInternal = Bunch & { start: number; count: number; shown: number };

export type Palms = {
  group: THREE.Group;
  bunches: Bunch[];
  /** Take a bunch off its palm. Returns false when it is already gone. */
  pick(key: string): boolean;
  /** The fine strands are unlit lines, so they are dimmed by hand as the light goes. */
  setLight(colour: THREE.Color, level: number): void;
  update(dt: number): void;
  dispose(): void;
};

const RIPE = new THREE.Color("#5c2c14");

export function createPalms(
  materials: WorldMaterials,
  layout: FarmLayout,
  options: { datesPerBunch: number },
): Palms {
  const group = new THREE.Group();
  const disposables: THREE.BufferGeometry[] = [];
  const palms = layout.palms;

  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3();

  /* Trunks ---------------------------------------------------------------- */
  const trunkGeometry = buildTrunkGeometry();
  disposables.push(trunkGeometry);
  const trunks = new THREE.InstancedMesh(trunkGeometry, materials.trunk, palms.length);
  palms.forEach((palm, index) => {
    quaternion.setFromAxisAngle(up, palm.yaw);
    position.set(palm.x, -0.06, palm.z);
    scale.set(palm.girth, palm.height + 0.06, palm.girth);
    trunks.setMatrixAt(index, matrix.compose(position, quaternion, scale));
  });
  trunks.instanceMatrix.needsUpdate = true;
  trunks.castShadow = true;
  trunks.receiveShadow = true;
  group.add(trunks);

  /** Where the crown sits: the top of the leaning trunk. */
  const tops = palms.map((palm) => {
    const lean = trunkTopOffset(palm.girth);
    return new THREE.Vector3(
      palm.x + lean * Math.cos(palm.yaw),
      palm.height,
      palm.z - lean * Math.sin(palm.yaw),
    );
  });

  /* Crowns ---------------------------------------------------------------- */
  for (let variant = 0; variant < 3; variant += 1) {
    const members = palms.filter((palm) => palm.variant === variant);
    if (members.length === 0) continue;
    const geometry = buildCrownGeometry(variant + 1);
    disposables.push(geometry);
    const crowns = new THREE.InstancedMesh(geometry, materials.crown, members.length);
    members.forEach((palm, index) => {
      const top = tops[palm.id]!;
      quaternion.setFromAxisAngle(up, palm.yaw * 1.7 + variant);
      position.set(top.x, top.y - 0.22, top.z);
      scale.setScalar(palm.crown);
      crowns.setMatrixAt(index, matrix.compose(position, quaternion, scale));
    });
    crowns.instanceMatrix.needsUpdate = true;
    crowns.castShadow = true;
    crowns.receiveShadow = true;
    crowns.customDepthMaterial = materials.crownDepth;
    // Fronds reach far beyond the instance origin; never cull the whole grove.
    crowns.frustumCulled = false;
    group.add(crowns);
  }

  /* Offshoots: the pups that grow at the foot of a mature palm ------------- */
  const pupRng = mulberry32(layout.seed + 211);
  const pups = palms.filter(() => pupRng() < 0.3);
  if (pups.length > 0) {
    const geometry = buildCrownGeometry(7);
    disposables.push(geometry);
    const mesh = new THREE.InstancedMesh(geometry, materials.crown, pups.length);
    pups.forEach((palm, index) => {
      const angle = pupRng() * Math.PI * 2;
      quaternion.setFromAxisAngle(up, pupRng() * Math.PI * 2);
      position.set(palm.x + Math.cos(angle) * 0.75, 0.05, palm.z + Math.sin(angle) * 0.75);
      scale.setScalar(range(pupRng, 0.2, 0.34));
      mesh.setMatrixAt(index, matrix.compose(position, quaternion, scale));
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.customDepthMaterial = materials.crownDepth;
    mesh.frustumCulled = false;
    group.add(mesh);
  }

  /* Fruit ----------------------------------------------------------------- */
  const fruiting = palms.filter((palm) => palm.variety !== null);
  const bunches: BunchInternal[] = [];
  const stalkParts: THREE.BufferGeometry[] = [];
  const strandBase = new THREE.Color("#d59a3a");
  let strandMaterial: THREE.LineBasicMaterial | null = null;
  const strandPoints: number[] = [];

  type DateInstance = { position: THREE.Vector3; quaternion: THREE.Quaternion; scale: number; colour: THREE.Color };
  const dates: DateInstance[] = [];
  const euler = new THREE.Euler();

  for (const palm of fruiting) {
    const rng = mulberry32(layout.seed * 31 + palm.id * 977 + 3);
    const top = tops[palm.id]!;
    const base = fruitColor(palm.variety);
    const specs = buildBunches(rng, 4 + Math.floor(rng() * 2), options.datesPerBunch);

    specs.forEach((spec, bunchIndex) => {
      const start = dates.length;
      for (const date of spec.dates) {
        euler.copy(date.rotation);
        const ripeness = Math.pow(rng(), 2.2) * 0.75;
        dates.push({
          position: date.position.clone().add(top),
          quaternion: new THREE.Quaternion().setFromEuler(euler),
          scale: date.scale,
          colour: base.clone().lerp(RIPE, ripeness).multiplyScalar(range(rng, 0.85, 1.12)),
        });
      }
      const center = spec.center.clone().add(top);
      bunches.push({
        key: `${palm.id}-${bunchIndex}`,
        palmId: palm.id,
        variety: palm.variety!,
        center,
        radius: 0.52,
        picked: false,
        start,
        count: spec.dates.length,
        shown: 1,
      });

      // The stalk arches out from the crown, then the fruit hangs from it.
      const curve = new THREE.CatmullRomCurve3(spec.stalk.map((point) => point.clone().add(top)));
      stalkParts.push(new THREE.TubeGeometry(curve, 10, 0.024, 5, false));

      // Strands: the thin spikelets the dates sit on.
      const end = spec.stalk[spec.stalk.length - 1]!.clone().add(top);
      for (let strand = 0; strand < 14; strand += 1) {
        const angle = rng() * Math.PI * 2;
        const spread = range(rng, 0.08, 0.26);
        const drop = range(rng, 0.55, 0.98);
        const midX = end.x + Math.cos(angle) * spread * 0.8;
        const midZ = end.z + Math.sin(angle) * spread * 0.8;
        const tipX = end.x + Math.cos(angle) * spread;
        const tipZ = end.z + Math.sin(angle) * spread;
        strandPoints.push(end.x, end.y, end.z, midX, end.y - drop * 0.45, midZ);
        strandPoints.push(midX, end.y - drop * 0.45, midZ, tipX, end.y - drop, tipZ);
      }
    });
  }

  const dateGeometry = new THREE.SphereGeometry(0.03, 7, 5).scale(1, 1.55, 1);
  disposables.push(dateGeometry);
  const fruit = new THREE.InstancedMesh(dateGeometry, materials.fruit, Math.max(1, dates.length));
  fruit.count = dates.length;
  dates.forEach((date, index) => {
    scale.setScalar(date.scale);
    fruit.setMatrixAt(index, matrix.compose(date.position, date.quaternion, scale));
    fruit.setColorAt(index, date.colour);
  });
  fruit.instanceMatrix.needsUpdate = true;
  if (fruit.instanceColor) fruit.instanceColor.needsUpdate = true;
  fruit.castShadow = true;
  fruit.frustumCulled = false;
  group.add(fruit);

  if (stalkParts.length > 0) {
    const stalkGeometry = mergeGeometries(stalkParts, false)!;
    for (const part of stalkParts) part.dispose();
    disposables.push(stalkGeometry);
    const stalks = new THREE.Mesh(stalkGeometry, materials.stalk);
    stalks.castShadow = true;
    group.add(stalks);

    const strandGeometry = new THREE.BufferGeometry();
    strandGeometry.setAttribute("position", new THREE.Float32BufferAttribute(strandPoints, 3));
    disposables.push(strandGeometry);
    strandMaterial = new THREE.LineBasicMaterial({ color: strandBase, transparent: true, opacity: 0.85 });
    const strands = new THREE.LineSegments(strandGeometry, strandMaterial);
    strands.userData.material = strandMaterial;
    group.add(strands);
  }

  /* Picking --------------------------------------------------------------- */
  const animating = new Set<BunchInternal>();
  const pivot = new THREE.Vector3();

  const applyBunch = (bunch: BunchInternal) => {
    const shown = Math.max(0, bunch.shown);
    const eased = shown * shown;
    for (let index = bunch.start; index < bunch.start + bunch.count; index += 1) {
      const date = dates[index]!;
      // Shrink toward the bunch centre while it drops into the hand.
      pivot.copy(date.position).sub(bunch.center).multiplyScalar(eased).add(bunch.center);
      pivot.y -= (1 - eased) * 0.9;
      scale.setScalar(date.scale * eased);
      fruit.setMatrixAt(index, matrix.compose(pivot, date.quaternion, scale));
    }
    fruit.instanceMatrix.needsUpdate = true;
  };

  return {
    group,
    bunches,
    pick(key) {
      const bunch = bunches.find((candidate) => candidate.key === key);
      if (!bunch || bunch.picked) return false;
      bunch.picked = true;
      animating.add(bunch);
      return true;
    },
    setLight(colour, level) {
      strandMaterial?.color.copy(strandBase).multiply(colour).multiplyScalar(level);
    },
    update(dt) {
      for (const bunch of animating) {
        bunch.shown -= dt / 0.45;
        applyBunch(bunch);
        if (bunch.shown <= 0) animating.delete(bunch);
      }
    },
    dispose() {
      for (const geometry of disposables) geometry.dispose();
      group.traverse((child) => {
        const material = child.userData.material as THREE.Material | undefined;
        material?.dispose();
      });
    },
  };
}
