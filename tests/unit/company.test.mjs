import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {siteModule} from '../support/site.mjs';

const {Company,fitting}=await siteModule('js/world/company.js');
const {Traffic}=await siteModule('js/world/traffic.js');
const {Traveler}=await siteModule('js/world/traveler.js');

test('every cut has two meshes sharing one uniform pose table and a valid skin',()=>{
  const company=new Company(new THREE.Group(),new THREE.Texture(),120);
  assert.deepEqual(new Set(company.batches.keys()),
    new Set(['boy','girl','clerk','porter','lace','velvet','tweed','frock']));
  const materials=new Set();
  for(const [near,far] of company.batches.values()) {
    assert.ok(far.geometry.index.count<near.geometry.index.count/2);
    for(const mesh of [near,far]) {
      materials.add(mesh.material);
      const {skinIndex,skinWeight,uv,position,normal}=mesh.geometry.attributes;
      for(const a of [position,normal,uv]) assert.ok(a.array.every(Number.isFinite),mesh.name);
      for(let i=0;i<position.count;i++) {
        for(const bone of [skinIndex.getX(i),skinIndex.getY(i)])
          assert.ok(bone>=0 && bone<company.rig.bones.length);
        const x=skinWeight.getX(i),y=skinWeight.getY(i);
        assert.ok(x>=0 && y>=0 && Math.abs(x+y-1)<1e-6);
        if(uv.getY(i)>0.51) {
          assert.ok(uv.getX(i)*1536<=418 && uv.getX(i)>=0);
          assert.ok((1-uv.getY(i))*2560<=418 && uv.getY(i)<=1);
        }
      }
    }
  }
  assert.equal(materials.size,1);
});

test('costume batches keep separate pose rows even when the same person changes detail',()=>{
  const company=new Company(new THREE.Group(),new THREE.Texture(),120);
  const a={i:4,kind:'walk',x:0,y:0,z:0,heading:1,height:1,phase:1,cycle:0};
  a.fitting=fitting(a);
  assert.equal(a.fitting.cut,'porter');
  const b={...a,cycle:0.31};
  const [near,far]=company.batches.get('porter');
  company.begin();
  company.place(a,1);
  company.place(b,81);
  company.finish();
  const data=company.poses.image.data,n=company.rig.bones.length*16;
  const first=data.slice(0,n),second=data.slice(n,2*n);
  assert.ok(data.every(Number.isFinite));
  assert.notDeepEqual(first,second);
  assert.equal(near.geometry.attributes.passenger.getZ(0),0);
  assert.equal(far.geometry.attributes.passenger.getZ(0),1);
  company.begin();
  company.place(b,1);
  company.finish();
  assert.equal(near.count,1);
  assert.equal(far.count,0);
  assert.deepEqual(second,data.slice(0,n));
  company.begin();
  company.place({...a,kind:'stand',reading:true},1);
  company.place(b,1);
  assert.deepEqual(second,data.slice(n,2*n),'a reader must not change the next pose');
  assert.equal(fitting({...a,spot:{facing:0}}).cut,'clerk');
  assert.equal(fitting({...a,child:true,playmate:1}).cut,'girl');
  assert.equal(fitting({...a,child:true,playmate:0}).cut,'boy');
});

test('the running child plants a foot for the shorter contact interval',()=>{
  const actor=new Traveler();
  const ankle=actor.bones[5],foot=new THREE.Vector3();
  for(const run of [0.25,0.5,1]) {
    const contact=0.5-0.15*run;
    for(let i=0;i<=35;i++) {
      actor.cycle=contact*i/35;
      actor.pose(1,run);
      actor.mesh.position.set(0,0,0.68*i/35);
      actor.mesh.rotation.y=0;
      ankle.getWorldPosition(foot);
      assert.ok(Math.abs(foot.y-0.075)<1e-6 && Math.abs(foot.z-0.34)<1e-6);
    }
  }
});

test('drivers, harness and horse coat share their respective vehicle batches',()=>{
  const map=new THREE.Texture(),bay=new THREE.Texture();
  const {horses,cabs,motors}=new Traffic(false,{map,bay});
  assert.equal(horses.material.map,bay);
  const u=horses.geometry.attributes.uv.array.filter((_,i)=>i%2===0);
  assert.ok(u.some(x=>x<0) && u.some(x=>x>0));
  for(const part of [cabs,motors]) {
    assert.equal(part.material.map,map);
    const {position,polish,uv}=part.geometry.attributes;
    assert.equal(position.count,polish.count);
    assert.equal(position.count,uv.count);
    assert.ok(uv.array.every(Number.isFinite));
    assert.ok(uv.array.some((v,i)=>i%2 && v>0.51));
  }
});
