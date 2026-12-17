import assert from 'node:assert/strict';
import path from 'node:path';

async function press(page, key, code, n) {
  await page.key('keyDown', key, code, n);
  await page.key('keyUp', key, code, n);
}

// Use the real animation loop. Control only its calendar, so a minute can
// elapse without asking a test runner to guess when a frame will arrive.
export async function liveTime(chrome, url, out) {
  const page = await chrome.newPage();
  await page.init();
  await page.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 780, deviceScaleFactor: 1, mobile: true });
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `
    window.wallTime = Date.parse('2026-06-21T16:11:00Z');
    Date.now = () => window.wallTime;
  ` });
  await page.goto(url + '?view=entrance&quality=low&enter&t=2026-06-21T18:00:00Z');
  await page.waitFor('window.__penn?.ready && __penn.frames > 1', { timeoutMs: 240000 });
  const esc = () => press(page, 'Escape', 'Escape', 27);
  const read = () => page.eval("[document.getElementById('time-label').textContent, document.getElementById('time-slider').value]");
  const click = id => page.eval(`document.getElementById('${id}').click()`);
  const minute = () => page.eval('wallTime += 60000; new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))');
  await esc();
  assert.deepEqual(await read(), ['2:00 PM EDT', '840']);
  await page.eval("const range = document.getElementById('time-slider'); range.focus(); range.value='1015'; range.dispatchEvent(new Event('input'))");
  assert.deepEqual(await read(), ['4:55 PM EDT', '1015']);
  await esc();
  assert.ok(await page.eval("document.getElementById('menu').hidden"));
  await click('conditions');
  await click('time-pause');
  await minute();
  assert.deepEqual(await read(), ['4:55 PM EDT', '1015']);
  await click('time-pause');
  await minute();
  assert.deepEqual(await read(), ['4:56 PM EDT', '1016']);
  await click('time-now');
  assert.deepEqual(await read(), ['12:13 PM EDT (now)', '733']);
  await minute();
  assert.deepEqual(await read(), ['12:14 PM EDT (now)', '734']);
  await page.eval('document.querySelector("[data-weather=rain]").click()');
  await page.screenshot(path.join(out, 'time-mobile.png'));
  await esc();
  assert.match(await page.eval("document.getElementById('conditions').innerText"), /12:14 PM.*Rain/s);
  assert.deepEqual(await page.eval('__penn.errors'), []);
  await page.send('Page.close');
}

export async function sightlines(page, out) {
  const key = (k, n) => press(page, k, 'Key' + k.toUpperCase(), n);
  const render = () => page.eval('__penn.advance(0,1)');
  const stories = () => page.eval("__penn.advance(0,1,false); document.getElementById('stories').innerText");
  const hidden = () => page.eval("__penn.advance(0,1,false); document.getElementById('stories').hidden");
  for (const [name, x, yaw] of [['inbound', -113, -Math.PI / 2], ['outbound', -20, Math.PI / 2]]) {
    await page.eval(`__penn.visit(${x},0,'sidewalk'); __penn.look(${yaw},0)`);
    assert.notEqual(await page.eval('__penn.placard'), 'clock');
    await page.key('keyDown', 'f', 'KeyF', 70);
    assert.match(await stories(), /The clock above the entrance/);
    await page.key('keyUp', 'f', 'KeyF', 70);
    assert.equal(await hidden(), true);
    await page.key('keyDown', 'w', 'KeyW', 87);
    const found = await page.eval(`(() => {
      for (let i=0; i<90; i++) {
        const s = __penn.advance(0.1,3,false);
        if (__penn.placard === 'clock') return s;
      }
    })()`);
    await page.key('keyUp', 'w', 'KeyW', 87);
    assert.ok(found, name);
    assert.ok(Math.abs(found.x / 0.3048 - (x < -75 ? -105 : -45)) < 1);
    await render();
    assert.equal(await page.eval("document.getElementById('look-clock').hidden"), false);
    await key('c', 67);
    const looking = await render();
    assert.ok(Math.abs(looking.yaw + Math.PI / 2) < 0.001);
    assert.ok(Math.abs(looking.pitch - Math.atan2(61 - 5.3 - looking.y / 0.3048, 3.10 - looking.x / 0.3048)) < 0.01);
    assert.ok(await page.eval("document.elementFromPoint(innerWidth / 2, innerHeight / 2).tagName === 'CANVAS'"));
    await page.screenshot(path.join(out, 'clock-' + name + '.png'));
    await key('c', 67);
    assert.equal((await render()).yaw, yaw);
  }
  await page.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  const point = await page.eval("(() => { const r=document.getElementById('find').getBoundingClientRect(); return {x:r.left+10,y:r.top+10,id:1}; })()");
  for (const release of ['touchEnd', 'touchCancel']) {
    await page.touch('touchStart', [point]);
    assert.equal(await hidden(), false);
    await page.touch(release, []);
    assert.equal(await hidden(), true);
  }
  await page.send('Emulation.setTouchEmulationEnabled', { enabled: false });
  for (const [k, n] of [['h',72],['p',80]]) {
    await key(k,n);
    await page.key('keyDown', 'f', 'KeyF', 70);
    assert.ok(await hidden());
    await page.key('keyUp', 'f', 'KeyF', 70);
    await key(k,n);
    await render();
  }
}

