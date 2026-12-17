// Pure walking model: walkable floors, vertical walls and round obstacles.
//
// Coordinates are meters. x runs west from the Seventh Avenue building face,
// z runs north from the Thirty-second Street axis and y is height above the
// Seventh Avenue sidewalk. Nothing here touches the DOM or the renderer, so
// the same model drives the browser and the unit tests.
//
// Floors are simple polygons in plan with a height that is either constant or
// a plane (used for stairs and ramps, which walk as smooth slopes while the
// renderer draws real treads). A walker may only stand on a floor whose height
// lies within its step limits, so it can climb stairs and ramps but can never
// walk off a platform edge, a balustrade or the end of the model.

export const WALKER = Object.freeze({
  radius: 0.28,       // shoulder half-width of a person, m
  eyeHeight: 1.6,     // eye above the floor for an adult of the period, m
  bodyHeight: 1.75,
  stepUp: 0.42,       // highest single rise the walker takes without a slope
  stepDown: 0.42,     // largest drop taken as a step rather than a fall
  walkSpeed: 1.58,    // unhurried adult walking pace, m/s
  briskSpeed: 5.6,
});

const EPS = 1e-9;

export function pointInPolygon(x, z, poly) {
  // Even-odd rule. poly is an array of [x, z] pairs.
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z)) {
      const xCross = xi + ((z - zi) * (xj - xi)) / (zj - zi);
      if (x < xCross) inside = !inside;
    }
  }
  return inside;
}

function bboxOf(poly) {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const [x, z] of poly) {
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (z < z0) z0 = z;
    if (z > z1) z1 = z;
  }
  return { x0, z0, x1, z1 };
}

// Height description: a number for a level floor, or a plane through a point
// {x, z, y} with slopes gx = dy/dx and gz = dy/dz.
function heightFn(h) {
  if (typeof h === 'number') return () => h;
  const { x, z, y, gx = 0, gz = 0 } = h;
  return (px, pz) => y + gx * (px - x) + gz * (pz - z);
}

// A pair of signed 16-bit cell coordinates fits in an exact number.
// Keep distant cells distinct if a caller uses an unusually fine grid.
function cell(x,z) {
  return Math.abs(x) < 32768 && Math.abs(z) < 32768 ? x*65536 + z : `${x},${z}`;
}

export class WalkWorld {
  constructor(cellSize = 4) {
    this.cellSize = cellSize;
    this.floors = [];
    this.walls = [];
    this.circles = [];
    this._floorGrid = new Map();
    this._wallGrid = new Map();
  }

  _cells(b, pad, fn) {
    const s = this.cellSize;
    const cx0 = Math.floor((b.x0 - pad) / s), cx1 = Math.floor((b.x1 + pad) / s);
    const cz0 = Math.floor((b.z0 - pad) / s), cz1 = Math.floor((b.z1 + pad) / s);
    for (let cx = cx0; cx <= cx1; cx++) for (let cz = cz0; cz <= cz1; cz++) fn(cell(cx,cz));
  }

  _cellKey(x, z) {
    return cell(Math.floor(x / this.cellSize),Math.floor(z / this.cellSize));
  }

  addFloor(poly, height, name = 'floor') {
    if (!Array.isArray(poly) || poly.length < 3) throw new Error(`floor ${name}: polygon needs at least 3 points`);
    const floor = { poly, height, at: heightFn(height), name, bbox: bboxOf(poly) };
    this.floors.push(floor);
    this._cells(floor.bbox, 0, (k) => {
      let list = this._floorGrid.get(k);
      if (!list) this._floorGrid.set(k, (list = []));
      list.push(floor);
    });
    return floor;
  }

  addRectFloor(x0, z0, x1, z1, height, name) {
    return this.addFloor([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], height, name);
  }

  // A wall is a vertical segment from (ax, az) to (bx, bz) spanning y0..y1.
  addWall(ax, az, bx, bz, y0, y1, name = 'wall') {
    if (!(y1 > y0)) throw new Error(`wall ${name}: y1 must exceed y0`);
    const wall = { kind: 'segment', ax, az, bx, bz, y0, y1, name, bbox: bboxOf([[ax, az], [bx, bz]]) };
    this.walls.push(wall);
    this._cells(wall.bbox, 1, (k) => {
      let list = this._wallGrid.get(k);
      if (!list) this._wallGrid.set(k, (list = []));
      list.push(wall);
    });
    return wall;
  }

  addPolyline(points, y0, y1, name, closed = false) {
    for (let i = 0; i + 1 < points.length; i++) {
      this.addWall(points[i][0], points[i][1], points[i + 1][0], points[i + 1][1], y0, y1, name);
    }
    if (closed && points.length > 2) {
      const a = points[points.length - 1], b = points[0];
      this.addWall(a[0], a[1], b[0], b[1], y0, y1, name);
    }
  }

