// The city around the station: the fronts across Seventh Avenue and the
// cross streets that meet the avenue opposite it. The fronts are plain
// massing: the block across the avenue in 1910 (before the Hotel
// Pennsylvania of 1919) is not yet researched (E19). The cross streets follow
// the Manhattan grid of the Commissioners' Plan of 1811, side streets 60 ft
// wide between blocks 200 ft 10 in deep; with 32nd Street on the station's
// axis, 31st and 33rd Streets lie 260 ft 10 in to either side. Photograph
// 2016814960 was taken from 32nd Street, looking at the main entrance.
import { m, BUILDING, LEVEL, MOVING_STAIR as M } from './plan.js';

// Street lines along Seventh Avenue, in feet (x runs west from the station's
// front; the avenue lies east of it).
export const HOUSE_LINE = -BUILDING.setback;
export const CURB = HOUSE_LINE - BUILDING.sidewalkWidth;
export const FAR_CURB = HOUSE_LINE - BUILDING.avenueWidth + BUILDING.sidewalkWidth;
export const FAR_HOUSE_LINE = HOUSE_LINE - BUILDING.avenueWidth;
export const STREET_Z = 420;                 // how far up and down the avenue to build

const PITCH = 200.83 + 60;
export const CROSS_STREETS = Object.freeze([
  { name: 'West 31st Street', z0: -PITCH - 30, z1: -PITCH + 30 },
  { name: 'West 32nd Street', z0: -30, z1: 30 },
  { name: 'West 33rd Street', z0: PITCH - 30, z1: PITCH + 30 },
]);
const DEPTH = 360;    // how far east of the avenue the cross streets are built, ft
const WALK = 15;      // the cross streets' sidewalks, estimated
const ROW = 60;       // depth of the fronts' massing
const FRONT_STEP = 0.8;  // x where the station's side steps begin; the avenue's sidewalk reaches it

// The parts of [lo, hi] outside every interval in `gaps` (sorted, disjoint).
export function outside(lo, hi, gaps) {
  const out = [];
  let u = lo;
  for (const [a, b] of gaps) {
    if (a > u) out.push([u, Math.min(a, hi)]);
    u = Math.max(u, b);
  }
  if (u < hi) out.push([u, hi]);
  return out.filter(([a, b]) => b > a);
}

