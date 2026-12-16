// Plan map. Drawn from the walking model itself, so it always shows exactly
// where a visitor can go: floors are filled, walls and columns outlined.
// Seventh Avenue is at the bottom and Eighth Avenue at the top, so the walk
// from the street reads upward; north along the Manhattan grid (33rd Street)
// is to the right. Separate the exit concourse from the tracks and the station above.

const FT = 0.3048;
// Plan extent in meters: x runs west from the Seventh Avenue facade, z north.
export const PLAN_BOUNDS = Object.freeze({ x0: -42, x1: 268, z0: -93, z1: 129 });
// Floors below this height belong to the track level.
export const TRACK_LEVEL_BELOW = -10;
export const EXIT_LEVEL_BELOW = -8;

// Screen transform for a canvas of w by h pixels. Returns forward and
// inverse functions; up on the screen is west (+x), right is north (+z).
export function planTransform(w, h, b = PLAN_BOUNDS, pad = 14) {
  const s = Math.min((w - 2 * pad) / (b.z1 - b.z0), (h - 2 * pad) / (b.x1 - b.x0));
  const ox = w / 2 - ((b.z0 + b.z1) / 2) * s;
  const oy = h / 2 + ((b.x0 + b.x1) / 2) * s;
  return {
    scale: s,
    toScreen: (x, z) => [ox + z * s, oy - x * s],
    toPlan: (px, py) => [(oy - py) / s, (px - ox) / s],
  };
}

export const levelOf = (y) => (y < TRACK_LEVEL_BELOW ? 'tracks' : y < EXIT_LEVEL_BELOW ? 'exit' : 'station');

// Representative height of a floor: its height at the polygon's centroid.
function floorHeight(f) {
  let cx = 0, cz = 0;
  for (const [x, z] of f.poly) { cx += x; cz += z; }
  return f.at(cx / f.poly.length, cz / f.poly.length);
}

const LABELS = [
  // [text, x ft, z ft, level, rotate]
  ['SEVENTH AVENUE', -95, 0, 'station', false],
  ['EIGHTH AVENUE', 850, 0, 'station', false],
  ['31st STREET', 265, -258, 'station', true],
  ['33rd STREET', 265, 258, 'station', true],
  ['Arcade', 170, 0, 'station', true],
  ['Waiting room', 407, 0, 'station', true],
  ['Concourse', 640, 0, 'station', true],
  ['Exit concourse', 602, 0, 'exit', false],
  ['Moving stair', 407, 334, 'exit', true],
  ['Moving stair', 407, 334, 'station', true],
  ['Platforms and tracks', 600, 0, 'tracks', true],
];

export class PlanMap {
  constructor(section, canvas, walk, { onGo, placards = () => [] } = {}) {
    this.section = section;
    this.canvas = canvas;
    this.walk = walk;
    this.onGo = onGo;
    this.placards = placards;
    this.cache = new Map();
    this.level = 'station';
    canvas.addEventListener('click', (e) => this._click(e));
  }

  get open() { return !this.section.hidden; }

  toggle(force) {
    const open = force ?? !this.open;
    this.section.hidden = !open;
    if (open) document.exitPointerLock?.();
    return open;
  }

  _base(level) {
    if (this.cache.has(level)) return this.cache.get(level);
    const { width: w, height: h } = this.canvas;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    const t = planTransform(w, h);
    g.fillStyle = '#17140f';
    g.fillRect(0, 0, w, h);
    const path = (poly) => {
      g.beginPath();
      poly.forEach(([x, z], i) => { const [px, py] = t.toScreen(x, z); if (i) g.lineTo(px, py); else g.moveTo(px, py); });
      g.closePath();
    };
    // Floors of the other level, faintly, then this level's floors.
    for (const pass of ['other', 'this']) {
      for (const f of this.walk.floors) {
        const mine = levelOf(floorHeight(f)) === level;
        if ((pass === 'this') !== mine) continue;
        path(f.poly);
        g.fillStyle = mine ? '#8d8068' : '#2a251e';
        g.fill();
      }
    }
    const inLevel = (y0, y1) => (level === 'tracks' ? y0 < TRACK_LEVEL_BELOW : level === 'exit' ? y0 < EXIT_LEVEL_BELOW && y1 > TRACK_LEVEL_BELOW : y1 > EXIT_LEVEL_BELOW);
    g.strokeStyle = '#efe6d2';
    g.lineWidth = 1.2;
    for (const wl of this.walk.walls) {
      if (!inLevel(wl.y0, wl.y1)) continue;
      const [ax, ay] = t.toScreen(wl.ax, wl.az), [bx, by] = t.toScreen(wl.bx, wl.bz);
      g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
    }
    g.fillStyle = '#efe6d2';
    for (const cl of this.walk.circles) {
      if (!inLevel(cl.y0, cl.y1)) continue;
      const [px, py] = t.toScreen(cl.x, cl.z);
      g.beginPath(); g.arc(px, py, Math.max(1.2, cl.r * t.scale), 0, Math.PI * 2); g.fill();
    }
    g.font = '13px Georgia, "Times New Roman", serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const [text, xf, zf, lv, rot] of LABELS) {
      if (lv !== level && !/AVENUE|STREET/.test(text)) continue;
      const [px, py] = t.toScreen(xf * FT, zf * FT);
      g.save();
      g.translate(px, py);
      if (rot) g.rotate(-Math.PI / 2);
      g.fillStyle = 'rgba(23, 20, 15, 0.75)';
      const wText = g.measureText(text).width;
      g.fillRect(-wText / 2 - 4, -9, wText + 8, 18);
      g.fillStyle = '#f4ecd8';
      g.fillText(text, 0, 0);
      g.restore();
    }
    // Grid north (the Manhattan grid, 29 degrees east of true north).
    g.fillStyle = '#f4ecd8';
    g.textAlign = 'left';
    g.fillText('N →', w - 46, 18);
    this.cache.set(level, c);
    return c;
  }

  // Redraw the visitor's level with the marker at (x, y, z) looking along yaw.
  draw(x, y, z, yaw) {
    if (!this.open) return;
    this.level = levelOf(y);
    const g = this.canvas.getContext('2d');
    g.drawImage(this._base(this.level), 0, 0);
    const t = planTransform(this.canvas.width, this.canvas.height);
    g.fillStyle = '#d9b46a';
    for (const p of this.placards()) {
      if (p.y === null || levelOf(p.y) !== this.level) continue;
      const [px, py] = t.toScreen(p.x, p.z);
      g.beginPath(); g.arc(px, py, 3, 0, Math.PI * 2); g.fill();
    }
    // Look direction in the plan is (-sin yaw, -cos yaw); on screen that is
    // (dz, -dx) because right is +z and up is +x.
    const [px, py] = t.toScreen(x, z);
    const a = Math.atan2(Math.sin(yaw), -Math.cos(yaw));
    g.save();
    g.translate(px, py);
    g.rotate(a);
    g.beginPath();
    g.moveTo(11, 0); g.lineTo(-7, 7); g.lineTo(-3, 0); g.lineTo(-7, -7); g.closePath();
    g.fillStyle = '#ff5a36';
    g.strokeStyle = '#17140f';
    g.lineWidth = 2;
    g.stroke(); g.fill();
    g.restore();
  }

  _click(e) {
    const r = this.canvas.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * this.canvas.width;
    const py = ((e.clientY - r.top) / r.height) * this.canvas.height;
    const [x, z] = planTransform(this.canvas.width, this.canvas.height).toPlan(px, py);
    this.onGo?.(x, z, this.level);
  }
}
