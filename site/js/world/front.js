// The Seventh Avenue front (E38): the main entrance portico, six Doric
// columns across with four behind, projecting between two solid piers; the
// side colonnades of eight columns each set back behind it, before the
// front wall and its windows; and over the entrance the attic, wide as the
// piers, carrying the clock with its sculpture group, four eagles and a
// balustrade. Positions were measured on the street plan P1 about the
// front's own axis; the attic and its sculpture follow photograph
// 2016814960, taken from 32nd Street. Heights from R1 and F&O'B (FRONT).
import * as THREE from 'three';
import { m, FRONT, LEVEL } from './plan.js';
import { wallWithOpenings, lathe } from './shapes.js';
import { eagle, figure } from './sculpture.js';

const STEP = 0.17;                 // riser, m
const STYLO = 3 * STEP;            // the platform three steps up
const TREAD = 1.8;                 // ft

// z of the side colonnades' columns on the positive side, in feet.
export function sideColumnZ() {
  const { first, spacing, count } = FRONT.sideColumns;
  return Array.from({ length: count }, (_, k) => first + k * spacing);
}

// The intervals of a row of columns at zs, and their midpoints, for
// triglyphs over every column and every intercolumniation.
const withMidpoints = (zs) => [...zs, ...zs.slice(0, -1).map((z, i) => (z + zs[i + 1]) / 2)];

export function buildFront(kit) {
  const top = STYLO + m(FRONT.columnHeight);
  const ent = m(FRONT.entablature);
  const P = FRONT.porticoColumnZ, [pierIn, pierOut] = FRONT.pier;
  const porticoHalf = P[2] + 2.9;            // the portico platform's half width
  const sideEnd = FRONT.colonnadeHalfLength + 2;
  const sides = sideColumnZ();

  // Steps and platforms: the portico's from its front edge, the side
  // colonnades' set back behind it.
  steps(kit, -3 * TREAD, FRONT.depth, -porticoHalf, porticoHalf, 'main entrance portico');
  for (const s of [-1, 1]) {
    const [za, zb] = s < 0 ? [-sideEnd, -porticoHalf] : [porticoHalf, sideEnd];
    steps(kit, FRONT.sideStylobate - 3 * TREAD, FRONT.sideWall, za, zb, 'colonnade steps');
  }

  // Columns.
  for (const s of [-1, 1]) {
    for (const z of P) doricColumn(kit, FRONT.porticoFront, s * z, STYLO);
    for (const z of P.slice(0, 2)) doricColumn(kit, FRONT.columnRow, s * z, STYLO);
    for (const z of sides) doricColumn(kit, FRONT.columnRow, s * z, STYLO);
  }

  // Entablatures: the portico's well forward, the piers' and the side
  // colonnades' over their own faces, all at one height.
  const face = (x) => x - 0.45 * FRONT.columnDiameter;       // architrave face over a column row
  entablature(kit, face(FRONT.porticoFront), FRONT.depth, -porticoHalf, porticoHalf, top, ent, withMidpoints([-P[2], -P[1], -P[0], P[0], P[1], P[2]]));
  for (const s of [-1, 1]) {
    const z = (a, b) => (s < 0 ? [-b, -a] : [a, b]);
    entablature(kit, FRONT.pierFace - 0.6, FRONT.sideWall, ...z(pierIn, pierOut), top, ent, []);
    const [sa, sb] = z(pierOut, sideEnd + 2);
    entablature(kit, face(FRONT.columnRow), FRONT.sideWall, sa, sb, top, ent, withMidpoints(sides).map((v) => s * v));
    // Above the side colonnades, a balustrade with open sky behind it
    // (2016812426), pedestals over the columns.
    kit.box('granite', m(face(FRONT.columnRow) - 1.0), top + ent, m(sa), m(FRONT.sideWall + 6), top + ent + 0.25, m(sb), { collide: false });
    balustrade(kit, m(face(FRONT.columnRow) - 1.3), m(face(FRONT.columnRow) - 0.2), m(sa), m(sb), top + ent + 0.25, sides.map((v) => m(s * v)));
  }
  buildPiers(kit, top);
  buildWalls(kit, top, ent);
  buildAttic(kit, top + ent);
}

// Three granite steps rising west from x0 to a platform reaching x1 (feet),
// across z from za to zb, each walkable.
function steps(kit, x0, x1, za, zb, name) {
  for (let s = 0; s < 3; s++) {
    const xs = x0 + s * TREAD;
    kit.box('granite', m(xs), 0, m(za), m(x1), (s + 1) * STEP, m(zb), { collide: false });
    kit.walk.addRectFloor(m(xs), m(za), m(s === 2 ? x1 + 0.2 : xs + TREAD), m(zb), (s + 1) * STEP, name);
  }
}

