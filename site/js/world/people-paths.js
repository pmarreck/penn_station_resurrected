// Where people go. Each journey is a polyline of points in feet, in the
// model frame, with the corridor width (ft) people may spread across and the
// level the point lies on. Journeys follow the documented public route; the
// patterns of movement are interpretive (E32). Pure data and geometry, so it
// can be checked against the walkable floors in a test.
import { TRACKS, GRAND_STAIR, departureZ } from './plan.js';

// [x, z, width, level]
const P = (x, z, w, level) => ({ x, z, w, level });

const entry = (side) => [
  P(-29.5, side * 200, 2, 'sidewalk'), P(-29.5, side * 30, 2, 'sidewalk'), P(-10, side * 6, 8, 'sidewalk'),
  P(6, 0, 8, 'arcade'), P(30, 0, 24, 'arcade'), P(110, 0, 30, 'arcade'), P(250, 0, 30, 'arcade'),
  P(305, side*9, 6, 'arcade'), P(GRAND_STAIR.x0, side*9.7, 2, 'arcade'), P(GRAND_STAIR.x1, side*9.7, 2, 'waitingRoom'),
  P(395, 0, 30, 'waitingRoom'), P(455, 0, 20, 'waitingRoom'), P(490, 0, 26, 'waitingRoom'),
];

// The last steps to an open platform: into the concourse between two of the
// east row's stair wells (x 534 to 558 ft, following the gates), across
// to the platform's gate on the west gate line (x 655 ft), through it and
// down the stair west into the opening (Gibbs Fig. 2), then along the
// platform clear of its column line.
const toPlatform = (zc) => {
  const gate = departureZ(zc), aisle = zc + (zc < 0 ? -5 : 5);
  const gap = zc >= 0 ? 18 : -18;
  return [
    P(515, gap, 8, 'concourse'), P(575, gap, 8, 'concourse'), P(630, gate, 6, 'concourse'),
    P(650, gate, 3, 'concourse'), P(702, gate, 3, 'platform'), P(712, aisle, 3, 'platform'),
    P(760, aisle, 3, 'platform'), P(830, aisle, 3, 'platform'),
  ];
};

// From one end of the platform along its side, past the outgoing stair, in
// under it to the center line and up the nearer exit stair (from the east
// rising west to x 575 ft, from the west rising east to x 635 ft; Gibbs
// Fig. 3), then across the exit concourse clear of the elevator and along
// it to a street end.
const viaExit = (zc, side, fromEast) => [
  ...(fromEast
    ? [P(420, zc - 5.5, 3, 'platform'), P(543, zc - 5.5, 3, 'platform'), P(548, zc, 2, 'platform'), P(578, zc, 3, 'exitConcourse')]
    : [P(830, zc - 5.5, 3, 'platform'), P(668, zc - 5.5, 3, 'platform'), P(662, zc, 2, 'platform'), P(632, zc, 3, 'exitConcourse')]),
  P(590, zc + 8, 6, 'exitConcourse'), P(588, side * 180, 14, 'exitConcourse'), P(588, side * 220, 10, 'exitConcourse'),
];

export const JOURNEYS = Object.freeze({
  // Departing passengers: from up or down the avenue to a train.
  departSouth: { points: [...entry(-1), ...toPlatform(-TRACKS.pitch)], weight: 2 },
  departMiddle: { points: [...entry(-1), ...toPlatform(0)], weight: 3 },
  departNorth: { points: [...entry(1), ...toPlatform(TRACKS.pitch)], weight: 2 },
  // Arriving passengers leave by the exit concourse, as the station was
  // planned (R1 pp. 16-17): along the platform, up its stair to the exit
  // concourse, and out at the 31st or 33rd Street end.
  arriveMiddle: { points: viaExit(0, 1, true), weight: 1 },
  arriveMiddleWest: { points: viaExit(0, -1, false), weight: 1 },
  arriveSouth: { points: viaExit(-TRACKS.pitch, -1, false), weight: 1 },
  arriveNorth: { points: viaExit(TRACKS.pitch, 1, true), weight: 1 },
  // People going along Seventh Avenue.
  avenueNorth: { points: [P(-29.5, -210, 2, 'sidewalk'), P(-29.5, 210, 2, 'sidewalk')], weight: 2 },
  avenueSouth: { points: [P(-20, 210, 2, 'sidewalk'), P(-20, -210, 2, 'sidewalk')], weight: 2 },
});

// People who stay: looping walks and places to stand.
export const LOOPS = Object.freeze({
  waitingRoom: { points: [P(385, -95, 16, 'waitingRoom'), P(430, -40, 16, 'waitingRoom'), P(425, 45, 16, 'waitingRoom'), P(385, 100, 16, 'waitingRoom'), P(400, 0, 16, 'waitingRoom')], weight: 4 },
  // East of the gate line: west of it the floor is open over the tracks.
  concourse: { points: [P(600, -80, 20, 'concourse'), P(635, -40, 18, 'concourse'), P(635, 60, 18, 'concourse'), P(610, 95, 20, 'concourse'), P(590, 20, 14, 'concourse')], weight: 3 },
  arcade: { points: [P(60, 0, 28, 'arcade'), P(270, 0, 28, 'arcade')], weight: 1 },
});

