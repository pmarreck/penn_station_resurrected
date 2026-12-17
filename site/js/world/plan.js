// The station plan: every dimension the model uses, in the original feet and
// inches, tagged with the evidence register entry that supports it
// (docs/evidence.md). Source keys: R1 the 1910 PRR booklet, P1 the 1910
// McKim, Mead & White plans, F&O'B and Gibbs the ASCE Transactions 69 papers.
//
// Axes (feet in this file, meters everywhere else):
//   X  west from the Seventh Avenue facade line (outer face of the colonnade)
//   Z  north from the axis of Thirty-second Street (the building's axis)
//   Y  height above the Seventh Avenue sidewalk, taken as ASCE Elev. 340.00
//      (E11: the 33d St entrance level; the avenue grade itself is unpublished)

export const FT = 0.3048;
export const ft = (feet, inches = 0) => (feet + inches / 12) * FT;

// ASCE elevations are in feet above a datum of 300.00 at mean high water.
export const STREET_ELEVATION = 340.0;
export const fromElevation = (e) => e - STREET_ELEVATION;

// Levels in feet relative to the sidewalk (E06, E11).
export const LEVEL_FT = Object.freeze({
  sidewalk: 0,
  roadway: -0.5,                         // 6 in curb, estimated
  arcade: 3 * 0.17 / 0.3048,            // three steps above the sidewalk, estimated (E12)
  waitingRoom: fromElevation(318.82),    // F&O'B Plate LXI, 31st St section
  concourse: fromElevation(319.01),      // F&O'B Plate LXI
  exitConcourse: fromElevation(308.51),  // F&O'B Plate LXI
  platform: fromElevation(290.8 + 3 + 10 / 12), // rail E. 290.80 (Plate LXVI) + 3 ft 10 in (Gibbs p. 261)
  rail: fromElevation(290.8),
});

export const LEVEL = Object.freeze(Object.fromEntries(Object.entries(LEVEL_FT).map(([k, v]) => [k, v * FT])));

// Building envelope (R1 p. 8: 788 ft 9 in by 430 ft 6 in; F&O'B p. 182: set
// back 19 ft from the Seventh Avenue house line).
export const BUILDING = Object.freeze({
  x1: 788.75,
  halfWidth: 430.5 / 2,
  setback: 19,
  avenueWidth: 100,
  sidewalkWidth: 20,                     // house line to curb, estimated
});

// Seventh Avenue front (R1 p. 10; F&O'B p. 182 for facade heights).
export const FRONT = Object.freeze({
  columnDiameter: 4.5,
  columnHeight: 35,
  // The rhythm used for the end pavilions and the side-street fronts, still
  // to be measured again (the side colonnades measure 12.03 ft, below).
  columnSpacing: 13.33,
  colonnadeHalfLength: 155,              // between the end pavilions, P1
  entablature: 9,                        // Roman Doric, a quarter of the column, estimated
  atticTop: 65,                          // "average height of about 65 ft above the curb"
  pavilionTop: 75,                       // "about 75 ft above the curb at the entrance pavilions"
  clockCenter: 61,                       // R1 p. 10, dial 7 ft
  clockDial: 7,
  // Measured on P1 about the front's own axis (E38). x is from the main
  // portico's front edge, z from the axis, in feet.
  porticoFront: 2.9,                     // the portico's front row of six columns
  columnRow: 11.3,                       // the side colonnades and the portico's back row of four
  porticoColumnZ: [8.9, 23.5, 36.45],    // either side; the back row repeats the first two
  sideColumns: Object.freeze({ first: 61.6, spacing: 12.03, count: 8 }),
  sideStylobate: 6.2,                    // the side colonnades' top step
  pier: Object.freeze([33.5, 53.3]),     // the solid piers flanking the portico
  pierFace: 7.0,
  sideWall: 24,                          // the front wall behind the side colonnades
  depth: 14.5,                           // the vestibule's front wall, behind the portico
  atticHalfWidth: 53.3,                  // the attic over the entrance spans the piers (2016814960)
});

