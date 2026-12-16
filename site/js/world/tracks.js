// Track level: the stairs from the concourse, the high-level platforms, the
// tracks and the columns that carry the building, the exit concourse bridge
// overhead and a train standing at the platform. Sources: R1 pp. 16-17;
// Gibbs pp. 252-262 and Fig. 2; photographs F4, F5 (E15, E16, E23).
import { m, LEVEL, TRACKS, PLATFORM_STAIR as PS, WEST_OPENING as WO, platformCentersZ, CONCOURSE as C } from './plan.js';
import { BarSet } from './ironwork.js';

const v = (x, y, z) => ({ x, y, z });

// Platforms whose stairs and lengths are walkable in this version (E16).
export const WALKABLE_PLATFORMS = [-1, 0, 1];

export function buildTracks(kit, quality) {
  const yP = LEVEL.platform, yR = LEVEL.rail, yC = LEVEL.concourse;
  const centers = platformCentersZ();
  const x0 = 330, x1 = 860;                       // modeled length, ft
  const half = TRACKS.platformWidth / 2;
  const rails = new BarSet(kit.mat('railSteel'), 'rails', { shadow: false, caps: true });
  const ties = new BarSet(kit.mat('sleeper'), 'ties', { shadow: false, caps: true });

  // Ceiling: the underside of the waiting-room floor, and under the
  // concourse the vault-light floor seen from below, steel beams framing
  // glass that glows with daylight (2016815393).
  const ceiling = yC - m(3);
  const zA = m(centers[0] - 40), zB = m(centers[centers.length - 1] + 40);
  for (const [xa, xb, key] of [[x0, C.eastWallFace, 'concrete'], [C.eastWallFace, WO.x0, 'vaultUnderside'], [C.westWall, x1, 'concrete']]) {
    if (xb > xa) kit.box(key, m(xa), ceiling, zA, m(xb), ceiling + m(1.5), zB, { collide: false, shadow: false });
  }
  // Over the west opening the track level is open to the concourse's low
  // vaults; beyond the opening's ends the vault-light floor goes on.
  for (const s of [-1, 1]) {
    const [a, b] = [m(s * WO.halfWidth), s > 0 ? zB : zA].sort((p, q) => p - q);
    kit.box('vaultUnderside', m(WO.x0), ceiling, a, m(WO.x1), ceiling + m(1.5), b, { collide: false, shadow: false });
  }
  // Exit concourse bridge across the tracks (Plate LXI: floor E. 308.51;
  // 60 ft wide, R1 p. 16). Placed under the main concourse (Gibbs Fig. 3).
  const ex0 = C.xe - 1, ex1 = C.xe + 59;
  kit.box('concrete', m(ex0), LEVEL.exitConcourse - m(1.6), m(centers[0] - 40), m(ex1), LEVEL.exitConcourse, m(centers[centers.length - 1] + 40), { collide: false });
  kit.box('iron', m(ex0), LEVEL.exitConcourse - m(2.6), m(centers[0] - 40), m(ex0 + 1.5), LEVEL.exitConcourse - m(1.6), m(centers[centers.length - 1] + 40), { collide: false });
  kit.box('iron', m(ex1 - 1.5), LEVEL.exitConcourse - m(2.6), m(centers[0] - 40), m(ex1), LEVEL.exitConcourse - m(1.6), m(centers[centers.length - 1] + 40), { collide: false });

  // The exit concourse on its bridge is walkable: for arriving passengers
  // only, reached by stairs from every platform, with stairs to the side
  // streets (R1 pp. 16-17; Gibbs p. 262). Railings along both edges over
  // the tracks; a stair up from each open platform, 24 risers, beside the
  // platform's column line; the ends toward 31st and 33rd Streets are
  // closed glazed doors in this version (E36).
  const yE = LEVEL.exitConcourse;
  const zEnd = Math.abs(centers[0]) + 40;
  kit.walk.addRectFloor(m(ex0), m(-zEnd), m(ex1), m(zEnd), yE, 'exit concourse');
  const EXIT_RUN = 22;
  const gaps = WALKABLE_PLATFORMS.map((k) => centers[k + (centers.length - 1) / 2]).map((zc) => [zc + 1.5, zc + 6.5]);
  for (const [x, open] of [[ex0, gaps], [ex1, gaps]]) {
    // Rail segments between the openings.
    const cuts = [-zEnd, ...open.flat(), zEnd];
    for (let i = 0; i + 1 < cuts.length; i += 2) {
      const za = cuts[i], zb = cuts[i + 1];
      if (zb - za < 0.5) continue;
      kit.box('iron', m(x) - 0.04, yE + m(3.4), m(za), m(x) + 0.04, yE + m(3.6), m(zb), { collide: false });
      kit.box('iron', m(x) - 0.03, yE + m(0.4), m(za), m(x) + 0.03, yE + m(0.5), m(zb), { collide: false });
      for (let z = za; z <= zb; z += 6) kit.box('iron', m(x) - 0.04, yE, m(z) - 0.04, m(x) + 0.04, yE + m(3.6), m(z) + 0.04, { collide: false });
      kit.walk.addWall(m(x), m(za), m(x), m(zb), yE - 0.5, yE + m(3.6), 'exit concourse railing');
    }
  }
  // "Stairways at either side from each platform" (Gibbs p. 242): on the
  // east side they are the row that Fig. 2 shows passing narrow openings
  // under the main concourse's east part.
  for (const [g0, g1] of gaps) {
    kit.stairs('concrete', 'x', m(ex1 + EXIT_RUN), m(ex1), yP, yE, m(g0), m(g1), 24, { name: 'stair to the exit concourse', sideKey: 'iron' });
    kit.stairs('concrete', 'x', m(ex0 - EXIT_RUN), m(ex0), yP, yE, m(g0), m(g1), 24, { name: 'stair to the exit concourse', sideKey: 'iron' });
  }
  for (const s of [-1, 1]) {
    // Glazed doors at each end, toward the street stairs.
    const zd = s * (zEnd - 0.05);
    kit.box('shopInterior', m(575), yE, Math.min(m(zd), m(zd) + s * 0.1), m(595), yE + m(11), Math.max(m(zd), m(zd) + s * 0.1), { collide: false });
    for (const xx of [575, 580, 585, 590, 595]) kit.box('bronze', m(xx) - 0.05, yE, m(zd) - 0.08, m(xx) + 0.05, yE + m(11), m(zd) + 0.08, { collide: false });
  }

  // Ends of the modeled track level fade into dark tunnel mouths.
  for (const xe of [x0, x1]) {
    kit.box('tunnelDark', m(xe) - (xe === x0 ? 0.5 : 0), yR - m(3), m(centers[0] - 40), m(xe) + (xe === x0 ? 0 : 0.5), ceiling, m(centers[centers.length - 1] + 40), { name: 'tunnel mouth' });
  }
  for (const s of [-1, 1]) {
    const zw = s * (Math.abs(centers[0]) + 40);
    kit.box('concrete', m(x0), yR - m(3), m(zw) - (s < 0 ? 0.6 : 0), m(x1), ceiling, m(zw) + (s > 0 ? 0.6 : 0), { name: 'retaining wall' });
  }

  centers.forEach((zc, idx) => {
    const k = idx - (centers.length - 1) / 2;
    // Platform slab, edge 3 ft 10 in above rail (Gibbs p. 261).
    kit.box('platform', m(x0), yR - m(1), m(zc - half), m(x1), yP, m(zc + half), { collide: false });
    kit.box('concrete', m(x0), yP - 0.05, m(zc - half), m(x1), yP, m(zc - half + 0.45), { collide: false }); // edge strip
    kit.box('concrete', m(x0), yP - 0.05, m(zc + half - 0.45), m(x1), yP, m(zc + half), { collide: false });
    if (WALKABLE_PLATFORMS.includes(k)) kit.walk.addRectFloor(m(x0), m(zc - half), m(x1), m(zc + half), yP, `platform ${idx + 1}`);
    // Two tracks per platform, 5 ft 3 in from the edge to the track center.
    for (const s of [-1, 1]) {
      const tz = zc + s * (half + TRACKS.edgeToTrack);
      const gauge = m(4 + 8.5 / 12) / 2;
      kit.box('ballast', m(x0), yR - m(1.6), m(tz - 5), m(x1), yR - m(0.75), m(tz + 5), { collide: false });
      for (const g of [-gauge, gauge]) rails.add(v(m(x0), yR - 0.08, m(tz) + g), v(m(x1), yR - 0.08, m(tz) + g), 0.07, 0.15);
      const tieStep = quality === 'low' ? m(4) : m(2);
      for (let x = m(x0); x < m(x1); x += tieStep) ties.add(v(x, yR - m(0.6), m(tz) - 1.3), v(x, yR - m(0.6), m(tz) + 1.3), 0.22, 0.16);
    }
    // Columns along the platform center line carrying the floors above.
    for (let x = 360; x < x1; x += 27.67) {
      if (Math.abs(x - (PS.top + PS.dir * PS.run / 2)) < PS.run / 2 + 4) continue;
      // Solid built-up steel columns, riveted plate (2016815393), with a
      // base and a cap under the floor beams.
      kit.box('iron', m(x) - 0.22, yP, m(zc) - 0.22, m(x) + 0.22, ceiling, m(zc) + 0.22, { collide: false });
      kit.box('iron', m(x) - 0.32, yP, m(zc) - 0.32, m(x) + 0.32, yP + 0.35, m(zc) + 0.32, { collide: false });
      kit.walk.addCircle(m(x), m(zc), m(1.1), yP, ceiling, 'platform column');
      kit.box('iron', m(x) - 0.35, ceiling - 0.3, m(zc) - 0.35, m(x) + 0.35, ceiling, m(zc) + 0.35, { collide: false });
    }
    // Nernst units about 20 ft apart, as high as the ceiling allows (Gibbs
    // p. 269).
    for (let x = 340; x < x1; x += 20) {
      kit.lamps = kit.lamps || [];
      kit.box('lampGlobe', m(x) - 0.15, ceiling - 0.6, m(zc) - 0.15, m(x) + 0.15, ceiling - 0.3, m(zc) + 0.15, { collide: false, shadow: false });
      if (Math.abs(k) <= 1) kit.lamps.push({ x: m(x), y: ceiling - 0.8, z: m(zc), dim: true });
    }
    platformStair(kit, zc, k, yC, yP, idx + 1);
  });

  // A train standing on the north track of the central platform (E23).
  train(kit, m(centers[(centers.length - 1) / 2] + half + TRACKS.edgeToTrack), yR, m(400), m(820));

  // Tagged so the walk can skip drawing them while the visitor is upstairs.
  for (const set of [rails, ties]) {
    const mesh = set.build();
    mesh.userData.level = 'tracks';
    kit.object(mesh);
  }
}

