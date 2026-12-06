import * as THREE from "three";
import { mulberry32, range } from "./random";

/**
 * Every surface in the scene is painted here, on a canvas, at load time.
 * No image files, so nothing to download and nothing with a licence.
 */

function canvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const element = document.createElement("canvas");
  element.width = width;
  element.height = height;
  const context = element.getContext("2d");
  if (!context) throw new Error("2D canvas is not available");
  return [element, context];
}

function colorTexture(element: HTMLCanvasElement, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(element);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.anisotropy = 8;
  return texture;
}

function dataTexture(element: HTMLCanvasElement, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(element);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.anisotropy = 8;
  return texture;
}

/** Turn a greyscale height canvas into a tangent-space normal map. */
function heightToNormal(source: HTMLCanvasElement, strength: number): HTMLCanvasElement {
  const { width, height } = source;
  const input = source.getContext("2d")!.getImageData(0, 0, width, height).data;
  const [element, context] = canvas(width, height);
  const output = context.createImageData(width, height);
  const at = (x: number, y: number) => input[(((y + height) % height) * width + ((x + width) % width)) * 4]! / 255;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const length = Math.hypot(dx, dy, 1);
      const offset = (y * width + x) * 4;
      output.data[offset] = (-dx / length) * 127.5 + 127.5;
      output.data[offset + 1] = (dy / length) * 127.5 + 127.5;
      output.data[offset + 2] = (1 / length) * 127.5 + 127.5;
      output.data[offset + 3] = 255;
    }
  }
  context.putImageData(output, 0, 0);
  return element;
}

