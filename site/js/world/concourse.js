// The concourse: floor of vault lights, the granite court walls, the glass
// vaults, the glazed end walls, the lower Guastavino-roofed bands and the
// stairs down to the platforms with their gates and train indicators.
// Sources: R1 p. 15; F&O'B pp. 197-201, Plates LXIX-LXX; Gibbs Fig. 2; F2,
// F3. The steel is in concourse-steel.js.
import * as THREE from 'three';
import { m, CONCOURSE as C, LEVEL, PLATFORM_STAIR as PS, WEST_OPENING as WO, WEST_APPROACH as A, TRACKS, stairPlatforms } from './plan.js';
import { heightVault, wallWithOpenings } from './shapes.js';
import * as G from './concourse-geometry.js';
import { buildConcourseSteel } from './concourse-steel.js';
import { lampStandard } from './waitingroom.js';
import { columnRing, ringChandelier, pipeRail } from './fixtures.js';
import { eastScreen, letteredBand } from './east-screen.js';
import { buildApproach } from './approach.js';

export function buildConcourse(kit, quality) {
  const y = LEVEL.concourse;
  const yf = (h) => y + m(h);
  const x0 = C.eastWallFace, x1 = C.westWall, ze = C.endZ;

  // ---- Floor, with the stairs' openings (Gibbs Fig. 2; E16) ---------------
  // Along the east side, a narrow opening for each east-row stair, 24 ft
  // long, the stair descending east beneath the floor; in the west bays the
  // floor opens over the tracks from the west gate line to the west wall,
  // the west-row stairs descending into it (WEST_OPENING).
  const [EAST, WEST] = PS.rows;
  const eastStairs = stairPlatforms(EAST), westStairs = stairPlatforms(WEST);
  const oA = EAST.top + EAST.dir * PS.wellLength, oB = EAST.top;   // east openings' x range (ft)
  kit.slab('vaultFloor', m(x0), m(-ze), m(oA), m(ze), y, 0.5, { name: 'concourse' });
  kit.slab('vaultFloor', m(oB), m(-ze), m(WO.x0), m(ze), y, 0.5, { name: 'concourse' });
  let zPrev = -ze;
  for (const zc of eastStairs) {
    kit.slab('vaultFloor', m(oA), m(zPrev), m(oB), m(zc - PS.halfWidth - 0.6), y, 0.5, { name: 'concourse' });
    zPrev = zc + PS.halfWidth + 0.6;
  }
  kit.slab('vaultFloor', m(oA), m(zPrev), m(oB), m(ze), y, 0.5, { name: 'concourse' });
  for (const s of [-1, 1]) {
    const [a, b] = [s * WO.halfWidth, s * ze].sort((p, q) => p - q);
    kit.slab('vaultFloor', m(WO.x0), m(a), m(x1), m(b), y, 0.5, { name: 'concourse' });
  }
  // The causeway down the central bay (WEST_APPROACH), with the well of the
  // central platform's west stair, which runs on beneath it.
  const covered = westStairs.filter((z) => Math.abs(z) < A.halfWidth);
  const wellEnd = WEST.top + WEST.dir * PS.wellLength;
  let zw = -A.halfWidth;
  for (const zc of covered) {
    const [w0, w1] = [zc - PS.halfWidth - 0.6, zc + PS.halfWidth + 0.6];
    kit.slab('vaultFloor', m(WO.x0), m(zw), m(x1), m(w0), y, 0.5, { name: 'concourse, west causeway' });
    kit.slab('vaultFloor', m(wellEnd), m(w0), m(x1), m(w1), y, 0.5, { name: 'concourse, west causeway' });
    zw = w1;
  }
  kit.slab('vaultFloor', m(WO.x0), m(zw), m(x1), m(A.halfWidth), y, 0.5, { name: 'concourse, west causeway' });

  // ---- Court walls -----------------------------------------------------
  eastScreen(kit);

  // End walls (north and south): granite, closing the lower-roofed bands.
  // F2 shows the north end: two flights of steps between stone parapets
  // rise 10 ft to a landing and glazed doors under an arch, toward the
  // street entrance (Gibbs Fig. 2); arched windows over rectangular ones on
  // either side; a doorway marked CARRIAGES AND TAXICABS to the east; a
  // broad low opening to the west. The south end is assumed to mirror it
  // (E33).
  const SC = (C.endWallX[0] + C.endWallX[1]) / 2;      // ft, the middle bay
  const RISE = 10, LAND = 4, RUN = 16.4;
  // Photograph 2016815389 shows the cab doorway beside the lattice column,
  // under a large mullioned window and an arched one in the vault's lunette.
  const CAB = [560, 580];
  const WINDOWS = [{ u: SC - 35, rect: [15, 27], arch: [30, 42] }, { u: SC + 35, rect: [5, 13], arch: [17, 33] }];
  for (const s of [-1, 1]) {
    const at = s > 0 ? m(ze) : m(-ze - 4);
    const zs = (v) => m(s * v);
    const span = (a, b) => [Math.min(zs(a), zs(b)), Math.max(zs(a), zs(b))];
    wallWithOpenings(kit, 'granite', {
      axis: 'z', at, u0: m(x0 - 4), u1: m(x1 + 4), y0: y, y1: yf(C.lowerRoofTop + 4), thickness: m(4),
      openings: [
        { u0: m(SC - 8), u1: m(SC + 8), y0: yf(RISE), y1: yf(RISE + 24), arch: true },
        ...WINDOWS.flatMap((w) => [
          { u0: m(w.u - 5), u1: m(w.u + 5), y0: yf(w.arch[0]), y1: yf(w.arch[1]), arch: true },
          { u0: m(w.u - 5), u1: m(w.u + 5), y0: yf(w.rect[0]), y1: yf(w.rect[1]), arch: false },
        ]),
        { u0: m(CAB[0]), u1: m(CAB[1]), y0: y, y1: yf(10), arch: false },
        { u0: m(662), u1: m(690), y0: y, y1: yf(10), arch: false },
      ],
      name: 'concourse end wall',
    });
    // What lies beyond the openings, closed in this version: the stair
    // vestibule behind glazed doors, the cab stand and the west passage.
    const [d0, d1] = span(ze + 4, ze + 12);
    kit.box('travertine', m(SC - 8), yf(RISE), d0, m(SC + 8), yf(RISE + 24), d1, { name: 'street stair vestibule' });
    // The cab stand opens onto the carriage drive beside it (sides.js), at
    // the waiting room's level, as Gibbs describes ("Motor cabs will also be
    // stationed on this level", R1 p. 15).
    const [c0, c1] = span(ze - 1, ze + 5);
    kit.walk.addRectFloor(m(CAB[0]), c0, m(CAB[1]), c1, LEVEL.waitingRoom, 'concourse, cab stand');
    kit.box('tunnelDark', m(662), y, d0, m(690), yf(10), d1, { name: 'west passage' });
    // Window glass and a mullion, set within the wall's thickness.
    const [w0, w1] = span(ze + 1.5, ze + 1.6), [i0, i1] = span(ze + 1.3, ze + 1.5);
    for (const w of WINDOWS) {
      kit.box('facadeGlass', m(w.u - 5), yf(w.rect[0]), w0, m(w.u + 5), yf(w.arch[1]), w1, { collide: false, shadow: false });
      kit.box('iron', m(w.u) - 0.05, yf(w.rect[0]), i0, m(w.u) + 0.05, yf(w.arch[1]), i1, { collide: false });
      for (const h of [(w.rect[0] * 2 + w.rect[1]) / 3, (w.rect[0] + w.rect[1] * 2) / 3]) kit.box('iron', m(w.u - 5), yf(h) - 0.05, i0, m(w.u + 5), yf(h) + 0.05, i1, { collide: false });
    }
    // Glazed doors at the landing: bronze frames, four leaves and a fanlight.
    const [g0, g1] = span(ze + 1.4, ze + 1.55);
    kit.box('windowGlass', m(SC - 8), yf(RISE), g0, m(SC + 8), yf(RISE + 24), g1, { collide: false, shadow: false });
    for (const u of [-6, -2, 2, 6]) kit.box('bronze', m(SC + u) - 0.05, yf(RISE), g0 - 0.06, m(SC + u) + 0.05, yf(RISE + 10), g1 + 0.06, { collide: false });
    kit.box('bronze', m(SC - 8), yf(RISE + 10) - 0.06, g0 - 0.06, m(SC + 8), yf(RISE + 10) + 0.06, g1 + 0.06, { collide: false });
    // The two flights and the landing (stone treads; sides as parapets).
    const [l0, l1] = span(ze - LAND, ze);
    kit.slab('travertine', m(SC - 14), l0, m(SC + 14), l1, yf(RISE), m(RISE), { name: 'concourse, landing toward the street', walk: true });
    for (const [c0, c1] of [[SC - 14, SC - 2], [SC + 2, SC + 14]]) {
      kit.stairs('travertine', 'z', zs(ze - LAND - RUN), zs(ze - LAND), y, yf(RISE), m(c0), m(c1), 17, { name: 'concourse, steps toward the street', sideKey: 'granite' });
    }
    // The pier between the flights, and its lamp.
    const [p0, p1] = span(ze - LAND - RUN, ze - LAND);
    kit.box('granite', m(SC - 2), y, p0, m(SC + 2), yf(RISE + 3.5), p1, { name: 'stair pier' });
    // Lettering over the cab-stand doorway on the north side (F2).
    if (s > 0) {
      const sign = letteredBand('CARRIAGES AND TAXICABS', 1024, 96);
      const sg = new THREE.PlaneGeometry(m(18), m(1.5));
      sg.rotateY(Math.PI);
      sg.translate(m((CAB[0] + CAB[1]) / 2), yf(11.2), m(ze) - 0.01);
      kit.object(new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ map: sign, transparent: true, roughness: 0.8 })));
    }
  }
  // The west wall, with the three doorways at the head of the stair up to
  // the Eighth Avenue entrance (WEST_APPROACH).
  wallWithOpenings(kit, 'granite', {
    axis: 'x', at: m(x1), u0: m(-ze - 4), u1: m(ze + 4), y0: y, y1: yf(C.lowerRoofTop + 4), thickness: m(4),
    openings: A.doors.map(([a, b]) => ({ u0: m(a), u1: m(b), y0: A.hallFloor, y1: A.hallFloor + m(A.doorHeight), arch: false })),
    name: 'concourse west wall',
  });

  // ---- Lower roofs: Guastavino tile vaults on three sides ---------------
  const lowTop = yf(C.lowerRoofTop);
  const tile = 'guastavino';
  for (const s of [-1, 1]) {
    // North and south bands.
    lowVaults(kit, tile, m(x0), m(G.XW / 0.3048), s > 0 ? m(C.mainZ[3]) : m(-ze), s > 0 ? m(ze) : m(C.mainZ[0]), y, lowTop);
  }
  lowVaults(kit, tile, G.XW, m(x1), m(-ze), m(ze), y, lowTop);

  // ---- Glass vaults ---------------------------------------------------------
  const step = quality === 'low' ? 0.9 : 0.5;
  const roofUV = (x, z) => {
    const owner = G.roofOwner(x, z);
    return owner === 'cross' ? [z / 0.55, x / 2] : [x / 0.55, z / 2];
  };
  heightVault(kit, 'roofGlass', {
    x0: G.XWALL, x1: G.XW, z0: G.MAIN_Z[0], z1: G.MAIN_Z[3], step,
    height: (x, z) => G.roofHeight(x, z),
    uv: roofUV, shadow: false,
  });
  sheathing(kit);

  // ---- Glazed walls between the lower roofs and the glass vaults --------
  // Along the north and south column lines, and the west column line, from
  // the top of the lower roof up to the vault: these include the great
  // glazed tympana at the ends of the cross barrel (Plate LXX, Section MM)
  // and of the east-west barrels (Plate LXIX, Section S-S).
  // Below the strut, a frieze of pale panels braced with X diagonals runs
  // above the small arches (F2 shows it on the north side); the glazing
  // starts at the strut.
  const lines = [
    ...[G.MAIN_Z[0], G.MAIN_Z[3]].map((zLine) => (t) => ({ x: G.XWALL + (G.XW - G.XWALL) * t, z: zLine })),
    (t) => ({ x: G.XW, z: G.MAIN_Z[0] + (G.MAIN_Z[3] - G.MAIN_Z[0]) * t }),
  ];
  for (const along of lines) {
    xFrieze(kit, along, lowTop, yf(C.fTier) - m(2.5));
    glazedCurtain(kit, along, yf(C.fTier) - m(2.5), yf(C.fTier));
  }

  // Above the sub-waiting rooms the east face opens to the light too.
  for (const b of G.BARRELS) {
    const limits = b.zc === 0 ? [b.z0, -m(C.atticHalf), m(C.atticHalf), b.z1] : [b.z0, b.z1];
    for (let j = 1; j < limits.length; j++) {
      const sill = yf(j === 2 ? C.atticTop : C.eastCornice);
      glazedCurtain(kit, t => ({ x: G.XWALL, z: limits[j - 1] + (limits[j] - limits[j - 1]) * t }), sill, sill);
    }
  }

  // ---- Platform stairs, gates and indicators ----------------------------
  for (const zc of eastStairs) stairOpening(kit, zc, y, EAST);
  for (const zc of covered) stairOpening(kit, zc, y, WEST);
  gateLine(kit, westStairs.filter((z) => !covered.includes(z)), y, x1);
  buildApproach(kit, y, x1);

  // Lamp standards near the east wall (F2 shows several).
  for (const zc of [-75, -36, 36, 75]) lampStandard(kit, m(x0 + 40), m(zc), y);
  // Lighting (Gibbs p. 269): rings of Nernst lamps around the columns and
  // ring chandeliers for the central spaces, both seen in F3 (E29).
  for (const x of [G.XE, G.XW]) for (const z of G.MAIN_Z) columnRing(kit, x, z, y + m(20), m(1.5));
  for (const x of [(G.XWALL + G.XE) / 2, G.XC]) {
    for (let i = 0; i < 3; i++) {
      const z = (G.MAIN_Z[i] + G.MAIN_Z[i + 1]) / 2;
      ringChandelier(kit, x, z, y + m(22), (G.roofHeight(x, z) ?? y + m(60)) - 0.4);
    }
  }

  buildConcourseSteel(kit, quality);
}

