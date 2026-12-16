// The 31st and 33rd Street fronts, the carriage courts behind them and the
// bridges over the courts into the general waiting room (R1 pp. 10-11; P1;
// E37, E39). Along each side street: the end pavilion; the pilastered outer
// wall of the carriage drive; the central colonnade, 230 ft long, opening
// onto the court below, with its entrance portico, clock and eagles; more
// pilastered wall where the court runs on to the cab stand; and west of the
// court the four-story front to Eighth Avenue. Behind the colonnade the
// drive descends from the street's level at the pavilion to the waiting
// room's and runs on beside the room to the cab stand, in a space two
// stories high under the attic floor, open to the street through the
// colonnade (Gibbs p. 242); over it, from the portico, the bridge leads to
// the arched doorway at the end of the waiting room.
import * as THREE from 'three';
import { m, FRONT, BUILDING, LEVEL, STREET_STAIRS as stairs, SIDE_ENTRANCE as S, WAITING_ROOM as W } from './plan.js';
import { makeFrame } from './frame.js';
import { buildFront, balustrade } from './front.js';
import { wallWithOpenings } from './shapes.js';

const STEP = 0.17, STYLO = 3 * STEP;
const ORDER_TOP = STYLO + m(FRONT.columnHeight + FRONT.entablature);   // the colonnades' cornice, m
const CONCOURSE_END_WALL = 524;     // x where the concourse's end wall begins (concourse.js)
const WR_X = [W.centerX - W.halfWidth - 6, W.centerX + W.halfWidth + 6];   // the waiting room's end walls

// The drive's floor height (m) at x (ft): level with the street to the
// pavilion, falling evenly to the waiting room's level and running on at it
// beside the room to the cab stand ("a driveway leading down to the
// waiting-room and on its level", Gibbs p. 242; Fig. 2).
export function driveHeight(x) {
  if (x <= S.driveStart) return LEVEL.sidewalk;
  if (x >= S.driveLevel) return LEVEL.waitingRoom;
  return LEVEL.sidewalk + ((x - S.driveStart) / (S.driveLevel - S.driveStart)) * (LEVEL.waitingRoom - LEVEL.sidewalk);
}

export function buildSides(kit) {
  for (const s of [-1, 1]) {
    const street = s < 0 ? '31st Street' : '33rd Street';
    const F = makeFrame({ x: S.axisX, z: s * S.edge }, { x: 0, z: -s });
    buildFront(kit, F, { ...S, name: `${street} entrance`, walls: null });
    const c0 = S.axisX - S.colonnadeEnd, c1 = S.axisX + S.colonnadeEnd;
    blindWall(kit, s, S.driveStart, c0);
    blindWall(kit, s, c1, S.courtEnd);
    storiedFront(kit, s, S.courtEnd, BUILDING.x1, `${street} front`);
    buildCourt(kit, s);
    buildBridge(kit, s);
    porticoEdge(kit, F);
  }
}

// z (m) at a distance d (ft) outward from the station's side face.
const out = (s, d) => m(s * (BUILDING.halfWidth + d));
const zspan = (s, a, b) => [Math.min(out(s, a), out(s, b)), Math.max(out(s, a), out(s, b))];

// The drive's outer wall along the street: granite with Doric pilasters on
// the colonnade's rhythm, a base course, the colonnade's entablature and a
// balustrade, and no openings ("pilaster treatment", R1 p. 11).
function blindWall(kit, s, x0, x1) {
  const [za, zb] = zspan(s, -3, 0);
  kit.box('granite', m(x0), 0, za, m(x1), ORDER_TOP, zb, { name: 'carriage drive wall' });
  for (let x = x0 + S.sideColumns.spacing / 2; x < x1 - 2; x += S.sideColumns.spacing) {
    kit.box('granite', m(x - 1.8), STYLO, ...pair(zspan(s, 0, 1.0), m(x + 1.8), ORDER_TOP - m(FRONT.entablature)));
  }
  kit.box('granite', m(x0), 0, ...pair(zspan(s, 0, 1.4), m(x1), STYLO));
  kit.box('granite', m(x0), ORDER_TOP - m(FRONT.entablature * 0.22), ...pair(zspan(s, 0, 1.3), m(x1), ORDER_TOP));
  const Fb = makeFrame({ x: 0, z: s * BUILDING.halfWidth }, { x: 0, z: -s });
  const [u0, u1] = s > 0 ? [x0, x1] : [-x1, -x0];
  balustrade(kit, Fb, m(0.2), m(1.3), m(u0), m(u1), ORDER_TOP, []);
}

