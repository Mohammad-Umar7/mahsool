import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** Small helpers for building props out of primitives. */

export function shadowed<T extends THREE.Object3D>(object: T, cast = true, receive = true): T {
  object.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
  return object;
}

export function box(
  material: THREE.Material | THREE.Material[],
  width: number,
  height: number,
  depth: number,
  x = 0,
  y = 0,
  z = 0,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
  mesh.position.set(x, y, z);
  return mesh;
}

export function roundedBox(
  material: THREE.Material,
  width: number,
  height: number,
  depth: number,
  x = 0,
  y = 0,
  z = 0,
  radius = 0.06,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(width, height, depth, 3, radius), material);
  mesh.position.set(x, y, z);
  return mesh;
}

export function cylinder(
  material: THREE.Material,
  radiusTop: number,
  radiusBottom: number,
  height: number,
  x = 0,
  y = 0,
  z = 0,
  radial = 12,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, radial), material);
  mesh.position.set(x, y, z);
  return mesh;
}

/** A flat rectangle lying on the ground, facing up. */
export function ground(material: THREE.Material, width: number, depth: number, x = 0, y = 0.02, z = 0): THREE.Mesh {
  const geometry = new THREE.PlaneGeometry(width, depth);
  geometry.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  return mesh;
}

/** Spin a profile of [radius, height] points around the vertical axis. */
export function lathe(material: THREE.Material, profile: Array<[number, number]>, segments = 20): THREE.Mesh {
  const points = profile.map(([radius, height]) => new THREE.Vector2(radius, height));
  return new THREE.Mesh(new THREE.LatheGeometry(points, segments), material);
}

/**
 * A row of dry frond tips hanging from an edge, merged into one mesh.
 * `along` runs from `from` to `to`; each strip hangs down by `drop`.
 */
export function fringe(
  material: THREE.Material,
  from: THREE.Vector3,
  to: THREE.Vector3,
  drop: number,
  spacing = 0.32,
  seed = 1,
): THREE.Mesh {
  const length = from.distanceTo(to);
  const count = Math.max(2, Math.round(length / spacing));
  const direction = to.clone().sub(from).normalize();
  const yaw = Math.atan2(-direction.z, direction.x);
  const parts: THREE.BufferGeometry[] = [];
  let state = seed * 9301 + 49297;
  const random = () => {
    state = (state * 233280 + 49297) % 2147483647;
    return (state % 10000) / 10000;
  };
  for (let index = 0; index <= count; index += 1) {
    const t = index / count;
    const strip = new THREE.PlaneGeometry(0.42 + random() * 0.2, drop * (0.75 + random() * 0.5));
    // The texture's tip must point down.
    strip.rotateZ(Math.PI);
    strip.translate(0, -(drop * 0.45), 0);
    strip.rotateX((random() - 0.5) * 0.5);
    strip.rotateY(yaw + (random() - 0.5) * 0.6);
    const at = from.clone().lerp(to, t);
    strip.translate(at.x, at.y, at.z);
    parts.push(strip);
  }
  const merged = mergeGeometries(parts, false)!;
  for (const part of parts) part.dispose();
  return new THREE.Mesh(merged, material);
}

/** Merge static meshes that share one material into a single draw call. */
export function mergeMeshes(meshes: THREE.Mesh[], material: THREE.Material): THREE.Mesh {
  const parts = meshes.map((mesh) => {
    mesh.updateMatrix();
    const geometry = mesh.geometry.clone();
    geometry.applyMatrix4(mesh.matrix);
    return geometry;
  });
  const merged = mergeGeometries(parts, false)!;
  for (const part of parts) part.dispose();
  for (const mesh of meshes) mesh.geometry.dispose();
  return new THREE.Mesh(merged, material);
}

export { mergeGeometries };
