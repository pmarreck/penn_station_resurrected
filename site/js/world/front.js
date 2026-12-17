// The station's entrance fronts (E38). Each is a portico of six Doric
// columns across with four behind, projecting between two solid piers, with
// colonnades either side and over the entrance an attic as wide as the
// piers, carrying a clock with its sculpture group, eagles and a balustrade.
// On Seventh Avenue the colonnades stand before the front wall and its
// windows (the main entrance, measured on the street plan P1 about the
// front's own axis; attic and sculpture after photograph 2016814960). On
// 31st and 33rd Streets the colonnades open onto the carriage courts below
// and the portico leads to the bridge into the general waiting room (R1
// pp. 10-11; P1; E39). Each front is built in its own frame (frame.js):
// d inward from the portico's edge and u along the front, in feet.
import * as THREE from 'three';
import { m, FRONT, LEVEL } from './plan.js';
import { wallWithOpenings, lathe } from './shapes.js';
import { eagle, figure, rosette } from './sculpture.js';

const STEP = 0.17;                 // riser, m
const STYLO = 3 * STEP;            // the platform three steps up
const TREAD = 1.8;                 // ft

// The Seventh Avenue front's spec, from the measured FRONT dimensions.
export const MAIN_ENTRANCE = Object.freeze({
  name: 'main entrance portico',
  porticoFront: FRONT.porticoFront,
  columnRow: FRONT.columnRow,
  porticoU: FRONT.porticoColumnZ,
  sideColumns: FRONT.sideColumns,
  pier: FRONT.pier,
  pierFace: FRONT.pierFace,
  colonnadeEnd: FRONT.colonnadeHalfLength + 2,
  atticHalfWidth: FRONT.atticHalfWidth,
  // Behind the colonnades, a walk before the front wall; behind the
  // portico, the vestibule's wall.
  walls: Object.freeze({ sideStylobate: FRONT.sideStylobate, sideWall: FRONT.sideWall, depth: FRONT.depth }),
});

// u of the side colonnades' columns on the positive side, in feet.
export function sideColumnU(S) {
  const { first, spacing, count } = S.sideColumns;
  return Array.from({ length: count }, (_, k) => first + k * spacing);
}

// A row of columns at us and their midpoints, for triglyphs over every
// column and every intercolumniation.
const withMidpoints = (us) => [...us, ...us.slice(0, -1).map((u, i) => (u + us[i + 1]) / 2)];

