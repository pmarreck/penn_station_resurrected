// Seventh Avenue and the station's east front: the street, the Roman Doric
// colonnade, the main entrance and the end pavilions (R1 pp. 8-11; P1 street
// plan). The city around the station is built in city.js, the main
// entrance in front.js and the side-street fronts in sides.js.
import * as THREE from 'three';
import { m, FRONT, BUILDING, LEVEL } from './plan.js';
import { neighborhood } from './neighborhood.js';
import { curbside } from './sixties.js';
import { streetLantern } from './fixtures.js';
import { buildFront, doricColumn, MAIN_ENTRANCE } from './front.js';
import { SEVENTH_AVENUE } from './frame.js';
import { buildSides } from './sides.js';
import { buildEighthAvenue } from './eighth.js';
import { CURB, FAR_CURB, FAR_HOUSE_LINE, STREET_Z, SIDE_ROADWAYS, outside, buildCity, buildSideStreets } from './city.js';

export function buildStreet(kit) {
  const y0 = LEVEL.sidewalk;
  const road = LEVEL.roadway;

  // Station forecourt and sidewalk (granite paving and bluestone flags).
  // The sidewalk and its curb, broken where 31st and 33rd Streets cross.
  for (const [za, zb] of outside(-STREET_Z, STREET_Z, SIDE_ROADWAYS)) {
    kit.slab('sidewalk', m(CURB), m(za), m(FRONT.sideStylobate - 5.4), m(zb), y0, 0.3, { name: 'Seventh Avenue sidewalk' });
    kit.box('granite', m(CURB) - 0.15, road - 0.2, m(za), m(CURB), y0, m(zb), { collide: false });
  }
  // Roadway, walkable: a visitor of 1910 could cross the avenue.
  kit.slab('asphalt', m(FAR_CURB), m(-STREET_Z), m(CURB), m(STREET_Z), road, 0.3, { name: 'Seventh Avenue' });
  // Two streetcar tracks down the middle of the avenue (2016812426), each
  // with two rails and the conduit slot between them that New York's
  // underground-conduit lines used. Track centers 5 ft either side of the
  // crown; gauge 4 ft 8.5 in.
  if(kit.late) curbside(kit);
  else for (const tc of [-5, 5]) {
    const xc = (CURB + FAR_CURB) / 2 + tc;
    for (const dx of [-2.35, 0, 2.35]) {
      const w = dx === 0 ? 0.03 : 0.07;
      kit.box(dx === 0 ? 'tunnelDark' : 'iron', m(xc + dx) - w, road - 0.004, m(-STREET_Z), m(xc + dx) + w, road + 0.004, m(STREET_Z), { collide: false, shadow: false });
    }
  }
  // The ends of the modeled street are closed so nobody walks into the void.
  kit.walk.addWall(m(FAR_HOUSE_LINE), m(-STREET_Z), m(0), m(-STREET_Z), -5, 20, 'street end');
  kit.walk.addWall(m(FAR_HOUSE_LINE), m(STREET_Z), m(0), m(STREET_Z), -5, 20, 'street end');

  buildFront(kit, SEVENTH_AVENUE, MAIN_ENTRANCE);
  buildPavilions(kit);
  buildStreetLamps(kit);
  // Only the Seventh Avenue details are hidden behind the waiting room.
  kit.section=null;
  buildCity(kit);
  buildSideStreets(kit, streetLantern);
  buildEighthAvenue(kit);
  neighborhood(kit);
  buildSides(kit);
}