export function buildCity(kit) {
  const y0 = LEVEL.sidewalk, road = LEVEL.roadway;
  const xEnd = FAR_HOUSE_LINE - DEPTH;
  const roadways = CROSS_STREETS.map((c) => [c.z0 + WALK, c.z1 - WALK]);
  // The avenue's far sidewalk and curb, broken where the cross streets meet it.
  for (const [za, zb] of outside(-STREET_Z, STREET_Z, roadways)) {
    kit.slab('sidewalk', m(FAR_HOUSE_LINE), m(za), m(FAR_CURB), m(zb), y0, 0.3, { name: 'east sidewalk' });
    kit.box('granite', m(FAR_CURB), road - 0.2, m(za), m(FAR_CURB) + 0.15, y0, m(zb), { collide: false });
  }
  // Fronts along the avenue between the cross streets.
  let seed = 0;
  for (const [za, zb] of outside(-STREET_Z, STREET_Z, CROSS_STREETS.map((c) => [c.z0, c.z1]))) {
    seed = rowOfFronts(kit, { along: 'z', line: FAR_HOUSE_LINE, face: 1, u0: za, u1: zb, seed });
    kit.walk.addWall(m(FAR_HOUSE_LINE), m(za), m(FAR_HOUSE_LINE), m(zb), -5, 30, 'buildings across the avenue');
  }
  for (const c of CROSS_STREETS) {
    const r0 = c.z0 + WALK, r1 = c.z1 - WALK;
    kit.slab('asphalt', m(xEnd), m(r0), m(FAR_CURB), m(r1), road, 0.3, { name: c.name });
    kit.slab('sidewalk', m(xEnd), m(c.z0), m(FAR_HOUSE_LINE), m(r0), y0, 0.3, { name: `${c.name} sidewalk` });
    kit.slab('sidewalk', m(xEnd), m(r1), m(FAR_HOUSE_LINE), m(c.z1), y0, 0.3, { name: `${c.name} sidewalk` });
    // Curbs on the roadway side of each sidewalk edge.
    kit.box('granite', m(xEnd), road - 0.2, m(r0), m(FAR_CURB), y0, m(r0) + 0.15, { collide: false });
    kit.box('granite', m(xEnd), road - 0.2, m(r1) - 0.15, m(FAR_CURB), y0, m(r1), { collide: false });
    // Fronts along both sides, and a row closing the view at the far end.
    seed = rowOfFronts(kit, { along: 'x', line: c.z0, face: 1, u0: xEnd, u1: FAR_HOUSE_LINE - ROW, seed });
    seed = rowOfFronts(kit, { along: 'x', line: c.z1, face: -1, u0: xEnd, u1: FAR_HOUSE_LINE - ROW, seed });
    seed = rowOfFronts(kit, { along: 'z', line: xEnd, face: 1, u0: c.z0 - 30, u1: c.z1 + 30, seed });
    kit.walk.addWall(m(xEnd), m(c.z0), m(FAR_HOUSE_LINE), m(c.z0), -5, 30, `${c.name} buildings`);
    kit.walk.addWall(m(xEnd), m(c.z1), m(FAR_HOUSE_LINE), m(c.z1), -5, 30, `${c.name} buildings`);
    kit.walk.addWall(m(xEnd), m(c.z0), m(xEnd), m(c.z1), -5, 30, `${c.name} buildings`);
  }
}

// A row of plain four- to six-story fronts along one street line, massing
// only. `u` runs along the line (axis `along`) from u0 to u1, in feet; the
// fronts stand at `line` on the other axis and face its `face` direction.
// Returns the next seed, so the rows vary as they continue.
export function rowOfFronts(kit, { along, line, face, u0, u1, seed }) {
  const box = (key, ua, ub, n0, n1, y0, y1) => (along === 'z'
    ? kit.box(key, Math.min(n0, n1), y0, ua, Math.max(n0, n1), y1, ub, { collide: false })
    : kit.box(key, ua, y0, Math.min(n0, n1), ub, y1, Math.max(n0, n1), { collide: false }));
  const f = m(line);
  let u = u0, i = seed;
  while (u1 - u > 1) {
    const w = Math.min(25 + ((i * 37) % 3) * 12.5, u1 - u);
    const stories = 4 + ((i * 7) % 3);
    const h = stories * 13 + 6;
    // The windows are in the material, a story and two bays to a tile.
    box(i % 2 ? 'cityBrick' : 'cityStone', m(u), m(u + w), f - face * m(ROW), f, 0, m(h));
    box('granite', m(u), m(u + w), f, f + face * 0.5, m(h - 2), m(h));   // cornice
    u += w;
    i++;
  }
  return i;
}

// The roadways of 31st and 33rd Streets beside the station, in feet of z.
export const SIDE_ROADWAYS = Object.freeze([CROSS_STREETS[0], CROSS_STREETS[2]].map((c) => [c.z0 + WALK, c.z1 - WALK]));
const SIDE_END = 830;     // ft, to the Eighth Avenue curb

