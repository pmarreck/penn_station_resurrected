// Steelwork generators for the concourse: double-latticed columns, cantilever
// arch trusses, groin trusses and glazing bars. Thousands of small members
// share one instanced box per material, so each rivet-line of lattice can be
// drawn without a separate mesh (F&O'B pp. 197-201; Plates LXIX-LXX; E07).
import * as THREE from 'three';
import { barMatrix } from './kit.js';

const _m = new THREE.Matrix4();
const _s = new THREE.Matrix4();

export class BarSet {
  // shadow: whether the members cast sun shadows. caps: keep the end faces;
  // long thin members almost never show them, so by default they are dropped
  // (a third of the triangles).
  constructor(material, name, { shadow = true, caps = false } = {}) {
    this.material = material;
    this.name = name;
    this.shadow = shadow;
    this.caps = caps;
    this.matrices = [];
    this.straps = [];
  }
  add(a, b, w, d) {
    const len = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    if (len < 1e-4) return;
    barMatrix(a, b, len, _m);
    _s.makeScale(w, len, d);
    this.matrices.push(_m.clone().multiply(_s));
  }
  // Flat iron crossing a panel. Its broad face lies in the panel,
  // with the two sides sharing one pair of triangles.
  strap(a,b,width) {
    const length=Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z);
    if (length<1e-4) return;
    this.straps.push(barMatrix(a,b,length).scale(new THREE.Vector3(1,length,width)));
  }
  get count() {
    return this.matrices.length+this.straps.length;
  }
  build() {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    if (!this.caps) {
      // BoxGeometry faces run +x, -x, +y, -y, +z, -z; members lie along y.
      const idx = Array.from(geo.index.array);
      geo.setIndex([...idx.slice(0, 12), ...idx.slice(24)]);
      geo.clearGroups();
    }
    const mesh = new THREE.InstancedMesh(geo, this.material, this.matrices.length);
    this.matrices.forEach((mm, i) => mesh.setMatrixAt(i, mm));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = this.shadow;
    mesh.receiveShadow = true;
    mesh.name = this.name;
    mesh.computeBoundingSphere();
    if (this.straps.length) {
      const flat=this.material.clone();
      flat.side=THREE.DoubleSide;
      const plate=new THREE.PlaneGeometry(1,1).rotateY(Math.PI/2);
      const lattice=new THREE.InstancedMesh(plate,flat,this.straps.length);
      this.straps.forEach((matrix,i)=>lattice.setMatrixAt(i,matrix));
      lattice.name=this.name+' lattice';
      lattice.receiveShadow=true;
      lattice.castShadow=this.shadow;
      lattice.computeBoundingSphere();
      mesh.add(lattice);
    }
    return mesh;
  }
}

const v = (x, y, z) => ({ x, y, z });
const lerp = (a, b, t) => v(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t);
const offset = (p, d) => v(p.x + d.x, p.y + d.y, p.z + d.z);

// A lattice girder between two chord polylines that run side by side
// (same number of points). Both faces get chords and crossed lattice bars,
// `width` apart out of the girder's plane along `side` (a unit vector).
export function latticeBetween(bars, inner, outer, side, width, { chord = 0.16, bar = 0.07, double = true, panel = 1 } = {}) {
  const faces = [-width / 2, width / 2];
  for (const f of faces) {
    const o = v(side.x * f, side.y * f, side.z * f);
    for (let i = 0; i + 1 < inner.length; i++) {
      bars.add(offset(inner[i], o), offset(inner[i + 1], o), chord, chord);
      bars.add(offset(outer[i], o), offset(outer[i + 1], o), chord, chord);
      if (i % panel === 0) {
        const j = Math.min(i + panel, inner.length - 1);
        bars.strap(offset(inner[i], o), offset(outer[j], o), bar*0.75);
        if (double) bars.strap(offset(outer[i], o), offset(inner[j], o), bar*0.75);
      }
    }
  }
  // Ties across the two faces at every few panels.
  for (let i = 0; i < inner.length; i += 4) {
    const a = offset(inner[i], v(side.x * -width / 2, side.y * -width / 2, side.z * -width / 2));
    const b = offset(inner[i], v(side.x * width / 2, side.y * width / 2, side.z * width / 2));
    bars.add(a, b, bar, bar);
  }
}

