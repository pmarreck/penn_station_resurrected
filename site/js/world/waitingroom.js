// The general waiting room, the two sub-waiting rooms and the passage to the
// concourse. Sources: R1 p. 12; F&O'B p. 194; Gibbs pp. 249-255; photographs
// F1 (2016811184) and 2016811186. The vault is a coffered barrel penetrated
// by three lunette vaults on each side and one at each end (E03, E04, E14).
import * as THREE from 'three';
import { m, WAITING_ROOM as W, WAITING_ROOM_ENDS as END, PASSAGE, CONCOURSE, LEVEL, GRAND_STAIR } from './plan.js';
import { heightVault, wallWithOpenings, lathe } from './shapes.js';
import { ringChandelier } from './fixtures.js';
import { outside } from './city.js';

export function waitingRoomGeometry() {
  const x0 = W.centerX - W.halfWidth, x1 = W.centerX + W.halfWidth;
  const R = W.halfWidth;
  const spring = W.crown - R;                         // 88.7 ft above the floor
  const bayZ = [(W.columnZ[0] + W.columnZ[1]) / 2, 0, (W.columnZ[2] + W.columnZ[3]) / 2];
  return { x0, x1, R, spring, bayZ };
}

export function buildWaitingRoom(kit) {
  const y = LEVEL.waitingRoom;
  const yf = (h) => y + m(h);
  const { x0, x1, R, spring, bayZ } = waitingRoomGeometry();
  const hl = W.halfLength;
  const r = W.windowRadius;
  const wallT = 6;

  kit.slab('stoneFloor', m(x0), m(-hl), m(x1), m(hl), y, 0.4, { name: 'general waiting room' });

  // ---- Vault -----------------------------------------------------------
  const lunettes = [...bayZ.map((z) => ({ axis: 'x', c: z })), { axis: 'z', c: -hl }, { axis: 'z', c: hl }];
  const vaultY = (x, z) => {
      const xf = x / 0.3048, zf = z / 0.3048;
      const dx = xf - W.centerX;
      let h = Math.sqrt(Math.max(0, R * R - dx * dx));
      for (const l of lunettes) {
        const d = l.axis === 'x' ? zf - l.c : xf - W.centerX;
        if (Math.abs(d) < r) {
          // A lunette vault reaches inward from its wall until it meets the barrel.
          h = Math.max(h, Math.sqrt(r * r - d * d) * (l.axis === 'z' ? 1 : 1));
        }
      }
      return yf(spring + h);
  };
  heightVault(kit, 'coffers', {
    x0: m(x0), x1: m(x1), z0: m(-hl), z1: m(hl), step: 0.55,
    height: vaultY,
    uv: (x, z) => {
      const dx = (x / 0.3048 - W.centerX) / R;
      return [Math.asin(Math.max(-1, Math.min(1, dx))) * m(R) / 3.05, z / 3.05];
    },
  });

  // Transverse bands across the vault over each pair of columns (F1 shows
  // plain bands dividing the coffered barrel into bays; width estimated, E14).
  for (const zc of W.columnZ) {
    let prev = null;
    for (let i = 0; i <= 64; i++) {
      const x = m(x0 + 0.5 + ((x1 - x0 - 1) * i) / 64);
      const p = { x, y: vaultY(x, m(zc)) - 0.3, z: m(zc) };
      if (prev) kit.bar('travertine', prev, p, m(8), 0.7);
      prev = p;
    }
  }

  // ---- Walls -----------------------------------------------------------
  // The side walls stop just above the springing: the lunette windows above
  // belong to the vault and its glass, not to the walls.
  const top = yf(spring + 1);
  // East wall: the great arch over the grand stair and doors either side.
  wallWithOpenings(kit, 'travertine', {
    axis: 'x', at: m(x0 - wallT), u0: m(-hl - wallT), u1: m(hl + wallT), y0: y, y1: top, thickness: m(wallT),
    openings: [
      { u0: m(-GRAND_STAIR.halfWidth - 3), u1: m(GRAND_STAIR.halfWidth + 3), y0: y, y1: yf(W.pedestal + W.columnHeight), arch: true },
      ...[-90.6, 90.6].map((zc) => ({ u0: m(zc - 9), u1: m(zc + 9), y0: y, y1: yf(24), arch: true })),
    ],
    name: 'waiting room east wall',
  });
  // West wall: the passage to the concourse and the sub-waiting rooms.
  wallWithOpenings(kit, 'travertine', {
    axis: 'x', at: m(x1), u0: m(-hl - wallT), u1: m(hl + wallT), y0: y, y1: top, thickness: m(wallT),
    openings: [
      { u0: m(-PASSAGE.halfWidth), u1: m(PASSAGE.halfWidth), y0: y, y1: yf(PASSAGE.height - 2), arch: true },
      { u0: m(-101), u1: m(-61), y0: y, y1: yf(40), arch: true },
      { u0: m(61), u1: m(101), y0: y, y1: yf(40), arch: true },
    ],
    name: 'waiting room west wall',
  });
  // Raised ends (street plan; F1; Gibbs p. 250). At each end a platform at
  // street level carries the Ionic colonnade, reached from the bridges over
  // the carriage drives; a stair 24 ft wide descends 21 ft into the room
  // between balustrades (E25).
  const yTop = LEVEL.sidewalk;
  const edge = END.platformEdge;
  // Beneath each raised end, four passages lead through the end wall at the
  // room's level to the vestibule on the carriage drive, where carriage
  // passengers came in (Gibbs Fig. 2; F1 shows the doorways under the
  // platform). 7 ft wide and 11 ft high, estimated.
  const PASSAGES = [x0 + 18, END.stairX0 - 14, END.stairX1 + 14, x1 - 18];
  for (const s of [-1, 1]) {
    const at = s > 0 ? m(hl) : m(-hl - wallT);
    const endOpenings = [
      ...PASSAGES.map((xc) => ({ u0: m(xc - 3.5), u1: m(xc + 3.5), y0: y, y1: y + m(11), arch: false })),
      { u0: m(W.centerX - r), u1: m(W.centerX + r), y0: yf(spring), y1: yf(spring + r), arch: true },
      { u0: m(W.centerX - 7), u1: m(W.centerX + 7), y0: yTop, y1: yTop + m(27), arch: true },
    ];
    wallWithOpenings(kit, 'travertine', {
      axis: 'z', at, u0: m(x0 - wallT), u1: m(x1 + wallT), y0: y, y1: yf(W.crown + 2), thickness: m(wallT),
      openings: endOpenings, name: 'waiting room end wall',
    });
    // Outside, facing the carriage court and the bridge, the wall is granite
    // like the station's exterior (sides.js).
    wallWithOpenings(kit, 'granite', {
      axis: 'z', at: s > 0 ? m(hl + wallT) : m(-hl - wallT) - 0.06, u0: m(x0 - wallT), u1: m(x1 + wallT), y0: y, y1: yf(W.crown + 2),
      thickness: 0.06, openings: endOpenings, name: 'waiting room end wall, outer face',
    });
    // The arched doorway to the bridge over the carriage drive (F1;
    // sides.js), its doors standing open under a glazed transom, with a
    // lamp on the wall to each side.
    const zFace = s * hl, zIn = s * (hl + 0.8);
    const zLo = (a, b) => Math.min(m(a), m(b)), zHi = (a, b) => Math.max(m(a), m(b));
    kit.box('windowGlass', m(W.centerX - 7), yTop + m(20), zLo(zIn, zIn + s * 0.15), m(W.centerX + 7), yTop + m(27), zHi(zIn, zIn + s * 0.15), { collide: false, shadow: false });
    for (const dx of [-4.7, -2.3, 0, 2.3, 4.7]) kit.box('bronze', m(W.centerX + dx) - 0.05, yTop + m(20), m(zIn) - 0.12, m(W.centerX + dx) + 0.05, yTop + m(27), m(zIn) + 0.12, { collide: false });
    for (const h of [20]) kit.box('bronze', m(W.centerX - 7), yTop + m(h) - 0.07, m(zIn) - 0.12, m(W.centerX + 7), yTop + m(h) + 0.07, m(zIn) + 0.12, { collide: false });
    for (const dx of [-11, 11]) {
      const g = new THREE.SphereGeometry(0.22, 12, 9);
      g.translate(m(W.centerX + dx), yTop + m(17), m(zFace) - s * 0.45);
      kit.add('lampGlobe', g, { shadow: false });
      kit.bar('bronze', { x: m(W.centerX + dx), y: yTop + m(16.3), z: m(zFace) }, { x: m(W.centerX + dx), y: yTop + m(16.6), z: m(zFace) - s * 0.45 }, 0.05, 0.05);
    }
    // One of Guerin's six map panels under the end lunette (Gibbs p. 250;
    // F1). The frame and graticule are shown; the map is not reproduced.
    mapPanel(kit, m(W.centerX), m(zFace) - s * 0.06, s, yTop + m(W.ionicHeight + 9), yf(spring - 3), m(88));
    const zEdge = s * edge, zWall = s * hl;
    const za = Math.min(zEdge, zWall), zb = Math.max(zEdge, zWall);
    // Platform mass and floor, leaving the stair opening.
    const sx0 = END.stairX0, sx1 = END.stairX1;
    for (const [xa, xb] of [[x0, sx0], [sx1, x1]]) {
      // The mass, solid but for the passages through it.
      const doors = PASSAGES.filter((xc) => xc > xa && xc < xb).map((xc) => [xc - 3.5, xc + 3.5]);
      for (const [a, b] of outside(xa, xb, doors)) kit.box('travertine', m(a), y, m(za), m(b), yTop, m(zb), { collide: false });
      // Each passage's floor runs on through the end wall to the drive.
      const [pa, pb] = s > 0 ? [za, hl + wallT + 1] : [-(hl + wallT + 1), zb];
      for (const [a, b] of doors) {
        kit.box('travertine', m(a), y + m(11), m(za), m(b), yTop, m(zb), { collide: false });
        kit.walk.addRectFloor(m(a), m(pa), m(b), m(pb), y, 'general waiting room, passage to the carriage drive');
        for (const xw of [a, b]) kit.walk.addWall(m(xw), m(pa), m(xw), m(pb), y - 0.5, y + m(11), 'passage side');
      }
      kit.walk.addRectFloor(m(xa), m(za), m(xb), m(zb), yTop, 'general waiting room, raised end');
    }
    kit.box('travertine', m(sx0), y, s > 0 ? m(edge) : m(-hl), m(sx1), yTop, s > 0 ? m(hl) : m(-edge), { collide: false });
    kit.walk.addRectFloor(m(sx0), m(za), m(sx1), m(zb), yTop, 'general waiting room, raised end');
    // Face of the platform toward the room, open at the passages.
    for (const [xa, xb] of [[x0, sx0], [sx1, x1]]) {
      const doors = PASSAGES.filter((xc) => xc > xa && xc < xb).map((xc) => [xc - 3.5, xc + 3.5]);
      for (const [a, b] of outside(xa, xb, doors)) kit.walk.addWall(m(a), m(zEdge), m(b), m(zEdge), y - 1, yTop - 0.3, 'platform face');
    }
    // Balustrades along the edge on both sides of the stair (F1 shows turned
    // balusters at the near edge).
    for (const [xa, xb] of [[x0, sx0], [sx1, x1]]) balustrade(kit, m(xa), m(xb), m(zEdge), yTop);
    // The stair itself.
    const zs1 = s * END.stairFoot;
    kit.stairs('travertine', 'z', m(zEdge), m(zs1), yTop, y, m(sx0), m(sx1), 40, { name: 'general waiting room, end stair', sideKey: 'travertine' });
    // Ionic colonnade on the platform, 31 ft high (Gibbs p. 250), eight
    // columns with a wider middle bay before the doorway (spacing from F1).
    const zc = s * (hl - 8);
    for (const dx of [-50.8, -37.8, -24.8, -11.8, 11.8, 24.8, 37.8, 50.8]) ionic(kit, m(W.centerX + dx), m(zc), yTop, m(W.ionicHeight), m(3));
    const ez0 = Math.min(m(zc - s * 2.2), m(s * hl)), ez1 = Math.max(m(zc - s * 2.2), m(s * hl));
    kit.box('travertine', m(x0), yTop + m(W.ionicHeight), ez0, m(x1), yTop + m(W.ionicHeight + 3.5), ez1, { collide: false });
    kit.box('travertine', m(x0), yTop + m(W.ionicHeight + 3.5), ez0 - (s > 0 ? 0.25 : 0), m(x1), yTop + m(W.ionicHeight + 5), ez1 + (s < 0 ? 0.25 : 0), { collide: false });
  }
  // The tympana above the springing at the ends are covered by the end
  // walls (which rise to the crown). Glazing for every lunette:
  for (const zc of bayZ) {
    for (const [xw, s] of [[x0 - wallT / 2, -1], [x1 + wallT / 2, 1]]) lunetteGlass(kit, 'x', m(xw), m(zc), yf(spring), m(r), s);
  }
  for (const s of [-1, 1]) lunetteGlass(kit, 'z', m(s * (hl + wallT / 2)), m(W.centerX), yf(spring), m(r), s);

  // Entablature around the room at the column tops.
  const eTop = W.pedestal + W.columnHeight + W.entablature;
  const eBot = W.pedestal + W.columnHeight;
  for (const s of [-1, 1]) {
    const xw = s < 0 ? x0 : x1;
    kit.box('travertine', m(xw) - (s < 0 ? 0 : 1.2), yf(eBot), m(-hl), m(xw) + (s < 0 ? 1.2 : 0), yf(eTop), m(hl), { collide: false });
    kit.box('travertine', m(xw) - (s < 0 ? 0 : 1.8), yf(eTop - 2.2), m(-hl), m(xw) + (s < 0 ? 1.8 : 0), yf(eTop), m(hl), { collide: false });
  }

  // Corinthian columns on pedestals with projecting entablature blocks.
  for (const zc of W.columnZ) {
    for (const xc of [x0 + W.columnInset - 2.1, x1 - W.columnInset + 2.1]) {
      corinthian(kit, m(xc), m(zc), y);
      const towardWall = xc < W.centerX ? x0 : x1;
      kit.box('travertine', m(Math.min(xc - 5, towardWall)), yf(eBot), m(zc - 5.5), m(Math.max(xc + 5, towardWall)), yf(eTop), m(zc + 5.5), { collide: false });
    }
  }

  // Tall bronze lamp standards (2016811186).
  for (const [xc, zc] of [[x0 + 22, -30], [x0 + 22, 30], [x0 + 22, -62], [x0 + 22, 62], [x1 - 22, -62], [x1 - 22, 62], [x1 - 22, -120], [x1 - 22, 120], [x0 + 22, -120], [x0 + 22, 120]]) {
    lampStandard(kit, m(xc), m(zc), y);
  }

  // Ticket offices along the east wall between the columns (R1 p. 12; F1
  // shows low counters marked TICKETS; size estimated, E26).
  for (const s of [-1, 1]) {
    const za = s * 56, zb = s * 125;
    const z0 = Math.min(za, zb), z1 = Math.max(za, zb);
    kit.box('travertine', m(x0), y, m(z0), m(x0 + 9), yf(11), m(z1), { name: 'ticket office' });
    kit.box('travertine', m(x0), yf(11), m(z0 - 0.5), m(x0 + 9.6), yf(12.2), m(z1 + 0.5), { collide: false });
    for (let zw = z0 + 4; zw < z1 - 4; zw += 7) {
      kit.box('darkWood', m(x0 + 9), yf(3.2), m(zw), m(x0 + 9.08), yf(8.6), m(zw + 3.6), { collide: false });
      kit.box('brass', m(x0 + 9), yf(3.2), m(zw), m(x0 + 9.5), yf(3.45), m(zw + 3.6), { collide: false });
    }
  }

  buildSubRooms(kit, y, yf, x1, wallT);
}

