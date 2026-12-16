// The approach from Eighth Avenue (Gibbs Fig. 2, full-resolution scan; E41).
// The concourse's central bay west of the gate line is floored, a causeway
// between the bays open to the tracks (concourse.js lays its floor). Here:
// its railings; at the west wall, two side flights rising west to a landing
// and a flight the causeway's width rising on to an upper landing at the
// three doorways through the wall; and beyond them a hall at street level,
// leading to the doors of the Eighth Avenue entrance (eighth.js).
import { m, BUILDING, WEST_OPENING as WO, WEST_APPROACH as A } from './plan.js';
import { pipeRail } from './fixtures.js';

// y: the concourse floor (m); x1: the west wall's inner face (ft).
export function buildApproach(kit, y, x1) {
  const H = A.halfWidth;
  const [foot, landing0] = A.sideFlights;
  const [landing1, upper] = A.topFlight;
  const top = A.hallFloor;
  // Risers of about 7 1/2 in, treads of about 12 in (estimated): 26 in the
  // side flights and 10 in the wide one.
  const sideRisers = 26, topRisers = 10;
  const yMid = y + (top - y) * sideRisers / (sideRisers + topRisers);

  // Railings along the causeway's edges, over the open bays.
  for (const s of [-1, 1]) pipeRail(kit, WO.x0, s * H, foot, s * H, y);

  // The side flights, each between parapets, rising west.
  const [z0, z1] = A.sideFlightZ;
  for (const s of [-1, 1]) {
    const [c0, c1] = s > 0 ? [z0, z1] : [-z1, -z0];
    kit.stairs('granite', 'x', m(foot), m(landing0), y, yMid, m(c0), m(c1), sideRisers, { name: 'concourse, west flight', sideKey: 'granite' });
  }
  // The mass under the landing and the wide flight, its face closing the
  // space between the side flights; the landing over it.
  kit.box('granite', m(landing0), y, m(-H), m(x1), yMid, m(H), { collide: false });
  kit.walk.addWall(m(landing0), m(-z0), m(landing0), m(z0), y - 0.5, yMid - 0.3, 'west stair face');
  kit.walk.addRectFloor(m(landing0), m(-H), m(landing1), m(H), yMid, 'concourse, west landing');
  pipeRail(kit, landing0, -z0, landing0, z0, yMid);
  for (const s of [-1, 1]) pipeRail(kit, landing0, s * H, landing1, s * H, yMid);
  // The wide flight and the upper landing at the doorways.
  kit.stairs('granite', 'x', m(landing1), m(upper), yMid, top, m(-H + 0.3), m(H - 0.3), topRisers, { name: 'concourse, west flight', sideKey: 'granite' });
  kit.box('granite', m(upper), yMid, m(-H), m(x1), top, m(H), { collide: false });
  kit.walk.addRectFloor(m(upper), m(-H), m(x1), m(H), top, 'concourse, west landing');
  for (const s of [-1, 1]) pipeRail(kit, upper, s * H, x1, s * H, top);

  buildHall(kit, x1 + 4, BUILDING.x1 - 3, top);
}

// The hall from the west wall's doorways to the Eighth Avenue doors, at
// street level over the baggage passageway: travertine walls, a coffered
// ceiling and lamps (form estimated; E41).
function buildHall(kit, xa, xb, y) {
  const H = A.halfWidth, h = m(A.hallHeight);
  // The floor runs through both walls' doorways.
  kit.box('travertine', m(xa - 4), y - 0.3, m(-H), m(xb + 3), y, m(H), { collide: false });
  kit.walk.addRectFloor(m(xa - 4), m(-H), m(xb + 3), m(H), y, 'west entrance hall');
  for (const s of [-1, 1]) {
    kit.box('travertine', m(xa), y, m(s * H), m(xb), y + h, m(s * (H + 2)), { name: 'west entrance hall wall' });
    // A base course and a cornice.
    kit.box('travertineDark', m(xa), y, m(s * (H - 0.3)), m(xb), y + 0.5, m(s * H), { collide: false });
    kit.box('travertine', m(xa), y + h - 0.6, m(s * (H - 0.8)), m(xb), y + h - 0.3, m(s * H), { collide: false });
  }
  kit.box('travertine', m(xa), y + h, m(-H - 2), m(xb), y + h + 0.4, m(H + 2), { collide: false });
  // Coffers: a grid of beams under the ceiling.
  for (let x = xa + 6; x < xb - 2; x += 8) kit.box('travertine', m(x) - 0.2, y + h - 0.5, m(-H), m(x) + 0.2, y + h, m(H), { collide: false, shadow: false });
  for (const z of [-6, 6]) kit.box('travertine', m(xa), y + h - 0.5, m(z) - 0.2, m(xb), y + h, m(z) + 0.2, { collide: false, shadow: false });
  // Lamps: globes on short stems from the ceiling.
  kit.lamps = kit.lamps || [];
  for (let x = xa + 10; x < xb; x += 16) {
    kit.box('lampGlobe', m(x) - 0.25, y + h - 1.6, -0.25, m(x) + 0.25, y + h - 1.1, 0.25, { collide: false, shadow: false });
    kit.box('bronze', m(x) - 0.03, y + h - 1.1, -0.03, m(x) + 0.03, y + h - 0.5, 0.03, { collide: false, shadow: false });
    kit.lamps.push({ x: m(x), y: y + h - 1.8, z: 0, dim: true });
  }
}
