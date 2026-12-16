// Seventh Avenue and the station's east front: the street, the Roman Doric
// colonnade, the main entrance and the end pavilions (R1 pp. 8-11; P1 street
// plan). Opposite buildings are deliberately plain massing: the block across
// the avenue in 1910 is not yet documented here (E19).
import * as THREE from 'three';
import { m, FRONT, BUILDING, ARCADE, LEVEL } from './plan.js';
import { wallWithOpenings, lathe } from './shapes.js';

const HOUSE_LINE = -BUILDING.setback;                 // ft
const CURB = HOUSE_LINE - BUILDING.sidewalkWidth;
const FAR_CURB = HOUSE_LINE - BUILDING.avenueWidth + BUILDING.sidewalkWidth;
const FAR_HOUSE_LINE = HOUSE_LINE - BUILDING.avenueWidth;
const STREET_Z = 420;                                  // how far up and down the avenue to build

export function buildStreet(kit) {
  const y0 = LEVEL.sidewalk;
  const road = LEVEL.roadway;

  // Station forecourt and sidewalk (granite paving and bluestone flags).
  kit.slab('sidewalk', m(CURB), m(-STREET_Z), m(0), m(STREET_Z), y0, 0.3, { name: 'Seventh Avenue sidewalk' });
  // Curb faces.
  kit.box('granite', m(CURB) - 0.15, road - 0.2, m(-STREET_Z), m(CURB), y0, m(STREET_Z), { collide: false });
  kit.box('granite', m(FAR_CURB), road - 0.2, m(-STREET_Z), m(FAR_CURB) + 0.15, y0, m(STREET_Z), { collide: false });
  // Roadway, walkable: a visitor of 1910 could cross the avenue.
  kit.slab('asphalt', m(FAR_CURB), m(-STREET_Z), m(CURB), m(STREET_Z), road, 0.3, { name: 'Seventh Avenue' });
  // Far sidewalk.
  kit.slab('sidewalk', m(FAR_HOUSE_LINE), m(-STREET_Z), m(FAR_CURB), m(STREET_Z), y0, 0.3, { name: 'east sidewalk' });
  // The ends of the modeled street are closed so nobody walks into the void.
  kit.walk.addWall(m(FAR_HOUSE_LINE), m(-STREET_Z), m(0), m(-STREET_Z), -5, 20, 'street end');
  kit.walk.addWall(m(FAR_HOUSE_LINE), m(STREET_Z), m(0), m(STREET_Z), -5, 20, 'street end');

  buildOppositeBlock(kit);
  buildColonnade(kit);
  buildFrontWall(kit);
  buildPavilions(kit);
  buildStreetLamps(kit);
}

function buildOppositeBlock(kit) {
  // A continuous row of four- to six-story fronts across the avenue,
  // massing only, so the avenue reads as a street at dusk (E19).
  let z = -STREET_Z;
  let i = 0;
  while (z < STREET_Z) {
    const w = 25 + ((i * 37) % 3) * 12.5;
    const stories = 4 + ((i * 7) % 3);
    const h = stories * 13 + 6;
    const x0 = FAR_HOUSE_LINE - 60, x1 = FAR_HOUSE_LINE;
    kit.box(i % 2 ? 'brick' : 'travertineDark', m(x0), 0, m(z), m(x1), m(h), m(Math.min(z + w, STREET_Z)), { collide: false });
    // Cornice.
    kit.box('granite', m(x1), m(h - 2), m(z), m(x1) + 0.5, m(h), m(Math.min(z + w, STREET_Z)), { collide: false });
    // Window reveals as dark insets.
    for (let s = 0; s < stories; s++) {
      for (let wz = z + 4; wz + 4 < z + w; wz += 6.25) {
        kit.box('tunnelDark', m(x1) - 0.08, m(s * 13 + 4), m(wz), m(x1) + 0.02, m(s * 13 + 10), m(wz + 3.2), { collide: false });
      }
    }
    z += w;
    i++;
  }
  kit.walk.addWall(m(FAR_HOUSE_LINE), m(-STREET_Z), m(FAR_HOUSE_LINE), m(STREET_Z), -5, 30, 'buildings across the avenue');
}

