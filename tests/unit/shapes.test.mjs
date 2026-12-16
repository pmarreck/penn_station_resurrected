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

// Whether collision leaves the face open at (u, y): no wall box covers it.
const openAt = (kit, u, y) => !kit.walls.some(([x0, , x1, , y0, y1]) => x0 <= u && u <= x1 && y0 <= y && y <= y1);

test('a doorway whose sill stands above the wall foot is passable above its sill', () => {
  const kit = wall([{ u0: 12, u1: 14, y0: 4, y1: 8, arch: false }]);
  assert.ok(openAt(kit, 13, 4.5), 'open just above the sill');
  assert.ok(!openAt(kit, 13, 2), 'solid below the sill');
  assert.ok(!openAt(kit, 13, 9), 'solid above the head');
  assert.ok(!openAt(kit, 10, 4.5), 'solid beside the opening');
});

test('stacked openings, a door under a window, are both open with wall between', () => {
  const kit = wall([{ u0: 2, u1: 8, y0: 5, y1: 9, arch: false }, { u0: 4, u1: 6, y0: 0, y1: 3, arch: false }]);
  assert.ok(openAt(kit, 5, 1), 'the door is open');
  assert.ok(!openAt(kit, 5, 4), 'the wall between them is solid');
  assert.ok(openAt(kit, 5, 6), 'the window is open');
  assert.ok(!openAt(kit, 3, 1), 'below the window, beside the door, is solid');
});