// Hold the weather, clock and people still. Sample the actual image on both
// sides of the old hard reflection cutoff during a real keyboard approach.
export async function threshold(page) {
  await page.eval("__penn.setPeople(false); __penn.visit(-10,0,'sidewalk'); __penn.look(-Math.PI/2,0.18)");
  await page.key('keyDown', 'w', 'KeyW', 87);
  try {
    const frames = await page.eval(`(() => {
      const canvas = document.createElement('canvas');
      canvas.width = 80; canvas.height = 50;
      const g = canvas.getContext('2d', { willReadFrequently: true });
      const frames = [];
      for (let i = 0; i < 80; i++) {
        const sky = __penn.lighting().sky;
        if (sky < 0.78) break;
        __penn.advance(0.04, 2, sky < 0.83);
        if (sky >= 0.83) continue;
        g.drawImage(document.querySelector('#stage canvas'), 0, 0, 80, 50);
        const pixels = g.getImageData(0,0,80,50).data;
        let sum = 0;
        for (let k = 0; k < pixels.length; k+=4) sum += pixels[k]+pixels[k+1]+pixels[k+2];
        frames.push([__penn.lighting().sky, sum / 12000]);
      }
      return frames;
    })()`);
    assert.ok(frames.length > 5 && frames[0][0] > 0.8 && frames.at(-1)[0] < 0.8);
    for (let i = 1; i < frames.length; i++) {
      assert.ok(Math.abs(frames[i][1] - frames[i-1][1]) < 12, JSON.stringify(frames));
    }
  } finally {
    await page.key('keyUp', 'w', 'KeyW', 87);
    await page.eval('__penn.setPeople(true)');
  }
}

export async function services(page, out, original) {
  const at = async iso => page.eval(`(() => {
    __penn.setTime('2026-06-21T${iso}Z');
    const call = document.getElementById('train-call');
    return { board:__penn.boards[5], train:__penn.trains[1], caption:call.hidden ? '' : call.textContent };
  })()`);
  try {
    await page.eval("__penn.view('platform')");
    const arrival = await at('19:52:26');
    assert.equal(arrival.train.state,'arriving');
    assert.equal(arrival.board,'3 00');
    const last=await at('19:59:30');
    assert.match(last.caption,/Platform 6 .*Last call for Atlantic City/);
    const call=await at('19:59:43');
    assert.ok(call.train.x>arrival.train.x);
    assert.equal(call.train.state,'boarding');
    assert.match(call.caption,/Platform 6 .*All aboard for Atlantic City/);
    assert.equal(call.board,arrival.board);
    await page.screenshot(path.join(out,'last-call.png'));
    const leaving=await at('20:00:26');
    assert.ok(leaving.train.x>call.train.x);
    assert.equal(leaving.train.state,'departing');
    assert.equal(leaving.board,'3 15');
    assert.equal(leaving.caption,'');
    const render=paused => page.eval(`__penn.soundCheck({zone:'platform',people:false,paused:${paused},trains:[__penn.trains[1]]})`);
    const moving=await render(false), stopped=await render(true);
    assert.ok(moving.rms>stopped.rms && moving.peak<1 && moving.bad===0);
    assert.deepEqual(await at('19:52:26'),arrival);
    const lead = await page.eval(`(() => {
      const clock = Date.now, instant = clock();
      try {
        Date.now = () => instant;
        document.getElementById('watch-departure').click();
        __penn.render();
        return __penn.trains[1].until;
      } finally { Date.now = clock; }
    })()`);
    assert.equal(lead,25);
  } finally {
    await page.eval(`__penn.setTime('${original}')`);
  }
}