// Roman Doric column with a slight entasis, unfluted, on the stylobate.
function doricColumn(kit, xFt, zFt, baseY) {
  const d = m(FRONT.columnDiameter);
  const h = m(FRONT.columnHeight);
  const r = d / 2;
  const prof = [
    [r * 1.18, 0], [r * 1.18, 0.18], [r * 1.08, 0.24], [r * 1.05, 0.34], [r, 0.42],  // base
    [r * 0.995, h * 0.33], [r * 0.93, h * 0.86], [r * 0.9, h - 0.62],                 // shaft with entasis
    [r * 0.96, h - 0.58], [r * 0.96, h - 0.52], [r * 0.9, h - 0.5],                  // necking ring
    [r * 1.12, h - 0.26], [r * 1.18, h - 0.22],                                     // echinus
  ];
  lathe(kit, 'graniteColumn', m(xFt), m(zFt), prof.map(([rr, y]) => [rr, y + baseY]), 32);
  // Abacus.
  const a = r * 1.25;
  kit.box('granite', m(xFt) - a, baseY + h - 0.22, m(zFt) - a, m(xFt) + a, baseY + h, m(zFt) + a, { collide: false });
  kit.walk.addCircle(m(xFt), m(zFt), r * 1.05, baseY, baseY + h, 'Doric column');
}

function buildColonnade(kit) {
  const step = 0.17;
  const stylo = 3 * step;
  // Three granite steps up to the colonnade platform, each walkable.
  for (let s = 0; s < 3; s++) {
    const x0 = -1.5 + s * 1.8;
    kit.box('granite', m(x0), 0, m(-FRONT.colonnadeHalfLength - 2), m(FRONT.depth), (s + 1) * step, m(FRONT.colonnadeHalfLength + 2), { collide: false });
    kit.walk.addRectFloor(m(x0), m(-FRONT.colonnadeHalfLength), m(s === 2 ? FRONT.depth + 0.2 : x0 + 1.8), m(FRONT.colonnadeHalfLength), (s + 1) * step, 'colonnade steps');
  }
  const cx = 3.2;
  // An odd number of intervals keeps a column gap on the building axis.
  let n = Math.round((2 * FRONT.colonnadeHalfLength) / FRONT.columnSpacing);
  if (n % 2 === 0) n += 1;
  const spacing = (2 * FRONT.colonnadeHalfLength) / n;
  for (let i = 0; i <= n; i++) doricColumn(kit, cx, -FRONT.colonnadeHalfLength + i * spacing, stylo);
  const top = stylo + m(FRONT.columnHeight);
  const ent = m(FRONT.entablature);
  const z0 = m(-FRONT.colonnadeHalfLength - 4), z1 = m(FRONT.colonnadeHalfLength + 4);
  // Architrave, frieze, cornice.
  kit.box('granite', m(0.4), top, z0, m(FRONT.depth), top + ent * 0.38, z1, { collide: false });
  kit.box('granite', m(0.6), top + ent * 0.38, z0, m(FRONT.depth), top + ent * 0.78, z1, { collide: false });
  kit.box('granite', m(-0.9), top + ent * 0.78, z0, m(FRONT.depth), top + ent, z1, { collide: false });
  // Triglyphs on the frieze.
  for (let z = -FRONT.colonnadeHalfLength; z <= FRONT.colonnadeHalfLength; z += FRONT.columnSpacing / 2) {
    kit.box('granite', m(0.35), top + ent * 0.4, m(z - 0.9), m(0.6), top + ent * 0.76, m(z + 0.9), { collide: false });
  }
  // Coffered ceiling of the colonnade.
  kit.box('granite', m(0), top - 0.05, z0, m(FRONT.depth), top + 0.2, z1, { collide: false });
  // Attic above, set back slightly, with a raised central block for the clock.
  kit.box('granite', m(1.0), top + ent, z0, m(FRONT.depth + 6), m(FRONT.atticTop), z1, { collide: false });
  kit.box('granite', m(0.5), m(FRONT.atticTop) - 0.6, z0, m(FRONT.depth + 6), m(FRONT.atticTop), z1, { collide: false });
  const ch = m(FRONT.entranceHalfWidth);
  kit.box('granite', m(1.0), m(FRONT.atticTop), -ch, m(FRONT.depth + 6), m(FRONT.pavilionTop), ch, { collide: false });
  // The Seventh Avenue clock: dial 7 ft across (R1 p. 10; Gibbs p. 267 gives
  // 6 ft for the four exterior clocks), center 61 ft above the sidewalk on
  // the axis of 32nd Street, in a granite surround (E28).
  const cr = m(FRONT.clockDial) / 2;
  const disk = new THREE.CylinderGeometry(cr + 0.45, cr + 0.45, 0.5, 40);
  disk.rotateZ(Math.PI / 2);
  disk.translate(m(0.6) - 0.25, m(FRONT.clockCenter), 0);
  kit.add('granite', disk);
  kit.clocks.add({ x: m(0.6) - 0.52, y: m(FRONT.clockCenter), z: 0 }, { x: -1, z: 0 }, cr, { kind: 'time' });
}