function lowVaults(kit, key, x0, x1, z0, z1, y, top) {
  // Shallow Guastavino domes: a gently curved tile ceiling per bay.
  const midX = (x0 + x1) / 2, midZ = (z0 + z1) / 2;
  const hx = Math.abs(x1 - x0) / 2, hz = Math.abs(z1 - z0) / 2;
  heightVault(kit, key, {
    x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), step: 0.9,
    height: (x, z) => {
      const cell = 8.43;   // 27 ft 8 in bays
      const u = ((x - midX) / cell) % 1, w = ((z - midZ) / cell) % 1;
      const du = Math.abs(u) > 0.5 ? 1 - Math.abs(u) : Math.abs(u);
      const dw = Math.abs(w) > 0.5 ? 1 - Math.abs(w) : Math.abs(w);
      return top - 0.6 - 1.6 * (du * du + dw * dw) - (Math.abs(x - midX) > hx || Math.abs(z - midZ) > hz ? 0 : 0);
    },
    uv: (x, z) => [x / 1.2, z / 1.2],
  });
}

function glazedCurtain(kit, along, yBottom, yStrut) {
  // Continuous transoms terminate at the roof, even where adjoining
  // barrels meet below the transom. The sash is finer than the main posts.
  const a = along(0), b = along(1);
  const length = Math.hypot(b.x - a.x, b.z - a.z);
  const bays = Math.round(length / m(14));
  const n = bays * 12;
  const pts = Array.from({ length: n + 1 }, (_, i) => {
    const p = along(i / n);
    const h = G.roofHeight(p.x, p.z);
    if (h === null || h <= yBottom) throw new Error('Glazing misses concourse vault');
    return { ...p, h };
  });
  const pos = [], uv = [];
  const vertex = (i, y) => {
    pos.push(pts[i].x, y, pts[i].z);
    uv.push(i / n * bays * 6, (y - yBottom) / m(8));
  };
  for (let i = 0; i < n; i++) {
    vertex(i, yBottom); vertex(i + 1, yBottom); vertex(i + 1, pts[i + 1].h);
    vertex(i, yBottom); vertex(i + 1, pts[i + 1].h); vertex(i, pts[i].h);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  kit.add('roofGlass', g, { shadow: false, uv: 'keep' });
  for (let i = 0; i <= n; i += 4) {
    const p = pts[i], r = i % 12 === 0 ? 0.115 : 0.032;
    kit.box('ironLight', p.x - r, yBottom, p.z - r, p.x + r, p.h, p.z + r, { collide: false });
  }
  for (let y = yStrut + m(8); y < LEVEL.concourse + m(C.crown); y += m(8)) {
    let start = null;
    for (const p of pts) {
      if (p.h > y && !start) start = p;
      if (start && (p.h <= y || p === pts[n])) {
        kit.bar('ironLight', { ...start, y }, { ...p, y }, 0.12, 0.085);
        start = null;
      }
    }
  }
}

function stairOpening(kit, zc, y, row) {
  // A stair's well where the floor runs on over the stair: a railing around
  // it, with the gate at the stair's top on the concourse side and two tall
  // train indicators beside the gate (F3; E22). The east row's wells lie
  // under the main concourse; the central platform's west stair's, in the
  // west causeway.
  const z0 = m(zc - PS.halfWidth - 0.6), z1 = m(zc + PS.halfWidth + 0.6);
  const rail = 1.07;
  const end = row.top + row.dir * PS.wellLength;
  const xa = m(Math.min(row.top, end)), xb = m(Math.max(row.top, end));
  const xg = m(row.top), xe = m(end);
  for (const zz of [z0, z1]) {
    kit.box('iron', xa, y + rail - 0.05, zz - 0.04, xb, y + rail + 0.03, zz + 0.04, { collide: false });
    for (let x = xa; x <= xb; x += 0.15) kit.box('iron', x - 0.012, y, zz - 0.012, x + 0.012, y + rail, zz + 0.012, { collide: false });
    kit.walk.addWall(xa, zz, xb, zz, y - 0.5, y + rail, 'stair railing');
  }
  kit.box('iron', xe - 0.05, y, z0, xe + 0.05, y + rail, z1, { collide: false });
  kit.walk.addWall(xe, z0, xe, z1, y - 0.5, y + rail, 'stair railing');
  // Gate posts and the open gate leaves.
  for (const zz of [z0, z1]) {
    kit.box('iron', xg - 0.08, y, zz - 0.08, xg + 0.08, y + 1.6, zz + 0.08, { collide: false });
  }
  // Train indicators (Gibbs p. 266; F3; R1 caption "Train Gates and
  // Indicators"): cast-iron columns 16 ft high, two at each gate, a
  // four-sided numeral head at the top showing the departure time and a
  // four-sided card box for the destination below it (E22, E28).
  for (const zz of [z0 - 0.9, z1 + 0.9]) {
    const px = xg - row.dir * 0.6;
    kit.box('iron', px - 0.32, y, zz - 0.32, px + 0.32, y + 0.5, zz + 0.32, { name: 'indicator post' });
    kit.cylinder('iron', px, zz, y + 0.5, y + 3.35, 0.14, 0.11, { segments: 12, collide: false });
    kit.cylinder('iron', px, zz, y + 3.95, y + 4.3, 0.1, 0.1, { segments: 10, collide: false });
    kit.box('iron', px - 0.42, y + 4.85, zz - 0.42, px + 0.42, y + 4.95, zz + 0.42, { collide: false });
    kit.cylinder('iron', px, zz, y + 4.95, y + m(16), 0.08, 0.02, { segments: 8, collide: false });
    kit.indicators.add(px, y, zz, Math.round(zc / TRACKS.pitch) + (TRACKS.count - 1) / 2);
  }
}

function gateLine(kit, stairs, y, x1) {
  // The opening's railings and the gates (Gibbs Fig. 2; F3, whose camera
  // stands beside a pipe railing): a pipe railing along the opening's east
  // edge, the gate line, broken at the head of each stair by a gate between
  // two posts with two tall train indicators beside it on the concourse
  // side; and pipe railings along the opening's ends.
  const G = WO.x0, H = WO.halfWidth;
  const gates = stairs.map((zc) => [zc - PS.halfWidth - 0.6, zc + PS.halfWidth + 0.6]);
  // The railing also stops at the causeway, which is floor (WEST_APPROACH).
  const gaps = [...gates, [-A.halfWidth, A.halfWidth]].sort((p, q) => p[0] - q[0]);
  const runs = [];
  let z = -H;
  for (const [a, b] of gaps) {
    runs.push([G, z, G, a]);
    z = b;
  }
  runs.push([G, z, G, H]);
  for (const s of [-1, 1]) runs.push([G, s * H, x1, s * H]);
  for (const r of runs) pipeRail(kit, ...r, y);
  stairs.forEach((zc, i) => {
    const [z0, z1] = gates[i];
    // Gate posts; the leaves stand open.
    for (const zz of [z0, z1]) kit.box('iron', m(G) - 0.08, y, m(zz) - 0.08, m(G) + 0.08, y + 1.6, m(zz) + 0.08, { collide: false });
    // Train indicators (Gibbs p. 266; F3; R1 caption "Train Gates and
    // Indicators"): cast-iron columns 16 ft high, two at each gate, a
    // four-sided numeral head at the top showing the departure time and a
    // four-sided card box for the destination below it (E22, E28).
    for (const zz of [m(z0) - 0.9, m(z1) + 0.9]) {
      const px = m(G) - 0.6;
      kit.box('iron', px - 0.32, y, zz - 0.32, px + 0.32, y + 0.5, zz + 0.32, { name: 'indicator post' });
      kit.cylinder('iron', px, zz, y + 0.5, y + 3.35, 0.14, 0.11, { segments: 12, collide: false });
      kit.cylinder('iron', px, zz, y + 3.95, y + 4.3, 0.1, 0.1, { segments: 10, collide: false });
      kit.box('iron', px - 0.42, y + 4.85, zz - 0.42, px + 0.42, y + 4.95, zz + 0.42, { collide: false });
      kit.cylinder('iron', px, zz, y + 4.95, y + m(16), 0.08, 0.02, { segments: 8, collide: false });
      kit.indicators.add(px, y, zz, Math.round(zc / TRACKS.pitch) + (TRACKS.count - 1) / 2);
    }
  });
}

// Painted steel sheathing over the main arch trusses and along the groins,
// as ribbons that follow the roof surface just beneath the glass (F2 shows
// these solid bands; widths estimated, E07).
function ribbon(kit, a, b, halfWidth, n = 96) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const l = Math.hypot(dx, dz);
  const nx = -dz / l, nz = dx / l;
  const across = [-1, -0.5, 0, 0.5, 1];
  const rows = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const row = [];
    for (const f of across) {
      const x = a.x + dx * t + nx * f * halfWidth, z = a.z + dz * t + nz * f * halfWidth;
      const h = G.roofHeight(x, z);
      row.push(h === null ? null : [x, h - 0.04, z]);
    }
    rows.push(row);
  }
  const pos = [];
  for (let i = 0; i < n; i++) {
    for (let j = 0; j + 1 < across.length; j++) {
      const p = rows[i][j], q = rows[i][j + 1], r = rows[i + 1][j], s = rows[i + 1][j + 1];
      if (!p || !q || !r || !s) continue;
      pos.push(...p, ...r, ...q, ...q, ...r, ...s);
    }
  }
  if (!pos.length) return;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  kit.add('sheathing', g);
}