export function buildFront(kit, F, S) {
  const top = STYLO + m(FRONT.columnHeight);
  const ent = m(FRONT.entablature);
  const P = S.porticoU, [pierIn, pierOut] = S.pier;
  const porticoHalf = P[2] + 2.9;            // the portico platform's half width
  const sides = sideColumnU(S);
  const W = S.walls;
  // How far back the portico, the piers and the colonnades' roofs reach.
  const porticoBack = W ? W.depth : S.columnRow + 4;
  const sideBack = W ? W.sideWall : S.columnRow + 4;

  // Steps and platforms: the portico's from its front edge; the side
  // colonnades' set back behind it, or a plinth before the court.
  steps(kit, F, -3 * TREAD, porticoBack, -porticoHalf, porticoHalf, S.name);
  for (const s of [-1, 1]) {
    const [ua, ub] = s < 0 ? [-S.colonnadeEnd, -porticoHalf] : [porticoHalf, S.colonnadeEnd];
    if (W) steps(kit, F, W.sideStylobate - 3 * TREAD, W.sideWall, ua, ub, 'colonnade steps');
    else F.box(kit, 'granite', S.columnRow - 3.5, 0, ua, S.columnRow + 3.5, STYLO, ub, { name: 'colonnade plinth' });
  }

  // Columns.
  for (const s of [-1, 1]) {
    for (const u of P) doricColumnAt(kit, F, S.porticoFront, s * u, STYLO);
    for (const u of P.slice(0, 2)) doricColumnAt(kit, F, S.columnRow, s * u, STYLO);
    for (const u of sides) doricColumnAt(kit, F, S.columnRow, s * u, STYLO);
  }

  // Entablatures: the portico's well forward, the piers' and the side
  // colonnades' over their own faces, all at one height.
  const face = (d) => d - 0.45 * FRONT.columnDiameter;       // architrave face over a column row
  entablature(kit, F, face(S.porticoFront), porticoBack, -porticoHalf, porticoHalf, top, ent, withMidpoints([-P[2], -P[1], -P[0], P[0], P[1], P[2]]));
  for (const s of [-1, 1]) {
    const span = (a, b) => (s < 0 ? [-b, -a] : [a, b]);
    entablature(kit, F, S.pierFace - 0.6, sideBack, ...span(pierIn, pierOut), top, ent, []);
    const [sa, sb] = span(pierOut, S.colonnadeEnd + 2);
    entablature(kit, F, face(S.columnRow), sideBack, sa, sb, top, ent, withMidpoints(sides).map((v) => s * v));
    // Above the side colonnades, a balustrade with open sky behind it
    // (2016812426), pedestals over the columns.
    const bd = face(S.columnRow);
    F.box(kit, 'granite', bd - 1.0, top + ent, sa, sideBack + (W ? 6 : 0), top + ent + 0.25, sb, { collide: false });
    balustrade(kit, F, m(bd - 1.3), m(bd - 0.2), m(sa), m(sb), top + ent + 0.25, sides.map((v) => m(s * v)));
    // Between the columns of an open colonnade, a balustrade over the court.
    if (!W) balustrade(kit, F, m(S.columnRow - 0.5), m(S.columnRow + 0.5), m(sa), m(sb), STYLO, []);
  }
  buildPiers(kit, F, S, top, W ? W.sideWall + 3.5 : S.columnRow + 4);
  if (W) buildWalls(kit, F, S, top, ent);
  buildAttic(kit, F, S, top + ent, W ? W.sideWall - 2 : S.columnRow + 4);
}

// Three granite steps rising inward from d0 to a platform reaching d1
// (feet), across u from ua to ub, each walkable.
function steps(kit, F, d0, d1, ua, ub, name) {
  for (let s = 0; s < 3; s++) {
    const ds = d0 + s * TREAD;
    F.box(kit, 'granite', ds, 0, ua, d1, (s + 1) * STEP, ub, { collide: false });
    F.floor(kit, ds, ua, s === 2 ? d1 + 0.2 : ds + TREAD, ub, (s + 1) * STEP, name);
  }
}

// Architrave, frieze and cornice from the face d0 back to d1 (feet), along
// u from ua to ub, with triglyphs at the given u.
function entablature(kit, F, d0, d1, ua, ub, top, ent, triglyphs) {
  F.box(kit, 'granite', d0, top, ua, d1, top + ent * 0.38, ub, { collide: false });
  F.box(kit, 'granite', d0 + 0.2, top + ent * 0.38, ua, d1, top + ent * 0.78, ub, { collide: false });
  F.box(kit, 'granite', d0 - 1.3, top + ent * 0.78, ua, d1, top + ent, ub, { collide: false });
  for (const u of triglyphs) {
    const trim={collide:false};
    F.box(kit,'graniteShade',d0,top+ent*0.39,u-0.91,d0+0.2,top+ent*0.68,u+0.91,trim);
    for(const offset of [-0.644,0,0.644]) {
      F.box(kit,'granite',d0-0.11,top+ent*0.39,u+offset-0.23,d0,top+ent*0.68,u+offset+0.23,trim);
    }
    F.box(kit,'granite',d0-0.195,top+ent*0.341,u-1.01,d0,top+ent*0.382,u+1.01,trim);
    if(kit.quality!=='low') for(let j=0;j<6;j++){
      const mid=u+(j-2.5)*0.326;
      F.box(kit,'granite',d0-0.16,top+ent*0.317,mid-0.093,d0,top+ent*0.341,mid+0.093,trim);
    }
  }
  F.box(kit,'graniteShade',d0-0.2,top+ent*0.69,ua,d0+0.23,top+ent*0.74,ub,{collide:false});
  for(let u=ua+0.74;u<ub-0.3;u+=1.5)
    F.box(kit,'granite',d0-0.76,top+ent*0.72,u-0.38,d0+0.14,top+ent*0.78,u+0.38,{collide:false});
  // Coffered ceiling under the entablature's depth.
  F.box(kit, 'graniteShade', d0, top - 0.05, ua, d1, top + 0.2, ub, { collide: false });
}

