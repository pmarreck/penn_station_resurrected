// Small-scale modeling in millimeters, facing +Z. The eye line is just
// above the origin. The same head and collar travel with the moving torso.
import * as THREE from 'three';
import { Painted } from './painted.js';
import { shell, surface } from './profiles.js';

const hair=0x39251f, linen=0xf4e5ca, brass=0xb89152;
const part = (p, color, g) => p.put(color,g,[0,0,0],[1,1,1]);

function sculpt(p, lady) {
  // A narrower chin, cheekbones just below the sockets, a brow ridge.
  const skull=shell([
    [-96,14,20,52],[-90,32,42,38],[-74,51,60,23],[-53,63,78,7],
    [-28,70,88,1],[-7,76,92,-1],[9,76,91,-4],[24,77,95,-2],
    [54,79,97,-5],[81,73,90,-6],[104,53,68,-9],[116,8,12,-8],
  ],24,0.88);
  const start=p.pos.length;
  part(p,0xffffff,skull);
  // The brim casts a soft shadow across the eyes, even inside the station.
  for(let i=start;i<p.pos.length;i+=3) {
    const x=Math.abs(p.pos[i]), y=p.pos[i+1];
    const socket=Math.exp(-((x-33)**2/440+(y-9)**2/150));
    const shade=(0.95-0.32*socket-0.33*THREE.MathUtils.smoothstep(y,8,60));
    p.rgb[i]*=shade; p.rgb[i+1]*=shade; p.rgb[i+2]*=shade;
  }
  part(p,0xe5c9bc,shell([[-115,52,53],[-59,50,48],[-33,55,53]],12));
  part(p,0xfff3eb,shell([[-27,9,6,91],[-21,15,12,94],[-14,12,14,97],[12,7,9,87],[28,11,7,85]],10));
  for(const s of [-1,1]) {
    p.oval(0xf1d6cd,[s*74,-9,-2],[11,24,13]);
    p.oval(0xc58c7b,[s*82,-7,0],[4,15,9]);
    p.oval(0xffe6dc,[s*11,-20,94],[7,6,8]);
    p.oval(0x764139,[s*9,-24,100],[4,1.8,3]);
  }
  p.oval(0xcd857a,[0,-52,85],[20,4.5,3.5]);
  p.oval(lady?0xa44749:0xa5645c,[0,-46,86],[22,4,3.5]);
  p.oval(0x673832,[0,-48,87],[22,1.4,3]);
}

function features(p,lady) {
  for(const s of [-1,1]) {
    // Follow the slope of the temple with the white recessed behind the lids.
    const rot=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),s*0.41);
    const lens=(c,x,y,z,w,h,d)=>p.put(c,new THREE.SphereGeometry(1,10,5),[s*x,y,z],[w,h,d],rot);
    lens(0x805147,32,7,80,18,7,4);
    lens(0xe3cbb3,32,6,81,14,4.5,4);
    lens(0x35271f,32,6,84,5.1,4.8,2.8);
    lens(0xfff9ed,31,7.5,86.9,1.1,1,0.6);
    lens(0x452b23,32,11,82,16,1.5,3);
    p.limb(hair,[s*15,21,91],[s*38,26,84],lady?2.6:4);
    p.limb(hair,[s*38,26,84],[s*53,21,73],2.5);
    p.oval(hair,[s*70,38,-8],[14,45,47]);
    if(lady) {
      p.oval(hair,[s*69,9,-50],[23,58,45]);
      p.oval(brass,[s*81,-32,6],[4,6,5]);
    }
  }
  p.oval(hair,[0,35,-54],[82,81,64]);
  if(lady) p.oval(hair,[0,-22,-91],[61,48,48]);
  part(p,hair,shell([[45,74,88,-4],[55,85,104,-5],[78,84,102,-7],[92,80,96,-9],[102,73,86,-9]]));
  part(p,0x49332b,shell([[107,104,104],[113,105,105],[127,102,102],[130,98,98]]));
  if(lady) {
    for(let j=0;j<8;j++) {
      const a=j*Math.PI/4;
      p.oval(0x994941,[94+15*Math.cos(a),132+13*Math.sin(a),45],[13,11,10]);
    }
    p.oval(brass,[98,132,55],[11,10,8]);
  }
}