// Architrave, frieze and cornice from the face x0 back to x1 (feet), along
// z from za to zb, with triglyphs at the given z.
function entablature(kit, x0, x1, za, zb, top, ent, triglyphs) {
  const [z0, z1] = [m(za), m(zb)];
  kit.box('granite', m(x0), top, z0, m(x1), top + ent * 0.38, z1, { collide: false });
  kit.box('granite', m(x0 + 0.2), top + ent * 0.38, z0, m(x1), top + ent * 0.78, z1, { collide: false });
  kit.box('granite', m(x0 - 1.3), top + ent * 0.78, z0, m(x1), top + ent, z1, { collide: false });
  for (const z of triglyphs) {
    kit.box('granite', m(x0 - 0.05), top + ent * 0.4, m(z - 0.9), m(x0 + 0.2), top + ent * 0.76, m(z + 0.9), { collide: false });
  }
  // Coffered ceiling under the entablature's depth.
  kit.box('graniteShade', m(x0), top - 0.05, z0, m(x1), top + 0.2, z1, { collide: false });
}

// The piers flanking the portico: solid from their faces back through the
// wall, with a pilaster at the outer end and a carved panel high on the face
// (2016814960).
function buildPiers(kit, top) {
  const [a, b] = FRONT.pier;
  for (const s of [-1, 1]) {
    const lo = (u, v) => Math.min(m(s * u), m(s * v)), hi = (u, v) => Math.max(m(s * u), m(s * v));
    kit.box('granite', m(FRONT.pierFace), 0, lo(a, b), m(FRONT.sideWall + 3.5), top, hi(a, b), { name: 'entrance pier' });
    kit.box('granite', m(FRONT.pierFace - 0.6), STYLO, lo(b - 3.6, b - 0.3), m(FRONT.pierFace), top, hi(b - 3.6, b - 0.3), { collide: false });
    kit.box('granite', m(FRONT.pierFace - 0.35), m(27), lo(41.5, 46.5), m(FRONT.pierFace), m(31.5), hi(41.5, 46.5), { collide: false });
  }
}

// The vestibule's front wall between the piers, with its three doorways
// (P1), and the front wall behind each side colonnade with a window in
// every bay.
function buildWalls(kit, top, ent) {
  const t = 3.5;
  const [a] = FRONT.pier;
  wallWithOpenings(kit, 'graniteShade', {
    axis: 'x', at: m(FRONT.depth), u0: m(-a), u1: m(a), y0: 0, y1: top + ent, thickness: m(t), name: 'main entrance wall',
    openings: [-16, 0, 16].map((zc) => ({ u0: m(zc - 5.5), u1: m(zc + 5.5), y0: 0, y1: m(26), arch: false })),
  });
  kit.walk.addRectFloor(m(FRONT.depth - 0.5), m(-22), m(FRONT.depth + t + 4), m(22), LEVEL.arcade, 'main entrance');
  const sides = sideColumnZ();
  const bays = sides.slice(0, -1).map((z, i) => (z + sides[i + 1]) / 2);
  const end = FRONT.colonnadeHalfLength + 4, [, b] = FRONT.pier;
  for (const s of [-1, 1]) {
    const openings = bays.map((z) => ({ u0: m(s * z - 2.8), u1: m(s * z + 2.8), y0: m(4), y1: m(24), arch: false }));
    wallWithOpenings(kit, 'graniteShade', {
      axis: 'x', at: m(FRONT.sideWall), u0: m(s < 0 ? -end : b), u1: m(s < 0 ? -b : end), y0: 0, y1: top + ent,
      thickness: m(t), openings, name: 'Seventh Avenue front wall',
    });
    for (const o of openings) kit.box('facadeGlass', m(FRONT.sideWall + 1.5), o.y0, o.u0, m(FRONT.sideWall + 1.6), o.y1, o.u1, { collide: false, shadow: false });
    const [za, zb] = s < 0 ? [-FRONT.colonnadeHalfLength, -b] : [b, FRONT.colonnadeHalfLength];
    kit.box('shopInterior', m(FRONT.sideWall + t), 0, m(za), m(FRONT.sideWall + t + 0.3), m(28), m(zb), { collide: false });
  }
}

// The attic over the entrance, from the cornice at y0 (meters): a projecting
// lower stage on whose ledge the sculpture stands, the attic proper with its
// corner strips and cornice, and a balustrade on top (2016814960).
function buildAttic(kit, y0) {
  const H = FRONT.atticHalfWidth;
  const ledge = m(53);                           // where the eagles and the clock group stand
  const face = 5.0, back = FRONT.sideWall - 2;   // ft
  const corniceTop = m(FRONT.pavilionTop - 4.75);
  // The lower stage stands on the portico's cornice and, set back, on the
  // piers' cornices.
  const P = FRONT.porticoColumnZ[2] + 2.9;
  kit.box('granite', m(2.2), y0, m(-P), m(back), ledge, m(P), { collide: false });
  for (const s of [-1, 1]) {
    kit.box('granite', m(5.4), y0, Math.min(m(s * P), m(s * H)), m(back), ledge, Math.max(m(s * P), m(s * H)), { collide: false });
  }
  kit.box('granite', m(face), ledge, m(-H), m(back), corniceTop - 0.35, m(H), { collide: false });
  kit.box('granite', m(face - 1.2), corniceTop - 0.35, m(-H - 0.8), m(back), corniceTop, m(H + 0.8), { collide: false });
  for (const s of [-1, 1]) {
    kit.box('granite', m(face - 0.3), ledge, Math.min(m(s * (H - 4)), m(s * H)), m(face), corniceTop - 0.35, Math.max(m(s * (H - 4)), m(s * H)), { collide: false });
  }
  const pedestals = Array.from({ length: 9 }, (_, k) => m(-H + (k * 2 * H) / 8));
  balustrade(kit, m(face - 0.6), m(face + 0.5), m(-H), m(H), corniceTop, pedestals);
  // Eagles over the portico's outer columns, on the ledge.
  for (const z of [-36.45, -23.5, 23.5, 36.45]) eagle(kit, m(3.9), ledge, m(z), m(5));
  buildClock(kit, ledge, face);
}

