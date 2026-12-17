import { lathe } from './shapes.js';
import { crossedRail } from './stair-rails.js';
// Light fixtures as Gibbs describes them (ASCE Trans. 69, p. 269): small
// Nernst lamps rather than arc lamps, "because of the effective diffusion
// secured from numerous sources of light". Rings of lamps around the
// concourse columns and ring chandeliers for its central spaces (both seen
// in F3), ring chandeliers in the other public rooms, and lanterns on posts
// 16 ft high, 45 ft apart around the building. Forms are estimated (E29).
import * as THREE from 'three';
import { m } from './plan.js';

function globe(kit, x, y, z, r) {
  const g = new THREE.SphereGeometry(r, 10, 6);
  g.translate(x, y, z);
  kit.add('lampGlobe', g, { shadow: false });
}

function hoop(kit, key, x, y, z, radius, tube) {
  const t = new THREE.TorusGeometry(radius, tube, 6, 40);
  t.rotateX(Math.PI / 2);
  t.translate(x, y, z);
  kit.add(key, t, { shadow: false });
}

// A ring of lamps around a column of half-width `half` (meters), at height
// y: an iron hoop on four brackets, with globes standing on it.
export function columnRing(kit, x, z, y, half, { count = 10 } = {}) {
  const r = half + 0.75;
  hoop(kit, 'iron', x, y, z, r, 0.035);
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    kit.bar('iron', { x: x + dx * half, y: y - 0.45, z: z + dz * half }, { x: x + dx * r, y, z: z + dz * r }, 0.05, 0.05);
  }
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const gx = x + Math.cos(a) * r, gz = z + Math.sin(a) * r;
    kit.bar('iron', { x: gx, y, z: gz }, { x: gx, y: y + 0.18, z: gz }, 0.025, 0.025);
    globe(kit, gx, y + 0.3, gz, 0.12);
  }
  (kit.lamps ||= []).push({ x, y: y + 0.3, z });
}

// A ring chandelier hung from far above: a hoop of globes on three chains
// gathered to a single rod.
export function ringChandelier(kit, x, z, y, hangTo, { radius = 1.4, count = 14 } = {}) {
  hoop(kit, 'bronze', x, y, z, radius, 0.05);
  hoop(kit, 'bronze', x, y - 0.25, z, radius * 0.55, 0.03);
  const knot = y + 1.6;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    kit.bar('iron', { x: x + Math.cos(a) * radius, y, z: z + Math.sin(a) * radius }, { x, y: knot, z }, 0.02, 0.02);
  }
  kit.bar('iron', { x, y: knot, z }, { x, y: hangTo, z }, 0.035, 0.035);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    globe(kit, x + Math.cos(a) * radius, y - 0.16, z + Math.sin(a) * radius, 0.13);
  }
  globe(kit, x, y - 0.5, z, 0.2);
  (kit.lamps ||= []).push({ x, y: y - 0.3, z, radius });
}

// A street lantern: a cast-iron post 16 ft high to the lantern's top, with
// a glazed octagonal lantern under a domed cap.
export function streetLantern(kit, x, z, y) {
  const top = y + m(16);
  // Cast base, foot rings and tapered standard. The cantilevered
  // brackets below the light leave an open gap as in HABS NY-5471-2.
  const low=kit.quality==='low';
  const profile=low ? [[.24,0],[.24,.09],[.13,.43],[.08,.52],[.055,3.55],[.10,3.64]]:
    [[.24,0],[.24,.09],[.19,.13],[.15,.25],[.14,.4],[.17,.42],[.17,.47],
      [.094,.53],[.078,.65],[.056,3.44],[.09,3.49],[.064,3.55],[.1,3.64]];
  lathe(kit,'iron',x,z,profile.map(([r,h])=>[r,y+h]),low?6:8);
  kit.walk.addCircle(x,z,.24,y,y+.6,'lamp post');
  const canopy=[[.1,-1.27],[.055,-1.19],[.055,-1],[.225,-1],[.245,-.94]];
  const cap=[[.255,-.36],[.27,-.31],[.235,-.31],[.197,-.19],[.058,-.08],[.012,.03],[0,.03]];
  for(const section of [canopy,cap]) {
    lathe(kit,'iron',x,z,section.map(([r,h])=>[r,top+h]),8,{shadow:false});
  }
  kit.add('lampGlobe',new THREE.CylinderGeometry(.216,.19,.58,8).translate(x,top-.65,z),{shadow:false});
  for(let j=0;j<8;j++) {
    const a=j*Math.PI/4, at=(r,h)=>({x:x+Math.sin(a)*r,y:top+h,z:z+Math.cos(a)*r});
    kit.bar('iron',at(.192,-.95),at(.22,-.35),.023,.026,{shadow:false});
    if(j%2===0)kit.bar('iron',at(.068,-1.24),at(.198,-.98),.028,.035,{shadow:false});
  }
  (kit.lamps ||= []).push({ x, y: top - 0.65, z, street: true });
}

// A pipe railing from (ax, az) to (bx, bz) in feet on the floor at y: a top
// rail and a middle rail on posts about 6 ft apart, 3 ft 6 in high.
export function pipeRail(kit, ax, az, bx, bz, y) {
  const rail = 1.07;
  const len = Math.hypot(bx - ax, bz - az);
  if (len < 0.5) return;
  crossedRail(kit,{x:m(ax),y,z:m(az)},{x:m(bx),y,z:m(bz)});
  kit.walk.addWall(m(ax), m(az), m(bx), m(bz), y - 0.5, y + rail, 'concourse railing');
}