// Built-up column: four corner angles, double lattice on all four faces and
// horizontal diaphragms (F&O'B: four 8 x 8 in angles, double-latticed,
// diaphragms about every 10 ft). Square of side s (m), from y0 to y1.
export function latticeColumn(bars, x, z, y0, y1, s, { angle = 0.2, spacing = 0.46, diaphragm = 3.05 } = {}) {
  const h = s / 2;
  const corners = [[-h, -h], [h, -h], [h, h], [-h, h]];
  for (const [cx, cz] of corners) {
    // Each angle as two plates forming an L toward the column center.
    const sx = Math.sign(cx), sz = Math.sign(cz);
    bars.add(v(x + cx - (sx * angle) / 2, y0, z + cz), v(x + cx - (sx * angle) / 2, y1, z + cz), angle, 0.025);
    bars.add(v(x + cx, y0, z + cz - (sz * angle) / 2), v(x + cx, y1, z + cz - (sz * angle) / 2), 0.025, angle);
  }
  const n = Math.max(1, Math.round((y1 - y0) / spacing));
  const dy = (y1 - y0) / n;
  for (let f = 0; f < 4; f++) {
    const [ax, az] = corners[f];
    const [bx, bz] = corners[(f + 1) % 4];
    for (let i = 0; i < n; i++) {
      const ya = y0 + i * dy, yb = ya + dy;
      bars.strap(v(x + ax, ya, z + az), v(x + bx, yb, z + bz), 0.051);
      bars.strap(v(x + bx, ya, z + bz), v(x + ax, yb, z + az), 0.051);
    }
  }
  for (let y = y0 + diaphragm; y < y1 - 0.3; y += diaphragm) {
    for (let f = 0; f < 4; f++) {
      const [ax, az] = corners[f];
      const [bx, bz] = corners[(f + 1) % 4];
      bars.add(v(x + ax, y, z + az), v(x + bx, y, z + bz), 0.12, 0.12);
    }
  }
}

// Points along a half-ellipse arch in the vertical plane through `origin`
// with horizontal unit vector u: P(t) = origin + u * a cos(t) + up * r sin(t).
export function ellipsePoint(origin, u, a, r, t) {
  return v(origin.x + u.x * a * Math.cos(t), origin.y + r * Math.sin(t), origin.z + u.z * a * Math.cos(t));
}

// A cantilever arch truss spanning between two columns, as drawn on Plate
// LXX. The intrados springs from the column faces and its branches drop to
// the column caps; the extrados is a wider ellipse that lands on each
// column's upward continuation, so the truss is deep at the columns and
// shallow (about 2 ft) at the crown.
export function archTruss(bars, { center, u, halfSpan, springY, rise, capY, columnHalf, crownDepth, flare, width, panels = 64, double = true }) {
  const ai = halfSpan - flare;                 // intrados half-span
  const ae = halfSpan * 1.12;                  // extrados ellipse half-span
  const re = rise + crownDepth;
  // Seat circular inner arches under the common crown, on longer
  // vertical branches for the narrower outer bays.
  const origin = v(center.x, springY + rise - ai, center.z);
  const inner = [], outer = [];
  for (let i = 0; i <= panels; i++) {
    const t = (i / panels) * Math.PI;
    const p = ellipsePoint(origin, u, ai, ai, t);
    // Extrados point on the same radial-ish line: pick the extrados angle
    // with the same horizontal position, clipped at the column line.
    const du = Math.cos(t) * ai;
    const uu = Math.sign(du) * Math.min(Math.abs(du) * (halfSpan / ai), halfSpan);
    const ye = springY + re * Math.sqrt(Math.max(0, 1 - (uu / ae) ** 2));
    inner.push(p);
    outer.push(v(origin.x + u.x * uu, ye, origin.z + u.z * uu));
  }
  const side = v(-u.z, 0, u.x);
  latticeBetween(bars, inner, outer, side, width, { double, panel: 1 });
  // Branches: continue each intrados down to the column cap.
  for (const end of [0, panels]) {
    const p = inner[end];
    const sgn = end === 0 ? 1 : -1;
    const cap = v(origin.x + u.x * sgn * (halfSpan - columnHalf * 0.6), capY, origin.z + u.z * sgn * (halfSpan - columnHalf * 0.6));
    const steps = 6;
    const pts = [], posts = [];
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      // Ease so the branch leaves the column vertically and meets the arch
      // tangentially.
      const e = t * t;
      pts.push(v(cap.x + (p.x - cap.x) * e, cap.y + (p.y - cap.y) * t, cap.z + (p.z - cap.z) * e));
      const post = v(origin.x + u.x * sgn * halfSpan, cap.y + (outer[end].y - cap.y) * t, origin.z + u.z * sgn * halfSpan);
      posts.push(post);
    }
    latticeBetween(bars, pts, posts, side, width, { double, panel: 1 });
  }
  return { inner, outer };
}

