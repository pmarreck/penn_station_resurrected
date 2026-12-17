// Only deliberate trips add entries. Replace the current one as we walk.
import { LEVEL } from '../world/plan.js';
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

// A single plan coordinate may have several walkable levels. Resolve the
// height against the real floor, including the slope of a stair or ramp.
export function decodeWalk(walk, value) {
  const fields = (value || '').split(',');
  if (fields.length !== 6 || fields.some(f => !f.trim() || !Number.isFinite(Number(f)))) return;
  const [x,y,z,yaw,pitch,fov] = fields.map(Number);
  if (Math.abs(yaw) > 6.284 || Math.abs(pitch) > Math.PI/2 || fov < 10 || fov > 100) return;
  const lift=walk.lifts?.find(l=> {
    const b=l.floor.bbox;
    return x>b.x0 && x<b.x1 && z>b.z0 && z<b.z1 &&
      y>=LEVEL.platform-.005 && y<=LEVEL.exitConcourse+.005;
  });
  const floor = lift?{floor:lift.floor,y:Math.min(LEVEL.exitConcourse,Math.max(y,LEVEL.platform))}:walk.floorAt(x,z,y,0.005,0.005);
  if (floor) return { x,z,yaw,pitch,fov,floor };
}

export function navigation({ walk, camera, controls, player, clock, placeAt, standAt, panel, restoreSettings }) {
  const title = document.title;
  let previous = new URL(location.href);
  let saved, nextWrite = 0;

  function mark() {
    saved = [player.x, player.y, player.z, controls.yaw, controls.pitch, camera.zoom];
  }

  function follow(now, force = false) {
    if (!saved || (!force && now < nextWrite)) return;
    const { x,y,z } = player;
    if (x === saved[0] && y === saved[1] && z === saved[2] && controls.yaw === saved[3] &&
        controls.pitch === saved[4] && camera.zoom === saved[5]) return;
    // Keep history writes well below browser rate limits. Never round a
    // position across a platform edge or onto a neighboring staircase.
    nextWrite = now + 400;
    mark();
    const point = [x,y,z,controls.yaw % (2*Math.PI),controls.pitch,camera.getEffectiveFOV()]
      .map(n => +n.toFixed(5));
    if (!decodeWalk(walk, point.join(','))) point.splice(0,3,x,y,z);
    const url = destination('walk');
    url.searchParams.set('point',point.join(','));
    url.searchParams.set('t',clock.instant().toISOString());
    remember(url,true);
  }


  function showTitle(view) {
    const label = view === 'walk' ? player.floorName : view === 'map' ? 'Station plan' : VIEWPOINTS[view].label;
    const text = label + ' · ' + title;
    if (document.title !== text) document.title = text;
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
    if (view === 'walk') {
      const point = decodeWalk(walk, url.searchParams.get('point'));
      if (point) {
        panel.leaveClock();
        panel.compact = true;
        camera.fov = point.fov;
        camera.updateProjectionMatrix();
        controls.setLook(point.yaw,point.pitch);
        standAt(point.x,point.z,point.floor);
        return remember(url);
      }
    } else if (view === 'map') {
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
    mark();
  });

  return {
    follow,
    restore() { restore(); mark(); },
    jump(name, time) {
      const url = destination(name);
      if (time) url.searchParams.set('t', time.toISOString());
      placeAt(name);
      remember(url);
      mark();
    },
    map(x, z, level) {
      const yaw = controls.yaw % (2*Math.PI);
      const { pitch } = controls;
      const { fov } = camera;
      if (!goToPoint({ level, x, z, yaw, pitch, fov })) return false;
      const url = destination('map');
      url.searchParams.set('point', [level, x, z, yaw, pitch, fov].join(','));
      remember(url);
      mark();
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
