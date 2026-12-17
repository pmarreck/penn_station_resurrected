// Never send text out for speech. The words and delivery are interpretive.
import { useClips, recording, playCall } from '../audio/platform-call.js';

export class TrainCalls {
  constructor(agent = navigator.userAgent) {
    this.caption = document.getElementById('train-call');
    this.toggle = document.getElementById('calls-toggle');
    this.clips = useClips(agent);
    if (!this.clips) this.speech = window.speechSynthesis;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.stop();
    });
  }

  stop() {
    const active = this.active;
    this.active = null;
    this.spoken = null;
    active?.cancel?.();
  }

  update(runs, player, zone, hud, prefs, audio) {
    if (document.hidden) { this.stop(); return; }
    const nearby = ['concourse','platform','stairs'].includes(zone);
    const run = nearby && prefs.people && this.toggle.checked && runs.find(r =>
      r.call && Math.abs(r.z-player.z) < (zone === 'concourse' ? 23 : 10));
    this.caption.hidden = !run || hud.hidden || hud.menuOpen;
    if (run) {
      const text = 'Platform ' + run.platform + ' · ' + run.call;
      if (this.caption.textContent !== text) this.caption.textContent = text;
    }
    if (!run || hud.paused || !prefs.sound || !audio) {
      this.stop();
      return;
    }
    // Fractional simulation seconds can round either way at a departure.
    const key = run.platform + '-' + Math.round(run.departure) + run.call;
    if (key === this.spoken) return;
    this.stop();
    if (this.clips) {
      const active = {};
      this.spoken = key;
      this.active = active;
      return recording(audio.ctx,run.platform,run.call.startsWith('Last call')).then(buffer => {
        if (this.active === active) active.cancel = playCall(audio,buffer,zone);
      }).catch(error => {
        // Keep the caption if offline. Never fall through to system speech.
        console.warn('Continuing with the train caption only',error);
      });
      return;
    }
    const voice = this.speech?.getVoices().find(v => v.localService && /^en[-_]/i.test(v.lang));
    if (!voice) return;
    const call = new SpeechSynthesisUtterance(run.call);
    call.voice = voice;
    call.volume = zone === 'platform' ? 0.59 : 0.34;
    call.rate = 0.92;
    const active = { cancel: () => this.speech.cancel() };
    this.active = active;
    call.onend = call.onerror = () => {
      if (this.active === active) this.active = null;
    };
    this.spoken = key;
    this.speech.speak(call);
  }
}