/** Wind ripples in sand: wavy parallel bands, tiled. */
export function sandRippleNormal(): THREE.CanvasTexture {
  const size = 512;
  const [element, context] = canvas(size, size);
  const image = context.createImageData(size, size);
  const rng = mulberry32(5);
  const grain = new Float32Array(size * size).map(() => rng());
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      // All frequencies are whole numbers so the texture tiles without a seam.
      const wobble = Math.sin(u * 2 + Math.sin(v * 3) * 0.8) * 0.9 + Math.sin(u * 5 + v) * 0.35;
      const band = Math.sin(v * 22 + wobble * 2.2);
      const sharp = Math.sign(band) * Math.pow(Math.abs(band), 0.7);
      const value = 0.5 + 0.38 * sharp + 0.12 * (grain[y * size + x]! - 0.5);
      const byte = Math.max(0, Math.min(255, value * 255));
      const offset = (y * size + x) * 4;
      image.data[offset] = image.data[offset + 1] = image.data[offset + 2] = byte;
      image.data[offset + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  return dataTexture(heightToNormal(element, 2.4), 90, 90);
}

/**
 * One date-palm frond, seen flat: a pale midrib with stiff leaflets sweeping
 * toward the tip. Drawn in greys so the mesh can tint it green or dry tan.
 */
export function frondTexture(): THREE.CanvasTexture {
  const width = 256;
  const height = 1024;
  const [element, context] = canvas(width, height);
  const rng = mulberry32(21);
  const cx = width / 2;
  context.clearRect(0, 0, width, height);

  const leaflets = 76;
  for (let index = 0; index < leaflets; index += 1) {
    const t = index / (leaflets - 1); // 0 at the trunk, 1 at the tip
    const y = height - 8 - t * (height - 16);
    const isSpine = t < 0.14;
    // Short spines near the trunk, longest leaflets a third of the way up.
    const profile = isSpine ? 0.12 + t * 0.6 : Math.sin(Math.min(1, (t - 0.14) / 0.86 + 0.18) * Math.PI * 0.86) * 0.98;
    const reach = cx * Math.max(0.1, profile);
    for (const side of [-1, 1] as const) {
      const sweep = reach * range(rng, 0.55, 0.95) * (0.6 + t * 0.9);
      const thickness = isSpine ? 2.5 : range(rng, 7.5, 12) * (1 - t * 0.4);
      const shade = Math.round(range(rng, 150, 240));
      const jitter = range(rng, -6, 6);
      context.fillStyle = `rgb(${shade},${shade},${shade})`;
      context.beginPath();
      context.moveTo(cx, y + thickness / 2);
      context.lineTo(cx + side * reach, y - sweep + jitter);
      context.lineTo(cx, y - thickness / 2);
      context.closePath();
      context.fill();
      // A fold line down each leaflet reads as a crease when lit.
      context.strokeStyle = `rgba(90,90,90,0.55)`;
      context.lineWidth = 0.8;
      context.beginPath();
      context.moveTo(cx, y);
      context.lineTo(cx + side * reach * 0.96, y - sweep * 0.96 + jitter);
      context.stroke();
    }
  }

  // The midrib, thick and pale at the trunk, thin at the tip.
  const rib = context.createLinearGradient(0, height, 0, 0);
  rib.addColorStop(0, "rgb(255,255,255)");
  rib.addColorStop(1, "rgb(215,215,215)");
  context.fillStyle = rib;
  context.beginPath();
  context.moveTo(cx - 7, height);
  context.lineTo(cx + 7, height);
  context.lineTo(cx + 1.2, 0);
  context.lineTo(cx - 1.2, 0);
  context.closePath();
  context.fill();

  const texture = colorTexture(element);
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

/** Palm trunk: rows of old leaf bases, like overlapping diamonds. */
export function trunkTextures(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const width = 256;
  const height = 256;
  const [colour, c] = canvas(width, height);
  const [bump, b] = canvas(width, height);
  const rng = mulberry32(8);
  c.fillStyle = "#5b4a3a";
  c.fillRect(0, 0, width, height);
  b.fillStyle = "#404040";
  b.fillRect(0, 0, width, height);

  const cols = 6;
  const rows = 8;
  const w = width / cols;
  const h = height / rows;
  for (let row = -1; row <= rows; row += 1) {
    for (let col = -1; col <= cols; col += 1) {
      const x = col * w + (row % 2 === 0 ? 0 : w / 2);
      const y = row * h;
      const tone = range(rng, 0.75, 1.15);
      const r = Math.round(118 * tone);
      const g = Math.round(98 * tone);
      const bl = Math.round(76 * tone);
      const draw = (context: CanvasRenderingContext2D, fill: string, edge: string) => {
        context.beginPath();
        context.moveTo(x + w / 2, y - h * 0.2);
        context.lineTo(x + w * 1.02, y + h * 0.55);
        context.lineTo(x + w / 2, y + h * 1.25);
        context.lineTo(x - w * 0.02, y + h * 0.55);
        context.closePath();
        context.fillStyle = fill;
        context.fill();
        context.strokeStyle = edge;
        context.lineWidth = 3;
        context.stroke();
      };
      draw(c, `rgb(${r},${g},${bl})`, "rgba(40,30,22,0.9)");
      const lift = Math.round(range(rng, 150, 215));
      draw(b, `rgb(${lift},${lift},${lift})`, "rgb(30,30,30)");
      // Fibre lines across each base.
      c.strokeStyle = "rgba(60,46,34,0.5)";
      c.lineWidth = 1;
      for (let line = 0; line < 4; line += 1) {
        const ly = y + h * (0.2 + line * 0.22);
        c.beginPath();
        c.moveTo(x + w * 0.2, ly);
        c.lineTo(x + w * 0.8, ly + range(rng, -2, 2));
        c.stroke();
      }
    }
  }
  return { map: colorTexture(colour, 3, 7), bump: dataTexture(bump, 3, 7) };
}

/** Woven palm frond (khoos): a tight over-under basket weave. */
export function wovenTexture(base = "#c9a66b", dark = "#8f6f3d", repeatX = 4, repeatY = 4): THREE.CanvasTexture {
  const size = 256;
  const [element, context] = canvas(size, size);
  const rng = mulberry32(13);
  context.fillStyle = dark;
  context.fillRect(0, 0, size, size);
  const cell = size / 8;
  const light = new THREE.Color(base);
  for (let row = 0; row < 8; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      const horizontal = (row + col) % 2 === 0;
      const tone = range(rng, 0.82, 1.12);
      const colour = light.clone().multiplyScalar(tone);
      const gradient = horizontal
        ? context.createLinearGradient(0, row * cell, 0, (row + 1) * cell)
        : context.createLinearGradient(col * cell, 0, (col + 1) * cell, 0);
      gradient.addColorStop(0, `#${colour.clone().multiplyScalar(0.72).getHexString()}`);
      gradient.addColorStop(0.5, `#${colour.getHexString()}`);
      gradient.addColorStop(1, `#${colour.clone().multiplyScalar(0.72).getHexString()}`);
      context.fillStyle = gradient;
      const pad = 1.5;
      context.fillRect(col * cell + pad, row * cell + pad, cell - pad * 2, cell - pad * 2);
    }
  }
  return colorTexture(element, repeatX, repeatY);
}

/** Thatch: layers of dry fronds laid over a roof. */
export function thatchTexture(): THREE.CanvasTexture {
  const size = 512;
  const [element, context] = canvas(size, size);
  const rng = mulberry32(44);
  context.fillStyle = "#7a5f38";
  context.fillRect(0, 0, size, size);
  for (let index = 0; index < 2600; index += 1) {
    const x = rng() * size;
    const y = rng() * size;
    const length = range(rng, 30, 110);
    const tone = range(rng, 0.6, 1.25);
    context.strokeStyle = `rgba(${Math.round(182 * tone)},${Math.round(150 * tone)},${Math.round(96 * tone)},0.85)`;
    context.lineWidth = range(rng, 0.8, 2.4);
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + range(rng, -8, 8), y + length);
    context.stroke();
  }
  return colorTexture(element, 3, 2);
}

