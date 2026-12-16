// Seventh Avenue and the station's east front: the street, the Roman Doric
// colonnade, the main entrance and the end pavilions (R1 pp. 8-11; P1 street
// plan). Opposite buildings are deliberately plain massing: the block across
// the avenue in 1910 is not yet documented here (E19).
import * as THREE from 'three';
import { m, FRONT, BUILDING, ARCADE, LEVEL } from './plan.js';
import { wallWithOpenings, lathe } from './shapes.js';
import { streetLantern } from './fixtures.js';

const HOUSE_LINE = -BUILDING.setback;                 // ft
const CURB = HOUSE_LINE - BUILDING.sidewalkWidth;
const FAR_CURB = HOUSE_LINE - BUILDING.avenueWidth + BUILDING.sidewalkWidth;
const FAR_HOUSE_LINE = HOUSE_LINE - BUILDING.avenueWidth;
const STREET_Z = 420;                                  // how far up and down the avenue to build

export function buildStreet(kit) {
  const y0 = LEVEL.sidewalk;
  const road = LEVEL.roadway;

  // Station forecourt and sidewalk (granite paving and bluestone flags).
  kit.slab('sidewalk', m(CURB), m(-STREET_Z), m(0), m(STREET_Z), y0, 0.3, { name: 'Seventh Avenue sidewalk' });
  // Curb faces.
  kit.box('granite', m(CURB) - 0.15, road - 0.2, m(-STREET_Z), m(CURB), y0, m(STREET_Z), { collide: false });
  kit.box('granite', m(FAR_CURB), road - 0.2, m(-STREET_Z), m(FAR_CURB) + 0.15, y0, m(STREET_Z), { collide: false });
  // Roadway, walkable: a visitor of 1910 could cross the avenue.
  kit.slab('asphalt', m(FAR_CURB), m(-STREET_Z), m(CURB), m(STREET_Z), road, 0.3, { name: 'Seventh Avenue' });
  // Two streetcar tracks down the middle of the avenue (2016812426), each
  // with two rails and the conduit slot between them that New York's
  // underground-conduit lines used. Track centers 5 ft either side of the
  // crown; gauge 4 ft 8.5 in.
  for (const tc of [-5, 5]) {
    const xc = (CURB + FAR_CURB) / 2 + tc;
    for (const dx of [-2.35, 0, 2.35]) {
      const w = dx === 0 ? 0.03 : 0.07;
      kit.box(dx === 0 ? 'tunnelDark' : 'iron', m(xc + dx) - w, road - 0.004, m(-STREET_Z), m(xc + dx) + w, road + 0.004, m(STREET_Z), { collide: false, shadow: false });
    }
  }
  // Far sidewalk.
  kit.slab('sidewalk', m(FAR_HOUSE_LINE), m(-STREET_Z), m(FAR_CURB), m(STREET_Z), y0, 0.3, { name: 'east sidewalk' });
  // The ends of the modeled street are closed so nobody walks into the void.
  kit.walk.addWall(m(FAR_HOUSE_LINE), m(-STREET_Z), m(0), m(-STREET_Z), -5, 20, 'street end');
  kit.walk.addWall(m(FAR_HOUSE_LINE), m(STREET_Z), m(0), m(STREET_Z), -5, 20, 'street end');

  buildOppositeBlock(kit);
  buildColonnade(kit);
  buildFrontWall(kit);
  buildPavilions(kit);
  buildSideFacades(kit);
  buildStreetLamps(kit);
}

