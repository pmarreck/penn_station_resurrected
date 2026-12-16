import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { siteModule } from '../support/site.mjs';

const { WalkWorld } = await siteModule('js/core/walk.js');
const { Kit } = await siteModule('js/world/kit.js');
const { buildTracks } = await siteModule('js/world/tracks.js');
const { buildConcourse } = await siteModule('js/world/concourse.js');
const { LEVEL, m, TRACKS, PLATFORM_STAIR: stairs } = await siteModule('js/world/plan.js');

// Use actual indicator centers as the independent location of each gate.
// Exercise the real layers of the floor even when walking ignores a mesh.
const kit = new Kit(new WalkWorld(4), new Proxy({}, { get: () => new THREE.MeshBasicMaterial({side:THREE.DoubleSide}) }));
const posts = [];
kit.indicators = { add(x,y,z,gate) { posts.push({x,z,gate}); } };
const old = globalThis.document;
try {
  const ctx = new Proxy({}, { get: () => () => ctx });
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  buildConcourse(kit,'low');
  buildTracks(kit,'low');
} finally {
  if (old === undefined) delete globalThis.document;
  else globalThis.document = old;
}
const scene = kit.build().children;
const up = new THREE.Vector3(0,1,0);
function cast(x,y,z,dy,names) {
  const meshes = scene.filter(mesh => names.includes(mesh.name));
  return new THREE.Raycaster(new THREE.Vector3(x,y,z),up.clone().multiplyScalar(Math.sign(dy)),0,Math.abs(dy))
    .intersectObjects(meshes,false).map(h => h.object.name);
}

for (const row of stairs.rows) for (const gate of [4,5,6]) {
  const pair = posts.filter(p => p.gate === gate && Math.abs(p.x-m(row.top)) < m(10));
  const label = row.name + ' gate to platform ' + (gate+1);
  test(label + ' clears both shoulders from the approach to the landing', () => {
    assert.equal(pair.length,2);
    const z = (pair[0].z + pair[1].z)/2;
    assert.ok(Math.abs(z-m((gate-5)*TRACKS.pitch)) + m(stairs.halfWidth) < m(TRACKS.platformWidth/2));
    for (const d of [-3.9,0,3.9]) {
      for (const t of [-4,-2,-1,0,1,2,3,4,9,15,22]) {
        const x = m(row.top + row.dir*t);
        assert.deepEqual(cast(x,LEVEL.concourse+0.05,z+m(d),1.8,['ironLight','iron']),[], 'post in gate at '+[t,d]);
      }
    }
  });
  test(label + ' has an open stairwell through both layers of glass', () => {
    assert.equal(pair.length,2);
    const z = (pair[0].z + pair[1].z)/2;
    for (const t of [1,6,13,22]) for (const d of [-3,0,3]) {
      const x = m(row.top + row.dir*t);
      assert.deepEqual(cast(x,LEVEL.concourse+0.1,z+m(d),-m(5),['vaultFloor','vaultUnderside','lampGlobe']),[]);
    }
  });
}

test('the bay north of Jamaica is open to the rails and every platform lamp is supported', () => {
  const x = m(683), z = m(76.5);
  const atBay = cast(x,LEVEL.concourse+0.05,z,-m(35),['vaultFloor','vaultUnderside','ballast']);
  assert.ok(atBay.includes('ballast') && !atBay.includes('vaultFloor') && !atBay.includes('vaultUnderside'), atBay.join(','));
  const lamps = kit.lamps.filter(l => l.dim && l.y < LEVEL.concourse);
  assert.ok(lamps.length > 32);
  for (const l of lamps) {
    const hit = cast(l.x,l.y+0.51,l.z,0.35,['iron','concrete','vaultUnderside']);
    assert.ok(hit.length, 'unsupported lamp at '+[l.x/m(1),l.z/m(1)]);
    assert.ok(cast(l.x,l.y+0.7,l.z,0.25,['concrete','vaultUnderside']).length, 'missing ceiling above lamp');
  }
});
