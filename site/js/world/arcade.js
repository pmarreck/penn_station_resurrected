import { grandFlights } from './grand-stair.js';
// Main entrance vestibule, the shopping arcade, the loggia and the grand
// stairway down into the general waiting room. Sources: R1 pp. 10-13;
// F&O'B p. 193 (suspended vaults with lunettes); photographs 2016815387
// (arcade toward the loggia) and 2016811186 (the stair from the waiting room).
import * as THREE from 'three';
import { m, ARCADE, LOGGIA, GRAND_STAIR, LEVEL, FRONT, WAITING_ROOM } from './plan.js';
import { cassattWall } from './cassatt.js';
import { furnishShops } from './shops.js';
import { shoeStand } from './shoeshine.js';
import { heightVault, wallWithOpenings, lathe } from './shapes.js';

const SPRING = ARCADE.springing;      // ft above the arcade floor
const LUNETTE_R = 9.5;                // ft, estimated from 2016815387 (E12)

export function buildArcade(kit) {
  const y = LEVEL.arcade;
  const yf = (ftAbove) => y + m(ftAbove);
  const vx0 = FRONT.depth + 3.5;      // inner face of the front wall

  // ---- Vestibule -------------------------------------------------------
  kit.slab('stoneFloor', m(vx0), m(-ARCADE.vestibuleHalfWidth), m(ARCADE.x0), m(ARCADE.vestibuleHalfWidth), y, 0.3, { name: 'vestibule' });
  const vr = (ARCADE.x0 - vx0) / 2;
  const vc = (ARCADE.x0 + vx0) / 2;
  heightVault(kit, 'coffers', {
    x0: m(vx0), x1: m(ARCADE.x0), z0: m(-ARCADE.vestibuleHalfWidth), z1: m(ARCADE.vestibuleHalfWidth), step: 0.6,
    height: (x, z) => yf(SPRING) + Math.sqrt(Math.max(0, m(vr) ** 2 - (x - m(vc)) ** 2)),
    uv: (x, z, yy) => [Math.asin(Math.max(-1, Math.min(1, (x - m(vc)) / m(vr)))) * m(vr) / 3.05, z / 3.05],
  });
  for (const s of [-1, 1]) {
    // End walls of the vestibule (north and south), with the tympana.
    const zz = s * ARCADE.vestibuleHalfWidth;
    kit.box('travertine', m(vx0), y, m(zz) + (s > 0 ? 0 : -0.9), m(ARCADE.x0), yf(SPRING + vr + 1), m(zz) + (s > 0 ? 0.9 : 0), { name: 'vestibule wall' });
    // Return walls from the vestibule into the arcade.
    kit.box('travertine', m(ARCADE.x0 - 3), y, m(s * ARCADE.halfWidth) + (s > 0 ? 0 : -0), m(ARCADE.x0), yf(SPRING), m(zz), { name: 'vestibule return' });
  }
  kit.box('travertine', m(ARCADE.x0 - 3), yf(SPRING), m(-ARCADE.vestibuleHalfWidth), m(ARCADE.x0), yf(SPRING + vr + 1), m(-ARCADE.halfWidth), { collide: false });
  kit.box('travertine', m(ARCADE.x0 - 3), yf(SPRING), m(ARCADE.halfWidth), m(ARCADE.x0), yf(SPRING + vr + 1), m(ARCADE.vestibuleHalfWidth), { collide: false });
  // Inside face of the front wall above the doors.
  kit.box('travertine', m(vx0), yf(28), m(-ARCADE.vestibuleHalfWidth), m(vx0 + 0.5), yf(SPRING + vr), m(ARCADE.vestibuleHalfWidth), { collide: false });

  // ---- Arcade ------------------------------------------------------------
  const hw = ARCADE.halfWidth;
  arcadeTympanum(kit, m(ARCADE.x0), yf(SPRING), m(hw));
  kit.slab('stoneFloor', m(ARCADE.x0), m(-hw), m(ARCADE.x1), m(hw), y, 0.3, { name: 'arcade' });
  const bays = Math.round((ARCADE.x1 - ARCADE.x0) / ARCADE.bay);
  const bayCenters = Array.from({ length: bays }, (_, i) => ARCADE.x0 + (i + 0.5) * ARCADE.bay);
  furnishShops(kit, bayCenters);
  kit.shine = shoeStand(kit.walk,kit.costumes);
  kit.object(kit.shine.station);
  heightVault(kit, 'coffers', {
    x0: m(ARCADE.x0), x1: m(ARCADE.x1), z0: m(-hw), z1: m(hw), step: 0.5,
    height: (x, z) => {
      const barrel = Math.sqrt(Math.max(0, m(hw) ** 2 - z * z));
      const xf = x / 0.3048;
      const k = Math.floor((xf - ARCADE.x0) / ARCADE.bay);
      const xc = ARCADE.x0 + (Math.max(0, Math.min(bays - 1, k)) + 0.5) * ARCADE.bay;
      const dx = m(xf - xc);
      const lun = Math.abs(dx) < m(LUNETTE_R) ? Math.sqrt(m(LUNETTE_R) ** 2 - dx * dx) : -1;
      return yf(SPRING) + Math.max(barrel, lun);
    },
    uv: (x, z) => [x / 3.05, Math.asin(Math.max(-1, Math.min(1, z / m(hw)))) * m(hw) / 3.05],
  });
  for (const s of [-1, 1]) {
    const zw = s * hw;
    const face = m(zw);
    const t = 0.6;
    // Shop fronts: piers, glazing, transoms, with dark interiors behind.
    for (let i = 0; i <= bays; i++) {
      const xp = ARCADE.x0 + i * ARCADE.bay;
      kit.box('travertine', m(xp - 2), y, face + (s > 0 ? -0.3 : -t + 0.3), m(xp + 2), yf(SPRING), face + (s > 0 ? t - 0.3 : 0.3), { name: 'arcade pier' });
    }
    for (const xc of bayCenters) {
      const a = m(xc - ARCADE.bay / 2 + 2), b = m(xc + ARCADE.bay / 2 - 2);
      const gz = face + s * 0.15;
      for (const [l, r] of [[a,m(xc)-0.94],[m(xc)+0.94,b]]) {
        kit.box('darkWood', l, y, gz - 0.12, r, y + 0.7, gz + 0.12, { collide: false });
      }
      kit.box('shopGlass', a + 0.08, y + 0.7, gz - 0.02, b - 0.08, yf(13), gz + 0.02, { collide: false, shadow: false });
      kit.box('darkWood', a, yf(13), gz - 0.12, b, yf(15), gz + 0.12, { collide: false });                // transom bar
      kit.box('shopGlass', a + 0.08, yf(15), gz - 0.02, b - 0.08, yf(26), gz + 0.02, { collide: false, shadow: false });
      kit.box('darkWood', a, yf(26), gz - 0.12, b, yf(27.5), gz + 0.12, { collide: false });
      for (const mx of [a + (b - a) / 3, a + (2 * (b - a)) / 3]) {
        kit.box('darkWood', mx - 0.05, y + 0.7, gz - 0.1, mx + 0.05, yf(26), gz + 0.1, { collide: false });
      }
      // The shop beyond the glass: a lit room volume.
      kit.box('shopInterior', a, y, face + s * m(ARCADE.shopDepth), b, yf(27.5), face + s * (m(ARCADE.shopDepth) + 0.2), { collide: false });
      kit.box('shopInterior', a, y - 0.12, face, b, y + 0.02, face + s * m(ARCADE.shopDepth), { collide: false });
      kit.box('shopInterior', a, yf(26.5), face, b, yf(27.5), face + s * m(ARCADE.shopDepth), { collide: false });
      for (const xs of [a - 0.15, b]) kit.box('shopInterior', xs, y, face, xs + 0.15, yf(27.5), face + s * m(ARCADE.shopDepth), { collide: false });
      kit.walk.addWall(a, gz, b, gz, y - 1, y + 4, 'shop window');
      // Lunette windows above the cornice (clerestory onto the skylit courts).
      lunetteWindow(kit, s, m(xc), m(zw), yf(SPRING), m(LUNETTE_R));
    }
    // Bracket lamps on the piers, a cluster of globes on a bronze arm
    // (2016815387; form estimated, E29).
    for (let i = 0; i <= bays; i++) {
      const xp = m(ARCADE.x0 + i * ARCADE.bay);
      const zl = face - s * 0.75, yl = yf(15);
      kit.bar('bronze', { x: xp, y: yl, z: face - s * 0.3 }, { x: xp, y: yl, z: zl }, 0.05, 0.05);
      for (const dx of [-0.18, 0.18]) {
        const g = new THREE.SphereGeometry(0.13, 8, 6);
        g.translate(xp + dx, yl - 0.12, zl);
        kit.add('lampGlobe', g, { shadow: false });
      }
      kit.lamps = kit.lamps || [];
      if (i % 2 === 0) kit.lamps.push({ x: xp, y: yl, z: zl, dim: true });
    }
    // Cornice along the arcade.
    kit.box('travertine', m(ARCADE.x0), yf(SPRING - 2.5), face - (s > 0 ? 0.9 : 0), m(ARCADE.x1), yf(SPRING), face + (s > 0 ? 0 : 0.9), { collide: false });
    // Wall above the shops to the cornice, set back, between piers.
    kit.box('travertine', m(ARCADE.x0), yf(27.5), face + (s > 0 ? 0 : -0.4), m(ARCADE.x1), yf(SPRING - 2.5), face + (s > 0 ? 0.4 : 0), { collide: false });
  }

  buildLoggiaAndStair(kit, y, yf);
}

