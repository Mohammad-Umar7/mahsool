import * as THREE from "three";

/**
 * The sky, the light and the haze at any hour, from first light (0) through
 * midday and golden hour to night (1). Each key is a mood; the scene blends
 * between the two nearest ones.
 */
export type Atmosphere = {
  sunDir: THREE.Vector3;
  sunColor: THREE.Color;
  sunIntensity: number;
  /** Brightness of the sun's disc in the sky (0 at night, when it is the moon). */
  disc: number;
  skyTop: THREE.Color;
  skyHorizon: THREE.Color;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  fogColor: THREE.Color;
  fogDensity: number;
  exposure: number;
  stars: number;
  lantern: number;
};

type Key = {
  at: number;
  elevation: number; // degrees above the horizon
  azimuth: number; // degrees, 0 = east (+x), 90 = north (-z)
  sunColor: string;
  sunIntensity: number;
  disc: number;
  skyTop: string;
  skyHorizon: string;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  fogColor: string;
  fogDensity: number;
  exposure: number;
  stars: number;
  lantern: number;
};

const KEYS: Key[] = [
  {
    at: 0,
    elevation: 5,
    azimuth: 20,
    sunColor: "#ffc39a",
    sunIntensity: 2.6,
    disc: 1,
    skyTop: "#3a5890",
    skyHorizon: "#f3b9a2",
    hemiSky: "#c5cfee",
    hemiGround: "#a88468",
    hemiIntensity: 0.95,
    fogColor: "#ecc6b4",
    fogDensity: 0.0032,
    exposure: 1.25,
    stars: 0.15,
    lantern: 0.3,
  },
  {
    at: 0.18,
    elevation: 28,
    azimuth: 10,
    sunColor: "#fff0d8",
    sunIntensity: 2.7,
    disc: 1,
    skyTop: "#3d7ccc",
    skyHorizon: "#cfe0ee",
    hemiSky: "#d5e3fb",
    hemiGround: "#c2a078",
    hemiIntensity: 0.75,
    fogColor: "#dde3e4",
    fogDensity: 0.0021,
    exposure: 0.98,
    stars: 0,
    lantern: 0,
  },
  {
    at: 0.42,
    elevation: 64,
    azimuth: -60,
    sunColor: "#fff7ea",
    sunIntensity: 3.2,
    disc: 1,
    skyTop: "#2f76cf",
    skyHorizon: "#d9e5ec",
    hemiSky: "#dbe8ff",
    hemiGround: "#caa87c",
    hemiIntensity: 0.9,
    fogColor: "#e6e1d4",
    fogDensity: 0.0023,
    exposure: 0.94,
    stars: 0,
    lantern: 0,
  },
  {
    at: 0.74,
    elevation: 13,
    azimuth: 130,
    sunColor: "#ffb46a",
    sunIntensity: 3.6,
    disc: 1,
    skyTop: "#3b4d8f",
    skyHorizon: "#f8b26a",
    hemiSky: "#cdbfe0",
    hemiGround: "#c08350",
    hemiIntensity: 0.95,
    fogColor: "#f0b580",
    fogDensity: 0.003,
    exposure: 1.28,
    stars: 0,
    lantern: 0.15,
  },
  {
    at: 0.87,
    elevation: -2,
    azimuth: 138,
    sunColor: "#ff7a3d",
    sunIntensity: 0.3,
    disc: 0.3,
    skyTop: "#1b2250",
    skyHorizon: "#c65f40",
    hemiSky: "#6d74ab",
    hemiGround: "#573829",
    hemiIntensity: 0.45,
    fogColor: "#8d594e",
    fogDensity: 0.0044,
    exposure: 1.02,
    stars: 0.4,
    lantern: 0.85,
  },
  {
    at: 1,
    elevation: 44,
    azimuth: -50,
    sunColor: "#a9c0ff",
    sunIntensity: 0.62,
    disc: 0,
    skyTop: "#050919",
    skyHorizon: "#17213d",
    hemiSky: "#27355f",
    hemiGround: "#15110f",
    hemiIntensity: 0.42,
    fogColor: "#0f172e",
    fogDensity: 0.0038,
    exposure: 1.04,
    stars: 1,
    lantern: 1,
  },
];

function direction(elevationDeg: number, azimuthDeg: number, target: THREE.Vector3): THREE.Vector3 {
  const elevation = THREE.MathUtils.degToRad(elevationDeg);
  const azimuth = THREE.MathUtils.degToRad(azimuthDeg);
  return target.set(
    Math.cos(elevation) * Math.cos(azimuth),
    Math.sin(elevation),
    -Math.cos(elevation) * Math.sin(azimuth),
  );
}

export function createAtmosphere(): Atmosphere {
  return {
    sunDir: new THREE.Vector3(0, 1, 0),
    sunColor: new THREE.Color(),
    sunIntensity: 1,
    disc: 1,
    skyTop: new THREE.Color(),
    skyHorizon: new THREE.Color(),
    hemiSky: new THREE.Color(),
    hemiGround: new THREE.Color(),
    hemiIntensity: 1,
    fogColor: new THREE.Color(),
    fogDensity: 0.003,
    exposure: 1,
    stars: 0,
    lantern: 0,
  };
}

const a = new THREE.Color();
const b = new THREE.Color();
const da = new THREE.Vector3();
const db = new THREE.Vector3();

function mixColor(target: THREE.Color, from: string, to: string, t: number): void {
  target.copy(a.set(from)).lerp(b.set(to), t);
}

/** Fill `out` with the atmosphere at time `t` in [0, 1]. Allocates nothing. */
export function sampleAtmosphere(t: number, out: Atmosphere): Atmosphere {
  const time = Math.min(1, Math.max(0, t));
  let index = 0;
  while (index < KEYS.length - 2 && time > KEYS[index + 1]!.at) index += 1;
  const from = KEYS[index]!;
  const to = KEYS[index + 1]!;
  const span = to.at - from.at;
  const raw = span <= 0 ? 0 : (time - from.at) / span;
  const k = raw * raw * (3 - 2 * raw);
  const mix = (x: number, y: number) => x + (y - x) * k;

  direction(from.elevation, from.azimuth, da);
  direction(to.elevation, to.azimuth, db);
  out.sunDir.copy(da).lerp(db, k).normalize();
  // The light itself never comes from below the ground.
  if (out.sunDir.y < 0.03) out.sunDir.setY(0.03).normalize();

  mixColor(out.sunColor, from.sunColor, to.sunColor, k);
  mixColor(out.skyTop, from.skyTop, to.skyTop, k);
  mixColor(out.skyHorizon, from.skyHorizon, to.skyHorizon, k);
  mixColor(out.hemiSky, from.hemiSky, to.hemiSky, k);
  mixColor(out.hemiGround, from.hemiGround, to.hemiGround, k);
  mixColor(out.fogColor, from.fogColor, to.fogColor, k);
  out.sunIntensity = mix(from.sunIntensity, to.sunIntensity);
  out.disc = mix(from.disc, to.disc);
  out.hemiIntensity = mix(from.hemiIntensity, to.hemiIntensity);
  out.fogDensity = mix(from.fogDensity, to.fogDensity);
  out.exposure = mix(from.exposure, to.exposure);
  out.stars = mix(from.stars, to.stars);
  out.lantern = mix(from.lantern, to.lantern);
  return out;
}

export const TIME_PRESETS = { dawn: 0.02, day: 0.42, golden: 0.74, night: 1 } as const;
export type TimePreset = keyof typeof TIME_PRESETS;
