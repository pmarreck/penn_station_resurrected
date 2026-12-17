import * as THREE from 'three';
import { installLifts } from './lifts.js';
import { notice } from './notices.js';
import { palisade } from './gate-detail.js';
import { stairRails } from './stair-rails.js';
// The exit concourse (EXIT_CONCOURSE; E36): a bridge across the tracks under
// the main concourse, for arriving passengers only (R1 pp. 16-17; Gibbs
// p. 262; floor E. 308.51, F&O'B Plate LXI). Walkable, with railings along
// both edges over the tracks; on each open platform's center line a stair
// rises to it from either side, 24 risers, and every platform has an
// elevator between its stairs (Gibbs Fig. 3). The ends toward 31st and 33rd
// Streets have closed doors. The north side opens east toward 34th Street.
import { m, LEVEL, MOVING_STAIR as M, EXIT_CONCOURSE as E } from './plan.js';

import { buildMovingStair } from './moving-stair.js';

// centers: the platforms' center lines (ft); open: those with walkable
// stairs; yP: the platforms' level (m).
export function buildExitConcourse(kit, centers, open, yP) {
  const yE = LEVEL.exitConcourse;
  const ex0 = E.x0, ex1 = E.x1;
  const zEnd = Math.abs(centers[0]) + 40;
  // The bridge: a concrete deck on two girders.
  const {x0,x1,halfWidth}=E.elevator;
  const slab=(a,b,c,d)=>{
    kit.box('concrete',m(a),yE-m(1.6),m(b),m(c),yE,m(d),{collide:false});
    kit.walk.addRectFloor(m(a),m(b),m(c),m(d),yE,'exit concourse');
  };
  slab(ex0,-zEnd,x0,zEnd);
  slab(x1,-zEnd,ex1,zEnd);
  let begin=-zEnd;
  for(const z of open) {
    slab(x0,begin,x1,z-halfWidth);
    begin=z+halfWidth;
  }
  slab(x0,begin,x1,zEnd);
  kit.lifts=installLifts(kit,open);
  // The arrival photograph shows black square piers, pale transverse
  // girders and shallow conical shades down the aisle toward 33rd Street.
  for(let z=-87;z<100;z+=17) {
    const top=LEVEL.concourse-m(3),b=m(z);
    kit.box('concrete',m(ex0),top-.15,b-.13,m(ex1),top,b+.13,{collide:false});
    for(const a of [594,615]) {
      kit.box('iron',m(a)-.19,yE,b-.19,m(a)+.19,top-.14,b+.19,{collide:false});
      kit.box('iron',m(a)-.23,yE,b-.23,m(a)+.23,yE+.32,b+.23,{collide:false});
      kit.walk.addBox(m(a)-.23,b-.23,m(a)+.23,b+.23,yE,top,'arrival hall column');
    }
    kit.add('bronze',new THREE.CylinderGeometry(.048,.164,.108,10).translate(m(623),top-.204,b),{shadow:false});
    kit.add('lampGlobe',new THREE.SphereGeometry(.061,8,5).translate(m(623),top-.26,b),{shadow:false});
  }
  for(const z of [-30,23,76]) {
    notice(kit,'33rd  STREET  ↑',619,yE+1.99,z,9,1.26,Math.PI,'black');
    for(const side of [-1,1]) {
      const a=m(619+side*3.9);
      kit.box('iron',a-.014,yE+2.15,m(z)-.015,a+.014,yE+2.42,m(z)+.015,{collide:false});
    }
  }
  for (const [a, b] of [[ex0, ex0 + 1.5], [ex1 - 1.5, ex1]]) kit.box('iron', m(a), yE - m(2.6), m(-zEnd), m(b), yE - m(1.6), m(zEnd), { collide: false });


  // Railings along both edges, open at the head of each stair.
  const H = E.stairHalfWidth;
  const gaps = open.map((zc) => [zc - H - 0.3, zc + H + 0.3]);
  for (const x of [ex0, ex1]) {
    const turn = x === ex0 ? [M.passageSouth, M.passageNorth] : [];
    const cuts = [-zEnd, ...gaps.flat(), ...turn, zEnd];
    for (let i = 0; i + 1 < cuts.length; i += 2) {
      const za = cuts[i], zb = cuts[i + 1];
      if (zb - za < 0.5) continue;
      kit.box('iron', m(x) - 0.04, yE + m(3.4), m(za), m(x) + 0.04, yE + m(3.6), m(zb), { collide: false });
      kit.box('iron', m(x) - 0.03, yE + m(0.4), m(za), m(x) + 0.03, yE + m(0.5), m(zb), { collide: false });
      for (let z = za; z <= zb; z += 6) kit.box('iron', m(x) - 0.04, yE, m(z) - 0.04, m(x) + 0.04, yE + m(3.6), m(z) + 0.04, { collide: false });
      const fence=x+(x===ex0?0.64:-0.64);
      palisade(kit,fence,za,fence,zb,yE);
      kit.walk.addWall(m(x), m(za), m(x), m(zb), yE - 0.5, yE + m(3.6), 'exit concourse railing');
    }
  }
  // The stairs: from the west, rising east; from the east, rising west,
  // beneath the upper flight of the platform's east outgoing stair.
  for (const zc of open) {
    for (const [foot, top] of [[ex1 + E.stairRun, ex1], [ex0 - E.stairRun, ex0]]) {
      kit.stairs('concrete', 'x', m(foot), m(top), yP, yE, m(zc - H), m(zc + H), 24, { name: 'stair to the exit concourse', open: true, nosing: 'iron' });
      stairRails(kit,'x',m(zc-H),m(zc+H),[[m(top),yE],[m(foot),yP]]);
    }
  }
  kit.movingStair = buildMovingStair(kit, zEnd);
  for (const zc of centers) if(!open.includes(zc)) elevator(kit, zc, yP, yE);

  for (const s of [-1, 1]) {
    // Glazed doors at each end, toward the street stairs.
    const zd = s * (zEnd - 0.05), xc = (ex0 + ex1) / 2;
    kit.box('shopInterior', m(xc - 10), yE, Math.min(m(zd), m(zd) + s * 0.1), m(xc + 10), yE + m(11), Math.max(m(zd), m(zd) + s * 0.1), { collide: false });
    for (let xx = xc - 10; xx <= xc + 10; xx += 5) kit.box('bronze', m(xx) - 0.05, yE, m(zd) - 0.08, m(xx) + 0.05, yE + m(11), m(zd) + 0.08, { collide: false });
  }
}