function buildPavilions(kit) {
  // End pavilions over the carriage entrances (R1 pp. 10-11: drives about
  // 63 ft wide; Gibbs p. 249: carriages pass between the columns of the end
  // porticoes, as at the Brandenburg Gate). Photograph 2016812426 shows a
  // portico of four Doric columns under a pediment before each pavilion,
  // the block rising behind (E34); P1 places them (E38). The drives beyond
  // are not yet modeled.
  const stylo = 0;
  const top = m(FRONT.columnHeight), ent = m(FRONT.entablature);
  for (const s of [-1, 1]) {
    const zs = (v) => m(s * v);
    const lo = (a, b) => Math.min(zs(a), zs(b)), hi = (a, b) => Math.max(zs(a), zs(b));
    // The drive's mouth between four columns (P1, E38): an engaged column at
    // each corner wall and, between them, a pair of free columns one behind
    // the other on each side of the carriageway, about the drive's center.
    const C = 187.4, F = -0.5, B = 7.7;          // ft
    const front = [C - 23.8, C - 8.85, C + 8.85, C + 23.8];
    for (const z of front) doricColumn(kit, F, s * z, stylo);
    for (const z of front.slice(1, 3)) doricColumn(kit, B, s * z, stylo);
    // Entablature and pediment over the portico, forward over the front row.
    const [e0, e1] = [lo(157, 217.5), hi(157, 217.5)];
    const ax = F - 0.45 * FRONT.columnDiameter;   // architrave face
    kit.box('granite', m(ax), top, e0, m(14), top + ent * 0.38, e1, { collide: false });
    kit.box('granite', m(ax + 0.2), top + ent * 0.38, e0, m(14), top + ent * 0.78, e1, { collide: false });
    kit.box('granite', m(ax - 1.3), top + ent * 0.78, e0, m(14), top + ent, e1, { collide: false });
    for (const z of [...front, ...front.slice(0, -1).map((z, i) => (z + front[i + 1]) / 2)]) {
      kit.box('granite', m(ax - 0.05), top + ent * 0.4, zs(z) - m(0.9), m(ax + 0.2), top + ent * 0.76, zs(z) + m(0.9), { collide: false });
    }
    const tri = new THREE.Shape();
    const half = m(30.25), rise = m(11);
    tri.moveTo(-half, 0); tri.lineTo(half, 0); tri.lineTo(0, rise); tri.lineTo(-half, 0);
    const ped = new THREE.ExtrudeGeometry(tri, { depth: m(14 - (ax - 1.3)), bevelEnabled: false });
    ped.rotateY(-Math.PI / 2);
    ped.translate(m(14), top + ent, zs(C));
    kit.add('granite', ped);
    // Raking cornices along the pediment's slopes.
    for (const k of [-1, 1]) {
      kit.bar('granite', { x: m(ax - 1.3) + 0.25, y: top + ent, z: zs(C) + k * half }, { x: m(ax - 1.3) + 0.25, y: top + ent + rise, z: zs(C) }, m(1.4), m(1.0));
    }
    // The pavilion block behind, the carriage drive passing through it under
    // the block to the drive beyond (sides.js): walls either side of the
    // passage and the block carried over it.
    const DRIVE = [166, 210], DRIVE_H = 30;
    kit.box('granite', m(14), 0, lo(157, DRIVE[0]), m(70), m(FRONT.pavilionTop), hi(157, DRIVE[0]), { name: 'pavilion' });
    kit.box('granite', m(14), 0, lo(DRIVE[1], BUILDING.halfWidth), m(70), m(FRONT.pavilionTop), hi(DRIVE[1], BUILDING.halfWidth), { name: 'pavilion' });
    kit.box('granite', m(14), m(DRIVE_H), lo(...DRIVE), m(70), m(FRONT.pavilionTop), hi(...DRIVE), { collide: false });
    kit.box('graniteShade', m(14), m(DRIVE_H) - 0.05, lo(...DRIVE), m(70), m(DRIVE_H), hi(...DRIVE), { collide: false, shadow: false });
    kit.box('asphalt', m(14), -0.05, lo(...DRIVE), m(70), 0.005, hi(...DRIVE), { collide: false });
    kit.walk.addRectFloor(m(14), lo(...DRIVE), m(70), hi(...DRIVE), LEVEL.sidewalk, 'carriage drive');
    kit.box('granite', m(13), m(FRONT.pavilionTop - 3), lo(156, BUILDING.halfWidth + 1), m(70), m(FRONT.pavilionTop), hi(156, BUILDING.halfWidth + 1), { collide: false });
    // The corner walls flanking the drive, holding the engaged columns: on
    // the side street, and next to the side colonnade, which they close.
    kit.box('granite', m(-1), 0, lo(211, BUILDING.halfWidth + 1.5), m(14), top, hi(211, BUILDING.halfWidth + 1.5), { name: 'portico pier' });
    kit.box('granite', m(-1), 0, lo(157, 166), m(14), top, hi(157, 166), { name: 'portico pier' });
    // The portico floor is the carriageway, at the level of the street.
    kit.walk.addRectFloor(m(ax - 2), lo(157, BUILDING.halfWidth - 3), m(14), hi(157, BUILDING.halfWidth - 3), LEVEL.sidewalk, 'Seventh Avenue sidewalk');
    kit.box('asphalt', m(ax - 1.5), -0.05, lo(166, 210), m(14), 0.005, hi(166, 210), { collide: false });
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