function buildOppositeBlock(kit) {
  // A continuous row of four- to six-story fronts across the avenue,
  // massing only, so the avenue reads as a street at dusk (E19).
  let z = -STREET_Z;
  let i = 0;
  while (z < STREET_Z) {
    const w = 25 + ((i * 37) % 3) * 12.5;
    const stories = 4 + ((i * 7) % 3);
    const h = stories * 13 + 6;
    const x0 = FAR_HOUSE_LINE - 60, x1 = FAR_HOUSE_LINE;
    kit.box(i % 2 ? 'brick' : 'travertineDark', m(x0), 0, m(z), m(x1), m(h), m(Math.min(z + w, STREET_Z)), { collide: false });
    // Cornice.
    kit.box('granite', m(x1), m(h - 2), m(z), m(x1) + 0.5, m(h), m(Math.min(z + w, STREET_Z)), { collide: false });
    // Window reveals as dark insets.
    for (let s = 0; s < stories; s++) {
      for (let wz = z + 4; wz + 4 < z + w; wz += 6.25) {
        kit.box('tunnelDark', m(x1) - 0.08, m(s * 13 + 4), m(wz), m(x1) + 0.02, m(s * 13 + 10), m(wz + 3.2), { collide: false });
      }
    }
    z += w;
    i++;
  }
  kit.walk.addWall(m(FAR_HOUSE_LINE), m(-STREET_Z), m(FAR_HOUSE_LINE), m(STREET_Z), -5, 30, 'buildings across the avenue');
}

