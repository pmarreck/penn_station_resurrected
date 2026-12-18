// One shared pose buffer for everyone. Each occupied row is the 15
// bone transforms of one person, relative to their own bind pose.
import * as THREE from 'three';
import { cuts, outfit, tailored } from './costume.js';
import { Traveler, loadTraveler } from './traveler.js';

import { portraits, press } from './tailoring.js';

export async function loadCompany(late=false) {
  const loader=new THREE.TextureLoader();
  const [traveler,faces,wardrobe,bay,carving,profiles,times]=await Promise.all([loadTraveler(),
    ...['faces','wardrobe','bay','carving','profiles',...(late?[]:['times'])].map(key=>loader.loadAsync(
      new URL('../../data/'+key+'.webp',import.meta.url).href))]);
  const canvas=document.createElement('canvas');
  canvas.width=3072;
  canvas.height=2560;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#fff';
  ctx.fillRect(0,0,canvas.width,canvas.height);
  portraits(ctx,faces.image,profiles.image,wardrobe.image);
  press(ctx,times?.image,late);
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=bay.colorSpace=carving.colorSpace=THREE.SRGBColorSpace;
  return {traveler,map,bay,carving};
}

const vertex=`
  uniform highp sampler2D poses;
  attribute vec4 skinIndex, skinWeight, passenger;
  attribute vec3 dyes;
  mat4 articulation(float joint){
    ivec2 p=ivec2(int(joint)*4,int(passenger.z));
    return mat4(texelFetch(poses,p,0),texelFetch(poses,p+ivec2(1,0),0),
      texelFetch(poses,p+ivec2(2,0),0),texelFetch(poses,p+ivec2(3,0),0));
  }
`;

function dressMaterial(map,poses) {
  const mat=new THREE.MeshStandardMaterial({map,vertexColors:true,roughness:0.74});
  mat.onBeforeCompile=shader=>{
    shader.uniforms.poses={value:poses};
    shader.vertexShader=vertex+shader.vertexShader
      .replace('#include <beginnormal_vertex>',`
        #include <beginnormal_vertex>
        mat4 frame=skinWeight.x*articulation(skinIndex.x)+skinWeight.y*articulation(skinIndex.y);
        objectNormal=mat3(frame)*objectNormal;
        bool face=uv.y>0.51;
        if(face) {
          // The standing reader lowers both lids toward the print. Work
          // in the unshifted cell so every portrait shares the same mask.
          if(passenger.w>1.) {
            vec2 p=vec2(abs(uv.x*3072.-400.),(1.-uv.y)*2560.);
            float lid=(1.-smoothstep(17.,50.,abs(p.x-64.)))*
                       smoothstep(140.,183.,p.y)*(1.-smoothstep(183.,202.,p.y));
            vMapUv.y+=lid*16./2560.;
          }
          vMapUv+=passenger.xy;
        }
        else if(position.y>0.12 && (uv.x<0.41 || uv.x>0.425 || position.y>1.65)) vColor.rgb*=dyes;
        vColor.rgb*=face?1.34:1.22;
      `)
      .replace('#include <begin_vertex>',`
        vec3 transformed=(frame*vec4(position,1.)).xyz;
        // Pleated hems move laterally and ripple over the advancing knee.
        if(skinIndex.x==0. && position.y<0.86 && passenger.w<=1.){
          float fall=1.-smoothstep(0.12,0.86,position.y);
          transformed.x+=0.024*fall*passenger.w;
          transformed.z-=0.43*fall*passenger.w*position.x;
        }
      `);
  };
  return mat;
}

const dyes=[[1,1,1],[0.48,0.68,0.92],[1.06,0.72,0.54],[0.55,0.41,0.37],
  [0.51,0.68,0.43],[0.33,0.34,0.39],[1.17,0.69,0.78],[0.85,1.04,1.17]];

export function fitting(a) {
  const cut=outfit(a);
  const n=(a.i*17+Math.floor(a.phase*10))%41;
  const face=a.child?(cut==='girl'?8:7):a.woman?3+a.i%3:[0,1,2,6][n%4];
  return {cut,face,scale:0.91+0.039*(n%6),dye:cut==='porter'||cut==='clerk'?dyes[0]:dyes[n%8]};
}

