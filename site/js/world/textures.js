// Procedural, seamlessly tiling surface textures: no photographs are used as
// surfaces. Each generator returns color, normal and roughness data built
// from periodic noise so that stone, paving and glass keep crisp detail at a
// visitor's arm's length without a texture download.
import * as THREE from 'three';

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

// Periodic value noise on a lattice of `period` cells, sampled at (x, y) in
// 0..1 texture space. Tiles exactly.
function makeNoise(period, seed) {
  const r = rng(seed);
  const grid = new Float32Array(period * period);
  for (let i = 0; i < grid.length; i++) grid[i] = r();
  const at = (i, j) => grid[((j % period + period) % period) * period + ((i % period + period) % period)];
  return (x, y) => {
    const fx = x * period, fy = y * period;
    const i = Math.floor(fx), j = Math.floor(fy);
    const tx = fx - i, ty = fy - j;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
}

function fbm(octaves, basePeriod, seed) {
  const layers = [];
  for (let o = 0; o < octaves; o++) layers.push(makeNoise(basePeriod << o, seed + o * 101));
  return (x, y) => {
    let v = 0, amp = 0.5, norm = 0;
    for (const n of layers) { v += n(x, y) * amp; norm += amp; amp *= 0.5; }
    return v / norm;
  };
}

function canvasTexture(size, paint, { srgb = true, repeat = true } = {}) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  paint(img.data, size);
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

// Normal map from a height field (Sobel), tiling.
function normalFromHeight(height, size, strength) {
  return canvasTexture(size, (d) => {
    const h = (x, y) => height[((y + size) % size) * size + ((x + size) % size)];
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = (h(x + 1, y - 1) + 2 * h(x + 1, y) + h(x + 1, y + 1)) - (h(x - 1, y - 1) + 2 * h(x - 1, y) + h(x - 1, y + 1));
        const dy = (h(x - 1, y + 1) + 2 * h(x, y + 1) + h(x + 1, y + 1)) - (h(x - 1, y - 1) + 2 * h(x, y - 1) + h(x + 1, y - 1));
        let nx = -dx * strength, ny = dy * strength, nz = 1;
        const l = Math.hypot(nx, ny, nz);
        nx /= l; ny /= l; nz /= l;
        const i = (y * size + x) * 4;
        d[i] = (nx * 0.5 + 0.5) * 255;
        d[i + 1] = (ny * 0.5 + 0.5) * 255;
        d[i + 2] = (nz * 0.5 + 0.5) * 255;
        d[i + 3] = 255;
      }
    }
  }, { srgb: false });
}

// Stone laid in courses: ashlar joints in a running bond, with per-block
// color variation. Works for travertine walls, granite and paving.
function ashlar({ size, courses, blocksPerCourse, joint, base, vary, grain, pits, seed, veins = 0, vertical = true, stagger = true }) {
  const n1 = fbm(5, 4, seed);
  const n2 = fbm(3, 32, seed + 7);
  const blockR = rng(seed + 3);
  const tones = Array.from({ length: courses * blocksPerCourse * 2 }, () => blockR());
  const height = new Float32Array(size * size);
  const col = canvasTexture(size, (d) => {
    for (let y = 0; y < size; y++) {
      const v = y / size;
      const course = Math.floor(v * courses);
      const cv = v * courses - course;
      const shift = stagger ? (course % 2) * 0.5 : 0;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const bu = (u * blocksPerCourse + shift) % blocksPerCourse;
        const block = Math.floor(bu);
        const bfrac = bu - block;
        const jx = Math.min(bfrac, 1 - bfrac) / blocksPerCourse;
        const jy = Math.min(cv, 1 - cv) / courses;
        const inJoint = (vertical && jx < joint) || jy < joint;
        const tone = tones[course * blocksPerCourse + block] - 0.5;
        // Travertine bedding: elongated horizontal grain.
        const g = n1(u, v * grain) - 0.5;
        const fine = n2(u, v) - 0.5;
        const pit = pits > 0 && n2(u * 1.7 + 0.3, v * 3.1) > 1 - pits ? 1 : 0;
        const vein = veins > 0 ? Math.max(0, 1 - Math.abs(n1(u * 2, v * 2) - 0.5) * 40) * veins : 0;
        let k = 1 + tone * vary + g * 0.12 + fine * 0.06 - pit * 0.18 - vein * 0.12;
        let hh = 0.6 + fine * 0.2 - pit * 0.5;
        if (inJoint) { k *= 0.62; hh = 0.27; }
        height[y * size + x] = hh;
        const i = (y * size + x) * 4;
        d[i] = Math.min(255, base[0] * k);
        d[i + 1] = Math.min(255, base[1] * k);
        d[i + 2] = Math.min(255, base[2] * k);
        d[i + 3] = 255;
      }
    }
  });
  return { map: col, normalMap: normalFromHeight(height, size, 2.5) };
}

