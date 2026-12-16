import { test } from 'node:test';
import assert from 'node:assert/strict';
import { siteModule } from '../support/site.mjs';

const { wallWithOpenings } = await siteModule('js/world/shapes.js');

// A stand-in kit that records what the wall adds.
const fakeKit = () => {
  const added = [], walls = [];
  return { added, walls, add: (key, geo) => added.push({ key, geo }), walk: { addBox: (...a) => walls.push(a) } };
};
const wall = (openings) => {
  const kit = fakeKit();
  wallWithOpenings(kit, 'stone', { axis: 'z', at: 0, u0: 0, u1: 20, y0: 0, y1: 10, thickness: 1, openings, name: 'test wall' });
  return kit;
};

test('a valid arch and a door are cut, and the door breaks the collision line', () => {
  const kit = wall([{ u0: 2, u1: 8, y0: 2, y1: 9, arch: true }, { u0: 12, u1: 14, y0: 0, y1: 3 }]);
  assert.equal(kit.added.length, 1);
  assert.ok(kit.walls.length >= 2, 'collision is split at the floor-level door');
});

test('an arch too low for its width fails instead of leaving the wall solid', () => {
  assert.throws(() => wall([{ u0: 0.5, u1: 19.5, y0: 0, y1: 6, arch: true }]), /arch this wide/);
});

test('an opening outside the wall fails', () => {
  assert.throws(() => wall([{ u0: 18, u1: 22, y0: 0, y1: 3 }]), /outside the wall/);
  assert.throws(() => wall([{ u0: 2, u1: 4, y0: 8, y1: 12 }]), /outside the wall/);
});
