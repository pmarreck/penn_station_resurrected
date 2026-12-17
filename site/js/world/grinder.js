// A traveling organ cart and its player. +Z faces the audience at the curb.
// Both the Web Audio panner and these pipes use the same station coordinates.
import * as THREE from 'three';
import { ORGAN, onAvenue } from '../audio/organ.js';
import { Painted } from './painted.js';
import { shell } from './profiles.js';
import { portrait } from './portraits.js';

const wood=0x773622, gold=0xd5a14d, green=0x173839, black=0x211a18;
const wool=0x504237, skin=0xb17e59, cuff=0xe3d2ab;
const unit=[1,1,1];

function cart(p) {
  p.box(wood,[0,0.87,0],[0.92,0.98,0.5]);
  p.box(green,[0,0.96,0.25],[0.86,0.73,0.04]);
  for(const y of [0.404,0.59,1.334,1.392]) {
    p.box(wood,[0,y,0],[1.02,0.049,0.59]);
    p.box(gold,[0,y+0.026,0],[1,0.009,0.58]);
  }
  for(let i=-8;i<=8;i++) {
    const x=i*0.043, h=0.59-0.031*Math.abs(i);
    p.round(i%2 ? 0xd8bd84 : 0xac7940,[x,0.64+h/2,0.288],0.019,h);
    p.box(black,[x,0.711,0.306],[0.028,0.019,0.004]);
    p.round(gold,[x,0.654,0.288],0.021,0.029);
  }
  for(const s of [-1,1]) {
    p.round(gold,[s*0.412,0.962,0.275],0.029,0.7);
    p.box(black,[s*0.33,0.22,-0.198],[0.05,0.44,0.05]);
    const rot=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI/2);
    const x=s*0.493;
    p.put(black,new THREE.TorusGeometry(0.247,0.023,6,24),[x,0.27,0.107],unit,rot);
    for(let k=0;k<6;k++) {
      const a=k*Math.PI/6,y=0.24*Math.cos(a),z=0.24*Math.sin(a);
      p.limb(wood,[x,0.27-y,0.107-z],[x,0.27+y,0.107+z],0.012);
    }
    p.limb(gold,[0,0.27,0.107],[s*0.536,0.27,0.107],0.047);
    p.limb(wood,[s*0.34,0.398,0.107],[s*0.34,0.27,0.107],0.044);
  }
  p.round(wood,[0,1.43,0.11],0.133,0.057);
  p.round(black,[0,1.46,0.11],0.118,0.005);
  for(let i=0;i<5;i++) p.round(gold,[0.078*Math.cos(i*2),1.465,0.11+0.05*Math.sin(i*2)],0.016,0.006);
}

function musician(p) {
  p.origin.makeTranslation(-0.83,0,-0.31);
  for(const s of [-1,1]) {
    p.oval(black,[s*0.12,0.063,0.05],[0.078,0.073,0.156]);
    p.limb(0x353034,[s*0.12,0.083,0],[s*0.092,0.88,0],0.088);
  }
  p.put(wool,shell([[0.71,0.231,0.151],[1,0.174,0.128],[1.36,0.21,0.134],[1.43,0.19,0.104],[1.469,0.083,0.064]]),[0,0,0],unit);
  p.oval(wool,[-0.19,1.35,0],[0.082,0.091,0.082]);
  p.limb(wool,[-0.19,1.37,0],[-0.252,1.055,-0.05],0.073);
  p.limb(wool,[-0.252,1.055,-0.05],[-0.227,0.802,0.081],0.062);
  p.oval(skin,[-0.227,0.759,0.102],[0.043,0.084,0.051]);
  p.oval(wool,[0.2,1.348,0],[0.081,0.092,0.085]);
  const face=portrait(false,1).geometry;
  const {region,color}=face.attributes;
  const start=p.rgb.length;
  p.put(0xffffff,face,[0,1.577,0],unit);
  for(let i=0;i<region.count;i++) {
    const tint=new THREE.Color(region.getX(i)===1?skin:region.getX(i)===2?0x705942:0xffffff);
    p.rgb[start+i*3]*=color.getX(i)*tint.r;
    p.rgb[start+i*3+1]*=color.getY(i)*tint.g;
    p.rgb[start+i*3+2]*=color.getZ(i)*tint.b;
  }
  p.oval(black,[0,1.683,0.086],[0.091,0.012,0.096]);
  p.oval(0x57463b,[0,1.714,0.013],[0.128,0.065,0.132]);
  p.origin.identity();
}

// Shoulder, crank axis and wrist lie in one vertical plane. Solve the
// elbow on the rearward side of the chord, keeping both sleeve lengths.
export function crankPose(angle) {
  const y=1.055+0.119*Math.cos(angle), z=0.119*Math.sin(angle);
  const dy=y-1.348, dz=z+0.31, len=Math.hypot(dy,dz);
  const bend=Math.sqrt(0.314**2-len**2/4)/len;
  return {y,z,ey:1.348+dy/2-dz*bend,ez:-0.31+dz/2+dy*bend};
}

export class Grinder {
  constructor(walk) {
    const p=new Painted();
    cart(p);
    musician(p);
    this.body=p.mesh('Seventh Avenue organ grinder',0.1);
    this.body.position.set(ORGAN.x,0,ORGAN.z);
    this.body.rotation.y=-Math.PI/2;
    this.clearance=walk.addCircle(ORGAN.x,ORGAN.z,0.59,0,1.5,'organ cart');
    this.player=walk.addCircle(ORGAN.x+0.31,ORGAN.z-0.83,0.31,0,1.8,'musician');
    const handle=new Painted();
    handle.limb(gold,[-0.46,0,0],[-0.548,0,0],0.024);
    handle.limb(gold,[-0.548,0,0],[-0.548,0.119,0],0.017);
    handle.limb(black,[-0.548,0.119,0],[-0.71,0.119,0],0.018);
    this.crank=handle.mesh('crank');
    this.crank.position.y=1.055;
    const arm=new Painted(), fore=new Painted();
    arm.limb(wool,[0,0,0],[0,-0.314,0],0.072);
    arm.oval(wool,[0,-0.314,0],[0.07,0.07,0.07]);
    fore.limb(wool,[0,0,0],[0,-0.257,0],0.063);
    fore.round(cuff,[0,-0.256,0],0.054,0.027);
    fore.oval(skin,[0,-0.313,0],[0.054,0.065,0.051]);
    this.arm=arm.mesh('upper sleeve');
    this.fore=fore.mesh('crank hand');
    this.arm.position.set(-0.63,1.348,-0.31);
    this.body.add(this.arm,this.fore,this.crank);
  }

  update(hour,enabled,angle) {
    const here=enabled && onAvenue(hour);
    this.body.visible=here;
    this.clearance.y1=this.player.y1=here?1.8:0;
    if(!here) return;
    const {y,z,ey,ez}=crankPose(angle);
    this.crank.rotation.x=angle;
    this.arm.rotation.x=Math.atan2(-0.31-ez,1.348-ey);
    this.fore.position.set(-0.63,ey,ez);
    this.fore.rotation.x=Math.atan2(ez-z,ey-y);
  }
}
