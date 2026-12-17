// Sections traced in pixels on the side study. +Z runs from tail to
// nose. The back, neck, face, crest and tail are separate closed rings.
import * as THREE from 'three';
import { shell } from './profiles.js';
import { Painted } from './painted.js';
const black=0x1c1615, leather=0x442b1e, brass=0xd2a349;
const y=t=>2.14-0.00212*t,z=u=>1.27+u*0.00212;
const unit=[1,1,1],zero=[0,0,0];

export function horse(map) {
  const p=new Painted(),white=map?0xffffff:0x77422a;
  // Topline and barrel. Roll the usual vertical lathe onto the Z axis.
  const body=[[260,412,417,9],[279,339,506,85],[332,296,558,127],
    [402,271,555,152],[477,259,531,154],[534,266,508,141],
    [628,288,558,144],[730,307,585,163],[813,298,590,163],
    [924,274,589,151],[1005,294,585,153],[1061,324,556,124],
    [1108,353,510,92],[1121,423,474,30],[1124,442,445,3]];
  p.put(white,shell(body.map(([u,top,bottom,r])=>
    [z(u),r*0.00212,(bottom-top)*0.00106,-y((top+bottom)/2)]),18),zero,unit,
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),Math.PI/2));
  function section(rows,n=14) {
    p.put(white,shell(rows.map(([t,l,r,w])=>[y(t),0.00212*w,0.00106*(r-l),z((l+r)/2)]),n),zero,unit);
  }
  section([[429,937,1082,110],[364,839,1115,126],[300,810,1144,123],
    [229,902,1182,98],[155,985,1227,78],[94,1063,1260,62],
    [56,1134,1271,48],[43,1186,1270,23],[39,1222,1251,5]]);
  section([[338,1319,1347,14],[327,1305,1364,32],[304,1303,1378,43],
    [277,1271,1375,51],[251,1240,1366,48],[223,1200,1353,62],
    [192,1184,1337,72],[155,1188,1324,73],[123,1198,1315,66],
    [78,1210,1296,53],[50,1221,1276,35],[43,1241,1261,8]],20);
  section([[875,178,190,5],[750,142,233,29],[586,148,255,43],[441,171,259,47],
    [363,201,281,44],[320,245,324,37],[294,296,354,18],[289,316,336,5]],10);
  // Sweep the mane down one side in scalloped locks.
  for(let i=0;i<11;i++) {
    const u=886+i*30, t=35+218*((1190-u)/304)**1.68;
    section([[t+103,u-64,u-56,47],[t+62,u-44,u+4,64],[t+19,u-24,u+31,40],
      [t+2,u+2,u+17,12]],7);
  }
  const coat=p.pos.length/3;
  for(const s of [-1,1]) {
    p.put(black,shell([[1.992,0.03,0.028],[2.055,0.037,0.032],
      [2.12,0.018,0.022,0.034],[2.133,0.004,0.006,0.048]],9),[s*0.066,0,z(1257)],unit);
    p.oval(black,[s*0.144,y(146),z(1290)],[0.014,0.016,0.021]);
    p.oval(0xffeacc,[s*0.157,y(143),z(1294)],[0.003,0.003,0.003]);
    p.oval(black,[s*0.084,y(302),z(1360)],[0.009,0.026,0.018]);
    const strap=(a,b,r=0.015)=>p.limb(leather,[a[0]*s,a[1],a[2]],[b[0]*s,b[1],b[2]],r);
    // Collar, traces, breeching, reins and cheek pieces.
    const collar=[[0,1.757,3.171],[0.23,1.51,3.22],[0.323,1.274,3.312],
      [0.27,1.069,3.41],[0,1.106,3.618]];
    for(let i=1;i<collar.length;i++) strap(collar[i-1],collar[i],0.055);
    strap(collar[2],[0.438,1.16,3.29],0.027);
    strap([0.42,1.16,3.29],[0.36,1.049,2.27],0.022);
    strap([0.36,1.049,2.27],[0.24,1.168,1.95],0.022);
    strap([0.24,1.168,1.95],[0,1.205,1.793],0.022);
    strap([0.13,1.51,1.27],[0.359,1.581,2.24],0.009);
    strap([0.359,1.581,2.24],[0.303,1.557,3.15],0.009);
    const bit=[0.112,1.55,4.057];
    strap([0.303,1.557,3.15],bit,0.009);
    strap(bit,[0.161,1.862,3.922]);
    strap([0.161,1.862,3.922],[0.093,2.062,3.88]);
    strap([0.161,1.862,3.922],[0,1.944,4.023]);
    strap(bit,[0,1.6,4.173]);
    for(const [x,h,d] of [bit,collar[2],[0.161,1.862,3.922]]) {
      p.put(brass,new THREE.TorusGeometry(0.042,0.008,5,12).rotateY(Math.PI/2),[s*(x+0.02),h,d],unit);
      p.oval(brass,[s*(x+0.019),h,d],[0.016,0.021,0.021]);
    }
  }
  p.put(leather,new THREE.TorusGeometry(0.344,0.027,6,24),[0,1.216,2.745],[1.035,0.97,1.2]);
  const mesh=p.mesh('bay horses',0.085);
  if(map) {
    const uv=[];
    for(let i=0;i<mesh.geometry.attributes.position.count;i++) {
      const u=(p.pos[3*i+2]-1.27)/0.00212, v=(2.14-p.pos[3*i+1])/0.00212;
      uv.push(i<coat?u/1536:-1,1-v/1024);
    }
    mesh.geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    const mat=mesh.material,base=mat.onBeforeCompile;
    mat.map=map;
    mat.customProgramCacheKey=()=>'bay-coat';
    mat.roughness=0.54;
    mat.onBeforeCompile=shader=>{
      base(shader);
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
        'if(vMapUv.x>0.) diffuseColor*=texture2D(map,vMapUv);');
    };
  }
  return mesh;
}
