// Waiting room, E54. Architectural details shared by the two dates.
// The leaf profiles follow the silhouette in HABS NY-5471-6.
import * as THREE from 'three';
import { m, LEVEL, WAITING_ROOM as W, GRAND_STAIR, PASSAGE } from './plan.js';

const y = h => LEVEL.waitingRoom+m(h);
const stone = 'travertine', shadow = 'travertineDark';
const pi = Math.PI;
const decor = {collide:false};

// A broad folded leaf, its midrib projecting and its tip curling back.
export function acanthus(kit,x,z,base,r,h) {
  const points=[];
  for (let row=0;row<2;row++) for(let k=0;k<12;k++) {
    const angle=(k+row*0.5)*pi/6;
    const profile = [[0,0.93,0.13],[0.16,1.04,0.23],[0.21,1.08,0.14],[0.26,1.13,0.24],[0.32,1.19,0.11],[0.36,1.22,0.19],[0.46,1.36,0.12],[0.35,1.49,0.035]];
    const ring = profile.map(([dy,rad,w])=>[-1,0,1].map(s=>{
      const a=angle+s*w, radius=(rad+0.09*row+(s===0?0.08:0))*r;
      return [x+radius*Math.sin(a),base+h*(0.12+row*0.3+dy),z+radius*Math.cos(a)];
    }));
    for(let i=1;i<ring.length;i++) for(let j=0;j<2;j++) {
      const [a,b]=ring[i-1].slice(j),[c,d]=ring[i].slice(j);
      points.push(...a,...b,...c,...b,...d,...c);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  g.computeVertexNormals();
  kit.add('travertineColumn',g);
  for(let k=0;k<8;k++) {
    const a=(k+0.5)*pi/4;
    const scroll=new THREE.TorusGeometry(0.17*r,0.064*r,4,12);
    kit.add(stone,scroll.rotateY(a).translate(x+1.28*r*Math.sin(a),base+h*0.79,z+1.28*r*Math.cos(a)));
  }
}

// Concentric archivolts, springing moldings and a projecting keystone.
function portal(kit,wall,dir,r,top) {
  const spring = top-r;
  for(const [key,extra,width,depth] of [[stone,0,1.1,0.52],[shadow,1.1,0.6,0.76],[stone,1.7,1.25,0.96]]) {
    const ring=new THREE.RingGeometry(m(r+extra),m(r+extra+width),48,1,0,pi);
    kit.add(key,ring.rotateY(dir*pi/2).translate(m(wall+dir*depth),y(spring),0));
    for(const s of [-1,1]) {
      kit.box(key,m(wall),y(0),s*m(r+extra),m(wall+dir*depth),y(spring),s*m(r+extra+width),decor);
    }
  }
  for(const s of [-1,1]) {
    for(const [dy,w,d] of [[0,6.4,1.65],[-1.1,5.5,1.24],[-2.4,5,1]]) {
      kit.box(stone,m(wall),y(spring+dy-0.85),s*m(r),m(wall+dir*d),y(spring+dy),s*m(r+w),decor);
    }
  }
  kit.box(shadow,m(wall),y(top-0.4),m(-1.75),m(wall+dir*1.5),y(top+3.4),m(1.75),decor);
  for(const s of [-1,1]) {
    const curl = new THREE.TorusGeometry(m(0.78),m(0.22),5,16);
    kit.add(stone,curl.rotateY(dir*pi/2).translate(m(wall+dir*1.55),y(top+1.85),s*m(0.91)));
  }
}

// A glazed fanlight above the west passage. Leave clear doorways below.
function screen(kit,wall) {
  const x=m(wall+2.2), r=m(PASSAGE.halfWidth), spring=y(PASSAGE.height-2)-r;
  const glass=new THREE.CircleGeometry(r,48,0,pi);
  kit.add('windowGlass',glass.rotateY(-pi/2).translate(x,spring,0),{shadow:false});
  kit.box('bronze',x-0.15,y(14),-r,x+0.17,y(15.5),r,decor);
  kit.box('interiorGlass',x-0.025,y(15.5),-r,x+0.025,spring,r,{...decor,shadow:false});
  for(let k=-8;k<=8;k++) {
    const z=r*k/9,w=k%3===0?0.105:0.033;
    kit.box('bronze',x-0.09,y(15.5),z-w,x+0.09,spring+Math.sqrt(r*r-z*z),z+w,decor);
  }
  for(let k=-1;k<=3;k++) {
    const t=r*k/4, extent=k<0?r:Math.sqrt(r*r-t*t);
    kit.box('bronze',x-0.1,spring+t-0.045,-extent,x+0.1,spring+t+0.045,extent,decor);
  }
}

export function hallDetails(kit,east,west) {
  portal(kit,east,1,GRAND_STAIR.halfWidth+3,W.pedestal+W.columnHeight);
  portal(kit,west,-1,PASSAGE.halfWidth,PASSAGE.height-2);
  screen(kit,west);
  for (const [wall,s] of [[east,1],[west,-1]]) {
    for(const z of W.columnZ) {
      const front=wall+s*12.5;
      for(const [h,w,d] of [[71,6.2,0.5],[72,6.7,1],[81,6.3,0.9],[83,6.8,1.3]]) {
        kit.box(stone,m(wall),y(h),m(z-w),m(front+s*d),y(h+0.9),m(z+w),decor);
      }
      for(let k=-5;k<=5;k++) {
        kit.box(shadow,m(front),y(79.6),m(z+k-0.32),m(front+s*0.8),y(81),m(z+k+0.32),decor);
      }
    }
  }
}

export function windowBars(kit,axis,at,c,spring,r,s) {
  const bar=(u,v,w,h,d)=>{
    const a=at-d,b=at+d;
    if (axis==='x') kit.box('bronze',a,spring+v,c+u,b,spring+v+h,c+u+w,decor);
    else kit.box('bronze',c+u,spring+v,a,c+u+w,spring+v+h,b,decor);
  };
  // Five lights. Further divide each into four slender panes.
  for(let i=1;i<20;i++) {
    const u=r*(i/10-1),major=i%4===0,w=major?0.17:0.025;
    bar(u-w,0,2*w,Math.sqrt(r*r-u*u),major?0.29:0.05);
  }
  for(let i=0;i<8;i++) {
    const v=i*r/8,half=Math.sqrt(r*r-v*v);
    bar(-half,v,2*half,i===0?0.22:0.055,0.08);
  }
  const arch = new THREE.RingGeometry(r-0.21,r,48,1,0,pi);
  if(axis==='x') arch.rotateY(-s*pi/2).translate(at-s*0.1,spring,c);
  else arch.rotateY(s>0?pi:0).translate(c,spring,at-s*0.1);
  kit.add('bronze',arch);
}
