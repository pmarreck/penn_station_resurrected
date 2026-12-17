// Bake the same tailoring and joint hierarchy into static batches for
// seated passengers, drivers and the fixed parts of working figures.
import * as THREE from 'three';
import { Traveler } from './traveler.js';
import { tailored } from './costume.js';

export function poseFigure(p,map,{cut='tweed',face=0,hip,heading=0,scale=1,detail=0.34,
  lean=0,look=0,reach=0.52,reading=false,standing=false,omit=0,dye=[1,1,1]}) {
  const g=tailored(cut,detail);
  const rig=new Traveler(undefined,g);
  const b=rig.bones;
  rig.mesh.position.set(0,0,0);
  rig.mesh.rotation.y=0;
  b[0].position.set(0,0,0);
  b[1].rotation.set(lean,0,0);
  b[2].rotation.set(look-lean*0.52,0,0);
  for(let i=0;i<2;i++) {
    const a=9+i*3,h=3+i*3;
    b[h].rotation.set(standing?0:-1.52,0,0);
    b[h+1].rotation.x=standing?0:1.33;
    b[h+2].rotation.set(standing?0:0.19,0,0);
    b[a].rotation.set(-reach,0,standing?0:(i?-1:1)*(reading?0.093:0.22));
    b[a+1].rotation.x=standing?-0.16:reading?-1.26:-0.82;
  }
  rig.mesh.updateMatrixWorld(true);
  if(reading) {
    const hand=new THREE.Vector3(0,-0.08,0).applyMatrix4(b[14].matrixWorld);
    const page=(x,y,z)=>new THREE.Vector3(x,hand.y+y,hand.z+z)
      .multiplyScalar(scale).applyAxisAngle(new THREE.Vector3(0,1,0),heading)
      .add(new THREE.Vector3(...hip)).toArray();
    const width=2*hand.x;
    p.box(0xd8cbb3,page(0,0.071,0),[width,0.292,0.009]);
    p.box(0x4a423d,page(0,0.174,0.005),[width*0.8,0.022,0.002]);
    for(const s of [-1,1]) for(let i=0;i<10;i++)
      p.box(0x897e71,page(width*s/4,0.136-i*0.019,0.005),[width*0.41,0.006,0.002]);
  }
  const {position,uv,color,skinIndex}=g.attributes;
  const vertex=new THREE.Vector3();
  for(let i=0;i<position.count;i++) {
    rig.mesh.getVertexPosition(i,vertex);
    position.setXYZ(i,vertex.x,vertex.y,vertex.z);
    if(uv.getY(i)>0.51) uv.setXY(i,uv.getX(i)+face%3*418/1536,uv.getY(i)-Math.floor(face/3)*418/2560);
    else color.setXYZ(i,color.getX(i)*dye[0],color.getY(i)*dye[1],color.getZ(i)*dye[2]);
  }
  if(omit) {
    const ids=[];
    for(let i=0;i<g.index.count;i+=3) {
      const j=g.index.getX(i),a=skinIndex.getX(j);
      if((omit===2&&a>=9)||(omit===1&&a>=12)) continue;
      ids.push(j,g.index.getX(i+1),g.index.getX(i+2));
    }
    g.setIndex(ids);
  }
  g.computeVertexNormals();
  const start=p.pos.length/3;
  p.put(0xffffff,g,hip,[scale,scale,scale],
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),heading));
  p.costumeMap=map;
  p.tex??=[];
  for(let i=0;i<g.index.count;i++) {
    const j=g.index.getX(i),k=i+start;
    p.tex[k*2]=uv.getX(j);
    p.tex[k*2+1]=uv.getY(j);
    for(let c=0;c<3;c++) p.rgb[k*3+c]*=color.getComponent(j,c)*1.23;
  }
}
