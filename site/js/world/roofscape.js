// Exterior silhouette from the northwest. These slopes, the service
// roofs and the distant building heights are pictorial fits (view 5).
import * as THREE from 'three';
import { m, LEVEL, WAITING_ROOM as W, CONCOURSE as C } from './plan.js';
import { BARRELS, XWALL, WEST_END, barrelHeight } from './concourse-geometry.js';

const detail={shadow:false,collide:false};
export function roofscape(kit) {
  const cx=W.centerX, east=cx-W.halfWidth-5, west=cx+W.halfWidth+5;
  const eave=LEVEL.waitingRoom+m(W.crown+2);
  const deck=(x0,x1,z0,z1,y)=>kit.box('iron',m(x0),y-0.29,m(z0),m(x1),y,m(z1),detail);
  deck(east,west,-162,162,eave+0.04);
  // Three hipped sections with valleys over the piers.
  const shell=[];
  for(const [lo,hi] of [[-162,-47.67],[-47.67,47.67],[47.67,162]]) {
    const corners=[[east,lo],[west,lo],[west,hi],[east,hi]].map(([x,z])=>[m(x),eave+0.04,m(z)]);
    const apex=[m(cx),eave+m(22),m((lo+hi)/2)];
    corners.forEach((a,i)=>shell.push(...a,...apex,...corners[(i+1)%4]));
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(shell,3));
  g.computeVertexNormals();
  kit.add('iron',g,detail);
  deck(30,east,-161,161,m(60));
  for(const z of [-116,116]) {
    deck(58,east-12,z-28,z+28,m(61));
    deck(70,east-15,z-27,z+28,m(75));
    for(const x of [70,east-16]) kit.box('cityStone',m(x),m(61),m(z-26),m(x+1),m(75),m(z+27),{collide:false});
    for(const side of [-1,1]) kit.box('cityStone',m(70),m(61),m(z+side*27),m(east-15),m(75),m(z+side*27+1),{collide:false});
  }
  deck(west,C.eastWallFace,-160,160,LEVEL.concourse+m(C.eastCornice-0.4));
  deck(C.westWall,785,-160,160,m(36));
  for(const d of [-1,1]) {
    deck(20,785,d*159.9,d*209,m(52));
    kit.box('iron',m(30),m(51.9),m(d*160.7),m(east),m(60),m(d*161),detail);
    for(let x=40;x<769;x+=48) {
      const z=m(d*222);
      kit.cylinder('iron',m(x),z,0,m(15),0.10,0.065,{segments:6,collide:false});
      kit.add('lampGlobe',new THREE.SphereGeometry(0.31,7,5).translate(m(x),m(15.8),z),detail);
    }
  }
  // Distant blocks east of the modeled cross streets, and the chimney
  // cluster south of the shed. No addresses assigned to this skyline.
  for(let row=0;row<3;row++) for(let i=-6;i<=6;i++){
    const x=-530-140*row,z=i*105;
    const h=110+((i+7)*73+row*37)%195;
    kit.box(i%2?'cityBrick':'cityStone',m(x-87),0,m(z),m(x),m(h),m(z+88),{collide:false});
    deck(x-88,x+1,z-1,z+89,m(h+1));
    kit.box('cityStone',m(x-71),m(h),m(z+14),m(x-16),m(h+32),m(z+72),{collide:false});
  }
  kit.box('cityBrick',m(461),0,m(-393),m(546),m(100),m(-316),{collide:false});
  for(const x of [480,521]) for(const z of [-373,-334]) {
    kit.cylinder('graniteShade',m(x),m(z),m(100),m(205),m(7),m(4.9),{segments:14,collide:false});
    kit.cylinder('iron',m(x),m(z),m(201),m(206),m(5.6),m(5.6),{segments:14,collide:false});
  }
}

// Narrow glazed monitors above the three crowns. Keep their frames
// distinct from the lower continuous weather envelope.
export function monitors(kit) {
  const half=m(C.monitorWidth/2), length=WEST_END-XWALL;
  const top=LEVEL.concourse+m(C.crown+C.monitorHeight);
  for(const b of BARRELS) {
    const base=barrelHeight(b,b.zc+half);
    const cap=new THREE.PlaneGeometry(length,half*2).rotateX(-Math.PI/2);
    kit.add('roofGlass',cap.translate(XWALL+length/2,top,b.zc),detail);
    for(const d of [-1,1]) {
      const z=b.zc+d*half;
      const side=new THREE.PlaneGeometry(length,top-base);
      kit.add('roofGlass',side.translate(XWALL+length/2,(top+base)/2,z),detail);
      kit.box('iron',XWALL,top-0.12,z-0.08,WEST_END,top+0.08,z+0.08,detail);
      const x=d<0?XWALL:WEST_END;
      const end=new THREE.PlaneGeometry(half*2,top-base).rotateY(Math.PI/2);
      kit.add('roofGlass',end.translate(x,(top+base)/2,b.zc),detail);
    }
    for(let i=0;i<=24;i++){
      const x=XWALL+length*i/24;
      for(const z of [b.zc-half,b.zc+half]) kit.box('iron',x-0.065,base,z-0.07,x+0.065,top,z+0.07,detail);
      kit.box('iron',x-0.07,top-0.04,b.zc-half,x+0.07,top+0.12,b.zc+half,detail);
    }
  }
}
