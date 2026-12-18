import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {siteModule} from '../support/site.mjs';

const {People}=await siteModule('js/world/people.js');
const {WalkWorld}=await siteModule('js/core/walk.js');
const {LEVEL}=await siteModule('js/world/plan.js');
const {cuts,tailored}=await siteModule('js/world/costume.js');

test('standing places allow for outstretched arms and a paper, even on high',()=>{
  for(const count of [60,110,160]) {
    const people=new People(new WalkWorld(),LEVEL,{count});
    const waiting=people.agents.filter(a=>a.kind==='stand');
    assert.equal(waiting.length,Math.round(.18*count));
    for(const a of waiting) for(const b of waiting.slice(a.i+1)) {
      const distance=Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
      assert.ok(distance>=1.2,`passengers ${a.i} and ${b.i} only ${distance} m apart`);
    }
    if(count===160) {
      const readers=waiting.filter(a=>a.reading && a.spot.level==='platform');
      assert.equal(readers.length,2);
      for(const a of readers)
        assert.ok(Math.hypot(a.x-470.68*.3048,a.z)>1,'reader beside platform column');
    }
  }
});

test('the collar encloses the neck base and the nape bends with the head',()=>{
  for(const cut of cuts) for(const detail of [.64,.22]) {
    const {position:p,skinIndex:b,skinWeight:w,uv}=tailored(cut,detail).attributes;
    const bends=new Set(),hair=new Set();
    for(let i=0;i<p.count;i++) {
      const y=p.getY(i),z=p.getZ(i);
      if(b.getX(i)===1 && b.getY(i)===2 && uv.getY(i)>.51) {
        bends.add(w.getY(i));
        if(y<1.52) {
          assert.equal(w.getY(i),0);
          assert.ok(Math.hypot(p.getX(i),z)<.048);
        }
      }
      if(y>1.55 && y<1.67 && z<-.12 && b.getX(i)===2) {
        assert.ok(uv.getY(i)>.51,'bun uses the portrait');
        hair.add(uv.getX(i));
      }
    }
    assert.ok(bends.has(0) && bends.has(1) && bends.size>=4,cut);
    if(['girl','lace','velvet'].includes(cut)) assert.ok(hair.size>=3,cut);
  }
});

test('both hands straddle the page edges with the masthead inclined away from the reader',()=>{
  const people=new People(new WalkWorld(),LEVEL,{count:160,map:new THREE.Texture()});
  const camera=new THREE.PerspectiveCamera(60,1,.02,20);
  const page=people.mesh.newspapers;
  for(const reader of people.agents.filter(a=>a.reading)) {
    for(const a of people.agents) a.hidden=a!==reader;
    reader.heading=0;
    camera.position.set(reader.x,reader.y+1.3,reader.z+1.6);
    camera.updateMatrixWorld();
    people.eye=camera.position;
    people.view.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    people._draw(true);
    assert.equal(page.count,1);
    const m=new THREE.Matrix4();
    page.getMatrixAt(0,m);
    const points=page.geometry.attributes.position;
    const vertex=i=>new THREE.Vector3().fromBufferAttribute(points,i).applyMatrix4(m);
    const corners=Array.from({length:points.count},(_,i)=>vertex(i));
    const bounds=new THREE.Box3().setFromPoints(corners);
    const mid=bounds.getCenter(new THREE.Vector3());
    const left=corners.filter(v=>v.x<bounds.min.x+.001);
    const top=left.find(v=>v.y>mid.y),bottom=left.find(v=>v.y<mid.y);
    const slope=(top.z-bottom.z)/(top.y-bottom.y);
    assert.ok(slope>.5 && slope<1);
    for(const sign of [-1,1]) {
      const wrist=people.company.rig.bones[sign<0?11:14];
      for(const [x,y,z,side] of [[-.023,-.092,.041,-1],[-.022,-.128,.034,1]]) {
        const finger=new THREE.Vector3(x*sign,y,z).applyMatrix4(wrist.matrixWorld);
        finger.x*=reader.fitting.scale;
        finger.multiplyScalar(reader.height).add(new THREE.Vector3(reader.x,reader.y,reader.z));
        const inset=sign*((sign<0?bounds.min.x:bounds.max.x)-finger.x);
        assert.ok(inset>0 && inset<.055,`edge distance ${inset}`);
        const fold=.036*inset/(bounds.max.x-mid.x)*reader.height;
        const dz=finger.z-bottom.z-slope*(finger.y-bottom.y)-fold;
        assert.ok(side*dz>0,`passenger ${reader.i}, thumb behind paper and fingers in front, gap ${dz}`);
      }
    }
  }
});
