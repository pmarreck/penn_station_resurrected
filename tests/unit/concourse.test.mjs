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

const { vaultGlass } = await siteModule('js/world/vault-glass.js');
const G = await siteModule('js/world/concourse-geometry.js');
for (const quality of ['low', 'medium']) test(quality + ' roof has no open seams or panes twisted across a groin', () => {
  const { position: pos, uv } = vaultGlass(quality).attributes;
  const point = i => new THREE.Vector3().fromBufferAttribute(pos, i);
  const near = (a, b) => Math.abs(a - b) < 0.0001;
  const edges = new Map();
  let area = 0;
  for (let i = 0; i < pos.count; i += 3) {
    const points = [point(i), point(i + 1), point(i + 2)];
    const center = points.reduce((v, p) => v.add(p), new THREE.Vector3()).divideScalar(3);
    const height = G.roofHeight(center.x, center.z);
    assert.ok(height !== null && Math.abs(height - center.y) < 0.005, 'within 5 mm of the arch');
    const cross = G.roofOwner(center.x, center.z) === 'cross';
    const [a,b,c] = points;
    const twice = (b.x-a.x)*(c.z-a.z) - (b.z-a.z)*(c.x-a.x);
    assert.ok(twice > 0);
    area += twice / 2;
    points.forEach((p, j) => {
      assert.ok(near(uv.getX(i+j), (cross ? p.z : p.x) / 0.55));
      assert.ok(near(uv.getY(i+j), (cross ? p.x : p.z) / 2));
      const q = points[(j+1)%3];
      // Only exterior boundaries may have one incident triangle.
      const midX=(p.x+q.x)/2, midZ=(p.z+q.z)/2;
      const west=Math.abs(midZ)<G.MAIN_Z[2] ? G.WEST_END : G.XW;
      const edge=midX>G.XW ? G.MAIN_Z[2] : G.MAIN_Z[3];
      if ([G.XWALL,west].some(x=>near(p.x,x)&&near(q.x,x)) ||
          [-edge,edge].some(z=>near(p.z,z)&&near(q.z,z))) return;
      const pair = [p,q].map(v => v.toArray().join(',')).sort().join('|');
      edges.set(pair, (edges.get(pair) || 0) + 1);
    });
  }
  for (const [edge, n] of edges) assert.equal(n, 2, edge);
  const footprint=(G.XW-G.XWALL)*(G.MAIN_Z[3]-G.MAIN_Z[0]);
  const extension=(G.WEST_END-G.XW)*(G.MAIN_Z[2]-G.MAIN_Z[1]);
  assert.ok(Math.abs(area - footprint - extension) < 0.002);
});

test('both street signs and pilasters stand in front of the side masonry', async () => {
  const { storiedFront } = await siteModule('js/world/sides.js');
  const { streetStairs } = await siteModule('js/world/street-stairs.js');
  const { SIDE_ENTRANCE, BUILDING, STREET_STAIRS } = await siteModule('js/world/plan.js');
  for (const s of [-1,1]) {
    const kit = new Kit(new WalkWorld(4), new Proxy({}, { get: () => new THREE.MeshBasicMaterial({side: THREE.DoubleSide}) }));
    storiedFront(kit, s, SIDE_ENTRANCE.courtEnd, BUILDING.x1, 'front');
    streetStairs(kit, s, LEVEL.concourse+m(10));
    const sign = kit.notices.find(n => n.text === 'CONCOURSE');
    const wall = kit.build().children.filter(o => o.name === 'granite');
    function frontAt(x,y) {
      const p = new THREE.Vector3(m(x),y,m(s*240));
      const hits = new THREE.Raycaster(p,new THREE.Vector3(0,0,-s)).intersectObjects(wall);
      return hits[0] && hits[0].point.z*s;
    }
    assert.ok(frontAt(sign.x, sign.y) < m(s*sign.z), 'sign buried in wall on side ' + s);
    const jamb = STREET_STAIRS.axis + STREET_STAIRS.half;
    assert.ok(frontAt(jamb+0.7,m(6)) > frontAt(jamb+3,m(6)));
    assert.equal(frontAt(sign.x,m(5)), undefined, 'passage is clear at eye level');
  }
});
