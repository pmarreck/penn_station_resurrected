// E19. Local u runs to the observer's right. All depths and heights are
// in feet. Build a single indexed surface per street frontage group.
import * as THREE from 'three';
import { blockAtlas } from './block-atlas.js';
import { m } from './plan.js';

const brick=[0xe1c6a4,0x994f37,0xa77a5b,0xb5ab9e,0x773f32,0xad6746,0xc19772];
const limestone=0xd8c4aa, brownstone=0x906c54, white=0xffffff;

function elevation({a,b,line,face,along,i,stories,corner},data) {
  const {xyz,rgb,uv,indices}=data;
  const w=b-a,h=16+11*stories;
  const tint=brick[i%brick.length], stone=i%4===1?brownstone:limestone;
  const color=new THREE.Color();
  const solid=i%3===0?13:12;
  function quad(tile,tone,points) {
    color.setHex(tone);
    const k=xyz.length/3;
    for(let j=0;j<4;j++) {
      const [u,y,d,shade=1,s=Number(j===1||j===2),t=Number(j>=2)]=points[j];
      const n=line+face*d;
      if(along==='z') xyz.push(m(n),m(y),m(face>0?b-u:a+u));
      else xyz.push(m(face>0?a+u:b-u),m(y),m(n));
      rgb.push(color.r*shade,color.g*shade,color.b*shade);
      uv.push(((tile%4)+0.012+s*0.976)/4,(3-Math.floor(tile/4)+0.012+t*0.976)/4);
    }
    indices.push(k,k+1,k+2,k,k+2,k+3);
  }
  function panel(x,r,y,t,d,tile,tone,base=1,top=base) {
    quad(tile,tone,[[x,y,d,base],[r,y,d,base],[r,t,d,top],[x,t,d,top]]);
  }
  function ledge(x,r,y,t,d,tone,back=0) {
    panel(x,r,y,t,d,15,tone,0.64,1);
    quad(15,tone,[[x,t,d],[r,t,d],[r,t,back],[x,t,back]]);
    quad(15,tone,[[x,y,back,.34],[r,y,back,.34],[r,y,d,.6],[x,y,d,.6]]);
    quad(15,tone,[[x,y,back],[x,y,d],[x,t,d],[x,t,back]]);
    quad(15,tone,[[r,y,d],[r,y,back],[r,t,back],[r,t,d]]);
  }
  const bays=Math.max(2,Math.round(w/9.8)),span=w/bays;
  for(let row=0;row<stories;row++) for(let col=0;col<bays;col++) {
    const x=col*span,y=16+11*row;
    const l=x+span*(i%2?.26:.22), r=2*x+span-l;
    const sill=y+2.1,head=y+9.2;
    const value=(.84+.16*Math.sin(3*col+i))*(row===0?.8:1);
    function wall(u,v,p,q,base,top) {
      const point=(s,t,k)=>[s,t,0,value*k,(s-x)/span,(t-y)/11];
      quad(solid,tint,[point(u,p,base),point(v,p,base),point(v,q,top),point(u,q,top)]);
    }
    wall(x,l,y,y+11,.92,row===stories-1?.38:.92);
    wall(r,x+span,y,y+11,.92,row===stories-1?.38:.92);
    wall(l,r,y,sill,.92,.5);
    wall(l,r,head,y+11,1,row===stories-1?.38:.92);
    panel(l,r,sill,head,-.88,8+(i+row*7+col*5+row*col*11)%4,white,.86,.42);
    quad(15,tint,[[l,sill,0],[l,sill,-.88,.4],[l,head,-.88,.18],[l,head,0,.6]]);
    quad(15,tint,[[r,sill,-.88,.4],[r,sill,0],[r,head,0,.6],[r,head,-.88,.18]]);
    quad(15,stone,[[l,head,-.88,.25],[r,head,-.88,.25],[r,head,0,.6],[l,head,0,.6]]);
    ledge(l-.32,r+.32,sill-.41,sill,.45,stone,-.88);
    panel(l-.4,r+.4,head,head+.67,.06,15,stone,.59,.94);
  }
  // The overhanging masonry returns to the recessed shop threshold.
  panel(0,w,-.56,.12,.015,15,0x392f24);
  quad(15,brownstone,[[0,.02,0],[w,.02,0],[w,.02,-1.12],[0,.02,-1.12]]);
  const shops=Math.max(1,Math.round(w/25));
  for(let j=0;j<shops;j++) {
    const l=j*w/shops, r=(j+1)*w/shops, trade=(i*5+2*j+(corner?1:0))%8;
    panel(l,r,0,14,-.86,trade,white,.68,.92);
    for(const x of [l,r-1.12]) {
      ledge(x,x+1.12,0,14,.18,stone,-.86);
      ledge(x,x+1.12,0,1.8,.32,brownstone,.18);
      ledge(x,x+1.12,12.6,13.4,.41,stone,.18);
    }
    if(trade%3!==1) {
      const cloth=[0xffffff,0xa5bdaf,0xcf9968][i%3];
      quad(14,cloth,[[l+1,9,4],[r-1,9,4],[r-1,11,-.84],[l+1,11,-.84]]);
      panel(l+1,r-1,8.25,9,4,14,cloth,.72,1);
      for(const x of [l+1,r-1]) {
        const k=x===l+1?1:-1;
        quad(15,0x262323,[[x,6,0],[x,9,4],[x+k*.1,9,4],[x+k*.1,6,0]]);
      }
    }
  }
  ledge(0,w,13.5,14.2,.88,stone,-.9);
  panel(0,w,14.2,16,0,13,stone,.98,.49);
  ledge(0,w,15.6,16,.45,stone);
  // Open iron galleries with a narrow ladder against the wall. Share
  // the same rail stock up each stack of landings.
  if(i%4===2 && !corner) {
    const iron=0x37302b;
    const l=span*.2,r=span*1.84;
    for(let j=0;j<stories;j++) {
      const y=17+11*j;
      ledge(l,r,y,y+.27,3.18,iron);
      panel(l,r,y+3.2,y+3.37,3.18,15,iron);
      for(let x=l;x<r;x+=.68)panel(x,x+.084,y+.26,y+3.28,3.15,15,iron);
      for(const x of [l,r]) {
        quad(15,iron,[[x,y-2,0],[x,y,3],[x,y,3.23],[x,y-2.32,0]]);
        quad(15,iron,[[x,y,0],[x,y,3.17],[x,y+3.37,3.17],[x,y+3.37,3.03]]);
      }
      if(j+1===stories)continue;
      for(const x of [span-1,span+1])panel(x,x+.13,y,y+11,3.33,15,iron);
      for(let k=1;k<=11;k++)panel(span-.99,span+1.05,y+k,y+k+.09,3.36,15,iron);
    }
  }
  ledge(0,w,h-1.8,h-1.3,.52,stone);
  ledge(0,w,h-.76,h,1.42,stone,-1.15);
  ledge(0,w,h,h+.35,1.7,0x5b5445,-1.15);
  for(let x=.65;x<w-.45;x+=1.45) ledge(x,x+.42,h-1.31,h-.76,.95,stone);
}

