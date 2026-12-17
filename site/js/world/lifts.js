import * as THREE from 'three';
import { Painted } from './painted.js';
import { m, LEVEL, EXIT_CONCOURSE } from './plan.js';
import { notice } from './notices.js';

const shaft=EXIT_CONCOURSE.elevator;
const x=m((shaft.x0+shaft.x1)/2), w=m(shaft.x1-shaft.x0), d=m(shaft.halfWidth);
const high=LEVEL.exitConcourse, low=LEVEL.platform;
const door=.69, gateTime=.68, travel=3.6;
const smooth=t=>t*t*(3-2*t);

function grille() {
  const c=document.createElement('canvas');
  c.width=c.height=128;
  const g=c.getContext('2d');
  g.strokeStyle='#634e36';
  g.lineWidth=9;
  for(let i=0;i<4;i++) {
    g.beginPath();
    g.moveTo(0,0);g.lineTo(128,128);g.moveTo(64,0);g.lineTo(0,64);
    g.lineTo(128,64);g.stroke();
    g.translate(128,0);g.rotate(Math.PI/2);
  }
  g.lineWidth=5;g.strokeStyle='#bd9962';
  g.beginPath();g.arc(64,64,21,0,2*Math.PI);g.stroke();
  const map=new THREE.CanvasTexture(c);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=4;
  return new THREE.MeshStandardMaterial({map,alphaTest:.35,side:THREE.DoubleSide,metalness:.36,roughness:.52});
}

export class Lift {
  constructor(walk,zc) {
    this.z=m(zc);
    this.y=high;
    this.gates=[];
    const face=this.z-d,back=this.z+d,l=x-w/2,r=x+w/2;
    const wall=(a,b,c,e)=>walk.addWall(a,b,c,e,low-.5,high+2.55,'shaft grille');
    wall(l,face,l,back);wall(r,face,r,back);wall(l,back,r,back);
    wall(l,face,x-door,face);wall(x+door,face,r,face);
    for(const level of [low,high])
      this.gates.push(walk.addWall(x-door,face,x+door,face,level-.4,level+2.25,'elevator gate'));
    this.floor=walk.addRectFloor(l,face,r,back,high,'exit concourse elevator');
    this.floor.at=()=>this.y;
    this.floor.restore=y=>this.restore(y);
    this.restore(high);
    this.locked=false;
  }

  restore(y) {
    this.y=y;
    this.busy=false;
    this.locked=true;
    if(y>low && y<high) this.start(y>=(high+low)/2?high:low,true);
    this.doors(1);
  }

  start(target,occupied) {
    this.target=target;
    this.from=this.y;
    this.elapsed=0;
    this.busy=true;
    this.occupied=occupied;
  }

  doors(open) {
    this.open=open;
    this.gates.forEach((wall,i)=>{
      const level=i?high:low;
      wall.y1=this.y===level && open===1?wall.y0:level+2.55;
    });
  }

  advance(p,dt) {
    const front=this.z-d;
    const within=Math.abs(p.x-x)<w/2 && p.z>front && p.z<this.z+d;
    const riding=within && Math.abs(p.y-this.y)<.06;
    if(!this.busy) {
      if(p.z<front-.3 || !within && Math.abs(p.x-x)>w/2) this.locked=false;
      if(!within && Math.abs(p.x-x)<1.45 && p.z<front && p.z>front-3.2) {
        const level=Math.abs(p.y-low)<.1?low:Math.abs(p.y-high)<.1?high:null;
        if(level!==null && level!==this.y) this.start(level,false);
      }
      if(riding && !this.locked && p.z>front+.58) this.start(this.y===low?high:low,true);
    }
    if(!this.busy) return;
    this.elapsed+=dt;
    const t=this.elapsed;
    const f=smooth(Math.min(1,Math.max(0,(t-gateTime)/travel)));
    this.y=f===1?this.target:this.from+(this.target-this.from)*f;
    if(this.occupied && riding) p.y=this.y;
    this.doors(Math.min(1,Math.max(0,1-t/gateTime,(t-travel-gateTime)/gateTime)));
    if(t>=travel+2*gateTime) {
      this.busy=false;
      this.locked=this.occupied && riding;
      this.doors(1);
    }
  }
}