// Vestibule and arcade (R1 p. 10: 225 by 45 ft, shops both sides; F&O'B
// p. 193: a longitudinal vault with lunettes).
export const ARCADE = Object.freeze({
  vestibuleX0: 14.5,                     // FRONT.depth
  vestibuleX1: 57,
  vestibuleHalfWidth: 36,
  x0: 57,
  x1: 282,
  halfWidth: 22.5,
  bay: 25,                               // shop bays, P1
  shopDepth: 24,                         // P1
  springing: 30,                         // estimated (E12)
  crown: 52.5,                           // semicircle over 45 ft, estimated (E12)
});

// Loggia at the head of the grand stairway (R1 p. 13).
export const LOGGIA = Object.freeze({
  x0: 282,
  x1: 330,                               // upper nosing, P1 (E55)
  halfWidth: 48,                         // P1 street plan
  height: 56,                            // estimated (E13)
});

// Grand stairway: R1 39 ft 6 in wide, Gibbs 40 ft; rise from the arcade to
// the waiting-room floor, 21.2 ft at the street datum (E13).
export const GRAND_STAIR = Object.freeze({
  x0: LOGGIA.x1,                         // head
  x1: 376,                               // foot, on the waiting-room floor
  landingX0: 351,
  landingX1: 355,
  halfWidth: 39.5 / 2,
  risers: 40,
});

// General waiting room. F&O'B p. 194: 320 ft by 112 ft 10 in between wall
// column centers, 143 ft floor to highest ceiling point. R1: 314 ft 4 in by
// 108 ft 8 in, 150 ft. Gibbs p. 250: eight Corinthian columns 7 ft in
// diameter and 60 ft high on pedestals; Ionic end colonnades 31 ft high.
export const WAITING_ROOM = Object.freeze({
  centerX: 407.3,                        // P1 street plan
  halfWidth: (108 + 8 / 12) / 2,         // clear (R1)
  halfLength: (314 + 4 / 12) / 2,        // clear (R1)
  wallColumnHalfWidth: (112 + 10 / 12) / 2,
  crown: 143,                            // above the floor
  windowRadius: 33 + 4 / 12,             // R1 p. 12
  columnZ: [-133.5, -47.67, 47.67, 133.5],
  columnInset: 9 + 5 / 12,               // architectural columns from wall-column centers (F&O'B)
  columnDiameter: 7,
  columnHeight: 60,
  pedestal: 10,                          // estimated from F1 (E14)
  entablature: 14,                       // estimated from F1 (E14)
  ionicHeight: 31,
});

// Raised ends of the waiting room (P1 street plan: stairs about 24 ft wide
// and 40 ft long at x 395-419 ft, descending from z ±145 to ±105 ft; F1, E25).
export const WAITING_ROOM_ENDS = Object.freeze({
  platformEdge: 145,
  stairFoot: 105,
  stairX0: 395,
  stairX1: 419,
});

// Passage between the women's and men's sub-waiting rooms (R1 p. 13; Gibbs:
// sub-waiting rooms 56 ft high).
export const PASSAGE = Object.freeze({
  halfWidth: 27,                         // P1
  height: 56,
});

