// Room acoustics. Each lighting zone also has an acoustic character: how
// long the room rings (RT60), how much of what you hear is reverberant, and
// how dark the tail is. Values are interpretive, set from the rooms' volumes
// and finishes (stone and plaster ring long; the open street barely at all);
// no measurement of the station survives (E31).
//
// The impulse responses are synthesized: exponentially decaying noise,
// darkened over time by a one-pole lowpass whose cutoff falls as the tail
// ages, with a few early reflections. Pure functions, testable in Node.

export const ACOUSTICS = Object.freeze({
  street: { rt60: 0.7, wet: 0.12, predelay: 0.012, damping: 0.55 },
  colonnade: { rt60: 1.2, wet: 0.22, predelay: 0.01, damping: 0.5 },
  arcade: { rt60: 2.4, wet: 0.34, predelay: 0.018, damping: 0.45 },
  loggia: { rt60: 3.0, wet: 0.4, predelay: 0.02, damping: 0.45 },
  waitingRoom: { rt60: 5.5, wet: 0.5, predelay: 0.045, damping: 0.4 },
  subRoom: { rt60: 2.2, wet: 0.32, predelay: 0.015, damping: 0.5 },
  concourse: { rt60: 3.8, wet: 0.45, predelay: 0.035, damping: 0.3 },
  stairs: { rt60: 2.0, wet: 0.36, predelay: 0.008, damping: 0.55 },
  platform: { rt60: 2.6, wet: 0.4, predelay: 0.02, damping: 0.65 },
});

// Small deterministic generator so a room always sounds the same.
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

// Stereo impulse response: [left, right] Float32Arrays of `seconds` length.
export function impulseResponse({ sampleRate, rt60, predelay = 0.02, damping = 0.5, seconds = Math.min(8, rt60 * 1.25), seed = 1 }) {
  const n = Math.max(1, Math.round(seconds * sampleRate));
  const out = [new Float32Array(n), new Float32Array(n)];
  // Amplitude falls 60 dB (a factor of 1000) over rt60 seconds.
  const k = Math.log(1000) / rt60;
  const pre = Math.round(predelay * sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const r = rng(seed * 2 + ch + 1);
    const d = out[ch];
    let lp = 0;
    for (let i = pre; i < n; i++) {
      const t = (i - pre) / sampleRate;
      // Lowpass coefficient: open at first, closing as the tail ages, more
      // quickly in rooms with more damping (soft or dark surfaces).
      const a = Math.min(0.98, 0.25 + damping * 0.9 * (t / rt60) + damping * 0.2);
      lp = lp * a + (r() * 2 - 1) * (1 - a);
      // Compensate the filter's loss so the decay envelope stays exact.
      const gain = 1 / Math.sqrt((1 - a) / (1 + a));
      d[i] = lp * gain * Math.exp(-k * t);
    }
    // Early reflections from nearby surfaces.
    for (let j = 0; j < 6; j++) {
      const at = pre + Math.round((0.004 + r() * 0.05) * sampleRate);
      if (at < n) d[at] += (r() < 0.5 ? -1 : 1) * (0.6 - j * 0.07);
    }
  }
  return out;
}

// Energy (mean square) of a window of samples.
export function windowEnergy(d, start, length) {
  let e = 0;
  const end = Math.min(d.length, start + length);
  for (let i = start; i < end; i++) e += d[i] * d[i];
  return e / Math.max(1, end - start);
}

// Footsteps: one step per stride of distance, alternating feet. A stride is
// about 0.72 m walking and longer when hurrying. Pure, so it can be tested.
export class StepCounter {
  constructor(stride = 0.72) {
    this.stride = stride;
    this.travel = 0;
    this.foot = 0;
  }

  // Distance moved this frame in meters and whether hurrying; returns the
  // number of steps to sound (0 or more), alternating `this.foot`.
  advance(distance, brisk = false) {
    this.travel += distance;
    const stride = brisk ? this.stride * 1.15 : this.stride;
    let steps = 0;
    while (this.travel >= stride) {
      this.travel -= stride;
      this.foot ^= 1;
      steps++;
    }
    return steps;
  }

  // Standing still settles the next step, so starting again sounds promptly.
  rest() { this.travel = Math.max(this.travel, this.stride * 0.6); }
}

// How busy the station is at an hour of the day, 0 (empty) to 1 (rush).
// Interpretive: a commuter peak morning and evening, quiet before dawn.
export function crowdDensity(hour) {
  const h = ((hour % 24) + 24) % 24;
  const bump = (c, w) => Math.exp(-(((h - c) / w) ** 2));
  const base = h >= 6 && h <= 23 ? 0.35 : 0.06;
  return Math.min(1, base + 0.65 * bump(8.5, 1.4) + 0.65 * bump(17.75, 1.6) + 0.2 * bump(13, 2.5));
}
