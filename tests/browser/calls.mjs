import assert from 'node:assert/strict';

// Exercise the macOS Firefox path even on a Linux builder. Do not play the
// output on a device. Render every announcement to an offline buffer.
export async function calls(page) {
  const results = await page.eval(`(async () => {
    const { TrainCalls } = await import('./js/ui/train-calls.js');
    const { SERVICES, serviceAt } = await import('./js/core/services.js');
    const levels = [];
    for (const service of SERVICES) {
      const {platform} = service;
      const ctx = new OfflineAudioContext(1, 4*24000, 24000);
      const wet = ctx.createGain();
      const player = new TrainCalls('Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:155.0) Gecko/20100101 Firefox/155.0');
      if (!player.clips || player.speech) throw Error('Native speech enabled on Firefox for Mac');
      const run = {...serviceAt(service,service.minute*60-18),z:0};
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