// The vestibule vault runs across the arcade. At their common edge it
// drops to the spring line while the arcade still has its full arch.
// Close that half-disc, bedding the masonry into both shells. The stepped
// archivolt and cornice are conjectural, like the vault section (E12).
function arcadeTympanum(kit, x, spring, radius) {
  const stone = (bottom,top,projection) => kit.box('travertine',
    x-0.46,spring+bottom,-radius,x+projection,spring+top,radius,{collide:false});
  stone(0,radius+0.1,0.04);
  stone(-0.43,-0.22,0.23);
  stone(-0.22,-0.12,0.33);
  stone(-0.12,0,0.45);
  for (const [inset, depth] of [[0.6,0.15],[0.48,0.22],[0.18,0.31]]) {
    const section = new THREE.Shape();
    section.absarc(0,0,radius+0.03,0,Math.PI,false);
    section.absarc(0,0,radius-inset,Math.PI,0,true);
    section.closePath();
    const band = new THREE.ExtrudeGeometry(section,{depth,bevelEnabled:false,curveSegments:24});
    band.rotateY(Math.PI/2);
    band.translate(x,spring,0);
    kit.add('travertine',band);
  }
}

function lunetteWindow(kit, s, xc, zFace, ySpring, r) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, r, 0, Math.PI, false);
  shape.lineTo(r, 0);
  const g = new THREE.ShapeGeometry(shape, 24);
  g.translate(xc, ySpring, zFace);
  kit.add('windowGlass', g, { shadow: false });
  // Seat the glass at the vault edge and lap its rim with a bronze frame.
  const rim = new THREE.RingGeometry(r-0.11,r+0.04,48,1,0,Math.PI);
  if (s>0) rim.rotateY(Math.PI);
  kit.add('bronze',rim.translate(xc,ySpring,zFace-s*0.01));
  const frame = zFace - s * 0.05;
  for (const f of [-0.5, 0, 0.5]) {
    const h = Math.sqrt(r * r - (f * r) ** 2);
    kit.box('bronze', xc + f * r - 0.05, ySpring, frame - 0.05, xc + f * r + 0.05, ySpring + h, frame + 0.05, { collide: false });
  }
  kit.box('bronze', xc - r, ySpring - 0.06, frame - 0.06, xc + r, ySpring + 0.06, frame + 0.06, { collide: false });
}

