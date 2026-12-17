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
  // Bay horse with a collar, shafts, traces and reins.
  p.oval(bay,[0,1.26,2.74],[0.33,0.42,0.91]);
  p.limb(bay,[0,1.34,3.23],[0,1.99,3.62],0.229);
  p.limb(black,[0,1.52,3.093],[0,2.12,3.555],0.089);
  p.limb(bay,[0,2.05,3.67],[0,1.73,4.03],0.153);
  p.oval(saddle,[0,1.7,4.039],[0.146,0.127,0.146]);
  p.limb(black,[0,1.49,2.03],[0,0.59,1.692],0.084);
  for(const s of [-1,1]) {
    p.limb(bay,[s*0.09,1.97,3.65],[s*0.109,2.25,3.619],0.045);
    p.oval(black,[s*0.15,1.96,3.794],[0.029,0.037,0.049]);
    p.limb(saddle,[s*0.18,1.46,3.09],[s*0.3,1.1,3.33],0.062);
    p.limb(black,[s*0.13,1.52,1.27],[s*0.16,1.79,3.98],0.012);
    p.limb(black,[s*0.15,1.77,3.98],[s*0.15,2.07,3.656],0.022);
  }
  return p.mesh('horse cabs');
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
    this.wheels = batch(wheel(),64);
    const leg = new Painted();
    leg.limb(bay,[0,0,0],[0,-0.64,0],0.093);
    leg.limb(saddle,[0,-0.64,0],[0,-1.06,0],0.056);
    leg.box(black,[0,-1.092,0.036],[0.139,0.107,0.207]);
    this.legs = batch(leg.mesh('trot'),64);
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
        local.makeScale(0.72,1,1.62).setPosition(0,0.017,2.74);
        this.shadows.setMatrixAt(this.shadows.count++,local.premultiply(frame));
      }
      for(const s of [-1,1]) for(const e of [-1,1]) {
        const r=v.horse ? (e<0 ? 0.565 : 0.432) : 0.408;
        local.makeRotationX(v.distance/r).scale(this.scale.setScalar(r)).setPosition(s*0.79,r,e*1.09);
        this.wheels.setMatrixAt(this.wheels.count++,local.premultiply(frame));
        if (v.horse) {
          const phase = v.distance*1.94 + (s*e>0 ? Math.PI : 0);
          const angle = Math.sin(phase)*0.36;
          const lift = 0.15*Math.max(0,Math.cos(phase));
          local.makeRotationX(angle).setPosition(s*0.187,1.146*Math.cos(angle)+lift,2.74+e*0.57);
          this.legs.setMatrixAt(this.legs.count++,local.premultiply(frame));
        }
      }
    }
    for (const mesh of this.group.children) mesh.instanceMatrix.needsUpdate=true;
    return passing;
  }
}
