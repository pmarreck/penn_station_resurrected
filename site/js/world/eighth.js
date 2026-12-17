// The Eighth Avenue front (R1 p. 11; photograph 2016815986, "The
// Pennsylvania Station, west facade"): "the general scheme of design is
// continued by the use of pilasters in place of columns, except at the three
// entrances to the concourse and offices. This entire section of the building
// is composed of four stories." Along the avenue: four stories of windows
// between giant Doric pilasters, a cornice and a balustrade; at each corner
// a block standing higher; and at the center the entrance to the concourse,
// four columns between piers under an attic with a clock and eagles. The
// window rhythm and the blocks' sizes are estimated from the photograph
// (E40). The entrance opens into a hall leading to the concourse
// (approach.js), and the station's sidewalk on the avenue is walkable.
import { m, FRONT, BUILDING, LEVEL, WEST_APPROACH } from './plan.js';
import { wallWithOpenings } from './shapes.js';
import { makeFrame } from './frame.js';
import { doricColumn, balustrade } from './front.js';
import { eagle } from './sculpture.js';
import { avenueDistance, rowOfFronts, outside, SIDE_ROADWAYS } from './city.js';

const X = BUILDING.x1;                 // the front's face, ft
const H = 60;                          // cornice, ft (as the side streets' four-story fronts)
const CORNER = 45, CORNER_H = 75;      // the corner blocks' width and height, ft (estimated)
const ENTRANCE = 30;                   // half the entrance's width between its piers, ft
const BAY = FRONT.columnSpacing;

export function buildEighthAvenue(kit) {
  const half = BUILDING.halfWidth;
  const F = makeFrame({ x: X, z: 0 }, { x: -1, z: 0 });   // d inward (east), u along the front
  // The wall, with four stories of windows in each bay between the corner
  // blocks and the entrance.
  const openings = [];
  for (const s of [-1, 1]) {
    for (let u = ENTRANCE + 6 + BAY / 2; u + BAY / 2 < half - CORNER; u += BAY) {
      const zc = s * u;
      for (const [y0, y1] of [[6, 20], [24, 33], [37, 45], [49, 55]]) {
        openings.push({ u0: m(zc - 2.6), u1: m(zc + 2.6), y0: m(y0), y1: m(y1), arch: false });
      }
    }
  }
  // The entrance's three doorways (buildEntrance), open into the hall behind
  // them (approach.js).
  const doors = [-11, 0, 11].map((u) => ({ u0: m(u - 3.5), u1: m(u + 3.5), y0: WEST_APPROACH.hallFloor, y1: m(22), arch: false }));
  wallWithOpenings(kit, 'granite', {
    axis: 'x', at: m(X - 3), u0: m(-half), u1: m(half), y0: 0, y1: m(H), thickness: m(3),
    openings: [...openings, ...doors].sort((a, b) => a.u0 - b.u0), name: 'Eighth Avenue front',
  });
  for (const o of openings) kit.box('facadeGlass', m(X - 1.6), o.y0, o.u0, m(X - 1.5), o.y1, o.u1, { collide: false, shadow: false });
  // Behind the windows, the offices: a dark backing so the front reads
  // solid, open where the hall comes through.
  const hall = WEST_APPROACH.halfWidth + 2;
  for (const [a, b] of [[-half + 1, -hall], [hall, half - 1]]) kit.box('tunnelDark', m(X - 6), 0, m(a), m(X - 5.5), m(H), m(b), { collide: false, shadow: false });
  // Giant pilasters between the bays, a base course, the cornice and a
  // balustrade over it.
  for (const s of [-1, 1]) {
    for (let u = ENTRANCE + 6; u <= half - CORNER; u += BAY) {
      F.box(kit, 'granite', -1.1, m(3), s * u - 1.8, 0, m(H - 8), s * u + 1.8, { collide: false });
    }
  }
  F.box(kit, 'granite', -1.4, 0, -half, 0, m(3), half, { collide: false });
  F.box(kit, 'granite', -2.2, m(H - 8), -half, 0, m(H - 4), half, { collide: false });
  F.box(kit, 'granite', -1.2, m(H - 4), -half, 0.5, m(H), half, { collide: false });
  for (const s of [-1, 1]) {
    const [a, b] = s < 0 ? [-(half - CORNER), -(ENTRANCE + 6)] : [ENTRANCE + 6, half - CORNER];
    balustrade(kit, F, m(-0.2), m(0.9), m(a), m(b), m(H), []);
    // The corner block, standing forward and higher.
    const [c0, c1] = s < 0 ? [-half, -(half - CORNER)] : [half - CORNER, half];
    F.box(kit, 'granite', -2, 0, c0, 8, m(CORNER_H), c1, { name: 'Eighth Avenue corner block' });
    F.box(kit, 'granite', -3.2, m(CORNER_H - 5), c0 - 0.6, 8, m(CORNER_H - 2), c1 + 0.6, { collide: false });
    for (const u of [c0 + 2, c1 - 2]) F.box(kit, 'granite', -3, m(3), u - 2, -2, m(CORNER_H - 8), u + 2, { collide: false });
    // Its windows, four stories in two bays, as dark insets on its face.
    for (const u of [c0 + 13, c1 - 13]) {
      for (const [y0, y1] of [[6, 20], [24, 36], [42, 54], [60, 68]]) F.box(kit, 'tunnelDark', -2.05, m(y0), u - 3, -1.95, m(y1), u + 3, { collide: false, shadow: false });
    }
  }
  buildEntrance(kit, F);
  buildAvenue(kit);
}

