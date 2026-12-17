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
import { motorcar, cab } from './coachwork.js';
import { horse } from './bay.js';
import { shell } from './profiles.js';

const brass = 0xd2a349, black = 0x221c19, wood = 0x814624;
const saddle = 0x352421;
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

// Local +Z points toward the horse's nose. Lengths and stride in meters.
const upper = 0.58, lower = 0.42, stride = 2.55, stance = 0.34;
const ankleY = 0.19, ankleZ = -0.055;

function horseLegs(batch) {
  const arm = new Painted(), shin = new Painted(), foot = new Painted();
  arm.put(0x65341f,shell([[-upper,0.066,0.066],[-0.5,0.065,0.078],
    [-0.39,0.082,0.11],[-0.29,0.119,0.142],[-0.11,0.148,0.177],[0.08,0.122,0.153],
    [0.18,0.062,0.089]],10),[0,0,0],[1,1,1]);
  arm.oval(saddle,[0,-upper,0],[0.076,0.085,0.081]);
  shin.put(0x2d211f,shell([[-lower,0.054,0.057],[-0.361,0.058,0.064],
    [-0.31,0.044,0.052],[-0.19,0.041,0.049],[-0.08,0.05,0.055],[0,0.064,0.066]],9),[0,0,0],[1,1,1]);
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
  p.put(wood,new THREE.TorusGeometry(0.851,0.041,4,20).rotateY(Math.PI/2),
    [0,0,0],[1.51,1,1]);
  p.limb(black,[-0.117,0,0],[0.117,0,0],0.201);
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
  constructor(late=false, assets={}) {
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
    this.motors = batch(late?taxi():motorcar(assets.map),16);
    this.shadows = batch(contact(),32);
    this.frame = new THREE.Matrix4();
    this.part = new THREE.Matrix4();
    this.view=new THREE.Frustum();
    this.bounds=new THREE.Sphere(new THREE.Vector3(),3.6);
    if(late) return;
    this.cabs = batch(cab(assets.map),16);
    this.horses = batch(horse(assets.bay),16);
    this.wheels = batch(wheel(),64);
    Object.assign(this,horseLegs(batch));
    this.scale = new THREE.Vector3();
  }

  update(seconds, visitor, enabled, camera) {
    this.group.visible = enabled && visitor.x < m(55);
    if (!this.group.visible) return [];
    for(const mesh of this.group.children) mesh.count=0;
    const frame=this.frame, local=this.part;
    const passing = streetAt(seconds,visitor,this.late);
    // Keep sound and time continuous behind the viewer, submitting only
    // the vehicles whose entire rig could reach the picture.
    if(camera) this.view.setFromProjectionMatrix(local.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(const v of passing) {
      this.bounds.center.set(v.x,1,v.z+(v.horse?1.3*v.dir:0));
      if(camera && !this.view.intersectsSphere(this.bounds)) continue;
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
