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
  (kit.lamps ||= []).push({ x, y: y - 0.3, z });
}

// A street lantern: a cast-iron post 16 ft high to the lantern's top, with
// a glazed four-sided lantern under a cap.
export function streetLantern(kit, x, z, y) {
  const top = y + m(16);
  kit.cylinder('iron', x, z, y, y + 0.6, 0.24, 0.2, { segments: 12, name: 'lamp post' });
  kit.cylinder('iron', x, z, y + 0.6, top - 1.0, 0.09, 0.065, { segments: 10, collide: false });
  kit.box('iron', x - 0.16, top - 1.02, z - 0.16, x + 0.16, top - 0.95, z + 0.16, { collide: false });
  kit.box('lampGlobe', x - 0.17, top - 0.95, z - 0.17, x + 0.17, top - 0.35, z + 0.17, { collide: false, shadow: false });
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    kit.box('iron', x + sx * 0.17 - 0.015, top - 0.95, z + sz * 0.17 - 0.015, x + sx * 0.17 + 0.015, top - 0.35, z + sz * 0.17 + 0.015, { collide: false });
  }
  const cap = new THREE.ConeGeometry(0.3, 0.3, 4);
  cap.rotateY(Math.PI / 4);
  cap.translate(x, top - 0.2, z);
  kit.add('iron', cap);
  (kit.lamps ||= []).push({ x, y: top - 0.65, z, street: true });
}

// A pipe railing from (ax, az) to (bx, bz) in feet on the floor at y: a top
// rail and a middle rail on posts about 6 ft apart, 3 ft 6 in high.
export function pipeRail(kit, ax, az, bx, bz, y) {
  const rail = 1.07;
  const len = Math.hypot(bx - ax, bz - az);
  if (len < 0.5) return;
  const p = (t, h) => ({ x: m(ax + (bx - ax) * t), y: y + h, z: m(az + (bz - az) * t) });
  kit.bar('iron', p(0, rail), p(1, rail), 0.05, 0.05);
  kit.bar('iron', p(0, rail * 0.5), p(1, rail * 0.5), 0.035, 0.035);
  const n = Math.max(1, Math.round(len / 6));
  // Crossed iron panels beneath the handrail (HABS NY-5471-9).
  for (let i = 0; i < n; i++) {
    const a = i/n, b = (i+1)/n;
    kit.bar("iron",p(a,0.12),p(b,rail-0.1),0.032,0.032);
    kit.bar("iron",p(b,0.12),p(a,rail-0.1),0.032,0.032);
    kit.bar("iron",p(a,0.12),p(b,0.12),0.035,0.035);
  }
  for (let i = 0; i <= n; i++) kit.bar('iron', p(i / n, 0), p(i / n, rail), 0.05, 0.05);
  kit.walk.addWall(m(ax), m(az), m(bx), m(bz), y - 0.5, y + rail, 'concourse railing');
}
