import { test } from 'node:test';
import assert from 'node:assert/strict';
import { siteModule } from '../support/site.mjs';

const { makeFrame, SEVENTH_AVENUE } = await siteModule('js/world/frame.js');
const THREE = await import('three');
const FT = 0.3048;
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

test('the Seventh Avenue frame is the world: d is x, u is z', () => {
  const p = SEVENTH_AVENUE.p(10, 2, -5);
  close(p.x, 10 * FT); close(p.y, 2); close(p.z, -5 * FT);
  assert.deepEqual(SEVENTH_AVENUE.outward, { x: -1, z: -0 });
});

test('a side-street frame turns d and u with the front', () => {
  // 33rd Street: the front faces north (+z); inward is -z.
  const F = makeFrame({ x: 400, z: 225 }, { x: 0, z: -1 });
  const p = F.p(10, 0, 3);
  close(p.x, 403 * FT); close(p.z, 215 * FT);
  close(F.outward.z, 1);
});

test('boxes stay axis-aligned and keep their extent', () => {
  const F = makeFrame({ x: 400, z: -225 }, { x: 0, z: 1 });
  let got;
  F.box({ box: (...a) => { got = a; } }, 'granite', 0, 0, -2, 4, 1, 2);
  const [, x0, , z0, x1, , z1] = got;
  close(x1 - x0, 4 * FT); close(z1 - z0, 4 * FT);
  close(z0, -225 * FT); close(z1, -221 * FT);
});

test('orient turns geometry built facing -x to face outward', () => {
  const F = makeFrame({ x: 0, z: 0 }, { x: 0, z: -1 });   // faces +z
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0], 3));
  F.orient(g);
  const a = g.attributes.position;
  close(Math.round(a.getX(0) * 1e6) / 1e6, 0); close(Math.round(a.getZ(0) * 1e6) / 1e6, 1);
});

test('a frame must face along an axis', () => {
  assert.throws(() => makeFrame({ x: 0, z: 0 }, { x: 0.6, z: 0.8 }), /along an axis/);
});
