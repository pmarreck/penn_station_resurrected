// Surviving platform stairs. Brass grips return to the foot of each flight.
// Iron diagonals meet at circular bosses. Dimensions estimated from the
// close-ups in Ephemeral New York and Untapped Cities (see sources.md).
import * as THREE from 'three';
import { barMatrix } from './kit.js';

export function tube(kit, key, a, b, r, segments = 10, capped = false) {
  const length = Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z);
  const g = new THREE.CylinderGeometry(r,r,length,segments,1,!capped);
  kit.add(key,g.applyMatrix4(barMatrix(a,b,length)),{shadow:false});
}

// A single rake or level panel run, in meters. Keep the rods inboard
// of the bottom and top chords, leaving the view through the flight open.
export function crossedRail(kit, a, b, {height=1.07, grip='iron', foot=false, omitStart=false}={}) {
  const dx=b.x-a.x, dz=b.z-a.z, run=Math.hypot(dx,dz);
  const p=(t,h)=>({x:a.x+dx*t,y:a.y+(b.y-a.y)*t+h,z:a.z+dz*t});
  const iron=(a,b,w)=>kit.bar('iron',a,b,w,w,{shadow:false});
  const n=Math.max(1,Math.round(run/1.38));
  const lo=0.115, hi=height-0.105;
  tube(kit,grip,p(0,height),p(1,height),0.042,10,true);
  for (const h of [lo,hi]) iron(p(0,h),p(1,h),0.036);
  for (let i=0;i<=n;i++) {
    const t=i/n, u=(i+1)/n;
    if (i || !omitStart) iron(p(t,-0.04),p(t,height),0.058);
    if (i===n) break;
    iron(p(t,lo),p(u,hi),0.026);
    iron(p(t,hi),p(u,lo),0.026);
    const c=p((t+u)/2,(lo+hi)/2);
    const end=d=>({x:c.x+d*dz/run,y:c.y,z:c.z-d*dx/run});
    tube(kit,'ironLight',end(-0.026),end(0.026),0.068,8,true);
  }
  if (foot) tube(kit,grip,p(1,0),p(1,height),0.044,10,true);
}

// The collision surface and the steel follow the same broken line. A
// landing is a level stretch, with shared newels at the changes in pitch.
export function stairRails(kit,axis,c0,c1,profile) {
  for (const c of [c0,c1]) {
    const point=([s,y])=>axis==='x'?{x:s,y,z:c}:{x:c,y,z:s};
    for(let i=1;i<profile.length;i++) {
      const a=point(profile[i-1]), b=point(profile[i]);
      const lowered=p=>({...p,y:p.y-0.14});
      kit.bar('iron',lowered(a),lowered(b),0.115,0.40);
      const flange=p=>({...p,y:p.y-0.32});
      kit.bar('ironLight',flange(a),flange(b),0.144,0.042,{shadow:false});
      if(i===1 || i===profile.length-1 || b.y===a.y) {
        const p=i===1?a:b;
        kit.add('iron',new THREE.SphereGeometry(0.082,7,5).translate(p.x,p.y+1.01,p.z),{shadow:false});
      }
      if(axis==='x' && a.y!==b.y) {
        for(let j=1;j<6;j++){
          const p={x:a.x+(b.x-a.x)*j/6,y:a.y+(b.y-a.y)*j/6-0.16};
          tube(kit,'ironLight',{...p,z:c-0.066},{...p,z:c+0.066},0.026,5,true);
        }
      }
      crossedRail(kit,a,b,{height:0.96,grip:'brass',foot:i===profile.length-1,omitStart:i>1});
      kit.walk.addWall(a.x,a.z,b.x,b.z,Math.min(a.y,b.y)-1,Math.max(a.y,b.y)+1.2,'stair side');
    }
  }
}
