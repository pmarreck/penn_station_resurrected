import { streetMusic } from './organ.mjs';
import { calls, entranceSound } from "./calls.mjs";
import { placardLinks, navigation, walkingLink, mapBookmark, card } from "./links.mjs";
import { incoming, photographed } from './period.mjs';
import { serviceBays, streetStairs, elevator, movingStair, departures } from './routes.mjs';
// Browser checks against the built site, served at the GitHub Pages project
// subpath: the page loads without errors or missing files, renders every
// viewpoint, and a visitor can walk the whole first route with the keyboard,
// look with the mouse, and walk and look with touch.
import { liveTime, sightlines, threshold, hallSun, glazedRoof, cloudDrift, youngPassengers, services } from './visitor.mjs';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs/promises';
import { startServer } from '../support/serve.mjs';
import { existsSync } from 'node:fs';
import { launchChromium, killGroup, groupAlive } from '../support/cdp.mjs';

const SITE = process.env.SITE_DIR;
const OUT = path.resolve(process.env.SHOT_DIR || 'artifacts/screenshots');
const WIDTH = 1280, HEIGHT = 800;
const results = [];

async function check(name, fn) {
  // PENN_ONLY=shots renders the viewpoints only, for visual iteration.
  if (process.env.PENN_ONLY === 'shots' && !/builds|viewpoint|shutdown/.test(name)) return;
  const t0 = Date.now();
  try {
    await fn();
    results.push({ name, ok: true, ms: Date.now() - t0 });
    console.log(`  ok  ${name}`);
  } catch (e) {
    results.push({ name, ok: false, error: e });
    console.log(`  FAIL ${name}\n       ${String(e.stack || e).split('\n').slice(0, 6).join('\n       ')}`);
  }
}

const KEY = { w: ['w', 'KeyW', 87] };
// Every page a check measures shows the same moment, a summer afternoon with
// the sun up (the worst case for drawing, with shadows), never the clock's.
const FIXED_TIME = process.env.PENN_TIME || '2026-06-21T20:00:00Z';

// Walk through waypoints (meters) in straight lines with W held, from where
// the visitor stands; returns the last state and the floors crossed, and
// throws where the walker gets stuck.
async function walkRoute(page, route, limit = 400) {
  const floors = new Set();
  let s = await page.eval('window.__penn.state()');
  for (const wp of route) {
    for (let i = 0; ; i++) {
      const dx = wp.x - s.x, dz = wp.z - s.z;
      if (Math.hypot(dx, dz) < 0.6) break;
      if (i === limit) throw new Error(`stuck near (${(s.x / 0.3048).toFixed(0)}, ${(s.z / 0.3048).toFixed(0)}) ft on "${s.floor}" heading for (${(wp.x / 0.3048).toFixed(0)}, ${(wp.z / 0.3048).toFixed(0)})`);
      await page.eval(`window.__penn.look(${Math.atan2(-dx, -dz)}, 0, false)`);
      await page.key('keyDown', ...KEY.w);
      s = await page.eval('window.__penn.advance(0.25, 4, false)');
      floors.add(s.floor);
    }
  }
  await page.key('keyUp', ...KEY.w);
  return { s, floors };
}
// Per-quality limits at the heaviest viewpoint (see the budgets checks).
const BUDGETS = {
  low: { triangles: 650000, calls: 95 },
  medium: { triangles: 1150000, calls: 120 },
  high: { triangles: 1150000, calls: 120 },
};

