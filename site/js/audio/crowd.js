// The murmur of a crowd, synthesized. Each voice is a buzzing source (the
// voice) plus a little noise (the consonants), shaped by two moving formant
// filters into vowel-like syllables, gathered into phrases with pauses, and
// placed in the room around the listener. Heard through the room's
// reverberation, a handful of such voices reads as people talking at a
// distance; no words are formed. Interpretive (E31).
import { rng } from './acoustics.js';

// First and second formants of English vowels (Peterson and Barney, 1952,
// averages for adult speakers), in hertz.
const VOWELS = [[730, 1090], [530, 1840], [270, 2290], [570, 840], [300, 870], [660, 1720], [520, 1190], [490, 1350]];

export class Crowd {
  constructor(ctx, noiseBuffer, out, { voices = 6, panningModel = 'HRTF', seed = 11 } = {}) {
    this.ctx = ctx;
    this.r = rng(seed);
    this.voices = [];
    this.listener = { x: 0, y: 1.6, z: 0 };
    for (let i = 0; i < voices; i++) this.voices.push(this._voice(noiseBuffer, out, panningModel, i));
  }

  _voice(noiseBuffer, out, panningModel, i) {
    const ctx = this.ctx;
    const low = i % 2 === 0;               // alternate lower and higher voices
    const f0 = low ? 95 + this.r() * 40 : 175 + this.r() * 60;
    const osc = new OscillatorNode(ctx, { type: 'sawtooth', frequency: f0 });
    const noise = new AudioBufferSourceNode(ctx, { buffer: noiseBuffer, loop: true });
    const voiced = new GainNode(ctx, { gain: 0.6 });
    const fric = new GainNode(ctx, { gain: 0 });
    const f1 = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 500, Q: 3 });
    const f2 = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 1500, Q: 5 });
    const f2g = new GainNode(ctx, { gain: 0.55 });
    const env = new GainNode(ctx, { gain: 0 });
    const panner = new PannerNode(ctx, {
      panningModel, distanceModel: 'inverse', refDistance: 3, maxDistance: 300, rolloffFactor: 1.1,
    });
    osc.connect(voiced);
    noise.connect(fric);
    for (const src of [voiced, fric]) { src.connect(f1); src.connect(f2); }
    f1.connect(env);
    f2.connect(f2g).connect(env);
    env.connect(panner).connect(out);
    osc.start();
    noise.start(0, this.r() * noiseBuffer.duration);
    return { osc, fric, f1, f2, env, panner, f0, next: 0, phraseEnd: -1, scale: low ? 1 : 1.18 };
  }

  setListener(x, y, z) { this.listener = { x, y, z }; }

  // Schedule syllables for every voice up to time `until` (seconds).
  schedule(until) {
    const r = this.r;
    for (const v of this.voices) {
      if (v.next < this.ctx.currentTime) v.next = this.ctx.currentTime + r() * 0.3;
      while (v.next < until) {
        const t = v.next;
        if (t > v.phraseEnd) {
          // Between phrases: fall silent, and perhaps another speaker in
          // another place takes up the conversation.
          v.env.gain.setTargetAtTime(0, t, 0.05);
          // The first phrase starts soon; later pauses are longer.
          const pause = v.phraseEnd < 0 ? r() * 0.5 : 0.4 + r() * 2.6;
          if (r() < 0.5) this._place(v, t + pause * 0.5);
          v.phraseEnd = t + pause + 1.2 + r() * 4.5;
          v.pitch = v.f0 * (0.92 + r() * 0.16);
          v.next = t + pause;
          continue;
        }
        const d = 0.11 + r() * 0.17;
        const [a, b] = VOWELS[Math.floor(r() * VOWELS.length)];
        v.f1.frequency.setTargetAtTime(a * v.scale, t, 0.025);
        v.f2.frequency.setTargetAtTime(b * v.scale, t, 0.03);
        // Intonation drifts down across a phrase.
        const left = Math.max(0, v.phraseEnd - t);
        v.osc.frequency.setTargetAtTime(v.pitch * (0.9 + 0.06 * Math.min(1, left / 3) + r() * 0.08), t, 0.06);
        if (r() < 0.6) {
          v.fric.gain.setTargetAtTime(0.9, t, 0.004);
          v.fric.gain.setTargetAtTime(0, t + 0.035, 0.01);
        }
        v.env.gain.setTargetAtTime(0.35 + r() * 0.65, t + 0.02, 0.02);
        v.env.gain.setTargetAtTime(0.05, t + d * 0.75, 0.025);
        v.next = t + d + 0.015 + r() * 0.06;
      }
    }
  }

  // Put a speaker somewhere 3 to 22 m from the listener, at head height.
  _place(v, t) {
    const a = this.r() * Math.PI * 2;
    const d = 3 + this.r() ** 0.7 * 19;
    const { x, y, z } = this.listener;
    const p = v.panner;
    if (p.positionX) {
      p.positionX.setValueAtTime(x + Math.cos(a) * d, t);
      p.positionY.setValueAtTime(y + (this.r() - 0.5) * 0.3, t);
      p.positionZ.setValueAtTime(z + Math.sin(a) * d, t);
    } else {
      p.setPosition(x + Math.cos(a) * d, y, z + Math.sin(a) * d);
    }
  }
}
