// People in the station, about 1910: men in long overcoats and derbies,
// women in long skirts, jackets and wide hats. Simple forms, muted period
// colors, drawn as a few instanced meshes. They walk the journeys in
// people-paths.js with the visitor's own collision model, loiter in the
// halls, or stand waiting; their number follows the hour (E32).
import * as THREE from 'three';
import { JOURNEYS, LOOPS, STANDS, along, pathLength } from './people-paths.js';
import { rng, crowdDensity } from '../audio/acoustics.js';

const FT = 0.3048;
const COATS = [0x22242b, 0x2e2a26, 0x3b3128, 0x1d2430, 0x34302c, 0x4a4136, 0x262626, 0x3d3a35];
const DRESSES = [0x2c3a2f, 0x4a2a2c, 0x3a3f4a, 0x5a4d3e, 0x26262e, 0x6b5f50, 0x3c2f3f, 0x7a7266];
const HATS = [0x1a1714, 0x2a241e, 0x3a3128, 0x121212];
const WOMEN_HATS = [0x2a241e, 0x4a3f33, 0x1a1a1f, 0x6b5a48, 0x3d2b2b];
const SKIN = [0xe0bfa0, 0xd2a888, 0xb8876a, 0x8d5f45, 0xeac9ad, 0x6b4634];

// Lathe a profile of [radius, height] pairs (meters) into a geometry.
const lathe = (profile, segs = 10) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(Math.max(0.001, r), y)), segs);

function geometries() {
  const coat = lathe([[0.0, 0.5], [0.2, 0.5], [0.21, 0.75], [0.19, 1.05], [0.2, 1.3], [0.22, 1.42], [0.12, 1.47], [0.06, 1.5]], 10);
  coat.scale(1, 1, 0.72);
  const arm = new THREE.CylinderGeometry(0.05, 0.06, 0.62, 6);
  const arms = [-1, 1].map((s) => arm.clone().translate(s * 0.235, 1.12, 0));
  const man = mergeAll([coat, ...arms]);
  const dress = mergeAll([
    lathe([[0.0, 0.02], [0.33, 0.02], [0.28, 0.4], [0.2, 0.85], [0.15, 0.98], [0.17, 1.15], [0.18, 1.3], [0.11, 1.36], [0.05, 1.39]], 12).scale(1, 1, 0.8),
    ...[-1, 1].map((s) => arm.clone().scale(0.85, 0.9, 0.85).translate(s * 0.2, 1.08, 0)),
  ]);
  const head = new THREE.SphereGeometry(0.1, 8, 6).scale(1, 1.15, 1);
  const derby = mergeAll([new THREE.CylinderGeometry(0.15, 0.15, 0.015, 12), new THREE.SphereGeometry(0.1, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.1, 1)]);
  const wide = mergeAll([new THREE.CylinderGeometry(0.24, 0.24, 0.02, 14), new THREE.CylinderGeometry(0.09, 0.11, 0.1, 10).translate(0, 0.05, 0)]);
  const leg = new THREE.CylinderGeometry(0.055, 0.05, 0.85, 6).translate(0, -0.425, 0);
  const shoe = new THREE.BoxGeometry(0.09, 0.07, 0.22).translate(0, -0.85, 0.05);
  return { man, dress, head, derby, wide, leg: mergeAll([leg, shoe]) };
}

function mergeAll(list) {
  const geos = list.map((g) => (g.index ? g.toNonIndexed() : g));
  for (const g of geos) for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k);
  let n = 0;
  for (const g of geos) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  let o = 0;
  for (const g of geos) {
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return out;
}