function buildFrontWall(kit) {
  // The wall behind the colonnade with the central doorways into the
  // vestibule (three openings, P1) and tall windows elsewhere.
  const t = 3.5;
  const openings = [];
  for (const zc of [-16, 0, 16]) openings.push({ u0: m(zc - 5.5), u1: m(zc + 5.5), y0: 0, y1: m(26), arch: false });
  for (let z = -FRONT.colonnadeHalfLength + FRONT.columnSpacing / 2; z < FRONT.colonnadeHalfLength; z += FRONT.columnSpacing) {
    if (Math.abs(z) < FRONT.entranceHalfWidth + 4) continue;
    openings.push({ u0: m(z - 2.8), u1: m(z + 2.8), y0: m(4), y1: m(24), arch: false });
  }
  wallWithOpenings(kit, 'granite', {
    axis: 'x', at: m(FRONT.depth), u0: m(-FRONT.colonnadeHalfLength - 4), u1: m(FRONT.colonnadeHalfLength + 4),
    y0: 0, y1: m(FRONT.atticTop), thickness: m(t), openings, name: 'Seventh Avenue front wall',
  });
  // Window glazing and dark interiors behind the side windows.
  for (const o of openings) {
    if (o.y0 > 1) kit.box('facadeGlass', m(FRONT.depth + 1.5), o.y0, o.u0, m(FRONT.depth + 1.6), o.y1, o.u1, { collide: false, shadow: false });
  }
  kit.box('shopInterior', m(FRONT.depth + t), 0, m(-FRONT.colonnadeHalfLength), m(FRONT.depth + t + 0.3), m(28), m(-FRONT.entranceHalfWidth), { collide: false });
  kit.box('shopInterior', m(FRONT.depth + t), 0, m(FRONT.entranceHalfWidth), m(FRONT.depth + t + 0.3), m(28), m(FRONT.colonnadeHalfLength), { collide: false });
  // Floor through the doorways into the vestibule.
  kit.walk.addRectFloor(m(FRONT.depth - 0.5), m(-22), m(ARCADE.vestibuleX0 + 4), m(22), LEVEL.arcade, 'main entrance');
}

function buildPavilions(kit) {
  // End pavilions with the carriage entrances at the corners (R1 p. 10-11:
  // drives about 63 ft wide). Granite masses; the drives are not modeled
  // beyond their mouths in this version.
  for (const s of [-1, 1]) {
    const zIn = s * (FRONT.colonnadeHalfLength + 4);
    const zOut = s * BUILDING.halfWidth;
    const za = Math.min(zIn, zOut), zb = Math.max(zIn, zOut);
    kit.box('granite', m(-2), 0, m(za), m(70), m(FRONT.pavilionTop), m(zb), { name: 'pavilion' });
    // Pediment-like cap.
    kit.box('granite', m(-3), m(FRONT.pavilionTop - 3), m(za - 1), m(70), m(FRONT.pavilionTop), m(zb + 1), { collide: false });
    // Dark carriage-drive mouth.
    const mid = (za + zb) / 2;
    kit.box('tunnelDark', m(-2.05), 0, m(mid - 12), m(-1.9), m(30), m(mid + 12), { collide: false });
  }
}

// Street lamps along both curbs of Seventh Avenue: cast-iron posts with a
// glass globe, as in photograph 2016812426 (spacing and form estimated, E29).
export function buildStreetLamps(kit) {
  for (const xc of [CURB + 2, FAR_CURB - 2]) {
    for (let z = -STREET_Z + 30; z < STREET_Z; z += 80) {
      const x = m(xc), zz = m(z);
      kit.cylinder('iron', x, zz, LEVEL.sidewalk, LEVEL.sidewalk + 0.5, 0.22, 0.2, { segments: 12, name: 'lamp post' });
      kit.cylinder('iron', x, zz, LEVEL.sidewalk + 0.5, LEVEL.sidewalk + 3.9, 0.09, 0.06, { segments: 10, collide: false });
      const g = new THREE.SphereGeometry(0.26, 16, 12);
      g.translate(x, LEVEL.sidewalk + 4.2, zz);
      kit.add('lampGlobe', g, { shadow: false });
      kit.lamps = kit.lamps || [];
      kit.lamps.push({ x, y: LEVEL.sidewalk + 4.2, z: zz, street: true });
    }
  }
}