function sheathing(kit) {
  const rib = m(2.2);
  for (const x of [G.XWALL, G.XE, G.XW]) ribbon(kit, { x, z: G.MAIN_Z[0] }, { x, z: G.MAIN_Z[3] }, rib);
  for (const z of G.MAIN_Z) ribbon(kit, { x: G.XE, z }, { x: G.XW, z }, rib);
  for (const z of [G.MAIN_Z[1], G.MAIN_Z[2]]) ribbon(kit, { x: G.XWALL, z }, { x: G.XE, z }, G.VALLEY_HALF);
  for (const b of G.BARRELS) {
    ribbon(kit, { x: G.XE, z: b.z0 }, { x: G.XW, z: b.z1 }, G.GROIN_HALF, 120);
    ribbon(kit, { x: G.XE, z: b.z1 }, { x: G.XW, z: b.z0 }, G.GROIN_HALF, 120);
  }
}

// A frieze of pale panels, each braced by an X of iron, between y0 and y1
// along a line given by along(t) for t in 0..1; panels about 13 ft wide.
function xFrieze(kit, along, y0, y1) {
  const a = along(0), b = along(1);
  const len = Math.hypot(b.x - a.x, b.z - a.z);
  const n = Math.max(1, Math.round(len / m(13.5)));
  const ux = (b.x - a.x) / len, uz = (b.z - a.z) / len;
  // The panel surface, set a little behind the iron.
  const back = 0.1;
  const nx = -uz * back, nz = ux * back;
  kit.box('plaster', Math.min(a.x, b.x) + nx - 0.02, y0, Math.min(a.z, b.z) + nz - 0.02, Math.max(a.x, b.x) + nx + 0.02, y1, Math.max(a.z, b.z) + nz + 0.02, { collide: false });
  kit.bar('iron', { x: a.x, y: y0, z: a.z }, { x: b.x, y: y0, z: b.z }, 0.14, 0.14);
  kit.bar('iron', { x: a.x, y: y1, z: a.z }, { x: b.x, y: y1, z: b.z }, 0.14, 0.14);
  for (let i = 0; i < n; i++) {
    const p = along(i / n), q = along((i + 1) / n);
    kit.bar('iron', { x: p.x, y: y0, z: p.z }, { x: p.x, y: y1, z: p.z }, 0.1, 0.1);
    kit.bar('iron', { x: p.x, y: y0, z: p.z }, { x: q.x, y: y1, z: q.z }, 0.07, 0.05);
    kit.bar('iron', { x: p.x, y: y1, z: p.z }, { x: q.x, y: y0, z: q.z }, 0.07, 0.05);
  }
}
