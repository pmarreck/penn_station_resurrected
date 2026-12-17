// On macOS, Firefox's speech output can end with a very loud transient
// (Mozilla 2073831). Keep the entire call in Web Audio on that platform.
export function useClips(agent) {
  return /Macintosh|Mac OS X/.test(agent) && /Firefox\/|FxiOS\//.test(agent);
}

const recordings = new Map();
export function recording(ctx, platform, last=false) {
  const key = (last?'last-':'platform-')+platform;
  if (!recordings.has(key)) {
    const url = new URL('../../data/' + key + '.mp3', import.meta.url);
    recordings.set(key, fetch(url).then(response => {
      if (!response.ok) throw Error('Missing platform call ' + platform);
      return response.arrayBuffer();
    }).then(bytes => ctx.decodeAudioData(bytes)));
  }
  return recordings.get(key);
}

export function playCall({ctx, dry, wet}, buffer, zone) {
  const source = new AudioBufferSourceNode(ctx, {buffer});
  const envelope = new GainNode(ctx, {gain:0});
  const level = zone === 'platform' ? 0.34 : 0.19;
  const t = ctx.currentTime;
  const gain = envelope.gain;
  gain.setValueAtTime(0,t);
  gain.linearRampToValueAtTime(level,t+0.025);
  gain.setValueAtTime(level,t+buffer.duration-0.18);
  gain.linearRampToValueAtTime(0,t+buffer.duration-0.06);
  source.connect(envelope);
  envelope.connect(dry);
  envelope.connect(wet);
  source.onended = () => envelope.disconnect();
  source.start(t);
  return () => {
    const now = ctx.currentTime;
    if (now >= t + buffer.duration) return;
    const current = gain.value;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(current,now);
    gain.linearRampToValueAtTime(0,now+0.04);
    source.stop(now+0.05);
  };
}