function lunetteGlass(kit, axis, at, c, ySpring, r, s) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, r, 0, Math.PI, false);
  shape.lineTo(r, 0);
  const g = new THREE.ShapeGeometry(shape, 32);
  if (axis === 'x') { g.rotateY(Math.PI / 2); g.translate(at, ySpring, c); }
  else g.translate(c, ySpring, at);
  kit.add('windowGlass', g, { shadow: false });
  // Mullions: four uprights making five lights, a transom, the arch frame.
  const n = 5;
  for (let i = 1; i < n; i++) {
    const u = -r + (2 * r * i) / n;
    const h = Math.sqrt(r * r - u * u);
    if (axis === 'x') kit.box('iron', at - 0.15, ySpring, c + u - 0.12, at + 0.15, ySpring + h, c + u + 0.12, { collide: false });
    else kit.box('iron', c + u - 0.12, ySpring, at - 0.15, c + u + 0.12, ySpring + h, at + 0.15, { collide: false });
  }
  const tr = ySpring + r * 0.45;
  const half = Math.sqrt(r * r - (r * 0.45) ** 2);
  if (axis === 'x') kit.box('iron', at - 0.15, tr - 0.1, c - half, at + 0.15, tr + 0.1, c + half, { collide: false });
  else kit.box('iron', c - half, tr - 0.1, at - 0.15, c + half, tr + 0.1, at + 0.15, { collide: false });
  void s;
}

