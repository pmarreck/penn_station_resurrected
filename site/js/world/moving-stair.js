// The moving stair from below 33rd Street (R1 p. 16, Gibbs p. 262, E49).
// Treads and rider advance by the same distance in the walking simulation.
// A stationary flight remains walkable with reduced motion or time paused.
import * as THREE from 'three';
import { Painted } from './painted.js';
import { m, LEVEL, MOVING_STAIR as M, EXIT_CONCOURSE } from './plan.js';
import { notice } from './notices.js';

const low = LEVEL.exitConcourse;
const left = M.axis - M.half, right = M.axis + M.half;
const a = m(M.foot), b = m(M.head), run = b - a;
const dz = run / M.steps, rise = -low / M.steps;

export function buildMovingStair(kit, end) {
  const x0 = M.axis - 13, x1 = EXIT_CONCOURSE.x0;
  const south = M.passageSouth, north = M.passageNorth;
  const ceiling = LEVEL.concourse - m(3);
  const deck = (x, z, xx, zz) => kit.slab('concrete', m(x), m(z), m(xx), m(zz), low, m(1.6), { name: 'exit concourse, 34th Street' });
  deck(x0, south, x1, north);
  deck(left, north, right, M.foot);
  // Pilasters and lights below the street slab.
  const wall = (x,z,xx,zz,top = ceiling) => kit.box('travertine', m(x), low, m(z), m(xx), top, m(zz));
  wall(x0-1, south, x0, north);
  wall(x0, south-1, x1, south);
  wall(x0, north, left, north+1);
  wall(right, north, x1, north+1);
  for (const z of [south, north]) {
    for (let x = x0+5; x < x1; x += 20) {
      wall(x-0.8, z-0.6, x+0.8, z+0.6);
      kit.box('lampGlobe', m(x-1), ceiling-0.15, m(z === north ? z-8 : z+7), m(x+1), ceiling, m(z === north ? z-7 : z+8), { collide: false });
    }
  }
  // Extending past the retaining wall, a short throat opens to the sky.
  kit.box('concrete', m(left), ceiling, m(end), m(right), ceiling+0.5, a, { collide: false });
  kit.box('granite', m(left), ceiling+0.5, a-0.3, m(right), 0.92, a, { collide: true });
  for (const [x,d] of [[left,-1],[right,1]]) {
    wall(x, north, x+d, M.foot);
    wall(x, M.foot, x+d, M.head, 0.92);
    const point = (z,y) => ({ x:m(x)-d*0.09, y, z });
    kit.bar('darkWood', point(a,low+0.46), point(b,0.46), 0.18, 1.1);
    kit.bar('brass', point(a,low+1.11), point(b,1.11), 0.16, 0.12);
    kit.box('granite', m(x), 0.92, a, m(x+d), 1.04, b, { collide: false });
  }
  kit.box('bronze', m(left), ceiling-0.38, a-0.12, m(right), ceiling, a, { collide: false });
  notice(kit, '34th STREET', M.axis, ceiling-0.19, M.foot-0.42, 6.9, 1.2, Math.PI);
  notice(kit, 'EXIT ONLY', M.axis, 0.52, M.foot-1.02, 6.8, 1.4, Math.PI);
  const mid = (south+north)/2;
  kit.box('bronze',m(x1-1),ceiling-0.46,m(mid-7),m(x1),ceiling,m(mid+7),{collide:false});
  notice(kit, '34th STREET', x1+0.05, ceiling-0.23, mid, 13, 1.45, Math.PI/2);
  kit.walk.addFloor([[m(left),a],[m(right),a],[m(right),b],[m(left),b]],
    { x:m(left), z:a, y:low, gz:-low/run }, 'moving stair toward 34th Street');
  return new MovingStair(kit);
}

class MovingStair {
  constructor(kit) {
    this.offset = 0;
    const tread = new Painted();
    const width = m(2*M.half)-0.24;
    tread.box(0x764523, [0,-rise*0.55,0], [width,rise*1.10,dz]);
    tread.box(0xc78c42, [0,0,-dz/2], [width,0.016,0.035]);
    const groove = new THREE.PlaneGeometry(0.012, dz).rotateX(-Math.PI/2);
    for (let i = -12; i <= 12; i++) tread.put(0x422b21, groove, [i*width/26,0.003,0], [1,1,1]);
    const part = tread.mesh('wooden tread', 0.22);
    this.mesh = kit.object(new THREE.InstancedMesh(part.geometry, part.material, M.steps+1));
    this.mesh.name = 'moving treads';
    this.matrix = new THREE.Matrix4();
    this.advance(0);
    this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(m(M.axis),low/2,(a+b)/2), Math.hypot(run,low)/2+1);
  }

  advance(dt) {
    const distance = dt*M.speed;
    this.offset = (this.offset + distance) % dz;
    for (let i = -1; i < M.steps; i++) {
      // The first and last step emerge from and disappear into the deck.
      const start = this.offset + i*dz;
      const top = low - low*Math.min(1,(start+dz)/run);
      const lo = Math.max(0,start), hi = Math.min(start+dz,run);
      this.matrix.makeScale(1,1,(hi-lo)/dz);
      this.matrix.setPosition(m(M.axis),top,a+(lo+hi)/2);
      this.mesh.setMatrixAt(i+1,this.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    return distance;
  }
}
