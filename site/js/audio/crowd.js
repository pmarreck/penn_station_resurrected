// Indistinct conversation, IENBA's Small Crowd Walla (CC0, docs/sources.md).
// Fetch only after entering with sound. Each decoder takes ownership of its
// bytes, so give it a copy and retain the original across offline renders.
import { rng } from './acoustics.js';

let recording;
async function fetchRecording() {
  const response = await fetch(new URL('../../data/walla.mp3', import.meta.url));
  if (!response.ok) throw new Error('Crowd recording unavailable: ' + response.status);
  return response.arrayBuffer();
}

export class Crowd {
  constructor(ctx, out, { voices = 6, panningModel = 'HRTF', seed = 11 } = {}) {
    this.ctx = ctx;
    this.out = out;
    this.panningModel = panningModel;
    this.r = rng(seed);
    this.groups = Array.from({ length: voices }, (_, i) => ({ next: 0, index: i }));
    this.listener = { x: 0, y: 1.6, z: 0 };
  }

  async load() {
    recording ??= fetchRecording();
    const bytes = await recording;
    this.buffer = await this.ctx.decodeAudioData(bytes.slice(0));
  }

  setListener(x, y, z) { this.listener = { x, y, z }; }

  // Each group stays in one place as the visitor passes it. Start a new
  // excerpt elsewhere before the old one fades away. Never loop a hard cut.
  schedule(until) {
    if (!this.buffer) return;
    const { ctx, r, buffer, listener, panningModel } = this;
    const now = ctx.currentTime;
    const count = this.groups.length;
    for (const group of this.groups) {
      group.next = Math.max(group.next, now);
      while (group.next < until) {
        const start = group.next;
        const rate = 0.95 + r() * 0.1;
        const duration = 5 + r() * 3;
        const offset = (buffer.duration - duration * rate) * (group.index + r()) / count;
        const source = new AudioBufferSourceNode(ctx, { buffer, playbackRate: rate });
        const envelope = new GainNode(ctx, { gain: 0 });
        const volume = 0.7 + r() * 0.3;
        const end = start + duration;
        envelope.gain.setValueAtTime(0, start);
        envelope.gain.linearRampToValueAtTime(volume, start + 0.35 + r() * 0.6);
        envelope.gain.setValueAtTime(volume, end - 1.2);
        envelope.gain.linearRampToValueAtTime(0, end);
        const a = (group.index + r()) * 2 * Math.PI / count;
        const d = 3 + r() * 7;
        const panner = new PannerNode(ctx, {
          panningModel, distanceModel: 'inverse', refDistance: 3, rolloffFactor: 1,
          positionX: listener.x + Math.cos(a) * d,
          positionY: listener.y + (r() - 0.5) * 0.3,
          positionZ: listener.z + Math.sin(a) * d,
        });
        source.connect(envelope).connect(panner).connect(this.out);
        source.start(start, offset);
        source.stop(end);
        group.next = end - 0.85;
      }
    }
  }
}
