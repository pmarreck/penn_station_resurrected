// The minimal interface: a place name that fades, a corner menu with time,
// quality and destinations, and the about panel. Everything can be hidden.
import { newYorkParts, stationClock } from '../core/nytime.js';

const $ = (id) => document.getElementById(id);

function fmt12(h, m) {
  const ampm = h < 12 ? 'AM' : 'PM';
  const hh = h % 12 === 0 ? 12 : h % 12;
  return `${hh}:${String(m).padStart(2, '0')} ${ampm}`;
}

export class Hud {
  constructor({ clock, onTeleport, onQuality, onWeather, destinations, quality, buildInfo, aboutHtml }) {
    this.clock = clock;
    this.onTeleport = onTeleport;
    this.hidden = false;
    this.paused = false;
    this.menuOpen = false;
    this.whereEl = $('where');
    this.whereText = '';
    this.whereTimer = 0;
    this.menuButton = $('menu-button');
    this.menu = $('menu');
    this.slider = $('time-slider');
    this.timeLabel = $('time-label');
    this.clockNote = $('clock-note');
    this.about = $('about');

    this.menuButton.addEventListener('click', () => this.toggleMenu());
    $('menu-close').addEventListener('click', () => this.toggleMenu(false));
    $('time-now').addEventListener('click', () => {
      this.clock.resetToNow();
      this.setPaused(false);
    });
    $('time-pause').addEventListener('click', () => this.setPaused(!this.paused));
    this.slider.addEventListener('input', () => {
      this.clock.setNewYorkMinutes(Number(this.slider.value));
      if (this.paused) this.pausedAt = this.clock.instant().getTime();
    });
    this.weatherButtons = [...document.querySelectorAll('[data-weather]')];
    for (const b of this.weatherButtons) {
      b.addEventListener('click', () => {
        onWeather(b.dataset.weather);
        this.showWeather(b.dataset.weather);
      });
    }
    const q = $('quality');
    q.value = quality;
    q.addEventListener('change', () => onQuality(q.value));
    const dest = $('destinations');
    for (const d of destinations) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = d.label;
      b.addEventListener('click', () => {
        this.toggleMenu(false);
        onTeleport(d.name);
      });
      dest.appendChild(b);
    }
    $('build-info').textContent = buildInfo || '';
    $('open-about').addEventListener('click', () => {
      this.about.hidden = false;
      $('about-close').focus();
    });
    $('about-close').addEventListener('click', () => { this.about.hidden = true; });
    $('about-body').innerHTML = aboutHtml;
  }

  show() {
    this.menuButton.hidden = false;
  }

  showWeather(kind) {
    for (const b of this.weatherButtons) b.setAttribute('aria-checked', String(b.dataset.weather === kind));
  }

  setPaused(p) {
    this.paused = p;
    $('time-pause').setAttribute('aria-pressed', String(p));
    $('time-pause').textContent = p ? 'Resume time' : 'Pause time';
    if (p) this.pausedAt = this.clock.instant().getTime();
  }

  // Called every frame; keeps the clock frozen while paused.
  tickClock() {
    if (this.paused && this.pausedAt !== undefined) {
      const now = this.clock.instant().getTime();
      this.clock.shift(this.pausedAt - now);
    }
  }

  toggleMenu(open = !this.menuOpen) {
    this.menuOpen = open;
    this.menu.hidden = !open;
    this.menuButton.setAttribute('aria-expanded', String(open));
    if (open) {
      if (document.pointerLockElement) document.exitPointerLock();
      this.refresh();
      $('time-now').focus();
    }
  }

  toggleHidden() {
    this.hidden = !this.hidden;
    this.menuButton.hidden = this.hidden;
    this.whereEl.hidden = this.hidden || !this.whereText;
    if (this.hidden) this.toggleMenu(false);
  }

  setWhere(text) {
    if (text === this.whereText) return;
    this.whereText = text;
    this.whereEl.textContent = text;
    this.whereEl.hidden = this.hidden || !text;
    this.whereEl.classList.remove('fade');
    clearTimeout(this.whereTimer);
    this.whereTimer = setTimeout(() => this.whereEl.classList.add('fade'), 3500);
  }

  refresh() {
    const now = this.clock.instant();
    const p = newYorkParts(now);
    const c = stationClock(now);
    this.slider.value = String(p.hour * 60 + p.minute);
    const live = this.clock.isLive() && !this.paused;
    this.timeLabel.textContent = `${fmt12(p.hour, p.minute)} ${p.zone}${live ? ' (now)' : ''}`;
    const differs = c.hour !== p.hour;
    this.clockNote.textContent = differs
      ? `The station's clocks read ${fmt12(c.hour, c.minute)}: in 1910 New York kept standard time all year. Daylight saving time began in 1918.`
      : 'The station clocks keep Eastern Standard Time, as in 1910.';
  }
}