// Roman Doric column with a slight entasis, unfluted, on the stylobate.
function doricColumn(kit, xFt, zFt, baseY) {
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

function buildColonnade(kit) {
  const step = 0.17;
  const stylo = 3 * step;
  // Three granite steps up to the colonnade platform, each walkable.
  for (let s = 0; s < 3; s++) {
    const x0 = -1.5 + s * 1.8;
    kit.box('granite', m(x0), 0, m(-FRONT.colonnadeHalfLength - 2), m(FRONT.depth), (s + 1) * step, m(FRONT.colonnadeHalfLength + 2), { collide: false });
    kit.walk.addRectFloor(m(x0), m(-FRONT.colonnadeHalfLength), m(s === 2 ? FRONT.depth + 0.2 : x0 + 1.8), m(FRONT.colonnadeHalfLength), (s + 1) * step, 'colonnade steps');
  }
  const cx = 3.2;
  // An odd number of intervals keeps a column gap on the building axis.
  let n = Math.round((2 * FRONT.colonnadeHalfLength) / FRONT.columnSpacing);
  if (n % 2 === 0) n += 1;
  const spacing = (2 * FRONT.colonnadeHalfLength) / n;
  for (let i = 0; i <= n; i++) doricColumn(kit, cx, -FRONT.colonnadeHalfLength + i * spacing, stylo);
  const top = stylo + m(FRONT.columnHeight);
  const ent = m(FRONT.entablature);
  const z0 = m(-FRONT.colonnadeHalfLength - 4), z1 = m(FRONT.colonnadeHalfLength + 4);
  // Architrave, frieze, cornice.
  kit.box('granite', m(0.4), top, z0, m(FRONT.depth), top + ent * 0.38, z1, { collide: false });
  kit.box('granite', m(0.6), top + ent * 0.38, z0, m(FRONT.depth), top + ent * 0.78, z1, { collide: false });
  kit.box('granite', m(-0.9), top + ent * 0.78, z0, m(FRONT.depth), top + ent, z1, { collide: false });
  // Triglyphs on the frieze.
  for (let z = -FRONT.colonnadeHalfLength; z <= FRONT.colonnadeHalfLength; z += FRONT.columnSpacing / 2) {
    kit.box('granite', m(0.35), top + ent * 0.4, m(z - 0.9), m(0.6), top + ent * 0.76, m(z + 0.9), { collide: false });
  }
  // Coffered ceiling of the colonnade.
  kit.box('granite', m(0), top - 0.05, z0, m(FRONT.depth), top + 0.2, z1, { collide: false });
  // Above the colonnade's cornice, a balustrade with open sky behind it
  // (2016812426); only the central entrance block rises, carrying the clock.
  const ch = m(FRONT.entranceHalfWidth);
  kit.box('granite', m(0.6), top + ent, z0, m(FRONT.depth + 6), top + ent + 0.25, z1, { collide: false });
  for (const [za, zb] of [[z0, -ch], [ch, z1]]) {
    balustrade(kit, m(0.2), m(1.3), za, zb, top + ent + 0.25);
  }
  kit.box('granite', m(1.0), top + ent, -ch, m(FRONT.depth + 6), m(FRONT.pavilionTop), ch, { collide: false });
  kit.box('granite', m(0.5), m(FRONT.atticTop) - 0.6, -ch - 0.3, m(FRONT.depth + 6), m(FRONT.atticTop), ch + 0.3, { collide: false });
  // The Seventh Avenue clock: dial 7 ft across (R1 p. 10; Gibbs p. 267 gives
  // 6 ft for the four exterior clocks), center 61 ft above the sidewalk on
  // the axis of 32nd Street, in a granite surround (E28).
  const cr = m(FRONT.clockDial) / 2;
  const disk = new THREE.CylinderGeometry(cr + 0.45, cr + 0.45, 0.5, 40);
  disk.rotateZ(Math.PI / 2);
  disk.translate(m(0.6) - 0.25, m(FRONT.clockCenter), 0);
  kit.add('granite', disk);
  kit.clocks.add({ x: m(0.6) - 0.52, y: m(FRONT.clockCenter), z: 0 }, { x: -1, z: 0 }, cr, { kind: 'time' });
}

function buildFrontWall(kit) {
  // The wall behind the colonnade with the central doorways into the
  // vestibule (three openings, P1) and tall windows elsewhere.
  const t = 3.5;
  const openings = [];
  for (const zc of [-16, 0, 16]) openings.push({ u0: m(zc - 5.5), u1: m(zc + 5.5), y0: 0, y1: m(26), arch: false });
  for (let z = -FRONT.colonnadeHalfLength + FRONT.columnSpacing / 2; z < FRONT.colonnadeHalfLength; z += FRONT.columnSpacing) {
    if (Math.abs(z) < FRONT.entranceHalfWidth + 4) continue;
    openings.push({ u0: m(z - 2.8), u1: m(z + 2.8), y0: m(4), y1: m(24), arch: false });
  }
  wallWithOpenings(kit, 'granite', {
    axis: 'x', at: m(FRONT.depth), u0: m(-FRONT.colonnadeHalfLength - 4), u1: m(FRONT.colonnadeHalfLength + 4),
    y0: 0, y1: m(FRONT.columnHeight + FRONT.entablature) + 0.5, thickness: m(t), openings, name: 'Seventh Avenue front wall',
  });
  // Window glazing and dark interiors behind the side windows.
  for (const o of openings) {
    if (o.y0 > 1) kit.box('facadeGlass', m(FRONT.depth + 1.5), o.y0, o.u0, m(FRONT.depth + 1.6), o.y1, o.u1, { collide: false, shadow: false });
  }
  kit.box('shopInterior', m(FRONT.depth + t), 0, m(-FRONT.colonnadeHalfLength), m(FRONT.depth + t + 0.3), m(28), m(-FRONT.entranceHalfWidth), { collide: false });
  kit.box('shopInterior', m(FRONT.depth + t), 0, m(FRONT.entranceHalfWidth), m(FRONT.depth + t + 0.3), m(28), m(FRONT.colonnadeHalfLength), { collide: false });
  // Floor through the doorways into the vestibule.
  kit.walk.addRectFloor(m(FRONT.depth - 0.5), m(-22), m(ARCADE.vestibuleX0 + 4), m(22), LEVEL.arcade, 'main entrance');
}

function buildPavilions(kit) {
  // End pavilions over the carriage entrances (R1 pp. 10-11: drives about
  // 63 ft wide; Gibbs p. 249: carriages pass between the columns of the end
  // porticoes, as at the Brandenburg Gate). Photograph 2016812426 shows a
  // portico of four Doric columns under a pediment before each pavilion,
  // the block rising behind (E34). The drives beyond are not yet modeled.
  const stylo = 0;
  const top = m(FRONT.columnHeight), ent = m(FRONT.entablature);
  for (const s of [-1, 1]) {
    const zs = (v) => m(s * v);
    const lo = (a, b) => Math.min(zs(a), zs(b)), hi = (a, b) => Math.max(zs(a), zs(b));
    // Four columns continuing the colonnade's rhythm, then the corner pier.
    const cols = [1, 2, 3, 4].map((k) => FRONT.colonnadeHalfLength + k * FRONT.columnSpacing);
    for (const z of cols) doricColumn(kit, 3.2, s * z, stylo);
    // Entablature and pediment over the portico.
    const [e0, e1] = [lo(157, 217.5), hi(157, 217.5)];
    kit.box('granite', m(0.4), top, e0, m(14), top + ent * 0.78, e1, { collide: false });
    kit.box('granite', m(-0.9), top + ent * 0.78, e0, m(14), top + ent, e1, { collide: false });
    for (const z of [...cols, ...cols.slice(0, -1).map((z, i) => (z + cols[i + 1]) / 2)]) {
      kit.box('granite', m(0.35), top + ent * 0.4, zs(z) - m(0.9), m(0.6), top + ent * 0.76, zs(z) + m(0.9), { collide: false });
    }
    const tri = new THREE.Shape();
    const half = m(30.25), rise = m(11);
    tri.moveTo(-half, 0); tri.lineTo(half, 0); tri.lineTo(0, rise); tri.lineTo(-half, 0);
    const ped = new THREE.ExtrudeGeometry(tri, { depth: m(14.5), bevelEnabled: false });
    ped.rotateY(-Math.PI / 2);
    ped.translate(m(13.6), top + ent, zs(187.25));
    kit.add('granite', ped);
    // Raking cornices along the pediment's slopes.
    for (const k of [-1, 1]) {
      kit.bar('granite', { x: m(-0.9) + 0.25, y: top + ent, z: zs(187.25) + k * half }, { x: m(-0.9) + 0.25, y: top + ent + rise, z: zs(187.25) }, m(1.4), m(1.0));
    }
    // The pavilion block behind, with the dark mouth of the carriage drive.
    kit.box('granite', m(14), 0, lo(157, BUILDING.halfWidth), m(70), m(FRONT.pavilionTop), hi(157, BUILDING.halfWidth), { name: 'pavilion' });
    kit.box('granite', m(13), m(FRONT.pavilionTop - 3), lo(156, BUILDING.halfWidth + 1), m(70), m(FRONT.pavilionTop), hi(156, BUILDING.halfWidth + 1), { collide: false });
    kit.box('tunnelDark', m(13.9), 0, lo(166, 210), m(14), m(30), hi(166, 210), { collide: false });
    // The corner pier closing the portico on the side street.
    kit.box('granite', m(-1), 0, lo(211, BUILDING.halfWidth + 1.5), m(14), top, hi(211, BUILDING.halfWidth + 1.5), { name: 'portico pier' });
    // The portico floor is the carriageway, at the level of the street.
    kit.walk.addRectFloor(m(-2), lo(157, BUILDING.halfWidth - 3), m(14), hi(157, BUILDING.halfWidth - 3), LEVEL.sidewalk, 'Seventh Avenue sidewalk');
    kit.box('asphalt', m(-1.5), -0.05, lo(157, BUILDING.halfWidth - 3), m(14), 0.005, hi(157, BUILDING.halfWidth - 3), { collide: false });
  }
}

// Street lighting (Gibbs p. 269): "lanterns of moderate power, set on posts
// 16 ft. high, and 45 ft. apart around the building". Along the Seventh
// Avenue curb in front of the station; the lanterns' form is estimated
// (E29). The far side of the avenue was the city's and is left unlit here.
export function buildStreetLamps(kit) {
  kit.lamps = kit.lamps || [];
  const half = BUILDING.halfWidth;
  const n = Math.floor((2 * half) / 45);
  for (let i = 0; i <= n; i++) {
    const z = -n * 22.5 + i * 45;
    streetLantern(kit, m(CURB + 2), m(z), LEVEL.sidewalk);
  }
}

// A stone balustrade along z from za to zb (meters) between x0 and x1:
// plinth, balusters and rail, 3 ft 9 in high.
function balustrade(kit, x0, x1, za, zb, y) {
  const h = m(3.75);
  kit.box('granite', x0, y, za, x1, y + 0.25, zb, { collide: false });
  kit.box('granite', x0 - 0.05, y + h - 0.25, za, x1 + 0.05, y + h, zb, { collide: false });
  const xc = (x0 + x1) / 2;
  for (let z = za + 0.2; z < zb - 0.1; z += 0.34) {
    lathe(kit, 'graniteColumn', xc, z, [[0.07, 0], [0.11, 0.1], [0.06, 0.3], [0.12, 0.55], [0.06, 0.8], [0.09, h - 0.5]].map(([r, yy]) => [r, yy + y + 0.25]), 6);
  }
  // Pedestals every 13 ft 4 in, over the columns.
  for (let z = za; z <= zb; z += m(FRONT.columnSpacing)) kit.box('granite', x0 - 0.05, y, z - 0.3, x1 + 0.05, y + h, z + 0.3, { collide: false });
}

// The side-street fronts along 31st and 33rd Streets, from behind the end
// pavilions to Eighth Avenue: granite walls with pilasters on the front's
// 13 ft 4 in rhythm, tall windows in alternate bays, smaller windows above,
// and a cornice, with the waiting room's mass rising behind. Their design
// is simplified and their window rhythm estimated (E37).
export function buildSideFacades(kit) {
  const xa = 70, xb = BUILDING.x1, H = 60, bay = FRONT.columnSpacing;
  for (const s of [-1, 1]) {
    const face = s * BUILDING.halfWidth;
    const openings = [];
    for (let x = xa + bay; x + bay / 2 < xb; x += 2 * bay) {
      openings.push({ u0: m(x - 4), u1: m(x + 4), y0: m(8), y1: m(32), arch: false });
      openings.push({ u0: m(x - 3), u1: m(x + 3), y0: m(40), y1: m(50), arch: false });
    }
    wallWithOpenings(kit, 'granite', {
      axis: 'z', at: s > 0 ? m(face) : m(face - 3), u0: m(xa), u1: m(xb), y0: 0, y1: m(H), thickness: m(3),
      openings, name: s > 0 ? '33rd Street front' : '31st Street front',
    });
    const out = (d) => m(face + s * d);
    for (const o of openings) kit.box('facadeGlass', o.u0, o.y0, Math.min(out(-1.5), out(-1.6)), o.u1, o.y1, Math.max(out(-1.5), out(-1.6)), { collide: false, shadow: false });
    // Pilasters between the bays, a base course and the cornice.
    for (let x = xa; x <= xb; x += bay) kit.box('granite', m(x - 1.6), 0, Math.min(out(0), out(1.1)), m(x + 1.6), m(H - 6), Math.max(out(0), out(1.1)), { collide: false });
    kit.box('granite', m(xa), 0, Math.min(out(0), out(1.4)), m(xb), m(3), Math.max(out(0), out(1.4)), { collide: false });
    kit.box('granite', m(xa), m(H - 6), Math.min(out(0), out(2.2)), m(xb), m(H - 3.5), Math.max(out(0), out(2.2)), { collide: false });
    kit.box('granite', m(xa), m(H - 3.5), Math.min(out(-0.5), out(1.2)), m(xb), m(H), Math.max(out(-0.5), out(1.2)), { collide: false });
  }
}
