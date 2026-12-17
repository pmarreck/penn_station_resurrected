import { stairRails } from './stair-rails.js';
import { seatedPassengers } from './bench-passengers.js';
// South landing looking north. The opening is in Detroit 2016796407.
// The cross-braced rails, signs and bench rows follow HABS NY-5471-9.
import { m, LEVEL, ARRIVALS as A } from './plan.js';
import { notice } from './notices.js';
import { pipeRail } from './fixtures.js';
import { souvenirs } from './kiosk.js';

function benches(kit) {
  const y = LEVEL.concourse;
  const box = (x,h,z,w,t,d,key='wood') => kit.box(key,m(x-w/2),y+m(h),m(z-d/2),m(x+w/2),y+m(h+t),m(z+d/2),{collide:false});
  // Run the seat boards past the end frames and crown the broad backs.
  for (const z of [-88,-78,-68,-58]) {
    for (const x of [A.axis-8,A.axis+8]) {
      kit.walk.addBox(m(x-7),m(z-1.9),m(x+7),m(z+1.9),y,y+m(3.5),'oak bench');
      box(x,1.55,z,14,2.1,0.27);
      box(x,3.65,z,14.1,0.15,0.39,'brass');
      for (const d of [-1,1]) {
        for (let i=0; i<4; i++) box(x,1.4,z+d*(0.37+i*0.46),14,0.19,0.43);
        for (const dx of [-6.8,0,6.8]) {
          box(x+dx,0,z+d,0.23,1.45,1.75);
          box(x+dx,1.55,z+d*1.6,0.19,0.84,0.19,'bronze');
          box(x+dx,2.38,z+d*0.92,0.23,0.15,1.72);
        }
      }
    }
  }
}

function connection(kit,sign) {
  const y = LEVEL.concourse, h = n => y+m(n);
  const {axis:x,half} = A, top=A.top*sign, end=A.end*sign;
  const l=x-half, r=x+half;
  // Line the cut edges of both glass courses. Keep the exposed iron
  // faces proud of the deck, and the descending grips inside the opening.
  const a=m(l)+0.15, b=m(r)-0.15;
  kit.stairs('travertine','z',m(top),m(end),y,LEVEL.exitConcourse,a,b,18,
    {name:'stair to incoming trains',nosing:'iron',open:true});
  stairRails(kit,'z',a,b,[[m(top),y],[m(end),LEVEL.exitConcourse]]);
  for(const edge of [l,r]) {
    pipeRail(kit,edge,top,edge,end,y);
    const side=m(edge), w=edge===l ? 0.064 : -0.064;
    kit.box('iron',side-w,h(-3.04),m(top),side+w*1.7,y+0.025,m(end),{collide:false});
  }
  pipeRail(kit,l,end,r,end,y);
  // Stop the visitor underneath from walking through the back of the flight.
  kit.walk.addWall(m(l),m(top),m(r),m(top),LEVEL.exitConcourse-0.25,y-0.5,'under arrival steps');
  kit.box('iron',m(l),h(-3.04),m(end)-0.055*sign,m(r),y+0.025,m(end+sign*0.4),{collide:false});
  notice(kit,kit.late && sign>0?'↙  LONG ISLAND TRAINS  ↘':'E X I T',x,h(-0.76),end-sign*0.22,11.8,1.45,sign>0?Math.PI:0);
}

export function arrivals(kit) {
  connection(kit,1);
  connection(kit,-1);
  const y=LEVEL.concourse, h=n=>y+m(n), {axis:x,end}=A;
  if (!kit.late) return;
  for (const d of [-1,1]) {
    kit.cylinder('iron',m(x+d*3.9),m(end),y,h(11),0.077,0.056,{segments:10,collide:false});
  }
  kit.box('iron',m(x-4.2),h(7.5),m(end-0.15),m(x+4.2),h(10.65),m(end+0.15),{collide:false});
  for(const d of [-1,1]) {
    for (const [text,height] of [['DOWN STAIRS FOR',10.11],['↓   INCOMING   ↓',9.08],['T R A I N S',8.06]]) {
      notice(kit,text,x,h(height),end+d*0.19,8.3,1.02,d<0?Math.PI:0,'black');
    }
  }
  benches(kit);
  seatedPassengers(kit);
  souvenirs(kit);
}
