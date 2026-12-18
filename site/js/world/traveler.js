// A single close-range figure in the shopping arcade (E32).
import * as THREE from 'three';
import { travelerGeometry } from './traveler-mesh.js';
import { LEVEL, m } from './plan.js';

const {sin,cos,PI}=Math;
const {smoothstep:fade}=THREE.MathUtils;
const start=m(156),radius=m(15),straight=m(51),turn=PI*radius;

// The ends of the promenade are semicircles, tangent to both straights.
export function promenade(distance) {
  const half=2*straight+turn;
  const d=(distance+straight)%(2*half);
  const sign=d<half?1:-1;
  const t=d%half;
  const a=Math.max(0,(t-2*straight)/radius);
  const x=t<2*straight?straight-t:-straight-radius*sin(a);
  return {x:start+sign*x,z:-sign*radius*cos(a),heading:-PI/2+a+(sign<0?PI:0)};
}

export async function loadTraveler() {
  const loader=new THREE.TextureLoader();
  const [head,suit]=await Promise.all(['head','suit'].map(part=>
    loader.loadAsync(new URL('../../data/traveler-'+part+'.webp',import.meta.url).href)));
  const atlas=document.createElement('canvas');
  atlas.width=1536;
  atlas.height=2560;
  const ctx=atlas.getContext('2d');
  ctx.fillStyle='white';
  ctx.fillRect(0,0,atlas.width,atlas.height);
  ctx.drawImage(head.image,0,0);
  ctx.drawImage(suit.image,0,1024);
  const map=new THREE.CanvasTexture(atlas);
  map.colorSpace=THREE.SRGBColorSpace;
  const material=new THREE.MeshStandardMaterial({map,vertexColors:true,roughness:0.76});
  const traveler=new Traveler(material);
  // Feather the portrait into the profile over the temples. Both UV
  // sets travel with the skin, independently of the visitor's direction.
  material.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec3 profile; varying vec3 portrait;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nportrait=profile;');
    shader.uniforms.lid=traveler.lid;
    shader.fragmentShader='uniform float lid; varying vec3 portrait;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',
        `vec4 front=texture2D(map,vMapUv);
         vec2 px=vec2(vMapUv.x,1.-vMapUv.y)*vec2(1536.,2560.);
         vec2 eye=px-vec2(px.x<360.?235.:488.,443.);
         // Close the upper lid over the iris, leaving a curved lash line.
         float arch=1.-pow(min(1.,abs(eye.x)/52.),2.);
         float rim=arch*mix(-20.,12.,lid);
         float mask=smoothstep(0.,3.,rim-eye.y)*smoothstep(-23.,-15.,eye.y)*arch;
         vec4 skin=texture2D(map,vMapUv+vec2(0.,(eye.y-4.)/2560.*2.));
         front=mix(front,skin*(0.9-0.57*smoothstep(-6.,0.,eye.y-rim)),mask*lid);
         diffuseColor *= mix(front,texture2D(map,portrait.xy),portrait.z);`);
  };
  return traveler;
}

