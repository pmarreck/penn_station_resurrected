import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { siteModule } from '../support/site.mjs';

const { Grinder }=await siteModule('js/world/grinder.js');
const { ORGAN }=await siteModule('js/audio/organ.js');
const { WalkWorld }=await siteModule('js/core/walk.js');
const { People }=await siteModule('js/world/people.js');
const { Traffic }=await siteModule('js/world/traffic.js');
const { LEVEL }=await siteModule('js/world/plan.js');
const { PROMENADE, samples }=await siteModule('js/world/people-paths.js');

test('organ, collision, and sound share a location, with the hand on the crank throughout',()=>{
  const world=new WalkWorld();
  world.addRectFloor(-20,0,0,60,0);
  const g=new Grinder(world);
  assert.equal(g.body.position.x,ORGAN.x);
  assert.equal(g.body.position.z,ORGAN.z);
  const toCart=()=>world.move({x:ORGAN.x-1.5,y:0,z:ORGAN.z},1.5,0);
  for(const [hour,enabled,shown] of [[8,true,false],[9,true,true],[15,false,false],[20.99,true,true],[21,true,false]]) {
    g.update(hour,enabled,0);
    assert.equal(g.body.visible,shown);
    assert.equal(toCart().x<ORGAN.x-0.5,shown);
  }
  for(let i=0;i<72;i++) {
    g.update(10,true,i*Math.PI/36);
    const hand=g.fore.localToWorld(new THREE.Vector3(0,-0.314,0));
    const handle=g.crank.localToWorld(new THREE.Vector3(-0.63,0.119,0));
    const elbow=g.arm.localToWorld(new THREE.Vector3(0,-0.314,0));
    assert.ok(hand.distanceTo(handle)<1e-6);
    assert.ok(elbow.distanceTo(g.fore.getWorldPosition(new THREE.Vector3()))<1e-6);
  }
  for(const sample of samples(1).filter(s=>s.name==='promenade')) {
    for(const c of world.circles) assert.ok(Math.hypot(sample.x*0.3048-c.x,sample.z*0.3048-c.z)>c.r+0.28);
  }
});

test('at midday both streams walk past the cart and near portraits follow the body',()=>{
  const world=new WalkWorld();
  world.addRectFloor(-20,-80,0,80,0);
  const people=new People(world,LEVEL,{count:60});
  const camera=new THREE.PerspectiveCamera(70,1,0.05,500);
  camera.position.set(-10,1.6,23);
  camera.lookAt(ORGAN.x,1,ORGAN.z);
  people.update(0,camera.position,12,true,camera);
  const along=people.agents.filter(a=>!a.hidden && a.points?.[0]===PROMENADE[0]);
  assert.ok(along.some(a=>Math.cos(a.heading)>0.9));
  assert.ok(along.some(a=>Math.cos(a.heading)<-0.9));
  const a=people.agents.find(a=>a.woman && a.kind==='walk');
  for(const other of people.agents) other.hidden=other!==a;
  Object.assign(a,{x:-9,y:0,z:27,heading:0});
  const {bodices,skin,dress}=people.mesh;
  const head=new THREE.Matrix4(),hem=new THREE.Matrix4();
  for(let i=0;i<32;i++){
    a.cycle=i/32;
    people._draw(true);
    assert.equal(bodices.count,1);
    assert.equal(skin.count,2);
    bodices.getMatrixAt(0,head);
    dress.getMatrixAt(0,hem);
    assert.ok(Math.abs(head.elements[13]-hem.elements[13]-1.47*a.height)<1e-6);
  }
  a.z+=20;
  people._draw(true);
  assert.equal(bodices.count,0);
  assert.equal(skin.count,3);
});

test('turn away from traffic and its geometry goes away while its sound sources remain',()=>{
  const camera=new THREE.PerspectiveCamera(65,1,0.05,500);
  camera.position.set(0,1.6,0);
  camera.lookAt(1,1.6,0);
  camera.updateMatrixWorld();
  for(const era of [false,true]) {
    const traffic=new Traffic(era);
    const visible=traffic.update(30600,camera.position,true);
    assert.ok(visible.length>0);
    assert.deepEqual(traffic.update(30600,camera.position,true,camera),visible);
    for(const mesh of traffic.group.children) assert.equal(mesh.count,0);
    for(const value of traffic.motors.geometry.attributes.normal.array) assert.ok(Number.isFinite(value));
  }
});

test('a street view retains the city pavement, with only occluded sections clipped',async()=>{
  const {Kit}=await siteModule('js/world/kit.js');
  const {visibleLevels,viewpoint}=await siteModule('js/world/station.js');
  const kit=new Kit(new WalkWorld(),{stone:new THREE.MeshStandardMaterial()});
  // Deliberately add parts out of order, as with the late clock housings.
  const sections=['street','columns',null,'halls','tracks'];
  for(const i of [4,1,2,0,3]){
    kit.section=sections[i];
    kit.add('stone',new THREE.PlaneGeometry().translate(i,0,0));
  }
  const mesh=kit.build().children[0],g=mesh.geometry;
  const station={ranges:[mesh],trackLevel:[],approach:[],highSteel:[],showFronts(){}};
  function visible(name){
    const {x,z,floorY,eye}=viewpoint(name);
    visibleLevels(station,{position:{x,y:floorY+eye,z}});
    const {start,count}=g.drawRange;
    const center=i=>Math.round(g.attributes.position.getX(g.index.getX(i))+0.5);
    return Array.from({length:count/6},(_,i)=>sections[center(start+6*i)]);
  }
  assert.deepEqual(visible('street'),['street','columns',null]);
  assert.deepEqual(visible('waitingRoom'),sections.slice(0,4));
  assert.deepEqual(visible('locomotive'),[null,'halls','tracks']);
  assert.deepEqual(visible('organ'),['street','columns',null]);
});