export function installLifts(kit,open) {
  const lifts=open.map(z=>new Lift(kit.walk,z));
  kit.walk.lifts=lifts;
  const iron=0x302d2a,trim=0x96784e;
  const car=new Painted(),frame=new Painted();
  car.box(0x62422a,[0,-.064,0],[w-.04,.128,2*d-.04]);
  car.box(iron,[0,2.285,0],[w-.04,.1,2*d-.04]);
  car.box(0xffebbc,[0,2.207,0],[.81,.055,.47]);
  for(const s of [-1,1]) {
    car.box(trim,[s*(w/2-.16),1,0],[.04,.05,2*d-.2]);
    for(const t of [-1,1]) car.box(iron,[s*(w/2-.105),1.1,t*(d-.085)],[.069,2.2,.072]);
  }
  car.box(trim,[0,1,d-.14],[w-.24,.045,.05]);
  const cab=car.mesh('lift car',.39);
  const planes=[];
  const batch=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),grille(),lifts.length*14);
  const mat=new THREE.Matrix4(),scale=new THREE.Vector3();
  function panel(px,y,z,width,h,side=false) {
    mat.makeRotationY(side?Math.PI/2:0).scale(scale.set(width,h,1)).setPosition(px,y,z);
    batch.setMatrixAt(planes.length,mat);
    planes.push(width);
  }
  batch.material.map.repeat.set(8,9);
  for(const lift of lifts) {
    const z=lift.z;
    lift.mesh=kit.object(cab.clone());
    lift.mesh.position.set(x,high,z);
    for(const s of [-1,1]) {
      for(const t of [-1,1]) frame.box(iron,[x+s*w/2,(low+high+2.54)/2,z+t*d],[.117,high-low+2.54,.117]);
      frame.box(iron,[x+s*door,(low+high+2.54)/2,z-d],[.085,high-low+2.54,.11]);
    }
    lift.gateIndex=planes.length;
    for(const y of [low,high]) {
      panel(x,y+1.12,z-d,door*2,2.24);
      for(const s of [-1,1]) {
        panel(x+s*(w/2+door)/2,y+1.12,z-d,w/2-door,2.24);
        panel(x+s*w/2,y+1.12,z,2*d,2.24,true);
      }
      panel(x,y+1.12,z+d,w,2.24);
      const cap=y===low?high-.48:high+2.57;
      for(const s of [-1,1]) {
        frame.box(iron,[x,(cap+y+2.24)/2,z+s*d],[w+.05,cap-y-2.24,.063]);
        frame.box(iron,[x+s*w/2,(cap+y+2.24)/2,z],[.064,cap-y-2.24,2*d]);
      }
      for(const a of [.08,2.23]) {
        frame.box(trim,[x,y+a,z+d],[w,.037,.13]);
        for(const s of [-1,1]) frame.box(trim,[x+s*w/2,y+a,z],[.13,.037,2*d]);
      }
      frame.box(iron,[x,y+2.14,z-d-.034],[door*2+.06,.245,.047]);
      notice(kit,y===low?'↑  EXIT CONCOURSE':'↓  PLATFORM '+(6+Math.round(z/m(51))),604.75,y+2.111,z/m(1)-shaft.halfWidth-.23,6.8,.85,Math.PI,'black');
    }
  }
  const fixed=kit.object(frame.mesh('lift surrounds'));
  kit.object(batch);
  batch.frustumCulled=false;
  return (player,dt)=>{
    const visible=player.y<LEVEL.concourse-1 && Math.abs(player.x-x)<53;
    batch.visible=fixed.visible=visible;
    for(const lift of lifts) {
      lift.advance(player,dt);
      lift.mesh.visible=visible && Math.abs(player.z-lift.z)<13;
      lift.mesh.position.y=lift.y;
      for(const [i,y] of [low,high].entries()) {
        const width=door*2*(1-.975*(lift.y===y?lift.open:0)),id=lift.gateIndex+6*i;
        if(planes[id]===width) continue;
        mat.makeScale(width,2.24,1).setPosition(x-door+width/2,y+1.12,lift.z-d);
        batch.setMatrixAt(id,mat);
        planes[id]=width;
        batch.instanceMatrix.needsUpdate=true;
      }
    }
  };
}
