import { test } from 'node:test';
import assert from 'node:assert/strict';
import { siteModule } from '../support/site.mjs';

const { ACOUSTICS, impulseResponse, windowEnergy, StepCounter, crowdDensity } = await siteModule('js/audio/acoustics.js');
const { ZONES } = await siteModule('js/world/atmosphere.js');

test('every lighting zone has acoustics, and no acoustics lack a zone', () => {
  assert.deepEqual(Object.keys(ACOUSTICS).sort(), Object.keys(ZONES).sort());
});

test('impulse responses decay at the stated reverberation time', () => {
  const sampleRate = 16000;
  for (const [zone, a] of Object.entries(ACOUSTICS)) {
    const [l, r] = impulseResponse({ sampleRate, ...a, seed: 3 });
    assert.equal(l.length, r.length);
    const win = Math.round(0.05 * sampleRate);
    const t0 = Math.round((a.predelay + 0.08) * sampleRate);
    const t1 = t0 + Math.round((a.rt60 / 2) * sampleRate);
    // Half the RT60 is 30 dB of amplitude decay, which is 30 dB of energy.
    const db = 10 * Math.log10(windowEnergy(l, t1, win) / windowEnergy(l, t0, win));
    assert.ok(db < -24 && db > -36, `${zone}: ${db.toFixed(1)} dB over half the RT60`);
    assert.ok(l.every(Number.isFinite) && r.every(Number.isFinite), `${zone}: non-finite samples`);
  }
});

test('impulse responses are deterministic and the two ears differ', () => {
  const a = impulseResponse({ sampleRate: 8000, rt60: 1, seed: 9 });
  const b = impulseResponse({ sampleRate: 8000, rt60: 1, seed: 9 });
  assert.deepEqual(a[0], b[0]);
  assert.notDeepEqual(a[0], a[1]);
});

test('footsteps fall once per stride and alternate feet', () => {
  const s = new StepCounter(0.72);
  let steps = 0;
  const feet = [];
  for (let i = 0; i < 1000; i++) {
    const n = s.advance(0.01);
    for (let k = 0; k < n; k++) feet.push(s.foot);
    steps += n;
  }
  assert.equal(steps, Math.floor(10 / 0.72));
  for (let i = 1; i < feet.length; i++) assert.notEqual(feet[i], feet[i - 1]);
  // Hurrying lengthens the stride.
  const brisk = new StepCounter(0.72);
  let b = 0;
  for (let i = 0; i < 1000; i++) b += brisk.advance(0.01, true);
  assert.ok(b < steps);
});

test('the crowd is thin before dawn and thickest at the rush hours', () => {
  const at = (h) => crowdDensity(h);
  assert.ok(at(3.5) < 0.15);
  assert.ok(at(8.5) > 0.9 && at(17.75) > 0.9);
  assert.ok(at(13) > at(3.5) && at(13) < at(8.5));
  for (let h = 0; h < 24; h += 0.25) assert.ok(at(h) >= 0 && at(h) <= 1);
});