// The June sun at 18 UTC is centered inside a pane at this spot, between
// ribs. Check the actual pixels. The sun should disappear under snow even
// though daylight still comes through.
export async function glazedRoof(page, original) {
  try {
    const [clear,snow] = await page.eval(`(() => {
      __penn.setPeople(false);
      __penn.setTime('2026-06-21T18:00:00Z');
      __penn.visit(608,-26,'concourse');
      __penn.look(-0.2236291653,1.19249873);
      const stage = document.querySelector('#stage canvas');
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 4;
      const g = canvas.getContext('2d', {willReadFrequently:true});
      return ['clear','snow'].map(kind => {
        __penn.setWeather(kind);
        g.drawImage(stage,stage.width/2-2,stage.height/2-2,4,4,0,0,4,4);
        const pixels = g.getImageData(0,0,4,4).data;
        let red = 0;
        for (let i=0;i<pixels.length;i+=4) red = Math.max(red,pixels[i]);
        return red;
      });
    })()`);
    assert.ok(clear >= 250 && snow > 160 && snow < clear - 12, JSON.stringify({clear,snow}));
  } finally {
    await page.eval(`__penn.setWeather('clear'); __penn.setPeople(true); __penn.setTime('${original}')`);
  }
}

export async function youngPassengers(page, original) {
  try {
    const {night,rush,day,fastest} = await page.eval(`(() => {
      __penn.view('street');
      const visible = () => __penn.peopleState().filter(a => a.child && !a.hidden);
      const count = t => { __penn.setTime('2026-06-21T'+t+'Z'); return visible().length; };
      const night = count('06:00:00'), rush = count('13:30:00'), day = count('18:00:00');
      let last = visible(), fastest = last.map(() => 0);
      for (let frame = 0; frame < 48; frame++) {
        __penn.advance(0.25,5,false);
        const now = visible();
        now.forEach(({x,y,z},i) => {
          const speed = 4*Math.hypot(x-last[i].x,z-last[i].z);
          if (Math.abs(__penn.floorUnder(x,y,z)-y) > 0.05) throw Error('runner off floor');
          fastest[i] = Math.max(fastest[i],speed);
        });
        last = now;
      }
      return {night,rush,day,fastest};
    })()`);
    assert.equal(night,0);
    assert.ok(rush > 0 && day > rush && day <= 6, JSON.stringify({rush,day}));
    assert.ok(fastest.every(v => v > 2 && v < 3.5), JSON.stringify(fastest));
  } finally {
    await page.eval(`__penn.setTime('${original}')`);
  }
}

export async function cloudDrift(page, original) {
  try {
    const [seam,motion,repeat] = await page.eval(`(() => {
      __penn.setPeople(false);
      __penn.setWeather('clear');
      __penn.visit(-63,45,'sidewalk');
      __penn.look(1.05,.86);
      const sky = document.querySelector('#stage canvas');
      const c = document.createElement('canvas');
      c.width = 96; c.height = 24;
      const g = c.getContext('2d', {willReadFrequently:true});
      function frame(at) {
        __penn.setTime('2026-06-21T'+at+'Z');
        g.drawImage(sky,0,0,sky.width,sky.height*.4,0,0,96,24);
        return g.getImageData(0,0,96,24).data;
      }
      const prior = frame('17:59:59.950'), start = frame('18:00:00');
      function difference(data) {
        let change = 0;
        for (let i=0;i<data.length;i+=4) change += Math.abs(start[i]-data[i]);
        return change / (96*24);
      }
      return [difference(prior),difference(frame('18:01:00')),difference(frame('18:00:00'))];
    })()`);
    console.log('       mean sky change at wrap, after one minute and on return', seam, motion, repeat);
    assert.ok(seam < 1 && motion > 4 && repeat < 0.1);
  } finally {
    await page.eval(`__penn.setPeople(true); __penn.setTime('${original}')`);
  }
}

// Look straight down at a sunlit patch and shaded control on the same
// course. Two hours later the sun is too low to reach either slab.
export async function hallSun(page, original) {
  try {
    const [afternoon,later] = await page.eval(`(() => {
      __penn.setPeople(false);
      __penn.setWeather('clear');
      const stage = document.querySelector('#stage canvas');
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 32;
      const g = canvas.getContext('2d',{willReadFrequently:true});
      return ['20','22'].map(hour => {
        __penn.setTime('2026-06-21T'+hour+':00:00Z');
        return [391,416].map(x => {
          __penn.matched({x,z:58,eye:6,heading:90,pitch:-90,floorBelow:-20});
          g.drawImage(stage,stage.width/2-100,stage.height/2-100,200,200,0,0,32,32);
          const pixels = g.getImageData(0,0,32,32).data;
          let red = 0;
          for (let i=0;i<pixels.length;i+=4) red+=pixels[i];
          return Math.round(red/1024);
        });
      });
    })()`);
    console.log('       waiting room floor, lit and shaded at 4 and 6 pm',afternoon,later);
    assert.ok(afternoon[0]-afternoon[1]>50, JSON.stringify(afternoon));
    assert.ok(Math.abs(later[0]-later[1])<15, JSON.stringify(later));
    assert.ok(Math.abs(afternoon[1]-later[1])<15, JSON.stringify({afternoon,later}));
  } finally {
    await page.eval(`__penn.setPeople(true); __penn.setTime('${original}')`);
  }
}