export class Company {
  constructor(group,map,count) {
    this.clock=0;
    this.small=count<100;
    // Only the bones are evaluated on the CPU. The instanced
    // geometry lives on the batches below.
    this.rig=new Traveler(undefined,new THREE.BufferGeometry());
    this.rig.mesh.position.set(0,0,0);
    this.rig.mesh.rotation.y=0;
    const bones=this.rig.bones.length;
    this.poses=new THREE.DataTexture(new Float32Array(bones*16*count),bones*4,count,THREE.RGBAFormat,THREE.FloatType);
    const material=dressMaterial(map,this.poses);
    this.batches=new Map();
    this.matrix=new THREE.Matrix4();
    this.scale=new THREE.Vector3();
    this.hand=new THREE.Vector3();
    for(const cut of cuts) {
      const variants=[0.64,0.22].map(detail=>{
        const g=tailored(cut,detail);
        const batch=new THREE.InstancedMesh(g,material,count);
        batch.name=cut+' '+detail;
        batch.frustumCulled=false;
        batch.receiveShadow=true;
        batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        for(const [name,n] of [['passenger',4],['dyes',3]])
          g.setAttribute(name,new THREE.InstancedBufferAttribute(new Float32Array(count*n),n).setUsage(THREE.DynamicDrawUsage));
        batch.count=0;
        group.add(batch);
        return batch;
      });
      this.batches.set(cut,variants);
    }
  }

  begin() {
    this.count=0;
    for(const pair of this.batches.values()) for(const mesh of pair) mesh.count=0;
  }

  place(a,distance2) {
    const {cut,face,scale,dye}=a.fitting;
    const batch=this.batches.get(cut)[distance2<(this.small?16:36)?0:1];
    const {passenger,dyes}=batch.geometry.attributes;
    const i=batch.count++;
    const h=a.height;
    this.scale.set(h*scale,h,h);
    const mat=this.matrix.makeRotationY(a.heading).scale(this.scale).setPosition(a.x,a.y,a.z);
    batch.setMatrixAt(i,mat);
    const rig=this.rig;
    rig.time=this.clock+a.phase;
    rig.cycle=a.cycle;
    const standing=a.kind==='stand';
    rig.pose(standing?0:1,a.run??0);
    const b=rig.bones;
    if(a.reading) {
      b[2].rotation.set(.34+.024*Math.cos(rig.time),.065*Math.sin(1.3*rig.time),0);
      for(const j of [9,12]) {
        b[j].rotation.set(-0.52,0,j===9?0.058:-0.058);
        b[j+1].rotation.x=-1.24;
        b[j+2].rotation.set(-.19,0,j===9?.19:-.19);
      }
    }
    if(a.carrying) {
      b[12].rotation.x=0.08;
      b[13].rotation.x=-0.13;
    }
    rig.mesh.updateMatrixWorld(true);
    rig.mesh.skeleton.update();
    const data=rig.mesh.skeleton.boneMatrices;
    this.poses.image.data.set(data,this.count*data.length);
    // W stores the walking cycle in [-1,1]. A value of 2 marks a
    // stationary reader so only the eyelid adjustment is applied.
    passenger.setXYZW(i,(face%3)*800/3072,-Math.floor(face/3)*418/2560,this.count++,
      standing?(a.reading?2:0):Math.cos(2*Math.PI*a.cycle));
    dyes.setXYZ(i,...dye);
    if(a.carrying || a.reading) {
      // The wrist frame already includes torso sway and elbow motion.
      this.hand.set(0,-0.08,0).applyMatrix4(b[14].matrixWorld);
      // Center the fold between both hands, including the pelvis sway.
      if(a.reading) this.hand.x=b[0].position.x;
      this.hand.x*=scale;
      return this.hand;
    }
  }

  finish() {
    if(!this.count) return;
    this.poses.needsUpdate=true;
    for(const pair of this.batches.values()) for(const mesh of pair) if(mesh.count) {
      const {passenger,dyes}=mesh.geometry.attributes;
      for(const a of [mesh.instanceMatrix,passenger,dyes]) {
        a.clearUpdateRanges();
        a.addUpdateRange(0,mesh.count*a.itemSize);
        a.needsUpdate=true;
      }
    }
  }
}