export function travertine(size = 512) {
  // Roman travertine, "warm, sunny, yellow" (R1 p. 14). Two courses of 2 ft
  // blocks per 4 ft texture repeat, laid in a running bond.
  return ashlar({ size, courses: 2, blocksPerCourse: 1, joint: 0.004, base: [198, 180, 148], vary: 0.10, grain: 6, pits: 0.05, seed: 11 });
}

export function granite(size = 512) {
  // Milford pink granite (R1 p. 19), speckled.
  const tex = ashlar({ size, courses: 2, blocksPerCourse: 1, joint: 0.009, base: [180, 170, 160], vary: 0.06, grain: 1, pits: 0, seed: 23 });
  const speck = rng(5);
  const ctx = tex.map.image.getContext('2d');
  for (let i = 0; i < size * size * 0.08; i++) {
    const x = speck() * size, y = speck() * size;
    const s = speck();
    ctx.fillStyle = s < 0.5 ? 'rgba(70,60,60,0.55)' : s < 0.8 ? 'rgba(235,220,215,0.6)' : 'rgba(150,110,100,0.5)';
    ctx.fillRect(x, y, 1 + speck() * 1.5, 1 + speck() * 1.5);
  }
  tex.map.needsUpdate = true;
  return tex;
}

export function stoneFloor(size = 512) {
  // Large square slabs for the waiting-room and arcade floors.
  return ashlar({ size, courses: 2, blocksPerCourse: 2, joint: 0.003, base: [188, 177, 158], vary: 0.12, grain: 2, pits: 0.02, veins: 0.38, seed: 31 });
}

export function sidewalk(size = 512) {
  // Bluestone flags.
  return ashlar({ size, courses: 2, blocksPerCourse: 2, joint: 0.006, base: [118, 116, 112], vary: 0.18, grain: 2, pits: 0.08, seed: 41, stagger: false });
}

export function asphalt(size = 512) {
  const n = fbm(5, 8, 51), grit=rng(516);
  const height = new Float32Array(size * size);
  const map = canvasTexture(size, (d) => {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const v = n(x / size, y / size);
      const pebble=grit()-.5;
      height[y * size + x] = v*.32+pebble*.07;
      // Sheet asphalt weathered light and dusty, as 2016812426 shows it.
      const k = 86 + v * 23 + pebble*35 + (grit()>.975?38:0);
      const i = (y * size + x) * 4;
      d[i] = k; d[i + 1] = k * 0.96; d[i + 2] = k * 0.9; d[i + 3] = 255;
    }
  });
  return { map, normalMap: normalFromHeight(height, size, .76) };
}