export function neighborhood(kit) {
  const material=new THREE.MeshStandardMaterial({
    map:blockAtlas(kit.quality),vertexColors:true,roughness:.74,side:THREE.DoubleSide,
  });
  const {daylight}=kit.mat('roofGlass').userData.light;
  material.onBeforeCompile=shader=>{
    shader.uniforms.daylight=daylight;
    shader.fragmentShader='uniform float daylight;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 atlas = vec2(vMapUv.x,1.-vMapUv.y)*4.;
      float tile=dot(floor(atlas),vec2(1.,4.));
      vec2 st=fract(atlas);
      vec3 world=cameraPosition-vec3(vec4(vViewPosition,0.)*viewMatrix);
      if(tile<12.) {
        vec3 ray=vec3(vec4(reflect(-normalize(vViewPosition),normal),0.)*viewMatrix);
        float sky=smoothstep(.18,.52,ray.y+.05*sin(ray.x*23.+ray.z*32.));
        float pane=tile<8.?step(.30,st.y)*step(st.y,.83):step(abs(st.x-.5),.44)*step(abs(st.y-.5),.44);
        float lit=tile<8.?1.:step(.52,fract(tile*.309+floor((world.y-1.)/3.353)*.31));
        float sash=tile<8.?1.:smoothstep(.012,.034,abs(st.x-.5))*smoothstep(.016,.055,abs(st.y-.5));
        // The opposite colonnade in the east shop windows, broken up
        // by the pilasters. Trace the sight line to the column row.
        if(world.x < -35. && ray.x>.08 && tile<8.) {
          vec3 hit=world+ray*((3.44-world.x)/ray.x);
          float column=1.-smoothstep(.45,.87,abs(mod(abs(hit.z)-18.78+1.83,3.667)-1.83));
          float wall=step(abs(hit.z),48.)*step(0.,hit.y)*step(hit.y,14.);
          outgoingLight+=vec3(.14,.16,.17)*pane*daylight*wall*(.1+.6*column+.3*step(10.7,hit.y));
        }
        outgoingLight+=pane*sash*(daylight*vec3(.19,.26,.33)*(.09+sky)
          +(1.-daylight)*lit*vec3(1.,.58,.24)*(.18+diffuseColor.r*1.2));
      }
      outgoingLight*=mix(.72,1.,smoothstep(0.,12.,world.y));
      #include <opaque_fragment>
    `);
  };
  const data={xyz:[],rgb:[],uv:[],indices:[]};
  const lots=[];
  for (const front of kit.fronts) {
    const start=data.indices.length;
    const first=data.xyz.length;
    elevation(front,data);
    const box=new THREE.Box3(),point=new THREE.Vector3();
    for(let j=first;j<data.xyz.length;j+=3)box.expandByPoint(point.fromArray(data.xyz,j));
    lots.push({box,start,end:data.indices.length,visible:true});
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(data.xyz,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(data.rgb,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(data.uv,2));
  g.setIndex(data.indices);
  g.computeVertexNormals();
  const mesh=new THREE.Mesh(g,material);
  mesh.name='street frontages';
  mesh.receiveShadow=true;
  kit.object(mesh);
  kit.showFronts=frontageVisibility(mesh,lots);
}

// Keep the vertex data static. Repack a single index range only as a
// building enters or leaves the frame. The coarse cores cast the shadows.
function frontageVisibility(mesh,lots) {
  const g=mesh.geometry,index=g.index;
  const source=index.array.slice();
  index.setUsage(THREE.DynamicDrawUsage);
  const frustum=new THREE.Frustum(),projection=new THREE.Matrix4();
  return (camera,below)=>{
    const {x,y,z}=camera.position;
    const inside=x>m(40) && x<m(745) && Math.abs(z)<m(161) && y<m(48);
    mesh.visible=!below && !inside;
    if(!mesh.visible)return;
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    let changed=false;
    for(const lot of lots) {
      const {min,max}=lot.box;
      // Opposite avenues and the backs of the side streets are hidden
      // behind the station, except from the roof.
      const behind=y<m(48) && (
        (x<m(170) && min.x>m(745)) || (x>m(640) && max.x<m(40)) ||
        (x>m(0) && x<m(788) && Math.abs(z)<m(215) &&
          (min.z>m(260) && z<m(120) || max.z<m(-260) && z>m(-120))));
      const visible=!behind && frustum.intersectsBox(lot.box);
      if(visible!==lot.visible)changed=true;
      lot.visible=visible;
    }
    if(!changed)return;
    let n=0;
    for(const {start,end,visible} of lots) if(visible) {
      index.array.set(source.subarray(start,end),n);
      n+=end-start;
    }
    g.setDrawRange(0,n);
    index.clearUpdateRanges();
    if(n) {
      index.addUpdateRange(0,n);
      index.needsUpdate=true;
    }
  };
}
