// Gibbs, pp. 267–268. A master clock fed the public dials. The dimensions
// of the suspended cases are estimates from HABS NY-5471-9 and -8.
import * as THREE from 'three';
import { m, LEVEL, WAITING_ROOM as W, CONCOURSE as C } from './plan.js';
import { roofHeight } from './concourse-geometry.js';
import { notice } from './notices.js';

const pi = Math.PI;
export const axis = (C.xe + C.xw)/2;

function caseAndDial(kit, x,y,z,r,angle,double) {
  const center = new THREE.Vector3(x,y,z);
  const normal = new THREE.Vector3(Math.sin(angle),0,Math.cos(angle));
  const depth = 0.24*r;
  const casework = new THREE.CylinderGeometry(1.11*r,1.11*r,depth,48);
  kit.add('bronze',casework.rotateX(pi/2).rotateY(angle).translate(x,y,z));
  for (const s of double ? [-1,1] : [1]) {
    const face = center.clone().addScaledVector(normal,s*(depth/2+0.012));
    kit.clocks.add(face,normal.clone().multiplyScalar(s),r);
    const lip = new THREE.TorusGeometry(r*1.094,r*0.019,5,48);
    kit.add('brass',lip.rotateY(angle).translate(face.x,face.y,face.z));
  }
}

export function publicClocks(kit) {
  // The fifteen-foot diameter is documented. The west arch placement is inferred.
  caseAndDial(kit,m(W.centerX+W.halfWidth-0.4),LEVEL.waitingRoom+m(63),0,m(7.5),-pi/2,false);
  for (const s of [-1,1]) {
    caseAndDial(kit,m(W.centerX),LEVEL.waitingRoom+m(68),m(s*156.6),m(4),s<0?0:pi,false);
    const x = m(axis), y = LEVEL.concourse+m(s < 0 ? 35.4 : 31.8), z = m(s*103), r = m(5.2);
    caseAndDial(kit,x,y,z,r,0,true);
    const top = roofHeight(x,z);
    kit.cylinder('iron',x,z,y+r*1.07,top,0.063,0.063,{segments:10,collide:false});
    for (const d of [-1,1]) {
      const a = {x:x+d*r*0.64,y:y+0.82*r,z};
      const b = {x:x+d*0.3,y:y+1.43*r,z};
      kit.bar('iron',a,b,0.066,0.066);
      kit.bar('iron',b,{x,y:b.y,z},0.066,0.066);
      const scroll = new THREE.TorusGeometry(0.22,0.03,5,20);
      kit.add('bronze',scroll.translate(x+d*0.23,y+1.23*r,z));
    }
    if (kit.late && s < 0) {
      const mid = y-m(8.1);
      kit.box('iron',x-m(3.05),mid-m(1.85),z-0.055,x+m(3.05),mid+m(1.85),z+0.055,{collide:false});
      for (const d of [-1,1]) {
        kit.bar('iron',{x:x+d*0.5,y:y-r,z},{x:x+d*0.5,y:mid,z},0.04,0.04);
        const angle = d>0 ? 0 : pi;
        notice(kit,'TIMED BY',axis,mid+m(1.06),s*103+d*0.21,5.95,1.44,angle,'benrus');
        notice(kit,'BENRUS',axis,mid-m(0.72),s*103+d*0.21,5.95,2.1,angle,'benrus');
      }
    }
  }
}
