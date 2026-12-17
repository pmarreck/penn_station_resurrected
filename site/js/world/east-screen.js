// The east elevation, looking back toward the waiting room (E42).
import * as THREE from 'three';
import { CONCOURSE as C, LEVEL, PASSAGE, m } from './plan.js';
import { wallWithOpenings } from './shapes.js';

// Painted lettering on a transparent band, in a period serif.
export function letteredBand(text, w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(0,0,0,0)';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#2b2620';
  ctx.font = `${Math.round(h * 0.62)}px "Times New Roman", Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (ctx.letterSpacing !== undefined) ctx.letterSpacing = `${Math.round(h * 0.12)}px`;
  ctx.fillText(text, w / 2, h / 2 + h * 0.04);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// A rusticated arch ring of voussoirs with a keystone, standing on a wall
// face at x, around an arch centered at (z, y) between radii r0 and r1.
function archRing(kit, x, z, y, r0, r1) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, r1, 0, Math.PI, false);
  shape.lineTo(-r0, 0);
  shape.absarc(0, 0, r0, Math.PI, 0, true);
  shape.lineTo(r1, 0);
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: false, curveSegments: 24 });
  g.rotateY(Math.PI / 2);
  g.translate(x, y, z);
  kit.add('granite', g);
  // Joints between voussoirs, every 9 degrees, as shallow grooves.
  for (let a = 9; a < 180; a += 9) {
    const t = (a * Math.PI) / 180;
    kit.bar('travertineDark', { x: x + 0.125, y: y + Math.sin(t) * r0, z: z + Math.cos(t) * r0 }, { x: x + 0.125, y: y + Math.sin(t) * r1, z: z + Math.cos(t) * r1 }, 0.028, 0.017);
  }
  kit.box('granite', x, y + r0 - 0.15, z - 0.55, x + 0.3, y + r1 + 0.25, z + 0.55, { collide: false });
}

const y = h => LEVEL.concourse + m(h);
const face = C.eastWallFace;
const opening = (z, half, sill, top, arch = true) =>
  ({ u0: m(z - half), u1: m(z + half), y0: y(sill), y1: y(top), arch });

// Cut the glass itself to the arch. The screen is seen from both rooms.
// Coordinates here are in feet from the face, floor and window center.
function windowLight(kit, z, radius, sill, crown, great = false) {
  const h = crown - radius;
  const pane = new THREE.Shape();
  pane.moveTo(-radius, sill);
  pane.lineTo(radius, sill);
  pane.absarc(0, h, radius, 0, Math.PI, false);
  pane.closePath();
  const glass = new THREE.ShapeGeometry(pane, 20);
  glass.scale(m(1), m(1), 1);
  glass.rotateY(Math.PI / 2);
  const depth = great ? -0.6 : -1.25;
  glass.translate(m(face + depth), y(0), m(z));
  kit.add('interiorGlass', glass, { shadow: false });

  const point = (u, v, d) => ({ x: m(face + depth + d), y: y(v), z: m(z + u) });
  function rail(a, b, size, d = size * 0.4) {
    kit.bar('ironLight', point(...a, d), point(...b, d), m(size * 1.4), m(size), { shadow: false });
  }
  const divisions = great ? 15 : 6;
  for (let i = 1; i < divisions; i++) {
    const u = radius * (2 * i / divisions - 1);
    const heavy = great ? i % 3 === 0 : i % 2 === 0;
    const top = great ? h + Math.sqrt(radius ** 2 - u ** 2) : h;
    rail([u, sill], [u, top], heavy ? (great ? 0.6 : 0.32) : 0.115);
  }
  // Projecting ventilators, hinged at their heads. Leave the middle
  // light clear on the axis of the passage.
  for(const u of great ? [-15.2,-7.6,7.6,15.2] : [0]){
    const half=great?3.58:1.9;
    const high=sill+(great?11.85:9), low=high-(great?7.9:4.5);
    for(const d of [-half,0,half])
      kit.bar('ironLight',point(u+d,high,0.08),point(u+d,low,1.73),0.043,0.045,{shadow:false});
    rail([u-half,low],[u+half,low],0.21,1.73);
    const sash=new THREE.PlaneGeometry(m(half*2),m(Math.hypot(high-low,1.65)));
    sash.rotateX(-Math.atan2(1.65,high-low)).rotateY(Math.PI/2);
    const mid=point(u,(low+high)/2,0.905);
    kit.add('interiorGlass',sash.translate(mid.x,mid.y,mid.z),{shadow:false});
  }
  const rows = great ? 9 : 5;
  for (let j = 1; j <= rows; j++) {
    const v = sill + (crown - sill) * j / (rows + 1);
    if (!great && v >= h - 1) break;
    const span = Math.sqrt(radius ** 2 - Math.max(0, v - h) ** 2);
    rail([-span, v], [span, v], j % 2 ? 0.12 : 0.23);
  }
  if (!great) {
    rail([-radius, h], [radius, h], 0.42);
    const arc = (r, a) => [r * Math.cos(a), h + r * Math.sin(a)];
    for (let i = 0; i < 16; i++) {
      const a = Math.PI * i / 16;
      rail(arc(2.1, a), arc(2.1, a + Math.PI / 16), 0.21);
      if (i && i % 2 === 0) rail(arc(2.1, a), arc(radius, a), 0.12);
    }
  }
  // Projecting sill, recessed shadow line and semicircular stone surround.
  const front = m(face + (great ? 1.5 : 0));
  kit.box('granite', front - 0.2, y(sill - 0.65), m(z - radius - 1), front + 0.22, y(sill), m(z + radius + 1), { collide: false });
  archRing(kit, front, m(z), y(h), m(radius), m(radius + (great ? 3 : 1.2)));
}

export function eastScreen(kit) {
  // The five-light window is on axis. Its outer jambs sit between
  // the flanking windows and the passage walls on Gibbs Fig. 2.
  const side = [37, 58, 80, 102, 123, 146].flatMap(z => [-z, z]);
  const width = PASSAGE.halfWidth, top = C.eastCornice;
  const center = [opening(0, width - 1, 0, 11, false), opening(0, 19, 15.5, 55)];
  const masonry = (at, half, height, depth, openings) => wallWithOpenings(kit, 'granite', {
    axis: 'x', at: m(face + at), u0: m(-half), u1: m(half),
    y0: y(0), y1: y(height), thickness: m(depth), openings,
    name: 'concourse east wall',
  });
  masonry(-C.screenDepth, C.endZ, top, C.screenDepth, [
    ...center, ...side.flatMap(z => [opening(z, 6, 17, 44), opening(z, 4, 0, 10, false)]),
  ]);
  masonry(0, width + 1, top, 1.5, center);
  const course = (key, lo, hi, half, projection) =>
    kit.box(key, m(face - C.screenDepth), y(lo), m(-half), m(face + projection), y(hi), m(half), { collide: false });
  // The raised attic masks the bottom of the center light, like the print.
  course('granite', top, C.atticTop, C.atticHalf, 1.5);
  for (const [h, half, offset] of [[top, C.endZ, 0], [C.atticTop, C.atticHalf, 1.5]]) {
    for(let u=-half+1;u<half;u+=1.3) {
      if(!offset && Math.abs(u)<C.atticHalf) continue;
      kit.box('granite',m(face+offset+0.6),y(h-2.3),m(u-0.32),m(face+offset+1.10),y(h-1.5),m(u+0.32),{collide:false});
    }
    course('granite', h - 4, h - 3.5, half, offset + 0.65);
    course('graniteShade', h - 1.65, h - 1.3, half, offset + 0.85);
    course('granite', h - 1.3, h - 0.5, half, offset + 1.45);
    course('granite', h - 0.5, h, half, offset + 1.9);
  }
  course('granite', 13.9, 14.5, C.endZ, 0.65);
  course('granite', 13.9, 14.5, width + 1, 2.25);
  windowLight(kit, 0, 19, 15.5, 55, true);
  for (const z of side) {
    windowLight(kit, z, 6, 17, 44);
    // Tall glazed leaves and a transom at each side-room doorway (Gibbs).
    const door = (key, a, b, lo, hi, d) => kit.box(key, m(face - 2), y(lo), m(z + a),
      m(face - 2 + d), y(hi), m(z + b), { collide: false, shadow: false });
    door('interiorGlass', -4, 4, 0, 10, 0.06);
    kit.walk.addWall(m(face - 2), m(z - 4), m(face - 2), m(z + 4), y(0), y(10), 'glazed doors');
    for (const u of [-3.85, 0, 3.85]) door('darkWood', u - 0.15, u + 0.15, 0, 10, 0.4);
    door('darkWood', -4, 4, 0, 1.3, 0.42);
    door('darkWood', -4, 4, 7.7, 8.1, 0.42);
    for (const u of [-0.45, 0.45]) door('brass', u - 0.065, u + 0.065, 3, 4.5, 0.55);
  }
  // Keep the full public passage open under the transom. F3 shows
  // door leaves, but their operating arrangement is uncertain.
  const x = m(face - 0.4);
  kit.box('interiorGlass', x, y(8), m(-26), x + 0.03, y(11), m(26), { collide: false, shadow: false });
  kit.box('darkWood', x - 0.1, y(7.7), m(-26), x + 0.12, y(8.1), m(26), { collide: false });
  for (let z = -22; z <= 22; z += 4) {
    kit.box('darkWood', x - 0.06, y(8), m(z - 0.1), x + 0.08, y(11), m(z + 0.1), { collide: false });
  }
  const sign = new THREE.PlaneGeometry(m(43), m(1.55));
  sign.rotateY(Math.PI / 2);
  sign.translate(m(face + 1.5) + 0.01, y(12.45), 0);
  const map = letteredBand('TICKET OFFICES · BAGGAGE AND PARCEL ROOMS', 2048, 96);
  kit.object(new THREE.Mesh(sign, new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.8 })));
}
