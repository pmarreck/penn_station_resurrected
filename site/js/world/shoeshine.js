// An imagined stand by the second shop on the south side (E45). Local x
// runs along the arcade. The moving brush pivots about the worker's elbow.
import * as THREE from 'three';
import { poseFigure } from './posed.js';
import { Painted } from './painted.js';
import { m, ARCADE, LEVEL } from './plan.js';

export function shoeStand(walk,map) {
  const station = new THREE.Group(), occupants = new THREE.Group();
  station.position.set(m(ARCADE.x0 + ARCADE.bay * 1.5 - 7.5), LEVEL.arcade, m(-19.6));
  const { x,y,z } = station.position;
  walk.addBox(x-1.17,z-0.51,x+1.18,z+0.51,y,y+1.7,'shoe shine stand');
  const wood=0x784129, brass=0xc5934d, leather=0x582721, black=0x241b1b;
  const frame=new Painted();
  frame.box(wood,[0,0.08,0],[2.32,0.16,1]);
  frame.box(brass,[0,0.15,0],[2.34,0.034,1.02]);
  frame.box(wood,[-0.72,0.5,0],[0.76,0.68,0.82]);
  frame.box(leather,[-0.72,0.9,0],[0.77,0.13,0.82]);
  frame.box(leather,[-1.04,1.29,0],[0.13,0.84,0.84]);
  frame.round(wood,[0.81,0.3,0],0.2,0.28);
  frame.round(black,[0.81,0.46,0],0.26,0.06);
  for (const s of [-1,1]) {
    frame.limb(brass,[-0.49,0.95,s*0.37],[-0.49,1.2,s*0.37],0.032);
    frame.box(wood,[-0.72,1.22,s*0.37],[0.59,0.065,0.098]);
    frame.limb(brass,[-0.26,0.18,s*0.14],[-0.03,0.55,s*0.14],0.037);
    frame.box(black,[0,0.57,s*0.14],[0.28,0.05,0.13]);
    frame.round(black,[0.4,0.2,s*0.36],0.095,0.08);
    frame.round(brass,[0.4,0.245,s*0.36],0.094,0.017);
  }
  station.add(frame.mesh('shoe stand'));
  const p=new Painted();
  const tan=0xa66543;
  poseFigure(p,map,{hip:[-0.668,1.055,0],heading:Math.PI/2,face:6,lean:0.036,
    look:0.17,reach:0.08,detail:0.52,dye:[0.5,0.5,0.6]});
  poseFigure(p,map,{cut:'tweed',hip:[0.814,0.557,0],heading:-Math.PI/2,face:0,
    lean:0.76,look:0.27,scale:0.91,omit:2,dye:[0.51,0.34,0.29]});
  for(const s of [-1,1]) p.limb(0xdacdb3,[0.58,0.954,s*0.18],[0.39,0.81,s*0.22],0.072);
  p.limb(tan,[0.39,0.81,-0.22],[0.136,0.68,-0.14],0.052);
  occupants.add(p.mesh('passenger and shoeshiner'));
  const arm=new Painted();
  arm.limb(tan,[0,0,0],[-0.286,0.005,-0.08],0.052);
  arm.oval(tan,[-0.3,0,-0.08],[0.058,0.05,0.049]);
  arm.box(wood,[-0.31,-0.026,-0.08],[0.17,0.026,0.088]);
  arm.box(black,[-0.31,-0.063,-0.08],[0.16,0.052,0.084]);
  const brush=arm.mesh('brush');
  brush.position.set(0.39,0.81,0.22);
  occupants.add(brush);
  station.add(occupants);
  return { station, occupants, brush };
}
