// Only deliberate trips belong in history. Walking and looking leave the
// selected destination intact so the address remains a useful bookmark.
import { VIEWPOINTS } from '../world/station.js';
import { PLAN_BOUNDS, levelOf, EXIT_LEVEL_BELOW, TRACK_LEVEL_BELOW } from './map.js';

export function destination(name, base = location.href) {
  const url = new URL(base);
  url.searchParams.set('view', name);
  url.searchParams.delete('point');
  return url;
}

function mapPoint(value) {
  const [level, ...fields] = (value || '').split(',');
  if (fields.length !== 5 || fields.some(f => !f.trim() || !Number.isFinite(Number(f)))) return;
  const [x, z, yaw, pitch, fov] = fields.map(Number);
  const { x0, x1, z0, z1 } = PLAN_BOUNDS;
  if (x < x0 || x > x1 || z < z0 || z > z1 || fov < 30 || fov > 100) return;
  if (!['station','exit','tracks'].includes(level) || Math.abs(yaw) > 2*Math.PI || Math.abs(pitch) > Math.PI/2) return;
  return {level, x, z, yaw, pitch, fov};
}

export function navigation({ walk, camera, controls, placeAt, standAt, panel, restoreSettings }) {
  const title = document.title;
  let previous = new URL(location.href);

  function showTitle(view) {
    const label = view === 'map' ? 'Station plan' : VIEWPOINTS[view].label;
    document.title = label + ' · ' + title;
  }

  function remember(url, replace = false) {
    if (url.href !== location.href) {
      if (replace) history.replaceState(history.state, '', url);
      else history.pushState(null, '', url);
    }
    previous = url;
    showTitle(url.searchParams.get('view') || 'street');
  }

  function goToPoint({ level, x, z, yaw, pitch, fov }) {
    const ceiling = level === 'tracks' ? TRACK_LEVEL_BELOW : level === 'exit' ? EXIT_LEVEL_BELOW : 2;
    const floor = walk.highestFloorAt(x, z, ceiling);
    if (!floor || levelOf(floor.y) !== level) return false;
    panel.leaveClock();
    panel.compact = false;
    camera.fov = fov;
    camera.updateProjectionMatrix();
    controls.setLook(yaw, pitch);
    standAt(x, z, floor);
    return true;
  }

  function restore() {
    const url = new URL(location.href);
    const view = url.searchParams.get('view') ?? 'street';
    if (view === 'map') {
      const point = mapPoint(url.searchParams.get('point'));
      if (point && goToPoint(point)) return remember(url);
    } else if (Object.hasOwn(VIEWPOINTS, view)) {
      placeAt(view);
      return remember(url);
    }
    placeAt('street');
    remember(destination('street', url), true);
  }

  window.addEventListener('popstate', () => {
    restoreSettings(previous.searchParams, new URLSearchParams(location.search));
    restore();
  });

  return {
    restore,
    jump(name, time) {
      const url = destination(name);
      if (time) url.searchParams.set('t', time.toISOString());
      placeAt(name);
      remember(url);
    },
    map(x, z, level) {
      const yaw = controls.yaw % (2*Math.PI);
      const { pitch } = controls;
      const { fov } = camera;
      if (!goToPoint({ level, x, z, yaw, pitch, fov })) return false;
      const url = destination('map');
      url.searchParams.set('point', [level, x, z, yaw, pitch, fov].join(','));
      remember(url);
      return true;
    },
    setting(key, value) {
      const url = new URL(location.href);
      if (value === null) url.searchParams.delete(key);
      else url.searchParams.set(key, value);
      remember(url, true);
    },
  };
}

export function bindPeriod(clock, late) {
  const era = document.getElementById('era');
  era.value = late ? "1962" : "1910";
  era.addEventListener("change", () => {
    const url = new URL(location.href);
    url.searchParams.set("era",era.value);
    const view = url.searchParams.get('view') ?? 'street';
    if (view === 'street' || view === 'souvenirs') url.searchParams.set('view','clockHall');
    if (!clock.isLive()) url.searchParams.set("t",clock.instant().toISOString());
    location.href = url.toString();
  });
}
