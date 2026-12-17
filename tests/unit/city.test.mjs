import { test } from 'node:test';
import assert from 'node:assert/strict';
import { siteModule } from '../support/site.mjs';

test('outside() leaves the parts of a range between and around the gaps', async () => {
  const { outside } = await siteModule('js/world/city.js');
  assert.deepEqual(outside(0, 100, [[10, 20], [50, 60]]), [[0, 10], [20, 50], [60, 100]]);
  assert.deepEqual(outside(0, 100, [[-5, 10], [90, 120]]), [[10, 90]]);
  assert.deepEqual(outside(0, 100, []), [[0, 100]]);
  assert.deepEqual(outside(0, 100, [[0, 100]]), []);
});

test('the cross streets follow the grid, with 32nd Street on the station axis', async () => {
  const { CROSS_STREETS } = await siteModule('js/world/city.js');
  const { BUILDING } = await siteModule('js/world/plan.js');
  for (const c of CROSS_STREETS) assert.equal(c.z1 - c.z0, 60, `${c.name} is 60 ft wide`);
  const [s31, s32, s33] = CROSS_STREETS;
  assert.equal((s32.z0 + s32.z1) / 2, 0);
  // Two blocks of 200 ft 10 in and 32nd Street between 31st and 33rd.
  assert.ok(Math.abs(s33.z0 - s31.z1 - (2 * 200.83 + 60)) < 1e-9);
  // The station, 430 ft 6 in wide, stands inside the street lines.
  assert.ok(s31.z1 < -BUILDING.halfWidth && s33.z0 > BUILDING.halfWidth);
});

test('shopfronts turn both corners and the sash sits inside the wall', async () => {
  const { rowOfFronts } = await siteModule('js/world/city.js');
  const { neighborhood } = await siteModule('js/world/neighborhood.js');
  const { m } = await siteModule('js/world/plan.js');
  const THREE = await import('three');
  const objects = [];
  const kit = {
    box() {}, object: o => objects.push(o),
    mat: () => ({userData:{light:{daylight:{value:1}}}}),
  };
  const line=-119;
  rowOfFronts(kit,{along:'z',face:1,line,u0:30,u1:230.83,seed:0});
  const row=kit.fronts.filter(f=>!f.corner);
  assert.equal(row[0].a,30);
  assert.equal(row.at(-1).b,230.83);
  assert.equal(kit.fronts.filter(f=>f.corner).length,2);
  for(const [j,f] of row.entries()) {
    if(j)assert.equal(f.a,row[j-1].b);
    assert.ok(f.b-f.a>=22);
  }
  const old=globalThis.document;
  try {
    const ctx=new Proxy({}, {get:()=>()=>ctx});
    globalThis.document={createElement:()=>({getContext:()=>ctx})};
    neighborhood(kit);
  } finally {
    if(old===undefined)delete globalThis.document;
    else globalThis.document=old;
  }
  const mesh=objects.find(o=>o.name==='street frontages');
  function depth(u,y) {
    const origin=new THREE.Vector3(m(line+10),m(y),m(row[0].b-u));
    const hit=new THREE.Raycaster(origin,new THREE.Vector3(-1,0,0)).intersectObject(mesh)[0];
    assert.ok(hit);
    assert.ok(hit.face.normal.x>0);
    return hit.point.x-m(line);
  }
  assert.ok(depth(4.5,22)<-.2);
  assert.ok(Math.abs(depth(1,22))<1e-5);
  assert.ok(depth(4.5,17.9)>.1);
  assert.ok(depth(5,8.6)>1);
  const camera=new THREE.PerspectiveCamera(65,1.6,.05,500);
  camera.position.set(m(line+10),1.6,m(row[0].b-7));
  camera.lookAt(m(line),1.6,camera.position.z);
  kit.showFronts(camera,false);
  const count=mesh.geometry.drawRange.count;
  assert.ok(count>0 && count<mesh.geometry.index.count);
  const version=mesh.geometry.index.version;
  kit.showFronts(camera,false);
  assert.equal(mesh.geometry.index.version,version);
  camera.rotateY(Math.PI);
  kit.showFronts(camera,false);
  assert.equal(mesh.geometry.drawRange.count,0);
  kit.showFronts(camera,true);
  assert.equal(mesh.visible,false);
});