// Concourse: F&O'B pp. 197-201 and Plates LXIX-LXX. Three east-west barrels
// (85 ft 10 in, 95 ft 4 in, 85 ft 10 in) crossed by a 98 ft north-south
// barrel; columns 3 ft square; springing E. 367 ft 3 in, crown E. 417 ft
// 6 3/8 in, column-head line E. 356 ft 5 in; west bays 27 ft 8 in, east bay
// 26 ft 8 in; lower Guastavino roofs 26 ft 6 in wide on three sides.
const EAST_WALL_COLUMN = 528 + 1.5;
const XE = EAST_WALL_COLUMN + 26 + 8 / 12;
const XW = XE + 98;
const floorE = 319.01;
export const CONCOURSE = Object.freeze({
  eastWallFace: 528,
  screenDepth: 4,
  eastCornice: 59,                      // top above the sub-rooms, raised at the passage (E42)
  atticTop: 74,                         // center pavilion cornice, from the fitted views
  atticHalf: 28,
  eastWallColumn: EAST_WALL_COLUMN,
  xe: XE,
  xw: XW,
  endWallX: [XE + 27.5, XW - 27.5],      // intermediate end-wall columns (Plate LXX)
  lowerRoofX: [XW + 27 + 8 / 12, XW + 2 * (27 + 8 / 12)],
  westWall: XW + 2 * (27 + 8 / 12) + 29 + 5 / 12,
  mainZ: [-133.5, -47.67, 47.67, 133.5],
  endZ: 160,
  // Intermediate columns of the west wall (Plate LXIX, Section S-S).
  westWallZ: [-113.83, -67.67, -21.5, 21.5, 67.67, 113.83],
  columnSize: 3,
  headLine: 356 + 5 / 12 - floorE,       // 37.4 ft: small arches spring here
  springing: 367.25 - floorE,            // 48.2 ft
  crown: 417 + 6.375 / 12 - floorE,      // 98.5 ft
  lowerArchRise: 17,                     // small arches, Plate LXX
  lowerRoofTop: 373 + 5.25 / 12 - floorE,
  fTier: 356 + 5 / 12 + 24 + 2 / 12 - floorE, // lateral strut of the glazed end walls
  ribDepthSpringing: 6 + 7 / 12,
  ribDepthCrown: 2,
  monitorWidth: 30,                      // estimated from Plate LXX
  monitorHeight: 6,
  groinDepth: 17,
});

export function concourseBays() {
  // The three east-west barrels between main column lines.
  const z = CONCOURSE.mainZ;
  return [[z[0], z[1]], [z[1], z[2]], [z[2], z[3]]];
}

// Track level. Eleven platforms (R1 p. 17), the central one on the building's
// axis, on a 51 ft pitch: the platform stairs on Gibbs Figs. 2 and 3 (full-
// resolution scans) are 113.7 and 115.2 px apart, and the drawings' north-
// south scale is 2.22 px/ft, from the general waiting room's clear length of
// 314 ft 4 in (R1 p. 12) between its end walls on Fig. 2. The outer platforms
// lie under 31st and 33rd Streets. Platform edge 5 ft 3 in from track center
// (Gibbs p. 261); the width assumes 13 ft between the two tracks between
// platforms (E15).
export const TRACKS = Object.freeze({
  pitch: 51,
  count: 11,
  platformWidth: 27.5,                   // 51 - 2 x 5.25 - 13, estimated (E15)
  edgeToTrack: 5.25,
  x0: 250,
  x1: 900,
});

export function platformCentersZ() {
  const n = TRACKS.count;
  return Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * TRACKS.pitch);
}

// The outgoing platform stairs (E16): two to each platform, each centered on
// it with its gate, for Gibbs counts forty-four train indicators, two at each
// gate (p. 266), and there are eleven platforms. Fig. 2 (full-resolution
// scan) draws both rows: along the concourse's east side, stairs descending
// east under the floor through narrow openings 24 ft long (8 ft 5 in wide; the
// gates F3 shows before the east wall), and on a railing line just west of the west column row,
// stairs descending west into the west bays, which are open to the tracks
// under their low vaults (WEST_OPENING; photograph 2016815392).
export const PLATFORM_STAIR = Object.freeze({
  halfWidth: 4.2,
  run: 47,
  landingAt: 0.5,                        // fraction of the run
  landingLength: 6,
  wellLength: 24,                       // the floor's opening where it runs on over a stair (Fig. 2)
  rows: Object.freeze([
    Object.freeze({ name: 'east', top: 558, dir: -1 }),   // the gate's x, and the way the stair descends (-1 east, +1 west)
    Object.freeze({ name: 'west', top: 655, dir: 1 }),
  ]),
});