// The piers flanking the portico: solid from their faces back to `back`,
// with a pilaster at the outer end and a carved panel high on the face
// (2016814960).
function buildPiers(kit, F, S, top, back) {
  const [a, b] = S.pier;
  for (const s of [-1, 1]) {
    const span = (p, q) => (s < 0 ? [-q, -p] : [p, q]);
    const [pa, pb] = span(a, b);
    F.box(kit, 'granite', S.pierFace, 0, pa, back, top, pb, { name: 'entrance pier' });
    const [la, lb] = span(b - 3.6, b - 0.3);
    F.box(kit, 'granite', S.pierFace - 0.6, STYLO, la, S.pierFace, top, lb, { collide: false });
    const c = (a + b) / 2;
    const [ca, cb] = span(c - 2.5, c + 2.5);
    rosette(kit,F,m(S.pierFace-0.4),m(29.25),m(s*c),m(4.32));
    F.box(kit, 'granite', S.pierFace - 0.35, m(27), ca, S.pierFace, m(31.5), cb, { collide: false });
  }
}

// Seventh Avenue only: the vestibule's front wall between the piers, with its
// three doorways (P1), and the front wall behind each side colonnade with a
// window in every bay. Built in world terms (the frame there is the world).
function buildWalls(kit, F, S, top, ent) {
  if (F.inward.x !== 1) throw new Error('the front walls are built for the Seventh Avenue frame');
  const t = 3.5;
  const W = S.walls;
  const [a, b] = S.pier;
  wallWithOpenings(kit, 'graniteShade', {
    axis: 'x', at: m(W.depth), u0: m(-a), u1: m(a), y0: 0, y1: top + ent, thickness: m(t), name: 'main entrance wall',
    openings: [-16, 0, 16].map((zc) => ({ u0: m(zc - 5.5), u1: m(zc + 5.5), y0: 0, y1: m(26), arch: false })),
  });
  kit.walk.addRectFloor(m(W.depth - 0.5), m(-22), m(W.depth + t + 4), m(22), LEVEL.arcade, 'main entrance');
  const sides = sideColumnU(S);
  const bays = sides.slice(0, -1).map((z, i) => (z + sides[i + 1]) / 2);
  const end = S.colonnadeEnd + 2;
  for (const s of [-1, 1]) {
    const openings = bays.map((z) => ({ u0: m(s * z - 2.8), u1: m(s * z + 2.8), y0: m(4), y1: m(24), arch: false }));
    wallWithOpenings(kit, 'graniteShade', {
      axis: 'x', at: m(W.sideWall), u0: m(s < 0 ? -end : b), u1: m(s < 0 ? -b : end), y0: 0, y1: top + ent,
      thickness: m(t), openings, name: 'Seventh Avenue front wall',
    });
    for (const o of openings) kit.box('facadeGlass', m(W.sideWall + 1.5), o.y0, o.u0, m(W.sideWall + 1.6), o.y1, o.u1, { collide: false, shadow: false });
    const [za, zb] = s < 0 ? [-(end - 4), -b] : [b, end - 4];
    kit.box('shopInterior', m(W.sideWall + t), 0, m(za), m(W.sideWall + t + 0.3), m(28), m(zb), { collide: false });
  }
}

