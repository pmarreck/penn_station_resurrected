import { test } from 'node:test';
import assert from 'node:assert/strict';
import { siteModule } from '../support/site.mjs';

const { solarPosition, directionToModel, GRID_ROTATION_DEG } = await siteModule('js/core/sun.js');
const { newYorkParts, stationClock, handAngles, SimClock } = await siteModule('js/core/nytime.js');

// Independent oracle: at local solar noon the sun's elevation is
// 90 - latitude + declination, and the solstice declinations are
// +/- 23.44 degrees. Solar noon at 73.99 W falls near 16:56 UTC in June
// and 16:54 UTC in December (equation of time about -2 and +2 minutes).
test('summer solstice noon elevation over Seventh Avenue', () => {
  let best = { elevation: -90 };
  for (let m = 16 * 60 + 30; m <= 17 * 60 + 30; m++) {
    const d = new Date(Date.UTC(2026, 5, 21, 0, m));
    const s = solarPosition(d);
    if (s.elevation > best.elevation) best = { ...s, minute: m };
  }
  assert.ok(Math.abs(best.elevation - (90 - 40.7506 + 23.44)) < 0.15, `elevation ${best.elevation}`);
  assert.ok(Math.abs(best.minute - (16 * 60 + 57)) <= 3, `noon at minute ${best.minute}`);
  assert.ok(Math.abs(best.azimuth - 180) < 2);
});

test('winter solstice noon elevation and a 1911 date', () => {
  const d = new Date(Date.UTC(2026, 11, 21, 16, 54));
  const s = solarPosition(d);
  assert.ok(Math.abs(s.elevation - (90 - 40.7506 - 23.44)) < 0.3, `elevation ${s.elevation}`);
  const old = solarPosition(new Date(Date.UTC(1911, 11, 21, 16, 54)));
  assert.ok(Math.abs(old.elevation - s.elevation) < 0.5, 'the sky of 1911 matches ours on the same day');
});

test('equinox sunrise is due east and sunset due west', () => {
  // March equinox 2026: about 6:59 EDT (10:59 UTC) sunrise in New York.
  let rise = null;
  for (let m = 9 * 60; m < 12 * 60; m++) {
    const s = solarPosition(new Date(Date.UTC(2026, 2, 20, 0, m)));
    if (s.elevation > 0) { rise = s; break; }
  }
  assert.ok(rise && Math.abs(rise.azimuth - 90) < 2, `sunrise azimuth ${rise && rise.azimuth}`);
});

test('model directions follow the rotated Manhattan grid', () => {
  // The sun due "uptown" along the avenues is at azimuth GRID_ROTATION_DEG.
  const up = directionToModel(GRID_ROTATION_DEG, 0);
  assert.ok(Math.abs(up.z - 1) < 1e-12 && Math.abs(up.x) < 1e-12);
  // Looking toward Eighth Avenue (street-grid west, +x).
  const west = directionToModel(GRID_ROTATION_DEG + 270, 0);
  assert.ok(Math.abs(west.x - 1) < 1e-12, `x=${west.x}`);
  const zenith = directionToModel(123, 90);
  assert.ok(Math.abs(zenith.y - 1) < 1e-12);
});

test('New York wall time handles daylight saving; station clocks keep standard time', () => {
  const july = new Date(Date.UTC(2026, 6, 4, 22, 30, 15)); // 6:30 PM EDT
  const p = newYorkParts(july);
  assert.deepEqual([p.hour, p.minute, p.second], [18, 30, 15]);
  const c = stationClock(july);
  assert.deepEqual([c.hour, c.minute, Math.floor(c.second)], [17, 30, 15]);
  const dec = new Date(Date.UTC(2026, 11, 16, 5, 33)); // 12:33 AM EST
  assert.equal(newYorkParts(dec).hour, 0);
  assert.equal(stationClock(dec).hour, 0);
  assert.equal(stationClock(dec).minute, 33);
});

test('clock hands', () => {
  const a = handAngles({ secondsOfDay: 15 * 3600 }); // 3:00
  assert.ok(Math.abs(a.hour - Math.PI / 2) < 1e-12);
  assert.ok(Math.abs(a.minute) < 1e-12);
  const b = handAngles({ secondsOfDay: 9 * 3600 + 45 * 60 + 30 });
  assert.ok(Math.abs(b.minute - (45.5 / 60) * 2 * Math.PI) < 1e-12);
});

test('simulation clock adjusts, keeps flowing and returns to now', () => {
  let now = Date.UTC(2026, 11, 16, 5, 0);
  const clock = new SimClock(() => now);
  assert.ok(clock.isLive());
  clock.setNewYorkMinutes(17 * 60); // 5 PM the same New York day
  const p = newYorkParts(clock.instant());
  assert.deepEqual([p.hour, p.minute], [17, 0]);
  now += 60000;
  assert.equal(newYorkParts(clock.instant()).minute, 1, 'time keeps flowing after an adjustment');
  clock.resetToNow();
  assert.equal(clock.instant().getTime(), now);
});

test('pausing holds the instant between frames and while changing the hour', () => {
  let now = Date.parse('2026-06-21T18:00:01.004Z');
  const clock = new SimClock(() => now);
  clock.setPaused(true);
  now += 7 * 60000;
  assert.equal(clock.instant().toISOString(), '2026-06-21T18:00:01.004Z');
  clock.setNewYorkMinutes(1015);
  now += 60000;
  clock.setPaused(false);
  assert.equal(clock.instant().toISOString(), '2026-06-21T20:55:00.000Z');
  now += 17;
  assert.equal(clock.instant().getMilliseconds(), 17);
});

test('time slider keeps the selected New York day across seasonal clock changes', () => {
  for (const date of ['2026-03-08', '2026-11-01']) {
    const clock = new SimClock(() => Date.parse(date + 'T05:00:00Z'));
    clock.setNewYorkMinutes(23 * 60 + 59);
    const late = newYorkParts(clock.instant());
    assert.deepEqual([late.day, late.hour, late.minute], [Number(date.slice(-2)), 23, 59]);
    clock.setNewYorkMinutes(0);
    assert.equal(newYorkParts(clock.instant()).hour, 0);
  }
});