// The concourse floor seen in F2 and F3: square panels of vault lights (glass
// prisms set in concrete, F&O'B p. 199) in a grid of plain concrete. One
// repeat covers a 6 ft panel module (E17).
export function vaultLightFloor(size = 512) {
  // One repeat is one panel module, about 5 ft 3 in: a light concrete band
  // and a square panel of 12 by 12 small square glass lenses that read dark
  // from above (F3 shows this pattern across the concourse floor; E17).
  const n = fbm(4, 8, 61);
  const height = new Float32Array(size * size);
  const lenses = 12, band = 0.049;
  const map = canvasTexture(size, (d) => {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size;
      let k = 0.93 + (n(u, v) - 0.5) * 0.1;
      let r = 198, g = 194, b = 186, hh = 0.5;
      if (u > band && u < 1 - band && v > band && v < 1 - band) {
        const pu = ((u - band) / (1 - 2 * band)) * lenses, pv = ((v - band) / (1 - 2 * band)) * lenses;
        const fu = pu - Math.floor(pu) - 0.5, fv = pv - Math.floor(pv) - 0.5;
        // A square lens with rounded corners, 60 percent of its cell.
        const e = Math.max(Math.abs(fu), Math.abs(fv)) + 0.35 * Math.max(0, Math.min(Math.abs(fu), Math.abs(fv)) - 0.18);
        if (e < 0.3) {
          const tint = 0.9 + 0.2 * n(Math.floor(pu) / 7.1, Math.floor(pv) / 6.3);
          r = 104 * tint; g = 108 * tint; b = 110 * tint; hh = 0.32;
        }
      }
      height[y * size + x] = hh;
      const i = (y * size + x) * 4;
      d[i] = r * k; d[i + 1] = g * k; d[i + 2] = b * k; d[i + 3] = 255;
    }
  });
  return { map, normalMap: normalFromHeight(height, size, 3) };
}

// Octagonal coffers with small squares between, as in the waiting-room vault
// (F1; Gibbs p. 255: plaster coffers about 10 ft). One repeat is one coffer.
export function coffers(size = 512) {
  const n = fbm(4, 4, 71);
  const height = new Float32Array(size * size);
  const map = canvasTexture(size, (d) => {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const u = x / size - 0.5, v = y / size - 0.5;
      const au = Math.abs(u), av = Math.abs(v);
      const oct = Math.max(au, av, (au + av) / 1.38);    // octagon "radius"
      const sq = 1-au-av; // diamonds between octagons
      // Three stepped moldings with a shaded reveal and a lit arris.
      // Keep each profile broad enough to read from the floor.
      const well = sq<0.185;
      const t = well ? (sq-0.076)/0.103 : (oct-0.201)/0.238;
      const steps = well ? 2 : 3;
      const q = Math.max(0, Math.min(steps,t*steps));
      const frac = q-Math.floor(q);
      const ramp = Math.min(1,Math.max(0,(frac-0.15)*3));
      const level = (Math.floor(q)+ramp)/steps;
      const bevel = Math.sin(Math.PI*ramp);
      const lip = Math.exp(-(((frac-0.56)/0.11)**2));
      const reveal = Math.exp(-(((frac-0.15)/0.15)**2));
      const inside = t>0 && t<1;
      const relief = inside ? 0.12*lip-0.29*reveal-0.07*bevel : 0;
      height[y*size+x] = level+(inside?0.045*lip:0);
      const k = (0.755+level*0.26+relief)*(0.97+(n(x/size,y/size)-0.5)*0.09);
      const i = (y * size + x) * 4;
      d[i] = 206 * k; d[i + 1] = 194 * k; d[i + 2] = 170 * k; d[i + 3] = 255;
    }
  });
  return { map, normalMap: normalFromHeight(height, size, 9) };
}

export function concrete(size = 256) {
  const n = fbm(5, 4, 81);
  const height = new Float32Array(size * size);
  const map = canvasTexture(size, (d) => {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const v = n(x / size, y / size);
      height[y * size + x] = v;
      const k = 150 + (v - 0.5) * 40;
      const i = (y * size + x) * 4;
      d[i] = k; d[i + 1] = k * 0.98; d[i + 2] = k * 0.94; d[i + 3] = 255;
    }
  });
  return { map, normalMap: normalFromHeight(height, size, 2) };
}

