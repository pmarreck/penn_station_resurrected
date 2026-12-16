// Gibbs, pp. 267–268. A master clock fed the public dials. The dimensions
// of the arch-mounted cases are estimates from HABS NY-5471-9 and -8.
import * as THREE from 'three';
import { m, LEVEL, WAITING_ROOM as W, CONCOURSE as C } from './plan.js';
import { arcade, MAIN_Z, XC } from './concourse-geometry.js';
import { tube } from './stair-rails.js';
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
  // The cornice projects 1.2 m over the portal. Seat the whole case
  // forward of it on a bronze drum, clear of the projecting keystone.
  const wall = m(W.centerX+W.halfWidth), center = LEVEL.waitingRoom+m(63);
  tube(kit,'bronze',{x:wall,y:center,z:0},{x:wall-1.39,y:center,z:0},m(5.5),36);
  caseAndDial(kit,wall-1.62,center,0,m(7.5),-pi/2,false);
  const {radius,spring:y} = arcade(...C.endWallX.map(m));
  for (const s of [-1,1]) {
    caseAndDial(kit,m(W.centerX),LEVEL.waitingRoom+m(68),m(s*156.6),m(4),s<0?0:pi,false);
    const x = XC, z = s<0 ? MAIN_Z[0] : MAIN_Z[3], r = m(5.2);
    caseAndDial(kit,x,y,z,r,0,true);
    // HABS 8 and 9. Three pipes terminate at the two springers and
    // crown of this arch. A sleeve connects both webs at each socket.
    for (const [dx,dy] of [[-1,0],[1,0],[0,1]]) {
      const at=t=>({x:x+t*dx,y:y+t*dy,z});
      tube(kit,'iron',at(1.09*r),at(radius),0.092);
      tube(kit,'ironLight',at(1.1*r),at(1.1*r+0.20),0.143,12,true);
      const end=at(radius);
      tube(kit,'iron', {...end,z:z-0.21},{...end,z:z+0.21},0.154,12,true);
    }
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
        notice(kit,'TIMED BY',axis,mid+m(1.06),z/m(1)+d*0.21,5.95,1.44,angle,'benrus');
        notice(kit,'BENRUS',axis,mid-m(0.72),z/m(1)+d*0.21,5.95,2.1,angle,'benrus');
      }
    }
  }
}
