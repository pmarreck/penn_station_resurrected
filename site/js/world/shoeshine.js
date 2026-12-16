// An imagined stand by the second shop on the south side (E45). Local x
// runs along the arcade. The moving brush pivots about the worker's elbow.
import * as THREE from 'three';
import { Painted } from './painted.js';
import { m, ARCADE, LEVEL } from './plan.js';

export function shoeStand(walk) {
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
  const coat=0x263849, shirt=0xede2c7, vest=0x4e372b, skin=0xc68d62, tan=0xa66543;
  // Seated passenger, knees bent and toes resting on the brass supports.
  p.oval(coat,[-0.7,1.25,0],[0.175,0.39,0.255]);
  p.box(shirt,[-0.59,1.46,0],[0.125,0.2,0.15]);
  p.box(0x922b29,[-0.512,1.45,0],[0.04,0.16,0.048]);
  p.oval(skin,[-0.65,1.75,0],[0.115,0.157,0.106]);
  p.oval(skin,[-0.54,1.74,0],[0.023,0.029,0.022]);
  p.oval(0x39241b,[-0.7,1.774,0],[0.095,0.12,0.111]);
  p.oval(0x39241b,[-0.545,1.707,0],[0.019,0.011,0.061]);
  p.oval(tan,[0.252,1.11,0],[0.028,0.026,0.021]);
  p.oval(black,[0.429,1.197,0],[0.105,0.086,0.113]);
  p.round(black,[-0.65,1.83,0],0.18,0.022);
  p.oval(black,[-0.65,1.856,0],[0.12,0.119,0.12]);
  p.round(0x664633,[-0.65,1.85,0],0.124,0.029);
  for(const s of [-1,1]) {
    const u=s*0.14;
    p.oval(black,[-0.56,1.78,s*0.06],[0.012,0.01,0.012]);
    p.oval(black,[0.262,1.145,s*0.052],[0.011,0.01,0.011]);
    p.oval(skin,[-0.67,1.736,s*0.103],[0.021,0.039,0.018]);
    p.oval(tan,[0.39,1.135,s*0.106],[0.024,0.036,0.016]);
    p.oval(coat,[-0.24,1.1,u],[0.105,0.111,0.11]);
    p.oval(vest,[0.54,0.44,s*0.22],[0.099,0.099,0.099]);
    p.limb(coat,[-0.68,1.535,s*0.113],[-0.517,1.286,0],0.043);
    p.limb(coat,[-0.72,1.05,u],[-0.24,1.1,u],0.11);
    p.limb(coat,[-0.24,1.1,u],[-0.08,0.68,u],0.082);
    p.oval(black,[0.01,0.66,u],[0.189,0.069,0.078]);
    p.limb(coat,[-0.7,1.49,s*0.22],[-0.61,1.22,s*0.27],0.074);
    p.limb(coat,[-0.61,1.22,s*0.27],[-0.36,1.22,u],0.067);
    p.oval(skin,[-0.32,1.22,u],[0.07,0.047,0.055]);
    p.limb(vest,[0.8,0.55,u],[0.54,0.44,s*0.22],0.1);
    p.limb(vest,[0.54,0.44,s*0.22],[0.42,0.21,s*0.22],0.076);
    p.oval(black,[0.36,0.21,s*0.22],[0.138,0.055,0.078]);
    p.limb(shirt,[0.49,1.04,s*0.19],[0.39,0.81,s*0.22],0.071);
  }
  // Worker leaning forward, supporting one shoe and brushing the other.
  p.limb(vest,[0.81,0.5,0],[0.48,1.08,0],0.205);
  p.oval(tan,[0.375,1.148,0],[0.132,0.143,0.112]);
  p.oval(black,[0.38,1.238,0],[0.159,0.084,0.133]);
  p.oval(black,[0.28,1.194,0],[0.106,0.023,0.135]);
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
