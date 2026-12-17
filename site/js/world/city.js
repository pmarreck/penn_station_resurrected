// The city around the station: the fronts across Seventh Avenue and the
// cross streets that meet the avenue opposite it. The neighboring buildings and shops are illustrative.
// The block across the avenue in 1910 (before the Hotel
// Pennsylvania of 1919) is not yet researched (E19). The cross streets follow
// the Manhattan grid of the Commissioners' Plan of 1811, side streets 60 ft
// wide between blocks 200 ft 10 in deep; with 32nd Street on the station's
// axis, 31st and 33rd Streets lie 260 ft 10 in to either side. Photograph
// 2016814960 was taken from 32nd Street, looking at the main entrance.
import { m, BUILDING, LEVEL, MOVING_STAIR as M } from './plan.js';

// Street lines along Seventh Avenue, in feet (x runs west from the station's
// front; the avenue lies east of it).
export const HOUSE_LINE = -BUILDING.setback;
export const CURB = HOUSE_LINE - BUILDING.sidewalkWidth;
export const FAR_CURB = HOUSE_LINE - BUILDING.avenueWidth + BUILDING.sidewalkWidth;
export const FAR_HOUSE_LINE = HOUSE_LINE - BUILDING.avenueWidth;
export const STREET_Z = 420;                 // how far up and down the avenue to build

const PITCH = 200.83 + 60;
export const CROSS_STREETS = Object.freeze([
  { name: 'West 31st Street', z0: -PITCH - 30, z1: -PITCH + 30 },
  { name: 'West 32nd Street', z0: -30, z1: 30 },
  { name: 'West 33rd Street', z0: PITCH - 30, z1: PITCH + 30 },
]);
const DEPTH = 360;    // how far east of the avenue the cross streets are built, ft
const WALK = 15;      // the cross streets' sidewalks, estimated
const ROW = 60;       // depth of the fronts' massing
const FRONT_STEP = 0.8;  // x where the station's side steps begin; the avenue's sidewalk reaches it

// The parts of [lo, hi] outside every interval in `gaps` (sorted, disjoint).
export function outside(lo, hi, gaps) {
  const out = [];
  let u = lo;
  for (const [a, b] of gaps) {
    if (a > u) out.push([u, Math.min(a, hi)]);
    u = Math.max(u, b);
  }
  if (u < hi) out.push([u, hi]);
  return out.filter(([a, b]) => b > a);
}

export function buildCity(kit) {
  const y0 = LEVEL.sidewalk, road = LEVEL.roadway;
  const xEnd = FAR_HOUSE_LINE - DEPTH;
  const roadways = CROSS_STREETS.map((c) => [c.z0 + WALK, c.z1 - WALK]);
  // The avenue's far sidewalk and curb, broken where the cross streets meet it.
  for (const [za, zb] of outside(-STREET_Z, STREET_Z, roadways)) {
    kit.slab('sidewalk', m(FAR_HOUSE_LINE), m(za), m(FAR_CURB), m(zb), y0, 0.3, { name: 'east sidewalk' });
    kit.box('granite', m(FAR_CURB), road - 0.2, m(za), m(FAR_CURB) + 0.15, y0, m(zb), { collide: false });
  }
  avenueDistance(kit,CURB,FAR_CURB,STREET_Z);
  // Fronts along the avenue between the cross streets.
  let seed = 0;
  for (const [za, zb] of outside(-STREET_Z, STREET_Z, CROSS_STREETS.map((c) => [c.z0, c.z1]))) {
    seed = rowOfFronts(kit, { along: 'z', line: FAR_HOUSE_LINE, face: 1, u0: za, u1: zb, seed });
    kit.walk.addWall(m(FAR_HOUSE_LINE), m(za), m(FAR_HOUSE_LINE), m(zb), -5, 30, 'buildings across the avenue');
  }
  for (const c of CROSS_STREETS) {
    const r0 = c.z0 + WALK, r1 = c.z1 - WALK;
    kit.slab('asphalt', m(xEnd), m(r0), m(FAR_CURB), m(r1), road, 0.3, { name: c.name });
    kit.slab('sidewalk', m(xEnd), m(c.z0), m(FAR_HOUSE_LINE), m(r0), y0, 0.3, { name: `${c.name} sidewalk` });
    kit.slab('sidewalk', m(xEnd), m(r1), m(FAR_HOUSE_LINE), m(c.z1), y0, 0.3, { name: `${c.name} sidewalk` });
    // Curbs on the roadway side of each sidewalk edge.
    kit.box('granite', m(xEnd), road - 0.2, m(r0), m(FAR_CURB), y0, m(r0) + 0.15, { collide: false });
    kit.box('granite', m(xEnd), road - 0.2, m(r1) - 0.15, m(FAR_CURB), y0, m(r1), { collide: false });
    // Fronts along both sides, and a row closing the view at the far end.
    seed = rowOfFronts(kit, { along: 'x', line: c.z0, face: 1, u0: xEnd, u1: FAR_HOUSE_LINE - ROW, seed });
    seed = rowOfFronts(kit, { along: 'x', line: c.z1, face: -1, u0: xEnd, u1: FAR_HOUSE_LINE - ROW, seed });
    seed = rowOfFronts(kit, { along: 'z', line: xEnd, face: 1, u0: c.z0 - 30, u1: c.z1 + 30, seed });
    kit.walk.addWall(m(xEnd), m(c.z0), m(FAR_HOUSE_LINE), m(c.z0), -5, 30, `${c.name} buildings`);
    kit.walk.addWall(m(xEnd), m(c.z1), m(FAR_HOUSE_LINE), m(c.z1), -5, 30, `${c.name} buildings`);
    kit.walk.addWall(m(xEnd), m(c.z0), m(xEnd), m(c.z1), -5, 30, `${c.name} buildings`);
  }
}

