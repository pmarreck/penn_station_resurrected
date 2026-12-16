// Pure geometry of the concourse roof, shared by the envelope, the steel and
// the tests. All functions take and return meters in model axes.
//
// The glass lies on the top chords of the arch trusses. Each barrel's glass
// is a half-ellipse wider than the column spacing, so neighboring barrels
// meet in valleys over the column lines, and the cross barrel meets the
// east-west barrels in groins (F&O'B pp. 197-201; Plates LXIX-LXX; E07).
import { m, CONCOURSE as C, LEVEL } from './plan.js';

export const FLOOR = LEVEL.concourse;
export const SPRING = FLOOR + m(C.springing);
export const RISE_INTRADOS = m(C.crown - C.springing - C.ribDepthCrown);
export const RISE_EXTRADOS = m(C.crown - C.springing);
export const WIDEN = 1.12;                 // extrados half-span / column half-span (E07)

export const XE = m(C.xe), XW = m(C.xw), XWALL = m(C.eastWallColumn);
export const MAIN_Z = C.mainZ.map(m);
export const WEST_END = m(C.westWall);
export const XC = (XE + XW) / 2;
export const CROSS_HALF = (XW - XE) / 2;

export const BARRELS = [[MAIN_Z[0], MAIN_Z[1]], [MAIN_Z[1], MAIN_Z[2]], [MAIN_Z[2], MAIN_Z[3]]]
  .map(([a, b]) => ({ z0: a, z1: b, zc: (a + b) / 2, half: (b - a) / 2 }));

// The center of the semicircle descends on wider spans to clear the
// low tile roof. Keep the columns and the plate's crown elevation fixed.
export function arcade(left, right) {
  const radius=(right-left)/2;
  const spring=FLOOR+m(C.headLine)+Math.min(0,m(C.lowerArchRise)-radius);
  return {radius,spring};
}

export function barrelHeight(b, z) {
  const d = z - b.zc;
  if (Math.abs(d) > b.half + 1e-6) return null;
  const ae = b.half * WIDEN;
  return SPRING + RISE_EXTRADOS * Math.sqrt(Math.max(0, 1 - (d / ae) ** 2));
}

export function crossHeight(x) {
  const d = x - XC;
  if (Math.abs(d) > CROSS_HALF + 1e-6) return null;
  const ae = CROSS_HALF * WIDEN;
  return SPRING + RISE_EXTRADOS * Math.sqrt(Math.max(0, 1 - (d / ae) ** 2));
}

export function barrelAt(z) {
  for (const b of BARRELS) if (z >= b.z0 - 1e-6 && z <= b.z1 + 1e-6) return b;
  return null;
}

// Continue the center barrel over the causeway to the west doors.
// This is a visual interpretation of the west bay, see E56.
export const westLimit = b => b === BARRELS[1] ? WEST_END : XW;

// Glass height at a plan point, or null outside the main roof.
export function roofHeight(x, z) {
  const b = x > XW + 1e-6 ? BARRELS[1] : barrelAt(z);
  if (!b || x < XWALL - 1e-6 || x > westLimit(b) + 1e-6) return null;
  const hb = barrelHeight(b, z);
  const hc = crossHeight(x);
  return hc === null ? hb : Math.max(hb, hc);
}

// Which surface forms the roof here: 'barrel' or 'cross'.
export function roofOwner(x, z) {
  if (x>XW+1e-6) return roofHeight(x,z)===null ? null : "barrel";
  const b = barrelAt(z);
  const hb = b ? barrelHeight(b, z) : null;
  const hc = crossHeight(x);
  if (hc !== null && (hb === null || hc > hb)) return 'cross';
  return hb === null ? null : 'barrel';
}

// Plan distance from the nearest groin line (diagonals of the groined bays).
export function groinDistance(x, z) {
  if (x < XE || x > XW) return Infinity;
  let best = Infinity;
  for (const b of BARRELS) {
    if (z < b.z0 || z > b.z1) continue;
    for (const [ax, az, bx, bz] of [[XE, b.z0, XW, b.z1], [XE, b.z1, XW, b.z0]]) {
      const dx = bx - ax, dz = bz - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
      best = Math.min(best, Math.hypot(x - (ax + t * dx), z - (az + t * dz)));
    }
  }
  return best;
}

// Solid, painted sheathing in the valleys and along the groins (F2 detail);
// glass everywhere else. Widths are estimates from the photograph (E07).
export const VALLEY_HALF = m(5);
export const GROIN_HALF = m(2.4);

export function isSheathed(x, z) {
  if (roofOwner(x, z) === 'barrel') {
    for (const zc of MAIN_Z.slice(1, 3)) if (Math.abs(z - zc) < VALLEY_HALF) return true;
  }
  return groinDistance(x, z) < GROIN_HALF;
}