// kit.box arguments z0, x1, y1, z1 after x0, y0 for a z span [z0, z1].
function pair([z0, z1], x1, y1) {
  return [z0, x1, y1, z1, { collide: false }];
}

// West of the court: four stories of windows between pilasters, with a
// base course and a cornice (R1 p. 11; the rhythm and openings estimated).
export function storiedFront(kit, s, xa, xb, name) {
  const H = 60, bay = FRONT.columnSpacing;
  const face = s * BUILDING.halfWidth;
  const left = stairs.axis - stairs.half, right = stairs.axis + stairs.half;
  const openings = [{ u0: m(left), u1: m(right), y0: 0, y1: m(14), arch: false }];
  for (let x = xa + bay; x + bay / 2 < xb; x += 2 * bay) {
    if (x - 4 < right) continue;
    openings.push({ u0: m(x - 4), u1: m(x + 4), y0: m(8), y1: m(32), arch: false });
    openings.push({ u0: m(x - 3), u1: m(x + 3), y0: m(40), y1: m(50), arch: false });
  }
  wallWithOpenings(kit, 'granite', {
    axis: 'z', at: s > 0 ? m(face - 3) : m(face), u0: m(xa), u1: m(xb), y0: 0, y1: m(H), thickness: m(3), openings, name,
  });
  for (const o of openings.slice(1)) kit.box('facadeGlass', o.u0, o.y0, ...pair(zspan(s, -1.6, -1.5), o.u1, o.y1));
  for (let x = xa; x <= xb; x += bay) if (x - 1.6 > right || x + 1.6 < left) kit.box('granite', m(x - 1.6), 0, ...pair(zspan(s, 0, 1.1), m(x + 1.6), m(H - 6)));
  for (const [a,b] of [[xa,left],[right,xb]]) kit.box('granite', m(a), 0, ...pair(zspan(s, 0, 1.4), m(b), m(3)));
  for (const x of [left - 0.7,right + 0.7]) kit.box('granite', m(x - 0.7), 0, ...pair(zspan(s, 0, 1.4), m(x + 0.7), m(17)));
  kit.box('granite', m(left - 2), m(14), ...pair(zspan(s, 0, 2), m(right + 2), m(17)));
  kit.box('granite', m(xa), m(H - 6), ...pair(zspan(s, 0, 2.2), m(xb), m(H - 3.5)));
  kit.box('granite', m(xa), m(H - 3.5), ...pair(zspan(s, -0.5, 1.2), m(xb), m(H)));
}

// A slab whose top follows heightAt(x) (m) along x from x0 to x1 (ft),
// across z from za to zb (m), `thickness` m deep.
function slopedSlab(kit, key, x0, x1, za, zb, heightAt, thickness) {
  const g = new THREE.BoxGeometry(m(x1 - x0), thickness, zb - za);
  g.translate(m((x0 + x1) / 2), -thickness / 2, (za + zb) / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + heightAt(p.getX(i) / m(1)));
  g.computeVertexNormals();
  kit.add(key, g);
}

// The carriage drive between the street's wall and the building, its floor
// falling to the waiting room's level; the drive enters from under the
// pavilion and goes on into the cab stand at the concourse.
function buildCourt(kit, s) {
  const zi = m(s * S.courtInner), zo = out(s, -4.5);
  const [za, zb] = [Math.min(zi, zo), Math.max(zi, zo)];
  const low = LEVEL.waitingRoom - 0.6;
  slopedSlab(kit, 'asphalt', S.driveStart, S.driveLevel, za, zb, driveHeight, 0.6);
  slopedSlab(kit, 'asphalt', S.driveLevel, S.courtEnd, za, zb, driveHeight, 0.6);
  // The driveway's ceiling at the attic floor's level (Gibbs p. 242: "the
  // first two stories are given up to driveway spaces, the ceiling being at
  // the attic floor level").
  const [ca, cb] = [Math.min(zi, out(s, -3)), Math.max(zi, out(s, -3))];
  kit.box('graniteShade', m(S.driveStart), ORDER_TOP - m(2), ca, m(S.courtEnd), ORDER_TOP, cb, { collide: false });
  // The retaining wall under the street's sidewalk.
  kit.box('granite', m(S.driveStart), low, ...pair(zspan(s, -4.5, 0), m(S.courtEnd), 0));
  // The building's walls along the court, where the waiting room's and the
  // concourse's own end walls do not stand.
  const [ia, ib] = [Math.min(zi, m(s * (S.courtInner - 3))), Math.max(zi, m(s * (S.courtInner - 3)))];
  for (const [x0, x1] of [[S.driveStart, WR_X[0]], [WR_X[1], CONCOURSE_END_WALL]]) {
    kit.box('granite', m(x0), low, ia, m(x1), ORDER_TOP, ib, { name: 'carriage court wall' });
  }
  // The court's west end.
  kit.box('granite', m(S.courtEnd), low, za, m(S.courtEnd + 3), ORDER_TOP, zb, { name: 'carriage court wall' });
  // The drive is walkable from the pavilion's passage down to the cab stand:
  // a sloping floor, then a level one beside the waiting room.
  const slope = (LEVEL.waitingRoom - LEVEL.sidewalk) / m(S.driveLevel - S.driveStart);
  kit.walk.addFloor([[m(S.driveStart), za], [m(S.driveLevel), za], [m(S.driveLevel), zb], [m(S.driveStart), zb]],
    { x: m(S.driveStart), z: za, y: LEVEL.sidewalk, gx: slope }, 'carriage drive');
  kit.walk.addRectFloor(m(S.driveLevel), za, m(S.courtEnd), zb, LEVEL.waitingRoom, 'carriage drive');
}

