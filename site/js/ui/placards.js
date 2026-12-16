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
    this.sources.textContent = `Sources: ${target.sources.join('; ')}.`;
    this.note.textContent = target.confidence === 'documented' ? '' : `This note is ${target.confidence}; see the evidence register.`;
    this.note.hidden = !this.note.textContent;
    // Open on wide screens; on narrow ones show the title and let the
    // visitor expand it, so the card never covers the walking thumb.
    this.details.open = window.matchMedia('(min-width: 760px)').matches;
    this.root.hidden = false;
  }
}
