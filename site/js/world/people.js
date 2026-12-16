// People in the station, about 1910: men in long overcoats and derbies,
// women in long skirts, jackets and wide hats. Simple forms, muted period
// colors, drawn as a few instanced meshes. They walk the journeys in
// people-paths.js with the visitor's own collision model, loiter in the
// halls, or stand waiting; their number follows the hour (E32).
import { Painted } from './painted.js';
import * as THREE from 'three';
import { JOURNEYS, LOOPS, STANDS, CLERKS, along, pathLength } from './people-paths.js';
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
  const sleeve = lathe([[0.042,-0.65],[0.048,-0.51],[0.066,-0.49],[0.061,-0.30],[0.074,-0.07],[0.049,0.036],[0,0.055]], 7);
  const man = coat;
  const dress = mergeAll([
    lathe([[0.0, 0.02], [0.33, 0.02], [0.28, 0.4], [0.2, 0.85], [0.15, 0.98], [0.17, 1.15], [0.18, 1.3], [0.11, 1.36], [0.05, 1.39]], 12).scale(1, 1, 0.8),
  ]);
  const head = new THREE.SphereGeometry(0.1, 8, 6).scale(1, 1.15, 1);
  const derby = mergeAll([new THREE.CylinderGeometry(0.15, 0.15, 0.015, 12), new THREE.SphereGeometry(0.1, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.1, 1)]);
  const wide = mergeAll([new THREE.CylinderGeometry(0.24, 0.24, 0.02, 14), new THREE.CylinderGeometry(0.09, 0.11, 0.1, 10).translate(0, 0.05, 0)]);
  const leg = new THREE.CylinderGeometry(0.055, 0.05, 0.85, 6).translate(0, -0.425, 0);
  const shoe = new THREE.BoxGeometry(0.09, 0.07, 0.22).translate(0, -0.85, 0.05);
  return { man, dress, sleeve, head, derby, wide, leg: mergeAll([leg, shoe]) };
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
        a.spot = CLERKS[i] ?? STANDS[(i - CLERKS.length) % STANDS.length];
        a.jx = (this.r() - 0.5) * a.spot.w * 0.8;
        a.jz = (this.r() - 0.5) * a.spot.w * 0.8;
        a.facing = this.r() * Math.PI * 2;
        if (a.spot.facing !== undefined) { a.facing = a.spot.facing; a.rank = 0; }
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
    // Small costume details travel with the body. Keep these out of the
    // shadow pass, where only the silhouette of the coat and hat matters.
    const accessory = (name, p, n = count) => {
      const piece = p.mesh(name);
      const mesh = inst(piece.geometry,n,piece.material);
      mesh.name = name;
      mesh.castShadow = false;
      this.mesh[name] = mesh;
    };
    const detail = new Painted();
    detail.round(0xf3ddbb,[0,-0.109,0],0.097,0.068);
    detail.box(0xe3d3b5,[0,-0.16,0.089],[0.091,0.106,0.068]);
    detail.box(0x9b4a36,[0,-0.196,0.125],[0.055,0.153,0.035]);
    detail.box(0xd1a252,[0,-0.295,0.149],[0.023,0.023,0.015]);
    detail.round(0x513328,[0,0.035,-0.044],0.094,0.128);
    detail.round(0xa27744,[0,0.117,0],0.104,0.031);
    detail.box(0xb98562,[0,-0.01,0.1],[0.028,0.044,0.027]);
    for(const d of [-1,1]) {
      detail.box(0x30221b,[d*0.042,0.019,0.092],[0.021,0.013,0.012]);
      detail.limb(0xeadabc,[d*0.087,-0.12,0.066],[0,-0.183,0.135],0.018);
    }
    accessory('collars',detail);
    const bag = new Painted();
    bag.box(0x8e522b,[0,-0.235,0],[0.175,0.31,0.48]);
    for (const d of [-1,1]) {
      bag.box(0x3f261a,[0,-0.235,d*0.147],[0.185,0.318,0.029]);
      bag.box(0xc29850,[0,-0.075,d*0.147],[0.1,0.023,0.04]);
      bag.box(0x35271d,[0,-0.044,d*0.064],[0.028,0.08,0.028]);
    }
    bag.box(0x35271d,[0,-0.01,0],[0.029,0.027,0.154]);
    accessory('valises',bag);
    const paper=new Painted();
    paper.box(0xeee2c3,[0,0,0.433],[0.455,0.32,0.013]);
    paper.box(0x4c4136,[0,0.12,0.443],[0.39,0.025,0.004]);
    for (let i=0;i<7;i++) paper.box(0x988c74,[0,0.08-i*0.031,0.443],[0.39,0.009,0.004]);
    accessory('newspapers',paper,nStand);
    this.mesh.sleeve = inst(g.sleeve, count*2, mat());
    this.mesh.sleeve.castShadow=false;
    const col = new THREE.Color();
    men.forEach(a => {
      a.coat = COATS[Math.floor(this.r() * COATS.length)];
      a.hat = HATS[Math.floor(this.r() * HATS.length)];
    });
    women.forEach(a => {
      a.coat = DRESSES[Math.floor(this.r() * DRESSES.length)];
      a.hat = WOMEN_HATS[Math.floor(this.r() * WOMEN_HATS.length)];
    });
    for (const a of this.agents) a.skin = SKIN[Math.floor(this.r()*SKIN.length)];
    this.color = col;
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
    // Pack only active passengers. A hidden instance scaled to zero would
    // still submit every triangle, even on a nearly empty night shift.
    for (const mesh of Object.values(this.mesh)) mesh.count = 0;
    for (const a of this.agents) {
      if (a.hidden || (!showTracks && a.y < this.levels.concourse - 2)) continue;
      const h = a.height;
      const standing = a.kind === 'stand';
      const swing = standing ? 0 : Math.sin(a.stride * 4.4 + a.phase) * 0.42;
      const bob = standing ? 0 : Math.abs(Math.cos(a.stride * 4.4 + a.phase)) * 0.025;
      const put = (name, dy, color, side = 0, angle = 0) => {
        const mesh = this.mesh[name];
        q.setFromEuler(e.set(angle, a.heading, 0, 'YXZ'));
        v.set(a.x + side*h*Math.cos(a.heading), a.y + dy*h + bob, a.z - side*h*Math.sin(a.heading));
        m.compose(v, q, s.set(h,h,h));
        if (color !== null) mesh.setColorAt(mesh.count, this.color.setHex(color));
        mesh.setMatrixAt(mesh.count++, m);
      };
      const head = a.woman ? 1.47 : 1.58;
      put(a.woman ? 'dress' : 'man',0,a.coat);
      put(a.woman ? 'wide' : 'derby',head+0.099,a.hat);
      put('head',head,a.skin);
      put('collars',head,null);
      const reading = standing && a.i % 2 === 0;
      const carrying = !standing && a.i % 3 === 1;
      const shoulder = head-0.19;
      for (const d of [-1,1]) {
        const loaded = carrying && d === 1;
        if (!a.woman) put('leg',0.88,0x1b1a19,d*0.09,d*swing);
        put('sleeve',shoulder,a.coat,d*(a.woman ? 0.205 : 0.234),reading ? -0.83 : loaded ? 0 : -d*swing*0.81);
      }
      if (carrying) put('valises',shoulder-0.63,null,0.278);
      if (reading) put('newspapers',shoulder-0.39,null);
    }
    for (const mesh of Object.values(this.mesh)) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }
}
