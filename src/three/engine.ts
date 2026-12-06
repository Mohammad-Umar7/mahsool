import * as THREE from "three";
import {
  buildLayout,
  EYE_HEIGHT,
  MAJLIS_SEAT,
  pointAlong,
  resolveCollisions,
  routeBetween,
  routeLength,
  SEATED_EYE_HEIGHT,
  STATION_ORDER,
  type FarmLayout,
  type StationKey,
} from "./lib/layout";
import { buildTerrainGeometry, groundHeight } from "./lib/terrain";
import { createAtmosphere, sampleAtmosphere } from "./world/atmosphere";
import { createLife, type Life } from "./world/life";
import { createMaterials, type WorldMaterials } from "./world/materials";
import { createPalms, type Palms } from "./world/palms";
import { createSky, type Sky } from "./world/sky";
import {
  buildAreesh,
  buildChannels,
  buildFence,
  buildHouse,
  buildLadder,
  buildMats,
  buildPalmBasins,
  buildStall,
  buildWaterWorks,
} from "./world/structures";

export type Quality = "high" | "low";
export type EngineMode = "aerial" | "walk";

export type EngineEvent =
  | { type: "ready" }
  | { type: "mode"; mode: EngineMode; moving: boolean }
  | { type: "station"; key: StationKey | null }
  | { type: "seated"; seated: boolean }
  | { type: "pick"; key: string; variety: string }
  | { type: "interacted" };

export type EngineOptions = {
  canvas: HTMLCanvasElement;
  seed: number;
  /** Varieties growing on this farm; the fruiting palms carry them in turn. */
  varieties: string[];
  nameAr: string;
  nameEn: string;
  qr?: boolean[][];
  qrCaption?: string;
  quality: Quality;
  /** Time of day, 0 (first light) to 1 (night). */
  time: number;
  reducedMotion: boolean;
  onEvent: (event: EngineEvent) => void;
};

/** What the sound needs to know each frame. */
export type SoundState = { night: number; water: number; speed: number; walking: boolean };

type Pose = { position: THREE.Vector3; look: THREE.Vector3; fov: number };
type Route = {
  points: Array<[number, number]>;
  length: number;
  travelled: number;
  speed: number;
  look: [number, number, number] | null;
  seat: boolean;
};

const AERIAL_FOV = 40;
const WALK_FOV = 66;
const WALK_SPEED = 3.3;
const TWO_PI = Math.PI * 2;

const shortest = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
const dampAngle = (current: number, target: number, rate: number, dt: number) =>
  current + shortest(target - current) * (1 - Math.exp(-rate * dt));
const damp = (current: number, target: number, rate: number, dt: number) =>
  current + (target - current) * (1 - Math.exp(-rate * dt));
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const easeIn = (t: number) => t * t * t;

/**
 * The farm you can walk through. One renderer, one scene, and a camera that is
 * either circling above the grove or standing in it at eye height.
 */
export class FarmEngine {
  readonly layout: FarmLayout;

  private readonly canvas: HTMLCanvasElement;
  private readonly options: EngineOptions;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(AERIAL_FOV, 1, 0.12, 2200);
  private readonly materials: WorldMaterials;
  private readonly sky: Sky;
  private readonly palms: Palms;
  private readonly life: Life;
  private readonly sun = new THREE.DirectionalLight("#ffffff", 3);
  private readonly hemisphere = new THREE.HemisphereLight("#ffffff", "#806040", 0.8);
  private readonly lamps: THREE.PointLight[] = [];
  private readonly atmosphere = createAtmosphere();
  private readonly fog = new THREE.FogExp2("#e6e1d4", 0.0025);
  private readonly marker: THREE.Mesh;
  private readonly hotspots: THREE.Sprite[] = [];
  private readonly disposables: Array<{ dispose(): void }> = [];
  private readonly resizeObserver: ResizeObserver;

  private mode: EngineMode = "aerial";
  private flight: { from: Pose; to: Pose; t: number; duration: number; rise: boolean; done: () => void } | null = null;
  private time: number;
  private timeTarget: number;
  private elapsed = 0;
  private last = 0;
  private frame = 0;
  private raf = 0;
  private running = false;
  private disposed = false;
  private shadowHalf = 0;

  // The walker.
  private x = 0;
  private z = 29.5;
  private yaw = 0;
  private pitch = 0.05;
  private eye = EYE_HEIGHT;
  private eyeTarget = EYE_HEIGHT;
  private stride = 0;
  private speed = 0;
  private route: Route | null = null;
  private gaze: { yaw: number; pitch: number } | null = null;
  private seated = false;
  private station: StationKey | null = null;
  private lastLook = -10;

