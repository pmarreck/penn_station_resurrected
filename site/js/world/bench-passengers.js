// A few seated readers, companions and luggage at the bench rows. The
// visitors in the photographs are references for posture only.
import { Painted } from './painted.js';
import { m, LEVEL, ARRIVALS as A } from './plan.js';

export function seatedPassengers(kit) {
  const p = new Painted();
  const brown=0x443024, ink=0x292322, straw=0xaa9057;
  const coats=[0x646055,0x273444,0x847051,0x5f4141,0x414641];
  const seats=[[-12,-88,-1],[-9,-88,-1],[-4,-88,1],[5,-88,-1],[12,-88,-1],
    [-10,-78,-1],[3,-78,1],[11,-78,1],[-4,-68,-1],[4,-68,-1],[7,-68,-1],
    [-11,-58,1],[-6,-58,-1],[5,-58,1]];
  for(const [i,[dx,z,d]] of seats.entries()) {
    const coat=coats[i%coats.length],skin=[0xb87c57,0xcb9574,0x875239][i%3];
    const pt=(x,h,f)=>[m(A.axis+dx)+x,LEVEL.concourse+h,m(z)+d*f];
    const lean=i%3===0 ? 0.065 : 0;
    p.oval(coat,pt(0,0.787,0.23+lean),[0.216,0.345,0.154]);
    p.oval(skin,pt(0,1.174,0.25+2*lean),[0.095,0.134,0.108]);
    p.oval(brown,pt(0,1.251,0.237+2*lean),[0.1,0.076,0.106]);
    if(i%3!==1) {
      p.round(ink,pt(0,1.249,0.25+2*lean),0.162,0.022);
      p.round(i%2?straw:ink,pt(0,1.31,0.25+2*lean),0.107,0.1);
    }
    for(const s of [-1,1]) {
      p.limb(coat,pt(s*0.105,0.56,0.24),pt(s*0.111,0.51,0.628),0.085);
      p.limb(coat,pt(s*0.111,0.52,0.628),pt(s*0.133,0.095,0.685),0.067);
      p.oval(ink,pt(s*0.133,0.066,0.762),[0.077,0.061,0.144]);
      const elbow=pt(s*0.227,0.741,0.331);
      const hand=pt(s*0.14,i%3===0?0.83:0.63,0.547);
      p.limb(coat,pt(s*0.177,0.99,0.216+lean),elbow,0.068);
      p.limb(coat,elbow,hand,0.056);
      p.oval(skin,hand,[0.05,0.049,0.069]);
    }
    if(i%3===0) {
      p.box(0xd8cbb3,pt(0,0.899,0.6),[0.405,0.253,0.016]);
      for(let j=0;j<6;j++) p.box(0x655f54,pt(0,0.836+j*0.031,0.61),[0.34,0.009,0.005]);
    }
    if(i%4===0) {
      p.box(brown,pt(0.437,0.18,0.72),[0.211,0.36,0.463]);
      p.box(ink,pt(0.437,0.387,0.72),[0.062,0.046,0.162]);
    }
  }
  kit.readers=kit.object(p.mesh('Waiting on the benches',0.23));
}
