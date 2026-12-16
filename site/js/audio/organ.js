// A barrel organ on the Seventh Avenue sidewalk. Organ grinders were a
// common street sound in New York around 1910; this one plays a short waltz
// written for this project in the period's manner (melody, oom-pah-pah
// accompaniment, I-IV-V harmony), not a historical tune (E31). The tune is
// data, so a test can check that it scans.

// MIDI note numbers. A melody note is [pitch, beats]; 0 is a rest.
const G3 = 55, B3 = 59, C4 = 60, D4 = 62, E4 = 64, Fs4 = 66, G4 = 67, A4 = 69, B4 = 71;
const C5 = 72, D5 = 74, E5 = 76, Fs5 = 78, G5 = 79, A5 = 81;

const CHORDS = {
  G: { bass: 43, tones: [B3, D4, G4] },
  C: { bass: 48, tones: [C4, E4, G4] },
  D7: { bass: 50, tones: [C4, Fs4, A4] },
};

export const WALTZ = Object.freeze({
  bpm: 152,
  beatsPerBar: 3,
  bars: [
    ['G', [[B4, 2], [D5, 1]]], ['G', [[G5, 2], [Fs5, 1]]], ['D7', [[E5, 2], [D5, 1]]], ['D7', [[C5, 3]]],
    ['D7', [[A4, 2], [C5, 1]]], ['D7', [[Fs5, 2], [E5, 1]]], ['G', [[D5, 2], [B4, 1]]], ['G', [[G4, 3]]],
    ['G', [[B4, 2], [D5, 1]]], ['G', [[G5, 2], [A5, 1]]], ['C', [[G5, 2], [E5, 1]]], ['C', [[C5, 3]]],
    ['G', [[D5, 2], [B4, 1]]], ['D7', [[A4, 2], [C5, 1]]], ['G', [[B4, 1], [A4, 1], [G4, 1]]], ['G', [[G4, 2], [0, 1]]],
  ],
});

// Every note of the tune as { beat, midi, beats, part }.
export function scoreEvents(tune = WALTZ) {
  const out = [];
  tune.bars.forEach(([chord, melody], bar) => {
    const at = bar * tune.beatsPerBar;
    let b = at;
    for (const [midi, beats] of melody) {
      if (midi) out.push({ beat: b, midi, beats, part: 'melody' });
      b += beats;
    }
    const c = CHORDS[chord];
    out.push({ beat: at, midi: c.bass, beats: 1, part: 'bass' });
    for (const k of [1, 2]) for (const midi of c.tones) out.push({ beat: at + k, midi, beats: 0.8, part: 'chord' });
  });
  return out;
}

export const barBeats = (tune = WALTZ) => tune.bars.map(([, melody]) => melody.reduce((s, [, beats]) => s + beats, 0));
export const chordNames = Object.keys(CHORDS);
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

export class BarrelOrgan {
  // `out` is the node the organ feeds (a panner placed on the sidewalk).
  constructor(ctx, out, { rng = Math.random } = {}) {
    this.ctx = ctx;
    this.r = rng;
    // Flue pipes: a strong fundamental and a few soft harmonics.
    const real = new Float32Array([0, 0, 0, 0, 0, 0, 0, 0]);
    const imag = new Float32Array([0, 1, 0.42, 0.24, 0.14, 0.08, 0.05, 0.03]);
    this.wave = ctx.createPeriodicWave(real, imag);
    this.bus = new GainNode(ctx, { gain: 1.2 });
    // The bellows' tremulant.
    const lfo = new OscillatorNode(ctx, { frequency: 5.6 });
    const depth = new GainNode(ctx, { gain: 0.03 });
    lfo.connect(depth).connect(this.bus.gain);
    lfo.start();
    this.bus.connect(out);
    this.events = scoreEvents();
    this.next = 0;          // context time of the next performance
    this.queue = [];
  }

  // Schedule notes up to context time `until`.
  schedule(until, playing) {
    const ctx = this.ctx;
    if (!this.queue.length && playing && until > this.next) {
      // A performance: the tune twice, with the handle's slight unevenness.
      const start = Math.max(this.next, ctx.currentTime + 0.1);
      let t = start;
      for (let rep = 0; rep < 2; rep++) {
        const beat = 60 / (WALTZ.bpm * (0.97 + this.r() * 0.06));
        for (const e of this.events) this.queue.push({ ...e, at: t + e.beat * beat, len: e.beats * beat });
        t += WALTZ.bars.length * WALTZ.beatsPerBar * beat;
      }
      this.queue.sort((a, b) => a.at - b.at);
      this.next = t + 25 + this.r() * 40;
    }
    while (this.queue.length && this.queue[0].at < until) {
      const e = this.queue.shift();
      if (!playing) continue;
      const osc = new OscillatorNode(ctx, { frequency: hz(e.midi) });
      osc.setPeriodicWave(this.wave);
      const g = new GainNode(ctx, { gain: 0 });
      const level = e.part === 'melody' ? 0.5 : e.part === 'bass' ? 0.45 : 0.16;
      g.gain.setValueAtTime(0, e.at);
      g.gain.linearRampToValueAtTime(level, e.at + 0.012);
      g.gain.setValueAtTime(level, e.at + e.len * 0.92);
      g.gain.linearRampToValueAtTime(0, e.at + e.len * 0.92 + 0.04);
      osc.connect(g).connect(this.bus);
      osc.start(e.at);
      osc.stop(e.at + e.len + 0.1);
    }
  }
}