function neckwear(p,lady) {
  part(p,linen,shell([[-144,86,88],[-122,71,74],[-93,61,66],[-88,55,59]],16));
  const bib=surface([
    [[-2,-312,149],[2,-312,149]],
    [[-45,-202,165],[45,-202,165]],
    [[-66,-153,164],[66,-153,164]],
    [[-54,-120,127],[54,-120,127]],
    [[-50,-95,64],[50,-95,64]],
  ],false);
  part(p,linen,bib);
  for(const s of [-1,1]) {
    const panel=(c,rows)=>part(p,c,surface(rows.map(pair=>pair.map(([x,y,z])=>[s*x,y,z]).sort((a,b)=>a[0]-b[0])),false));
    panel(linen,[
      [[21,-178,172],[23,-178,172]],[[5,-149,169],[58,-151,166]],[[14,-120,138],[54,-120,134]],[[12,-94,72],[48,-94,65]],
    ]);
    if(lady) p.oval(0x462d37,[s*24,-152,173],[26,17,13]);
  }
  if(lady) p.oval(brass,[0,-153,184],[12,13,10]);
  else {
    part(p,0x772f2a,shell([[-311,2,3,155],[-238,18,6,164],[-183,13,8,172],[-160,10,8,177],[-144,20,10,168]],8));
    p.box(brass,[0,-238,172],[35,4,4]);
  }
}

function tailoring(p,lady) {
  for(const s of [-1,1]) {
    // Notched lapels turn out over the shirt and fold back to the fastening.
    const rows=[
      [[1,-373,147],[3,-373,147]],[[21,-289,160],[91,-244,141]],
      [[42,-201,172],[149,-171,127]],[[51,-182,173],[104,-164,141]],
      [[48,-170,174],[139,-153,122]],[[38,-127,145],[94,-109,89]],
      [[47,-103,54],[68,-88,19]],
    ];
    const lapel=surface(rows.map(pair=>pair.map(([x,y,z])=>[s*x,y,z]).sort((a,b)=>a[0]-b[0])),false);
    part(p,0xffffff,lapel);
  }
  for(let i=0;i<3;i++) p.oval(0x887861,[0,-357-75*i,(lady?143:145)-i*2],[8,8,6]);
}

// Keep skin, hair and the traveler's own coat color in a single draw per
// cut of garment. The last instance component distinguishes whiskers.
export function portrait(lady,capacity) {
  const p=new Painted();
  sculpt(p,lady);
  const skin=p.pos.length/3;
  features(p,lady);
  neckwear(p,lady);
  const jacket=p.pos.length/3;
  tailoring(p,lady);
  const end=p.pos.length/3;
  if(!lady) for(const s of [-1,1]) {
    p.limb(hair,[s*3,-36,93],[s*23,-41,85],6);
    p.limb(hair,[s*23,-41,85],[s*29,-49,79],4);
  }
  const mesh=p.mesh(lady?'bodices':'lapels',0.095);
  const g=mesh.geometry, mat=mesh.material;
  g.scale(0.001,0.001,0.001);
  const region=new Uint8Array(p.pos.length/3);
  region.fill(1,0,skin); region.fill(2,jacket,end); region.fill(3,end);
  g.setAttribute('region',new THREE.BufferAttribute(region,1));
  const cloth=new THREE.InstancedBufferAttribute(new Float32Array(4*capacity),4);
  g.setAttribute('cloth',cloth.setUsage(THREE.DynamicDrawUsage));
  const base=mat.onBeforeCompile;
  mat.customProgramCacheKey=()=>'tailored';
  mat.onBeforeCompile=shader=>{
    base(shader);
    shader.vertexShader='attribute vec4 cloth; attribute float region;\n'+shader.vertexShader.replace(
      '#include <color_vertex>',`
        vColor = vec4(color,1.);
        if(region==1.) vColor.rgb *= instanceColor;
        if(region==2.) vColor.rgb *= cloth.rgb * 1.85;
      `).replace('#include <begin_vertex>',`
        #include <begin_vertex>
        if(region==3. && cloth.w<0.5) transformed=vec3(0.);
        if(region==1.) transformed.x *= 1.+0.08*cloth.w*smoothstep(.035,.080,-position.y);
      `);
  };
  return mesh;
}
