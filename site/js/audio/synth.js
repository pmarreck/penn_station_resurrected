// Short synthesized sounds, rendered once into sample arrays: footsteps on
// each kind of floor, horses' hooves on the avenue's paving, and noise for
// the continuous beds. Pure functions of a sample rate and a seed.
import { rng } from './acoustics.js';

// Floor surfaces a visitor can walk on, by acoustic zone.
export const SURFACE_FOR_ZONE = Object.freeze({
  street: 'stone', colonnade: 'stone', arcade: 'stone', loggia: 'stone',
  waitingRoom: 'stone', subRoom: 'stone', concourse: 'glass', stairs: 'concrete', platform: 'concrete',
});

// Character of a heel strike on each surface: the click's center frequency
// and length, the body thump, and any ring (glass vault lights ring faintly).
const SURFACES = Object.freeze({
  stone: { click: 2600, clickDecay: 0.006, thump: 150, thumpDecay: 0.018, ring: 0, level: 1 },
  glass: { click: 3400, clickDecay: 0.005, thump: 170, thumpDecay: 0.014, ring: 4200, level: 0.95 },
  concrete: { click: 1500, clickDecay: 0.009, thump: 120, thumpDecay: 0.024, ring: 0, level: 0.85 },
});
export const SURFACE_NAMES = Object.keys(SURFACES);

// A resonant two-pole bandpass applied in place (constant peak gain).
function resonate(x, sampleRate, freq, q) {
  const w = (2 * Math.PI * freq) / sampleRate;
  const r = Math.exp(-w / (2 * q));
  const a1 = 2 * r * Math.cos(w), a2 = -r * r;
  const g = 1 - r;
  let y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const y = g * x[i] + a1 * y1 + a2 * y2;
    y2 = y1; y1 = y;
    x[i] = y;
  }
  return x;
}

function normalize(x, peak) {
  let m = 0;
  for (const v of x) m = Math.max(m, Math.abs(v));
  if (m > 0) for (let i = 0; i < x.length; i++) x[i] *= peak / m;
  return x;
}

// One footstep: heel click and thump, then a softer toe scuff.
export function footstepSamples(sampleRate, surface, seed = 1) {
  const s = SURFACES[surface];
  if (!s) throw new Error(`unknown surface ${surface}`);
  const r = rng(seed);
  const n = Math.round(0.16 * sampleRate);
  const click = new Float32Array(n);
  const toe = Math.round((0.045 + r() * 0.02) * sampleRate);
  for (let i = 0; i < n; i++) {
    const t = i / sampleRate;
    const tt = (i - toe) / sampleRate;
    click[i] = (r() * 2 - 1) * (Math.exp(-t / s.clickDecay) + (tt > 0 ? 0.25 * Math.exp(-tt / (s.clickDecay * 2.5)) : 0));
  }
  resonate(click, sampleRate, s.click * (0.9 + r() * 0.2), 1.6);
  const out = new Float32Array(n);
  const f = s.thump * (0.9 + r() * 0.2);
  for (let i = 0; i < n; i++) {
    const t = i / sampleRate;
    out[i] = click[i] * 3 + 0.6 * Math.sin(2 * Math.PI * f * t) * Math.exp(-t / s.thumpDecay);
    if (s.ring) out[i] += 0.05 * Math.sin(2 * Math.PI * s.ring * t) * Math.exp(-t / 0.03);
  }
  return normalize(out, 0.9 * s.level);
}

// One hoof striking granite block paving: a hard click and a hollow knock.
export function hoofSamples(sampleRate, seed = 1) {
  const r = rng(seed);
  const n = Math.round(0.12 * sampleRate);
  const x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = (r() * 2 - 1) * Math.exp(-(i / sampleRate) / 0.004);
  resonate(x, sampleRate, 1800 + r() * 600, 2);
  const knock = 420 + r() * 180;
  for (let i = 0; i < n; i++) {
    const t = i / sampleRate;
    x[i] = x[i] * 4 + 0.7 * Math.sin(2 * Math.PI * knock * t) * Math.exp(-t / 0.025);
  }
  return normalize(x, 0.9);
}

// Decorrelated stereo noise for looping beds. 'pink' rolls off highs
// (Paul Kellet's economical filter), 'white' does not.
export function noiseSamples(sampleRate, seconds, color = 'white', seed = 1) {
  const n = Math.round(seconds * sampleRate);
  return [0, 1].map((ch) => {
    const r = rng(seed * 7 + ch + 1);
    const d = new Float32Array(n);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < n; i++) {
      const w = r() * 2 - 1;
      if (color === 'pink') {
        b0 = 0.99765 * b0 + w * 0.099046;
        b1 = 0.963 * b1 + w * 0.2965164;
        b2 = 0.57 * b2 + w * 1.0526913;
        d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2;
      } else {
        d[i] = w * 0.5;
      }
    }
    // Loop of length L = n - f: its opening f samples fade from the samples
    // that follow its end, so playing past the end continues seamlessly.
    const f = Math.min(n >> 2, Math.round(0.05 * sampleRate));
    const L = n - f;
    const out = d.slice(0, L);
    for (let i = 0; i < f; i++) {
      const a = i / f;
      out[i] = d[i] * a + d[L + i] * (1 - a);
    }
    return out;
  });
}