function corinthian(kit, x, z, y) {
  const ped = m(W.pedestal), d = m(W.columnDiameter), h = m(W.columnHeight);
  const r = d / 2;
  const pw = r * 1.5;
  kit.box('travertine', x - pw, y, z - pw, x + pw, y + ped, z + pw, { name: 'pedestal' });
  kit.box('travertine', x - pw - 0.15, y + ped - 0.5, z - pw - 0.15, x + pw + 0.15, y + ped, z + pw + 0.15, { collide: false });
  kit.box('travertine', x - pw - 0.15, y, z - pw - 0.15, x + pw + 0.15, y + 0.6, z + pw + 0.15, { collide: false });
  const y0 = y + ped;
  const capH = d * 1.15;
  const base = [[r * 1.35, 0], [r * 1.35, 0.25], [r * 1.22, 0.4], [r * 1.15, 0.55], [r * 1.22, 0.7], [r * 1.05, 0.85], [r, 1.0]];
  lathe(kit, 'travertineColumn', x, z, base.map(([rr, yy]) => [rr, yy + y0]), 40);
  // Fluted shaft with entasis (F1 shows fluting), its own wrap-around UVs.
  const shaft = [[r, 1.0], [r * 0.99, (h - capH) * 0.33], [r * 0.85, h - capH - 0.25]];
  lathe(kit, 'travertineFluted', x, z, shaft.map(([rr, yy]) => [rr, yy + y0]), 48, { uv: 'keep' });
  // Necking and the Corinthian bell with acanthus suggested by a flared profile.
  const cap = [[r * 0.85, h - capH - 0.25], [r * 0.92, h - capH - 0.12], [r * 0.86, h - capH],
    [r * 0.9, h - capH * 0.75], [r * 1.05, h - capH * 0.45], [r * 1.2, h - capH * 0.2], [r * 1.25, h - capH * 0.12]];
  lathe(kit, 'travertineColumn', x, z, cap.map(([rr, yy]) => [rr, yy + y0]), 40);
  const ab = r * 1.45;
  kit.box('travertine', x - ab, y0 + h - capH * 0.12, z - ab, x + ab, y0 + h, z + ab, { collide: false });
  // Acanthus leaves: two rings of small blocks around the bell.
  for (let ring = 0; ring < 2; ring++) {
    const yy = y0 + h - capH * (0.78 - ring * 0.3);
    const rr = r * (0.98 + ring * 0.12);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + ring * (Math.PI / 8);
      const g = new THREE.BoxGeometry(0.28, capH * 0.32, 0.5);
      g.rotateY(-a);
      g.translate(x + Math.cos(a) * rr, yy, z + Math.sin(a) * rr);
      kit.add('travertine', g);
    }
  }
}

