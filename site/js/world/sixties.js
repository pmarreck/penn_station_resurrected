// Seventh Avenue, after Robinson's May 1962 photograph (HABS NY-5471-2).
// Approximate curb positions, paint colors and body styles.
import * as THREE from 'three';
import { LEVEL, m } from './plan.js';
import { CURB } from './city.js';
import { panel, coach, Coachwork } from './coachwork.js';
import { notice } from './notices.js';

const chrome=0xcac4ad, tire=0x211e1b, glass=0x34515c, ivory=0xf8edcf;
function sedan(p,color,taxi) {
  // Long hood, pinched waist, wraparound windshield and a lower, swept
  // roof. The chrome belt and window surrounds follow the same tumblehome.
  panel(p,color,[[0.33,0.83,2.3],[0.42,0.949,2.456],[0.766,0.975,2.525],
    [0.91,0.95,2.51],[0.97,0.884,2.438],[0.996,0.587,2.33],[1,0.001,2.1]]);
  panel(p,chrome,[[0.962,0.915,1.663,-0.186],[1.019,0.9,1.62,-0.186]]);
  panel(p,0x253841,[[1.019,0.895,1.62,-0.186],[1.154,0.843,1.48,-0.187],
    [1.404,0.77,1.143,-0.177],[1.451,0.729,1.041,-0.172]]);
  panel(p,ivory,[[1.398,0.789,1.222,-0.167],[1.441,0.794,1.216,-0.167],
    [1.494,0.713,1.14,-0.18],[1.528,0.53,1.048,-0.18],[1.542,0.001,0.88,-0.18]]);
  if(taxi) {
    p.box(tire,[0,1.55,0.06],[0.502,0.045,0.22]);
    p.box(ivory,[0,1.621,0.06],[0.45,0.117,0.18]);
    // Raised lettering on the roof light reads from both directions.
    for(const dir of [-1,1]) {
      const stroke=(x,y,w,h,angle=0)=>p.put(tire,new THREE.BoxGeometry(w,h,0.003),
        [x*dir,1.621+y,0.06+dir*0.091],[1,1,1],
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),angle*dir));
      stroke(-0.127,0,0.012,0.079);
      stroke(-0.127,0.035,0.064,0.012);
      for(const s of [-1,1]) {
        stroke(-0.034+s*0.016,0,0.012,0.083,s*0.36);
        stroke(0.058,0,0.013,0.092,s*0.59);
      }
      stroke(-0.034,-0.011,0.04,0.011);
      stroke(0.135,0,0.014,0.08);
    }
    for(let i=0;i<14;i++) p.box(i%2?tire:ivory,[0,0.81,1.42-i*0.203],[1.969,0.076,0.201]);
  }
  p.box(tire,[0,0.711,2.512],[1.182,0.28,0.051]);
  for(let k=0;k<6;k++) p.box(chrome,[0,0.581+k*0.048,2.546],[1.18,0.016,0.026]);
  // Lid seam, bonnet spear, grille surround and split bumper guards.
  p.box(chrome,[0,0.802,-2.525],[1.321,0.036,0.025]);
  p.box(chrome,[0,1,1.804],[0.033,0.012,1.04]);
  p.oval(chrome,[0,1.024,2.215],[0.037,0.048,0.139]);
  for(const y of [0.561,0.858]) p.box(chrome,[0,y,2.544],[1.218,0.023,0.037]);
  const axis=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),Math.PI/2);
  for(const s of [-1,1]) {
    p.box(chrome,[0,0.489,s*2.513],[1.878,0.123,0.149]);
    p.box(0x352d21,[0,0.474,s*2.599],[0.37,0.145,0.023]);
    p.box(chrome,[s*0.969,0.865,0],[0.023,0.026,3.945]);
    p.box(chrome,[s*0.946,0.46,-0.031],[0.036,0.033,2.31]);
    for(const end of [-1,1]) {
      p.box(chrome,[s*0.553,0.505,end*2.581],[0.078,0.236,0.072]);
      p.box(tire,[s*0.553,0.501,end*2.62],[0.034,0.161,0.012]);
      p.box(ivory,[s*0.158,0.519,end*2.615],[0.019,0.012,0.008]);
    }
    p.limb(chrome,[s*0.9,0.99,0.918],[s*1.016,1.126,0.831],0.017);
    p.oval(chrome,[s*1.016,1.132,0.831],[0.084,0.074,0.025]);
    p.oval(glass,[s*1.016,1.132,0.819],[0.078,0.066,0.022]);
    p.limb(chrome,[s*0.88,1.007,0.671],[s*0.77,1.402,0.535],0.012);
    for(let i=0;i<6;i++) p.box(chrome,[s*0.975,0.698,0.83+i*0.049],[0.02,0.113,0.018]);
    // Swept fins and recessed tail lamps.
    p.limb(color,[s*0.88,0.89,-1.212],[s*0.859,1.041,-2.447],0.083);
    p.limb(chrome,[s*0.954,0.865,-1.7],[s*0.932,1.04,-2.45],0.018);
    p.oval(chrome,[s*0.84,0.851,-2.466],[0.101,0.208,0.064]);
    p.oval(0xae2416,[s*0.84,0.855,-2.519],[0.074,0.187,0.047]);
    for(const [base,top,r] of [[-1.461,-1.06,0.069],[-0.183,-0.183,0.034],[1.09,0.755,0.03]]) {
      p.limb(chrome,[s*0.883,0.99,base],[s*0.764,1.426,top],r);
    }
    for(const z of [-1.157,-0.135]) {
      p.box(tire,[s*0.973,0.68,z],[0.015,0.362,0.012]);
      p.box(chrome,[s*0.982,0.903,z+0.111],[0.053,0.029,0.158]);
    }
    for(const x of [0.665,0.862]) {
      p.limb(chrome,[s*x,0.777,2.239],[s*x,0.777,2.471],0.107);
      p.oval(ivory,[s*x,0.777,2.485],[0.092,0.092,0.059]);
    }
    for(const z of [-1.61,1.56]) {
      const rim=(c,x,r,w)=>p.put(c,new THREE.CylinderGeometry(r,r,w,24),
        [s*x,0.362,z],[1,1,1],axis);
      rim(tire,0.928,0.361,0.186);
      rim(ivory,1.021,0.265,0.008);
      rim(tire,1.026,0.219,0.009);
      rim(chrome,1.033,0.2,0.03);
      rim(tire,1.048,0.152,0.009);
      p.oval(chrome,[s*1.049,0.362,z],[0.056,0.124,0.124]);
      p.put(chrome,new THREE.TorusGeometry(0.387,0.016,5,16,Math.PI).rotateY(Math.PI/2),
        [s*0.981,0.362,z],[1,1,1]);
    }
  }
}

export function taxi() {
  const p=new Coachwork(chrome,0x253841);
  sedan(p,0xd49627,true);
  return coach(p,'1962 taxicabs');
}

export function curbside(kit) {
  const p=new Coachwork(chrome,0x253841), road=LEVEL.roadway;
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
  kit.object(coach(p,'1962 curb'));
}
