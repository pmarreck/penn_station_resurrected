// Estimate access to indirect light at three scales. Voxelize just the
// stationary architecture, once. A corner hidden behind the camera still
// shades the floor, even on phones without a screen-space pass.
import * as THREE from 'three';

const bounds = new THREE.Vector3(-46,-20,-96);
const extent = new THREE.Vector3(320,60,192);
const structure = new Set(['granite','graniteShade','graniteColumn','travertine','travertineDark',
  'travertineColumn','travertineFluted','plaster','stoneFloor','wood','darkWood','platform',
  'vaultFloor','concrete','brick','coffers','cityStone','cityBrick','iron','guastavino']);

// Sample the projected triangle along the longest edge first, then walk
// each scanline to the opposite edge. Large doors stay open in the field.
export function obstruction(group,scale) {
  const nx=256*scale,ny=48*scale,nz=152*scale;
  const field=new Uint8Array(nx*ny*nz);
  const cells=new THREE.Vector3(nx,ny,nz).divide(extent);
  const v0=new THREE.Vector3(),v1=new THREE.Vector3(),v2=new THREE.Vector3();
  const width=(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y),Math.abs(a.z-b.z));
  function triangle(a,b,c) {
    const ab=width(a,b),ac=width(a,c),bc=width(b,c);
    // Start scanlines on the longest edge. This keeps long, thin strips
    // linear in length rather than sampling a full bounding square.
    if(bc>ab && bc>=ac) [a,b,c]=[b,c,a];
    else if(ac>ab) [a,b,c]=[a,c,b];
    const t= Math.min(1,Math.max(0,
      ((b.x-a.x)*(c.x-a.x)+(b.y-a.y)*(c.y-a.y)+(b.z-a.z)*(c.z-a.z))
      /Math.max(1e-9,a.distanceToSquared(b))));
    const count=Math.ceil(Math.max(ab,ac,bc)*1.35);
    for(let i=0;i<=count;i++) {
      const f=i/(count||1);
      const x=a.x+f*(b.x-a.x),y=a.y+f*(b.y-a.y),z=a.z+f*(b.z-a.z);
      const end=f<t?a:b;
      const blend=f<t?f/t:(1-f)/(1-t||1);
      const dx=end.x+blend*(c.x-end.x)-x,dy=end.y+blend*(c.y-end.y)-y,dz=end.z+blend*(c.z-end.z)-z;
      const n=Math.ceil(1.25*Math.max(Math.abs(dx),Math.abs(dy),Math.abs(dz)));
      for(let j=0;j<=n;j++){
        const k=j/(n||1);
        const u=Math.floor(x+k*dx),v=Math.floor(y+k*dy),w=Math.floor(z+k*dz);
        if(u>=0 && u<nx && v>=0 && v<ny && w>=0 && w<nz)field[u+nx*(v+ny*w)]=255;
      }
    }
  }
  for(const mesh of group.children) {
    if(!structure.has(mesh.name) || mesh.isInstancedMesh)continue;
    const {index,attributes}=mesh.geometry;
    const pos=attributes.position;
    const read=(v,j)=>v.fromBufferAttribute(pos,index.getX(j)).sub(bounds).multiply(cells);
    for(let j=0;j<index.count;j+=3) {
      read(v0,j);read(v1,j+1);read(v2,j+2);
      if(mesh.name==='iron' && Math.max(width(v0,v1),width(v1,v2))<2)continue;
      triangle(v0,v1,v2);
    }
  }
  const map=new THREE.Data3DTexture(field,nx,ny,nz);
  map.format=THREE.RedFormat;
  map.generateMipmaps=true;
  map.minFilter=THREE.LinearMipMapLinearFilter;
  map.magFilter=THREE.LinearFilter;
  map.needsUpdate=true;
  return map;
}

export function indirect(group,mats,quality) {
  const scale=quality==='low'?1:2;
  const density={value:obstruction(group,scale)};
  const shaderCode=/* glsl */`
    vec3 loc=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
    vec3 axis=inverseTransformDirection(nonPerturbedNormal,viewMatrix);
    vec3 space=(loc-roomMin)/roomSpan;
    vec3 offsetDir=(axis*.93+vec3(0.,.07,0.))/roomSpan;
    float nearWall=textureLod(densityField,space+offsetDir*${(2/scale).toFixed(1)},1.).r;
    float corner=textureLod(densityField,space+offsetDir*${(4/scale).toFixed(1)},2.).r;
    float shelter=textureLod(densityField,space+vec3(0.,.071,0.)+offsetDir*2.,${scale===1?'2.':'3.'}).r;
    float shade=exp2(-max(0.,nearWall*1.36+corner*1.86+shelter*2.22-.24));
    reflectedLight.indirectDiffuse*=shade;
    reflectedLight.indirectSpecular*=mix(.15,1.,shade);
  `;
  for(const key of [...structure,'sidewalk','asphalt','ironLight','bronze']) {
    const mat=mats[key];
    const apply=mat.onBeforeCompile;
    const cacheKey=mat.customProgramCacheKey();
    mat.customProgramCacheKey=()=>cacheKey+'-occlusion-'+scale;
    mat.onBeforeCompile=function(shader,renderer) {
      apply.call(this,shader,renderer);
      Object.assign(shader.uniforms,{densityField:density,roomMin:{value:bounds},roomSpan:{value:extent}});
      shader.fragmentShader='uniform highp sampler3D densityField;\nuniform vec3 roomMin,roomSpan;\n'+
        shader.fragmentShader.replace('#include <aomap_fragment>','#include <aomap_fragment>\n'+shaderCode);
    };
  }
}