export class People {
  constructor(walk, levels, { count = 120, seed = 4 } = {}) {
    this.walk = walk;
    this.levels = levels;
    this.r = rng(seed);
    this.enabled = true;
    this.group = new THREE.Group();
    this.group.name = 'people';
    const g = geometries();
    const mat = (rough = 0.85) => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: rough });
    const inst = (geo, n, material) => {
      const m = new THREE.InstancedMesh(geo, material, n);
      m.frustumCulled = false;
      m.castShadow = true;
      m.receiveShadow = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.group.add(m);
      return m;
    };
    this.agents = [];
    const weights = [...Object.entries(JOURNEYS), ...Object.entries(LOOPS)];
    const nStand = Math.round(count * 0.18);
    for (let i = 0; i < count; i++) {
      const woman = this.r() < 0.42;
      const a = { i, woman, height: woman ? 0.95 + this.r() * 0.06 : 1 + this.r() * 0.08, speed: (1.15 + this.r() * 0.35), phase: this.r() * 6.28, offset: this.r() - 0.5, rank: this.r() };
      if (i < nStand) {
        a.kind = 'stand';
        a.spot = STANDS[i % STANDS.length];
        a.jx = (this.r() - 0.5) * a.spot.w * 0.8;
        a.jz = (this.r() - 0.5) * a.spot.w * 0.8;
        a.facing = this.r() * Math.PI * 2;
      } else {
        a.kind = 'walk';
        this._assign(a, weights, true);
      }
      this.agents.push(a);
    }
    const men = this.agents.filter((a) => !a.woman), women = this.agents.filter((a) => a.woman);
    this.mesh = {
      man: inst(g.man, men.length, mat()), dress: inst(g.dress, women.length, mat()),
      head: inst(g.head, count, mat(0.7)), derby: inst(g.derby, men.length, mat(0.6)), wide: inst(g.wide, women.length, mat(0.8)),
      leg: inst(g.leg, men.length * 2, mat(0.8)),
    };
    const col = new THREE.Color();
    men.forEach((a, k) => {
      a.slot = k;
      this.mesh.man.setColorAt(k, col.setHex(COATS[Math.floor(this.r() * COATS.length)]));
      this.mesh.derby.setColorAt(k, col.setHex(HATS[Math.floor(this.r() * HATS.length)]));
      for (const j of [0, 1]) this.mesh.leg.setColorAt(k * 2 + j, col.setHex(0x1b1a19));
    });
    women.forEach((a, k) => {
      a.slot = k;
      this.mesh.dress.setColorAt(k, col.setHex(DRESSES[Math.floor(this.r() * DRESSES.length)]));
      this.mesh.wide.setColorAt(k, col.setHex(WOMEN_HATS[Math.floor(this.r() * WOMEN_HATS.length)]));
    });
    this.agents.forEach((a) => this.mesh.head.setColorAt(a.i, col.setHex(SKIN[Math.floor(this.r() * SKIN.length)])));
    for (const m of Object.values(this.mesh)) m.instanceColor.needsUpdate = true;
    for (const a of this.agents) this._place(a);
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._v = new THREE.Vector3();
    this._s = new THREE.Vector3();
  }

  _assign(a, weights, anywhere) {
    let total = 0;
    for (const [, j] of weights) total += j.weight;
    let pick = this.r() * total;
    for (const [name, j] of weights) {
      pick -= j.weight;
      if (pick <= 0) { a.route = name; a.points = LOOPS[name] ? [...j.points, j.points[0]] : j.points; a.loop = !!LOOPS[name]; break; }
    }
    a.length = pathLength(a.points);
    a.d = anywhere ? this.r() * a.length : 0;
  }

  // Put an agent on the floor at its point along its route.
  _place(a) {
    let x, z, levels;
    if (a.kind === 'stand') {
      x = (a.spot.x + a.jx) * FT; z = (a.spot.z + a.jz) * FT; levels = [a.spot.level, a.spot.level];
    } else {
      const p = along(a.points, a.d);
      x = (p.x - p.dz * p.w * a.offset) * FT; z = (p.z + p.dx * p.w * a.offset) * FT; levels = p.levels;
    }
    const top = Math.max(this.levels[levels[0]], this.levels[levels[1]]) + 0.6;
    const f = this.walk.highestFloorAt(x, z, top);
    a.x = x; a.z = z; a.y = f ? f.y : this.levels[levels[0]];
    a.heading = a.facing ?? 0;
    a.stride = 0;
  }

  setEnabled(on) {
    this.enabled = on;
    this.group.visible = on;
  }

  // Advance everyone by dt seconds and update the instances. `visitor` is
  // the visitor's floor position; `showTracks` whether the track level is
  // drawn; `hour` the station time of day.
  update(dt, visitor, hour, showTracks) {
    if (!this.enabled) return;
    const active = Math.round(this.agents.length * (0.15 + 0.85 * crowdDensity(hour)));
    const weights = [...Object.entries(JOURNEYS), ...Object.entries(LOOPS)];
    for (const a of this.agents) {
      a.hidden = a.rank * this.agents.length >= active;
      if (a.hidden || a.kind === 'stand') continue;
      a.d += a.speed / FT * dt;
      if (a.d >= a.length) {
        if (a.loop) a.d -= a.length;
        else { this._assign(a, weights, false); this._place(a); continue; }
      }
      const p = along(a.points, a.d);
      let tx = (p.x - p.dz * p.w * a.offset) * FT, tz = (p.z + p.dx * p.w * a.offset) * FT;
      // Give the visitor room: step aside when close.
      const vx = tx - visitor.x, vz = tz - visitor.z, vd = Math.hypot(vx, vz);
      if (vd < 1.1 && Math.abs(visitor.y - a.y) < 1.5) { tx += (vx / (vd || 1)) * (1.1 - vd); tz += (vz / (vd || 1)) * (1.1 - vd); }
      const moved = this.walk.move({ x: a.x, y: a.y, z: a.z }, tx - a.x, tz - a.z);
      const step = Math.hypot(moved.x - a.x, moved.z - a.z);
      if (step > 1e-4) a.heading = Math.atan2(moved.x - a.x, moved.z - a.z);
      a.stride += step;
      // Lost the path (blocked by something): rejoin it.
      if (Math.hypot(tx - moved.x, tz - moved.z) > 3) { a.x = tx; a.z = tz; this._place(a); continue; }
      a.x = moved.x; a.y = moved.y; a.z = moved.z;
    }
    this._draw(showTracks);
  }

  _draw(showTracks) {
    const { _m: m, _q: q, _e: e, _v: v, _s: s } = this;
    const hide = () => m.makeScale(0, 0, 0);
    for (const a of this.agents) {
      const gone = a.hidden || (!showTracks && a.y < this.levels.concourse - 2);
      const h = a.height;
      const swing = Math.sin(a.stride * 4.4 + a.phase) * (a.kind === 'stand' ? 0 : 0.42);
      const bob = Math.abs(Math.cos(a.stride * 4.4 + a.phase)) * 0.025;
      const set = (mesh, k, dy, rotX = 0) => {
        if (gone) hide();
        else {
          q.setFromEuler(e.set(rotX, a.heading, 0, 'YXZ'));
          m.compose(v.set(a.x, a.y + dy * h + bob, a.z), q, s.set(h, h, h));
        }
        mesh.setMatrixAt(k, m);
      };
      if (a.woman) {
        set(this.mesh.dress, a.slot, 0);
        set(this.mesh.wide, a.slot, 1.58);
        set(this.mesh.head, a.i, 1.47);
      } else {
        set(this.mesh.man, a.slot, 0);
        set(this.mesh.derby, a.slot, 1.67);
        set(this.mesh.head, a.i, 1.58);
        for (const j of [0, 1]) {
          const side = j ? 0.09 : -0.09;
          if (gone) hide();
          else {
            q.setFromEuler(e.set(j ? swing : -swing, a.heading, 0, 'YXZ'));
            v.set(side, 0, 0).applyAxisAngle(THREE.Object3D.DEFAULT_UP, a.heading);
            m.compose(v.set(a.x + v.x * h, a.y + 0.88 * h + bob, a.z + v.z * h), q, s.set(h, h, h));
          }
          this.mesh.leg.setMatrixAt(a.slot * 2 + j, m);
        }
      }
    }
    for (const mesh of Object.values(this.mesh)) mesh.instanceMatrix.needsUpdate = true;
  }
}
