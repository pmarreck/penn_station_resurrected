import * as THREE from 'three';
import { m, TRACKS } from './plan.js';
import { notice } from './notices.js';

const trim={collide:false,shadow:false};

// Flat spear irons behind the lower crossed handrail. Build both faces
// in one strip so there is no transparent sorting or solid infill.
export function palisade(kit,x0,z0,x1,z1,y) {
  const dx=m(x1-x0),dz=m(z1-z0), length=Math.hypot(dx,dz);
  if(length<0.1) return;
  const point=(t,h)=>[m(x0)+t*dx/length,y+h,m(z0)+t*dz/length];
  const count=Math.ceil(length/0.166), verts=[];
  for(let i=0;i<count;i++) {
    const t=(i+0.5)*length/count;
    const p=(u,h)=>point(t+u,h);
    const a=p(-0.013,0), b=p(0.013,0), c=p(0.013,1.77), d=p(-0.013,1.77);
    const l=p(-0.045,1.77),r=p(0.045,1.77),tip=p(0,1.93);
    verts.push(...a,...b,...c,...a,...c,...d,...l,...r,...tip,
      ...a,...c,...b,...a,...d,...c,...l,...tip,...r);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
  geo.computeVertexNormals();
  kit.add('iron',geo,trim);
  for(const h of [0.16,1.59,1.71]) kit.bar('iron',{x:m(x0),y:y+h,z:m(z0)},{x:m(x1),y:y+h,z:m(z1)},0.045,0.04,trim);
}

export function gateHead(kit,x,y,z,zc,side) {
  const gate=Math.round(zc/TRACKS.pitch)+(TRACKS.count-1)/2;
  kit.box('iron',x-0.32,y,z-0.32,x+0.32,y+0.5,z+0.32,{name:'indicator post'});
  kit.cylinder('iron',x,z,y+0.5,y+4.3,0.14,0.11,{segments:10,collide:false});
  const band=(h,w)=>kit.box('iron',x-w,y+h,z-w,x+w,y+h+0.063,z+w,trim);
  band(3.29,0.5); band(3.94,0.5); band(4.24,0.4); band(4.84,0.41);
  for(const d of [-1,1]) {
    kit.bar('iron',{x,y:y+3,z},{x:x+d*0.42,y:y+3.33,z},0.056,0.056,trim);
    kit.bar('iron',{x,y:y+3,z},{x,y:y+3.33,z:z+d*0.42},0.056,0.056,trim);
    const hood=new THREE.CylinderGeometry(0.35,0.35,0.72,14);
    // Hide the bottom half of each arch inside the cornice.
    const pos=hood.attributes.position;
    for(let i=0;i<pos.count;i++){
      if(d<0) pos.setX(i,Math.max(0,pos.getX(i)));
      else pos.setZ(i,Math.min(0,pos.getZ(i)));
    }
    if(d<0) hood.rotateZ(Math.PI/2);
    else hood.rotateX(Math.PI/2);
    kit.add('iron',hood.translate(x,y+4.88,z),trim);
    const number=gate*2+(z<m(zc)?1:2);
    notice(kit,String(number),x/m(1)+d*1.20,y+5.005,z/m(1),1.23,0.77,d*Math.PI/2,'black');
    notice(kit,String(number),x/m(1),y+5.005,z/m(1)+d*1.20,1.23,0.77,d>0?0:Math.PI,'black');
  }
  kit.cylinder('iron',x,z,y+5.19,y+5.41,0.09,0.018,{segments:7,collide:false});
  kit.indicators.add(x,y,z,gate);
  if(z<m(zc)) {
    // Attendant's stool sits to the side of the gate, off the stair axis.
    const sx=x-side*0.24, sz=z-0.66;
    kit.box('iron',sx-0.22,y+0.48,sz-0.22,sx+0.22,y+0.55,sz+0.22,trim);
    for(const a of [-0.17,0.17]) for(const b of [-0.17,0.17])
      kit.box('iron',sx+a-0.023,y,sz+b-0.023,sx+a+0.023,y+0.48,sz+b+0.023,trim);
  }
}
