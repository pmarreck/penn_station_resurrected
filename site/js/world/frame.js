// A local frame for building a facade in its own terms, so one builder can
// serve fronts that face different streets. `d` runs inward from the
// front's outer edge, `u` along the front, `y` up; all in feet except y,
// which is in meters as elsewhere. Fronts face along an axis, so boxes stay
// axis-aligned in the world and vertical lathes keep their axis.
import { m, FT } from './plan.js';

// origin: the world point (feet) at d = 0, u = 0. inward: the unit world
// direction of +d, one of {x: ±1, z: 0} or {x: 0, z: ±1}. +u is +d turned a
// quarter turn clockwise seen from above (for inward +x, +u is +z).
export function makeFrame(origin, inward) {
  const along = { x: -inward.z, z: inward.x };
  if (Math.abs(inward.x) + Math.abs(inward.z) !== 1) throw new Error('a frame faces along an axis');
  const wx = (d, u) => origin.x + inward.x * d + along.x * u;
  const wz = (d, u) => origin.z + inward.z * d + along.z * u;
  return {
    inward,
    outward: { x: -inward.x, z: -inward.z },
    // World point in meters for local (d ft, y m, u ft).
    p(d, y, u) { return { x: m(wx(d, u)), y, z: m(wz(d, u)) }; },
    // World point in meters for local offsets already in meters.
    pm(dm, y, um) { return { x: m(origin.x) + inward.x * dm + along.x * um, y, z: m(origin.z) + inward.z * dm + along.z * um }; },
    // An axis-aligned box given in local feet (d, u) and meters (y).
    box(kit, key, d0, y0, u0, d1, y1, u1, opts = {}) {
      const xa = wx(d0, u0), xb = wx(d1, u1), za = wz(d0, u0), zb = wz(d1, u1);
      return kit.box(key, m(Math.min(xa, xb)), y0, m(Math.min(za, zb)), m(Math.max(xa, xb)), y1, m(Math.max(za, zb)), opts);
    },
    // The same box with every local coordinate in meters.
    boxm(kit, key, d0, y0, u0, d1, y1, u1, opts = {}) {
      return this.box(kit, key, d0 / FT, y0, u0 / FT, d1 / FT, y1, u1 / FT, opts);
    },
    // A walkable rectangle in local feet at height y (meters).
    floor(kit, d0, u0, d1, u1, y, name) {
      const xa = wx(d0, u0), xb = wx(d1, u1), za = wz(d0, u0), zb = wz(d1, u1);
      kit.walk.addRectFloor(m(Math.min(xa, xb)), m(Math.min(za, zb)), m(Math.max(xa, xb)), m(Math.max(za, zb)), y, name);
    },
    // A wall segment along local u at depth d, from u0 to u1 (feet).
    wall(kit, d, u0, u1, y0, y1, name) {
      kit.walk.addWall(m(wx(d, u0)), m(wz(d, u0)), m(wx(d, u1)), m(wz(d, u1)), y0, y1, name);
    },
    // Rotate geometry built facing -x (outward along -x) to face outward here.
    orient(geometry) {
      const angle = Math.atan2(this.outward.z, -this.outward.x);
      if (Math.abs(angle) > 1e-9) geometry.rotateY(angle);
      return geometry;
    },
  };
}

export const SEVENTH_AVENUE = makeFrame({ x: 0, z: 0 }, { x: 1, z: 0 });
