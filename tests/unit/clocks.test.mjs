import { test } from 'node:test';
import assert from 'node:assert/strict';
import { siteModule } from '../support/site.mjs';

const { departureOffset } = await siteModule('js/world/clocks.js');

test('indicator departures fall on five-minute marks, eight to fifty minutes ahead', () => {
  for (let gate = 0; gate < 11; gate++) {
    for (let s = 0; s < 86400; s += 97) {
      const off = departureOffset(gate, s);
      const target = s / 60 + off;
      assert.ok(Math.abs(target / 5 - Math.round(target / 5)) < 1e-9, `gate ${gate} at ${s}s shows ${target} min`);
      assert.ok(off >= 8 && off < 54, `gate ${gate} lead ${off}`);
    }
  }
});

test('different gates show different departures', () => {
  const s = 10 * 3600;
  const shown = new Set(Array.from({ length: 11 }, (_, g) => departureOffset(g, s)));
  assert.ok(shown.size >= 6, `only ${shown.size} distinct departures`);
});

test('indicators show departures as twelve-hour numerals', async () => {
  const { shownTime } = await siteModule('js/world/indicators.js');
  assert.equal(shownTime(0), '12 00');
  assert.equal(shownTime(9 * 60 + 5), '9 05');
  assert.equal(shownTime(16 * 60 + 35), '4 35');
  assert.equal(shownTime(24 * 60 + 10), '12 10');
});