function ionic(kit, x, z, y, h, d) {
  const r = d / 2;
  const prof = [[r * 1.35, 0], [r * 1.35, 0.2], [r * 1.15, 0.35], [r, 0.5], [r * 0.97, h * 0.35], [r * 0.86, h - 0.5], [r * 0.92, h - 0.4]];
  lathe(kit, 'travertineColumn', x, z, prof.map(([rr, yy]) => [rr, yy + y]), 28);
  kit.box('travertine', x - r * 1.3, y + h - 0.4, z - r * 1.1, x + r * 1.3, y + h, z + r * 1.1, { collide: false });
  kit.walk.addCircle(x, z, r * 1.1, y, y + h, 'Ionic column');
}

export function lampStandard(kit, x, z, y) {
  // Bronze candelabrum on a stone pedestal with a cluster of globes. Height
  // about 17 ft estimated from 2016811186 (E20).
  kit.box('travertine', x - 0.55, y, z - 0.55, x + 0.55, y + 1.3, z + 0.55, { name: 'lamp pedestal' });
  lathe(kit, 'bronze', x, z, [[0.35, 0], [0.32, 0.2], [0.12, 0.5], [0.09, 3.2], [0.14, 3.4], [0.08, 3.6]].map(([rr, yy]) => [rr, yy + y + 1.3]), 16);
  const top = y + 1.3 + 3.6;
  const g = new THREE.SphereGeometry(0.22, 10, 7);
  // A center globe above four on short arms: [dx, dy, dz].
  const globes = [[0, 0.4, 0], [0.45, 0, 0], [-0.45, 0, 0], [0, 0, 0.45], [0, 0, -0.45]];
  for (const [dx, dy, dz] of globes) {
    const gg = g.clone();
    gg.translate(x + dx, top + dy, z + dz);
    kit.add('lampGlobe', gg, { uv: 'world', shadow: false });
    if (dx || dz) kit.bar('bronze', { x, y: top - 0.15, z }, { x: x + dx, y: top - 0.05, z: z + dz }, 0.05, 0.05);
  }
  kit.lamps = kit.lamps || [];
  kit.lamps.push({ x, y: top + 0.2, z });
}