/** Al Sadu weaving: the red, black and white bands of Bedouin textiles. */
export function saduTexture(): THREE.CanvasTexture {
  const width = 256;
  const height = 256;
  const [element, context] = canvas(width, height);
  context.fillStyle = "#8f1d1d";
  context.fillRect(0, 0, width, height);
  const bands: Array<[number, number, string]> = [
    [0, 10, "#161313"],
    [10, 4, "#efe6d2"],
    [44, 6, "#161313"],
    [78, 34, "#161313"],
    [118, 4, "#efe6d2"],
    [150, 6, "#c98a1f"],
    [186, 10, "#161313"],
    [200, 4, "#efe6d2"],
    [236, 20, "#161313"],
  ];
  for (const [y, h, colour] of bands) {
    context.fillStyle = colour;
    context.fillRect(0, y, width, h);
  }
  // Diamonds and triangles running through the wide black band.
  context.fillStyle = "#efe6d2";
  for (let x = 0; x < width; x += 32) {
    context.beginPath();
    context.moveTo(x + 16, 82);
    context.lineTo(x + 28, 95);
    context.lineTo(x + 16, 108);
    context.lineTo(x + 4, 95);
    context.closePath();
    context.fill();
  }
  context.fillStyle = "#8f1d1d";
  for (let x = 0; x < width; x += 32) {
    context.beginPath();
    context.moveTo(x + 16, 88);
    context.lineTo(x + 22, 95);
    context.lineTo(x + 16, 102);
    context.lineTo(x + 10, 95);
    context.closePath();
    context.fill();
  }
  context.fillStyle = "#efe6d2";
  for (let x = 0; x < width; x += 16) {
    context.beginPath();
    context.moveTo(x, 256);
    context.lineTo(x + 8, 240);
    context.lineTo(x + 16, 256);
    context.closePath();
    context.fill();
  }
  // Threads, so the cloth is not a flat print.
  context.globalAlpha = 0.12;
  context.strokeStyle = "#000";
  for (let x = 0; x < width; x += 2) {
    context.beginPath();
    context.moveTo(x, 0);
    context.lineTo(x, height);
    context.stroke();
  }
  context.globalAlpha = 1;
  return colorTexture(element, 2, 2);
}

/** Weathered timber planks. */
export function woodTexture(tint = "#7a5433"): THREE.CanvasTexture {
  const size = 256;
  const [element, context] = canvas(size, size);
  const rng = mulberry32(31);
  const base = new THREE.Color(tint);
  const planks = 4;
  for (let plank = 0; plank < planks; plank += 1) {
    const colour = base.clone().multiplyScalar(range(rng, 0.8, 1.15));
    context.fillStyle = `#${colour.getHexString()}`;
    context.fillRect(0, (plank * size) / planks, size, size / planks);
    for (let line = 0; line < 46; line += 1) {
      const y = (plank * size) / planks + rng() * (size / planks);
      context.strokeStyle = `rgba(30,18,8,${range(rng, 0.08, 0.3)})`;
      context.lineWidth = range(rng, 0.5, 1.6);
      context.beginPath();
      context.moveTo(0, y);
      context.bezierCurveTo(size * 0.3, y + range(rng, -3, 3), size * 0.7, y + range(rng, -3, 3), size, y);
      context.stroke();
    }
    context.fillStyle = "rgba(20,12,6,0.75)";
    context.fillRect(0, ((plank + 1) * size) / planks - 2, size, 2);
  }
  return colorTexture(element);
}

/** Sun-bleached lime plaster with hairline stains. */
export function plasterTexture(): THREE.CanvasTexture {
  const size = 512;
  const [element, context] = canvas(size, size);
  const rng = mulberry32(67);
  context.fillStyle = "#e4d3b5";
  context.fillRect(0, 0, size, size);
  for (let index = 0; index < 9000; index += 1) {
    const tone = range(rng, -18, 14);
    context.fillStyle = `rgba(${228 + tone},${211 + tone},${181 + tone},0.5)`;
    context.fillRect(rng() * size, rng() * size, range(rng, 1, 5), range(rng, 1, 5));
  }
  // Rain streaks under the roof line.
  for (let index = 0; index < 26; index += 1) {
    const x = rng() * size;
    const gradient = context.createLinearGradient(0, 0, 0, range(rng, 80, 240));
    gradient.addColorStop(0, "rgba(120,96,64,0.22)");
    gradient.addColorStop(1, "rgba(120,96,64,0)");
    context.fillStyle = gradient;
    context.fillRect(x, 0, range(rng, 3, 9), 260);
  }
  return colorTexture(element);
}

