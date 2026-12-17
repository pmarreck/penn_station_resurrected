// Geometry kit: builders add shapes by material, and the kit merges them into
// one mesh per material when the station is complete. Solid shapes that a
// visitor could reach also register walls or floors in the walking model, so
// what you see and what stops you come from the same call.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const sectionOrder={street:0, columns:1, halls:3, tracks:4};
const rank=g=>sectionOrder[g.userData.section] ?? 2;
const tmpN = new THREE.Vector3();

// Planar UVs in meters from the dominant normal axis, scaled per material so
// stone joints and tiles keep their real size on every surface.
export function worldUV(geometry, metersPerRepeat = 1, offset = [0, 0]) {
  const pos = geometry.attributes.position;
  const nor = geometry.attributes.normal;
  const uv = new Float32Array(pos.count * 2);
  const k = 1 / metersPerRepeat;
  for (let i = 0; i < pos.count; i++) {
    tmpN.fromBufferAttribute(nor, i);
    const ax = Math.abs(tmpN.x), ay = Math.abs(tmpN.y), az = Math.abs(tmpN.z);
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    let u, v;
    if (ay >= ax && ay >= az) { u = x; v = z; }
    else if (ax >= az) { u = z; v = y; }
    else { u = x; v = y; }
    uv[i * 2] = u * k + offset[0];
    uv[i * 2 + 1] = v * k + offset[1];
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geometry;
}

// Matrix taking a unit box's +y axis onto the segment a-b. The local x axis
// stays horizontal (normal to the vertical plane through the segment), so a
// bar's width w is its thickness out of that plane and its depth d lies in it.
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
export function barMatrix(a, b, len = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), out = new THREE.Matrix4()) {
  _y.set((b.x - a.x) / len, (b.y - a.y) / len, (b.z - a.z) / len);
  _x.set(_y.z, 0, -_y.x);
  if (_x.lengthSq() < 1e-10) _x.set(1, 0, 0);
  _x.normalize();
  _z.crossVectors(_x, _y).normalize();
  out.makeBasis(_x, _y, _z);
  out.setPosition((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return out;
}

function normalize(geo) {
  // Preserve shared vertices across adjacent triangles. Only shapes
  // supplied as triangle soup need a new index for the merged batch.
  for (const name of Object.keys(geo.attributes)) {
    if (name !== 'position' && name !== 'normal' && name !== 'uv') geo.deleteAttribute(name);
  }
  if (!geo.attributes.normal) geo.computeVertexNormals();
  if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
  if (!geo.index) geo.setIndex(Array.from({length:geo.attributes.position.count}, (_,i) => i));
  return geo;
}

export class Kit {
  constructor(walk, materials) {
    this.walk = walk;
    this.materials = materials;
    this.batches = new Map();
    this.extra = [];
    this.stats = { shapes: 0 };
  }

  mat(key) {
    const m = this.materials[key];
    if (!m) throw new Error(`unknown material ${key}`);
    return m;
  }

  // Add an already positioned geometry. UVs are generated in world space
  // unless the geometry carries its own (uvMode 'keep').
  add(key, geometry, { uv = 'world', shadow = true } = {}) {
    const m = this.mat(key);
    if (uv === 'world') worldUV(geometry, m.userData.repeat || 1);
    const k = `${key}|${shadow ? 1 : 0}`;
    let list = this.batches.get(k);
    if (!list) this.batches.set(k, (list = []));
    geometry.userData.section=this.section;
    list.push(normalize(geometry));
    this.stats.shapes++;
    return geometry;
  }

  // Axis-aligned box from two corners, in meters.
  box(key, x0, y0, z0, x1, y1, z1, { collide = true, shadow = true, name } = {}) {
    const sx = Math.abs(x1 - x0), sy = Math.abs(y1 - y0), sz = Math.abs(z1 - z0);
    if (sx < 1e-6 || sy < 1e-6 || sz < 1e-6) return null;
    const g = new THREE.BoxGeometry(sx, sy, sz);
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    this.add(key, g, { shadow });
    if (collide) this.walk.addBox(Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1), Math.min(y0, y1), Math.max(y0, y1), name || key);
    return g;
  }

  // A box of given size centerd at (cx, cy, cz), rotated about y by ry and
  // then tilted about its own z axis by rz. Used for lattice bars and ties.
  orientedBox(key, cx, cy, cz, sx, sy, sz, ry = 0, rz = 0, opts = {}) {
    const g = new THREE.BoxGeometry(sx, sy, sz);
    if (rz) g.rotateZ(rz);
    if (ry) g.rotateY(ry);
    g.translate(cx, cy, cz);
    return this.add(key, g, opts);
  }

  // A bar between two points with a rectangular section (w across, d deep),
  // oriented so its depth lies in the vertical plane through the bar.
  bar(key, a, b, w, d, opts = {}) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    const len = Math.hypot(dx, dy, dz);
    if (len < 1e-6) return null;
    const g = new THREE.BoxGeometry(w, len, d);
    g.applyMatrix4(barMatrix(a, b, len));
    return this.add(key, g, opts);
  }

  cylinder(key, x, z, y0, y1, r0, r1 = r0, { segments = 24, collide = true, uv = 'world', open = false } = {}) {
    const g = new THREE.CylinderGeometry(r1, r0, y1 - y0, segments, 1, open);
    g.translate(x, (y0 + y1) / 2, z);
    this.add(key, g, { uv });
    if (collide) this.walk.addCircle(x, z, Math.max(r0, r1), y0, y1, key);
    return g;
  }

  // Horizontal slab with a walkable top surface.
  slab(key, x0, z0, x1, z1, yTop, thickness = 0.3, { walk = true, name, collide = false } = {}) {
    this.box(key, x0, yTop - thickness, z0, x1, yTop, z1, { collide });
    if (walk) this.walk.addRectFloor(Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1), yTop, name || key);
  }

  // A straight flight of stairs between two levels. The flight runs along
  // +x or -x (axis 'x') or along z, from (a, yA) to (b, yB) with treads
  // spanning c0..c1 across. Visible treads and risers, walkable as a slope.
  stairs(key, axis, a, b, yA, yB, c0, c1, risers, { name = 'stairs', sideKey = null, nosing = null, open = false } = {}) {
    const run = b - a;
    const rise = yB - yA;
    const n = Math.max(1, risers);
    const tread = run / n;
    const step = rise / n;
    // An exposed flight has one folded upper face and a continuous
    // sloping soffit. Solid fills would obstruct the stair passing below.
    const profile = open ? new THREE.Shape() : null;
    profile?.moveTo(0,0);
    for (let i = 0; i < n; i++) {
      const s0 = a + i * tread;
      const s1 = s0 + tread;
      const top = yA + (i + (open ? 0.5 : 1)) * step;
      const bottom = Math.min(yA, yB) - 0.25;
      if (nosing) {
        const front = (rise > 0 ? s0 : s1) + Math.sign(rise * run) * 0.028;
        const g = new THREE.PlaneGeometry(c1-c0, 0.055).rotateX(-Math.PI/2);
        const center = (c0+c1)/2;
        if (axis === 'x') g.rotateY(Math.PI/2).translate(front,top+0.003,center);
        else g.translate(center,top+0.003,front);
        this.add(nosing,g,{shadow:false});
      }
      if (profile) {
        profile.lineTo(i*tread,top-yA);
        profile.lineTo((i+1)*tread,top-yA);
      } else if (axis === 'x') this.box(key, s0, bottom, c0, s1, top, c1, { collide: false });
      else this.box(key, c0, bottom, s0, c1, top, s1, { collide: false });
    }
    if (profile) {
      const depth = Math.abs(step) + 0.145;
      profile.lineTo(run,rise-depth);
      profile.lineTo(0,-depth);
      const g = new THREE.ExtrudeGeometry(profile,{depth:c1-c0,bevelEnabled:false});
      if (axis === 'x') g.translate(a,yA,c0);
      else g.rotateY(-Math.PI/2).translate(c1,yA,a);
      this.add(key,g);
    }
    // Walking surface: a plane from the nosing of the first step to the last.
    const g = rise / run;
    if (axis === 'x') {
      this.walk.addFloor([[a, c0], [b, c0], [b, c1], [a, c1]], { x: a, z: c0, y: yA, gx: g }, name);
    } else {
      this.walk.addFloor([[c0, a], [c1, a], [c1, b], [c0, b]], { x: c0, z: a, y: yA, gz: g }, name);
    }
    if (sideKey) {
      // Stringers / balustrade walls on both sides.
      const lo = Math.min(yA, yB), hi = Math.max(yA, yB);
      const t = 0.3;
      for (const c of [c0, c1]) {
        const cc0 = c === c0 ? c0 - t : c1;
        const cc1 = c === c0 ? c0 : c1 + t;
        // A smooth sloped parapet following the pitch of the flight.
        const cm = (cc0 + cc1) / 2;
        const pA = axis === 'x' ? { x: a, y: yA + 0.2, z: cm } : { x: cm, y: yA + 0.2, z: a };
        const pB = axis === 'x' ? { x: b, y: yB + 0.2, z: cm } : { x: cm, y: yB + 0.2, z: b };
        this.bar(sideKey, pA, pB, t, 1.6);
        if (axis === 'x') this.walk.addWall(a, c, b, c, lo - 1, hi + 1.2, 'stair side');
        else this.walk.addWall(c, a, c, b, lo - 1, hi + 1.2, 'stair side');
      }
    }
  }

  // Keep a prepared object (instanced mesh, light, animated part) as is.
  object(obj) {
    this.extra.push(obj);
    return obj;
  }

  build() {
    const group = new THREE.Group();
    group.name = 'station';
    for (const [k, list] of this.batches) {
      const [key, shadow] = k.split('|');
      // Keep the late additions (notices and clocks) in their actual
      // section, even when the builder emitted them after the tracks.
      list.sort((a,b)=>rank(a)-rank(b));
      const merged = mergeGeometries(list, false);
      if (!merged) throw new Error(`could not merge geometry for ${key}`);
      // The street is built first, tracks last. Clip the index range of
      // a shared material instead of splitting it into extra draw calls.
      let streetEnd=0, shedStart=0, columnsEnd=0, tracksStart=0;
      for(const part of list) {
        if(part.userData.section==='street') streetEnd+=part.index.count;
        if(rank(part)<3) shedStart+=part.index.count;
        if(rank(part)<2) columnsEnd+=part.index.count;
        if(part.userData.section!=='tracks') tracksStart+=part.index.count;
      }
      if(streetEnd || shedStart!==merged.index.count || columnsEnd) merged.userData.range={streetEnd,shedStart,columnsEnd,tracksStart};
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, this.mat(key));
      mesh.name = key;
      mesh.castShadow = shadow === '1' && !this.mat(key).transparent;
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
    }
    for (const o of this.extra) group.add(o);
    this.batches.clear();
    return group;
  }
}
