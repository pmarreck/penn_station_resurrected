// The station's sound: the visitor's own footsteps, the crowd, the street
// beyond the doors, rain or wind, and the trains below, all heard through
// the reverberation of the room the visitor stands in. Web Audio mixes
// recorded voices and synthesized sounds, live or in an offline test.
import { ACOUSTICS, impulseResponse, crowdDensity, rng } from './acoustics.js';
import { footstepSamples, hoofSamples, noiseSamples, SURFACE_FOR_ZONE, SURFACE_NAMES } from './synth.js';
import { Crowd } from './crowd.js';
import { BarrelOrgan } from './organ.js';

// How much of the outdoors reaches each zone, and how muffled it is.
export const OUTDOORS = Object.freeze({
  street: [1, 14000], colonnade: [0.8, 9000], arcade: [0.3, 1600], loggia: [0.18, 900],
  waitingRoom: [0.1, 600], subRoom: [0.07, 500], concourse: [0.14, 700], stairs: [0.05, 400], platform: [0.03, 300],
});
// Crowd presence by zone (multiplied by the hour's density).
export const CROWD = Object.freeze({
  street: 0.5, colonnade: 0.55, arcade: 0.8, loggia: 0.75, waitingRoom: 0.7,
  subRoom: 0.35, concourse: 1, stairs: 0.45, platform: 0.6,
});
// Rain on the concourse's glass roof, and faintly on the lunettes.
const RAIN_ON_GLASS = Object.freeze({ concourse: 1, waitingRoom: 0.12, stairs: 0.15, platform: 0.08 });
// Trains: loud on the platforms, through the stair openings above.
const TRAINS = Object.freeze({ platform: 1, stairs: 0.5, concourse: 0.06 });

const buffer = (ctx, channels) => {
  const b = ctx.createBuffer(channels.length, channels[0].length, ctx.sampleRate);
  channels.forEach((d, i) => b.copyToChannel(d, i));
  return b;
};

