// Seventh Avenue, after Robinson's May 1962 photograph (HABS NY-5471-2).
// Approximate curb positions, paint colors and body styles.
import * as THREE from 'three';
import { LEVEL, m } from './plan.js';
import { CURB } from './city.js';
import { Painted } from './painted.js';
import { notice } from './notices.js';

const chrome=0xcac4ad, tire=0x211e1b, glass=0x34515c, ivory=0xf8edcf;
function sedan(p,color,taxi) {
  p.box(tire,[0,0.45,0],[1.85,0.22,4.9]);
  p.box(color,[0,0.73,0],[1.94,0.51,5.02]);
  p.box(glass,[0,1.19,-0.18],[1.74,0.53,2.72]);
  p.oval(ivory,[0,1.46,-0.2],[0.97,0.16,1.68]);
  if(taxi) p.box(ivory,[0,1.68,0.06],[0.49,0.17,0.24]);
  p.box(tire,[0,0.75,2.515],[1.14,0.25,0.04]);
  for(const h of [0.66,0.72,0.78,0.84]) p.box(chrome,[0,h,2.55],[1.12,0.022,0.02]);
  for(const s of [-1,1]) {
    p.box(chrome,[0,0.49,s*2.54],[2,0.14,0.14]);
    p.box(chrome,[s*0.975,0.84,0],[0.04,0.047,4.97]);
    for(const z of [-1.54,-0.21,1.18]) p.box(ivory,[s*0.87,1.22,z],[0.072,0.53,0.084]);
    p.oval(0xba3823,[s*0.84,0.89,-2.52],[0.09,0.15,0.04]);
    for(const x of [0.69,0.88]) p.oval(ivory,[s*x,0.8,2.51],[0.093,0.093,0.055]);
    for(const z of [-1.61,1.56]) {
      const rim=(c,x,r)=>p.limb(c,[s*0.83,0.362,z],[s*x,0.362,z],r);
      rim(tire,1.01,0.36); rim(ivory,1.02,0.26); rim(chrome,1.03,0.177);
    }
  }
}

export function taxi() {
  const p=new Painted();
  sedan(p,0xd49627,true);
  return p.mesh('1962 taxicabs');
}

export function curbside(kit) {
  const p=new Painted(), road=LEVEL.roadway;
  const rank=CURB-4.5;
  for(const [z,color] of [[-49,0x699388],[-28,0x642527],[-7,0xd49c38]]) {
    const x=m(rank);
    p.origin.makeRotationY(Math.PI).setPosition(x,road,m(z));
    sedan(p,color,z===-7);
    kit.walk.addBox(x-1, m(z)-2.55, x+1,m(z)+2.55,road,road+1.67,'parked car');
  }
  p.origin.identity();
  for(let z=-410;z<415;z+=32) for(const lane of [-12,-25,-38,-51])
    p.box(ivory,[m(CURB+lane),road+0.012,m(z)],[0.1,0.008,m(11)]);
  for(const z of [-70,24,102]) {
    const x=CURB+6;
    p.box(glass,[m(x),1.16,m(z)],[0.88,2.32,0.88]);
    for(const a of [-0.44,0.44]) for(const b of [-0.44,0.44])
      p.box(chrome,[m(x)+a,1.16,m(z)+b],[0.068,2.32,0.068]);
    for(const h of [0.08,0.84,2.07,2.33]) p.box(chrome,[m(x),h,m(z)],[0.96,0.08,0.96]);
    notice(kit,'TELEPHONE',x-1.5,2.2,z,2.8,0.56,-Math.PI/2,'ivory');
    kit.walk.addBox(m(x)-0.46,m(z)-0.46,m(x)+0.46,m(z)+0.46,0,2.35,'telephone booth');
  }
  for(const z of [73,98,123]) {
    p.round(0x31302a,[m(-9),1.52,m(z)],0.052,3.04);
    p.box(0x213735,[m(-9),3.31,m(z)],[0.12,0.89,1.48]);
    for(const [text,y] of [['CHEMICAL BANK',3.54],['NEW YORK',3.30],['TRUST COMPANY',3.06]])
      notice(kit,text,-9.23,y,z,4.65,0.76,-Math.PI/2,'black');
    kit.walk.addCircle(m(-9),m(z),0.065,0,3,'bank sign');
  }
  for(const z of [-157,157]) {
    p.round(0x48423a,[m(CURB+2),1.65,m(z)],0.065,3.3);
    notice(kit,'← ONE WAY',CURB+1.75,3.13,z,4.5,1.04,-Math.PI/2,'black');
  }
  kit.object(p.mesh('1962 curb'));
}
