// Shape helpers shared by the area builders: walls with arched openings,
// height-field vaults and simple turned profiles. All inputs are meters.
import * as THREE from 'three';

// A vertical wall in the plane x = const (facing +x or -x) or z = const,
// spanning u0..u1 along the wall and y0..y1, with openings cut through it.
// Openings: { u0, u1, y0, y1, arch: true|false } where an arched opening has a
// semicircular head whose springing is at y1 - (u1 - u0) / 2.
export function wallWithOpenings(kit, key, { axis, at, u0, u1, y0, y1, thickness, openings = [], collide = true, name = 'wall' }) {
  const shape = new THREE.Shape();
  shape.moveTo(u0, y0);
  shape.lineTo(u1, y0);
  shape.lineTo(u1, y1);
  shape.lineTo(u0, y1);
  shape.lineTo(u0, y0);
  // Openings that cannot be cut fail here rather than leaving the wall
  // silently solid: each must lie inside the wall, and an arch needs at least
  // half its width in height for its semicircle.
  const eps = 1e-6;
  for (const o of openings) {
    const where = `${name}: opening ${o.u0.toFixed(2)}..${o.u1.toFixed(2)} x ${o.y0.toFixed(2)}..${o.y1.toFixed(2)}`;
    if (!(o.u1 > o.u0 && o.y1 > o.y0)) throw new Error(`${where} is empty`);
    if (o.u0 < Math.min(u0, u1) - eps || o.u1 > Math.max(u0, u1) + eps || o.y0 < y0 - eps || o.y1 > y1 + eps) throw new Error(`${where} lies outside the wall`);
    if (o.arch && (o.u1 - o.u0) / 2 > o.y1 - o.y0 + eps) throw new Error(`${where}: an arch this wide needs ${((o.u1 - o.u0) / 2).toFixed(2)} of height`);
  }
  for (const o of openings) {
    const h = new THREE.Path();
    const r = (o.u1 - o.u0) / 2;
    if (o.arch) {
      const spring = o.y1 - r;
      h.moveTo(o.u0, o.y0);
      h.lineTo(o.u1, o.y0);
      h.lineTo(o.u1, spring);
      h.absarc((o.u0 + o.u1) / 2, spring, r, 0, Math.PI, false);
      h.lineTo(o.u0, o.y0);
    } else {
      h.moveTo(o.u0, o.y0);
      h.lineTo(o.u1, o.y0);
      h.lineTo(o.u1, o.y1);
      h.lineTo(o.u0, o.y1);
      h.lineTo(o.u0, o.y0);
    }
    shape.holes.push(h);
  }
  const g = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 24 });
  // Shape space: (u, y) with extrusion along +z. Map to the wall plane.
  if (axis === 'x') {
    // Wall plane x = at .. at + thickness, u runs along z.
    // rotateY(-90 deg) maps shape (u, y, t) to world (-t, y, u).
    g.rotateY(-Math.PI / 2);
    g.translate(at + thickness, 0, 0);
  } else {
    g.translate(0, 0, at);     // wall plane z = at .. at + thickness, u runs along x
  }
  kit.add(key, g);
  if (collide) {
    // Collision follows the solid parts of the wall. Across each stretch of
    // the face between opening edges, every height not inside an opening is
    // solid: so an opening is passable above its sill and below its head,
    // whether its sill is at the wall's foot or at a floor higher up (a
    // doorway onto a bridge), while a window blocks below its sill. Arches
    // count as open up to their crown.
    const cuts = [...new Set([u0, u1, ...openings.flatMap((o) => [o.u0, o.u1])])].sort((a, b) => a - b);
    const box = (a, b, ya, yb) => {
      if (b - a < 1e-3 || yb - ya < 1e-3) return;
      if (axis === 'x') kit.walk.addBox(at, a, at + thickness, b, ya, yb, name);
      else kit.walk.addBox(a, at, b, at + thickness, ya, yb, name);
    };
    for (let i = 0; i + 1 < cuts.length; i++) {
      const a = cuts[i], b = cuts[i + 1], mid = (a + b) / 2;
      const open = openings.filter((o) => o.u0 <= mid && mid <= o.u1).map((o) => [o.y0, o.y1]).sort((p, q) => p[0] - q[0]);
      let y = y0;
      for (const [oa, ob] of open) {
        box(a, b, y, oa);
        y = Math.max(y, ob);
      }
      box(a, b, y, y1);
    }
  }
  return g;
}

// A vault as a height field over a rectangle, seen from below. height(x, z)
// returns the ceiling height or null where the vault does not exist. normal
// is computed from the height field. uv(x, z, y) gives texture coordinates.
export function heightVault(kit, key, { x0, x1, z0, z1, step, height, uv, shadow = true }) {
  const nx = Math.max(2, Math.ceil((x1 - x0) / step));
  const nz = Math.max(2, Math.ceil((z1 - z0) / step));
  const hs = new Float32Array((nx + 1) * (nz + 1));
  const ok = new Uint8Array((nx + 1) * (nz + 1));
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = x0 + ((x1 - x0) * i) / nx, z = z0 + ((z1 - z0) * j) / nz;
    const h = height(x, z);
    const k = j * (nx + 1) + i;
    if (h !== null && Number.isFinite(h)) { hs[k] = h; ok[k] = 1; }
  }
  const pos = [], nor = [], uvs = [];
  const eps = step * 0.25;
  const normalAt = (x, z) => {
    const h0 = height(x, z);
    const hx = height(x + eps, z) ?? height(x - eps, z);
    const hz = height(x, z + eps) ?? height(x, z - eps);
    const sx = height(x + eps, z) !== null ? 1 : -1;
    const sz = height(x, z + eps) !== null ? 1 : -1;
    const dx = ((hx ?? h0) - h0) / (eps * sx);
    const dz = ((hz ?? h0) - h0) / (eps * sz);
    const v = new THREE.Vector3(dx, -1, dz).normalize(); // facing down
    return v;
  };
  const push = (i, j) => {
    const x = x0 + ((x1 - x0) * i) / nx, z = z0 + ((z1 - z0) * j) / nz;
    const y = hs[j * (nx + 1) + i];
    pos.push(x, y, z);
    const n = normalAt(x, z);
    nor.push(n.x, n.y, n.z);
    const t = uv ? uv(x, z, y) : [x, z];
    uvs.push(t[0], t[1]);
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
    if (!(ok[a] && ok[b] && ok[c] && ok[d])) continue;
    // Two triangles, wound to face downward.
    push(i, j); push(i + 1, j); push(i, j + 1);
    push(i + 1, j); push(i + 1, j + 1); push(i, j + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  kit.add(key, g, { uv: 'keep', shadow });
  return g;
}

// Half-ellipse arch profile: height above springing at horizontal offset d
// from the arch center, for half-span a and rise r. Null outside the span.
export function ellipseArch(d, a, r) {
  const t = d / a;
  if (t <= -1 || t >= 1) return null;
  return r * Math.sqrt(1 - t * t);
}

// A turned solid (column, baluster, lamp) from a profile of [radius, y]
// pairs, placed at (x, z).
export function lathe(kit, key, x, z, profile, segments = 32, { uv = 'world', vRepeat = 1, shadow = true } = {}) {
  const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(0.0001, r), y));
  const g = new THREE.LatheGeometry(pts, segments);
  if (uv === 'keep' && vRepeat !== 1) {
    const a = g.attributes.uv;
    for (let i = 0; i < a.count; i++) a.setY(i, a.getY(i) * vRepeat);
  }
  g.translate(x, 0, z);
  kit.add(key, g, { uv, shadow });
  return g;
}