// The central entrance to the concourse: four Doric columns between two
// piers, the doors behind them, the entablature at the cornice's level and
// an attic over it with the clock between eagles (2016815986; R1 p. 11 "the
// three entrances to the concourse and offices").
function buildEntrance(kit, F) {
  const top = m(FRONT.columnHeight) + 0.51;
  for (const u of [-16.5, -5.5, 5.5, 16.5]) {
    const p = F.p(-4, 0, u);
    doricColumn(kit, p.x / 0.3048, p.z / 0.3048, 0.51);
  }
  // Two steps up to the portico's floor, which runs in to the doors.
  F.box(kit, 'granite', -8, 0, -ENTRANCE - 6, 1, 0.255, ENTRANCE + 6, { collide: false });
  F.box(kit, 'granite', -7, 0.255, -ENTRANCE - 6, 1, 0.51, ENTRANCE + 6, { collide: false });
  F.floor(kit, -8, -ENTRANCE - 6, -7, ENTRANCE + 6, 0.255, 'west entrance step');
  F.floor(kit, -7, -ENTRANCE, 0, ENTRANCE, 0.51, 'west entrance portico');
  for (const s of [-1, 1]) F.box(kit, 'granite', -7, 0, s * ENTRANCE, 0, m(H - 8), s * (ENTRANCE + 6), { name: 'Eighth Avenue entrance pier' });
  F.box(kit, 'granite', -7.5, top, -ENTRANCE - 6, 0, m(H - 4), ENTRANCE + 6, { collide: false });
  F.box(kit, 'granite', -8.5, m(H - 4), -ENTRANCE - 7, 0, m(H), ENTRANCE + 7, { collide: false });
  // The attic with the clock (Gibbs p. 267: four exterior clocks) and eagles.
  F.box(kit, 'granite', -2, m(H), -ENTRANCE - 6, 10, m(CORNER_H + 2), ENTRANCE + 6, { collide: false });
  F.box(kit, 'granite', -3, m(CORNER_H - 1), -ENTRANCE - 7, 10, m(CORNER_H + 2), ENTRANCE + 7, { collide: false });
  F.box(kit, 'granite', -2.35, m(H + 4.5), -3.8, -2, m(H + 11.5), 3.8, { collide: false });
  kit.clocks.add(F.pm(m(-2.35) - 0.04, m(H + 8), 0), F.outward, m(3));
  for (const u of [-26, -12, 12, 26]) eagle(kit, F, m(-4), m(H), m(u), m(5));
}

// Eighth Avenue itself, seen from the side streets' ends: the station's
// sidewalk, the roadway and the fronts across it (estimated, as on Seventh
// Avenue; E19).
function buildAvenue(kit) {
  const y0 = LEVEL.sidewalk, road = LEVEL.roadway;
  const house = X + BUILDING.setback, curb = house + BUILDING.sidewalkWidth;
  const farCurb = curb + BUILDING.avenueWidth - 2 * BUILDING.sidewalkWidth, farHouse = house + BUILDING.avenueWidth;
  const Z = 420;
  // The station's sidewalk is walkable, between the side streets' roadways.
  for (const [a, b] of outside(-Z, Z, SIDE_ROADWAYS)) kit.slab('sidewalk', m(X), m(a), m(curb), m(b), y0, 0.3, { name: 'Eighth Avenue sidewalk' });
  kit.box('asphalt', m(curb), road - 0.3, m(-Z), m(farCurb), road, m(Z), { collide: false });
  kit.box('sidewalk', m(farCurb), y0 - 0.3, m(-Z), m(farHouse), y0, m(Z), { collide: false });
  avenueDistance(kit,curb,farCurb,Z);
  rowOfFronts(kit, { along: 'z', line: farHouse, face: -1, u0: -Z, u1: Z, seed: 3 });
}
