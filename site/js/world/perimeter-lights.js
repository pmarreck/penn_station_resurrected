// Tiled pendentives between the sash and the low aisle walls. Use the
// same edge vertices for glass, reveal and soffit, including square corners.
import * as THREE from 'three';
import { m } from './plan.js';
import { WEST_END, MAIN_Z } from './concourse-geometry.js';

export function perimeterLights(kit,x0,x1,edge,top) {
  const tiles=[], panes=[];
  function bay(x,z,rx,rz) {
    const point=(i,r,h)=>{
      const a=i*Math.PI/12, c=Math.cos(a), s=Math.sin(a);
      const scale=r || 1/Math.max(Math.abs(c),Math.abs(s));
      return [x+rx*scale*c,top+h,z+rz*scale*s];
    };
    for(let i=0;i<24;i++) {
      const rings=[[0,-1.53],[0.76,-0.72],[0.42,-0.46],[0.39,-0.38],[0.39,0]];
      let a,b;
      for (const [r,h] of rings) {
        const u=point(i,r,h), v=point(i+1,r,h);
        if(!a) {
          const upper=p=>[p[0],top,p[2]];
          const inner=(p,q)=>Math.abs(p-q)<0.0001;
          if([u,v].every(([x,,z])=>inner(x,WEST_END) && Math.abs(z)<=MAIN_Z[3]+0.001) ||
             [u,v].every(([x,,z])=>inner(Math.abs(z),MAIN_Z[3]) && x<=WEST_END+0.001))
            tiles.push(...u,...upper(u),...v,...v,...upper(u),...upper(v));
        }
        if(a) tiles.push(...a,...b,...v,...a,...v,...u);
        a=u; b=v;
      }
      panes.push(...a,...b,x,top,z);
    }
    for(const d of [-1,0,1]) {
      const hx=rx*0.39, hz=rz*0.39, k=Math.sqrt(1-d*d/4);
      kit.bar('iron',{x:x-hx*k,y:top,z:z+d*hz/2},{x:x+hx*k,y:top,z:z+d*hz/2},0.06,0.06,{shadow:false});
      kit.bar('iron',{x:x+d*hx/2,y:top,z:z-hz*k},{x:x+d*hx/2,y:top,z:z+hz*k},0.06,0.06,{shadow:false});
    }
  }
  const rx=(WEST_END-x0)/14, rz=(edge-MAIN_Z[3])/2;
  for(const d of [-1,1]) for(let i=1;i<14;i+=2) bay(x0+i*rx,d*(edge-rz),rx,rz);
  const westX=(WEST_END+x1)/2, rw=(x1-WEST_END)/2;
  for(let i=-8;i<=8;i+=2) bay(westX,i*MAIN_Z[3]/9,rw,MAIN_Z[3]/9);
  for(const d of [-1,1]) bay(westX,d*(edge-rz),rw,rz);
  for (const [key,vertices] of [['guastavino',tiles],['roofGlass',panes]]) {
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    g.computeVertexNormals();
    kit.add(key,g,{shadow:key!=='roofGlass'});
  }
}

// View across the tracks toward the Eighth Avenue aisle. Open the wall
// behind the sash, giving every light a real reveal and a stone sill.
export function westWindows(kit,wall,y) {
  const openings=[];
  const x=m(wall)+0.20, r=m(6);
  for(const z of [-132,-104,-76,-48,48,76,104,132].map(m)){
    const y0=y+m(14), spring=y+m(32);
    openings.push({u0:z-r,u1:z+r,y0,y1:spring+r,arch:true});
    const glass=new THREE.Shape();
    glass.moveTo(-r,y0);
    glass.lineTo(r,y0);
    glass.absarc(0,spring,r,0,Math.PI,false);
    glass.closePath();
    kit.add('interiorGlass',new THREE.ShapeGeometry(glass,14).rotateY(-Math.PI/2).translate(x,0,z),{shadow:false});
    kit.box('granite',x-0.45,y0-0.21,z-r-0.18,x+0.2,y0,z+r+0.18,{collide:false});
    const rail=(a,b,w)=>kit.bar('ironLight',{x:x-0.06,y:a[1],z:z+a[0]},{x:x-0.06,y:b[1],z:z+b[0]},w,w,{shadow:false});
    for(let i=-2;i<=2;i++) rail([r*i/3,y0],[r*i/3,spring],0.063);
    for(const h of [y0+m(7),spring]) rail([-r,h],[r,h],0.097);
    for(let i=1;i<8;i++) rail([0,spring],[r*Math.cos(i*Math.PI/8),spring+r*Math.sin(i*Math.PI/8)],0.042);
  }
  return openings;
}
