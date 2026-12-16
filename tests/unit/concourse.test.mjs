import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { siteModule } from '../support/site.mjs';
import views from '../browser/matched-views.json' with { type: 'json' };

const { buildConcourse } = await siteModule('js/world/concourse.js');
const { WalkWorld } = await siteModule('js/core/walk.js');
const { Kit } = await siteModule('js/world/kit.js');
const { m, LEVEL } = await siteModule('js/world/plan.js');

// Measured on the full Detroit plates scaled to 1150 px wide. From left
// to right: 33rd Street stair, three main posts, wall post (E42).
for (const [id, observations] of [['F2', [225, 397, 527, 888, 993]], ['F3', [79, 270, 426, 796, 875]]]) {
  test(id + ' projects the stair and posts into their photographed positions', () => {
    const { camera: c, aspect } = views.views.find(v => v.name.startsWith(id));
    const f = 1150 / aspect * c.horizon / Math.tan(c.fov * Math.PI / 360);
    const h = c.heading * Math.PI / 180;
    for (const [i, [x, z]] of [[605, 160], [556, 133.5], [556, 47.67], [556, -47.67], [529.5, -47.67]].entries()) {
      const dx = x - c.x, dz = z - c.z;
      const depth = dx * Math.cos(h) + dz * Math.sin(h);
      const u = 575 + f * (dz * Math.cos(h) - dx * Math.sin(h)) / depth;
      assert.ok(depth > 0 && Math.abs(u - observations[i]) < 18, 'landmark ' + i + ' at ' + u);
    }
  });
}

test('the east glass is exposed above all three cornices and in the central screen', () => {
  // Only the lettering needs a canvas. Intersect the built triangles,
  // including the wall behind the projection, in both directions.
  const kit = new Kit(new WalkWorld(4), new Proxy({}, { get: () => new THREE.MeshBasicMaterial({side: THREE.DoubleSide}) }));
  kit.indicators = { add() {} };
  const old = globalThis.document;
  try {
    globalThis.document = { createElement: () => ({ getContext: () => ({ fillRect() {}, fillText() {} }) }) };
    buildConcourse(kit, 'low');
  } finally {
    if (old === undefined) delete globalThis.document;
    else globalThis.document = old;
  }
  const wall = kit.build().children.filter(o => ['granite', 'roofGlass', 'interiorGlass', 'iron', 'ironLight'].includes(o.name));
  function through(h, z, dir = -1) {
    const p = new THREE.Vector3(m(528 - dir * 8), LEVEL.concourse + m(h), m(z));
    return new Set(new THREE.Raycaster(p, new THREE.Vector3(dir, 0, 0), 0, m(16))
      .intersectObjects(wall).map(hit => hit.object.name));
  }
  for (const z of [-89, 2, 89]) {
    const hits = through(79, z);
    assert.ok(hits.has('roofGlass') && !hits.has('granite'), 'east light at ' + z + ' hit ' + [...hits]);
  }
  for (const dir of [-1, 1]) {
    assert.deepEqual(through(31, 2, dir), new Set(['interiorGlass']));
    assert.ok(through(60, 2, dir).has('granite'), 'stone between the two lights');
    assert.equal(through(5, 18, dir).size, 0, 'open route to the gates');
  }
});

const { glazingGrid } = await siteModule('js/world/ironwork.js');

test('straight purlins meet the groin instead of stopping a sample short', () => {
  const bars = [];
  glazingGrid({ add: (a, b) => bars.push([a.x, b.x]) }, {
    x0: 0, x1: 10, z0: 0, z1: 0, along: 'x', every: 1, step: 0.9,
    heightAt: () => 28, owns: x => x < 3.3 || x > 7.78, w: 0.08, d: 0.2,
  });
  assert.equal(bars[0][0], 0);
  assert.ok(bars.some(([a, b]) => Math.abs(b - 3.3) < 0.002));
  assert.ok(bars.some(([a]) => Math.abs(a - 7.78) < 0.002));
  assert.ok(bars.every(([a, b]) => b <= 3.302 || a >= 7.778));
  assert.equal(bars.at(-1)[1], 10);
});
