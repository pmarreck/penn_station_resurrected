import * as THREE from 'three';
import { Painted } from './painted.js';
import { poseFigure } from './posed.js';
import { Company, fitting } from './company.js';

const brass=0xd19754, walnut=0x603526;
const unit=x=>Math.min(1,Math.max(0,x));
export function doorOpening(run) {
  if(run.state!=='boarding') return 0;
  const f=unit(Math.min(419-run.until,run.until-3)/1.55);
  return f*f*(3-2*f);
}

function saloon(map,short) {
  const p=new Painted(), riders=new Painted();
  const n=short?7:9;
  for(const s of [-1,1]) {
    for(const [y,z,w,c] of [[2.88,1.24,.45,walnut],[2.92,1.01,.03,brass],[3.18,1.18,.58,0xe8cc95]])
      p.box(c,[0,y,z*s],[2*n+1,.06,w]);
    for(let j=-n;j<=n;j++) {
      const z=.95*s;
      const leather=j%2?0x534034:0x425349;
      p.box(walnut,[j,1.39,z],[.45,.44,.88]);
      p.box(leather,[j,1.63,z],[.56,.12,.93]);
      p.box(leather,[j-.25,1.93,z],[.1,.65,.95]);
      p.box(brass,[j-.25,2.27,z],[.106,.024,.95]);
      if(j%3===0) p.box(walnut,[j,3.02,s*1.27],[.61,.22,.34]);
    }
  }
  for(let j=-6;j<=6;j+=3) {
    p.round(brass,[j,3.15,0],.21,.11);
    p.oval(0xffedbf,[j,3.08,0],[.16,.09,.16]);
  }
  for(const [x,z,cut,face] of [[-4,1.13,'tweed',2],[0,-1.13,'lace',4],[4,-1.13,'frock',0],[-2,-1.13,'tweed',1],[2,1.1,'velvet',3]]) {
    poseFigure(riders,map,{hip:[x,1.79,z],heading:Math.PI/2-.2*z,scale:.98,cut,face,detail:.16});
  }
  return [p.mesh('coach interior',.84),riders.mesh('seated passengers',.84)];
}

// A single skeleton pool serves all three services. The train's local
// +X points toward its head, including the eastbound Long Island set.
export class CoachTraffic {
  constructor(kit) {
    this.map=kit.costumes;
    this.fronts=[];
    this.group=new THREE.Group();
    kit.object(this.group);
    if(this.map) this.company=new Company(this.group,this.map,18);
    this.frustum=new THREE.Frustum();
    this.matrix=new THREE.Matrix4();
    this.bounds=new THREE.Sphere(new THREE.Vector3(),12.6);
  }

  fit(train,x,short) {
    const key=Number(short);
    this.fronts[key]??=saloon(this.map,short);
    const pair=this.fronts[key].map(template=>template.clone());
    for(const mesh of pair) {
      mesh.position.x=x;
      train.add(mesh);
    }
    return pair;
  }

  begin(camera,seconds) {
    this.eye=camera?.position;
    if(camera) this.frustum.setFromProjectionMatrix(this.matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    if(!this.company) return;
    this.company.begin();
    this.company.clock=seconds;
  }

  update({train,service,coaches,doors},run,people) {
    const eye=this.eye;
    const near=train.visible && eye && eye.y<train.position.y+6.5 && Math.abs(eye.z-train.position.z)<14;
    const opening=doorOpening(run);
    const dir=service.direction;
    doors.visible=train.visible && !!eye && Math.abs(eye.z-train.position.z)<14;
    doors.position.x=-opening*1.14;
    for(const [index,{x,door,pair}] of coaches.entries()) {
      const center=this.bounds.center.set(train.position.x+dir*x,train.position.y+2,train.position.z);
      const distance=near?center.distanceToSquared(eye):Infinity;
      const inView=distance<38**2 && this.frustum.intersectsSphere(this.bounds);
      pair[0].visible=inView;
      pair[1].visible=inView && people && distance<22**2;
      if(!near || !people || opening<1 || !this.company) continue;
      // An arrival leaves the car first. Latecomers head in before the
      // closing bell. Phase at each door is a function of timetable time.
      const leave=420-run.until;
      const out=leave<50;
      const t=out?leave-3-index*1.3:37-run.until-index*2;
      const u=out?t:5.5-t;
      if(u<0 || u>27) continue;
      const aisle=Math.max(0,u-2.9);
      const along=Math.max(0,1.2-u)+aisle*1.14;
      const a={i:service.platform*7+index,phase:index*.71,woman:index%2===1,
        x:train.position.x+dir*(door-along),
        y:train.position.y+1.17,z:train.position.z-Math.min(2.43,.24+Math.max(0,u-1.2)*1.32),
        kind:'walk',height:1,cycle:t*.95,heading:(out?0:Math.PI)+(u<1.2?dir*Math.PI/2:u>2.9?-dir*Math.PI/2:Math.PI)};
      const d=(a.x-eye.x)**2+(a.z-eye.z)**2;
      if(d>25**2) continue;
      a.fitting=fitting(a);
      this.company.place(a,d);
    }
  }
}