// The opening in the concourse floor over the tracks, from the west gate line
// to the west wall, between the concourse's outer column rows (Fig. 2;
// photograph 2016815392).
export const WEST_OPENING = Object.freeze({
  x0: PLATFORM_STAIR.rows[1].top,
  x1: CONCOURSE.westWall,
  halfWidth: CONCOURSE.mainZ[3],
});

// The approach from Eighth Avenue (Gibbs Fig. 2, full-resolution scan; E41),
// x in ft. West of the gate line the central bay is floored, a causeway
// between the bays open to the tracks, with the central platform's stair
// running on beneath it through a well. At the west wall two side flights
// rise west from the causeway to a landing, and a flight the bay's width
// rises on to an upper landing at three doorways; beyond them a hall at
// street level leads to the Eighth Avenue entrance. The hall's height is
// estimated.
export const WEST_APPROACH = Object.freeze({
  halfWidth: 24,                         // the causeway, between its railings
  sideFlights: [686.7, 712.1],
  sideFlightZ: [10, 23.7],               // |z| of each side flight
  topFlight: [718.3, 728.4],             // the landing lies between the flights
  doors: Object.freeze([[-23, -11.5], [-9.5, 9.5], [11.5, 23]]),   // z, through the west wall
  doorHeight: 12,
  hallFloor: 0.51,                       // m: the entrance portico's floor (eighth.js)
  hallHeight: 26,
});

// The exit concourse (E36): a bridge 60 ft wide across the tracks under the
// main concourse, for arriving passengers. Its place is Gibbs Fig. 3 (plan at
// exit concourse level, p. 244) registered to Fig. 2 by the two drawings'
// frames, which are at one scale 52 scan rows apart: x 574.6 to 635.8 ft. On
// each platform's center line a stair about 8 ft wide rises to it from
// either side and an elevator stands between them in the concourse (Fig. 3;
// R1 p. 15 "two stairways and one elevator from each platform"; Gibbs p. 242
// "stairways at either side from each platform").
export const EXIT_CONCOURSE = Object.freeze({
  x0: 575,
  x1: 635,
  stairRun: 22,                          // ft; drawn about 24
  stairHalfWidth: 4.2,                   // drawn about 8 ft 4 in wide
  elevator: Object.freeze({ x0: 599.5, x1: 610, halfWidth: 3.8 }),
});

// The platforms (their centers, ft) whose stairs in a row rise into the
// concourse: within the concourse's ends for the east row, within the west
// opening for the west row. The track level and the concourse both use it.
export function stairPlatforms(row) {
  const limit = row.name === 'west' ? WEST_OPENING.halfWidth : CONCOURSE.endZ;
  return platformCentersZ().filter((z) => Math.abs(z) < limit - 10);
}

export const m = (feet) => feet * FT;

// The 31st and 33rd Street fronts (R1 pp. 10-11): "The walls of the
// exterior of the carriage drives are of pilaster treatment for a distance
// of some 279 feet. The central features ... for a distance of about 230
// feet are formed by a colonnade opening into the carriage driveways below.
// Over the central porticos of these colonnades are ornamental clocks and
// eagles ... From the opening in the center, bridges for the use of foot
// passengers entering from the street level lead directly over the carriage
// driveways to the general waiting room." Measured on P1 (E39): a portico
// like the main entrance's, six columns across projecting 7.7 ft before four
// on the colonnade line, between solid piers, and four columns each side
// 12.4 ft apart. u along the front from the bridge's axis, d inward from the
// portico's edge, in feet; the axis is the waiting room's.
export const SIDE_ENTRANCE = Object.freeze({
  axisX: WAITING_ROOM.centerX,
  edge: BUILDING.halfWidth + 9.5,        // |z| of the portico's top step
  porticoFront: 2.9,
  columnRow: 10.6,
  porticoU: Object.freeze([10.7, 25.85, 39.55]),
  sideColumns: Object.freeze({ first: 70.9, spacing: 12.4, count: 4 }),
  pier: Object.freeze([37.7, 59.3]),
  pierFace: 6.5,
  colonnadeEnd: 115,                     // the colonnade's 230 ft
  atticHalfWidth: 59.3,
  bridgeHalfWidth: 9.1,                  // the bridge, 18 ft 2 in between its walls (P1)
  courtInner: 163.2,                     // |z| of the court's inner wall (P1; the waiting room's end walls)
  driveStart: 70,                        // x where the drive leaves the pavilion
  driveLevel: 314,                       // x where it reaches the waiting room's level (Gibbs Fig. 2: the carriage court beside the room)
  courtEnd: 590,
});

