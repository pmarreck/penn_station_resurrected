// Waiting room, E54. Architectural details shared by the two dates.
// The leaf profiles follow the silhouette in HABS NY-5471-6.
import * as THREE from 'three';
import { relief } from './sculpture.js';
import { surface } from './profiles.js';
import { m, LEVEL, WAITING_ROOM as W, GRAND_STAIR, PASSAGE } from './plan.js';

const y = h => LEVEL.waitingRoom+m(h);
const stone = 'travertine', shadow = 'travertineDark';
const pi = Math.PI;
const decor = {collide:false};

// A broad folded leaf, its midrib projecting and its tip curling back.
export function acanthus(kit,x,z,base,r,h) {
  const low=kit.quality==='low';
  // Curl each blade out from the bell. Flutes on either side of the
  // spine meet successive lobes, with a deeper cut at their junctions.
  const profile=[[0,0.925,0.057],[0.12,0.975,0.146],[0.21,1.033,0.241],
    [0.24,1.07,0.134],[0.32,1.115,0.247],[0.335,1.163,0.098],
    [0.398,1.237,0.207],[0.444,1.357,0.143],[0.419,1.454,0.118],[0.348,1.487,0.012]];
  const ribs=low?[-1,0,1]:[-1,-0.48,0,0.48,1];
  for(let row=0;row<2;row++) for(let k=0;k<12;k++) {
    const angle=(k+row*0.5)*pi/6;
    const rows=profile.map(([dy,rad,w])=>ribs.map(s=>{
      const a=angle+s*w;
      const fold=s===0?0.099:Math.abs(s)===1?0.027:-0.033;
      const radius=(rad+0.116*row+fold)*r;
      return [x+radius*Math.sin(a),base+h*(0.046+row*0.31+dy+0.033*Math.abs(s)),z+radius*Math.cos(a)];
    }));
    relief(kit,surface(rows,false),(_,y,z,i)=>{
      const j=Math.floor(i/ribs.length);
      return [314+93*ribs[i%ribs.length],(row?368:545)-j*25];
    });
  }
  // Paired volutes rise on stems, then tighten into a spiral beneath
  // the corners of the abacus.
  for(let k=0;k<4;k++) for(const sign of [-1,1]) {
    const a=k*pi/2;
    const local=(u,v,d)=>new THREE.Vector3(x+r*(u*Math.cos(a)+d*Math.sin(a)),
      base+h*v,z+r*(d*Math.cos(a)-u*Math.sin(a)));
    const stem=[local(sign*0.36,0.51,1.03),local(sign*0.61,0.68,1.26)];
    for(let j=0;j<=20;j++){
      const t=j/20, rot=pi*(0.88-2.56*t), radius=0.28-0.257*t;
      stem.push(local(sign*(1.169+radius*Math.cos(rot)),0.784+radius*Math.sin(rot)*r/h,1.309+0.086*t));
    }
    kit.add(stone,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(stem),low?12:21,0.066*r,low?4:6,false));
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
