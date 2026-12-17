// A short stretch of Seventh Avenue in mixed traffic (E46). The regular
// headways, turnout and vehicle designs are illustrative. Each departure
// is decided at the end of the avenue, so a change of hour never removes a
// carriage from the middle of the street.
import * as THREE from 'three';
import { crowdDensity } from '../audio/acoustics.js';
import { LEVEL, m } from './plan.js';
import { STREET_Z, CURB, FAR_CURB } from './city.js';
import { taxi } from './sixties.js';
import { Painted } from './painted.js';

const brass = 0xd2a349, enamel = 0x682520, black = 0x221c19, wood = 0x814624;
const bay = 0x78432b, saddle = 0x39251b, cream = 0xfad693;
const end = m(STREET_Z);
const ranks = [0.01,0.72,0.32,0.86,0.14,0.58,0.38,0.91];
const mod = (x,n) => ((x%n)+n)%n;

export function streetAt(seconds, visitor, late=false) {
  const traffic = [];
  for (const dir of [-1,1]) {
    const phase = dir > 0 ? 4 : 0;
    const last = Math.floor((seconds-phase)/8);
    for (let k=last-7; k<=last; k++) {
      const t = k*8+phase;
      if (crowdDensity(t/3600) < ranks[mod(k,8)]) continue;
      const distance = (seconds-t)*end/32;
      const heading=late ? -1 : dir;
      const z = heading*(distance-end);
      const horse = !late && mod(k+(dir>0 ? 2 : 0), 5) < 3;
      // Give someone crossing on foot room to pass. The streets are open
      // to the walker, including the roadway and the tram tracks.
      const lane = m(late ? CURB-(dir>0?29:16) : dir>0 ? FAR_CURB+10 : CURB-10);
      const dx = lane-visitor.x;
      const clearance = Math.max(0,1.84-Math.abs(dx));
      const approach = THREE.MathUtils.smoothstep(Math.abs(z-visitor.z),4,14);
      const x = lane + (Math.sign(dx)||dir)*clearance*(1-approach);
      traffic.push({ id: dir+'-'+k, x,z,dir:heading,horse,distance });
    }
  }
  return traffic;
}

function driver(body, y, z) {
  body.oval(black,[0,y,z],[0.24,0.37,0.17]);
  body.oval(0xb17954,[0,y+0.46,z],[0.109,0.14,0.117]);
  body.round(black,[0,y+0.546,z],0.18,0.022);
  body.round(black,[0,y+0.615,z],0.119,0.135);
  for (const s of [-1,1]) {
    body.limb(black,[s*0.19,y+0.12,z],[s*0.13,y+0.03,z+0.39],0.061);
    body.limb(black,[s*0.12,y-0.24,z],[s*0.12,y-0.36,z+0.36],0.09);
    body.oval(black,[s*0.12,y-0.36,z+0.36],[0.09,0.09,0.09]);
    body.limb(black,[s*0.12,y-0.36,z+0.36],[s*0.12,y-0.72,z+0.39],0.073);
    body.oval(black,[s*0.12,y-0.76,z+0.43],[0.08,0.067,0.14]);
    body.oval(0xb17954,[s*0.13,y+0.03,z+0.39],[0.054,0.061,0.077]);
  }
}

function motorcar() {
  const p = new Painted();
  p.box(black,[0,0.49,0],[1.56,0.17,3.34]);
  p.box(enamel,[0,0.84,-0.42],[1.34,0.62,2.29]);
  p.box(enamel,[0,0.86,1.07],[0.9,0.66,0.88]);
  p.box(brass,[0,0.89,1.54],[0.83,0.66,0.086]);
  p.box(black,[0,0.89,1.59],[0.74,0.57,0.027]);
  for (let i=-4;i<=4;i++) p.box(wood,[i*0.077,0.89,1.611],[0.018,0.56,0.017]);
  p.round(brass,[0,1.26,1.48],0.079,0.15);
  for(const s of [-1,1]) {
    p.box(black,[s*0.78,0.44,0],[0.32,0.05,1.49]);
    for (const u of [-1,1]) p.box(black,[s*0.78,0.92,u*1.09],[0.3,0.06,0.81]);
    p.oval(brass,[s*0.57,1.02,1.4],[0.153,0.153,0.142]);
    p.oval(cream,[s*0.57,1.02,1.48],[0.125,0.125,0.081]);
    p.box(brass,[s*0.68,1,-0.48],[0.02,0.025,2.16]);
    for(const z of [-1.42,0.5]) p.round(brass,[s*0.622,1.58,z],0.025,0.98);
  }
  p.box(black,[0,2.08,-0.43],[1.47,0.12,2.2]);
  p.box(black,[0,1.422,-1.46],[1.33,0.68,0.092]);
  driver(p,1.365,-0.03);
  return p.mesh('motorcars');
}

