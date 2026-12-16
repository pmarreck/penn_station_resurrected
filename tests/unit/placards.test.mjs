import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { siteModule } from '../support/site.mjs';

const { nearestPlacard, resolvePlacards, PLACARD_RADIUS } = await siteModule('js/ui/placards.js');
const { LEVEL } = await siteModule('js/world/plan.js');
const data = JSON.parse(await readFile(path.join(process.env.SITE_DIR, 'data/placards.json'), 'utf8'));

test('every placard is complete, sourced, short and in plain American punctuation', () => {
  const ids = new Set();
  for (const p of data.placards) {
    assert.ok(!ids.has(p.id), `duplicate id ${p.id}`);
    ids.add(p.id);
    for (const k of ['id', 'title', 'text', 'confidence', 'level']) assert.equal(typeof p[k], 'string', `${p.id}.${k}`);
    assert.ok(['documented', 'derived', 'interpretive'].includes(p.confidence), `${p.id} confidence ${p.confidence}`);
    assert.ok(Array.isArray(p.sources) && p.sources.length > 0, `${p.id} has no sources`);
    for (const {label,href} of p.sources) {
      assert.ok(label.trim().length,p.id);
      assert.equal(new URL(href).protocol,'https:',label);
      assert.doesNotMatch(href,/undefined|\s/);
    }
    assert.ok(Array.isArray(p.at) && p.at.length === 2 && p.at.every(Number.isFinite), `${p.id} position`);
    assert.ok(p.level in LEVEL, `${p.id} level ${p.level}`);
    const words = p.text.split(/\s+/).length;
    assert.ok(words >= 40 && words <= 110, `${p.id} has ${words} words`);
    assert.ok(!/[—]/.test(p.text + p.title), `${p.id} uses an em dash`);
  }
  assert.ok(data.placards.length >= 20);
});

test('nearest placard respects distance, reach and level', () => {
  const ps = resolvePlacards({ placards: [
    { id: 'a', at: [0, 0], level: 'concourse' },
    { id: 'b', at: [20, 0], level: 'concourse' },
    { id: 'c', at: [5, 0], level: 'platform' },
    { id: 'gone', at: [300, 0], level: 'concourse' },
  ] }, LEVEL, (x, z, guess) => (x > 80 ? null : { y: guess }));
  const yc = LEVEL.concourse;
  assert.equal(ps.find((p) => p.id === 'gone').y, null);
  assert.equal(nearestPlacard(ps, 0.3, yc, 0).id, 'a');
  assert.equal(nearestPlacard(ps, 15 * 0.3048, yc, 0).id, 'b');
  // The platform placard below is out of reach from the concourse.
  assert.equal(nearestPlacard(ps, 5 * 0.3048, yc, 0).id, 'a');
  assert.equal(nearestPlacard(ps, 5 * 0.3048, LEVEL.platform, 0).id, 'c');
  assert.equal(nearestPlacard(ps, 0, yc, PLACARD_RADIUS + 0.5), null);
});

test('an unknown level is an error, not a silent misplacement', () => {
  assert.throws(() => resolvePlacards({ placards: [{ id: 'x', at: [0, 0], level: 'mezzanine' }] }, LEVEL, () => null), /unknown level/);
});
