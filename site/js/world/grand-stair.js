// Two continuous belts occupy the middle of the stair in HABS NY-5471-7.
// Keep the original landing and side flights on both sides of the cut.
import * as THREE from 'three';
import { m, GRAND_STAIR as G, LEVEL } from './plan.js';
import { Painted } from './painted.js';

const a=m(G.x0), b=m(G.x1), run=b-a;
const top=LEVEL.arcade, bottom=LEVEL.waitingRoom;
const slope=(bottom-top)/run;
const wide=m(4.6), steps=44, pitch=run/steps;
const at = x => top + slope*(x-a);

export function grandFlights(kit) {
  const mid=(top+bottom)/2, left=m(G.landingX0), right=m(G.landingX1);
  const edge=m(G.halfWidth);
  const flights=kit.late ? [[-edge,-wide],[wide,edge]] : [[-edge,edge]];
  for (const [lo,hi] of flights) {
    kit.stairs('travertine','x',a,left,top,mid,lo,hi,G.risers/2,{name:'grand stair, upper flight',sideKey:'travertine'});
    kit.slab('travertine',left,lo,right,hi,mid,0.6,{name:'grand stair landing'});
    kit.stairs('travertine','x',right,b,mid,bottom,lo,hi,G.risers/2,{name:'grand stair, lower flight',sideKey:'travertine'});
    for (const z of [lo,hi]) kit.walk.addWall(left,z,right,z,mid-1,mid+2,'landing side');
  }

  for(const s of [-1,1]) {
    const z=s*m(kit.late?12.5:7);
    for(const [x0,x1,y0,y1] of [[a,left,top,mid],[right,b,mid,bottom]]) {
      const point=(t,h)=>({x:x0+t*(x1-x0),y:y0+t*(y1-y0)+h,z});
      kit.bar('bronze',point(0,0.94),point(1,0.94),0.056,0.056);
      for(let i=0; i<=5; i++) {
        const p=point(i/5,0.94);
        kit.cylinder('bronze',p.x,z,p.y-1.16,p.y+0.035,0.026,0.026,{segments:8,collide:false});
        kit.cylinder('brass',p.x,z,p.y-0.044,p.y+0.044,0.049,0.049,{segments:8,collide:false});
      }
      kit.walk.addWall(x0,z,x1,z,y1-0.5,y0+1,'stair handrail');
    }
  }
  if (!kit.late) return;
  for(const z of [-wide,0,wide]) {
    const p=(x,h)=>({x,y:at(x)+h,z});
    kit.bar('bronze',p(a,0.26),p(b,0.26),0.21,1.22);
    kit.bar('iron',p(a,0.98),p(b,0.98),0.19,0.12);
    for(const x of [a,b]) {
      const cap=new THREE.CylinderGeometry(0.38,0.38,0.21,20).rotateX(Math.PI/2);
      kit.add('bronze',cap.translate(x,at(x)+0.59,z));
    }
    kit.walk.addWall(a,z,b,z,bottom-1,top+1,'escalator divider');
  }
  for (const d of [-1,1]) {
    const lo=d<0?-wide:0, hi=lo+wide;
    kit.walk.addFloor([[a,lo],[b,lo],[b,hi],[a,hi]],{x:a,z:lo,y:top,gx:slope},
      'grand stair escalator '+(d<0?'up':'down'));
  }
  kit.escalators = pair(kit);
}

function pair(kit) {
  const tread=new Painted();
  tread.box(0x534941,[0,-0.105,0],[pitch,0.21,wide-0.21]);
  tread.box(0xbca675,[pitch/2-0.018,0,0],[0.036,0.012,wide-0.21]);
  for(let i=-10;i<=10;i++) tread.box(0x262327,[0,0,i*0.055],[pitch,0.005,0.014]);
  const part=tread.mesh('stair tread',0.12);
  const mesh=kit.object(new THREE.InstancedMesh(part.geometry,part.material,2*(steps+1)));
  mesh.name='Grand stair escalators';
  const matrix=new THREE.Matrix4();
  let phase=0;
  function advance(dt) {
    const distance=0.42*dt;
    phase=(phase+distance)%pitch;
    let index=0;
    for(const s of [-1,1]) {
      const offset=s<0 ? (pitch-phase)%pitch : phase;
      for(let i=-1;i<steps;i++) {
        const start=a+i*pitch+offset;
        const x0=Math.max(a,start), x1=Math.min(b,start+pitch);
        matrix.makeScale(Math.max(0.0001,(x1-x0)/pitch),1,1);
        matrix.setPosition((x0+x1)/2,at((x0+x1)/2),s*wide/2);
        mesh.setMatrixAt(index++,matrix);
      }
    }
    mesh.instanceMatrix.needsUpdate=true;
    return distance;
  }
  advance(0);
  mesh.computeBoundingSphere();
  return {advance};
}
