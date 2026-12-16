// Museum placards: short sourced notes that appear when the visitor stands
// near the thing they describe. The data lives in data/placards.json, where
// positions are in feet and each placard names the floor level it stands on.
// Text is set with textContent only, never parsed as HTML.

const FT = 0.3048;
export const PLACARD_RADIUS = 30 * FT;     // meters
export const PLACARD_REACH_Y = 2.5;        // meters above or below the floor

// Resolve placards to meters and to the walkable floor at their spot.
// `floorAt(x, z, yGuess)` returns { y } or null; `levels` maps level names to
// heights in meters. Placards whose spot has no floor are returned with
// y = null so a test can name them.
export function resolvePlacards(data, levels, floorAt) {
  return data.placards.map((p) => {
    const x = p.at[0] * FT, z = p.at[1] * FT;
    const guess = levels[p.level];
    if (guess === undefined) throw new Error(`placard ${p.id}: unknown level ${p.level}`);
    const f = floorAt(x, z, guess);
    const y = f && Math.abs(f.y - guess) < 1.5 ? f.y : null;
    return { ...p, x, z, y };
  });
}

// The nearest placard within reach of a standing visitor, or null.
export function nearestPlacard(placards, x, y, z, radius = PLACARD_RADIUS) {
  let best = null, bestD = radius * radius;
  for (const p of placards) {
    if (p.y === null || Math.abs(p.y - y) > PLACARD_REACH_Y) continue;
    const d = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (d <= bestD) { best = p; bestD = d; }
  }
  return best;
}

export class PlacardPanel {
  constructor(root, { enabled = true, storage = null } = {}) {
    this.root = root;
    this.storage = storage;
    const saved = storage?.getItem('penn.placards');
    this.enabled = saved === null || saved === undefined ? enabled : saved === 'on';
    this.current = null;
    this.details = root.querySelector('details');
    this.title = root.querySelector('.placard-title');
    this.text = root.querySelector('.placard-text');
    this.sources = root.querySelector('.placard-sources');
    this.note = root.querySelector('.placard-note');
    this.look = root.querySelector('#look-clock');
  }

  bindClock(camera, controls, dial) {
    const label = this.look.firstChild;
    const normal = label.textContent;
    this.leaveClock = (restore = false) => {
      if (!this.focus) return;
      if (restore) controls.setLook(this.focus.yaw, this.focus.pitch);
      camera.zoom = this.focus.zoom;
      camera.updateProjectionMatrix();
      label.textContent = normal;
      this.focus = null;
    };
    this.look.addEventListener('click', () => {
      if (this.root.hidden || this.look.hidden) return;
      if (this.focus) return this.leaveClock(true);
      const { x, y, z } = camera.position;
      const dx = dial.x - x, dz = dial.z - z;
      this.focus = { yaw: controls.yaw, pitch: controls.pitch, zoom: camera.zoom, x, z };
      this.details.open = false;
      label.textContent = 'Return to the walk ';
      controls.setLook(Math.atan2(-dx, -dz), Math.atan2(dial.y - y, Math.hypot(dx, dz)));
      camera.zoom = 3;
      camera.updateProjectionMatrix();
    });
  }

  setEnabled(on) {
    this.enabled = on;
    this.storage?.setItem('penn.placards', on ? 'on' : 'off');
    if (!on) this.show(null);
    else if (this.pending) this.show(this.pending);
  }

  show(p) {
    this.pending = p;
    const target = this.enabled ? p : null;
    if (target === this.current) return;
    this.current = target;
    if (!target) {
      this.root.hidden = true;
      return;
    }
    this.title.textContent = target.title;
    this.text.textContent = target.text;
    this.sources.replaceChildren(...target.sources.map(({label,href}) => {
      const link = document.createElement('a');
      link.href = href;
      link.textContent = label;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      return link;
    }));
    this.root.scrollTop = 0;
    this.note.textContent = target.confidence === 'documented' ? '' : `This note is ${target.confidence}; see the evidence register.`;
    this.note.hidden = !this.note.textContent;
    // Open on wide screens; on narrow ones show the title and let the
    // visitor expand it, so the card never covers the walking thumb.
    this.look.hidden = target.id !== 'clock';
    this.root.classList.toggle('clock-card', !this.look.hidden);
    this.details.open = target.id !== 'concourse-time' && !this.compact && this.look.hidden && window.matchMedia('(min-width: 781px)').matches;
    this.root.hidden = false;
  }
}

// Relative bearings stay useful behind the visitor and on a narrow screen.
// These are straight-line distances to placards, not routes through walls.
export function nearbyStories(placards, player, yaw) {
  const rows = [];
  for (const p of placards) {
    if (p.y === null || Math.abs(p.y - player.y) > PLACARD_REACH_Y) continue;
    const dx = p.x - player.x, dz = p.z - player.z;
    const feet = Math.round(Math.hypot(dx, dz) / FT);
    if (feet < 2 || feet > 220) continue;
    const sector = Math.round((Math.atan2(dx, -dz) + yaw) * 4 / Math.PI);
    const arrow = '↑↗→↘↓↙←↖'[(sector % 8 + 8) % 8];
    rows.push({ feet, arrow, title: p.title });
  }
  return rows.sort((a, b) => a.feet - b.feet).slice(0, 4);
}

export class StoryFinder {
  constructor() {
    this.button = document.getElementById('find');
    this.list = document.getElementById('stories');
    this.button.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button !== 0) return;
      this.button.setPointerCapture(e.pointerId);
      this.pointer = e.pointerId;
    });
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      this.button.addEventListener(event, e => {
        if (e.pointerId === this.pointer) this.pointer = undefined;
      });
    }
    this.button.addEventListener('contextmenu', e => e.preventDefault());
    window.addEventListener('blur', () => { this.pointer = undefined; });
  }

  update(placards, player, yaw, held, enabled, visible) {
    this.button.hidden = !enabled;
    this.list.hidden = !visible || !enabled || (!held && this.pointer === undefined);
    if (this.list.hidden) return false;
    const rows = nearbyStories(placards, player, yaw);
    const key = JSON.stringify(rows);
    if (key !== this.key) {
      this.key = key;
      this.list.textContent = rows.length ? 'Nearby stories' : 'No other stories nearby on this level';
      for (const row of rows) {
        const p = document.createElement('p');
        const b = document.createElement('b');
        b.textContent = row.arrow + ' ' + row.feet + ' ft';
        p.append(b, row.title);
        this.list.appendChild(p);
      }
    }
    return true;
  }
}
