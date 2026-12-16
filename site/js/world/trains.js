// A westbound electric and four coaches, or an eastbound suburban set.
// All dimensions of the rolling stock and its finish are estimates (E47).
import * as THREE from 'three';
import { Painted } from './painted.js';
import { m, LEVEL, TRACKS, platformCentersZ } from './plan.js';
import { SERVICES, serviceAt } from '../core/services.js';

const iron=0x292524, roof=0x50433b, brass=0xd0a060, red=0x7c2821;
const axle = new THREE.CylinderGeometry(0.43,0.43,0.14,12).rotateX(Math.PI/2);
const lengths = [m(64),m(80),m(80),m(80),m(80)];

// A recessed, backlit sash with wooden dividers and the railroad name.
// Draw the panels together so that each train needs just two draw calls.
function drawSide(c, suburban, people) {
  c.width=2048; c.height=256;
  const g=c.getContext('2d');
  g.fillStyle=suburban ? '#392722' : '#49171a';
  g.fillRect(0,0,c.width,c.height);
  g.fillStyle='#d9a764';
  for(const y of [7,44,195,238]) g.fillRect(0,y,2048,3);
  g.textAlign='center';
  g.font='bold 30px Georgia,serif';
  g.fillText(suburban ? 'L O N G   I S L A N D' : 'P E N N S Y L V A N I A',1024,36);
  for (const x of [200,1848]) g.fillText('COACH',x,230);
  for (let i=0;i<19;i++) {
    const x=84+100*i;
    g.fillStyle='#371916'; g.fillRect(x-5,55,90,130);
    g.fillStyle='#9b562d'; g.fillRect(x,60,80,120);
    const light=g.createLinearGradient(0,65,0,174);
    light.addColorStop(0,'#ffe7ac');
    light.addColorStop(0.55,'#dfaa65');
    light.addColorStop(1,'#573627');
    g.fillStyle=light; g.fillRect(x+5,64,70,111);
    g.fillStyle='#513124';
    g.fillRect(x+5,90,70,5);
    g.fillRect(x+5,162,40,13);
    if(people && (i%5===2 || i%7===1)) {
      g.fillStyle='#392923';
      g.beginPath(); g.arc(x+40,132,12,0,2*Math.PI); g.fill();
      g.fillRect(x+22,126,36,4); g.fillRect(x+30,116,21,11);
      g.beginPath(); g.ellipse(x+40,170,22,29,0,Math.PI,2*Math.PI); g.fill();
    }
    if(i%6===0) {g.fillStyle='#bc925e';g.fillRect(x+5,64,70,44);}
  }
}

function coachSide(suburban) {
  const c=document.createElement('canvas');
  drawSide(c,suburban,true);
  const map=new THREE.CanvasTexture(c);
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=8;
  return new THREE.MeshStandardMaterial({map, emissiveMap:map, emissive:0xffdfab, emissiveIntensity:0.37});
}