function cab() {
  const p = new Painted();
  p.box(wood,[0,0.61,0],[1.29,0.18,2.91]);
  p.box(black,[0,0.94,-0.34],[1.31,0.7,2.11]);
  p.box(0x223939,[0,1.57,-0.47],[1.28,0.62,1.77]);
  p.box(black,[0,1.99,-0.47],[1.51,0.21,2.04]);
  for (const s of [-1,1]) {
    p.box(brass,[s*0.658,1.21,-0.45],[0.024,0.033,1.97]);
    p.box(black,[s*0.645,1.58,-0.47],[0.025,0.65,0.085]);
    p.round(brass,[s*0.55,1.47,0.556],0.086,0.21);
    p.round(cream,[s*0.55,1.5,0.556],0.088,0.122);
    p.limb(wood,[s*0.41,0.6,1],[s*0.44,1.18,3.29],0.038);
  }
  driver(p,1.48,0.87);
  p.box(black,[0,0.645,1.335],[0.74,0.07,0.27]);
  return p.mesh('horse cabs');
}

function horse() {
  const p = new Painted();
  p.oval(bay,[0,1.26,2.74],[0.33,0.42,0.91]);
  for (const end of [-1,1]) p.oval(bay,[0,1.275,2.74+end*0.56],[0.314,0.381,0.356]);
  p.oval(bay,[0,1.562,3.364],[0.235,0.45,0.247]);
  p.limb(bay,[0,1.34,3.23],[0,1.99,3.62],0.229);
  p.limb(black,[0,1.52,3.093],[0,2.12,3.555],0.089);
  p.oval(bay,[0,1.945,3.683],[0.177,0.199,0.192]);
  p.put(bay,new THREE.CylinderGeometry(0.167,0.12,0.414,10),[0,1.861,3.877],[1,1,1],
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),-0.86));
  p.oval(saddle,[0,1.7,4.039],[0.146,0.127,0.146]);
  p.limb(black,[0,1.49,2.03],[0,1.153,1.789],0.076);
  p.limb(black,[0,1.18,1.798],[0,0.604,1.724],0.089);
  for(const s of [-1,1]) {
    p.put(bay,new THREE.ConeGeometry(0.065,0.226,7),[s*0.083,2.18,3.69],[0.7,1,1],
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),0.29));
    p.oval(black,[s*0.142,1.991,3.797],[0.029,0.03,0.039]);
    p.oval(cream,[s*0.169,2.001,3.805],[0.005,0.006,0.007]);
    p.oval(black,[s*0.111,1.708,4.12],[0.021,0.028,0.024]);
    p.limb(saddle,[s*0.18,1.46,3.09],[s*0.3,1.1,3.33],0.062);
    p.limb(black,[s*0.13,1.52,1.27],[s*0.32,1.57,2.95],0.012);
    p.limb(black,[s*0.32,1.57,2.95],[s*0.164,1.773,3.98],0.012);
    p.limb(black,[s*0.163,1.77,3.98],[s*0.163,2.07,3.631],0.022);
    p.limb(black,[s*0.163,1.77,3.98],[0,1.883,4.09],0.021);
    p.oval(brass,[s*0.164,1.773,3.98],[0.017,0.037,0.037]);
  }
  return p.mesh('bay horses');
}

// Local +Z points toward the horse's nose. Lengths and stride in meters.
const upper = 0.58, lower = 0.42, stride = 2.55, stance = 0.34;
const ankleY = 0.19, ankleZ = -0.055;

function horseLegs(batch) {
  const arm = new Painted(), shin = new Painted(), foot = new Painted();
  arm.put(bay,new THREE.CylinderGeometry(0.126,0.071,upper,8),[0,-upper/2,0],[1,1,1.18]);
  arm.oval(bay,[0,-0.075,0],[0.139,0.237,0.165]);
  arm.oval(saddle,[0,-upper,0],[0.076,0.085,0.081]);
  shin.limb(saddle,[0,0,0],[0,-lower,0],0.049);
  foot.oval(saddle,[0,ankleY,ankleZ],[0.064,0.064,0.068]);
  foot.limb(saddle,[0,ankleY,ankleZ],[0,0.066,0],0.053);
  foot.put(black,new THREE.CylinderGeometry(0.058,0.078,0.092,8),[0,0.046,0],[1,1,1.26]);
  return {
    legs: batch(arm.mesh('forearms and gaskins'),64),
    shins: batch(shin.mesh('cannon bones'),64),
    hooves: batch(foot.mesh('fetlocks and hooves'),64),
  };
}

// Rotate each rigid segment from local -Y onto the line between its joints.
function segment(mesh, frame, part, x, y, z, dy, dz, length) {
  const c = -dy/length, s = -dz/length;
  part.set(1,0,0,x, 0,c,-s,y, 0,s,c,z, 0,0,0,1);
  mesh.setMatrixAt(mesh.count++,part.premultiply(frame));
}

