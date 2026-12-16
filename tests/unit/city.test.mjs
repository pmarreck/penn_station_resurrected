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
