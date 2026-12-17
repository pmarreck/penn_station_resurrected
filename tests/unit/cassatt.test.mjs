import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { siteModule } from '../support/site.mjs';

const { WalkWorld } = await siteModule('js/core/walk.js');
const { Kit } = await siteModule('js/world/kit.js');
const { buildArcade } = await siteModule('js/world/arcade.js');
const { viewpoint } = await siteModule('js/world/station.js');
const { m, LEVEL, ARCADE } = await siteModule('js/world/plan.js');

function stairHall(quality) {
  const kit = new Kit(new WalkWorld(4), new Proxy({}, {
    get: () => new THREE.MeshBasicMaterial({side: THREE.DoubleSide}),
  }));
  kit.quality = quality;
  const words = new Set();
  const ctx = {
    fillRect() {}, strokeRect() {}, createLinearGradient() { return {addColorStop() {}}; },
    fillText(s) { words.add(s); },
  };
  const old = globalThis.document;
  try {
    globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
    buildArcade(kit);
  } finally {
    if (old === undefined) delete globalThis.document;
    else globalThis.document = old;
  }
  const scene = kit.build();
  scene.updateMatrixWorld();
  const aspect = quality === 'low' ? 390 / 844 : 1280 / 800;
  const view = viewpoint('cassatt',aspect);
  const floor = kit.walk.highestFloorAt(view.x,view.z,view.floorY+0.5);
  assert.equal(floor.floor.name,'grand stair, upper flight');
  const eye = new THREE.Vector3(view.x,floor.y+view.eye,view.z);
  const camera = new THREE.PerspectiveCamera(70,aspect,0.05,5000);
  camera.position.copy(eye);
  camera.rotation.set(view.pitch,view.yaw,0,"YXZ");
  camera.updateMatrixWorld();
  const meshes = [];
  scene.traverse(o => { if (o.isMesh) meshes.push(o); });
  function inFrame(target) {
    const ndc = target.clone().project(camera);
    assert.ok(Math.max(Math.abs(ndc.x), Math.abs(ndc.y)) < 1, "outside the frame at " + target.toArray());
  }
  function first(target) {
    inFrame(target);
    const ray = new THREE.Raycaster(eye,target.clone().sub(eye).normalize());
    return ray.intersectObjects(meshes,false)[0]?.object;
  }
  // From the stair, no sky should show between the arcade and loggia.
  for (const s of [-1,1]) {
    const toward = new THREE.Vector3(-1,0,0);
    for (const h of [17,42,55]) {
      const origin = new THREE.Vector3(m(313),m(h),s*m(25));
      const ray = new THREE.Raycaster(origin,toward,0,m(32));
      assert.equal(ray.intersectObjects(meshes,false)[0]?.object.name,'travertine','loggia return at '+[s,h]);
    }
  }
  return { scene, words, first, inFrame };
}

test('the arcade vault closes above the open passage to the vestibule', () => {
  const {scene} = stairHall('medium');
  const spring = LEVEL.arcade + m(ARCADE.springing);
  const x = m(ARCADE.x0), radius = m(ARCADE.halfWidth);
  // Sight line from the shared walk view, then a fan across the whole seam.
  const eye = new THREE.Vector3(24.99452,2.11,-0.1552);
  const aim = new THREE.Vector3(0,0,-1).applyEuler(new THREE.Euler(0.87927,-4.74489,0,'YXZ'));
  const hit = new THREE.Raycaster(eye,aim,0,15).intersectObject(scene)[0];
  assert.equal(hit?.object.name,'travertine');
  for (let i=-9; i<=9; i++) {
    const z = i*radius/10;
    const ray = new THREE.Raycaster(new THREE.Vector3(x+1,spring,z),new THREE.Vector3(-1,0,0),0,2);
    for (const fraction of [0.02,0.5,0.91]) {
      ray.ray.origin.y = spring + fraction*Math.sqrt(radius**2-z**2);
      assert.ok(ray.intersectObject(scene).length,'open at '+[z,fraction]);
    }
    ray.ray.origin.y = LEVEL.arcade+1.6;
    assert.equal(ray.intersectObject(scene).length,0,'passage blocked at '+z);
  }
  for (const side of [-1,1]) {
    const center = x + m(ARCADE.bay/2);
    const ray = new THREE.Raycaster(new THREE.Vector3(center+0.7,spring+1,0),new THREE.Vector3(0,0,side));
    const pane = ray.intersectObject(scene)[0];
    assert.equal(pane.object.name,'windowGlass');
    assert.ok(Math.abs(pane.distance-radius)<1e-5,'glass must meet the vault edge');
  }
});

for (const quality of ['medium','low']) {
  test(quality + ' stair view shows the bronze from plinth to head and the whole dedication', () => {
    const {scene,words,first,inFrame} = stairHall(quality);
    const statue = scene.getObjectByName('Alexander Johnston Cassatt');
    const plaque = scene.getObjectByName('Cassatt inscription');
    assert.ok(statue && plaque);
    const bounds = new THREE.Box3().setFromObject(statue);
    const size = bounds.getSize(new THREE.Vector3());
    assert.ok(Math.abs(size.y - 118 * 0.0254) < 1e-5);
    assert.ok(size.z > m(2) && size.x > m(4));
    const center = bounds.getCenter(new THREE.Vector3());
    for (const fraction of [0.03,0.57,0.95]) {
      const target = center.clone();
      target.y = bounds.min.y + size.y * fraction;
      assert.equal(first(target)?.name,statue.name,'at height ' + fraction);
    }
    // Project the actual float32 corners. Shoot just inside the border so
    // an exact edge shared with empty space cannot round out of the mesh.
    const corners = plaque.geometry.attributes.position;
    for (let i=0; i<corners.count; i++) {
      inFrame(plaque.localToWorld(new THREE.Vector3().fromBufferAttribute(corners,i)));
    }
    for (const x of [-4.25,0,4.25]) for (const y of [-1.2,0,1.2]) {
      const target = plaque.localToWorld(new THREE.Vector3(m(x),m(y),0));
      assert.equal(first(target)?.name,plaque.name,'tablet at ' + [x,y]);
    }
    const dedication = Array.from(words).slice(-7).join(' ').replace(/ +/g,' ');
    assert.equal(dedication,'ALEXANDER JOHNSTON CASSATT PRESIDENT PENNSYLVANIA RAILROAD COMPANY 1899 1906 WHOSE FORESIGHT, COURAGE AND ABILITY ACHIEVED THE EXTENSION OF THE PENNSYLVANIA RAILROAD SYSTEM INTO NEW YORK CITY');
  });
}