// The attic over the entrance, from the cornice at y0 (meters) back to
// `back` (feet): a projecting lower stage on whose ledge the sculpture
// stands, the attic proper with its corner strips and cornice, and a
// balustrade on top (2016814960).
function buildAttic(kit, F, S, y0, back) {
  const H = S.atticHalfWidth;
  const ledge = m(53);                           // where the eagles and the clock group stand
  const face = 5.0;                              // ft
  const corniceTop = m(FRONT.pavilionTop - 4.75);
  // The lower stage stands on the portico's cornice and, set back, on the
  // piers' cornices.
  const P = S.porticoU[2] + 2.9;
  F.box(kit, 'granite', 2.2, y0, -P, back, ledge, P, { collide: false });
  for (const s of [-1, 1]) {
    F.box(kit, 'granite', 5.4, y0, Math.min(s * P, s * H), back, ledge, Math.max(s * P, s * H), { collide: false });
  }
  F.box(kit, 'granite', face, ledge, -H, back, corniceTop - 0.35, H, { collide: false });
  F.box(kit, 'granite', face - 1.2, corniceTop - 0.35, -H - 0.8, back, corniceTop, H + 0.8, { collide: false });
  for (const s of [-1, 1]) {
    F.box(kit, 'granite', face - 0.3, ledge, Math.min(s * (H - 4), s * H), face, corniceTop - 0.35, Math.max(s * (H - 4), s * H), { collide: false });
  }
  const pedestals = Array.from({ length: 9 }, (_, k) => m(-H + (k * 2 * H) / 8));
  balustrade(kit, F, m(face - 0.6), m(face + 0.5), m(-H), m(H), corniceTop, pedestals);
  // Eagles over the portico's outer columns, on the ledge.
  for (const u of [-S.porticoU[2], -S.porticoU[1], S.porticoU[1], S.porticoU[2]]) eagle(kit, F, m(3.9), ledge, m(u), m(5));
  const dial = buildClock(kit, F, ledge, face);
  if (S === MAIN_ENTRANCE) kit.clocks.seventh = dial;
}

// The clock over each entrance: on Seventh Avenue, dial 7 ft across (R1
// p. 10; Gibbs p. 267 gives 6 ft for the four exterior clocks), center 61 ft
// above the sidewalk on the axis of 32nd Street (E28); on the side streets,
// "ornamental clocks and eagles, similar to those in the Seventh Avenue
// front" (R1 p. 11). Each in a carved surround on a base, between two
// standing winged figures with a small eagle beyond each (2016814960).
function buildClock(kit, F, ledge, face) {
  const cr = m(FRONT.clockDial) / 2;
  const cy = m(FRONT.clockCenter);
  const dm = m(face) - 0.3;                      // the dial's plane, local meters
  F.box(kit, 'granite', 2.4, ledge, -10.5, face, ledge + m(1), 10.5, { collide: false });
  F.boxm(kit, 'granite', dm - 0.15, ledge + m(1), -cr * 0.8, m(face), cy - cr, cr * 0.8, { collide: false });
  const place = (g, d) => {
    F.orient(g);
    const c = F.pm(d, cy, 0);
    g.translate(c.x, c.y, c.z);
    kit.add('granite', g);
  };
  // Molded stone fillets and paired leaves around the outer dial.
  for(const [radius,depth] of [[0.064,0.294],[0.391,0.251]]) {
    place(new THREE.TorusGeometry(cr+radius,0.047,5,48).rotateY(Math.PI/2),dm-depth);
  }
  if(kit.quality!=='low') for(let i=0;i<32;i++) {
    const angle=i*Math.PI/16;
    for(const side of [-1,1]) {
      const leaf=new THREE.SphereGeometry(1,6,3);
      leaf.scale(0.063,0.065,0.151).rotateX(side*0.582).translate(0,cr+0.22+side*0.063,0);
      place(leaf.rotateX(angle), dm-0.313);
    }
  }
  const ring = new THREE.TorusGeometry(cr + 0.22, 0.26, 8, 40);
  ring.rotateY(Math.PI / 2);
  place(ring, dm - 0.05);
  const disk = new THREE.CylinderGeometry(cr + 0.1, cr + 0.1, 0.6, 40);
  disk.rotateZ(Math.PI / 2);
  place(disk, dm + 0.03);
  const dial = F.pm(dm - 0.28, cy, 0);
  kit.clocks.add(dial, F.outward, cr);
  for (const s of [-1, 1]) {
    figure(kit, F, m(3.9), ledge + m(1), m(s * 6.4), m(8.5), s);
    eagle(kit, F, m(3.9), ledge + m(1), m(s * 9.6), m(2.8));
  }
  return dial;
}

