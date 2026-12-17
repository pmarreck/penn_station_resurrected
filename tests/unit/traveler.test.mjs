import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {siteModule} from '../support/site.mjs';

const {Traveler,promenade}=await siteModule('js/world/traveler.js');
const {WalkWorld}=await siteModule('js/core/walk.js');
const {LEVEL,ARCADE,m}=await siteModule('js/world/plan.js');
const {viewpoint}=await siteModule('js/world/station.js');

test('the traveler is one bound skin with normalized weights and valid atlas coordinates',()=>{
  const {mesh,bones}=new Traveler();
  const g=mesh.geometry;
  const {skinIndex,skinWeight,position,uv,profile}=g.attributes;
  assert.ok(mesh.isSkinnedMesh && !Array.isArray(mesh.material));
  assert.ok(g.index.count/3 < 16000);
  const used=new Set();
  for(let i=0;i<position.count;i++) {
    let total=0;
    for(let j=0;j<4;j++) {
      const weight=skinWeight.getComponent(i,j);
      if(weight>0) used.add(skinIndex.getComponent(i,j));
      total+=weight;
    }
    assert.ok(Math.abs(total-1)<1e-6);
    if(profile.getZ(i)>0) assert.ok(profile.getX(i)*1536<=1504,'hair reached the plate margin');
    for(const n of [uv.getX(i),uv.getY(i),profile.getX(i),profile.getY(i),profile.getZ(i)])
      assert.ok(n>=0 && n<=1);
  }
  assert.deepEqual(used,new Set(bones.map((_,i)=>i)));
});

test('both leather soles stay planted in world space during their half-strides',()=>{
  const actor=new Traveler();
  const {mesh}=actor;
  const g=mesh.geometry.attributes;
  for(const [i,ankle] of [5,8].entries()) {
    const sole=[];
    for(let j=0;j<g.position.count;j++)
      if(g.skinIndex.getX(j)===ankle && g.position.getY(j)===0) sole.push(j);
    assert.ok(sole.length>2);
    let start;
    for(let k=0;k<=32;k++) {
      const phase=i/2+k/64;
      actor.cycle=phase;
      actor.pose(1);
      mesh.position.set(0,0,phase*1.36);
      mesh.rotation.y=0;
      mesh.updateMatrixWorld(true);
      const points=sole.map(j=>mesh.localToWorld(mesh.getVertexPosition(j,new THREE.Vector3())));
      start??=points;
      points.forEach((point,n)=>{
        assert.ok(Math.abs(point.y)<1e-5);
        assert.ok(point.distanceTo(start[n])<1e-5);
      });
    }
  }
});

test('the arcade stop frames the passenger, who pauses then walks a complete circuit',()=>{
  const actor=new Traveler(),walk=new WalkWorld();
  const visitor=viewpoint('traveler');
  visitor.y=visitor.floorY;
  const z=m(ARCADE.halfWidth);
  walk.addRectFloor(m(ARCADE.x0),-z,m(ARCADE.x1),z,LEVEL.arcade,'arcade');
  const p=actor.mesh.position;
  const origin=p.clone();
  assert.ok(Math.abs(Math.atan2(visitor.x-p.x,visitor.z-p.z)-visitor.yaw)<0.001);
  let left=false,returned=false,blink=false;
  for(let k=1;k<=1800;k++) {
    actor.update(0.05,visitor,walk);
    if(k<=100) assert.ok(p.distanceTo(origin)<1e-6);
    if(actor.lid.value>0.95) blink=true;
    if(k===100) visitor.z=0; // Step clear of his avoidance radius.
    const goal=promenade(actor.distance);
    assert.ok(Math.hypot(goal.x-p.x,goal.z-p.z)<1e-6);
    assert.equal(p.y,LEVEL.arcade);
    if(p.z>4) left=true;
    if(left && p.distanceTo(origin)<0.1) returned=true;
  }
  assert.ok(returned && blink);
  actor.reset();
  assert.ok(p.distanceTo(origin)<1e-6);
});