export class Traveler {
  constructor(material,geometry=travelerGeometry()) {
    this.lid={value:0};
    const mesh=this.mesh=new THREE.SkinnedMesh(geometry,material);
    mesh.name='Arcade traveler';
    mesh.receiveShadow=true;
    // Enclose both feet at maximum extension without recomputing the
    // deformed vertices to cull the figure on every frame.
    mesh.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,0.9,0),1.12);
    const bones=this.bones=[];
    function bone(parent,name,x,y,z=0) {
      const b=new THREE.Bone();
      b.name=name;
      b.position.set(x,y,z);
      (bones[parent]??mesh).add(b);
      bones.push(b);
    }
    bone(-1,'pelvis',0,0.915);
    bone(0,'spine',0,0.14);
    bone(1,'neck',0,0.46);
    for(const s of [-1,1]) {
      bone(0,'hip'+s,0.095*s,0);
      bone(bones.length-1,'knee'+s,0,-0.42);
      bone(bones.length-1,'ankle'+s,0,-0.42);
    }
    for(const s of [-1,1]) {
      bone(1,'shoulder'+s,0.19*s,0.34);
      bone(bones.length-1,'elbow'+s,0.03*s,-0.28);
      bone(bones.length-1,'wrist'+s,0.035*s,-0.25);
    }
    mesh.bind(new THREE.Skeleton(bones));
    this.reset();
  }

  reset() {
    this.time=this.distance=this.cycle=this.offset=0;
    const {x,z,heading}=promenade(0);
    this.mesh.position.set(x,LEVEL.arcade,z);
    this.mesh.rotation.y=heading;
    this.pose(0);
  }

  update(dt,visitor,walk) {
    this.time+=dt;
    const stride=fade(this.time,5,5.9);
    this.distance+=dt*stride*1.23;
    const {x,z,heading}=promenade(this.distance);
    const {position:p,rotation}=this.mesh;
    const dx=x-visitor.x,dz=z-visitor.z;
    const gap=Math.hypot(dx,dz);
    // Ease sideways past the visitor, staying on the arcade floor.
    const away=Math.abs(visitor.y-p.y)<1.5?1-fade(gap,0.1,1.7):0;
    const across=dx*cos(heading)-dz*sin(heading);
    const side=Math.abs(this.offset)>0.06?Math.sign(this.offset):across<0?-1:1;
    const target=away*side*stride;
    this.offset+=THREE.MathUtils.clamp(target-this.offset,-dt*1.3,dt*1.3);
    const offset=this.offset;
    const moved=walk.move(p,x+offset*cos(heading)-p.x,z-offset*sin(heading)-p.z);
    const step=Math.hypot(moved.x-p.x,moved.z-p.z);
    this.cycle=(this.cycle+step/1.36)%1;
    p.set(moved.x,moved.y,moved.z);
    rotation.y=heading;
    this.mesh.visible=visitor.x<105 && Math.abs(visitor.z)<27 && visitor.y>=0;
    if(this.mesh.visible) this.pose(stride);
  }

  pose(stride, run=0) {
    const t=this.time,b=this.bones;
    const blink=(t+1.7+0.48*sin(t*0.73))%4.3;
    this.lid.value=fade(blink,0,0.085)*(1-fade(blink,0.11,0.215));
    const swing=cos(2*PI*this.cycle)*stride;
    const sway=sin(2*PI*this.cycle)*stride;
    // At double support the ankles are 68 cm apart. At mid-stance
    // the pelvis passes over a nearly straight supporting leg.
    // Faster runners leave the ground earlier. Keep each planted
    // ankle within reach right through the last instant of contact.
    const contact=0.5-0.15*run;
    const support=Math.min(1,(this.cycle%0.5)/contact);
    const reach=0.34*stride*Math.cos(PI*support);
    const hip=0.075+sqrtLeg(reach)-0.002-0.006*stride;
    b[0].position.set(-0.022*sway+0.009*cos(t*1.1)*(1-stride),hip,0);
    b[1].rotation.set(0.025+stride*0.028+0.009*sin(2*t),0.105*swing,0.026*sway);
    b[2].rotation.set(-0.037+0.025*sin(1.7*t),
      0.22*cos(0.92*t)+0.09*sin(1.6*t)-0.08*swing,-0.02*sway);
    for(let i=0;i<2;i++) {
      const phase=(this.cycle+i/2)%1;
      const lift=Math.max(0,(phase-contact)/(1-contact));
      const z=0.34*stride*(phase<contact?1-2*phase/contact:-cos(PI*lift));
      const y=0.075+stride*(0.116+0.125*run)*sin(PI*lift)**2;
      const drop=Math.hypot(hip-y,b[0].position.x);
      const roll=Math.atan2(-b[0].position.x,hip-y);
      const axis=Math.atan2(-z,drop);
      const bend=Math.acos(Math.min(1,Math.hypot(z,drop)/0.84));
      const h=3+3*i,a=9+3*i;
      b[h].rotation.set(axis-bend,0,roll,'ZXY');
      b[h+1].rotation.x=2*bend;
      b[h+2].rotation.set(0.40*stride*sin(PI*lift)**2-axis-bend,0,-roll,'XZY');
      const wave=i===0?swing:-swing;
      b[a].rotation.set(0.12+0.32*run+(0.29+0.22*run)*wave,0,0);
      b[a+1].rotation.x=-0.21-0.81*run+0.12*wave;
      b[a+2].rotation.set(0.06-0.08*wave,0,0);
    }
  }
}

function sqrtLeg(reach) { return Math.sqrt(0.84**2-reach**2); }
