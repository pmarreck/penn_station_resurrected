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

test('in both lanes a hoof plants on the road and swings forward in the air', () => {
  const scene = new Traffic(), matrix = new THREE.Matrix4();
  const tracked = [-1,1].map(dir => streetAt(morning,observer).find(v=>v.dir===dir && v.horse));
  for (const horse of tracked) {
    const feet = scene.hooves;
    const previous = [];
    let planted=0, advancing=0;
    for (let i=0;i<=100;i++) {
      const cabs = scene.update(morning+i/100,observer,true).filter(v=>v.horse);
      const index = cabs.findIndex(c=>c.id===horse.id);
      assert.ok(index>=0);
      for(let j=0;j<4;j++) {
        feet.getMatrixAt(4*index+j,matrix);
        const sole = new THREE.Vector3().setFromMatrixPosition(matrix);
        const height = sole.y-LEVEL.roadway;
        assert.ok(height>=-1e-6);
        const prev = previous[j];
        if (prev && height<1e-5 && prev.height<1e-5) {
          assert.ok(Math.abs(sole.z-prev.z)<0.00002,'hoof slid on pavement by '+(sole.z-prev.z));
          planted++;
        }
        if (prev && height>0.10 && prev.height>0.10) {
          assert.ok((sole.z-prev.z)*horse.dir>0.04,'hoof swung backward relative to cab');
          advancing++;
        }
        previous[j]={height,z:sole.z};
      }
    }
    assert.ok(planted>100 && advancing>80);
  }
});

test('the diagonal trot keeps rigid limbs joined, with fore knees forward and hind hocks back', () => {
  const scene = new Traffic(), matrix = new THREE.Matrix4();
  const joint = (mesh,i,y=0,z=0) => {
    mesh.getMatrixAt(i,matrix);
    return new THREE.Vector3(0,y,z).applyMatrix4(matrix);
  };
  const vertices = scene.hooves.geometry.attributes.position;
  // Front of the cab at the height of the driver's footboard.
  const cab = scene.cabs.geometry.attributes.position;
  let front = 0;
  for (let j=0; j<cab.count; j++) {
    if (Math.abs(cab.getX(j))<0.4 && cab.getY(j)<0.71) front=Math.max(front,cab.getZ(j));
  }
  let contact = false, airborne = false;
  for (let k=0; k<=80; k++) {
    const horse = scene.update(morning+k/100,observer,true).find(v=>v.horse);
    const down = [];
    for (let i=0; i<4; i++) {
      const pivot = joint(scene.legs,i);
      const knee = joint(scene.shins,i);
      const ankle = joint(scene.hooves,i,0.19,-0.055);
      if (i%2===0) assert.ok((knee.z-horse.z)*horse.dir-0.085>front,'hock clips footboard');
      assert.ok(knee.distanceTo(joint(scene.legs,i,-0.58))<0.00002);
      assert.ok(ankle.distanceTo(joint(scene.shins,i,-0.42))<0.00002);
      const flex = new THREE.Vector3().subVectors(knee,pivot).cross(ankle.clone().sub(pivot)).x;
      assert.ok(flex*horse.dir*(i%2?1:-1)>0);
      scene.hooves.getMatrixAt(i,matrix);
      let lowest = Infinity;
      const v = new THREE.Vector3();
      for (let j=0;j<vertices.count;j++) {
        lowest = Math.min(lowest,v.fromBufferAttribute(vertices,j).applyMatrix4(matrix).y);
      }
      assert.ok(lowest>=LEVEL.roadway-1e-6);
      down.push(lowest-LEVEL.roadway<1e-6);
    }
    assert.equal(down[0],down[3]);
    assert.equal(down[1],down[2]);
    assert.ok(!(down[0] && down[1]));
    if (down[0] || down[1]) contact=true;
    else airborne=true;
  }
  assert.ok(contact && airborne);
});