// Platforms are numbered 1 to 11 from the south (31st Street) side; the
// direction is assumed, as the sources read so far give numbers but no key.
function platformStair(kit, zc, k, yC, yP, number) {
  // From the gate on the concourse's gate line west and down to the
  // platform, two flights with a landing (Gibbs Fig. 2; F4). Only the
  // central platforms' stairs are walkable; the others are visible in the
  // opening, their gates closed.
  const top = PS.top, bottom = PS.top + PS.dir * PS.run;
  const land0 = top + PS.dir * PS.run * PS.landingAt, land1 = land0 + PS.dir * PS.landingLength;
  const [l0, l1] = [Math.min(land0, land1), Math.max(land0, land1)];
  const c0 = m(zc - PS.halfWidth), c1 = m(zc + PS.halfWidth);
  const yMid = yC + (yP - yC) * (Math.abs(top - land0) / (PS.run - PS.landingLength));
  const risers = 44;
  const r1 = Math.round(risers * (Math.abs(top - land0) / (PS.run - PS.landingLength)));
  kit.stairs('concrete', 'x', m(top), m(land0), yC, yMid, c0, c1, r1, { name: `stair to platform ${number}`, sideKey: 'iron' });
  kit.slab('concrete', m(l0), c0, m(l1), c1, yMid, 0.4, { name: 'stair landing', walk: true });
  kit.stairs('concrete', 'x', m(land1), m(bottom), yMid, yP, c0, c1, risers - r1, { name: `stair to platform ${number}`, sideKey: 'iron' });
  kit.walk.addWall(m(l0), c0, m(l1), c0, yMid - 1, yMid + 2, 'landing side');
  kit.walk.addWall(m(l0), c1, m(l1), c1, yMid - 1, yMid + 2, 'landing side');
  if (!WALKABLE_PLATFORMS.includes(k)) {
    // Closed gate: block the head of the stair.
    kit.walk.addWall(m(top), c0, m(top), c1, yC - 1, yC + 2, 'closed gate');
  }
}