/** Poured concrete for the water basin and channels. */
export function concreteTexture(): THREE.CanvasTexture {
  const size = 256;
  const [element, context] = canvas(size, size);
  const rng = mulberry32(73);
  context.fillStyle = "#a79f93";
  context.fillRect(0, 0, size, size);
  for (let index = 0; index < 5000; index += 1) {
    const tone = range(rng, -26, 20);
    context.fillStyle = `rgba(${167 + tone},${159 + tone},${147 + tone},0.6)`;
    context.fillRect(rng() * size, rng() * size, 2, 2);
  }
  return colorTexture(element, 2, 2);
}

/** Small waves, for the surface of the basin and the channels. */
export function waterNormal(): THREE.CanvasTexture {
  const size = 256;
  const [element, context] = canvas(size, size);
  const image = context.createImageData(size, size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      const value =
        0.5 +
        0.2 * Math.sin(u * 3 + Math.sin(v * 2) * 1.5) +
        0.16 * Math.sin(v * 5 + Math.sin(u * 3) * 1.2) +
        0.1 * Math.sin((u + v) * 7);
      const byte = Math.max(0, Math.min(255, value * 255));
      const offset = (y * size + x) * 4;
      image.data[offset] = image.data[offset + 1] = image.data[offset + 2] = byte;
      image.data[offset + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  return dataTexture(heightToNormal(element, 3), 3, 3);
}

/** Corrugated cardboard with a printed band, for date cartons. */
export function cartonTexture(label: string): THREE.CanvasTexture {
  const width = 256;
  const height = 160;
  const [element, context] = canvas(width, height);
  context.fillStyle = "#b68a55";
  context.fillRect(0, 0, width, height);
  context.strokeStyle = "rgba(90,60,30,0.25)";
  for (let x = 0; x < width; x += 4) {
    context.beginPath();
    context.moveTo(x, 0);
    context.lineTo(x, height);
    context.stroke();
  }
  context.fillStyle = "#0f6b4c";
  context.fillRect(0, 54, width, 52);
  context.fillStyle = "#fdf0d2";
  context.font = "600 34px 'Segoe UI', Tahoma, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.direction = "rtl";
  context.fillText(label, width / 2, 82);
  const texture = colorTexture(element);
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

/** The painted board over the stall, with the farm's name in both scripts. */
export function signTexture(nameAr: string, nameEn: string): THREE.CanvasTexture {
  const width = 1024;
  const height = 320;
  const [element, context] = canvas(width, height);
  context.fillStyle = "#0d1b15";
  context.fillRect(0, 0, width, height);
  context.strokeStyle = "#f2a72b";
  context.lineWidth = 6;
  context.strokeRect(16, 16, width - 32, height - 32);
  context.fillStyle = "#fdf0d2";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.direction = "rtl";
  context.font = "700 118px 'Segoe UI', Tahoma, 'Noto Sans Arabic', sans-serif";
  context.fillText(nameAr, width / 2, 126, width - 96);
  context.direction = "ltr";
  context.fillStyle = "#f7be55";
  context.font = "500 54px 'Segoe UI', Tahoma, sans-serif";
  context.fillText(nameEn.toUpperCase(), width / 2, 236, width - 96);
  const texture = colorTexture(element);
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

/** Draw a QR matrix as a texture: the code on the stall really scans. */
export function qrTexture(modules: boolean[][], caption: string): THREE.CanvasTexture {
  const size = 512;
  const [element, context] = canvas(size, size + 96);
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, size, size + 96);
  const count = modules.length;
  const quiet = 3;
  const cell = size / (count + quiet * 2);
  context.fillStyle = "#10130e";
  for (let row = 0; row < count; row += 1) {
    for (let col = 0; col < count; col += 1) {
      if (modules[row]![col]) {
        context.fillRect((col + quiet) * cell, (row + quiet) * cell, Math.ceil(cell), Math.ceil(cell));
      }
    }
  }
  context.font = "600 44px 'Segoe UI', Tahoma, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(caption, size / 2, size + 44, size - 40);
  const texture = colorTexture(element);
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}
