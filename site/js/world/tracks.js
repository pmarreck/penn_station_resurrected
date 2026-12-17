import { stairRails } from './stair-rails.js';
import * as THREE from 'three';
// Track level: the stairs from the concourse, the high-level platforms, the
// tracks and the columns that carry the building, the exit concourse bridge
// overhead and trains serving the three open platforms. Sources: R1 pp. 16-17;
// Gibbs pp. 252-262 and Fig. 2; photographs F4, F5 (E15, E16, E23).
import { m, LEVEL, MOVING_STAIR as M, TRACKS, PLATFORM_STAIR as PS, departureZ, concourseDeck, platformCentersZ, stairPlatforms, CONCOURSE as C, EXIT_CONCOURSE as EC } from './plan.js';
import { BarSet } from './ironwork.js';
import { Trains } from './trains.js';
import { buildExitConcourse } from './exitconcourse.js';

const v = (x, y, z) => ({ x, y, z });

// Platforms whose stairs and lengths are walkable in this version (E16).
export const WALKABLE_PLATFORMS = [-1, 0, 1];

export function buildTracks(kit, quality) {
  const yP = LEVEL.platform, yR = LEVEL.rail, yC = LEVEL.concourse;
  const centers = platformCentersZ();
  const x0 = 330, x1 = 860;                       // modeled length, ft
  const half = TRACKS.platformWidth / 2;
  const rails = new BarSet(kit.mat('railSteel'), 'rails', { shadow: false, caps: true });
  const ties = new BarSet(kit.mat('sleeper'), 'ties', { shadow: false, caps: true });

  // Ceiling: the underside of the waiting-room floor, and under the
  // concourse the vault-light floor seen from below, steel beams framing
  // glass that glows with daylight (2016815393).
  const ceiling = yC - m(3);
  const zA = m(centers[0] - 40), zB = m(centers[centers.length - 1] + 40);
  const deck = concourseDeck();
  const overhead = (x,z) => x < C.eastWallFace || x >= C.westWall || Math.abs(z) > C.endZ ||
    deck.some(p => x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1);
  for (const [xa,xb] of [[x0,C.eastWallFace],[C.westWall,x1]]) {
    // Recessed concrete ceiling panels over the train berths. Span the
    // outer decks only, clear of the light wells and the stair openings.
    const beam = (a,b,c,d) => kit.box('concrete',m(a),ceiling-m(1.12),m(b),m(c),ceiling,m(d),{collide:false,shadow:false});
    for (let x=xa+7; x<xb; x+=10) beam(x-0.5,-295,x+0.5,295);
    for (const z of centers) for (const offset of [-17,-3,14]) beam(xa,z+offset-0.65,xb,z+offset+0.65);
    kit.box('concrete', m(xa), ceiling, zA, m(xb), ceiling + m(1.5), zB, { collide:false, shadow:false });
  }
  for (const p of deck) {
    // Keep joists inside the very same polygons as the pavement lights.
    for(let z=Math.ceil((p.z0+0.45)/8)*8;z<p.z1-0.45;z+=8){
      kit.box('concrete',m(p.x0),ceiling-0.19,m(z-0.39),m(p.x1),ceiling+0.01,m(z+0.39),{collide:false,shadow:false});
    }
    kit.box('vaultUnderside', m(p.x0), ceiling, m(p.z0), m(p.x1), yC-0.5, m(p.z1), { collide:false, shadow:false });
  }
  for (const [a,b] of [[zA,m(-C.endZ)],[m(C.endZ),zB]]) {
    kit.box('vaultUnderside', m(C.eastWallFace), ceiling, a, m(C.westWall), ceiling+m(1.5), b, { collide:false, shadow:false });
  }
  // Continuous roadbed between the pairs of tracks. Otherwise a strip
  // of sky appears down the middle of the open west bays.
  kit.box('ballast', m(x0), yR-m(1.6), zA, m(x1), yR-m(0.75), zB, { collide:false, shadow:false });
  buildExitConcourse(kit, centers, WALKABLE_PLATFORMS.map((k) => centers[k + (centers.length - 1) / 2]), yP);

  // Ends of the modeled track level fade into dark tunnel mouths.
  for (const xe of [x0, x1]) {
    kit.box('tunnelDark', m(xe) - (xe === x0 ? 0.5 : 0), yR - m(3), m(centers[0] - 40), m(xe) + (xe === x0 ? 0 : 0.5), ceiling, m(centers[centers.length - 1] + 40), { name: 'tunnel mouth' });
  }
  for (const s of [-1, 1]) {
    const zw = s * (Math.abs(centers[0]) + 40);
    const retaining = (xa, xb, top) => kit.box('concrete', m(xa), yR - m(3), m(zw) - (s < 0 ? 0.6 : 0), m(xb), top, m(zw) + (s > 0 ? 0.6 : 0), { name: 'retaining wall' });
    if (s < 0) retaining(x0, x1, ceiling);
    else {
      retaining(x0, M.axis - M.half, ceiling);
      retaining(M.axis - M.half, M.axis + M.half, LEVEL.exitConcourse);
      retaining(M.axis + M.half, x1, ceiling);
    }
  }

  centers.forEach((zc, idx) => {
    const k = idx - (centers.length - 1) / 2;
    // Platform slab, edge 3 ft 10 in above rail (Gibbs p. 261).
    kit.box('platform', m(x0), yR - m(1), m(zc - half), m(x1), yP, m(zc + half), { collide: false });
    kit.box('concrete', m(x0), yP - 0.05, m(zc - half), m(x1), yP, m(zc - half + 0.45), { collide: false }); // edge strip
    kit.box('concrete', m(x0), yP - 0.05, m(zc + half - 0.45), m(x1), yP, m(zc + half), { collide: false });
    if (WALKABLE_PLATFORMS.includes(k)) kit.walk.addRectFloor(m(x0), m(zc - half), m(x1), m(zc + half), yP, `platform ${idx + 1}`);
    // Two tracks per platform, 5 ft 3 in from the edge to the track center.
    for (const s of [-1, 1]) {
      const tz = zc + s * (half + TRACKS.edgeToTrack);
      const gauge = m(4 + 8.5 / 12) / 2;
      for (const g of [-gauge, gauge]) rails.add(v(m(x0), yR - 0.08, m(tz) + g), v(m(x1), yR - 0.08, m(tz) + g), 0.07, 0.15);
      const tieStep = quality === 'low' ? m(4) : m(2);
      for (let x = m(x0); x < m(x1); x += tieStep) ties.add(v(x, yR - m(0.6), m(tz) - 1.3), v(x, yR - m(0.6), m(tz) + 1.3), 0.22, 0.16);
    }
    if(Math.abs(k)<=2) for(const s of [-1,1]) {
      const edge=m(zc+s*half);
      const conductor=edge+s*m(8.5);
      rails.add(v(m(330),yR+0.13,conductor),v(m(860),yR+0.13,conductor),0.14,0.085);
      for(let x=525;x<754;x+=9) {
        rails.add(v(m(x),yR-0.16,conductor),v(m(x),yR+0.1,conductor),0.11,0.13);
        if((x-525)%27===0) kit.box('iron',m(x),yR+0.02,edge,m(x+2.4),yP-0.34,edge+s*0.026,{collide:false,shadow:false});
      }
    }
    const underPassage = x => zc > M.passageSouth && x >= M.axis-13 && x <= EC.x0;
    // Columns along the platform center line carrying the floors above.
    for (let x = 360; x < x1; x += 27.67) {
      if (!overhead(x,zc)) continue;
      if (PS.rows.some((r) => stairPlatforms(r).includes(zc) && Math.abs(x - (r.top + r.dir * PS.run / 2)) < PS.run / 2 + 4)) continue;
      // Nor through the exit concourse's stairs and elevator (Fig. 3).
      if (x > EC.elevator.x0 - 1 && x < EC.elevator.x1 + 1) continue;
      if (WALKABLE_PLATFORMS.includes(k) && (Math.abs(x - (EC.x0 - EC.stairRun / 2)) < EC.stairRun / 2 + 2 || Math.abs(x - (EC.x1 + EC.stairRun / 2)) < EC.stairRun / 2 + 2)) continue;
      // Solid built-up steel columns, riveted plate (2016815393), with a
      // base and a cap under the floor beams.
      const soffit = underPassage(x) ? LEVEL.exitConcourse-m(1.6) : ceiling;
      kit.box('iron', m(x) - 0.22, yP, m(zc) - 0.22, m(x) + 0.22, soffit, m(zc) + 0.22, { collide: false });
      kit.box('iron', m(x) - 0.32, yP, m(zc) - 0.32, m(x) + 0.32, yP + 0.35, m(zc) + 0.32, { collide: false });
      kit.walk.addCircle(m(x), m(zc), m(1.1), yP, soffit, 'platform column');
      kit.box('iron', m(x) - 0.35, soffit - 0.3, m(zc) - 0.35, m(x) + 0.35, soffit, m(zc) + 0.35, { collide: false });
    }
    // Nernst units about 20 ft apart, as high as the ceiling allows (Gibbs
    // p. 269).
    for (let x = 340; x < x1; x += 20) {
      if (underPassage(x) || !overhead(x,zc-0.5) || !overhead(x,zc+0.5)) continue;
      kit.box('iron', m(x)-0.045, ceiling-0.44, m(zc)-0.045, m(x)+0.045, ceiling, m(zc)+0.045, {collide:false, shadow:false});
      kit.lamps = kit.lamps || [];
      const globe = new THREE.SphereGeometry(0.18,quality==='low' ? 6 : 9,quality==='low' ? 4 : 6);
      kit.add('lampGlobe',globe.translate(m(x),ceiling-0.583,m(zc)),{shadow:false});
      if (Math.abs(k) <= 1) kit.lamps.push({ x: m(x), y: ceiling - 0.8, z: m(zc), dim: true, platform: true });
    }
    for (const row of PS.rows) if (stairPlatforms(row).includes(zc)) platformStair(kit, row, departureZ(zc), k, yC, yP, idx + 1);
  });

  kit.trains = new Trains(kit);

  // Tagged so the walk can skip drawing them while the visitor is upstairs.
  for (const set of [rails, ties]) {
    const mesh = set.build();
    mesh.userData.level = 'tracks';
    kit.object(mesh);
  }
}

