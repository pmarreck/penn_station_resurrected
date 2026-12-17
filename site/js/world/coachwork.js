// Seventh Avenue coachwork, in meters. Profiles describe the painted
// shells separately from the leather seats and brass fittings.
import * as THREE from 'three';
import { poseFigure } from './posed.js';
import { Painted } from './painted.js';
import { shell, surface } from './profiles.js';

const brass=0xd4a159, red=0x79282a, black=0x201c1b, wood=0x854c2a;
const hide=0x462923, cream=0xffe5ac, jade=0x21413b;

export class Coachwork extends Painted {
  constructor(chrome=brass, glazing=null) {
    super();
    this.chrome=chrome;
    this.glazing=glazing;
    this.finish=[];
  }

  put(color,...args) {
    super.put(color,...args);
    const finish=color===this.chrome ? 1 : color===this.glazing ? 0.65 : [jade,red,0xd49627,0x699388,0x642527,0xd49c38,0xf8edcf].includes(color) ? 0.32 : color===hide ? 0.12 : 0;
    while(this.finish.length<this.pos.length/3) this.finish.push(finish);
  }
}

function driver(p,map,cab) {
  poseFigure(p,map,{cut:'clerk',face:cab?0:1,hip:cab?[0,1.251,0.895]:[0,1.168,-0.081],
    scale:cab?1:0.84,lean:0.08,reach:cab?0.38:0.63});
}

export function panel(p,c,profile) {
  p.put(c,shell(profile,24,0.31),[0,0,0],[1,1,1]);
}

export function coach(p,name) {
  const mesh=p.mesh(name,0.084);
  // Bright fittings pick up the sky and the shaded side of the street.
  // Mark polished metal separately from paint without another material.
  mesh.geometry.setAttribute('polish',new THREE.Float32BufferAttribute(p.finish,1));
  const mat=mesh.material, base=mat.onBeforeCompile;
  mat.roughness=0.69;
  mat.customProgramCacheKey=()=>'coachwork';
  mat.onBeforeCompile=shader=>{
    base(shader);
    shader.vertexShader='attribute float polish; varying float sheenLevel;\n'+
      shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsheenLevel=polish;');
    shader.fragmentShader='varying float sheenLevel;\n'+shader.fragmentShader
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,0.17,smoothstep(0.,0.42,sheenLevel));')
      .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=0.88*smoothstep(0.4,1.,sheenLevel);')
      .replace('#include <opaque_fragment>',`
        // Reflected verticals of the window bays. Modulate with the
        // actual environment so the highlights fade after dusk.
        if(sheenLevel>0.2){
          vec3 r=normalize(reflect(-normalize(vViewPosition),normal)*mat3(viewMatrix));
          vec2 facade=r.zy/max(0.12,abs(r.x));
          vec2 pane=abs(fract(facade*vec2(6.,4.)+0.2)-0.5);
          float glass=(1.-smoothstep(0.19,0.27,pane.x))*(1.-smoothstep(0.29,0.39,pane.y));
          float sky=smoothstep(0.4,0.58,r.y);
          float grazing=pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),3.);
          outgoingLight+=reflectedLight.indirectDiffuse*(0.18+grazing)*
            (glass*0.7+sky)*sheenLevel*2.;
        }
        #include <opaque_fragment>`);

  };
  return mesh;
}

function seat(p,y,z) {
  p.box(hide,[0,y,z],[1.11,0.154,0.44]);
  for(let i=-4;i<=4;i++) {
    p.oval(hide,[i*0.119,y+0.21,z-0.23],[0.088,0.279,0.088]);
  }
}

