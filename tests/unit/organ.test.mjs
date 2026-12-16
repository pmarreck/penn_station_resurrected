import { test } from 'node:test';
import assert from 'node:assert/strict';
import { siteModule } from '../support/site.mjs';

const { WALTZ, scoreEvents, barBeats, chordNames } = await siteModule('js/audio/organ.js');

test('every bar of the waltz has exactly three beats', () => {
  assert.deepEqual(barBeats(), WALTZ.bars.map(() => 3));
});

test('every bar names a known chord, and the melody stays in the organ compass', () => {
  for (const [chord] of WALTZ.bars) assert.ok(chordNames.includes(chord), chord);
  for (const e of scoreEvents()) assert.ok(e.midi >= 36 && e.midi <= 84, `note ${e.midi}`);
});

test('each bar sounds bass on the downbeat and chords on two and three', () => {
  const ev = scoreEvents();
  WALTZ.bars.forEach((_, bar) => {
    const at = bar * 3;
    assert.equal(ev.filter((e) => e.part === 'bass' && e.beat === at).length, 1, `bar ${bar + 1} bass`);
    assert.equal(ev.filter((e) => e.part === 'chord' && (e.beat === at + 1 || e.beat === at + 2)).length, 6, `bar ${bar + 1} chords`);
  });
  // The tune ends on the tonic, G.
  const last = ev.filter((e) => e.part === 'melody').at(-1);
  assert.equal(last.midi % 12, 7);
});
