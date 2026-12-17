// Section through the running tunnels. The vault and track details are
// illustrative. One light per service in the tunnel material avoids
// relighting the entire station every time a train passes a portal.
import * as THREE from 'three';
import { m, LEVEL, TRACKS } from './plan.js';
import { SERVICES } from '../core/services.js';

export function tunnels(kit,centers,x0,x1,ceiling) {
  const positions=[], coords=[], ids=[];
  const lamps=SERVICES.map(()=>new THREE.Vector2(-1000,1));
  for(const dir of [-1,1]) {
    const start=m(dir<0?x0:x1);
    let edge=m(centers[0]-40);
    const wall=(lo,hi)=>kit.box('concrete',start-.2+dir*.2,LEVEL.rail-1,lo,
      start+.2+dir*.2,ceiling,hi,{name:'portal'});
    for(const [i,s] of SERVICES.entries()) {
      const z=m(centers[s.platform-1]+TRACKS.platformWidth/2+TRACKS.edgeToTrack);
      wall(edge,z-2); edge=z+2;
      const path=[[-2,-.25],[-2,2.8]];
      for(let j=1;j<=16;j++) path.push([-2*Math.cos(Math.PI*j/16),2.8+2*Math.sin(Math.PI*j/16)]);
      path.push([2,-.25],[-2,-.25]);
      const v=(j,d)=>{
        const [u,h]=path[j];
        positions.push(start+dir*d,LEVEL.rail+h,z+u);
        coords.push(u,h,d);
        ids.push(i);
      };
      for(let j=1;j<path.length;j++) {
        v(j-1,0);v(j,0);v(j,190);
        v(j-1,0);v(j,190);v(j-1,190);
      }
      // Dark spandrel between rounded intrados and the flat deck.
      for(let j=1;j<=17;j++) {
        const [u,h]=path[j];
        if(j>1) {
          const [a,b]=path[j-1];
          for(const [x,y] of [[a,b],[u,h],[u,7],[a,b],[u,7],[a,7]]) {
            positions.push(start,LEVEL.rail+y,z+x);
            coords.push(x,y,-1);ids.push(i);
          }
        }
      }
      for(const j of [0,1,2,0,2,3]) {
        positions.push(start+dir*190,LEVEL.rail+(j<2?-.3:5),z+(j===0||j===3?-2:2));
        coords.push(0,0,190);ids.push(i);
      }
    }
    wall(edge,m(centers.at(-1)+40));
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('local',new THREE.Float32BufferAttribute(coords,3));
  g.setAttribute('track',new THREE.Float32BufferAttribute(ids,1));
  const mat=new THREE.ShaderMaterial({
    side:THREE.DoubleSide,uniforms:{lamps:{value:lamps}},
    vertexShader:`
      attribute vec3 local;
      attribute float track;
      uniform vec2 lamps[3];
      varying vec4 p;
      void main(){
        vec2 light=lamps[int(track)];
        p=vec4(local,(position.x-light.x)*light.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec4 p;
      void main(){
        float d=p.z, x=abs(p.x);
        float radial=length(vec2(p.x,p.y-3.48));
        float beam=smoothstep(-.5,2.,p.w)*(1.-smoothstep(.6,1.6,radial/(.5+.28*max(0.,p.w))))/(1.+.008*p.w*p.w);
        float rib=mod(d,3.6);
        float surface=rib<.19?.25:rib<.24?1.4:1.;
        float ash=fract(sin(dot(floor(p.xz*63.+p.y*141.),vec2(43.5,70.2)))*761.3);
        surface*=.78+.22*ash;
        if(p.y<-.23){
          surface=abs(x-.72)<.053?1.45:mod(d,.61)<.26?.19:.39;
        } else if(mod((p.y-x)*4.,1.)<.05) surface*=.45;
        vec3 lit=vec3(.137,.12,.093)*exp(-max(0.,d)*.17)+vec3(1.,.67,.32)*beam;
        if(d>0. && mod(d,9.)<.23 && abs(p.y-2.45)<.12) lit+=vec3(1.,.52,.18);
        gl_FragColor=vec4(lit*surface*(1.-smoothstep(60.,180.,d)),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh=new THREE.Mesh(g,mat);
  mesh.name='Running tunnels';
  kit.object(mesh);
  return {mesh,lamps};
}