function consist(suburban) {
  const body=new Painted(), panels=[];
  let front=0;
  for (const [i,len] of lengths.entries()) {
    const loco = i===0 && !suburban;
    const paint = loco ? 0x702820 : suburban ? 0x574032 : red;
    const x=front-len/2, half=len/2, w=1.5;
    body.box(iron,[x,0.86,0],[len-0.48,0.52,2.6]);
    body.box(paint,[x,2.14,0],[len-0.21,2.2,2*w]);
    body.box(roof,[x,3.32,0],[len-0.12,0.19,3.09]);
    body.box(iron,[front-len,1,0],[0.45,0.23,0.42]);
    for(const s of [-1,1]) {
      const truck=x+s*(half-2.49);
      body.box(iron,[truck,0.53,0],[3.31,0.43,2.4]);
      for(const d of [-1,1]) {
        for(const end of [-1,1]) body.put(iron,axle,[truck+d*1.04,0.43,end*0.719],[1,1,1]);
        const door = x+d*(half-0.84);
        body.box(iron,[door,2.15,s*1.504],[1.12,2.15,0.046]);
        body.box(paint,[door,2.15,s*1.532],[1.01,2.08,0.025]);
        body.box(0xddaa6d,[door,2.66,s*1.555],[0.69,0.69,0.025]);
        body.box(brass,[door+0.36,1.99,s*1.577],[0.037,0.31,0.041]);
      }
      if (loco) {
        // The paired round-ended cab windows, safety rail and end platform
        // follow the color postcard. The shade of red is an interpretation.
        const side = s*0.92;
        body.oval(brass,[front-0.05,2.48,side],[0.085,0.48,0.35]);
        body.oval(blackGlass,[front-0.027,2.48,side],[0.085,0.448,0.32]);
        body.box(iron,[front+0.2,1.21,side],[0.73,0.14,1.05]);
        for (const t of [0.46,1.36]) body.limb(iron,[front+0.48,1.24,t*s],[front+0.48,2.11,t*s],0.026);
        body.limb(brass,[front+0.48,2.11,s*1.36],[front+0.48,2.11,s*0.46],0.028);
        body.limb(iron,[front+0.48,2.11,s*1.36],[front-0.1,2.11,s*1.36],0.024);
        for(const offset of [-1,1]) {
          const center=x+offset*len/4;
          body.box(blackGlass,[center,2.48,s*1.51],[4.4,1.04,0.06]);
          for(let j=-4;j<=4;j++) body.box(roof,[center,2.48+j*0.11,s*1.56],[4.37,0.039,0.044]);
          body.box(brass,[center,1.58,s*1.519],[1.2,0.29,0.05]);
          body.box(blackGlass,[center+3.12,2.7,s*1.521],[0.76,0.79,0.047]);
        }
        body.box(iron,[x,2.17,s*1.52],[0.21,2.48,0.08]);
      } else {
        panels.push({x,z:s*1.507,len:len-3.18});
        body.box(brass,[x,1.71,s*1.54],[len-3.12,0.049,0.13]);
        body.box(0xe9bb79,[x,3.625,s*0.81],[len-2.88,0.22,0.023]);
        for (let j=-7;j<=7;j++) body.box(roof,[x+j*1.36,3.63,s*0.824],[0.063,0.29,0.048]);
      }
    }
    if (loco) {
      body.box(iron,[front,1.24,0],[0.49,0.18,3]);
      body.box(blackGlass,[front+0.19,1.05,0],[0.45,0.21,0.37]);
      body.box(roof,[front-0.08,2.2,0],[0.13,1.98,0.92]);
      body.box(paint,[front,2.2,0],[0.03,1.91,0.84]);
      body.box(blackGlass,[front+0.02,2.63,0],[0.04,0.78,0.65]);
      body.box(brass,[front+0.04,2.02,0.27],[0.04,0.044,0.17]);
      body.box(iron,[front-0.46,3.38,0],[1.42,0.084,3.11]);
      body.limb(iron,[front-0.31,3.65,0],[front+0.07,3.65,0],0.245);
      body.limb(brass,[front+0.071,3.65,0],[front+0.125,3.65,0],0.219);
      body.oval(0xffefc3,[front,3.65,0],[0.23,0.21,0.21]);
      for(const s of [-1,1]) body.box(roof,[x+s*4.68,3.52,0],[7.6,0.28,2.14]);
    } else {
      body.box(roof,[x,3.58,0],[len-2.74,0.4,1.59]);
      body.box(iron,[x,3.81,0],[len-2.46,0.13,1.92]);
    }
    front-=len+0.24;
  }
  const group=new THREE.Group();
  const sides = new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),coachSide(suburban),panels.length);
  const matrix=new THREE.Matrix4();
  panels.forEach(({x,z,len},i) => {
    matrix.makeRotationY(z<0 ? Math.PI : 0).scale(new THREE.Vector3(len,2.08,1)).setPosition(x,2.17,z);
    sides.setMatrixAt(i,matrix);
  });
  group.add(body.mesh('rolling stock',0.13),sides);
  return { group, sides };
}
const blackGlass=0x181918;

export class Trains {
  constructor(kit) {
    const centers=platformCentersZ();
    this.runs=SERVICES.map(service => {
      const {group:train,sides}=consist(service.direction<0);
      train.rotation.y=service.direction<0 ? Math.PI : 0;
      train.position.y=LEVEL.rail;
      train.position.z=m(centers[service.platform-1]+TRACKS.platformWidth/2+TRACKS.edgeToTrack);
      kit.object(train);
      return { train, service, sides, occupied:true };
    });
  }

  update(seconds, visible, people) {
    return this.runs.map(entry => {
      const { train, service, sides } = entry;
      if (entry.occupied !== people) {
        drawSide(sides.material.map.image,service.direction<0,people);
        sides.material.map.needsUpdate=true;
        entry.occupied=people;
      }
      const run=serviceAt(service,seconds);
      train.visible=visible && run.state!=='away';
      train.position.x=m(service.direction>0 ? 809 : 381)+run.shift*service.direction;
      return { ...run, x:train.position.x, z:train.position.z };
    });
  }
}