function train(kit, z, yR, xa, xb) {
  // A Pennsylvania Railroad DD1 electric locomotive and steel P70 coaches,
  // massing and windows only (E23). Car floor at platform height.
  const floor = yR + m(3 + 10 / 12);
  const w = m(10) / 2;
  let x = xb;
  const cars = [];
  // Locomotive (two semi-permanently coupled halves, about 64 ft).
  cars.push({ len: m(64), h: m(14.5), loco: true });
  for (let i = 0; i < 4; i++) cars.push({ len: m(80), h: m(13.5), loco: false });
  for (const c of cars) {
    const x1c = x, x0c = x - c.len;
    if (x0c < xa) break;
    const bottom = yR + m(1.2);
    kit.box('tuscan', x0c + 0.2, floor - 0.2, z - w, x1c - 0.2, yR + c.h * 0.78, z + w, { name: 'train' });
    kit.box('carRoof', x0c + 0.1, yR + c.h * 0.78, z - w - 0.05, x1c - 0.1, yR + c.h * 0.84, z + w + 0.05, { collide: false });
    if (!c.loco) {
      // Clerestory roof of the P70.
      kit.box('carRoof', x0c + 1.5, yR + c.h * 0.84, z - w * 0.55, x1c - 1.5, yR + c.h * 0.95, z + w * 0.55, { collide: false });
      kit.box('windowGlass', x0c + 1.5, yR + c.h * 0.86, z - w * 0.56, x1c - 1.5, yR + c.h * 0.92, z + w * 0.56, { collide: false, shadow: false });
      // Side windows.
      for (let wx = x0c + 2.5; wx < x1c - 2.5; wx += 1.25) {
        for (const s of [-1, 1]) {
          kit.box('tunnelDark', wx, floor + 0.85, z + s * w - 0.02, wx + 0.75, floor + 1.75, z + s * w + 0.02, { collide: false });
        }
      }
    } else {
      for (const s of [-1, 1]) kit.box('tunnelDark', x1c - 2.2, floor + 1.4, z + s * w - 0.02, x1c - 1.2, floor + 2.2, z + s * w + 0.02, { collide: false });
    }
    // Trucks and underframe.
    kit.box('iron', x0c + 0.4, bottom, z - w + 0.3, x1c - 0.4, floor - 0.2, z + w - 0.3, { collide: false });
    for (const tx of [x0c + 2.8, x1c - 2.8]) kit.box('iron', tx - 1.4, yR, z - w + 0.2, tx + 1.4, bottom + 0.2, z + w - 0.2, { collide: false });
    x = x0c - 0.9;
  }
}