// Store the street elevations separately from their shadow-casting cores.
// The last lot absorbs the remainder, so even a narrow block ends with
// a full shop. Corner lots turn the same cornice onto the side street.
export function rowOfFronts(kit, { along, line, face, u0, u1, seed }) {
  const fronts = kit.fronts ??= [];
  let a=u0, i=seed;
  while (a<u1) {
    const w=[27,42,31,49,34,28,53][i%7];
    const b=u1-a<w+22 ? u1 : a+w;
    const stories=[5,7,4,6,5,8,6,4,7][i%9];
    const h=16+stories*11;
    const back=line-face*ROW;
    const front=line-face*1.1;
    const box=(key,l,r,f,g,y,t)=>along==='z'
      ? kit.box(key,m(f),m(y),m(l),m(g),m(t),m(r),{collide:false})
      : kit.box(key,m(l),m(y),m(f),m(r),m(t),m(g),{collide:false});
    const key=i%3?'cityBrick':'cityStone';
    box(key,a+(along==='z' && a===u0?1.1:0),b-(along==='z' && b===u1?1.1:0),back,front,0,h);
    fronts.push({along,line,face,a,b,i,stories});
    if (along==='z') {
      for (const end of [-1,1]) {
        if (end<0 ? a!==u0 : b!==u1) continue;
        fronts.push({along:'x',line:end<0?a:b,face:end,
          a:Math.min(line,back),b:Math.max(line,back),i,stories,corner:true});
      }
    }
    if(i%3!==0) {
      box(key,a+4,b-7,line-face*15,line-face*41,h,h+7);
      box('iron',a+6,a+9,line-face*22,line-face*25,h+7,h+12);
    }
    i++;
    a=b;
  }
  return i;
}

// Scenery beyond the surveyed walk. Leave narrow gaps between the blocks
// and step their silhouettes down toward the vanishing point.
export function avenueDistance(kit,curb,farCurb,end) {
  const lo=Math.min(curb,farCurb), hi=Math.max(curb,farCurb);
  const box=(key,x,y,z,r,t,s)=>kit.box(key,m(x),y,m(z),m(r),t,m(s),{collide:false});
  for(const dir of [-1,1]) {
    const edge=dir*end;
    box('asphalt',lo,-0.6,edge,hi,LEVEL.roadway,edge+dir*1160);
    for(const side of [-1,1]) {
      const x=side<0?lo:hi;
      box('sidewalk',x,-0.5,edge,x+side*24,LEVEL.sidewalk,edge+dir*1160);
      for(let j=0;j<19;j++) {
        const z=edge+dir*60*j;
        const h=62+((j*71+37*side+23*dir+170)%117);
        box(j%2?'cityStone':'cityBrick',x+side*20,0,z,x+side*113,m(h),z+dir*(j%4===3?19:60));
      }
    }
  }
}

// The roadways of 31st and 33rd Streets beside the station, in feet of z.
export const SIDE_ROADWAYS = Object.freeze([CROSS_STREETS[0], CROSS_STREETS[2]].map((c) => [c.z0 + WALK, c.z1 - WALK]));
const SIDE_END = 830;     // ft, to the Eighth Avenue curb

