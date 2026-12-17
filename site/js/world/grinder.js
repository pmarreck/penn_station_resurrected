// A traveling organ cart and its player. +Z faces the audience at the curb.
// Both the Web Audio panner and these pipes use the same station coordinates.
import * as THREE from 'three';
import { ORGAN, onAvenue } from '../audio/organ.js';
import { Painted } from './painted.js';
import { poseFigure } from './posed.js';

const wood=0x773622, gold=0xd5a14d, green=0x173839, black=0x211a18;
const glove=0x643423, cuff=0xe3d2ab;

function cart(p) {
  p.box(wood,[0,0.87,0],[0.92,0.98,0.5]);
  p.box(green,[0,0.96,0.25],[0.86,0.73,0.04]);
  for(const y of [0.404,0.59,1.334,1.392]) {
    p.box(wood,[0,y,0],[1.02,0.049,0.59]);
    p.box(gold,[0,y+0.026,0],[1,0.009,0.58]);
  }
  for(const y of [0.462,0.532]) p.box(gold,[0,y,0.252],[0.859,0.006,0.008]);
  for(const s of [-1,1]) {
    const x=s*0.462;
    for(const z of [-0.182,0.182]) p.box(gold,[x,0.974,z],[0.009,0.616,0.009]);
    for(const y of [0.667,1.282]) p.box(gold,[x,y,0],[0.009,0.009,0.372]);
    for(const y of [0.65,1.272]) p.round(gold,[s*0.412,y,0.275],0.039,0.059);
    for(let j=0;j<6;j++) {
      const a=j*Math.PI/3;
      p.oval(gold,[s*(0.233+0.069*Math.sin(a)),1.196+0.069*Math.cos(a),0.274],
        [0.021,0.021,0.012]);
    }
    p.oval(gold,[s*0.233,1.196,0.274],[0.042,0.042,0.015]);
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
    p.put(black,new THREE.TorusGeometry(0.247,0.023,6,24),[x,0.27,0.107],[1,1,1],rot);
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

function musician(p,map) {
  poseFigure(p,map,{cut:'tweed',face:1,hip:[-0.83,0.915,-0.31],
    standing:true,detail:0.5,omit:1,reach:0.012,dye:[0.61,0.52,0.39]});
}

// Shoulder, crank axis and wrist lie in one vertical plane. Solve the
// elbow on the rearward side of the chord, keeping both sleeve lengths.
export function crankPose(angle) {
  const y=1.055+0.119*Math.cos(angle), z=0.119*Math.sin(angle);
  const dy=y-1.348, dz=z+0.31, len=Math.hypot(dy,dz);
  const bend=Math.sqrt(0.314**2-len**2/4)/len;
  return {y,z,ey:1.348+dy/2-dz*bend,ez:-0.31+dz/2+dy*bend};
}

function sleeve(p,map,fore) {
  const rows=fore?[[.252,.047],[.246,.051],[.227,.05],[.156,.048],[.117,.051],[.09,.055],
    [.062,.052],[.042,.061],[0,.055],[-.034,.03],[-.045,.001]]:
    [[.367,.001],[.354,.034],[.323,.056],[.29,.057],[.261,.052],[.242,.057],[.226,.055],
      [.11,.055],[.028,.062],[-.025,.061],[-.052,.044],[-.064,.001]];
  const g=new THREE.LatheGeometry(rows.map(([y,r])=>new THREE.Vector2(r,-y)),20);
  const {position,uv}=g.attributes;
  for(let i=0;i<position.count;i++) {
    const y=position.getY(i),a=uv.getX(i)*Math.PI*2;
    position.setY(i,y+.007*Math.cos(a*2+y*22));
  }
  g.computeVertexNormals();
  p.put(0xcdb99f,g,[0,0,0],[1,1,1.06]);
  p.costumeMap=map;
  p.tex=[];
  for(const i of g.index.array)
    p.tex.push((2248+288*uv.getX(i))/3072,1-(1306+614*(1-uv.getY(i)))/2560);
}

export class Grinder {
  constructor(walk,map) {
    const p=new Painted();
    cart(p);
    musician(p,map);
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
    sleeve(arm,map,false);
    sleeve(fore,map,true);
    for(let j=0;j<3;j++) fore.oval(black,[-.049,-.23+j*.019,0],[.004,.007,.007]);
    fore.round(cuff,[0,-0.256,0],0.054,0.027);
    fore.oval(glove,[0,-.302,-.013],[.047,.056,.039]);
    for(let j=0;j<4;j++) {
      const x=(j-1.5)*.021;
      const y=-.338+.004*Math.abs(j-1);
      fore.oval(0x743e27,[x,y,.004],[.012,.022,.03]);
      fore.oval(glove,[x,y+.016,.025],[.011,.026,.013]);
    }
    fore.oval(0x794329,[-.033,-.294,.023],[.019,.034,.019]);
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
