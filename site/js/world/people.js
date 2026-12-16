// People in the station, about 1910: men in long overcoats and derbies,
// women in long skirts, jackets and wide hats. Simple forms, muted period
// colors, drawn as a few instanced meshes. They walk the journeys in
// people-paths.js with the visitor's own collision model, loiter in the
// halls, or stand waiting; their number follows the hour (E32).
import { Painted } from './painted.js';
import * as THREE from 'three';
import { JOURNEYS, LOOPS, PLAY, samples as peopleSamples, STANDS, CLERKS, along, pathLength } from './people-paths.js';
import { rng, crowdDensity } from '../audio/acoustics.js';

const FT = 0.3048;
const COATS = [0x22242b, 0x2e2a26, 0x3b3128, 0x1d2430, 0x34302c, 0x4a4136, 0x262626, 0x3d3a35];
const DRESSES = [0x2c3a2f, 0x4a2a2c, 0x3a3f4a, 0x5a4d3e, 0x26262e, 0x6b5f50, 0x3c2f3f, 0x7a7266];
const HATS = [0x1a1714, 0x2a241e, 0x3a3128, 0x121212];
const WOMEN_HATS = [0x2a241e, 0x4a3f33, 0x1a1a1f, 0x6b5a48, 0x3d2b2b];
const SKIN = [0xe0bfa0, 0xd2a888, 0xb8876a, 0x8d5f45, 0xeac9ad, 0x6b4634];
const JACKETS = [0x983e2a, 0x2a5372, 0x456345, 0x996125, 0x63304a, 0x355f61];
const trousers = new THREE.Color(0x282322), socks = new THREE.Color(0x937956), leather = new THREE.Color(0x211714);

export function hipHeight(cycle, run) {
  const wave = Math.sin(cycle * 2*Math.PI);
  return 0.837 + (0.06 - 0.115 * run) * wave*wave;
}

// In body coordinates, +z is forward. Move the planted foot back at the
// speed of the body. In flight the heel lifts, then swings through.
export function legPose(phase, run, hip, standing, covered = false) {
  const contact = 0.5 - 0.15 * run;
  const reach = 0.34;
  const swing = Math.max(0, (phase - contact) / (1 - contact));
  const z = standing ? 0 : phase < contact ? reach * (1 - 2 * phase / contact)
    : -reach * Math.cos(Math.PI * swing);
  const y = 0.075 + (standing ? 0 : (0.13 + 0.15 * run) * Math.sin(Math.PI * swing) ** 2);
  if (covered) return {z,y};
  // Two equal segments. Bend the knee toward the front of the trousers.
  const axis = Math.atan2(-z, hip-y);
  const bend = Math.acos(Math.min(1, Math.hypot(z, hip-y) / 0.84));
  const thigh = axis - bend;
  return { thigh, shin:axis + bend, kneeZ:-0.42*Math.sin(thigh), kneeY:hip-0.42*Math.cos(thigh), z, y };
}

// Lathe a profile of [radius, height] pairs (meters) into a geometry.
const lathe = (profile, segs = 10) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(Math.max(0.001, r), y)), segs);