export function motorcar(map) {
  const p=new Coachwork();
  // Raised bonnet seams, riveted lamp bezels and a strapped spare.
  p.box(brass,[0,1.215,1.09],[0.022,0.018,0.936]);
  p.put(black,new THREE.TorusGeometry(0.358,0.052,6,26),[0,1.19,-1.656],[1,1,1.4]);
  for(const s of [-1,1]) {
    p.box(hide,[s*0.174,1.218,-1.726],[0.043,0.71,0.026]);
    p.box(brass,[s*0.174,1.228,-1.749],[0.054,0.072,0.016]);
    p.limb(black,[s*0.593,1.89,0.518],[s*0.614,1.088,0.86],0.012);
    p.limb(brass,[s*0.596,1.32,0.505],[s*0.758,1.47,0.45],0.012);
    p.oval(brass,[s*0.758,1.487,0.441],[0.072,0.08,0.014]);
    p.put(brass,new THREE.TorusGeometry(0.119,0.014,5,18),[s*0.58,1.068,1.59],[1,1,1]);
    p.box(brass,[s*0.645,0.697,-0.38],[0.017,0.009,1.87]);
    p.box(brass,[s*0.941,0.462,0],[0.014,0.033,1.33]);
    for(let j=0;j<5;j++) p.box(wood,[s*(0.672+j*0.056),0.491,0],[0.034,0.007,1.26]);
  }
  p.box(black,[0,0.485,0],[1.34,0.14,3.36]);
  panel(p,red,[[0.5,0.55,1.02,-0.42],[0.69,0.635,1.16,-0.42],[1.02,0.639,1.16,-0.42],[1.11,0.611,1.13,-0.42]]);
  panel(p,red,[[0.56,0.44,0.51,1.068],[0.985,0.447,0.51,1.068],[1.16,0.39,0.51,1.068],[1.205,0.21,0.5,1.068],[1.21,0.001,0.49,1.068]]);
  panel(p,black,[[1.922,0.001,1,-0.43],[1.924,0.73,1.16,-0.43],[1.99,0.764,1.16,-0.43],[2.065,0.66,1.055,-0.46],[2.094,0.001,0.9,-0.48]]);
  p.box(black,[0,1.519,-1.469],[1.294,0.85,0.083]);
  p.box(brass,[0,0.89,1.57],[0.86,0.66,0.089]);
  p.box(black,[0,0.89,1.621],[0.769,0.58,0.026]);
  for(let i=-9;i<=9;i++) p.box(0x97784b,[i*0.039,0.89,1.637],[0.011,0.56,0.012]);
  p.round(brass,[0,1.255,1.52],0.046,0.1);
  p.round(brass,[0,1.31,1.52],0.071,0.026);
  for(const s of [-1,1]) {
    p.box(black,[s*0.778,0.46,0],[0.325,0.056,1.32]);
    for(const u of [-1,1]) {
      // The curved mudguard returns to the running board.
      const fender=new THREE.TorusGeometry(0.511,0.024,4,16,Math.PI);
      fender.rotateY(Math.PI/2);
      p.put(black,fender,[s*0.93,0.452,u*1.09],[1,1,1]);
      const rows=Array.from({length:17},(_,i)=>{
        const a=i*Math.PI/16;
        return [-0.168,0.168].map(x=>[x,0.51*Math.sin(a),0.51*Math.cos(a)]);
      });
      for(const sides of [rows,rows.slice().reverse()]) {
        p.put(black,surface(sides,false),[s*0.77,0.45,u*1.09],[1,1,1]);
      }
    }
    p.limb(brass,[s*0.42,0.85,1.49],[s*0.582,1.067,1.49],0.021);
    p.limb(brass,[s*0.58,1.068,1.38],[s*0.58,1.068,1.579],0.129);
    p.oval(cream,[s*0.58,1.068,1.582],[0.112,0.112,0.045]);
    for(let j=0;j<8;j++) p.box(black,[s*0.447,0.892,0.88+j*0.067],[0.017,0.206,0.018]);
    for(const z of [-0.61,0.208]) {
      p.box(hide,[s*0.639,0.841,z],[0.013,0.51,0.015]);
      p.box(brass,[s*0.654,1.01,z+0.08],[0.018,0.025,0.106]);
    }
    p.box(brass,[s*0.63,1.078,-0.41],[0.021,0.014,2]);
    for(const z of [-1.409,-0.52,0.52]) p.round(brass,[s*0.607,1.533,z],0.019,0.876);
  }
  for(const y of [1.26,1.587,1.883]) p.box(brass,[0,y,0.518],[1.24,0.025,0.025]);
  seat(p,1.119,-0.15);
  seat(p,1.119,-1.1);
  p.limb(black,[0,1.12,0.558],[0,1.413,0.336],0.03);
  p.put(wood,new THREE.TorusGeometry(0.175,0.017,6,18),[0,1.386,0.34],[1,1,1],
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),-0.74));
  driver(p,map,false);
  return coach(p,'motorcars');
}

