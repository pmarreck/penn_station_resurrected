// A barrel organ on the Seventh Avenue sidewalk. Organ grinders were a
// common street sound in New York around 1910; this one plays a short waltz
// written for this project in the period's manner (melody, oom-pah-pah
// accompaniment, I-IV-V harmony), not a historical tune (E31). The tune is
// data, so a test can check that it scans.

// Meters in the station frame, at the center of the rank of pipes.
export const ORGAN = Object.freeze({x:-7.6,y:1,z:30});
export const onAvenue = hour => hour >= 9 && hour < 21;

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
    // Voice the three ranks independently. The melody has a quieter
    // foundation an octave below it, sharing one oscillator with the
    // speaking pitch (second partial). Keep the upper pipes mellow.
    const rank = (...partials) => ctx.createPeriodicWave(
      new Float32Array(partials.length + 1), new Float32Array([0, ...partials]));
    this.pipes = {
      melody: rank(0.72, 1, 0.12, 0.19, 0.034, 0.06),
      bass: rank(1, 0.51, 0.19, 0.055),
      chord: rank(1, 0.12, 0.2, 0.025),
    };
    this.bus = new GainNode(ctx, { gain: 1.1 });
    // The bellows' tremulant.
    const lfo = new OscillatorNode(ctx, { frequency: 5.6 });
    const depth = new GainNode(ctx, { gain: 0.03 });
    lfo.connect(depth).connect(this.bus.gain);
    lfo.start();
    const body = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 1850, Q: 0.55 });
    this.gate=null;
    this.bus.connect(body).connect(out);
    this.events = scoreEvents();
    this.turns = [];
    this.next = 0;          // context time of the next performance
    this.queue = [];
  }

  // One crank revolution per bar, including breaths in the melody.
  angle() {
    const now=this.ctx.currentTime;
    for(const {start,period,end} of this.turns) {
      if(now>=start && now<end) return 2*Math.PI*(now-start)/period;
    }
    return 0;
  }

  // Schedule notes up to context time `until`.
  schedule(until, playing) {
    const ctx = this.ctx;
    if(!playing) {
      this.queue.length=0;
      this.turns.length=0;
      this.next=0;
      // Fade even notes already submitted to Web Audio. A quick resume
      // must not reopen this performance's pending notes.
      this.gate?.gain.setTargetAtTime(0,ctx.currentTime,0.024);
      this.gate=null;
      return;
    }
    if(!this.gate) {
      this.gate=new GainNode(ctx);
      this.gate.connect(this.bus);
    }
    if (!this.queue.length && until > this.next) {
      // A performance: the tune twice, with the handle's slight unevenness.
      const start = Math.max(this.next, ctx.currentTime + 0.1);
      this.turns.length=0;
      let t = start;
      for (let rep = 0; rep < 2; rep++) {
        const beat = 60 / (WALTZ.bpm * (0.97 + this.r() * 0.06));
        for (const e of this.events) this.queue.push({ ...e, at: t + e.beat * beat, len: e.beats * beat });
        const period = WALTZ.beatsPerBar * beat;
        const end = t + WALTZ.bars.length * period;
        this.turns.push({start:t,period,end});
        t=end;
      }
      this.queue.sort((a, b) => a.at - b.at);
      this.next = t + 25 + this.r() * 40;
    }
    while (this.queue.length && this.queue[0].at < until) {
      const e = this.queue.shift();
      const osc = new OscillatorNode(ctx, { frequency: hz(e.midi) * (e.part === 'melody' ? 0.5 : 1) });
      osc.setPeriodicWave(this.pipes[e.part]);
      const g = new GainNode(ctx, { gain: 0 });
      const level = e.part === 'melody' ? 0.49 : e.part === 'bass' ? 0.53 : 0.17;
      g.gain.setValueAtTime(0, e.at);
      // Air builds in the pipe and falls away after the valve closes.
      const release = e.at + e.len * 0.89;
      g.gain.linearRampToValueAtTime(level, e.at + (e.part === 'bass' ? 0.052 : 0.033));
      g.gain.linearRampToValueAtTime(level * 0.91, release);
      g.gain.setTargetAtTime(0, release, 0.026);
      g.gain.setValueAtTime(0, release + 0.18);
      osc.connect(g).connect(this.gate);
      osc.start(e.at);
      osc.stop(release + 0.18);
    }
  }
}