// A groin truss along the diagonal of a groined bay, following the groin
// (intrados) from corner to corner, deeper toward the apex (F&O'B: about
// 17 ft at the apex). heightAt(x, z) gives the vault (glass) height.
export function groinTruss(bars, { a, b, heightAt, capY, apexDepth, springDepth, width, panels = 48 }) {
  const inner = [], outer = [];
  for (let i = 0; i <= panels; i++) {
    // The lower chord continues down to the springers. Following the
    // clipped glass here would leave a shallow arc high above the caps.
    const angle = Math.PI*i/panels;
    const t = (1-Math.cos(angle))/2;
    const x = a.x + (b.x-a.x)*t, z = a.z + (b.z-a.z)*t;
    const h = heightAt(x,z);
    const crest = heightAt((a.x+b.x)/2,(a.z+b.z)/2) - springDepth*0.6;
    const bottom = capY+(crest-capY)*Math.sin(angle);
    inner.push(v(x,bottom,z));
    outer.push(v(x, Math.max(h,bottom+springDepth+(apexDepth-springDepth)*Math.sin(angle)**2),z));
  }
  const dx = b.x - a.x, dz = b.z - a.z;
  const l = Math.hypot(dx, dz);
  latticeBetween(bars, inner, outer, v(-dz / l, 0, dx / l), width, { double: false, panel: 1 });
  return { inner, outer };
}

// Glazing members over a height-field vault: lines of constant x and lines
// of constant z, sampled along the surface and kept only where `owns(x, z)`
// says the line's own barrel forms the surface (so bars stop at the groins).
export function glazingGrid(bars, { x0, x1, z0, z1, heightAt, along, every, step, owns, w, d, drop = 0.05 }) {
  const lines = [];
  if (along === 'x') {
    for (let z = z0; z <= z1 + 1e-6; z += every) lines.push({ fixed: z, from: x0, to: x1, axis: 'x' });
  } else {
    for (let x = x0; x <= x1 + 1e-6; x += every) lines.push({ fixed: x, from: z0, to: z1, axis: 'z' });
  }
  for (const L of lines) {
    const sample = s => {
      const x = L.axis === 'x' ? s : L.fixed;
      const z = L.axis === 'x' ? L.fixed : s;
      const h = heightAt(x, z);
      return h === null || (owns && !owns(x, z)) ? null : v(x, h - drop, z);
    };
    // Find the intersection on either side of a break. Keep every
    // curved segment, but batch a straight purlin as one piece.
    let last = sample(L.from), start = last;
    const count = Math.ceil((L.to - L.from) / step);
    let previous = L.from;
    for (let i = 1; i <= count; i++) {
      const s = i === count ? L.to : L.from + i * step;
      const next = sample(s);
      if (!!next !== !!last) {
        let inside = last ? previous : s, outside = last ? s : previous;
        for (let k = 0; k < 11; k++) {
          const mid = (inside + outside) / 2;
          if (sample(mid)) inside = mid;
          else outside = mid;
        }
        const end = sample(inside);
        if (last) {
          if (start !== last && end.y !== last.y) {
            bars.add(start, last, w, d);
            start = last;
          }
          bars.add(start, end, w, d);
          start = null;
        } else start = end;
      } else if (last && (last.y !== start.y || last.y !== next.y)) {
        if (start !== last) bars.add(start, last, w, d);
        start = last;
      }
      last = next;
      previous = s;
    }
    if (last && last !== start) bars.add(start, last, w, d);
  }
}