async function main() {
  await fs.mkdir(OUT, { recursive: true });
  // PENN_URL checks a deployed site (for example the public Pages URL) with a
  // fresh browser profile instead of the local build.
  const remote = process.env.PENN_URL;
  const server = remote ? { url: remote, requests: [], server: { close() {} } } : await startServer(SITE, 0);
  const chrome = await launchChromium({ width: WIDTH, height: HEIGHT });
  let page;
  try {
    page = await chrome.newPage();
    await page.init();
    // A fixed summer afternoon so screenshots are comparable between runs.
    const query = '?test&quality=' + (process.env.PENN_QUALITY || 'medium') + '&t=' + FIXED_TIME + '&view=street' + (process.env.PENN_WEATHER ? '&weather=' + process.env.PENN_WEATHER : '');
    await page.goto(server.url + query);

    await check('page builds the station without errors', async () => {
      await page.waitFor('window.__penn && (window.__penn.ready || window.__penn.errors.length > 0)', { timeoutMs: 240000, intervalMs: 250 });
      const errors = await page.eval('window.__penn.errors');
      assert.deepEqual(errors, [], 'page errors');
      assert.deepEqual(page.exceptions, [], 'uncaught exceptions');
      assert.deepEqual(page.console.filter(e => e.type === 'error'), [], 'rendering errors');
      // The lighting pass resolves MSAA before drawing to the canvas. A second
      // resolve there can replace frames with the clear color (Chromium GL).
      assert.equal(await page.eval(`document.querySelector("#stage canvas").getContext("webgl2").getContextAttributes().antialias`), false);
      // Every floor belongs to a lighting and acoustic zone.
      const zones = await page.eval('window.__penn.floorZones()');
      const unzoned = Object.entries(zones).filter(([, z]) => z === null).map(([n]) => n);
      assert.deepEqual(unzoned, [], 'floors without a zone');
      assert.equal(zones['general waiting room, raised end'], 'waitingRoom');
      const failed = page.failedRequests.filter((r) => !String(r.url || '').endsWith('favicon.ico'));
      assert.deepEqual(failed, [], 'failed requests (missing files or paths outside the project subpath)');
      const outside = server.requests.filter((p) => !p.startsWith('/penn_station_resurrected/') && p !== '/favicon.ico');
      if (remote) {
        const urls = await page.eval('performance.getEntriesByType("resource").map((e) => e.name)');
        const off = urls.filter((u) => !u.startsWith(remote));
        assert.deepEqual(off, [], 'resources loaded from outside the site');
      }
      assert.deepEqual(outside, [], 'requests outside the project subpath');
      const scripts = await page.eval(`performance.getEntriesByType("resource")
        .map(e => new URL(e.name).pathname).filter(p => p.endsWith(".js"))`);
      assert.deepEqual(scripts.map(p => p.split('/').pop()), ['penn.js'],
        'the browser should fetch just the bundled station and renderer at startup');
      const stats = await page.eval('window.__penn.stats');
      assert.equal(stats.eagles,22,"the four fronts carry all 22 stone eagles");
      console.log(`       build ${Math.round(await page.eval('window.__penn.buildMs'))} ms, ${stats.triangles} triangles, ${stats.calls} draw calls, ${stats.steelBars} steel members`);
    });

    // Enter with a real click: the gesture that starts the sound.
    assert.equal(await page.eval("performance.getEntriesByType('resource').some(e => e.name.endsWith('/walla.mp3'))"), false);
    const [ex, ey] = await page.eval("(() => { const r = document.getElementById('enter').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()");
    await page.mouse('mousePressed', ex, ey);
    await page.mouse('mouseReleased', ex, ey);
    await page.waitFor("document.getElementById('intro').hidden", { timeoutMs: 120000, intervalMs: 100 });   // backstop for a hang

    await check('the front and side portraits meet without a strip of studio background', async () => {
      // The fourth adult reader had a gray stripe from the lower cheek
      // to the jaw. Scan both sides, including the feathered transition.
      const seam = await page.eval(`(() => {
        const ctx=__penn.costumeAtlas.getContext('2d');
        const pixels=ctx.getImageData(1200-150,418+246,301,138).data;
        for(let k=0;k<pixels.length;k+=4) {
          const x=k/4%301-150;
          if(Math.abs(x)<38) continue;
          if(pixels[k]<=pixels[k+2]+5)
            return [x,246+Math.floor(k/1204),...pixels.slice(k,k+3)];
        }
        return null;
      })()`);
      assert.equal(seam,null);
    });

    await check('sound: the Enter click starts it, and it is audible, quiet when muted and alive to rain and people', async () => {
      const live = await page.eval('window.__penn.audio()');
      assert.ok(live, 'no sound after the Enter click');
      console.log(`       audio context: ${live.state}`);
      const base = await page.eval("window.__penn.soundCheck({ zone: 'waitingRoom', steps: 3 })");
      assert.equal(base.bad, 0, 'non-finite samples');
      assert.ok(base.rms > 0.003, `waiting room too quiet: ${base.rms}`);
      assert.ok(base.peak <= 1, `clipping: ${base.peak}`);
      const muted = await page.eval("window.__penn.soundCheck({ zone: 'waitingRoom', enabled: false, steps: 3 })");
      assert.ok(muted.rms < 1e-4, `muted is not silent: ${muted.rms}`);
      const alone = await page.eval("window.__penn.soundCheck({ zone: 'concourse', people: false })");
      const crowd = await page.eval("window.__penn.soundCheck({ zone: 'concourse', people: true })");
      assert.ok(crowd.rms > alone.rms * 1.3, `people add little: ${alone.rms} vs ${crowd.rms}`);
      await page.waitFor('__penn.audio().recorded');
      const toggle = () => page.eval("document.getElementById('conversation-toggle').click(); __penn.audio()");
      const off = await toggle();
      assert.ok(!off.conversation && off.people && off.music && off.sound);
      assert.ok((await toggle()).conversation);
      const noTalk = await page.eval("__penn.soundCheck({zone:'concourse',music:false,conversation:false})");
      assert.ok(Math.abs(noTalk.rms - alone.rms) < 0.0001);
      const rush = await page.eval("__penn.soundCheck({zone:'concourse',music:false,hour:8.5,seconds:12})");
      assert.ok(rush.rms > noTalk.rms * 1.5 && rush.peak < 1 && rush.bad === 0, JSON.stringify(rush));
      const files = await page.eval("performance.getEntriesByType('resource').filter(e => e.name.endsWith('/walla.mp3')).map(e => e.name)");
      assert.deepEqual(files, [server.url + 'data/walla.mp3']);
      const rain = await page.eval("window.__penn.soundCheck({ zone: 'concourse', people: false, weather: 'rain' })");
      assert.ok(rain.rms > alone.rms * 1.3, `rain on the glass adds little: ${alone.rms} vs ${rain.rms}`);
      const quiet = await page.eval("window.__penn.soundCheck({ zone: 'street', music: false, seconds: 3 })");
      const organ = await page.eval("window.__penn.soundCheck({ zone: 'street', music: true, seconds: 3 })");
      assert.ok(organ.rms > quiet.rms * 1.15, `the organ adds little on the street: ${quiet.rms} vs ${organ.rms}`);
      console.log(`       rms: street without music ${quiet.rms.toFixed(4)}, with the organ ${organ.rms.toFixed(4)}`);
      console.log(`       rms: waiting room ${base.rms.toFixed(4)}, concourse alone ${alone.rms.toFixed(4)}, with people ${crowd.rms.toFixed(4)}, rain ${rain.rms.toFixed(4)}`);
    });

    await check("the organ carries a lower register and recedes down the avenue",()=>streetMusic(page));
    await check("sound fades up from silence after the first room is ready", () => entranceSound(page));
    await check('Mac Firefox plays both local calls on all three platforms with bounded peaks and silent endings', () => calls(page));
    await check('every viewpoint renders a non-blank image', async () => {
      const names = await page.eval('window.__penn.viewpoints()');
      const prepared = await page.eval('__penn.frameStats().programs');
      assert.ok(prepared > 0);
      for (const name of names) {
        await page.eval(`window.__penn.view(${JSON.stringify(name)})`);
        assert.equal(await page.eval('__penn.frameStats().programs'),prepared,
          name + ' required another shader program during the walk');
        // A jump takes the new place's light at once, not the old place's.
        const lit = await page.eval('(() => { const l = window.__penn.lighting(); return [l.sky, l.zones[window.__penn.state().zone].sky]; })()');
        assert.ok(Math.abs(lit[0] - lit[1]) < 1e-9, `${name}: lit as sky ${lit[0]}, zone wants ${lit[1]}`);
        const file = await page.screenshot(path.join(OUT, `${name}.png`));
        const stat = await fs.stat(file);
        assert.ok(stat.size > 20000, `${name} screenshot is suspiciously small (${stat.size} bytes)`);
      }
      const spread = await page.eval(`(() => {
        const c = document.querySelector('#stage canvas');
        const g = c.getContext('webgl2');
        const w = g.drawingBufferWidth, h = g.drawingBufferHeight;
        const px = new Uint8Array(4 * 64);
        let lo = 255, hi = 0;
        for (let i = 0; i < 64; i++) {
          g.readPixels(Math.floor((i % 8 + 0.5) * w / 8), Math.floor((Math.floor(i / 8) + 0.5) * h / 8), 1, 1, g.RGBA, g.UNSIGNED_BYTE, px.subarray(i * 4));
          const l = px[i * 4] + px[i * 4 + 1] + px[i * 4 + 2];
          lo = Math.min(lo, l); hi = Math.max(hi, l);
        }
        return hi - lo;
      })()`);
      assert.ok(spread > 40, `last view has too little contrast (${spread})`);
    });

    await check('keyboard: W walks forward along the arcade', async () => {
      const a = await page.eval('window.__penn.view("arcade")');
      await page.key('keyDown', ...KEY.w);
      const b = await page.eval('window.__penn.advance(2)');
      await page.key('keyUp', ...KEY.w);
      await page.eval('window.__penn.advance(0.5)');
      const moved = b.x - a.x;
      assert.ok(moved > 1.5 && moved < 3.5, `moved ${moved} m in 2 s`);
      assert.equal(b.floor, 'arcade');
    });

    await check('route: walk continuously from Seventh Avenue to the platform', async () => {
      // Waypoints in meters (plan feet x 0.3048), each reachable in a straight
      // line from the previous one.
      const ft = (x, z) => ({ x: x * 0.3048, z: z * 0.3048 });
      const route = [
        ft(-30, -20), ft(-5, -5), ft(30, 0), ft(150, 0), ft(300, 0), ft(318, 0), ft(380, 0), ft(450, 0),
        ft(520, 0), ft(530, -18), ft(575, -18), ft(630, 0), ft(645, 0), ft(660, 0), ft(690, 0), ft(705, 0), ft(720, 5),
      ];
      await page.eval('window.__penn.view("street")');
      const floors = new Set();
      let s = await page.eval('window.__penn.state()');
      for (const wp of route) {
        for (let i = 0; i < 400; i++) {
          const dx = wp.x - s.x, dz = wp.z - s.z;
          if (Math.hypot(dx, dz) < 0.6) break;
          await page.eval(`window.__penn.look(${Math.atan2(-dx, -dz)}, 0, false)`);
          await page.key('keyDown', ...KEY.w);
          s = await page.eval('window.__penn.advance(0.25, 4, false)');
          floors.add(s.floor);
          if (i === 399) throw new Error(`stuck near (${s.x.toFixed(1)}, ${s.z.toFixed(1)}) on "${s.floor}" heading for (${wp.x.toFixed(1)}, ${wp.z.toFixed(1)})`);
        }
      }
      await page.key('keyUp', ...KEY.w);
      assert.ok(s.floor.startsWith('platform'), `ended on ${s.floor}`);
      assert.ok(s.y < -13, `platform height ${s.y}`);
      for (const want of ['arcade', 'general waiting room', 'concourse']) {
        assert.ok([...floors].some((f) => f.startsWith(want)), `route passes through ${want}: ${[...floors].join(', ')}`);
      }
      await page.eval('window.__penn.render()');
      await page.screenshot(path.join(OUT, 'route-end.png'));
    });

    await check('route: walk through both service bays and stop at the counters', () => serviceBays(page, walkRoute));

    await check('route: descend to incoming trains and return', () => incoming(page,walkRoute));
    await check('route: up the steps at each end of the concourse to the landing', async () => {
      const ft = (x, z) => ({ x: x * 0.3048, z: z * 0.3048 });
      for (const side of [1, -1]) {
        const route = [ft(640, side * 100), ft(597, side * 108), ft(597, side * 130), ft(597, side * 150), ft(597, side * 157.5)];
        await page.eval("window.__penn.visit(640, " + side * 100 + ", 'concourse')");
        let s = await page.eval('window.__penn.state()');
        for (const wp of route) {
          for (let i = 0; i < 300; i++) {
            const dx = wp.x - s.x, dz = wp.z - s.z;
            if (Math.hypot(dx, dz) < 0.5) break;
            await page.eval(`window.__penn.look(${Math.atan2(-dx, -dz)}, 0, false)`);
            await page.key('keyDown', ...KEY.w);
            s = await page.eval('window.__penn.advance(0.25, 4, false)');
            if (i === 299) throw new Error(`stuck near (${(s.x / 0.3048).toFixed(0)}, ${(s.z / 0.3048).toFixed(0)}) ft on "${s.floor}"`);
          }
        }
        await page.key('keyUp', ...KEY.w);
        const concourse = await page.eval(`window.__penn.floorUnder(${ft(640, 0).x}, 0, ${ft(640, 0).z})`);
        assert.ok(s.floor.includes('landing'), `ended on ${s.floor}`);
        assert.ok(Math.abs(s.y - concourse - 10 * 0.3048) < 0.1, `landing ${(s.y - concourse).toFixed(2)} m above the concourse floor`);
      }
    });

    await check('route: descend and return at all six open gates, starting at Gate to the trains', () => departures(page, walkRoute));
    await check('route: climb to both side streets and walk back down', () => streetStairs(page, walkRoute));
    await check('route: ride the elevator down and back', () => elevator(page,walkRoute));
    await check('route: ride from the exit concourse to the private street and reach 33rd Street', () => movingStair(page, walkRoute));

    await check('route: from platform 6 up its stair to the exit concourse', async () => {
      const ft = (x, z) => ({ x: x * 0.3048, z: z * 0.3048 });
      // Both of the platform's exit stairs (Gibbs Fig. 3): from the west part
      // of the platform, past the outgoing stair, up the stair rising east;
      // and from the east part, up the stair rising west beneath the east
      // outgoing stair's upper flight.
      for (const [start, route] of [
        [[720, -5.5], [ft(668, -5.5), ft(663, 0), ft(645, 0), ft(630, 0), ft(615, 8), ft(588, 30)]],
        [[450, -5.5], [ft(543, -5.5), ft(548, 0), ft(565, 0), ft(580, 0), ft(588, 30)]],
      ]) {
        await page.eval(`window.__penn.visit(${start[0]}, ${start[1]}, 'platform')`);
        const { s, floors } = await walkRoute(page, route, 300);
        assert.equal(s.floor, 'exit concourse');
        assert.equal(s.zone, 'platform');
        assert.ok(floors.has('stair to the exit concourse'), `climbs a stair: ${[...floors].join(', ')}`);
      }
    });

    await check('route: around the corner along 31st Street and over the bridge into the waiting room', async () => {
      const ft = (x, z) => ({ x: x * 0.3048, z: z * 0.3048 });
      await page.eval('window.__penn.view("street")');
      const { s, floors } = await walkRoute(page, [
        ft(-30, -150), ft(-25, -232), ft(60, -235), ft(300, -236), ft(407.3, -236),
        ft(407.3, -214), ft(407.3, -170), ft(407.3, -150),
      ]);
      assert.equal(s.floor, 'general waiting room, raised end');
      for (const want of ['West 31st Street sidewalk', '31st Street entrance', 'bridge over the carriage drive']) {
        assert.ok(floors.has(want), `route crosses ${want}: ${[...floors].join(', ')}`);
      }
    });

    await check('route: down the carriage drive from Seventh Avenue to the cab stand and the concourse', async () => {
      const ft = (x, z) => ({ x: x * 0.3048, z: z * 0.3048 });
      await page.eval('window.__penn.view("street")');
      const { s, floors } = await walkRoute(page, [
        ft(-30, -188), ft(30, -188), ft(200, -188), ft(450, -188), ft(570, -188), ft(570, -168), ft(570, -150),
      ], 600);
      assert.ok(s.floor.startsWith('concourse'), `ended on ${s.floor}`);
      assert.ok(floors.has('carriage drive'), `route crosses the carriage drive: ${[...floors].join(', ')}`);
    });

    await check('route: from the carriage drive through a passage under the raised end into the waiting room', async () => {
      const ft = (x, z) => ({ x: x * 0.3048, z: z * 0.3048 });
      await page.eval("window.__penn.visit(433, -175, 'waitingRoom')");
      const { s, floors } = await walkRoute(page, [ft(433, -160), ft(433, -150), ft(433, -135), ft(420, -110)], 300);
      assert.equal(s.floor, 'general waiting room', `ended on ${s.floor}`);
      assert.ok(floors.has('general waiting room, passage to the carriage drive'), `route uses the passage: ${[...floors].join(', ')}`);
    });

    await check('route: from the Eighth Avenue sidewalk through the entrance and down the west stair into the concourse', async () => {
      const ft = (x, z) => ({ x: x * 0.3048, z: z * 0.3048 });
      await page.eval("window.__penn.visit(815, 0, 'sidewalk')");
      const { s, floors } = await walkRoute(page, [
        ft(795, 0), ft(780, 0), ft(750, 0), ft(733, 0), ft(722, 0), ft(715, 0), ft(715, 12), ft(700, 12), ft(680, 12), ft(660, 12), ft(640, 4),
      ], 600);
      assert.equal(s.floor, 'concourse', `ended on ${s.floor}`);
      for (const f of ['Eighth Avenue sidewalk', 'west entrance hall', 'concourse, west flight', 'concourse, west causeway']) assert.ok(floors.has(f), `route crosses ${f}: ${[...floors].join(', ')}`);
    });

    await check('mouse drag turns the view', async () => {
      await page.eval('window.__penn.view("concourse")');
      const a = await page.eval('window.__penn.state()');
      await page.mouse('mousePressed', 700, 400);
      for (let x = 690; x >= 600; x -= 10) await page.mouse('mouseMoved', x, 400);
      await page.mouse('mouseReleased', 600, 400);
      const b = await page.eval('window.__penn.advance(0.05, 1)');
      assert.ok(Math.abs(b.yaw - a.yaw) > 0.1, `yaw changed by ${b.yaw - a.yaw}`);
    });

    await check('touch: left thumb walks, right thumb looks', async () => {
      await page.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
      await page.eval('window.__penn.view("arcade")');
      const a = await page.eval('window.__penn.state()');
      await page.touch('touchStart', [{ x: 200, y: 600, id: 1 }]);
      await page.touch('touchMove', [{ x: 200, y: 540, id: 1 }]);
      const b = await page.eval('window.__penn.advance(1.5)');
      await page.touch('touchEnd', []);
      assert.ok(b.x - a.x > 0.8, `touch walk moved ${b.x - a.x} m`);
      const c = await page.eval('window.__penn.state()');
      await page.touch('touchStart', [{ x: 1000, y: 400, id: 2 }]);
      await page.touch('touchMove', [{ x: 920, y: 380, id: 2 }]);
      await page.touch('touchEnd', []);
      const d = await page.eval('window.__penn.advance(0.05, 1)');
      assert.ok(Math.abs(d.yaw - c.yaw) > 0.1, `touch look changed yaw by ${d.yaw - c.yaw}`);
      assert.ok(d.pitch > c.pitch, 'dragging upward looks up');
      await page.send('Emulation.setTouchEmulationEnabled', { enabled: false });
    });

    await check('weather: every kind renders on the street and under the glass', async () => {
      for (const kind of ['overcast', 'rain', 'snow', 'clear']) {
        await page.eval(`window.__penn.setWeather('${kind}')`);
        assert.equal(await page.eval('window.__penn.weather'), kind);
        for (const v of ['street', 'concourse']) {
          await page.eval(`window.__penn.view('${v}')`);
          await page.screenshot(path.join(OUT, `weather-${kind}-${v}.png`));
        }
      }
      assert.deepEqual(await page.eval('window.__penn.errors'), []);
    });

    await check('service: gates, calls, moving trains and sound agree across time jumps', () => services(page, OUT, FIXED_TIME));
    await check('lighting: continuous reflections walking under the portico', () => threshold(page));
    await check("sun through the wire glass, diffuse light through snow", () => glazedRoof(page, FIXED_TIME));
    await check('light from the high windows moves across the waiting room', () => hallSun(page, FIXED_TIME));
    await check("clouds follow the clock, drift across the seam and return on rewind", () => cloudDrift(page, FIXED_TIME));
    await check('stories: hold to find, release or cancel, and see the entrance clock in both directions', () => sightlines(page, OUT));
    await check('placards: each stands on a floor and appears where it stands', async () => {
      await page.eval("window.__penn.view('cassatt')");
      assert.equal(await page.eval('window.__penn.placard'), 'cassatt-statue');
      const ps = await page.eval('window.__penn.placards()');
      assert.ok(ps.length >= 20, `only ${ps.length} placards loaded`);
      const floating = ps.filter((p) => p.y === null).map((p) => p.id);
      assert.deepEqual(floating, [], 'placards without a floor');
      for (const p of ps) {
        await page.eval(`window.__penn.visit(${p.at[0]}, ${p.at[1]}, '${p.level}')`);
        assert.equal(await page.eval('window.__penn.placard'), p.id, `at ${p.id}`);
        assert.equal(await page.eval("document.getElementById('placard').hidden"), false);
      }
      await placardLinks(page);
      // P hides the card at a placard's own spot, and P again restores it.
      const hiddenAfterP = async () => {
        await page.key('keyDown', 'p', 'KeyP', 80);
        await page.key('keyUp', 'p', 'KeyP', 80);
        await page.eval('window.__penn.advance(0.05, 1, false)');
        return page.eval("document.getElementById('placard').hidden");
      };
      await page.eval("window.__penn.visit(640, -40, 'concourse')");
      assert.equal(await page.eval("document.getElementById('placard').hidden"), false);
      assert.equal(await hiddenAfterP(), true, 'P hides placards');
      assert.equal(await hiddenAfterP(), false, 'P shows placards again');
    });

    await check('map: M opens the plan, and a tap on it goes to that spot', async () => {
      await page.eval("window.__penn.view('street')");
      await page.key('keyDown', 'm', 'KeyM', 77);
      await page.key('keyUp', 'm', 'KeyM', 77);
      await page.eval('window.__penn.advance(0.05, 1, false)');
      assert.equal(await page.eval("document.getElementById('map').hidden"), false, 'M opens the map');
      await page.screenshot(path.join(OUT, 'map.png'));
      // Tap the middle of the concourse on the plan.
      const [cx, cy] = await page.eval(`(() => {
        const c = document.getElementById('map-canvas'), r = c.getBoundingClientRect();
        const [px, py] = window.__penn.mapPoint(640, -20);
        return [r.left + px * r.width / c.width, r.top + py * r.height / c.height];
      })()`);
      await page.mouse('mousePressed', cx, cy);
      await page.mouse('mouseReleased', cx, cy);
      const s = await page.eval('window.__penn.state()');
      assert.ok(Math.hypot(s.x / 0.3048 - 640, s.z / 0.3048 + 20) < 3, `went to ${(s.x / 0.3048).toFixed(1)}, ${(s.z / 0.3048).toFixed(1)} ft`);
      assert.equal(s.zone, 'concourse');
      assert.equal(await page.eval("document.getElementById('map').hidden"), true, 'the map closes after going');
      await mapBookmark(page, chrome);
    });

    await check("children run in daylight, with fewer at rush hour", () => youngPassengers(page, FIXED_TIME));
    await check('rush hour stays within the drawing budget at the street stairs', async () => {
      const limits = BUDGETS[process.env.PENN_QUALITY || 'medium'];
      try {
        const stats = await page.eval(`(() => {
          __penn.setTime('2026-06-21T13:30:00Z');
          __penn.view('streetStairs');
          return __penn.frameStats();
        })()`);
        assert.ok(stats.triangles <= limits.triangles && stats.calls <= limits.calls, JSON.stringify(stats));
      } finally {
        await page.eval(`__penn.setTime('${FIXED_TIME}')`);
      }
    });
    await check('people: every route stays on floor, people walk on the floor, and the switch hides them', async () => {
      const bad = await page.eval('window.__penn.peopleCheck()');
      assert.deepEqual(bad.slice(0, 12), [], `${bad.length} route samples without floor`);
      await page.eval("window.__penn.view('waitingRoom')");
      const before = await page.eval('window.__penn.peopleState()');
      await page.eval('window.__penn.advance(2, 40, false)');
      const after = await page.eval('window.__penn.peopleState()');
      const walkers = after.filter((a, i) => !a.hidden && a.kind === 'walk' && !before[i].hidden);
      const moved = walkers.filter((a) => Math.hypot(a.x - before[after.indexOf(a)].x, a.z - before[after.indexOf(a)].z) > 1);
      assert.ok(walkers.length > 20, `only ${walkers.length} people walking`);
      assert.ok(moved.length > walkers.length * 0.8, `only ${moved.length} of ${walkers.length} walkers moved`);
      const floating = await page.eval(`window.__penn.peopleState().filter((a) => !a.hidden).filter((a) => {
        const f = window.__penn.floorUnder(a.x, a.y, a.z);
        return f === null || Math.abs(f - a.y) > 0.15;
      }).length`);
      assert.equal(floating, 0, 'people off the floor');
      await page.eval('window.__penn.setPeople(false)');
      assert.equal((await page.eval('window.__penn.peopleState()'))[0].visible, false, 'the switch hides people');
      await page.eval('window.__penn.setPeople(true)');
    });

    // Resource Timing excludes the HTML navigation and response headers.
    // The local test server sends identity bodies. Pages may compress them.
    await check('budgets: triangles, draw calls and page weight stay within limits', async () => {
      const r = await page.eval(`(() => {
        const views = {};
        for (const v of window.__penn.viewpoints()) { window.__penn.view(v); views[v] = window.__penn.frameStats(); }
        const resources = performance.getEntriesByType('resource');
        const total = field => resources.reduce((a,e) => a + e[field], 0);
        return { views, encoded: total('encodedBodySize'), decoded: total('decodedBodySize') };
      })()`);
      const worst = (k) => Object.entries(r.views).reduce((a, [v, s]) => (s[k] > a[1] ? [v, s[k]] : a), ['', 0]);
      const [tv, tri] = worst('triangles'), [cv, calls] = worst('calls');
      console.log(`       heaviest: ${tri} triangles (${tv}), ${calls} draw calls (${cv})`);
      console.log(`       subresources: ${(r.encoded / 1e6).toFixed(3)} MB encoded, ${(r.decoded / 1e6).toFixed(3)} MB decoded`);
      const limits = BUDGETS[process.env.PENN_QUALITY || 'medium'];
      if (limits) {
        assert.ok(tri <= limits.triangles, `${tv}: ${tri} triangles over ${limits.triangles}`);
        assert.ok(calls <= limits.calls, `${cv}: ${calls} draw calls over ${limits.calls}`);
      }
      for (const field of ['encoded', 'decoded']) {
        assert.ok(r[field] > 0 && r[field] <= 3.5e6, `${field} subresources: ${r[field]} bytes outside 1–3,500,000`);
      }
    });

    await check('initial HTML exposes the preview and tab icons under the project path', () => card(page));
    await check('destination URLs survive copying and browser history', () => navigation(chrome,server.url));
    await check('a live link follows walking and looking on the stairs', () => walkingLink(chrome,server.url));
    await check('1962: clocks, arrivals and both directions on the grand stair', () => photographed(chrome,server.url,OUT,walkRoute,BUDGETS.medium));
    await check('live clock: slider, Escape, pause, resume, Now and minute changes on a phone screen', () => liveTime(chrome, server.url, OUT));
    await check('sound: a browser that refuses audio still enters the walk without errors', async () => {
      const p = await chrome.newPage();
      await p.init();
      await p.send('Page.addScriptToEvaluateOnNewDocument', { source: "for (const C of [window.AudioContext, window.webkitAudioContext]) if (C) { C.prototype.resume = () => Promise.reject(new Error('audio refused')); C.prototype.suspend = () => Promise.reject(new Error('audio refused')); }" });
      await p.goto(server.url + '?test&quality=low&t=' + FIXED_TIME + '&view=street');
      await p.waitFor('window.__penn && (window.__penn.ready || window.__penn.errors.length > 0)', { timeoutMs: 240000, intervalMs: 250 });
      const [x, y] = await p.eval("(() => { const r = document.getElementById('enter').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()");
      await p.mouse('mousePressed', x, y);
      await p.mouse('mouseReleased', x, y);
      await p.waitFor("document.getElementById('intro').hidden", { timeoutMs: 120000, intervalMs: 100 });
      await p.eval('new Promise((r) => setTimeout(r, 200))');
      assert.deepEqual(await p.eval('window.__penn.errors'), [], 'errors when audio is refused');
    });

    await check('budgets: the low quality used on touch screens stays lighter', async () => {
      const low = await chrome.newPage();
      await low.init();
      await low.goto(server.url + '?test&quality=low&t=' + FIXED_TIME + '&view=street');
      await low.waitFor('window.__penn && (window.__penn.ready || window.__penn.errors.length > 0)', { timeoutMs: 240000, intervalMs: 250 });
      const s = await low.eval(`(() => {
        let tri = 0, calls = 0;
        for (const v of window.__penn.viewpoints()) { window.__penn.view(v); const f = window.__penn.frameStats(); tri = Math.max(tri, f.triangles); calls = Math.max(calls, f.calls); }
        return { tri, calls, errors: window.__penn.errors };
      })()`);
      await low.close?.();
      console.log(`       low quality heaviest: ${s.tri} triangles, ${s.calls} draw calls`);
      assert.deepEqual(s.errors, []);
      assert.deepEqual(low.console.filter(e => e.type === 'error'), []);
      assert.ok(s.tri <= BUDGETS.low.triangles, `${s.tri} triangles over ${BUDGETS.low.triangles}`);
      assert.ok(s.calls <= BUDGETS.low.calls, `${s.calls} draw calls over ${BUDGETS.low.calls}`);
    });

    await check('no errors after walking', async () => {
      assert.deepEqual(await page.eval('window.__penn.errors'), []);
      assert.deepEqual(page.exceptions, []);
      assert.deepEqual(page.console.filter(e => e.type === 'error'), []);
    });
  } finally {
    await check('shutdown: Chromium closes and leaves no process or profile behind', async () => {
      await chrome.close();
      assert.equal(groupAlive(chrome.pid), false, 'Chromium processes remain');
      assert.equal(existsSync(chrome.userDataDir), false, 'the profile remains');
    });
    server.server.close();
  }
  await check('shutdown: a Chromium too busy to close is still stopped and its profile removed', async () => {
    const stuck = await launchChromium();
    killGroup(stuck.pid, 'SIGSTOP');   // every Chromium process stops answering
    let timer;
    const backstop = new Promise((_, no) => { timer = setTimeout(() => no(new Error('close() hung')), 120000); });   // hang backstop
    try {
      await Promise.race([stuck.close({ graceMs: 2000 }), backstop]);
    } finally {
      clearTimeout(timer);
      killGroup(stuck.pid);   // never leave a stopped Chromium behind, even when close() failed
    }
    assert.equal(groupAlive(stuck.pid), false, 'Chromium processes remain');
    assert.equal(existsSync(stuck.userDataDir), false, 'the profile remains');
  });
  const failed = results.filter((r) => !r.ok);
  console.log(`browser: ${results.length - failed.length}/${results.length} passed; screenshots in ${path.relative(process.cwd(), OUT)}`);
  process.exit(failed.length ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