// Two streams on either side of the organ cart, turning at the corners.
export const PROMENADE = [
  P(-29.6,-205,1.5,'sidewalk'), P(-29.6,205,1.5,'sidewalk'),
  P(-20,205,1.5,'sidewalk'), P(-20,-205,1.5,'sidewalk'),
];

// The opposite sidewalk is interrupted by 32nd Street. Turn near the
// curb at each end of each block, clear of the roadway and shop windows.
export const SHOPPERS = [-1,1].map(side=>[
  P(-104,side*241,2,'sidewalk'),P(-104,side*21,2,'sidewalk'),
  P(-113,side*21,2,'sidewalk'),P(-113,side*241,2,'sidewalk'),
]);

// Short circuits in the open spaces, away from the platform wells,
// the rows of benches and the souvenir counter.
function circuit(level, x, z, rx, rz) {
  return Array.from({length: 48}, (_, i) => {
    const angle = i * Math.PI / 24;
    return P(x + rx * Math.cos(angle), z + rz * Math.sin(angle), 3, level);
  });
}
export const PLAY = [
  circuit('waitingRoom', 410, -4, 18, 27),
  circuit('concourse', 602, 0, 19, 30),
  circuit('arcade', 148, 0, 28, 8),
];

export const CLERKS = [
  [346.8, -90, 1], [346.8, 83.8, 1], [467.8, -104.8, -1], [346.8, -71.3, 1],
].map(([x, z, face]) => ({ ...P(x, z, 0, 'waitingRoom'), facing: face * Math.PI / 2 }));

// Give each passenger room to hold a paper, clear of the column at
// 470.68 ft and the lane along the track. Angles face into open space.
const platformWait=[[473.6,-2.5,-.24],[481,-2,.42],[469.45,-3.05,-.55]]
  .map(([x,z,heading])=>({...P(x,z,0,'platform'),heading}));
export const STANDS = Object.freeze([
  P(400, -70, 30, 'waitingRoom'), P(410, 70, 30, 'waitingRoom'), P(440, -110, 12, 'waitingRoom'),
  P(620, -30, 26, 'concourse'), P(625, 50, 24, 'concourse'), P(585, -60, 10, 'concourse'),
  platformWait[0], P(-24, -60, 8, 'sidewalk'), P(150, 8, 20, 'arcade'),
]);

export const waitingPlaces=[...CLERKS,...platformWait.flatMap(place=>
  STANDS.map(s=>s.level==='platform'?place:s))];

// Preserve the seeded placement whenever possible. In crowded bays try
// the corners before using any more of the shared random sequence.
export function spaceWaiter(a,others) {
  const {spot}=a;
  if(!spot.w) return;
  const neighbors=others.filter(b=>b.spot===spot);
  const clear=(x,z)=>neighbors.every(b=>Math.hypot(x-b.jx,z-b.jz)>=4);
  if(clear(a.jx,a.jz)) return;
  for(const x of [-.4*spot.w,.4*spot.w]) for(const z of [-.4*spot.w,.4*spot.w]) {
    if(clear(x,z)) {
      a.jx=x;
      a.jz=z;
      return;
    }
  }
}

// Point at distance d (ft) along a polyline, with the corridor width there,
// the level ahead and the direction of travel.
export function along(points, d) {
  let left = d;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i], b = points[i + 1];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (left <= len || i === points.length - 2) {
      const t = len > 0 ? Math.min(1, left / len) : 1;
      return {
        x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t,
        w: Math.min(a.w, b.w), level: t < 0.5 ? a.level : b.level, levels: [a.level, b.level],
        dx: len > 0 ? (b.x - a.x) / len : 1, dz: len > 0 ? (b.z - a.z) / len : 0,
        done: i === points.length - 2 && left >= len,
      };
    }
    left -= len;
  }
  const p = points[points.length - 1];
  return { ...p, levels: [p.level, p.level], dx: 1, dz: 0, done: true };
}

export function pathLength(points) {
  let s = 0;
  for (let i = 0; i < points.length - 1; i++) s += Math.hypot(points[i + 1].x - points[i].x, points[i + 1].z - points[i].z);
  return s;
}

// Samples every `step` ft along every journey and loop, at the centerline
// and both edges of its corridor: what a test checks for floor beneath.
export function samples(step = 4) {
  const out = [];
  const all = { ...JOURNEYS, ...LOOPS };
  all.promenade={points:[...PROMENADE,PROMENADE[0]]};
  SHOPPERS.forEach((points,i)=>{ all['shop'+i]={points:[...points,points[0]]}; });
  PLAY.forEach((points,i) => { all['play'+i] = {points:[...points,points[0]]}; });
  for (const [name, { points }] of Object.entries(all)) {
    const pts = LOOPS[name] ? [...points, points[0]] : points;
    const L = pathLength(pts);
    for (let d = 0; d <= L; d += step) {
      const p = along(pts, d);
      for (const k of [-0.5, 0, 0.5]) {
        out.push({ name, d, x: p.x - p.dz * p.w * k, z: p.z + p.dx * p.w * k, levels: p.levels });
      }
    }
  }
  for (const [i, s] of [...new Set(waitingPlaces)].entries()) {
    for (const [kx, kz] of [[0, 0], [-0.5, 0], [0.5, 0], [0, -0.5], [0, 0.5]]) {
      out.push({ name: `stand ${i}`, d: 0, x: s.x + kx * s.w, z: s.z + kz * s.w, levels: [s.level, s.level] });
    }
  }
  return out;
}
