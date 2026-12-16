// One caption and, when the device has a local English voice, one call.
// Never send text out for speech. The words and delivery are interpretive.
export class TrainCalls {
  constructor() {
    this.caption = document.getElementById('train-call');
    this.toggle = document.getElementById('calls-toggle');
    this.speech = window.speechSynthesis;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.stop();
    });
  }

  stop() {
    if (this.spoken) this.speech.cancel();
    this.spoken = null;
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
    const key = run.platform + '-' + run.departure;
    if (key === this.spoken) return;
    this.stop();
    const voice = this.speech?.getVoices().find(v => v.localService && /^en[-_]/i.test(v.lang));
    if (!voice) return;
    const call = new SpeechSynthesisUtterance(run.call);
    call.voice = voice;
    call.volume = zone === 'platform' ? 0.59 : 0.34;
    call.rate = 0.92;
    this.spoken = key;
    this.speech.speak(call);
  }
}