  addBox(x0, z0, x1, z1, y0, y1, name = 'box') {
    this.addPolyline([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, name, true);
  }

  addCircle(x, z, r, y0, y1, name = 'column') {
    const c = { kind: 'circle', x, z, r, y0, y1, name, bbox: { x0: x - r, z0: z - r, x1: x + r, z1: z + r } };
    this.circles.push(c);
    this._cells(c.bbox, 1, (k) => {
      let list = this._wallGrid.get(k);
      if (!list) this._wallGrid.set(k, (list = []));
      list.push(c);
    });
    return c;
  }

  // Highest floor under (x, z) that a walker whose feet are at y can stand
  // on. Floors above y + up or below y - down are ignored.
  floorAt(x, z, y, up = WALKER.stepUp, down = WALKER.stepDown) {
    const list = this._floorGrid.get(this._cellKey(x, z));
    if (!list) return null;
    let best = null;
    let bestH = -Infinity;
    for (const f of list) {
      const b = f.bbox;
      if (x < b.x0 - EPS || x > b.x1 + EPS || z < b.z0 - EPS || z > b.z1 + EPS) continue;
      if (!pointInPolygon(x, z, f.poly)) continue;
      const h = f.at(x, z);
      if (h > y + up + EPS || h < y - down - EPS) continue;
      if (h > bestH) {
        bestH = h;
        best = f;
      }
    }
    return best ? { floor: best, y: bestH } : null;
  }

  // Any floor at all under (x, z) regardless of the walker's height: used to
  // place a newly arriving visitor.
  highestFloorAt(x, z, below = Infinity) {
    const list = this._floorGrid.get(this._cellKey(x, z)) || [];
    let best = null;
    for (const f of list) {
      if (!pointInPolygon(x, z, f.poly)) continue;
      const h = f.at(x, z);
      if (h <= below && (!best || h > best.y)) best = { floor: f, y: h };
    }
    return best;
  }

  _pushOut(p, feetY, r, bodyHeight) {
    // Resolve overlaps with walls and columns that share the walker's body
    // span. Returns true when anything moved the walker.
    const list = this._wallGrid.get(this._cellKey(p.x, p.z));
    if (!list) return false;
    let moved = false;
    const lo = feetY + WALKER.stepUp * 0.5;
    const hi = feetY + bodyHeight;
    for (const w of list) {
      if (w.y1 <= lo || w.y0 >= hi) continue;
      let cx, cz, rr;
      if (w.kind === 'circle') {
        cx = w.x; cz = w.z; rr = r + w.r;
      } else {
        const dx = w.bx - w.ax, dz = w.bz - w.az;
        const len2 = dx * dx + dz * dz;
        let t = len2 > EPS ? ((p.x - w.ax) * dx + (p.z - w.az) * dz) / len2 : 0;
        t = Math.max(0, Math.min(1, t));
        cx = w.ax + t * dx; cz = w.az + t * dz; rr = r;
      }
      let ox = p.x - cx, oz = p.z - cz;
      if (ox*ox + oz*oz >= rr*rr) continue;
      let d = Math.hypot(ox, oz);
      if (d >= rr) continue;
      if (d < EPS) {
        // Exactly on the obstacle: push along the segment normal.
        if (w.kind === 'circle') { ox = 1; oz = 0; } else { ox = -(w.bz - w.az); oz = w.bx - w.ax; }
        d = Math.hypot(ox, oz);
        p.x = cx + (ox / d) * rr;
        p.z = cz + (oz / d) * rr;
      } else {
        p.x = cx + (ox / d) * rr;
        p.z = cz + (oz / d) * rr;
      }
      moved = true;
    }
    return moved;
  }

  // Move a walker {x, y, z} by a horizontal displacement. Returns the new
  // state; the input is not modified. Large moves are split into sub-steps no
  // longer than half the walker's radius so it cannot tunnel through a wall.
  move(state, dx, dz, walker = WALKER) {
    const r = walker.radius;
    const dist = Math.hypot(dx, dz);
    const steps = Math.max(1, Math.ceil(dist / (r * 0.5)));
    let p = { x: state.x, y: state.y, z: state.z };
    const sx = dx / steps, sz = dz / steps;
    for (let i = 0; i < steps; i++) {
      const next = this._step(p, sx, sz, walker);
      if (!next) break;
      p = next;
    }
    return p;
  }

  _tryAt(p, x, z, walker) {
    const q = { x, y: p.y, z };
    let settled = false;
    for (let k = 0; k < 4; k++) {
      if (!this._pushOut(q, q.y, walker.radius, walker.bodyHeight)) { settled = true; break; }
    }
    const f = this.floorAt(q.x, q.z, p.y, walker.stepUp, walker.stepDown);
    if (!f) return null;
    if (settled && f.y === p.y) return q;
    q.y = f.y;
    // Re-check walls at the new height (a stair may have lifted the walker
    // into the span of a different wall).
    this._pushOut(q, q.y, walker.radius, walker.bodyHeight);
    const g = this.floorAt(q.x, q.z, q.y, walker.stepUp, walker.stepDown);
    if (!g) return null;
    q.y = g.y;
    return q;
  }

  _step(p, sx, sz, walker) {
    return (
      this._tryAt(p, p.x + sx, p.z + sz, walker) ||
      // Slide along whichever axis remains open, as a person does when
      // brushing along a wall or the edge of a platform.
      (Math.abs(sx) > EPS ? this._tryAt(p, p.x + sx, p.z, walker) : null) ||
      (Math.abs(sz) > EPS ? this._tryAt(p, p.x, p.z + sz, walker) : null)
    );
  }
}