function trot(traffic, distance, side, end) {
  const {frame,part,legs,shins,hooves} = traffic;
  // Diagonal pairs share one beat. Subtract the cab's entire advance
  // during stance, then recover a full stride with zero end velocities.
  const cycle = distance/stride + (side*end>0 ? 0.5 : 0);
  const phase = cycle-Math.floor(cycle);
  const u = Math.max(0,(phase-stance)/(1-stance));
  const reach = stride*(stance/2-phase + u*u*(3-2*u));
  const swing = 16*u*u*(1-u)*(1-u);
  const lift = swing*(end>0 ? 0.235 : 0.19);
  const x = side*0.163, center = 2.74+end*0.62;
  const toe = center+reach;
  part.makeRotationX(swing*(1-u)*0.84).setPosition(x,lift,toe);
  const fy = lift + part.elements[5]*ankleY + part.elements[9]*ankleZ;
  const fz = toe + part.elements[6]*ankleY + part.elements[10]*ankleZ;
  hooves.setMatrixAt(hooves.count++,part.premultiply(frame));

  // Roll the shoulder or hip inside the body as the hoof reaches out.
  // Intersect circles around that pivot and the fetlock. The fore knee
  // folds toward the nose and the hind hock points toward the tail.
  const z = center+0.24*reach + (end<0 ? 0.08 : -0.04);
  const dz = fz-z;
  const extension = upper+lower-(end>0 ? 0.004 : 0.026);
  const y = ankleY+Math.sqrt(extension*extension-dz*dz);
  const dy = fy-y, d2 = dy*dy+dz*dz;
  const along = (upper*upper-lower*lower+d2)/(2*d2);
  const bend = end*Math.sqrt(upper*upper/d2-along*along);
  const ky = dy*along+dz*bend, kz = dz*along-dy*bend;
  segment(legs,frame,part,x,y,z,ky,kz,upper);
  segment(shins,frame,part,x,y+ky,z+kz,dy-ky,dz-kz,lower);
}

function wheel() {
  const p = new Painted();
  p.put(black,new THREE.TorusGeometry(0.93,0.07,5,20),[0,0,0],[1,1,1.38],
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI/2));
  for(let j=0;j<6;j++) {
    const a=j*Math.PI/6, y=0.91*Math.cos(a), z=0.91*Math.sin(a);
    p.limb(wood,[0,y,z],[0,-y,-z],0.035);
  }
  p.limb(brass,[-0.19,0,0],[0.19,0,0],0.153);
  return p.mesh('spoked wheels');
}

function contact() {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2,2).rotateX(-Math.PI/2),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      vertexShader: `
        varying vec2 offset;
        void main() {
          offset = 2.*uv-1.;
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position,1.);
        }`,
      fragmentShader: `
        varying vec2 offset;
        void main() {
          gl_FragColor = vec4(.055,.04,.03,.57*(1.-smoothstep(.25,1.,dot(offset,offset))));
        }`,
    }));
  mesh.name = 'wheel and hoof shadows';
  return mesh;
}

export class Traffic {
  constructor(late=false) {
    this.late=late;
    this.group = new THREE.Group();
    this.group.name = 'Seventh Avenue traffic';
    const batch = (part,n) => {
      const mesh = new THREE.InstancedMesh(part.geometry, part.material,n);
      mesh.name = part.name;
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.group.add(mesh);
      return mesh;
    };
    this.motors = batch(late?taxi():motorcar(),16);
    this.shadows = batch(contact(),32);
    this.frame = new THREE.Matrix4();
    this.part = new THREE.Matrix4();
    if(late) return;
    this.cabs = batch(cab(),16);
    this.horses = batch(horse(),16);
    this.wheels = batch(wheel(),64);
    Object.assign(this,horseLegs(batch));
    this.scale = new THREE.Vector3();
  }

  update(seconds, visitor, enabled) {
    this.group.visible = enabled && visitor.x < m(55);
    if (!this.group.visible) return [];
    for(const mesh of this.group.children) mesh.count=0;
    const frame=this.frame, local=this.part;
    const passing = streetAt(seconds,visitor,this.late);
    for(const v of passing) {
      frame.makeRotationY(v.dir>0 ? 0 : Math.PI).setPosition(v.x,LEVEL.roadway,v.z);
      const body=v.horse ? this.cabs : this.motors;
      body.setMatrixAt(body.count++,frame);
      local.makeScale(1.34,1,2.35).setPosition(0,0.017,0);
      this.shadows.setMatrixAt(this.shadows.count++,local.premultiply(frame));
      if(this.late) continue;
      if (v.horse) {
        // The horse rises between diagonal contacts, independently of the cab.
        const rise = -0.025*Math.cos(4*Math.PI*(v.distance/stride-stance/2));
        local.makeTranslation(0,rise,0);
        this.horses.setMatrixAt(this.horses.count++,local.premultiply(frame));
        local.makeScale(0.72,1,1.62).setPosition(0,0.017,2.74);
        this.shadows.setMatrixAt(this.shadows.count++,local.premultiply(frame));
      }
      for(const s of [-1,1]) for(const e of [-1,1]) {
        const r=v.horse ? (e<0 ? 0.565 : 0.432) : 0.408;
        local.makeRotationX(v.distance/r).scale(this.scale.setScalar(r)).setPosition(s*0.79,r,e*1.09);
        this.wheels.setMatrixAt(this.wheels.count++,local.premultiply(frame));
        if (v.horse) trot(this,v.distance,s,e);
      }
    }
    for (const mesh of this.group.children) mesh.instanceMatrix.needsUpdate=true;
    return passing;
  }
}