// Platforms are numbered 1 to 11 from the south (31st Street) side; the
// direction is assumed, as the sources read so far give numbers but no key.
function platformStair(kit, row, zc, k, yC, yP, number) {
  // Detroit 2016811187 shows two small rests on the exposed west
  // stair. Neither opens onto the exit bridge. Retain the east well fit.
  const {top,dir}=row, west=row.name==='west';
  const flights=west ? [14,16,14] : [25,19];
  const rest=west ? 4 : PS.landingLength;
  const slope=PS.run-rest*(flights.length-1);
  const c0=m(zc-PS.halfWidth), c1=m(zc+PS.halfWidth);
  const profile=[[m(top),yC]];
  let x=top,y=yC,done=0;
  for(const n of flights) {
    done+=n;
    const end=west ? x+dir*slope*n/44 : done===44 ? top+dir*PS.run : top+dir*PS.run*PS.landingAt;
    const next=yC+(yP-yC)*(west ? done/44 : done===44 ? 1 : PS.run*PS.landingAt/slope);
    kit.stairs('concrete','x',m(x),m(end),y,next,c0,c1,n,
      {name:'stair to platform '+number,open:true,nosing:'iron'});
    profile.push([m(end),next]);
    if(done===44) break;
    x=end+dir*rest;
    y=next;
    kit.slab('concrete',m(Math.min(end,x)),c0,m(Math.max(end,x)),c1,y,0.4,{name:'stair landing',walk:true});
    profile.push([m(x),y]);
    if(west) {
      const post=m((x+end)/2);
      kit.cylinder('iron',post,m(zc),yP,y-0.34,0.095,0.095,{segments:10});
      kit.cylinder('iron',post,m(zc),y-0.60,y-0.39,0.11,0.21,{segments:10,collide:false});
    }
  }
  stairRails(kit,'x',c0,c1,profile);
  if (!WALKABLE_PLATFORMS.includes(k)) {
    // Closed gate: block the head of the stair.
    kit.walk.addWall(m(top), c0, m(top), c1, yC - 1, yC + 2, 'closed gate');
  }
}