export function ballast(size = 256) {
  const r = rng(91);
  const height = new Float32Array(size * size);
  const map = canvasTexture(size, (d) => {
    for (let i = 0; i < size * size; i++) {
      const v = r();
      height[i] = v;
      const k = 55 + v * 45;
      d[i * 4] = k; d[i * 4 + 1] = k * 0.95; d[i * 4 + 2] = k * 0.9; d[i * 4 + 3] = 255;
    }
  });
  return { map, normalMap: normalFromHeight(height, size, 3) };
}

// Column drums: horizontal joints only, every 4 ft (granite) or 3 ft 4 in
// (travertine), as built up from stacked drums (E18).
export function graniteDrums(size = 512) {
  return ashlar({ size, courses: 1, blocksPerCourse: 1, joint: 0.004, base: [180, 170, 160], vary: 0.05, grain: 1, pits: 0, seed: 29, vertical: false });
}

export function travertineDrums(size = 512) {
  return ashlar({ size, courses: 1, blocksPerCourse: 1, joint: 0.004, base: [198, 180, 148], vary: 0.08, grain: 6, pits: 0.05, seed: 13, vertical: false });
}

// Fluting for column shafts: 24 concave flutes around the circumference
// (u wraps once around a lathe), plain fillets between them (E14).
export function flutes(size = 512, count = 24) {
  const n = fbm(4, 8, 17);
  const height = new Float32Array(size * size);
  const map = canvasTexture(size, (d) => {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const u = (x / size) * count;
      const f = u - Math.floor(u);
      const inFlute = f > 0.12 && f < 0.88;
      const t = (f - 0.12) / 0.76;
      const depth = inFlute ? Math.sin(t * Math.PI) : 0;
      height[y * size + x] = 1 - depth;
      const k = (0.9 + (n(x / size, y / size) - 0.5) * 0.12) * (1 - depth * 0.12);
      const i = (y * size + x) * 4;
      d[i] = 198 * k; d[i + 1] = 180 * k; d[i + 2] = 148 * k; d[i + 3] = 255;
    }
  });
  return { map, normalMap: normalFromHeight(height, size, 7) };
}

// Glazing between the purlins: sash bars (T-bars) running up the slope, one
// per u-repeat, with faint wire-glass mesh between (F2; F&O'B describes
// skylight frames of bent T-sections; HABS lists wire glass). Returns color,
// glow and opacity maps so the bars stay dark while the glass glows.
export function sashGlass(size = 256) {
  const n = fbm(3, 4, 99);
  const color = canvasTexture(size, (d) => {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size;
      const bar = u < 0.05 || u > 0.97;
      const mesh = (Math.abs(((u * 24) % 1) - 0.5) < 0.04 || Math.abs(((v * 24) % 1) - 0.5) < 0.04) ? 0.92 : 1;
      const k = bar ? 0.16 : (0.93 + (n(u, v) - 0.5) * 0.1) * mesh;
      const i = (y * size + x) * 4;
      d[i] = 236 * k; d[i + 1] = 240 * k; d[i + 2] = 232 * k; d[i + 3] = 255;
    }
  });
  const glow = canvasTexture(size, (d) => {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const u = x / size;
      const bar = u < 0.05 || u > 0.97;
      const i = (y * size + x) * 4;
      const k = bar ? 0 : 255;
      d[i] = d[i + 1] = d[i + 2] = k; d[i + 3] = 255;
    }
  });
  const alpha = canvasTexture(size, (d) => {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const u = x / size;
      const bar = u < 0.05 || u > 0.97;
      const i = (y * size + x) * 4;
      const k = bar ? 255 : 228;
      d[i] = d[i + 1] = d[i + 2] = k; d[i + 3] = 255;
    }
  }, { srgb: false });
  return { map: color, emissiveMap: glow, alphaMap: alpha };
}