// The Seventh Avenue clock: dial 7 ft across (R1 p. 10; Gibbs p. 267 gives
// 6 ft for the four exterior clocks), center 61 ft above the sidewalk on the
// axis of 32nd Street (E28), in a carved surround on a base, between two
// standing winged figures with a small eagle beyond each (2016814960).
function buildClock(kit, ledge, face) {
  const cr = m(FRONT.clockDial) / 2;
  const cy = m(FRONT.clockCenter);
  const x = m(face) - 0.3;
  kit.box('granite', m(2.6), ledge, m(-10.5), m(face), ledge + m(1), m(10.5), { collide: false });
  kit.box('granite', x - 0.15, ledge + m(1), -cr * 0.8, m(face), cy - cr, cr * 0.8, { collide: false });
  const ring = new THREE.TorusGeometry(cr + 0.22, 0.26, 8, 40);
  ring.rotateY(Math.PI / 2);
  ring.translate(x - 0.05, cy, 0);
  kit.add('granite', ring);
  const disk = new THREE.CylinderGeometry(cr + 0.1, cr + 0.1, 0.4, 40);
  disk.rotateZ(Math.PI / 2);
  disk.translate(x + 0.15, cy, 0);
  kit.add('granite', disk);
  kit.clocks.add({ x: x - 0.06, y: cy, z: 0 }, { x: -1, z: 0 }, cr);
  for (const s of [-1, 1]) {
    figure(kit, m(3.9), ledge + m(1), m(s * 6.4), m(8.5), s);
    eagle(kit, m(3.9), ledge + m(1), m(s * 9.6), m(2.8));
  }
}

// Roman Doric column with a slight entasis, unfluted, on the stylobate.
export function doricColumn(kit, xFt, zFt, baseY) {
  const d = m(FRONT.columnDiameter);
  const h = m(FRONT.columnHeight);
  const r = d / 2;
  const prof = [
    [r * 1.18, 0], [r * 1.18, 0.18], [r * 1.08, 0.24], [r * 1.05, 0.34], [r, 0.42],  // base
    [r * 0.995, h * 0.33], [r * 0.93, h * 0.86], [r * 0.9, h - 0.62],                 // shaft with entasis
    [r * 0.96, h - 0.58], [r * 0.96, h - 0.52], [r * 0.9, h - 0.5],                  // necking ring
    [r * 1.12, h - 0.26], [r * 1.18, h - 0.22],                                     // echinus
  ];
  lathe(kit, 'graniteColumn', m(xFt), m(zFt), prof.map(([rr, y]) => [rr, y + baseY]), 32);
  // Abacus.
  const a = r * 1.25;
  kit.box('granite', m(xFt) - a, baseY + h - 0.22, m(zFt) - a, m(xFt) + a, baseY + h, m(zFt) + a, { collide: false });
  kit.walk.addCircle(m(xFt), m(zFt), r * 1.05, baseY, baseY + h, 'Doric column');
}

// A stone balustrade along z from za to zb (meters) between x0 and x1:
// plinth, balusters and rail, 3 ft 9 in high, with pedestals at the given z
// (meters) that fall within it.
export function balustrade(kit, x0, x1, za, zb, y, pedestals) {
  const h = m(3.75);
  kit.box('granite', x0, y, za, x1, y + 0.25, zb, { collide: false });
  kit.box('granite', x0 - 0.05, y + h - 0.25, za, x1 + 0.05, y + h, zb, { collide: false });
  const xc = (x0 + x1) / 2;
  for (let z = za + 0.2; z < zb - 0.1; z += 0.34) {
    lathe(kit, 'graniteColumn', xc, z, [[0.07, 0], [0.11, 0.1], [0.06, 0.3], [0.12, 0.55], [0.06, 0.8], [0.09, h - 0.5]].map(([r, yy]) => [r, yy + y + 0.25]), 6);
  }
  for (const z of pedestals) {
    if (z < za - 0.01 || z > zb + 0.01) continue;
    kit.box('granite', x0 - 0.05, y, z - 0.3, x1 + 0.05, y + h, z + 0.3, { collide: false });
  }
}