export function cab(map) {
  const p=new Coachwork();
  // Twin leaf springs below the coach, gilt beading on the recessed
  // door panels and a padded leather edge around the canopy.
  for(const s of [-1,1]) {
    for(const end of [-1,1]) {
      const z=end*1.09;
      for(const u of [-1,1]) p.limb(black,[s*0.584,end>0?0.422:0.508,z],
        [s*0.584,0.57,z+u*0.361],0.024);
    }
    for(const y of [0.86,1.184]) p.box(brass,[s*0.679,y,-0.34],[0.012,0.011,0.804]);
    for(const z of [-0.74,0.06]) p.box(brass,[s*0.679,1.021,z],[0.012,0.33,0.011]);
    p.box(brass,[s*0.912,0.504,-0.277],[0.019,0.03,0.648]);
    p.box(hide,[s*0.728,2.01,-0.42],[0.039,0.046,1.903]);
    for(let i=0;i<4;i++) {
      const a=i*Math.PI/2;
      p.round(brass,[s*0.617+0.092*Math.cos(a),1.549,0.567+0.092*Math.sin(a)],0.007,0.186);
    }
  }
  p.box(wood,[0,0.61,0],[1.27,0.16,2.91]);
  panel(p,jade,[[0.657,0.52,0.886,-0.43],[0.865,0.63,0.959,-0.43],[1.236,0.676,0.982,-0.43]]);
  panel(p,black,[[1.971,0.001,0.98,-0.42],[1.973,0.735,1.081,-0.42],[2.032,0.737,1.081,-0.42],[2.136,0.55,0.958,-0.42],[2.157,0.001,0.85,-0.42]]);
  p.box(jade,[0,1.603,-1.323],[1.23,0.769,0.119]);
  p.box(0x202826,[0,1.354,0.398],[1.24,0.45,0.093]);
  p.box(hide,[0,0.902,-0.47],[1.223,0.569,1.491]);
  seat(p,1.12,-0.97);
  seat(p,1.17,0.848);
  for(const s of [-1,1]) {
    for(const z of [-1.289,-0.826,0.174,0.432]) {
      p.box(black,[s*0.615,1.6,z],[0.082,0.8,0.058]);
      p.box(brass,[s*0.66,1.6,z],[0.015,0.757,0.017]);
    }
    for(const y of [1.226,1.937]) p.box(brass,[s*0.659,y,-0.431],[0.066,0.03,1.868]);
    p.box(jade,[s*0.644,1.054,-0.34],[0.062,0.529,0.978]);
    p.box(brass,[s*0.684,1.149,-0.691],[0.035,0.037,0.138]);
    p.box(black,[s*0.756,0.503,-0.281],[0.3,0.047,0.625]);
    p.round(black,[s*0.617,1.54,0.567],0.089,0.282);
    p.round(cream,[s*0.617,1.544,0.567],0.093,0.151);
    p.round(brass,[s*0.617,1.706,0.567],0.04,0.081);
    p.limb(wood,[s*0.41,0.6,1],[s*0.44,1.18,3.29],0.038);
  }
  driver(p,map,true);
  p.box(black,[0,0.645,1.335],[0.74,0.07,0.27]);
  return coach(p,'horse cabs');
}