function buildSubRooms(kit, y, yf, x1, wallT) {
  // Women's (south) and men's (north) waiting rooms, 58 by 100 ft, 56 ft
  // high (R1 p. 13; Gibbs p. 252), and the passage between them.
  const rx0 = x1 + wallT, rx1 = CONCOURSE.eastWallFace;
  for (const s of [-1, 1]) {
    const za = s * (PASSAGE.halfWidth + 4), zb = s * 131;
    const z0 = Math.min(za, zb), z1 = Math.max(za, zb);
    kit.slab('stoneFloor', m(x1), m(s < 0 ? z0 : z0 - 4), m(rx1), m(s < 0 ? z1 + 4 : z1), y, 0.3, { name: s < 0 ? "women's waiting room" : "men's waiting room" });
    kit.box('plaster', m(rx0), yf(PASSAGE.height), m(z0), m(rx1), yf(PASSAGE.height + 1), m(z1), { collide: false });
    // Ring chandeliers, as in the public rooms other than the main waiting
    // room (Gibbs p. 269).
    for (const f of [0.3, 0.7]) ringChandelier(kit, m((rx0 + rx1) / 2), m(z0 + (z1 - z0) * f), yf(17), yf(PASSAGE.height), { radius: 1.1, count: 12 });
    // Outer walls.
    kit.box('travertine', m(rx0), y, s < 0 ? m(z0 - 3) : m(z1), m(rx1), yf(PASSAGE.height), s < 0 ? m(z0) : m(z1 + 3), { name: 'sub-room end wall' });
    // The room's west side is the concourse's granite east wall, with its
    // great window and doors (concourse.js).
    // Wall between the room and the passage, with a doorway.
    const zw = s * (PASSAGE.halfWidth);
    wallWithOpenings(kit, 'travertine', {
      axis: 'z', at: s > 0 ? m(zw) : m(zw - 4), u0: m(rx0), u1: m(rx1), y0: y, y1: yf(PASSAGE.height), thickness: m(4),
      openings: [{ u0: m(rx0 + 20), u1: m(rx0 + 32), y0: y, y1: yf(20), arch: true }],
      name: 'passage wall',
    });
    // Benches in rows (the plan shows long benches in both rooms).
    for (let row = 0; row < 4; row++) {
      const zc = s * (45 + row * 21);
      kit.box('darkWood', m(rx0 + 10), y, m(zc - 1.2), m(rx1 - 10), y + m(1.5), m(zc + 1.2), { name: 'bench' });
      kit.box('darkWood', m(rx0 + 10), y + m(1.5), m(zc - 0.2), m(rx1 - 10), y + m(3.2), m(zc + 0.2), { collide: false });
    }
  }
  // The passage to the concourse.
  kit.slab('stoneFloor', m(x1), m(-PASSAGE.halfWidth), m(rx1 + 2), m(PASSAGE.halfWidth), y, 0.3, { name: 'passage to the concourse' });
  kit.box('coffers', m(rx0), yf(PASSAGE.height), m(-PASSAGE.halfWidth), m(rx1 + 2), yf(PASSAGE.height + 1), m(PASSAGE.halfWidth), { collide: false });
}