// Guastavino tile vaulting: thin flat tiles laid in herringbone, as on the
// concourse's lower vaults (photograph 2016815389; HABS names Guastavino
// for the concourse ceiling). One repeat is about 1.2 m.
export function herringbone(size = 512) {
  const n = fbm(4, 8, 91);
  const height = new Float32Array(size * size);
  const tilesPer = 8;                       // tile lengths per repeat
  const map = canvasTexture(size, (d) => {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const u = (x / size) * tilesPer, v = (y / size) * tilesPer;
      // Rotate 45 degrees and stagger: each tile is 2 units long, 1 wide,
      // alternating direction in a zigzag.
      const a = u + v, b = u - v;
      const col = Math.floor(a);
      const along = col % 2 === 0 ? b : b + 1;
      const fa = a - col, fb = along / 2 - Math.floor(along / 2);
      const joint = Math.min(fa, 1 - fa) < 0.06 || Math.min(fb, 1 - fb) < 0.035;
      const tone = 0.88 + 0.16 * n(Math.floor(a) / 13.7, Math.floor(along / 2) / 9.3);
      const k = joint ? 0.72 : tone * (0.97 + (n(x / size, y / size) - 0.5) * 0.06);
      height[y * size + x] = joint ? 0.3 : 0.6;
      const i = (y * size + x) * 4;
      d[i] = 214 * k; d[i + 1] = 196 * k; d[i + 2] = 168 * k; d[i + 3] = 255;
    }
  });
  return { map, normalMap: normalFromHeight(height, size, 2.5) };
}

// The concourse floor seen from the track level below: steel beams framing
// panels of glass lenses that glow with the daylight coming through
// (2016815393 shows the track-level ceiling bright with them). Matches the
// vault-light floor's module. Returns a color map and a glow map.
export function vaultUnderside(size = 256) {
  const lenses = 12, band = 0.049;
  const lens = (u, v) => {
    if (u <= band || u >= 1 - band || v <= band || v >= 1 - band) return false;
    const pu = ((u - band) / (1 - 2 * band)) * lenses, pv = ((v - band) / (1 - 2 * band)) * lenses;
    const fu = pu - Math.floor(pu) - 0.5, fv = pv - Math.floor(pv) - 0.5;
    return Math.max(Math.abs(fu), Math.abs(fv)) < 0.32;
  };
  const beam = (u, v) => u < 0.03 || u > 0.97 || v < 0.03 || v > 0.97;
  const map = canvasTexture(size, (d) => {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size;
      const i = (y * size + x) * 4;
      const k = beam(u, v) ? 40 : lens(u, v) ? 225 : 120;
      d[i] = k; d[i + 1] = k; d[i + 2] = k * 0.97; d[i + 3] = 255;
    }
  });
  const glow = canvasTexture(size, (d) => {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size;
      const i = (y * size + x) * 4;
      const k = !beam(u, v) && lens(u, v) ? 255 : 0;
      d[i] = d[i + 1] = d[i + 2] = k; d[i + 3] = 255;
    }
  });
  return { map, emissiveMap: glow };
}

// A plain city front, one story high and two window bays wide: wall with a
// little weathering, and two windows with light frames and dark glass. Laid
// in world units over the massing of the buildings around the station, so
// windows run across every face without a box for each (E19).
export function cityFront(size, wall) {
  const [wr, wg, wb] = wall;
  return canvasTexture(size, (d) => {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const u = x / size, v = y / size;
        const i = (y * size + x) * 4;
        const bay = (u * 2) % 1;                       // position within a window bay
        const inFrame = Math.abs(bay - 0.5) < 0.2 && v > 0.26 && v < 0.8;
        const inGlass = Math.abs(bay - 0.5) < 0.16 && v > 0.3 && v < 0.77;
        const n = 0.92 + 0.08 * Math.sin(x * 12.9898 + y * 78.233) * Math.sin(x * 0.7 + y * 1.3);
        let r = wr * n, g = wg * n, b = wb * n;
        if (inFrame) { r = 196; g = 190; b = 178; }
        if (inGlass) { r = 34; g = 38; b = 44; }
        if (v > 0.94) { r *= 0.85; g *= 0.85; b *= 0.85; }   // the floor line
        d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255;
      }
    }
  });
}
