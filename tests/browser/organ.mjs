import assert from 'node:assert/strict';

export async function streetMusic(page) {
  const result=await page.eval(`(async()=>{
    const {Soundscape}=await import('./js/audio/soundscape.js');
    const {ORGAN}=await import('./js/audio/organ.js');
    const rate=24000;
    async function play(distance,on) {
      const ctx=new OfflineAudioContext(2,3*rate,rate);
      const sound=new Soundscape(ctx);
      sound.setConversation(false);
      sound.setMusic(on);
      sound.update({zone:'street',x:ORGAN.x-distance,y:ORGAN.y,z:ORGAN.z,yaw:-Math.PI/2,pitch:0,hour:12,horizon:3});
      const output=await ctx.startRendering();
      const left=output.getChannelData(0),right=output.getChannelData(1);
      return left.map((v,i)=>(v+right[i])*0.5);
    }
    const rms=data=>Math.sqrt(data.reduce((sum,v)=>sum+v*v,0)/data.length);
    const near=await play(2,true), far=await play(24,true);
    const quiet=await play(2,false), distantQuiet=await play(24,false);
    // Compare the lower octave, speaking pitch and upper harmonics of
    // the sustained opening B, away from the bass and offbeat chord.
    const isolated=near.map((v,i)=>v-quiet[i]);
    function energy(freq) {
      let x=0,y=0;
      for(let i=rate*0.19;i<rate*0.44;i++) {
        const phase=2*Math.PI*i*freq/rate;
        x+=isolated[i]*Math.cos(phase);
        y+=isolated[i]*Math.sin(phase);
      }
      return Math.hypot(x,y);
    }
    const b=440*2**(2/12);
    return {near:rms(isolated),far:rms(far.map((v,i)=>v-distantQuiet[i])),peak:near.reduce((v,x)=>Math.max(v,Math.abs(x)),0),
      lower:energy(b/2)/energy(b),upper:energy(2*b)/energy(b)};
  })()`);
  console.log('       organ by cart and down the avenue',result);
  assert.ok(result.near>result.far*1.5 && result.peak<1);
  assert.ok(result.lower>0.4 && result.lower<1);
  assert.ok(result.upper<0.28);
}
