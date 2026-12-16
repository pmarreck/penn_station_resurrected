import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { siteModule } from '../support/site.mjs';

const { publicClocks } = await siteModule('js/world/public-clocks.js');
const { bulbTime } = await siteModule('js/world/kiosk.js');
const { Clocks } = await siteModule('js/world/clocks.js');
const { buildConcourse } = await siteModule('js/world/concourse.js');
const { Kit } = await siteModule('js/world/kit.js');
const { WalkWorld } = await siteModule('js/core/walk.js');
const { viewpoint } = await siteModule('js/world/station.js');
const { LEVEL, GRAND_STAIR, m } = await siteModule('js/world/plan.js');

test('P1 stair nosings and landing align with the bridge centerline', () => {
  // Rows on the 1,162 by 1,957 px street plan. Two to three pixels of
  // uncertainty on each stone edge. The scale is independent of the stair.
  for(const [key,row] of [['x0',1077],['landingX0',1032],['landingX1',1024],['x1',981]]) {
    assert.ok(Math.abs(916 + (407.3-GRAND_STAIR[key])*2.0805 - row)<3,key);
  }
});

test('the 1962 lamp banks use a twelve-hour dial with a blank leading position',()=>{
  for(const [minutes,expected] of [[0,'12:00'],[1,'12:01'],[60,' 1:00'],[703,'11:43'],[720,'12:00'],[1439,'11:59']]) {
    assert.equal(bulbTime(60*minutes+59.99),expected);
  }
});

for(const late of [false,true]) {
  test((late?'1962':'Opening')+' south landing frames both working clocks above the stairs',()=>{
    const kit = new Kit(new WalkWorld(4), new Proxy({}, {get:()=>new THREE.MeshBasicMaterial({side:THREE.DoubleSide})}));
    kit.indicators={add(){}};
    kit.late=late;
    kit.clocks=new Clocks();
    const old=globalThis.document;
    try {
      const ctx = new Proxy({}, {get:()=>()=>ctx});
      globalThis.document={createElement:()=>({getContext:()=>ctx})};
      buildConcourse(kit,'low');
      publicClocks(kit);
      kit.object(kit.clocks.build());
    } finally {
      if(old===undefined) delete globalThis.document;
      else globalThis.document=old;
    }
    const scene=kit.build();
    scene.updateMatrixWorld();
    const v=viewpoint('clockHall');
    const landing=kit.walk.highestFloorAt(v.x,v.z,v.floorY+0.5);
    assert.match(landing.floor.name,/landing/);
    const camera=new THREE.PerspectiveCamera(v.fov,390/844,0.05,5000);
    camera.position.set(v.x,landing.y+v.eye,v.z);
    camera.rotation.set(v.pitch,v.yaw,0,'YXZ');
    camera.updateMatrixWorld();
    const faces=kit.clocks.dials.filter(d=>d.matrix.elements[12]>m(530) && d.matrix.elements[10]<0);
    assert.equal(faces.length,2);
    const dialMesh=kit.clocks.group.children[0];
    const spans=[];
    for(const dial of faces) {
      const center=new THREE.Vector3().setFromMatrixPosition(dial.matrix);
      const ndc=center.clone().project(camera);
      assert.ok(Math.abs(ndc.x)<0.01);
      const radius=Math.abs(ndc.y-center.clone().add(new THREE.Vector3(0,dial.radius,0)).project(camera).y);
      spans.push([ndc.y-radius,ndc.y+radius]);
      for(const u of [-0.52,0.52]) {
        const target=center.clone().add(new THREE.Vector3(u*dial.radius,0.21*dial.radius,0));
        const ray=new THREE.Raycaster(camera.position,target.clone().sub(camera.position).normalize());
        const hit=ray.intersectObject(scene,true)[0];
        assert.equal(hit?.object.id,dialMesh.id,'blocked by '+hit?.object.name);
        assert.equal(hit.instanceId,kit.clocks.dials.indexOf(dial));
      }
    }
    assert.ok(spans[0][1]<1 && spans[0][0]>spans[1][1] && spans[1][0]>-1);
    kit.clocks.update({secondsOfDay:0});
    const hand=new THREE.Matrix4();
    kit.clocks.minutes.getMatrixAt(kit.clocks.dials.indexOf(faces[0]),hand);
    assert.ok(hand.elements[5]>m(4));
    kit.clocks.update({secondsOfDay:1800});
    kit.clocks.minutes.getMatrixAt(kit.clocks.dials.indexOf(faces[0]),hand);
    assert.ok(hand.elements[5]<-m(4));
    assert.equal(kit.notices.some(n=>n.text==='BENRUS'),late);
    const hole = kit.walk.highestFloorAt(v.x,m(-122),LEVEL.concourse+0.1);
    assert.equal(hole.floor.name,'stair to incoming trains');
  });
}
