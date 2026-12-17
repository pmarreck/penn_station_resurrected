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

test('the return stair passes beneath the rake of the outgoing flight', () => {
  const eye = new THREE.Vector3(172.16619,-11.54959+1.6,-0.39831);
  const look = new THREE.Vector3(0,0,-1).applyEuler(new THREE.Euler(-0.12349,1.76058,0,'YXZ'));
  const structure = scene.filter(o => ['concrete','iron'].includes(o.name));
  assert.deepEqual(new THREE.Raycaster(eye,look,0,5).intersectObjects(structure,false),[]);
  // The underside still spans the track, with a constant pitch and enough
  // clearance for a passenger coming off the lower flight at x=553 ft.
  for (const x of [553.2,555.1,557.4]) {
    const floor = kit.walk.highestFloorAt(m(x),0,LEVEL.exitConcourse);
    assert.equal(floor.floor.name,'stair to the exit concourse');
    const ray = new THREE.Raycaster(new THREE.Vector3(m(x),floor.y+0.1,0),up);
    const hit = ray.intersectObjects(structure,false)[0];
    assert.equal(hit.object.name,'concrete');
    assert.ok(hit.distance>2 && Math.abs(hit.face.normal.x)>0.4 && hit.face.normal.y < -0.8);
  }
});

test('iron lining stands clear of both glass courses around the Long Island stair', () => {
  const faces = scene.filter(o => ['vaultFloor','vaultUnderside','iron'].includes(o.name));
  for (const h of [-0.3,-0.69]) for (const z of [-127,-123,-119]) {
    for (const direction of [[1,0,0],[-1,0,0],[0,0,1]]) {
      const origin = new THREE.Vector3(m(605.16),LEVEL.concourse+h,m(z));
      const hits = new THREE.Raycaster(origin,new THREE.Vector3(...direction)).intersectObjects(faces,false);
      const edge = hits.find(hit => hit.object.name.startsWith('vault'));
      assert.equal(hits[0].object.name,'iron');
      assert.ok(edge.distance-hits[0].distance>0.04,'overlapping edge at '+[h,z,direction]);
    }
  }
});

test('the sloped railing has a brass grip, a crossed center and daylight through the panel', () => {
  const panels = scene.filter(o => ['iron','ironLight','brass'].includes(o.name));
  const probe = (fraction,h) => {
    // First panel of five between the west gate and the landing.
    const x = m(655 + 39*14/44*fraction/3);
    const y = LEVEL.concourse+(LEVEL.platform-LEVEL.concourse)*(14/44)*fraction/3;
    const ray = new THREE.Raycaster(new THREE.Vector3(x,y+h,0),new THREE.Vector3(0,0,1),0,m(4.5));
    return ray.intersectObjects(panels,false).map(hit=>hit.object.name);
  };
  assert.ok(probe(0.5,0.96).includes('brass'));
  assert.ok(probe(0.5,0.485).includes('ironLight'));
  assert.deepEqual(probe(0.2,0.485),[]);
});

const { lampField } = await siteModule('js/world/atmosphere.js');

test('the chandelier over the ticket offices stays lit and light swaps are continuous', () => {
  const chandelier = kit.lamps.find(l => Math.abs(l.x - 165.4556) < 0.01 && l.z === 0);
  assert.ok(chandelier);
  for (const count of [4,8]) {
    let prior;
    // Follow the reported sight line in 2.5 cm increments, continuing past
    // both bookmarks to include swaps at both quality settings.
    for (let i = -160; i <= 200; i++) {
      const eye = {x:179.77637 - 0.98508*i/40, y:LEVEL.concourse+1.6, z:-1.87133 + 0.09901*i/40};
      const field = new Map(lampField(kit.lamps, eye, count).map(({l,weight}) => [l,weight]));
      if (i >= 0 && i <= 40) assert.ok(field.get(chandelier) > 0.5, 'dark chandelier at '+eye.x);
      if (prior) for (const l of new Set([...prior.keys(),...field.keys()])) {
        assert.ok(Math.abs((field.get(l) ?? 0) - (prior.get(l) ?? 0)) < 0.02, 'lamp pop at '+eye.x);
      }
      prior = field;
    }
  }
});

test('merged architecture shares vertices while keeping every triangle and its material', () => {
  const batches = scene.filter(o => o.isMesh && !o.matrixAutoUpdate && !o.isInstancedMesh);
  let vertices = 0, corners = 0;
  for (const {geometry:g} of batches) {
    if (!g.index) continue;
    vertices += g.attributes.position.count;
    corners += g.index.count;
  }
  assert.ok(corners > 100000 && vertices < corners * 0.75, JSON.stringify({vertices,corners}));
});

test('the three west flights have two level rests, independent of the bridge',()=>{
  const at=x=>kit.walk.highestFloorAt(m(x),m(56),LEVEL.concourse+0.1);
  const flats=[];
  for(let x=656;x<=701;x+=0.25) {
    if(at(x).floor.name==='stair landing' && at(x-0.25).floor.name!=='stair landing') flats.push(x);
  }
  assert.equal(flats.length,2);
  for(const x of flats) {
    assert.equal(at(x).y,at(x+3).y);
    assert.ok(Math.abs(at(x).y-LEVEL.exitConcourse)>0.3);
    assert.ok(cast(m(x+2),LEVEL.platform-0.1,m(56),0.2,['iron']).includes('iron'));
  }
});
test('both end stairs penetrate both faces of the deck',()=>{
  for(const s of [-1,1])for(const z of [116,123,131]){
    const x=m(605);
    assert.deepEqual(cast(x,LEVEL.concourse+0.1,m(z*s),-m(5),['vaultFloor','vaultUnderside']),[]);
    assert.equal(kit.walk.highestFloorAt(x,m(z*s),LEVEL.concourse+0.1).floor.name,'stair to incoming trains');
  }
});
