// The two ellipses have the same rise and widening. They meet wherever
// |x-XC| / CROSS_HALF = |z-zc| / half. Sweep one ruling (a straight line
// along a cylinder) from that diagonal out to the edge of the bay. Adjacent
// sweeps share the very same samples, but have separate normals and UVs.
import * as THREE from 'three';
import { BARRELS, XC, CROSS_HALF, XWALL, westLimit, WIDEN, RISE_EXTRADOS, SPRING } from './concourse-geometry.js';

export function vaultGlass(quality) {
  const pos = [], nor = [], uv = [];
  function triangle(a, b, c) {
    const area = (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
    if (Math.abs(area) < 1e-10) return; // a strip ending in a point
    for (const p of area > 0 ? [a, b, c] : [b, a, c]) {
      pos.push(p.x, p.y, p.z);
      nor.push(...p.normal);
      uv.push(...p.uv);
    }
  }
  const n = quality === 'low' ? 40 : 80;
  const angle = Math.asin(1 / WIDEN);
  for (const b of BARRELS) for (const cross of [false, true]) for (const side of [-1, 1]) {
    let prev;
    for (let i = -n; i <= n; i++) {
      const t = angle * i / n;
      const d = WIDEN * Math.sin(t);
      const y = SPRING + RISE_EXTRADOS * Math.cos(t);
      const slope = -RISE_EXTRADOS * Math.tan(t) / (WIDEN * (cross ? CROSS_HALF : b.half));
      const normal = new THREE.Vector3(cross ? slope : 0, -1, cross ? 0 : slope).normalize().toArray();
      function point(x, z) {
        return { x, y, z, normal, uv: cross ? [z / 0.55, x / 2] : [x / 0.55, z / 2] };
      }
      const x = XC + d * CROSS_HALF, z = b.zc + d * b.half;
      // The east half continues straight through the column row to the wall.
      const row = cross
        ? [point(x, b.zc + side * Math.abs(d) * b.half), point(x, side < 0 ? b.z0 : b.z1)]
        : [point(XC + side * Math.abs(d) * CROSS_HALF, z), point(side < 0 ? XWALL : westLimit(b), z)];
      if (prev) {
        triangle(prev[0], prev[1], row[0]);
        triangle(row[0], prev[1], row[1]);
      }
      prev = row;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}