function ionicColumn(kit, x, z, y0, height, diameter) {
  const r = diameter / 2;
  const h = height;
  const prof = [
    [r * 1.4, 0], [r * 1.4, 0.2], [r * 1.25, 0.3], [r * 1.18, 0.4], [r * 1.25, 0.5], [r * 1.08, 0.62], [r, 0.7],
    [r * 0.98, h * 0.35], [r * 0.86, h - 0.7], [r * 0.95, h - 0.6], [r * 0.95, h - 0.5], [r * 0.9, h - 0.45],
  ];
  lathe(kit, 'travertineColumn', x, z, prof.map(([rr, yy]) => [rr, yy + y0]), 32);
  // Volute capital as a block with scrolls suggested by two cylinders.
  kit.box('travertine', x - r * 1.35, y0 + h - 0.45, z - r * 1.15, x + r * 1.35, y0 + h, z + r * 1.15, { collide: false });
  for (const s of [-1, 1]) {
    const g = new THREE.CylinderGeometry(r * 0.38, r * 0.38, r * 2.2, 16);
    g.rotateX(Math.PI / 2);
    g.translate(x + s * r * 1.15, y0 + h - 0.55, z);
    kit.add('travertine', g);
  }
  kit.walk.addCircle(x, z, r * 1.1, y0, y0 + h, 'Ionic column');
}