// 31st and 33rd Streets along the station from Seventh Avenue to Eighth: the
// station's sidewalk (its setback inside the street line and the street's
// own sidewalk), the roadway, the far sidewalk with plain fronts across the
// street, and the corner blocks on the avenue beyond them (E39). Lanterns
// stand along the station's curb every 45 ft, as all around the building
// (Gibbs p. 269).
export function buildSideStreets(kit, lantern) {
  const y0 = LEVEL.sidewalk, road = LEVEL.roadway;
  let seed = 7;
  for (const c of [CROSS_STREETS[0], CROSS_STREETS[2]]) {
    const s = c.z0 < 0 ? -1 : 1;
    const span = (a, b) => [Math.min(m(a), m(b)), Math.max(m(a), m(b))];
    const nearCurb = s < 0 ? c.z1 - WALK : c.z0 + WALK;
    const farCurb = s < 0 ? c.z0 + WALK : c.z1 - WALK;
    const far = s < 0 ? c.z0 : c.z1;
    const face = s * BUILDING.halfWidth;
    const [n0, n1] = span(face, nearCurb), [r0, r1] = span(nearCurb, farCurb), [f0, f1] = span(farCurb, far);
    const x0 = FRONT_STEP;
    kit.slab('sidewalk', m(x0), n0, m(SIDE_END), n1, y0, 0.3, { name: `${c.name} sidewalk` });
    kit.slab('asphalt', m(CURB), r0, m(SIDE_END), r1, road, 0.3, { name: c.name });
    kit.slab('sidewalk', m(x0), f0, m(SIDE_END), f1, y0, 0.3, { name: `${c.name} sidewalk` });
    for (const z of [nearCurb, farCurb]) {
      const [a, b] = span(z, z + (z === nearCurb ? s : -s) * 0.5);
      kit.box('granite', m(CURB), road - 0.2, a, m(SIDE_END), y0, b, { collide: false });
    }
    // A private street faces the 33rd Street bridge (Gibbs p. 262).
    const left = M.axis - M.streetHalf, right = M.axis + M.streetHalf;
    for (const [u0, u1] of outside(HOUSE_LINE, SIDE_END, s > 0 ? [[left, right]] : [])) {
      seed = rowOfFronts(kit, { along: 'x', line: far, face: -s, u0, u1, seed });
      kit.walk.addWall(m(u0), m(far), m(u1), m(far), -5, 30, `buildings across ${c.name}`);
    }
    if (s > 0) {
      for (const line of [left, right]) {
        rowOfFronts(kit, { along: 'z', line, face: line === left ? 1 : -1, u0: far + ROW, u1: M.streetEnd, seed });
        kit.walk.addWall(m(line), m(far), m(line), m(M.streetEnd), -1, 30, 'private street');
      }
      rowOfFronts(kit, { along: 'x', line: M.streetEnd, face: -1, u0: left - ROW, u1: right + ROW, seed });
      kit.walk.addWall(m(left), m(M.streetEnd), m(right), m(M.streetEnd), -1, 30, 'end of the walk');
      const gaps = [[M.axis - M.half, M.axis + M.half]];
      for (const [a,b] of outside(left, right, gaps)) {
        kit.slab('sidewalk', m(a), m(far), m(b), m(M.streetEnd), y0, 0.3, { name: 'private street sidewalk' });
      }
      for (const [a,b] of [[far,M.foot],[M.head,M.streetEnd]]) {
        kit.slab('sidewalk', m(gaps[0][0]), m(a), m(gaps[0][1]), m(b), y0, 0.3, { name: 'private street sidewalk' });
      }
      for (const x of [left+4, right-4]) for (const z of [310, 365]) lantern(kit, m(x), m(z), y0);
    }
    const [ua, ub] = s < 0 ? [-STREET_Z, far] : [far, STREET_Z];
    seed = rowOfFronts(kit, { along: 'z', line: HOUSE_LINE, face: -1, u0: ua, u1: ub, seed });

    kit.walk.addWall(m(HOUSE_LINE), m(ua), m(HOUSE_LINE), m(ub), -5, 30, 'buildings on the avenue');
    kit.walk.addWall(m(SIDE_END), m(face), m(SIDE_END), m(far), -5, 30, 'street end');
    for (let x = 30; x < SIDE_END - 20; x += 45) lantern(kit, m(x), m(nearCurb - s * 2), y0);
  }
}