// Roman Doric column with a slight entasis, unfluted, on the stylobate, at
// world (x, z) in feet.
export function doricColumn(kit, xFt, zFt, baseY) {
  doricColumnM(kit, m(xFt), m(zFt), baseY);
}

function doricColumnAt(kit, F, d, u, baseY) {
  const p = F.p(d, 0, u);
  doricColumnM(kit, p.x, p.z, baseY);
}

function doricColumnM(kit, x, z, baseY) {
  const d = m(FRONT.columnDiameter);
  const h = m(FRONT.columnHeight);
  const r = d / 2;
  const prof = [
    [r * 1.18, 0], [r * 1.18, 0.18], [r * 1.08, 0.24], [r * 1.05, 0.34], [r, 0.42],  // base
    [r * 0.995, h * 0.33], [r * 0.93, h * 0.86], [r * 0.9, h - 0.62],                 // shaft with entasis
    [r * 0.96, h - 0.58], [r * 0.96, h - 0.52], [r * 0.9, h - 0.5],                  // necking ring
    [r * 1.12, h - 0.26], [r * 1.18, h - 0.22],                                     // echinus
  ];
  lathe(kit, 'graniteColumn', x, z, prof.map(([rr, y]) => [rr, y + baseY]), 32);
  // Abacus.
  const a = r * 1.25;
  kit.box('granite', x - a, baseY + h - 0.22, z - a, x + a, baseY + h, z + a, { collide: false });
  kit.walk.addCircle(x, z, r * 1.05, baseY, baseY + h, 'Doric column');
}

// A stone balustrade in frame F along u from u0 to u1 between depths d0 and
// d1 (local meters): plinth, balusters and rail, 3 ft 9 in high, with
// pedestals at the given u (meters) that fall within it.
export function balustrade(kit, F, d0, d1, u0, u1, y, pedestals) {
  const h = m(3.75);
  F.boxm(kit, 'granite', d0, y, u0, d1, y + 0.25, u1, { collide: false });
  F.boxm(kit, 'granite', d0 - 0.05, y + h - 0.25, u0, d1 + 0.05, y + h, u1, { collide: false });
  const dc = (d0 + d1) / 2;
  // A baluster's profile: at low quality a plain four-sided vase, which reads
  // the same at the distances the cheaper setting is for.
  const low = kit.quality === 'low';
  const profile = low
    ? [[0.08, 0], [0.12, 0.5], [0.06, 0.85], [0.09, h - 0.5]]
    : [[0.07, 0], [0.11, 0.1], [0.06, 0.3], [0.12, 0.55], [0.06, 0.8], [0.09, h - 0.5]];
  for (let u = u0 + 0.2; u < u1 - 0.1; u += 0.34) {
    const c = F.pm(dc, 0, u);
    // Balusters cast no shadow worth its cost: their shade is lost in the rail's.
    lathe(kit, 'graniteColumn', c.x, c.z, profile.map(([r, yy]) => [r, yy + y + 0.25]), low ? 4 : 6, { shadow: false });
  }
  for (const u of pedestals) {
    if (u < u0 - 0.01 || u > u1 + 0.01) continue;
    F.boxm(kit,'graniteShade',d0-0.068,y+0.25,u-0.226,d0-0.046,y+h-0.21,u+0.226,{collide:false});
    F.boxm(kit,'granite',d0-0.077,y+0.29,u-0.18,d0-0.066,y+h-0.25,u+0.18,{collide:false});
    F.boxm(kit, 'granite', d0 - 0.05, y, u - 0.3, d1 + 0.05, y + h, u + 0.3, { collide: false });
  }
}
