import * as THREE from 'three';

export function broadsheet(p,map,width,center,heading=0) {
  const g=new THREE.PlaneGeometry(width,width*.7,8,1);
  const {position,uv}=g.attributes;
  for(let i=0;i<position.count;i++) {
    const x=position.getX(i),y=position.getY(i);
    position.setXYZ(i,x,y*.94,y*-.33+.036*(1-2*Math.abs(x)/width));
  }
  g.computeVertexNormals();
  const q=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),heading);
  p.costumeMap=map;
  p.tex??=[];
  for(const side of [1,-1]) {
    if(side<0) g.scale(-1,1,1).computeVertexNormals();
    let k=p.pos.length/3*2;
    p.put(0xf3ebd9,g,center,[1,1,1],q);
    for(const i of g.index.array) {
      p.tex[k++]=(1315+844*uv.getX(i))/3072;
      p.tex[k++]=1-(1943+604*(1-uv.getY(i)))/2560;
    }
  }
}