function geometries() {
  const coat = lathe([[0.0, 0.5], [0.2, 0.5], [0.21, 0.75], [0.19, 1.05], [0.2, 1.3], [0.22, 1.42], [0.12, 1.47], [0.06, 1.5]], 10);
  coat.scale(1, 1, 0.72);
  const sleeve = lathe([[0.05,-0.335],[0.065,-0.29],[0.074,-0.07],[0.049,0.036],[0,0.055]], 7);
  const man = coat;
  const dress = mergeAll([
    // Allow for the full 6.3 cm drop of the hips at heel strike.
    lathe([[0.0, 0.078], [0.33, 0.078], [0.28, 0.4], [0.2, 0.85], [0.15, 0.98], [0.17, 1.15], [0.18, 1.3], [0.11, 1.36], [0.05, 1.39]], 12).scale(1, 1, 0.8),
  ]);
  // Heads and hands share an ellipsoid batch, upper and lower arms a sleeve.
  const skin = new THREE.SphereGeometry(1, 8, 5);
  const derby = mergeAll([new THREE.CylinderGeometry(0.15, 0.15, 0.015, 12), new THREE.SphereGeometry(0.1, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.1, 1)]);
  const wide = mergeAll([new THREE.CylinderGeometry(0.24, 0.24, 0.02, 14), new THREE.CylinderGeometry(0.09, 0.11, 0.1, 10).translate(0, 0.05, 0)]);
  const leg = lathe([[0,-0.45],[0.059,-0.441],[0.069,-0.39],[0.077,0.016]], 7);
  const shoe = mergeAll([
    new THREE.BoxGeometry(0.108,0.025,0.26).translate(0,-0.0625,0.055),
    lathe([[0.055,-0.055],[0.052,0.005],[0.044,0.046],[0,0.046]],8).scale(1,1,2.24).translate(0,0,0.05),
  ]);
  return { man, dress, sleeve, skin, derby, wide, leg, shoe };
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
    // Reserve places within the crowd budget, leaving the clerks in place.
    const pairs = count < 100 ? 2 : 3;
    const runners = this.agents.filter(a => a.kind === 'walk').slice(-2*pairs);
    runners.forEach((a, i) => {
      const path = PLAY[i % pairs];
      a.child = true;
      a.playmate = i;
      a.loop = true;
      a.points = [...path,path[0]];
      a.length = pathLength(a.points);
      a.d = a.length * (i < pairs ? 0.12 : 0.19);
      a.offset = i < pairs ? -0.35 : 0.35;
      a.height = 0.63 + (i % 4)*0.04;
      a.woman = false;
    });
    const men = this.agents.filter((a) => !a.woman), women = this.agents.filter((a) => a.woman);
    this.mesh = {
      man: inst(g.man, men.length, mat()), dress: inst(g.dress, women.length, mat()),
      skin: inst(g.skin, 3*count, mat(0.7)), derby: inst(g.derby, men.length, mat(0.6)), wide: inst(g.wide, women.length, mat(0.8)),
      leg: inst(g.leg, men.length * 4, mat(0.8)),
      shoe: inst(g.shoe, count * 2, mat(0.48)),
    };
    this.mesh.shoe.castShadow = false;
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
    detail.box(0x9b4a36,[0,-0.219,0.153],[0.042,0.142,0.027]);
    detail.box(0xd1a252,[0,-0.259,0.169],[0.019,0.013,0.009]);
    detail.round(0x513328,[0,0.035,-0.044],0.094,0.128);
    detail.round(0xa27744,[0,0.117,0],0.104,0.031);
    detail.box(0xb98562,[0,-0.01,0.1],[0.026,0.034,0.027]);
    detail.box(0x733f34,[0,-0.043,0.09],[0.043,0.008,0.009]);
    for(const d of [-1,1]) {
      detail.box(0x30221b,[d*0.042,0.019,0.092],[0.021,0.013,0.012]);
      detail.limb(0xeadabc,[d*0.087,-0.12,0.066],[0,-0.183,0.153],0.018);
    }
    accessory('collars',detail);
    const cap = new Painted();
    cap.oval(0x63412d,[0,0.005,0],[0.142,0.074,0.148]);
    cap.oval(0x35261e,[0,-0.021,0.105],[0.128,0.011,0.089]);
    cap.round(0x34261c,[0,0.079,0],0.015,0.009);
    accessory('caps',cap,runners.length);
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
    this.mesh.sleeve = inst(g.sleeve, count*4, mat());
    this.mesh.sleeve.castShadow=false;
    men.forEach(a => {
      a.coat = COATS[Math.floor(this.r() * COATS.length)];
      a.hat = HATS[Math.floor(this.r() * HATS.length)];
    });
    women.forEach(a => {
      a.coat = DRESSES[Math.floor(this.r() * DRESSES.length)];
      a.hat = WOMEN_HATS[Math.floor(this.r() * WOMEN_HATS.length)];
    });
    for (const a of this.agents) a.skin = SKIN[Math.floor(this.r()*SKIN.length)];
    for (const a of runners) a.coat = JACKETS[a.playmate];
    // Convert the costume palette to linear light just once.
    for (const a of this.agents) {
      for (const key of ['coat','hat','skin']) a[key] = new THREE.Color(a[key]);
      this._place(a);
    }
    for (const mesh of Object.values(this.mesh)) {
      if (!mesh.material.vertexColors) {
        mesh.colors = new Array(mesh.instanceMatrix.count);
        mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(mesh.colors.length*3),3);
        mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      }
    }
    // The same instanced footprint supplies a soft contact under the coat
    // even in diffuse light, where there is no directional shadow map.
    const footprint = inst(new THREE.PlaneGeometry(1.32,1.86).rotateX(-Math.PI/2),count,
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false,
        vertexShader: `
          varying vec2 offset;
          void main() {
            offset = 2.*uv-1.;
            gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position,1.);
          }`,
        fragmentShader: `
          varying vec2 offset;
          void main() {
            float d = dot(offset,offset);
            gl_FragColor = vec4(0.012,0.009,0.008,0.56*exp(-4.8*d)*(1.-smoothstep(0.5,1.,d)));
          }`,
      }));
    footprint.castShadow = false;
    this.mesh.footprint = footprint;
    this._m = new THREE.Matrix4();
    this.view = new THREE.Frustum();
    // Leave room for outstretched limbs and shadows cast into the frame.
    this.bounds = new THREE.Sphere(new THREE.Vector3(), 12);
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
      a.heading = a.facing;
      x = (a.spot.x + a.jx) * FT; z = (a.spot.z + a.jz) * FT; levels = [a.spot.level, a.spot.level];
    } else {
      const p = along(a.points, a.d);
      a.heading = Math.atan2(p.dx,p.dz);
      x = (p.x - p.dz * p.w * a.offset) * FT; z = (p.z + p.dx * p.w * a.offset) * FT; levels = p.levels;
    }
    const top = Math.max(this.levels[levels[0]], this.levels[levels[1]]) + 0.6;
    const f = this.walk.highestFloorAt(x, z, top);
    a.x = x; a.z = z; a.y = f ? f.y : this.levels[levels[0]];
    a.cycle = a.phase / (2*Math.PI);
    a.run = 0;
  }

  // Every sampled point of every journey, loop and standing place must have
  // floor beneath it at its level; returns the ones that do not.
  checkRoutes() {
    const bad = [];
    for (const s of peopleSamples(4)) {
      const lo = Math.min(this.levels[s.levels[0]], this.levels[s.levels[1]]), hi = Math.max(this.levels[s.levels[0]], this.levels[s.levels[1]]);
      const f = this.walk.highestFloorAt(s.x * 0.3048, s.z * 0.3048, hi + 0.6);
      if (!f || f.y < lo - 0.3) bad.push({ name: s.name, x: Math.round(s.x), z: Math.round(s.z), y: f ? f.y : null });
    }
    return bad;
  }

  setEnabled(on) {
    this.enabled = on;
    this.group.visible = on;
  }

  // Advance everyone by dt seconds and update the instances. `visitor` is
  // the visitor's floor position; `showTracks` whether the track level is
  // drawn; `hour` the station time of day.
  update(dt, visitor, hour, showTracks, camera) {
    if (!this.enabled) return;
    const density = crowdDensity(hour);
    const active = Math.round(this.agents.length * (0.15 + 0.85 * density));
    const children = hour < 7 || hour >= 20 ? 0 : density > 0.75 ? 2 : JACKETS.length;
    const weights = [...Object.entries(JOURNEYS), ...Object.entries(LOOPS)];
    for (const a of this.agents) {
      a.hidden = a.child ? a.playmate >= children : a.rank * this.agents.length >= active;
      if (a.hidden || a.kind === 'stand') continue;
      if (a.child) {
        // Chase on the straights, slow at each turn.
        const progress = a.d / a.length;
        const rush = Math.cos(progress * 4*Math.PI + (a.points[0].level === 'arcade' ? Math.PI : 0));
        a.run = THREE.MathUtils.smoothstep(rush, -0.9, 0.6);
        a.speed = 1.05 + a.run * 1.65;
      }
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
      a.cycle = (a.cycle + step * (0.5 - 0.15*a.run) / (0.68*a.height)) % 1;
      // Lost the path (blocked by something): rejoin it.
      if (Math.hypot(tx - moved.x, tz - moved.z) > 3) { a.x = tx; a.z = tz; this._place(a); continue; }
      a.x = moved.x; a.y = moved.y; a.z = moved.z;
    }
    // All routes keep advancing, including those behind the viewer.
    camera.updateMatrixWorld();
    this.view.setFromProjectionMatrix(this._m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    this._draw(showTracks);
  }

  _draw(showTracks) {
    const m = this._m;
    // Pack only active passengers. A hidden instance scaled to zero would
    // still submit every triangle, even on a nearly empty night shift.
    for (const mesh of Object.values(this.mesh)) mesh.count = 0;
    for (const a of this.agents) {
      if (a.hidden || (!showTracks && a.y < this.levels.concourse - 2)) continue;
      this.bounds.center.set(a.x,a.y+0.9,a.z);
      if (!this.view.intersectsSphere(this.bounds)) continue;
      const h = a.height;
      const standing = a.kind === 'stand';
      const hip = standing ? 0.9 : hipHeight(a.cycle, a.run);
      const bob = hip - 0.9;
      const sin = Math.sin(a.heading), cos = Math.cos(a.heading);
      const put = (name, dy, color, side = 0, angle = 0, forward = 0, width = 1, length = width, depth = width) => {
        const mesh = this.mesh[name];
        // Every part shares the heading. The only local rotation is
        // about X, so write Ry(heading) Rx(angle) scale directly.
        const c = angle ? Math.cos(angle) : 1, s = angle ? Math.sin(angle) : 0;
        m.set(
          cos*h*width, sin*s*h*length, sin*c*h*depth, a.x + h*(side*cos + forward*sin),
          0,           c*h*length,    -s*h*depth,     a.y + dy*h,
          -sin*h*width,cos*s*h*length, cos*c*h*depth, a.z + h*(forward*cos - side*sin),
          0,0,0,1);
        if (color !== null && mesh.colors[mesh.count] !== color) {
          mesh.colors[mesh.count] = color;
          mesh.setColorAt(mesh.count, color);
          mesh.colorsDirty = true;
        }
        mesh.setMatrixAt(mesh.count++, m);
      };
      put('footprint',0.012,null);
      const head = (a.woman ? 1.47 : 1.58) + bob;
      const size = a.child ? 1.14 : 1;
      if (a.child) {
        put('man',0.45+bob,a.coat,0,0,0,1,0.7);
        put('caps',head+0.115,null,0,0,0,size);
      } else {
        put(a.woman ? 'dress' : 'man',bob,a.coat);
        put(a.woman ? 'wide' : 'derby',head+0.099,a.hat);
      }
      put('skin',head,a.skin,0,0,0,0.1*size,0.115*size);
      put('collars',head,null,0,0,0,size);
      const reading = standing && a.i % 2 === 0;
      const carrying = !standing && !a.child && a.i % 3 === 1;
      const shoulder = head-0.19;
      for (const d of [-1,1]) {
        const phase = (a.cycle + (d === 1 ? 0 : 0.5)) % 1;
        const pose = legPose(phase, a.run, hip, standing, a.woman);
        if (!a.woman) {
          put('leg',hip,trousers,d*0.09,pose.thigh,0,a.child ? 1.26 : 1,1);
          put('leg',pose.kneeY,a.child ? socks : trousers,d*0.09,pose.shin,pose.kneeZ,a.child ? 0.72 : 0.94,1);
        }
        put('shoe',pose.y,leather,d*0.09,0,a.woman ? pose.z*0.8 : pose.z);
        const loaded = carrying && d === 1;
        const side = d*(a.woman ? 0.205 : 0.234);
        const swing = standing || loaded ? 0 : pose.z * (0.95 + a.run*0.85);
        const arm = reading ? -0.54 : swing + (loaded ? 0 : 0.11 + a.run*0.32);
        const elbow = reading ? -1.08 : loaded ? 0 : arm - 0.23 - a.run*0.85;
        put('sleeve',shoulder,a.coat,side,arm);
        const y = shoulder-0.31*Math.cos(arm), z = -0.31*Math.sin(arm);
        put('sleeve',y,a.coat,side,elbow,z,0.92,0.73);
        put('skin',y-0.288*Math.cos(elbow),a.skin,side,elbow,z-0.288*Math.sin(elbow),0.042,0.076,0.052);
      }
      if (carrying) put('valises',shoulder-0.63,null,0.278);
      if (reading) put('newspapers',shoulder-0.39,null);
    }
    for (const mesh of Object.values(this.mesh)) {
      if (!mesh.count) continue;
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceMatrix.addUpdateRange(0,16*mesh.count);
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.colorsDirty) {
        mesh.instanceColor.needsUpdate = true;
        mesh.colorsDirty = false;
      }
    }
  }
}