// The bridge from the portico over the court to the waiting room's doorway:
// a deck three steps above the street, its parapets balustrades, and three
// steps down at the doorway to the raised end's floor (R1 p. 11; P1: 18 ft
// 2 in between its walls).
function buildBridge(kit, s) {
  const bx0 = S.axisX - S.bridgeHalfWidth, bx1 = S.axisX + S.bridgeHalfWidth;
  const wallOut = W.halfLength + 6;                       // the end wall's outer face, ft
  const deck0 = wallOut + 3 * 1.8, deck1 = S.edge - (S.columnRow + 4);
  const zr = (a, b) => [Math.min(m(s * a), m(s * b)), Math.max(m(s * a), m(s * b))];
  const name = 'bridge over the carriage drive';
  // Deck, with its girders' depth below.
  const [d0, d1] = zr(deck0, deck1 + 0.5);
  kit.box('granite', m(bx0), STYLO - m(3), d0, m(bx1), STYLO, d1, { collide: false });
  kit.walk.addRectFloor(m(bx0), d0, m(bx1), d1, STYLO, name);
  // Steps down toward the doorway, and the floor through it.
  for (let k = 0; k < 3; k++) {
    const [a, b] = zr(wallOut + k * 1.8, wallOut + (k + 1) * 1.8);
    kit.box('granite', m(bx0), STYLO - m(3), a, m(bx1), k * STEP, b, { collide: false });
    kit.walk.addRectFloor(m(bx0), a, m(bx1), b, k * STEP, name);
  }
  const [t0, t1] = zr(W.halfLength - 0.5, wallOut);
  kit.walk.addRectFloor(m(W.centerX - 7), t0, m(W.centerX + 7), t1, LEVEL.sidewalk, 'general waiting room, raised end');
  // Balustrades along both edges of the deck, solid parapets beside the
  // steps.
  for (const [x, dd] of [[bx0, [0, 1.1]], [bx1, [-1.1, 0]]]) {
    const Fb = makeFrame({ x, z: 0 }, { x: 1, z: 0 });
    const [b0, b1] = zr(deck0, deck1);
    balustrade(kit, Fb, m(dd[0]), m(dd[1]), b0, b1, STYLO, []);
    const [p0, p1] = zr(wallOut, deck0);
    kit.box('granite', m(x + dd[0]), 0, p0, m(x + dd[1]), STYLO + m(3.75), p1, { collide: false });
    const [z0, z1] = zr(wallOut, deck1);
    kit.walk.addWall(m(x + (dd[0] + dd[1]) / 2), z0, m(x + (dd[0] + dd[1]) / 2), z1, STYLO - 0.3, STYLO + m(3.75), 'bridge balustrade');   // at the deck only: the drive passes beneath
  }
}

// Behind the portico's back row the platform meets the court: a balustrade
// along its inner edge either side of the bridge.
function porticoEdge(kit, F) {
  const back = S.columnRow + 4, half = S.porticoU[2] + 2.9;
  for (const [u0, u1] of [[-half, -S.bridgeHalfWidth], [S.bridgeHalfWidth, half]]) {
    balustrade(kit, F, m(back - 1.1), m(back), m(u0), m(u1), STYLO, []);
    F.wall(kit, back - 0.55, u0, u1, STYLO - 0.3, STYLO + m(3.75), 'portico balustrade');
  }
}
