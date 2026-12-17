import assert from 'node:assert/strict';

// Exercise the macOS Firefox path even on a Linux builder. Do not play the
// output on a device. Render every announcement to an offline buffer.
export async function calls(page) {
  const results = await page.eval(`(async () => {
    const { TrainCalls } = await import('./js/ui/train-calls.js');
    const { SERVICES, serviceAt } = await import('./js/core/services.js');
    const levels = [];
    for (const service of SERVICES) for(const lead of [30,18]) {
      const {platform} = service;
      const ctx = new OfflineAudioContext(1, 4*24000, 24000);
      const wet = ctx.createGain();
      const player = new TrainCalls('Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:155.0) Gecko/20100101 Firefox/155.0');
      if (!player.clips || player.speech) throw Error('Native speech enabled on Firefox for Mac');
      const run = {...serviceAt(service,service.minute*60-lead),z:0};
      if(!run.call.startsWith(lead===30?'Last call':'All aboard')) throw Error(run.call);
      await player.update([run], {z:0}, 'platform', {}, {sound:true,people:true}, {ctx,dry:ctx.destination,wet});
      const out = (await ctx.startRendering()).getChannelData(0);
      let peak=0, squares=0, tail=0;
      for(let i=0;i<out.length;i++) {
        peak=Math.max(peak,Math.abs(out[i]));
        squares+=out[i]*out[i];
        if(i>=24000*2.4) tail=Math.max(tail,Math.abs(out[i]));
      }
      levels.push({platform,peak,tail,rms:Math.sqrt(squares/out.length)});
    }
    return levels;
  })()`);
  for (const {platform,peak,rms,tail} of results) {
    assert.ok(rms > 0.01 && peak < 0.36, JSON.stringify({platform,peak,rms}));
    assert.equal(tail,0,'quiet end on platform '+platform);
    console.log('       platform '+platform+' call peak '+peak.toFixed(3)+', tail '+tail);
  }
}

// A constant input separates the fade from the changing crowd and traffic.
// Suspend before placing the visitor to simulate a slow first frame.
export async function entranceSound(page) {
  const levels = await page.eval(`(async () => {
    const {Soundscape} = await import('./js/audio/soundscape.js');
    const ctx = new OfflineAudioContext(1, 24000*3, 24000);
    const s = new Soundscape(ctx, {voices:1});
    s.setEnabled(true);
    s.setPeople(false);
    s.dry.disconnect();
    s.wet.disconnect();
    const source = ctx.createConstantSource();
    source.offset.value = 0.05;
    source.connect(s.master);
    source.start();
    const placing = ctx.suspend(0.5);
    const rendering = ctx.startRendering();
    await placing;
    s.update({zone:'concourse', x:0,y:0,z:0,yaw:0,pitch:0,hour:10});
    await ctx.resume();
    const out = (await rendering).getChannelData(0);
    return [out[10000], out[14400], out[24000], out[66000], s.stepBus.gain.value];
  })()`);
  const [before, early, middle, full, steps] = levels;
  console.log('       entrance levels '+levels.map(v => v.toFixed(4)).join(', '));
  assert.equal(before, 0);
  assert.ok(early > 0 && early < full * 0.25 && middle > early && middle < full && full > 0.04);
  assert.ok(steps > 0 && steps < 0.2);
}
