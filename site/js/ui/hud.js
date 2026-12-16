// The minimal interface: a place name that fades, a corner menu with time,
// quality and destinations, and the about panel. Everything can be hidden.
import { destination } from './navigation.js';
import { watchIn } from '../core/services.js';
import { newYorkParts, stationClock } from '../core/nytime.js';

const $ = (id) => document.getElementById(id);

function fmt12(h, m) {
  const ampm = h < 12 ? 'AM' : 'PM';
  const hh = h % 12 === 0 ? 12 : h % 12;
  return `${hh}:${String(m).padStart(2, '0')} ${ampm}`;
}

export class Hud {
  constructor({ clock, onTeleport, onTime, onQuality, onWeather, destinations, quality, buildInfo, aboutHtml }) {
    this.clock = clock;
    this.onTeleport = onTeleport;
    this.hidden = false;
    this.paused = false;
    this.menuOpen = false;
    this.whereEl = $('where');
    this.whereText = '';
    this.whereTimer = 0;
    this.menuButton = $('menu-button');
    this.toolbar = $('walk-tools');
    this.conditions = $('conditions');
    this.conditions.addEventListener('click', () => this.toggleMenu(true));
    this.menu = $('menu');
    this.slider = $('time-slider');
    this.timeLabel = $('time-label');
    this.clockNote = $('clock-note');
    this.about = $('about');
    for (const id of ['watch-arrival', 'watch-departure']) {
      $(id).addEventListener('click', () => {
        const arrival = id === 'watch-arrival';
        const seconds = stationClock(clock.instant()).secondsOfDay;
        clock.shift(1000 * watchIn(seconds, arrival));
        this.setPaused(false);
        this.toggleMenu(false);
        onTeleport(arrival ? 'platform' : 'locomotive', clock.instant());
      });
    }

    this.menuButton.addEventListener('click', () => this.toggleMenu());
    $('menu-close').addEventListener('click', () => this.toggleMenu(false));
    $('time-now').addEventListener('click', () => {
      this.clock.resetToNow();
      onTime(null);
      this.refreshLinks();
      this.setPaused(false);
    });
    $('time-pause').addEventListener('click', () => this.setPaused(!this.paused));
    this.slider.addEventListener('input', () => {
      this.clock.setNewYorkMinutes(Number(this.slider.value));
      this.refresh();
    });
    this.slider.addEventListener('change', () => { onTime(clock.instant()); this.refreshLinks(); });
    this.slider.addEventListener('pointerdown', () => { this.scrubbing = true; });
    const release = () => {
      if (this.scrubbing) {
        this.scrubbing = false;
        this.refresh();
      }
    };
    for (const event of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(event, release);
    this.weatherButtons = [...document.querySelectorAll('[data-weather]')];
    for (const b of this.weatherButtons) {
      b.addEventListener('click', () => {
        onWeather(b.dataset.weather);
        this.refreshLinks();
        this.showWeather(b.dataset.weather);
      });
    }
    const q = $('quality');
    q.value = quality;
    q.addEventListener('change', () => onQuality(q.value));
    const dest = $('destinations');
    for (const d of destinations) {
      const b = document.createElement('a');
      b.dataset.view = d.name;
      b.href = destination(d.name);
      b.textContent = d.label;
      b.addEventListener('click', (event) => {
        if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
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
    this.toolbar.hidden = this.hidden;
    this.refresh();
  }

  showWeather(kind) {
    for (const b of this.weatherButtons) b.setAttribute('aria-checked', String(b.dataset.weather === kind));
    $('sky-state').textContent = this.weatherButtons.find(b => b.dataset.weather === kind).textContent;
  }

  setPaused(p) {
    this.paused = p;
    $('time-pause').setAttribute('aria-pressed', String(p));
    $('time-pause').textContent = p ? 'Resume time' : 'Pause time';
    this.clock.setPaused(p);
    this.refresh();
  }

  tickClock() {
    const now = this.clock.instant();
    if (this.minute !== Math.floor(now.getTime() / 60000)) this.refresh(now);
    return now;
  }

  refreshLinks() {
    for (const link of $('destinations').querySelectorAll('a')) {
      link.href = destination(link.dataset.view);
    }
  }

  toggleMenu(open = !this.menuOpen) {
    this.menuOpen = open;
    this.menu.hidden = !open;
    this.menuButton.setAttribute('aria-expanded', String(open));
    this.conditions.setAttribute('aria-expanded', String(open));
    if (open) {
      if (document.pointerLockElement) document.exitPointerLock();
      this.refresh();
      this.refreshLinks();
      this.menu.scrollTop = 0;
      $('time-now').focus({ preventScroll: true });
    } else if (this.menu.contains(document.activeElement)) {
      this.menuButton.focus();
    }
  }

  toggleHidden() {
    this.hidden = !this.hidden;
    this.toolbar.hidden = this.hidden;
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

  refresh(now = this.clock.instant()) {
    this.minute = Math.floor(now.getTime() / 60000);
    const p = newYorkParts(now);
    const c = stationClock(now);
    if (!this.scrubbing) this.slider.value = String(p.hour * 60 + p.minute);
    $('ny-time').textContent = (this.paused ? 'Ⅱ ' : '') + fmt12(p.hour, p.minute) + ' ' + p.zone;
    const live = this.clock.isLive() && !this.paused;
    this.timeLabel.textContent = `${fmt12(p.hour, p.minute)} ${p.zone}${live ? ' (now)' : ''}`;
    const differs = c.hour !== p.hour;
    const station = $('station-time');
    station.hidden = !differs;
    station.textContent = differs ? 'Station ' + fmt12(c.hour, c.minute) + ' EST' : '';
    this.clockNote.textContent = differs
      ? `Station time is ${fmt12(c.hour, c.minute)} EST. New York kept standard time all year in 1910. The walk keeps that rule even with the 1962 details.`
      : 'The station clocks keep Eastern Standard Time, as in 1910.';
  }
}