// An elevator from the platform to the exit concourse (Fig. 3; R1 p. 15): an
// open iron cage on corner posts, banded with bars, the shaft dark within.
// Its form is estimated.
function elevator(kit, zc, yP, yE) {
  const { x0, x1, halfWidth: h } = E.elevator;
  const z0 = zc - h, z1 = zc + h;
  const top = yE + m(9);
  kit.walk.addBox(m(x0), m(z0), m(x1), m(z1), yP, top, 'elevator');
  kit.box('tunnelDark', m(x0 + 0.4), yP, m(z0 + 0.4), m(x1 - 0.4), top, m(z1 - 0.4), { collide: false, shadow: false });
  for (const x of [x0, x1]) for (const z of [z0, z1]) kit.box('iron', m(x) - 0.06, yP, m(z) - 0.06, m(x) + 0.06, top, m(z) + 0.06, { collide: false });
  for (let y = yP + 0.6; y < top; y += 0.6) {
    for (const x of [x0, x1]) kit.box('iron', m(x) - 0.03, y - 0.025, m(z0), m(x) + 0.03, y + 0.025, m(z1), { collide: false, shadow: false });
    for (const z of [z0, z1]) kit.box('iron', m(x0), y - 0.025, m(z) - 0.03, m(x1), y + 0.025, m(z) + 0.03, { collide: false, shadow: false });
  }
  kit.box('iron', m(x0) - 0.1, top, m(z0) - 0.1, m(x1) + 0.1, top + 0.15, m(z1) + 0.1, { collide: false });
}
