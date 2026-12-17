import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { siteModule } from '../support/site.mjs';
const { Traffic, streetAt } = await siteModule('js/world/traffic.js');
const { LEVEL } = await siteModule('js/world/plan.js');
const observer = { x:0, z:0 };
const morning = 8.5*3600;

test('1962 traffic uses motor taxis on one-way Seventh Avenue',()=>{
  const late=new Traffic(true);
  const passing=late.update(morning,observer,true);
  assert.ok(passing.length>0 && passing.every(t=>!t.horse && t.dir===-1));
  assert.equal(late.motors.count,passing.length);
  assert.equal(late.motors.name,'1962 taxicabs');
  assert.ok(streetAt(morning,observer).some(t=>t.horse));
});

test('street traffic follows the clock across rush hour, midnight and time changes', () => {
  const busy = streetAt(morning,observer);
  assert.ok(busy.length > 2*streetAt(2*3600,observer).length);
  assert.ok(busy.some(v => v.horse) && busy.some(v => !v.horse));
  for (let t=0;t<86400;t+=47) {
    const next = streetAt(t+0.25,observer);
    for (const v of streetAt(t,observer)) {
      const after = next.find(a => a.id === v.id);
      if (!after) assert.ok(v.dir*v.z > 126, 'left street early');
      else assert.ok(Math.abs((after.z-v.z)*v.dir - 1.000125) < 0.001);
      const near = streetAt(t,v).find(a => a.id === v.id);
      assert.ok(Math.abs(near.x-v.x) > 1.8, 'traffic must yield at crossing');
    }
  }
  const view = v => [v.x,v.z,v.dir,v.horse];
  assert.deepEqual(streetAt(0,observer).map(view),streetAt(86400,observer).map(view));
  assert.deepEqual(streetAt(morning,observer),busy);
});

test('all wheels touch the road, move with their vehicle, and disappear in solitary mode', () => {
  const scene = new Traffic();
  const vehicles = scene.update(morning,observer,true);
  assert.equal(scene.wheels.count, vehicles.length*4);
  assert.equal(scene.legs.count, scene.cabs.count*4);
  const m = new THREE.Matrix4();
  for(let i=0;i<scene.wheels.count;i++) {
    scene.wheels.getMatrixAt(i,m);
    const radius = new THREE.Vector3().setFromMatrixScale(m).y;
    assert.ok(Math.abs(m.elements[13]-radius-LEVEL.roadway)<1e-6);
  }
  const pose = scene.wheels.instanceMatrix.array.slice();
  scene.update(morning+0.3,observer,true);
  assert.notDeepEqual(scene.wheels.instanceMatrix.array,pose);
  scene.update(morning,observer,true);
  assert.deepEqual(scene.wheels.instanceMatrix.array,pose);
  assert.deepEqual(scene.update(morning,observer,false),[]);
  assert.equal(scene.group.visible,false);
});