  // Input.
  private readonly keys = new Set<string>();
  private pointer: { id: number; x: number; y: number; startX: number; startY: number; at: number; moved: boolean } | null =
    null;
  private interacted = false;

  // Frame pacing.
  private pixelRatio: number;
  private slowFrames = 0;
  private measured = 0;
  private measuredTime = 0;

  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly scratch = new THREE.Vector3();
  private readonly scratchB = new THREE.Vector3();

  constructor(options: EngineOptions) {
    this.options = options;
    this.canvas = options.canvas;
    this.time = options.time;
    this.timeTarget = options.time;

    const high = options.quality === "high";
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: "high-performance",
    });
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, high ? 1.75 : 1.25);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    // Neutral keeps the sand and sky the colours they were painted.
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene.fog = this.fog;
    this.camera.rotation.order = "YXZ";

    this.layout = buildLayout(options.seed, options.varieties);
    this.materials = createMaterials();

    /* Land ----------------------------------------------------------------- */
    const terrainGeometry = buildTerrainGeometry(options.seed, 1100, high ? 260 : 170);
    const terrain = new THREE.Mesh(terrainGeometry, this.materials.sand);
    terrain.receiveShadow = true;
    this.scene.add(terrain);
    this.disposables.push(terrainGeometry);

    /* Growing things ------------------------------------------------------- */
    this.palms = createPalms(this.materials, this.layout, { datesPerBunch: high ? 58 : 30 });
    this.scene.add(this.palms.group);
    this.scene.add(buildPalmBasins(this.materials, this.layout));
    this.scene.add(buildChannels(this.materials, this.layout));

    /* Built things --------------------------------------------------------- */
    const built = [
      buildAreesh(this.materials, this.layout),
      buildHouse(this.materials, this.layout),
      buildWaterWorks(this.materials, this.layout),
      buildMats(this.materials, this.layout),
      buildStall(this.materials, this.layout, {
        nameAr: options.nameAr,
        nameEn: options.nameEn,
        qr: options.qr,
        qrCaption: options.qrCaption,
      }),
      buildFence(this.materials, this.layout),
    ];
    for (const piece of built) {
      this.scene.add(piece.group);
      for (const at of piece.lanterns) {
        const lamp = new THREE.PointLight("#ffb055", 0, 15, 1.8);
        lamp.position.copy(at);
        this.lamps.push(lamp);
        this.scene.add(lamp);
      }
    }
    this.scene.add(buildLadder(this.materials, this.layout));

    /* Reflections for brass, steel and glass ------------------------------- */
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = new THREE.Scene();
    const envGeometry = new THREE.SphereGeometry(10, 24, 12);
    const envColours = new Float32Array(envGeometry.attributes.position!.count * 3);
    const envTop = new THREE.Color("#6f8fd0");
    const envHorizon = new THREE.Color("#ffd9a8");
    const envGround = new THREE.Color("#a8703f");
    const envMix = new THREE.Color();
    for (let index = 0; index < envGeometry.attributes.position!.count; index += 1) {
      const y = envGeometry.attributes.position!.getY(index) / 10;
      if (y >= 0) envMix.copy(envHorizon).lerp(envTop, Math.pow(y, 0.6));
      else envMix.copy(envHorizon).lerp(envGround, Math.min(1, -y * 4));
      envColours.set([envMix.r, envMix.g, envMix.b], index * 3);
    }
    envGeometry.setAttribute("color", new THREE.BufferAttribute(envColours, 3));
    const envMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide });
    envScene.add(new THREE.Mesh(envGeometry, envMaterial));
    const environment = pmrem.fromScene(envScene, 0.03).texture;
    for (const metal of [this.materials.brass, this.materials.steel, this.materials.glass, this.materials.porcelain]) {
      metal.envMap = environment;
      metal.envMapIntensity = 0.9;
    }
    pmrem.dispose();
    envGeometry.dispose();
    envMaterial.dispose();
    this.disposables.push(environment);

    /* Sky, light, life ----------------------------------------------------- */
    this.sky = createSky();
    this.scene.add(this.sky.mesh);
    this.life = createLife(options.seed, { motes: high ? 260 : 120 });
    this.scene.add(this.life.group);

    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(high ? 2048 : 1024, high ? 2048 : 1024);
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.05;
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 420;
    this.scene.add(this.sun, this.sun.target, this.hemisphere);

    /* Helpers -------------------------------------------------------------- */
    const ring = new THREE.RingGeometry(0.26, 0.36, 40);
    ring.rotateX(-Math.PI / 2);
    const ringMaterial = new THREE.MeshBasicMaterial({
      color: "#f2a72b",
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      fog: false,
    });
    this.marker = new THREE.Mesh(ring, ringMaterial);
    this.marker.visible = false;
    this.marker.renderOrder = 5;
    this.scene.add(this.marker);
    this.disposables.push(ring, ringMaterial);

    const hotspotTexture = drawHotspot();
    const hotspotMaterial = new THREE.SpriteMaterial({
      map: hotspotTexture,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      sizeAttenuation: false,
      fog: false,
    });
    this.disposables.push(hotspotTexture, hotspotMaterial);
    for (let index = 0; index < 5; index += 1) {
      const sprite = new THREE.Sprite(hotspotMaterial.clone());
      sprite.scale.setScalar(0.05);
      sprite.visible = false;
      sprite.renderOrder = 30;
      this.hotspots.push(sprite);
      this.scene.add(sprite);
      this.disposables.push(sprite.material);
    }

    /* Wiring --------------------------------------------------------------- */
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.canvas);
    this.resize();

    this.canvas.addEventListener("pointerdown", this.onPointerDown);
    this.canvas.addEventListener("pointermove", this.onPointerMove);
    this.canvas.addEventListener("pointerup", this.onPointerUp);
    this.canvas.addEventListener("pointercancel", this.onPointerCancel);
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);

    this.applyAerialPose(0);
    this.applyAtmosphere(0);
    this.setShadowArea(64);

    // Compile and draw once so the first visible frame is complete.
    this.renderer.compile(this.scene, this.camera);
    this.renderer.render(this.scene, this.camera);
    options.onEvent({ type: "ready" });
  }

  /* ------------------------------------------------------------------------ */
  /* Public controls                                                           */
  /* ------------------------------------------------------------------------ */

  start(): void {
    if (this.running || this.disposed) return;
    this.running = true;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  /** Come down from the sky to the gate and start walking. */
  enterWalk(): void {
    if (this.mode === "walk" || this.flight) return;
    const stand = this.layout.stations.gate.stand;
    this.x = stand[0];
    this.z = stand[1];
    this.yaw = 0;
    this.pitch = 0.05;
    this.eye = this.eyeTarget = EYE_HEIGHT;
    this.seated = false;
    this.route = null;
    this.gaze = null;

    const from = this.currentPose();
    const eyeY = groundHeight(this.x, this.z, this.options.seed) + EYE_HEIGHT;
    const to: Pose = {
      position: new THREE.Vector3(this.x, eyeY, this.z),
      look: new THREE.Vector3(this.x, eyeY + 1, this.z - 20),
      fov: WALK_FOV,
    };
    this.options.onEvent({ type: "mode", mode: "walk", moving: true });
    this.flight = {
      from,
      to,
      t: 0,
      duration: this.options.reducedMotion ? 0.01 : 4.4,
      rise: false,
      done: () => {
        this.mode = "walk";
        this.setShadowArea(36);
        this.options.onEvent({ type: "mode", mode: "walk", moving: false });
      },
    };
  }

  /** Rise back up to the view over the grove. */
  exitWalk(): void {
    if (this.mode !== "walk" || this.flight) return;
    this.route = null;
    this.marker.visible = false;
    this.keys.clear();
    this.setStation(null);
    if (this.seated) {
      this.seated = false;
      this.options.onEvent({ type: "seated", seated: false });
    }
    const from = this.currentPose();
    const to = this.aerialPose(this.elapsed + 2.6);
    this.mode = "aerial";
    this.setShadowArea(64);
    this.options.onEvent({ type: "mode", mode: "aerial", moving: true });
    this.flight = {
      from,
      to,
      t: 0,
      duration: this.options.reducedMotion ? 0.01 : 2.6,
      rise: true,
      done: () => this.options.onEvent({ type: "mode", mode: "aerial", moving: false }),
    };
  }

  /** Walk along the lanes to one of the six stops. */
  goTo(key: StationKey): void {
    if (this.mode !== "walk" || this.flight) return;
    const station = this.layout.stations[key];
    this.standUp();
    const points = routeBetween([this.x, this.z], station.stand);
    const length = routeLength(points);
    this.route = {
      points,
      length,
      travelled: 0,
      speed: THREE.MathUtils.clamp(length / 6.5, WALK_SPEED, 7.5),
      look: station.look,
      seat: false,
    };
    this.gaze = null;
    this.marker.visible = false;
  }

  /** Sit down on the cushions in the majlis. */
  sit(): void {
    if (this.mode !== "walk" || this.flight || this.seated) return;
    const points: Array<[number, number]> = [[this.x, this.z], ...MAJLIS_SEAT.path];
    this.route = {
      points,
      length: routeLength(points),
      travelled: 0,
      speed: 2.2,
      look: MAJLIS_SEAT.look,
      seat: true,
    };
    this.gaze = null;
  }

  standUp(): void {
    if (!this.seated) return;
    this.seated = false;
    this.eyeTarget = EYE_HEIGHT;
    this.options.onEvent({ type: "seated", seated: false });
  }

  setTime(time: number): void {
    this.timeTarget = THREE.MathUtils.clamp(time, 0, 1);
  }

  /** Take a bunch off its palm (after the visitor tapped it). */
  pickBunch(key: string): boolean {
    return this.palms.pick(key);
  }

  soundState(): SoundState {
    const [bx, bz] = this.layout.spots.basin;
    const distance = Math.hypot(this.x - bx, this.z - bz);
    return {
      night: this.atmosphere.stars,
      water: this.mode === "walk" ? THREE.MathUtils.clamp(1 - (distance - 2) / 16, 0, 1) : 0.15,
      speed: this.speed,
      walking: this.mode === "walk" && !this.flight,
    };
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stop();
    this.resizeObserver.disconnect();
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    this.canvas.removeEventListener("pointermove", this.onPointerMove);
    this.canvas.removeEventListener("pointerup", this.onPointerUp);
    this.canvas.removeEventListener("pointercancel", this.onPointerCancel);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onBlur);

    this.scene.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
    });
    this.palms.dispose();
    this.life.dispose();
    this.sky.dispose();
    this.materials.dispose();
    for (const item of this.disposables) item.dispose();
    this.sun.shadow.map?.dispose();
    this.renderer.dispose();
  }

  /* ------------------------------------------------------------------------ */
  /* Frame                                                                     */
  /* ------------------------------------------------------------------------ */

  private readonly tick = (now: number): void => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.tick);
    const dt = Math.min(0.05, Math.max(0.001, (now - this.last) / 1000));
    this.pace(now - this.last);
    this.last = now;
    this.step(dt);
    this.renderer.render(this.scene, this.camera);
  };

  /** Run the farm forward without waiting for the screen. For tests and screenshots. */
  advance(seconds: number): void {
    for (let left = seconds; left > 0; left -= 1 / 30) this.step(1 / 30);
    this.renderer.render(this.scene, this.camera);
  }

  private step(dt: number): void {
    this.elapsed += dt;
    this.frame += 1;

    this.time = damp(this.time, this.timeTarget, 1.6, dt);
    this.applyAtmosphere(dt);

    if (this.flight) this.updateFlight(dt);
    else if (this.mode === "aerial") this.applyAerialPose(this.elapsed);
    else this.updateWalk(dt);

    this.palms.update(dt);
    this.life.update(dt, this.elapsed, this.atmosphere, this.camera);
    this.sky.update(this.atmosphere, this.camera, this.elapsed);
    this.updateShadowFocus();
    if (this.frame % 5 === 0) this.updateHotspots();
    this.updateMarker();
  }

  /** Drop the resolution when frames run long, so walking stays smooth. */
  private pace(ms: number): void {
    this.measured += 1;
    this.measuredTime += ms;
    if (this.measured < 80) return;
    const average = this.measuredTime / this.measured;
    this.measured = 0;
    this.measuredTime = 0;
    if (average > 30 && this.pixelRatio > 0.8) {
      this.slowFrames += 1;
      if (this.slowFrames >= 2) {
        this.pixelRatio = Math.max(0.75, this.pixelRatio - 0.25);
        this.renderer.setPixelRatio(this.pixelRatio);
        this.resize();
        this.slowFrames = 0;
      }
    } else {
      this.slowFrames = 0;
    }
  }

  private resize(): void {
    const width = this.canvas.clientWidth || 1;
    const height = this.canvas.clientHeight || 1;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  /* ------------------------------------------------------------------------ */
  /* Light                                                                     */
  /* ------------------------------------------------------------------------ */

  private applyAtmosphere(_dt: number): void {
    const air = sampleAtmosphere(this.time, this.atmosphere);
    this.sun.color.copy(air.sunColor);
    this.sun.intensity = air.sunIntensity;
    this.hemisphere.color.copy(air.hemiSky);
    this.hemisphere.groundColor.copy(air.hemiGround);
    this.hemisphere.intensity = air.hemiIntensity;
    this.fog.color.copy(air.fogColor);
    this.fog.density = air.fogDensity;
    this.renderer.toneMappingExposure = air.exposure;

    const uniforms = this.materials.uniforms;
    uniforms.uTime.value = this.elapsed;
    uniforms.uSunDir.value.copy(air.sunDir);
    uniforms.uSunColor.value.copy(air.sunColor);
    uniforms.uSunIntensity.value = air.sunIntensity * air.disc;
    uniforms.uSkyTop.value.copy(air.skyTop);
    uniforms.uSkyHorizon.value.copy(air.skyHorizon);

    this.palms.setLight(air.sunColor, THREE.MathUtils.clamp(0.12 + air.sunIntensity * air.disc * 0.3, 0.12, 1));

    // Lanterns come on as the light goes, with a slight flicker.
    const flicker = 0.92 + 0.08 * Math.sin(this.elapsed * 9.1) * Math.sin(this.elapsed * 3.7);
    this.materials.lanternGlass.emissiveIntensity = air.lantern * 3.2 * flicker;
    this.materials.glass.emissive.set("#ffb469");
    this.materials.glass.emissiveIntensity = air.lantern * 0.9;
    for (const lamp of this.lamps) lamp.intensity = air.lantern * 26 * flicker;
  }

  private setShadowArea(half: number): void {
    this.shadowHalf = half;
    const shadowCamera = this.sun.shadow.camera;
    shadowCamera.left = -half;
    shadowCamera.right = half;
    shadowCamera.top = half;
    shadowCamera.bottom = -half;
    shadowCamera.updateProjectionMatrix();
  }

  private updateShadowFocus(): void {
    // Snap to whole texels so shadows do not crawl as the walker moves.
    const texel = (this.shadowHalf * 2) / this.sun.shadow.mapSize.x;
    const walking = this.mode === "walk" || (this.flight !== null && !this.flight.rise);
    const fx = walking ? Math.round(this.camera.position.x / texel / 8) * texel * 8 : 0;
    const fz = walking ? Math.round(this.camera.position.z / texel / 8) * texel * 8 : 0;
    this.sun.target.position.set(fx, 0, fz);
    this.sun.position.copy(this.atmosphere.sunDir).multiplyScalar(180).add(this.sun.target.position);
  }

  /* ------------------------------------------------------------------------ */
  /* Camera: above the grove                                                   */
  /* ------------------------------------------------------------------------ */

  private aerialPose(at: number): Pose {
    const sway = this.options.reducedMotion ? 0 : Math.sin(at * 0.045) * 0.55;
    const angle = 0.52 + sway;
    // Step back on narrow screens so the grove still fits.
    const radius = 78 * THREE.MathUtils.clamp(1.25 / this.camera.aspect, 1, 1.9);
    return {
      position: new THREE.Vector3(Math.sin(angle) * radius, 21 + Math.sin(at * 0.07) * 1.2, Math.cos(angle) * radius),
      look: new THREE.Vector3(0, 3, -2),
      fov: AERIAL_FOV,
    };
  }

  private applyAerialPose(at: number): void {
    this.applyPose(this.aerialPose(at));
  }

  private applyPose(pose: Pose): void {
    this.camera.position.copy(pose.position);
    this.camera.lookAt(pose.look);
    if (Math.abs(this.camera.fov - pose.fov) > 0.01) {
      this.camera.fov = pose.fov;
      this.camera.updateProjectionMatrix();
    }
  }

  private currentPose(): Pose {
    const forward = this.camera.getWorldDirection(new THREE.Vector3());
    return {
      position: this.camera.position.clone(),
      look: this.camera.position.clone().addScaledVector(forward, 40),
      fov: this.camera.fov,
    };
  }

  private updateFlight(dt: number): void {
    const flight = this.flight!;
    flight.t = Math.min(1, flight.t + dt / flight.duration);
    const t = flight.t;
    const { from, to } = flight;

    const position = this.scratch;
    if (flight.rise) {
      // Up first, then away.
      const across = easeIn(t);
      position.set(
        THREE.MathUtils.lerp(from.position.x, to.position.x, across),
        THREE.MathUtils.lerp(from.position.y, to.position.y, easeOut(t)),
        THREE.MathUtils.lerp(from.position.z, to.position.z, across),
      );
    } else {
      // Swing round in line with the gate, then come straight in under the beam.
      const k = easeInOut(t);
      const controlX = to.position.x;
      const controlZ = to.position.z + 26;
      const a = (1 - k) * (1 - k);
      const b = 2 * (1 - k) * k;
      const c = k * k;
      position.set(
        a * from.position.x + b * controlX + c * to.position.x,
        THREE.MathUtils.lerp(from.position.y, to.position.y, easeInOut(Math.min(1, t * 1.08))),
        a * from.position.z + b * controlZ + c * to.position.z,
      );
    }

    const k = easeInOut(t);
    this.camera.position.copy(position);
    this.camera.lookAt(this.scratchB.copy(from.look).lerp(to.look, k));
    this.camera.fov = THREE.MathUtils.lerp(from.fov, to.fov, k);
    this.camera.updateProjectionMatrix();

    if (t >= 1) {
      this.flight = null;
      flight.done();
      if (this.mode === "walk") this.placeCamera(0);
    }
  }

  /* ------------------------------------------------------------------------ */
  /* Camera: on foot                                                           */
  /* ------------------------------------------------------------------------ */

  private updateWalk(dt: number): void {
    const before = [this.x, this.z] as const;

    // Keys: W/S walk, A/D step sideways, arrows walk and turn.
    let forward = 0;
    let side = 0;
    let turn = 0;
    if (this.keys.has("w") || this.keys.has("arrowup")) forward += 1;
    if (this.keys.has("s") || this.keys.has("arrowdown")) forward -= 1;
    if (this.keys.has("d")) side += 1;
    if (this.keys.has("a")) side -= 1;
    if (this.keys.has("arrowleft")) turn += 1;
    if (this.keys.has("arrowright")) turn -= 1;

    if (turn !== 0) {
      this.yaw += turn * 1.7 * dt;
      this.gaze = null;
      this.lastLook = this.elapsed;
    }

    if (forward !== 0 || side !== 0) {
      this.route = null;
      this.gaze = null;
      this.marker.visible = false;
      this.standUp();
      const pace = (this.keys.has("shift") ? 5.6 : WALK_SPEED) * dt;
      const length = Math.hypot(forward, side);
      const fx = -Math.sin(this.yaw);
      const fz = -Math.cos(this.yaw);
      const rx = Math.cos(this.yaw);
      const rz = -Math.sin(this.yaw);
      const nx = this.x + ((fx * forward + rx * side) / length) * pace;
      const nz = this.z + ((fz * forward + rz * side) / length) * pace;
      [this.x, this.z] = resolveCollisions(this.layout, nx, nz);
    } else if (this.route) {
      this.followRoute(dt);
    }

    const moved = Math.hypot(this.x - before[0], this.z - before[1]);
    this.speed = damp(this.speed, moved / dt, 8, dt);

    if (this.gaze && this.elapsed - this.lastLook > 0.4) {
      this.yaw = dampAngle(this.yaw, this.gaze.yaw, 3.2, dt);
      this.pitch = damp(this.pitch, this.gaze.pitch, 3.2, dt);
      if (Math.abs(shortest(this.gaze.yaw - this.yaw)) < 0.01) this.gaze = null;
    }

    this.eye = damp(this.eye, this.eyeTarget, 3.5, dt);
    this.placeCamera(dt);
    this.detectStation();
  }

  private followRoute(dt: number): void {
    const route = this.route!;
    // Ease in and out of the walk.
    const left = route.length - route.travelled;
    const pace = route.speed * Math.min(1, 0.25 + route.travelled / 2.5) * Math.min(1, 0.2 + left / 2.2);
    route.travelled = Math.min(route.length, route.travelled + pace * dt);

    const target = pointAlong(route.points, route.travelled);
    // Chase the point on the route so corners come out rounded.
    const nx = damp(this.x, target[0], 7, dt);
    const nz = damp(this.z, target[1], 7, dt);
    [this.x, this.z] = route.seat ? [nx, nz] : resolveCollisions(this.layout, nx, nz, 0.32);

    // Look where you are going, unless the visitor is looking around.
    if (this.elapsed - this.lastLook > 1.1 && left > 0.6) {
      const ahead = pointAlong(route.points, Math.min(route.length, route.travelled + 2.4));
      const dx = ahead[0] - this.x;
      const dz = ahead[1] - this.z;
      if (Math.hypot(dx, dz) > 0.3) {
        this.yaw = dampAngle(this.yaw, Math.atan2(-dx, -dz), 3.4, dt);
        this.pitch = damp(this.pitch, 0.02, 2.5, dt);
      }
    }

    if (left <= 0.05 && Math.hypot(target[0] - this.x, target[1] - this.z) < 0.12) {
      this.route = null;
      this.marker.visible = false;
      if (route.look) this.gaze = this.gazeAt(route.look);
      if (route.seat) {
        this.seated = true;
        this.eyeTarget = SEATED_EYE_HEIGHT;
        this.options.onEvent({ type: "seated", seated: true });
      }
    }
  }

  private gazeAt(look: [number, number, number]): { yaw: number; pitch: number } {
    const dx = look[0] - this.x;
    const dz = look[2] - this.z;
    const dy = look[1] - this.eyeTarget;
    return {
      yaw: Math.atan2(-dx, -dz),
      pitch: THREE.MathUtils.clamp(Math.atan2(dy, Math.hypot(dx, dz)), -0.6, 0.7),
    };
  }

  private placeCamera(dt: number): void {
    const stepping = this.options.reducedMotion ? 0 : Math.min(1, this.speed / WALK_SPEED);
    this.stride += dt * this.speed * 1.9;
    const bob = Math.sin(this.stride * 2) * 0.03 * stepping;
    const swayX = Math.cos(this.stride) * 0.018 * stepping;
    const ground = groundHeight(this.x, this.z, this.options.seed);
    this.camera.position.set(
      this.x + Math.cos(this.yaw) * swayX,
      ground + this.eye + bob,
      this.z - Math.sin(this.yaw) * swayX,
    );
    this.camera.rotation.set(this.pitch, this.yaw, 0);
    if (Math.abs(this.camera.fov - WALK_FOV) > 0.01) {
      this.camera.fov = WALK_FOV;
      this.camera.updateProjectionMatrix();
    }
  }

  private detectStation(): void {
    let nearest: StationKey | null = null;
    let best = 3.4;
    for (const key of STATION_ORDER) {
      const stand = this.layout.stations[key].stand;
      const distance = Math.hypot(stand[0] - this.x, stand[1] - this.z);
      if (distance < best) {
        best = distance;
        nearest = key;
      }
    }
    // Sitting in the majlis is still being at the majlis.
    if (this.seated) nearest = "majlis";
    this.setStation(nearest);
  }

  private setStation(key: StationKey | null): void {
    if (key === this.station) return;
    this.station = key;
    this.options.onEvent({ type: "station", key });
  }

  /* ------------------------------------------------------------------------ */
  /* Markers                                                                   */
  /* ------------------------------------------------------------------------ */

  private updateHotspots(): void {
    const active = this.mode === "walk" && !this.flight;
    const camera = this.camera;
    const forward = camera.getWorldDirection(this.scratch);
    const near: Array<{ distance: number; center: THREE.Vector3 }> = [];
    if (active) {
      for (const bunch of this.palms.bunches) {
        if (bunch.picked) continue;
        const dx = bunch.center.x - camera.position.x;
        const dz = bunch.center.z - camera.position.z;
        const flat = Math.hypot(dx, dz);
        if (flat > 9.5) continue;
        const dy = bunch.center.y - camera.position.y;
        const distance = Math.hypot(flat, dy);
        // Only what is in front of the visitor.
        if ((dx * forward.x + dy * forward.y + dz * forward.z) / distance < 0.25) continue;
        near.push({ distance, center: bunch.center });
      }
      near.sort((a, b) => a.distance - b.distance);
    }
    const pulse = 0.82 + 0.18 * Math.sin(this.elapsed * 3.2);
    this.hotspots.forEach((sprite, index) => {
      const item = near[index];
      sprite.visible = Boolean(item);
      if (!item) return;
      sprite.position.copy(item.center);
      sprite.material.opacity = THREE.MathUtils.clamp(1.7 - item.distance / 8, 0.55, 1) * pulse;
      sprite.scale.setScalar(0.052 + 0.008 * pulse);
    });
  }

  private updateMarker(): void {
    if (!this.marker.visible) return;
    const pulse = 1 + 0.12 * Math.sin(this.elapsed * 6);
    this.marker.scale.set(pulse, 1, pulse);
  }

  /* ------------------------------------------------------------------------ */
  /* Input                                                                     */
  /* ------------------------------------------------------------------------ */

  private readonly onPointerDown = (event: PointerEvent): void => {
    if (this.mode !== "walk" || this.flight) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    this.canvas.setPointerCapture(event.pointerId);
    this.pointer = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      startX: event.clientX,
      startY: event.clientY,
      at: performance.now(),
      moved: false,
    };
  };

  private readonly onPointerMove = (event: PointerEvent): void => {
    if (this.mode !== "walk" || this.flight) return;
    const pointer = this.pointer;
    if (!pointer || pointer.id !== event.pointerId) {
      if (event.pointerType === "mouse") {
        this.canvas.style.cursor = this.bunchAt(event.clientX, event.clientY) ? "pointer" : "grab";
      }
      return;
    }
    const dx = event.clientX - pointer.x;
    const dy = event.clientY - pointer.y;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    if (!pointer.moved && Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY) > 7) {
      pointer.moved = true;
      this.canvas.style.cursor = "grabbing";
      this.noteInteraction();
    }
    if (!pointer.moved) return;
    // Drag the view like a panorama: the scene follows the finger.
    const rate = (this.camera.fov * (Math.PI / 180)) / Math.max(320, this.canvas.clientHeight);
    this.yaw += dx * rate;
    this.pitch = THREE.MathUtils.clamp(this.pitch + dy * rate, -1.05, 1.2);
    this.gaze = null;
    this.lastLook = this.elapsed;
  };

  private readonly onPointerUp = (event: PointerEvent): void => {
    const pointer = this.pointer;
    if (!pointer || pointer.id !== event.pointerId) return;
    this.pointer = null;
    this.canvas.style.cursor = "grab";
    if (this.canvas.hasPointerCapture(event.pointerId)) this.canvas.releasePointerCapture(event.pointerId);
    if (pointer.moved || performance.now() - pointer.at > 450) return;
    this.tap(event.clientX, event.clientY);
  };

  private readonly onPointerCancel = (): void => {
    this.pointer = null;
  };

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (this.mode !== "walk" || this.flight) return;
    const target = event.target as HTMLElement | null;
    if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
    const key = event.key.toLowerCase();
    if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", "shift"].includes(key)) {
      this.keys.add(key);
      if (key.startsWith("arrow")) event.preventDefault();
      this.noteInteraction();
    }
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    this.keys.delete(event.key.toLowerCase());
  };

  private readonly onBlur = (): void => {
    this.keys.clear();
  };

  private noteInteraction(): void {
    if (this.interacted) return;
    this.interacted = true;
    this.options.onEvent({ type: "interacted" });
  }

  private setRay(clientX: number, clientY: number): THREE.Ray {
    const rect = this.canvas.getBoundingClientRect();
    this.ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    return this.raycaster.ray;
  }

  private bunchAt(clientX: number, clientY: number): { key: string; variety: string } | null {
    const ray = this.setRay(clientX, clientY);
    let best: { key: string; variety: string } | null = null;
    let nearest = 15;
    const sphere = new THREE.Sphere();
    for (const bunch of this.palms.bunches) {
      if (bunch.picked) continue;
      sphere.set(bunch.center, bunch.radius);
      const hit = ray.intersectSphere(sphere, this.scratch);
      if (!hit) continue;
      const distance = hit.distanceTo(ray.origin);
      if (distance < nearest) {
        nearest = distance;
        best = { key: bunch.key, variety: bunch.variety };
      }
    }
    return best;
  }

  private tap(clientX: number, clientY: number): void {
    this.noteInteraction();
    const bunch = this.bunchAt(clientX, clientY);
    if (bunch) {
      this.options.onEvent({ type: "pick", key: bunch.key, variety: bunch.variety });
      return;
    }

    // Otherwise walk to the spot on the sand.
    const ray = this.setRay(clientX, clientY);
    if (ray.direction.y > -0.03) return;
    const distance = -ray.origin.y / ray.direction.y;
    if (distance > 55) return;
    const hit = ray.at(distance, this.scratch);
    const [tx, tz] = resolveCollisions(this.layout, hit.x, hit.z);
    if (Math.hypot(tx - this.x, tz - this.z) < 0.5) return;

    this.standUp();
    const points: Array<[number, number]> = [
      [this.x, this.z],
      [tx, tz],
    ];
    this.route = { points, length: routeLength(points), travelled: 0, speed: WALK_SPEED * 1.15, look: null, seat: false };
    this.gaze = null;
    this.marker.position.set(tx, groundHeight(tx, tz, this.options.seed) + 0.04, tz);
    this.marker.visible = true;
  }
}

/** A gold ring with a plus: "there is something here to pick". */
function drawHotspot(): THREE.CanvasTexture {
  const size = 128;
  const element = document.createElement("canvas");
  element.width = element.height = size;
  const context = element.getContext("2d")!;
  const centre = size / 2;
  context.clearRect(0, 0, size, size);
  context.fillStyle = "rgba(16, 19, 14, 0.62)";
  context.beginPath();
  context.arc(centre, centre, 46, 0, TWO_PI);
  context.fill();
  context.strokeStyle = "#f2a72b";
  context.lineWidth = 7;
  context.beginPath();
  context.arc(centre, centre, 46, 0, TWO_PI);
  context.stroke();
  context.strokeStyle = "#ffffff";
  context.lineWidth = 8;
  context.lineCap = "round";
  context.beginPath();
  context.moveTo(centre - 17, centre);
  context.lineTo(centre + 17, centre);
  context.moveTo(centre, centre - 17);
  context.lineTo(centre, centre + 17);
  context.stroke();
  const texture = new THREE.CanvasTexture(element);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