// 31st and 33rd Streets along the station from Seventh Avenue to Eighth: the
// station's sidewalk (its setback inside the street line and the street's
// own sidewalk), the roadway, the far sidewalk with shops across the
// street, and the corner blocks on the avenue beyond them (E39). Lanterns
// stand along the station's curb every 45 ft, as all around the building
// (Gibbs p. 269).
export function buildSideStreets(kit, lantern) {
  const y0 = LEVEL.sidewalk, road = LEVEL.roadway;
  let seed = 7;
  for (const c of [CROSS_STREETS[0], CROSS_STREETS[2]]) {
    const s = c.z0 < 0 ? -1 : 1;
    const span = (a, b) => [Math.min(m(a), m(b)), Math.max(m(a), m(b))];
    const nearCurb = s < 0 ? c.z1 - WALK : c.z0 + WALK;
    const farCurb = s < 0 ? c.z0 + WALK : c.z1 - WALK;
    const far = s < 0 ? c.z0 : c.z1;
    const face = s * BUILDING.halfWidth;
    const [n0, n1] = span(face, nearCurb), [r0, r1] = span(nearCurb, farCurb), [f0, f1] = span(farCurb, far);
    const x0 = FRONT_STEP;
    kit.slab('sidewalk', m(x0), n0, m(SIDE_END), n1, y0, 0.3, { name: `${c.name} sidewalk` });
    kit.slab('asphalt', m(CURB), r0, m(SIDE_END), r1, road, 0.3, { name: c.name });
    kit.slab('sidewalk', m(x0), f0, m(SIDE_END), f1, y0, 0.3, { name: `${c.name} sidewalk` });
    for (const z of [nearCurb, farCurb]) {
      const [a, b] = span(z, z + (z === nearCurb ? s : -s) * 0.5);
      kit.box('granite', m(CURB), road - 0.2, a, m(SIDE_END), y0, b, { collide: false });
    }
    // A private street faces the 33rd Street bridge (Gibbs p. 262).
    const left = M.axis - M.streetHalf, right = M.axis + M.streetHalf;
    for (const [u0, u1] of outside(HOUSE_LINE, SIDE_END, s > 0 ? [[left, right]] : [])) {
      seed = rowOfFronts(kit, { along: 'x', line: far, face: -s, u0: Math.max(HOUSE_LINE+ROW,u0), u1, seed });
      kit.walk.addWall(m(u0), m(far), m(u1), m(far), -5, 30, `buildings across ${c.name}`);
    }
    if (s > 0) {
      for (const line of [left, right]) {
        rowOfFronts(kit, { along: 'z', line, face: line === left ? 1 : -1, u0: far + ROW, u1: M.streetEnd, seed });
        kit.walk.addWall(m(line), m(far), m(line), m(M.streetEnd), -1, 30, 'private street');
      }
      rowOfFronts(kit, { along: 'x', line: M.streetEnd, face: -1, u0: left - ROW, u1: right + ROW, seed });
      kit.walk.addWall(m(left), m(M.streetEnd), m(right), m(M.streetEnd), -1, 30, 'end of the walk');
      const gaps = [[M.axis - M.half, M.axis + M.half]];
      for (const [a,b] of outside(left, right, gaps)) {
        kit.slab('sidewalk', m(a), m(far), m(b), m(M.streetEnd), y0, 0.3, { name: 'private street sidewalk' });
      }
      for (const [a,b] of [[far,M.foot],[M.head,M.streetEnd]]) {
        kit.slab('sidewalk', m(gaps[0][0]), m(a), m(gaps[0][1]), m(b), y0, 0.3, { name: 'private street sidewalk' });
      }
      for (const x of [left+4, right-4]) for (const z of [310, 365]) lantern(kit, m(x), m(z), y0);
    }
    const [ua, ub] = s < 0 ? [-STREET_Z, far] : [far, STREET_Z];
    seed = rowOfFronts(kit, { along: 'z', line: HOUSE_LINE, face: -1, u0: ua, u1: ub, seed });

    kit.walk.addWall(m(HOUSE_LINE), m(ua), m(HOUSE_LINE), m(ub), -5, 30, 'buildings on the avenue');
    kit.walk.addWall(m(SIDE_END), m(face), m(SIDE_END), m(far), -5, 30, 'street end');
    for (let x = 30; x < SIDE_END - 20; x += 45) lantern(kit, m(x), m(nearCurb - s * 2), y0);
  }
}