export class Soundscape {
  constructor(ctx, { voices = 6, panningModel = 'HRTF' } = {}) {
    this.ctx = ctx;
    this.r = rng(5);
    const sr = ctx.sampleRate;
    this.enabled = true;
    this.people = true;
    this.conversation = true;
    this.zone = null;
    this.master = new GainNode(ctx, { gain: 0 });
    const limiter = new DynamicsCompressorNode(ctx, { threshold: -10, knee: 6, ratio: 8, attack: 0.003, release: 0.25 });
    this.master.connect(limiter).connect(ctx.destination);
    this.dry = new GainNode(ctx, { gain: 1 });
    this.dry.connect(this.master);
    // Two convolvers, cross-faded when the visitor moves between rooms.
    this.wet = new GainNode(ctx, { gain: 0.4 });
    this.reverbs = [0, 1].map(() => {
      const conv = new ConvolverNode(ctx);
      const g = new GainNode(ctx, { gain: 0 });
      this.wet.connect(conv).connect(g).connect(this.master);
      return { conv, g };
    });
    this.active = 0;
    this.irCache = new Map();

    const white = buffer(ctx, noiseSamples(sr, 4, 'white', 2));
    const pink = buffer(ctx, noiseSamples(sr, 5, 'pink', 3));
    const bed = (src, filters, gain) => {
      const s = new AudioBufferSourceNode(ctx, { buffer: src, loop: true });
      let node = s;
      for (const f of filters) node = node.connect(new BiquadFilterNode(ctx, f));
      const g = new GainNode(ctx, { gain: 0 });
      node.connect(g);
      s.start(0, this.r() * src.duration);
      return g;
    };
    // The outdoors, muffled by walls and doors as the visitor goes in.
    this.outdoorFilter = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 14000, Q: 0.5 });
    this.outdoor = new GainNode(ctx, { gain: 1 });
    this.outdoorFilter.connect(this.outdoor);
    this.outdoor.connect(this.dry);
    this.outdoor.connect(this.wet);
    this.traffic = bed(pink, [{ type: 'lowpass', frequency: 520, Q: 0.4 }, { type: 'highpass', frequency: 40 }], 0);
    this.traffic.connect(this.outdoorFilter);
    this.rain = bed(white, [{ type: 'highpass', frequency: 500 }, { type: 'lowpass', frequency: 9000 }], 0);
    this.rain.connect(this.outdoorFilter);
    this.wind = bed(pink, [{ type: 'lowpass', frequency: 320, Q: 0.7 }], 0);
    this.wind.connect(this.outdoorFilter);
    // Rain on glass overhead: a brighter patter, mostly reverberant.
    this.patter = bed(white, [{ type: 'bandpass', frequency: 3000, Q: 0.8 }], 0);
    this.patter.connect(this.dry);
    this.patter.connect(this.wet);
    // Trains: electric motors and wheels on the rails below.
    this.trains = bed(pink, [{ type: 'lowpass', frequency: 110, Q: 0.6 }], 0);
    const hum = new OscillatorNode(ctx, { type: 'triangle', frequency: 58 });
    const humGain = new GainNode(ctx, { gain: 0.08 });
    hum.connect(humGain).connect(this.trains);
    hum.start();
    this.trains.connect(this.dry);
    this.trains.connect(this.wet);
    // The crowd: mostly heard as reverberation in the big rooms.
    this.crowdBus = new GainNode(ctx, { gain: 0 });
    const crowdTone = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 3200, Q: 0.5 });
    this.crowdBus.connect(crowdTone);
    const crowdDry = new GainNode(ctx, { gain: 0.35 });
    crowdTone.connect(crowdDry).connect(this.dry);
    crowdTone.connect(this.wet);
    this.crowd = new Crowd(ctx, this.crowdBus, { voices, panningModel });

    // Footsteps: four variants per surface so no two steps sound alike.
    this.steps = Object.fromEntries(SURFACE_NAMES.map((s) => [s, [1, 2, 3, 4].map((k) => buffer(ctx, [footstepSamples(sr, s, k * 13)]))]));
    this.stepBus = new GainNode(ctx, { gain: 0.5 });
    this.stepBus.connect(this.dry);
    const stepSend = new GainNode(ctx, { gain: 1.2 });
    this.stepBus.connect(stepSend).connect(this.wet);
    this.hooves = [1, 2, 3].map((k) => buffer(ctx, [hoofSamples(sr, k * 31)]));
    this.nextCarriage = 2;
    // The organ grinder, about 100 ft up the avenue toward 33rd Street, heard through
    // the same muffling as the rest of the street.
    const organAt = new PannerNode(ctx, { panningModel: 'equalpower', distanceModel: 'inverse', refDistance: 3, rolloffFactor: 1 });
    if (organAt.positionX) { organAt.positionX.value = -7.6; organAt.positionY.value = 1; organAt.positionZ.value = 30; } else organAt.setPosition(-7.6, 1, 30);
    organAt.connect(this.outdoorFilter);
    this.organ = new BarrelOrgan(ctx, organAt, { rng: this.r });
    this.music = true;
    this.weather = 'clear';
  }

  _ir(zone) {
    if (!this.irCache.has(zone)) {
      const a = ACOUSTICS[zone];
      this.irCache.set(zone, buffer(this.ctx, impulseResponse({ sampleRate: this.ctx.sampleRate, ...a, seed: zone.length * 17 })));
    }
    return this.irCache.get(zone);
  }

  // Compute every room's reverberation in idle moments, so walking into a
  // room never waits on it.
  prewarm() {
    const zones = Object.keys(ACOUSTICS).filter((z) => !this.irCache.has(z));
    const next = () => {
      const z = zones.shift();
      if (!z) return;
      this._ir(z);
      (window.requestIdleCallback || ((f) => setTimeout(f, 50)))(next);
    };
    next();
  }

  setEnabled(on) {
    this.enabled = on;
    this.master.gain.setTargetAtTime(on ? 0.9 : 0, this.ctx.currentTime, 0.08);
  }

  setPeople(on) { this.people = on; }

  setConversation(on) { this.conversation = on; }

  setMusic(on) { this.music = on; }

  setWeather(kind) { this.weather = kind; }

  // Move into a zone: swap the room's reverberation and its beds.
  _enterZone(zone, t) {
    if (zone === this.zone) return;
    this.zone = zone;
    const a = ACOUSTICS[zone];
    const next = this.reverbs[1 - this.active], cur = this.reverbs[this.active];
    next.conv.buffer = this._ir(zone);
    next.g.gain.setTargetAtTime(1, t, 0.35);
    cur.g.gain.setTargetAtTime(0, t, 0.35);
    this.active = 1 - this.active;
    this.wet.gain.setTargetAtTime(a.wet, t, 0.4);
    const [level, cutoff] = OUTDOORS[zone];
    this.outdoor.gain.setTargetAtTime(level, t, 0.5);
    this.outdoorFilter.frequency.setTargetAtTime(cutoff, t, 0.5);
    this.surface = SURFACE_FOR_ZONE[zone];
  }

  // Called every frame with where the visitor is and what is around.
  update({ zone, x, y, z, yaw, pitch, hour, horizon = 0.4 }) {
    const ctx = this.ctx, t = ctx.currentTime;
    this._enterZone(zone, t);
    const l = ctx.listener;
    const fx = -Math.sin(yaw) * Math.cos(pitch), fy = Math.sin(pitch), fz = -Math.cos(yaw) * Math.cos(pitch);
    if (l.positionX) {
      l.positionX.setValueAtTime(x, t); l.positionY.setValueAtTime(y, t); l.positionZ.setValueAtTime(z, t);
      l.forwardX.setValueAtTime(fx, t); l.forwardY.setValueAtTime(fy, t); l.forwardZ.setValueAtTime(fz, t);
      l.upX.setValueAtTime(0, t); l.upY.setValueAtTime(1, t); l.upZ.setValueAtTime(0, t);
    } else {
      l.setPosition(x, y, z);
      l.setOrientation(fx, fy, fz, 0, 1, 0);
    }
    const density = crowdDensity(hour);
    this.crowd.setListener(x, y, z);
    this.crowdBus.gain.setTargetAtTime(this.people && this.conversation ? 6.2 * density * CROWD[zone] : 0, t, 0.6);
    if (this.people && this.conversation && this.enabled) this.crowd.schedule(t + horizon);
    // The organ grinder plays by day, unless the visitor walks alone.
    this.organ.schedule(t + horizon, this.music && this.people && hour >= 9 && hour < 21);
    this.traffic.gain.setTargetAtTime(0.1 + 0.2 * density, t, 1);
    const w = this.weather;
    this.rain.gain.setTargetAtTime(w === 'rain' ? 0.5 : 0, t, 1.2);
    this.wind.gain.setTargetAtTime(w === 'snow' || w === 'overcast' ? 0.25 : 0.03, t, 1.5);
    this.patter.gain.setTargetAtTime(w === 'rain' ? 0.3 * (RAIN_ON_GLASS[zone] ?? 0.02) : 0, t, 0.8);
    this.trains.gain.setTargetAtTime(0.3 * (TRAINS[zone] ?? 0), t, 0.8);
    if (this.outdoor.gain.value > 0.1 && this.people && t > this.nextCarriage) this._carriage(t, density);
  }

  // One footstep on the current surface, now or at time `at`.
  step(foot, brisk = false, at = null) {
    if (!this.surface) return;
    const ctx = this.ctx, t = at ?? ctx.currentTime + 0.01;
    const set = this.steps[this.surface];
    const src = new AudioBufferSourceNode(ctx, { buffer: set[Math.floor(this.r() * set.length)], playbackRate: 0.94 + this.r() * 0.12 });
    const g = new GainNode(ctx, { gain: (brisk ? 0.75 : 0.6) * (0.85 + this.r() * 0.3) });
    const pan = new StereoPannerNode(ctx, { pan: foot ? 0.12 : -0.12 });
    src.connect(g).connect(pan).connect(this.stepBus);
    src.start(t);
  }

  // A horse-drawn carriage passes along Seventh Avenue: hooves at a trot
  // and the rumble of iron tires, moving through space.
  _carriage(t, density) {
    const ctx = this.ctx, r = this.r;
    const dir = r() < 0.5 ? -1 : 1;
    const x = -24 - r() * 8, z0 = -70 * dir, z1 = 70 * dir;
    const dur = 140 / (3.5 + r() * 2);
    const p = new PannerNode(ctx, { panningModel: 'equalpower', distanceModel: 'inverse', refDistance: 4, rolloffFactor: 1.2 });
    if (p.positionX) {
      p.positionX.setValueAtTime(x, t); p.positionY.setValueAtTime(0.5, t);
      p.positionZ.setValueAtTime(z0, t); p.positionZ.linearRampToValueAtTime(z1, t + dur);
    } else {
      p.setPosition(x, 0.5, 0);
    }
    const g = new GainNode(ctx, { gain: 0.7 });
    p.connect(g).connect(this.outdoorFilter);
    for (let k = 0, tt = t; tt < t + dur; k++) {
      const src = new AudioBufferSourceNode(ctx, { buffer: this.hooves[k % this.hooves.length], playbackRate: 0.9 + r() * 0.2 });
      const hg = new GainNode(ctx, { gain: 0.5 + r() * 0.5 });
      src.connect(hg).connect(p);
      src.start(tt);
      tt += k % 2 ? 0.24 + r() * 0.03 : 0.12 + r() * 0.03;
    }
    const wheels = new AudioBufferSourceNode(ctx, { buffer: this._rumble(), loop: true });
    const wf = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 160, Q: 0.7 });
    const wg = new GainNode(ctx, { gain: 0.5 });
    wheels.connect(wf).connect(wg).connect(p);
    wheels.start(t);
    wheels.stop(t + dur);
    this.nextCarriage = t + dur * (0.4 + r() * 0.5) + (1 - density) * 25;
  }

  _rumble() {
    if (!this.rumbleBuffer) this.rumbleBuffer = buffer(this.ctx, noiseSamples(this.ctx.sampleRate, 2, 'pink', 9).slice(0, 1));
    return this.rumbleBuffer;
  }
}