// E49. The upper stair axis is the middle of the end bay. Below, the
// arriving passenger passage crosses under 33rd Street to the private
// street opposite the side portico (R1 p. 16, Gibbs Fig. 3 and p. 262).
export const STREET_STAIRS = Object.freeze({
  axis: (XE + XW) / 2, half: 7, start: 172, end: 192,
});
export const MOVING_STAIR = Object.freeze({
  axis: SIDE_ENTRANCE.axisX, half: 3.5, foot: 298, head: 354,
  streetHalf: 26, streetEnd: 416, passageSouth: 244, passageNorth: 282,
  steps: 48, speed: 0.42, // horizontal m/s
});

// E50. With a uniform 51 ft platform pitch the adjacent stairs would run
// through the bases of the roof columns at ±47.67 ft. Keep the surveyed
// steel grid and shift both departures on each affected island out 5 ft.
// Track, train, elevator and arrivals center lines stay where they were.
export function departureZ(platformZ) {
  return Math.abs(platformZ) === TRACKS.pitch ? platformZ + Math.sign(platformZ)*5 : platformZ;
}

// One footprint for the walking surface, its luminous underside and the
// fixtures fixed to it. Both sides of the slab stop at the same openings.
export const ARRIVALS = Object.freeze({axis:(XE+XW)/2, half:6, top:-133, end:-114});

export function concourseDeck() {
  const [east,west] = PLATFORM_STAIR.rows;
  const edge = CONCOURSE.endZ, end = CONCOURSE.westWall;
  const westEdge = WEST_OPENING.halfWidth, half = WEST_APPROACH.halfWidth;
  const panels = [];
  const add = (x0,z0,x1,z1, name = 'concourse') => panels.push({x0,z0,x1,z1,name});
  function cut(row, limit, name) {
    const other = row.top + row.dir * PLATFORM_STAIR.wellLength;
    const a = Math.min(row.top,other), b = Math.max(row.top,other);
    const w = PLATFORM_STAIR.halfWidth + 0.6;
    let start = -limit;
    for (const z of stairPlatforms(row).map(departureZ)) {
      if (Math.abs(z) >= limit) continue;
      add(a,start,b,z-w,name);
      start = z+w;
    }
    add(a,start,b,limit,name);
    return other;
  }
  const eastEnd = cut(east,edge);
  add(CONCOURSE.eastWallFace,-edge,eastEnd,edge);
  const {axis,half:radius,top,end:foot} = ARRIVALS;
  add(east.top,-edge,west.top,top);
  add(east.top,top,axis-radius,foot);
  add(axis+radius,top,west.top,foot);
  add(east.top,foot,west.top,-foot);
  add(east.top,-foot,axis-radius,-top);
  add(axis+radius,-foot,west.top,-top);
  add(east.top,-top,west.top,edge);
  add(west.top,-edge,end,-westEdge);
  add(west.top,westEdge,end,edge);
  const causeway = 'concourse, west causeway';
  const westEnd = cut(west,half,causeway);
  add(westEnd,-half,end,half,causeway);
  return panels;
}
