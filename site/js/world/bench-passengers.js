// A few seated readers, companions and luggage at the bench rows. The
// visitors in the photographs are references for posture only.
import { poseFigure } from './posed.js';
import { Painted } from './painted.js';
import { m, LEVEL, ARRIVALS as A } from './plan.js';

export function seatedPassengers(kit) {
  const p = new Painted();
  const brown=0x443024, ink=0x292322;
  const seats=[[-12,-88,-1],[-9,-88,-1],[-4,-88,1],[5,-88,-1],[12,-88,-1],
    [-10,-78,-1],[3,-78,1],[11,-78,1],[-4,-68,-1],[4,-68,-1],[7,-68,-1],
    [-11,-58,1],[-6,-58,-1],[5,-58,1]];
  for(const [i,[dx,z,d]] of seats.entries()) {
    const pt=(x,h,f)=>[m(A.axis+dx)+x,LEVEL.concourse+h,m(z)+d*f];
    poseFigure(p,kit.costumes,{hip:pt(0,0.517,0.22),heading:d<0?Math.PI:0,
      face:[0,2,6,1][i%4],cut:i%2?'tweed':'frock',lean:i%3===0?0.17:0.031,
      look:i%3===0?0.37:0.06,reach:i%3===0?0.68:0.08,reading:i%3===0,
      detail:0.19,dye:i%3===1?[0.57,0.44,0.35]:[0.66,0.8,1]});
    if(i%4===0) {
      p.box(brown,pt(0.437,0.18,0.72),[0.211,0.36,0.463]);
      p.box(ink,pt(0.437,0.387,0.72),[0.062,0.046,0.162]);
    }
  }
  kit.readers=kit.object(p.mesh('Waiting on the benches',0.23));
}
