// Layer passing wheel noise and traction motors over the distant terminal
// hum. The closest part of a train supplies wheel noise. The accelerating
// motor is at the electric cab. Both signals feed the station's reverb.
export class RailSound {
  constructor(ctx, noise, dry, wet) {
    Object.assign(this, { ctx, noise, dry, wet });
    this.channels = new Map();
  }

  channel() {
    const {ctx} = this;
    const pan = () => {
      const p = new PannerNode(ctx, {panningModel:'equalpower', distanceModel:'inverse', refDistance:4});
      p.connect(this.dry);
      p.connect(this.wet);
      return p;
    };
    const cab=pan(), wheels=pan();
    const motor=new OscillatorNode(ctx,{type:'triangle',frequency:61});
    const drive=new GainNode(ctx,{gain:0});
    motor.connect(drive).connect(cab);
    const rolling=new AudioBufferSourceNode(ctx,{buffer:this.noise, loop:true});
    const filter=new BiquadFilterNode(ctx,{type:'bandpass',frequency:314,Q:0.61});
    const rail=new GainNode(ctx,{gain:0});
    rolling.connect(filter).connect(rail).connect(wheels);
    motor.start();
    rolling.start();
    return { cab, wheels, motor, drive, rolling, rail };
  }

  update(runs, x, level, paused) {
    const t=this.ctx.currentTime;
    for (const run of runs) {
      if (!this.channels.has(run.platform)) this.channels.set(run.platform,this.channel());
      const {cab,wheels,motor,drive,rolling,rail}=this.channels.get(run.platform);
      const power=paused || run.state==='away' ? 0 : level;
      const k=run.speed/6.4;
      const closest=Math.max(0,Math.min(118,(run.x-x)*run.direction));
      cab.setPosition(run.x,-13.7,run.z);
      wheels.setPosition(run.x-closest*run.direction,-14.5,run.z);
      motor.frequency.setTargetAtTime(61+118*k,t,0.08);
      rolling.playbackRate.setTargetAtTime(0.5+k,t,0.06);
      drive.gain.setTargetAtTime(power*(0.016+0.125*k),t,0.12);
      rail.gain.setTargetAtTime(power*0.83*k,t,0.1);
    }
  }
}
