import { test } from 'node:test';
import assert from 'node:assert/strict';
import { siteModule } from '../support/site.mjs';

const { planTransform, PLAN_BOUNDS, levelOf } = await siteModule('js/ui/map.js');

test('the plan puts Seventh Avenue at the bottom and 33rd Street to the right', () => {
  const t = planTransform(520, 900);
  const [, yStreet] = t.toScreen(-20, 0);      // Seventh Avenue sidewalk
  const [, yConcourse] = t.toScreen(190, 0);   // concourse, to the west
  assert.ok(yStreet > yConcourse, 'walking west goes up the plan');
  const [xSouth] = t.toScreen(100, -50), [xNorth] = t.toScreen(100, 50);
  assert.ok(xNorth > xSouth, 'north is to the right');
});

test('the plan transform inverts exactly and keeps the station on the canvas', () => {
  const t = planTransform(520, 900);
  for (const [x, z] of [[0, 0], [124, 126], [190, -40], [-30, 65], [260, 10]]) {
    const [px, py] = t.toScreen(x, z);
    const [x2, z2] = t.toPlan(px, py);
    assert.ok(Math.abs(x2 - x) < 1e-9 && Math.abs(z2 - z) < 1e-9);
  }
  for (const x of [PLAN_BOUNDS.x0, PLAN_BOUNDS.x1]) for (const z of [PLAN_BOUNDS.z0, PLAN_BOUNDS.z1]) {
    const [px, py] = t.toScreen(x, z);
    assert.ok(px >= 0 && px <= 520 && py >= 0 && py <= 900, `corner ${x}, ${z} off the canvas`);
  }
});

test('track level begins below the concourse', () => {
  assert.equal(levelOf(-6.4), 'station');
  assert.equal(levelOf(-9.6), 'exit');
  assert.equal(levelOf(0.5), 'station');
  assert.equal(levelOf(-13.5), 'tracks');
});
