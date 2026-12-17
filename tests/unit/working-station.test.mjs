import {test} from 'node:test';
import assert from 'node:assert/strict';
import {siteModule} from '../support/site.mjs';
import * as THREE from 'three';

const {Lift}=await siteModule('js/world/lifts.js');
const {WalkWorld,WALKER}=await siteModule('js/core/walk.js');
const {m,LEVEL}=await siteModule('js/world/plan.js');
const {tapeAt}=await siteModule('js/world/indicators.js');
const {Trains}=await siteModule('js/world/trains.js');
const {doorOpening}=await siteModule('js/world/coach.js');
const {decodeWalk}=await siteModule('js/ui/navigation.js');

test('an empty cage returns on approach and a fast visitor cannot cross either shut gate',()=>{
  for(const z of [-51,0,51]) {
    const walk=new WalkWorld(4),lift=new Lift(walk,z);
    walk.lifts=[lift];
    walk.addRectFloor(m(590),m(z-16),m(618),m(z+16),LEVEL.platform,'platform');
    const waiting={x:m(604.75),z:m(z-10),y:LEVEL.platform};
    lift.advance(waiting,.1);
    const shut=walk.move(waiting,0,WALKER.briskSpeed);
    assert.ok(shut.z<=m(z-3.8)-WALKER.radius+.0001);
    lift.advance(shut,5);
    const inside=walk.move(shut,0,1.25);
    assert.ok(inside.z>m(z-3.8)+.6);
    lift.advance(inside,2);
    assert.ok(inside.y>LEVEL.platform && inside.y<LEVEL.exitConcourse);
    const tried=walk.move(inside,0,-WALKER.briskSpeed);
    assert.ok(tried.z>=m(z-3.8)+WALKER.radius-.0001);
    const url=[inside.x,inside.y,inside.z,0,0,70].join(',');
    lift.advance(inside,4);
    assert.equal(inside.y,LEVEL.exitConcourse);
    const point=decodeWalk(walk,url);
    assert.equal(point.floor.y,tried.y);
    assert.equal(point.floor.floor,lift.floor);
  }
});

test('departure tapes turn in sequence across midnight, with reproducible intermediate positions',()=>{
  assert.deepEqual(tapeAt(5,0),{text:'12 15',previous:'12 00',step:0});
  assert.equal(tapeAt(5,1.25).step,30);
  assert.equal(tapeAt(5,4).step,60);
  assert.deepEqual(tapeAt(5,1.25),tapeAt(5,86401.25));
  assert.equal(tapeAt(5,86399).text,'12 00');
});

test('coach doors, crowds and moving light sources track the same service on rewind',()=>{
  const saved=globalThis.document;
  const ctx=new Proxy({},{get:()=>()=>ctx});
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  try {
    const bores={mesh:{},lamps:[0,1,2].map(()=>new THREE.Vector2())};
    const trains=new Trains({object(){},costumes:new THREE.Texture(),bores});
    const camera=new THREE.PerspectiveCamera(80,1,.1,500);
    camera.position.set(m(742),LEVEL.platform+1.6,m(7));
    camera.rotation.y=Math.PI;
    camera.updateMatrixWorld();
    const at=(seconds,people=true)=>trains.update(seconds,true,people,camera)[1];
    const entry=trains.runs[1];
    assert.equal(doorOpening(at(-422)),0);
    const opening=doorOpening(at(-418));
    assert.ok(opening>0 && opening<1);
    const run=at(-35);
    assert.equal(doorOpening(run),1);
    assert.equal(entry.doors.position.x,-1.14);
    assert.ok(entry.coaches.some(c=>c.pair.every(mesh=>mesh.visible)));
    assert.ok(trains.traffic.company.count>0);
    at(-35,false);
    assert.ok(entry.coaches.every(c=>!c.pair[1].visible));
    assert.equal(trains.traffic.company.count,0);
    assert.equal(doorOpening(at(-2)),0);
    const arrival=at(-469);
    assert.ok(arrival.x<m(330));
    assert.equal(bores.lamps[1].x,arrival.x);
    assert.ok(at(40).x>m(860));
    assert.deepEqual(at(-35),run);
  } finally {
    if(saved) globalThis.document=saved;
    else delete globalThis.document;
  }
});