function buildLoggiaAndStair(kit, y, yf) {
  const L = LOGGIA;
  // Arcade end: Ionic screen of two columns between piers (2016815387).
  const colH = 27.5, colD = 3.4;
  for (const zc of [-7.5, 7.5]) ionicColumn(kit, m(ARCADE.x1 + 2), m(zc), y, m(colH), m(colD));
  for (const s of [-1, 1]) {
    kit.box('travertine', m(ARCADE.x1 - 1), y, m(s * 15.5) - (s < 0 ? m(7) : 0), m(ARCADE.x1 + 5), yf(colH), m(s * 15.5) + (s > 0 ? m(7) : 0), { name: 'anta' });
  }
  kit.box('travertine', m(ARCADE.x1 - 1), yf(colH), m(-ARCADE.halfWidth), m(ARCADE.x1 + 5), yf(colH + 3.5), m(ARCADE.halfWidth), { collide: false });
  // Tympanum closing the arcade vault above the screen.
  kit.box('travertine', m(ARCADE.x1 - 1), yf(colH + 3.5), m(-ARCADE.halfWidth), m(ARCADE.x1 + 1), yf(L.height), m(ARCADE.halfWidth), { collide: false });

  // Loggia floor and enclosure.
  kit.slab('stoneFloor', m(L.x0), m(-L.halfWidth), m(L.x1), m(L.halfWidth), y, 0.3, { name: 'loggia' });
  kit.box('coffers', m(ARCADE.x1 - 1), yf(L.height), m(-L.halfWidth), m(L.x1), yf(L.height + 1), m(L.halfWidth), { collide: false });
  for (const s of [-1, 1]) {
    // Side walls of the loggia toward the dining room (south) and lunch room
    // (north), with arched openings glazed off in this version (E13).
    const at = s > 0 ? m(L.halfWidth) : m(-L.halfWidth) - m(2.5);
    wallWithOpenings(kit, 'travertine', {
      axis: 'z', at, u0: m(ARCADE.x1 - 1), u1: m(L.x1 + 3), y0: y, y1: yf(L.height),
      thickness: m(2.5), openings: [{ u0: m(L.x0 + 6), u1: m(L.x1 - 6), y0: y, y1: yf(36), arch: true }],
      name: 'loggia wall',
    });
    kit.box('shopInterior', m(L.x0), y, s * m(L.halfWidth + 2.5), m(L.x1), yf(36), s * m(L.halfWidth + 2.8), { collide: false });
    kit.walk.addWall(m(L.x0 + 6), s * m(L.halfWidth + 1.2), m(L.x1 - 6), s * m(L.halfWidth + 1.2), y - 1, y + 3, 'restaurant screen');
    // Connect the arcade's side walls to the loggia walls.
    kit.box('travertine', m(ARCADE.x1 - 1), y, m(s * ARCADE.halfWidth), m(L.x0), yf(L.height), m(s * L.halfWidth), { name: 'loggia return' });
    // West wall of the loggia beside the stair head, with a balustraded
    // opening looking down into the waiting room.
    const z0 = s * (GRAND_STAIR.halfWidth + (s < 0 ? 4.5 : 3)), z1 = s * L.halfWidth;
    kit.box('travertine', m(L.x1), y, m(Math.min(z0, z1)), m(L.x1 + 3), yf(L.height), m(Math.max(z0, z1)), { name: 'loggia west wall' });
  }

  // Grand stairway (R1 p. 13; Gibbs p. 250): two flights with a landing.
  const g = GRAND_STAIR;
  const yTop = y, yBot = LEVEL.waitingRoom;
  const yMid = yTop + (yBot - yTop) / 2;
  const c0 = m(-g.halfWidth), c1 = m(g.halfWidth);
  grandFlights(kit);
  // Solid mass beneath the stair, faced in travertine.
  kit.box('travertineDark', m(g.x0), yBot, c0 - m(3), m(WAITING_ROOM.centerX - WAITING_ROOM.halfWidth), yMid - 0.3, c0, { collide: false });
  kit.box('travertineDark', m(g.x0), yBot, c1, m(WAITING_ROOM.centerX - WAITING_ROOM.halfWidth), yMid - 0.3, c1 + m(3), { collide: false });
  // The south wall has a deep niche overlooking the upper flight.
  cassattWall(kit);
  kit.box('travertine', m(L.x1), yBot, m(g.halfWidth + 0.5), m(WAITING_ROOM.centerX - WAITING_ROOM.halfWidth), yf(L.height), m(g.halfWidth + 3), { name: 'stair hall wall' });
  kit.box('coffers', m(L.x1), yf(L.height), m(-g.halfWidth - 3), m(WAITING_ROOM.centerX - WAITING_ROOM.halfWidth), yf(L.height + 1), m(g.halfWidth + 3), { collide: false });
}