// A framed panel for one of Jules Guerin's painted maps (Gibbs p. 250: six
// panels below the lunette windows; F1 shows one at the end). Only the
// frame, a muted field and a graticule are drawn: the maps themselves are
// not reproduced, since no legible copy has been found (E25).
function mapPanel(kit, x, z, s, y0, y1, width) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#c9b48c';
  g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = 'rgba(92, 74, 48, 0.55)';
  g.lineWidth = 2;
  // Meridians and parallels of an equirectangular graticule, every 20 degrees.
  for (let lon = 0; lon <= 360; lon += 20) {
    const px = 48 + (lon / 360) * (c.width - 96);
    g.beginPath(); g.moveTo(px, 40); g.lineTo(px, c.height - 40); g.stroke();
  }
  for (let lat = -80; lat <= 80; lat += 20) {
    const py = c.height / 2 - (lat / 90) * (c.height / 2 - 40);
    g.beginPath(); g.moveTo(48, py); g.lineTo(c.width - 48, py); g.stroke();
  }
  g.strokeStyle = 'rgba(70, 54, 34, 0.8)';
  g.lineWidth = 10;
  g.strokeRect(14, 14, c.width - 28, c.height - 28);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const geo = new THREE.PlaneGeometry(width, y1 - y0);
  if (s > 0) geo.rotateY(Math.PI);
  geo.translate(x, (y0 + y1) / 2, z);
  kit.object(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 })));
}
// Stone balustrade: rail, base and turned balusters, 3 ft 6 in high.
function balustrade(kit, xa, xb, z, y) {
  const h = m(3.5);
  kit.box('travertine', xa, y, z - 0.25, xb, y + 0.18, z + 0.25, { collide: false });
  kit.box('travertine', xa, y + h - 0.2, z - 0.3, xb, y + h, z + 0.3, { collide: false });
  for (let x = xa + 0.25; x < xb - 0.1; x += 0.32) {
    lathe(kit, 'travertineColumn', x, z, [[0.07, 0], [0.1, 0.12], [0.06, 0.35], [0.11, 0.6], [0.06, 0.85], [0.08, h - 0.38]].map(([rr, yy]) => [rr, yy + y + 0.18]), 8);
  }
  kit.walk.addWall(xa, z, xb, z, y - 0.5, y + h, 'balustrade');
}
