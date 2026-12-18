// Entry point: builds the station, then walks a visitor through it.
import { stationCamera } from './world/optics.js';
import * as THREE from 'three';
import { WALKER } from './core/walk.js';
import { SimClock, stationClock } from './core/nytime.js';
import { Controls, intentToWorld } from './ui/controls.js';
import { Hud } from './ui/hud.js';
import { TrainCalls } from './ui/train-calls.js';
import { buildStation, viewpoint, visibleLevels, ride, updateAttendants, zoneForFloor, VIEWPOINTS, DESTINATIONS } from './world/station.js';
import { Atmosphere, ZONES } from './world/atmosphere.js';
import { Weather, WEATHER_KINDS } from './world/weather.js';
import { People, loadCompany } from './world/people.js';
import { Traffic } from './world/traffic.js';
import { ABOUT_HTML } from './about.js';
import { LEVEL } from './world/plan.js';
import { resolvePlacards, nearestPlacard, PlacardPanel, StoryFinder } from './ui/placards.js';
import { navigation, bindPeriod } from './ui/navigation.js';
import { PlanMap, planTransform } from './ui/map.js';
import { Soundscape } from './audio/soundscape.js';
import { StepCounter } from './audio/acoustics.js';

const params = new URLSearchParams(location.search);
const late = params.get('era') === '1962';
const TEST = params.has('test');
const coarse = matchMedia('(pointer: coarse)').matches;
const stored = (() => { try { return localStorage.getItem('penn.quality'); } catch { return null; } })();
const QUALITY = ['low', 'medium', 'high'].includes(params.get('quality')) ? params.get('quality')
  : stored || (coarse ? 'low' : 'medium');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

const api = { ready: false, errors: [], frames: 0 };
window.__penn = api;
window.addEventListener('error', (e) => api.errors.push(String(e.message || e)));
window.addEventListener('unhandledrejection', (e) => api.errors.push(String(e.reason)));

const stage = document.getElementById('stage');
const loading = document.getElementById('loading');
const enterButton = document.getElementById('enter');

// Antialias the scene once in optics.js. A second MSAA resolve on the
// display canvas intermittently presented only its clear color in Chromium.
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: TEST });
const maxRatio = QUALITY === 'high' ? 2 : QUALITY === 'medium' ? 1.5 : 1;
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxRatio));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
stage.appendChild(renderer.domElement);
renderer.domElement.setAttribute('tabindex', '0');
renderer.domElement.setAttribute('aria-label', 'The station. Use the keyboard or touch to walk.');

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.05, 5000);
camera.rotation.order = 'YXZ';
const optics = stationCamera(renderer, scene, camera, QUALITY);

// Time: the real instant in New York, adjustable. ?t= fixes an instant for
// screenshots and tests.
const clock = new SimClock();
const startTime = Date.parse(params.get("t"));
function holdTime(ms) {
  clock.setPaused(true);
  clock.shift(ms - clock.instant().getTime());
}
if (Number.isFinite(startTime)) holdTime(startTime);

let station = null;
let atmosphere = null;
let weather = null;
let placards = [];
let placardPanel = null;
const finder = new StoryFinder();
const calls = new TrainCalls();
let entered = false;
let planMap = null;
let people = null;
let traffic = null;
let audio = null;
// Set by every jump (viewpoint, map, test placement) so the light of the new
// place applies at once instead of adapting from the old one.
let jumped = true;
const footsteps = new StepCounter();
const prefs = { sound: true, people: true, music: true, conversation: true };
let hud = null;
let controls = null;
const player = { x: 0, y: 0, z: 0, eyeY: 0, vx: 0, vz: 0, bob: 0, floorName: '' };

function placeAt(name) {
  placardPanel?.leaveClock?.();
  jumped = true;
  if (name === 'traveler') people.traveler.reset();
  const v = viewpoint(name, camera.aspect);
  camera.fov = v.fov;
  camera.updateProjectionMatrix();
  placardPanel.compact = ["descent","stairView","stairRide","capitals"].includes(name);
  const f = station.walk.highestFloorAt(v.x, v.z, v.floorY + 0.5);
  player.x = v.x;
  player.z = v.z;
  player.y = f ? f.y : v.floorY;
  player.eyeY = player.y;
  player.vx = player.vz = 0;
  player.floorName = f ? f.floor.name : '';
  controls.setLook(v.yaw, v.pitch);
}

function setWeather(kind) {
  weather.set(kind);
  audio?.setWeather(kind);
  atmosphere.setWeather(kind);
  hud.showWeather(kind);
  api.weather = kind;
}

function standAt(x, z, f) {
  jumped = true;
  f.floor.restore?.(f.y);
  Object.assign(player, { x, z, y: f.y, eyeY: f.y, vx: 0, vz: 0, floorName: f.floor.name });
}

// Sound starts with the visitor's click or tap on Enter, as browsers require.
function startSound() {
  if (!audio) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx({ latencyHint: 'interactive' });
    audio = new Soundscape(ctx, {
      voices: QUALITY === 'low' ? 4 : QUALITY === 'high' ? 8 : 6,
      panningModel: coarse || QUALITY === 'low' ? 'equalpower' : 'HRTF',
    });
    audio.setWeather(api.weather || 'clear');
    audio.setPeople(prefs.people);
    audio.setConversation(prefs.conversation);
    audio.setMusic(prefs.music);
    audio.setEnabled(prefs.sound);
    audio.prewarm();
    document.addEventListener('visibilitychange', () => {
      // A browser may refuse to start or stop audio (no device, policy);
      // the walk goes on silently rather than raising an error.
      if (document.hidden) ctx.suspend().catch(() => {}); else if (prefs.sound) ctx.resume().catch(() => {});
    });
  }
  if (prefs.sound) audio.ctx.resume().catch(() => {});
  loadVoices();
}

function loadVoices() {
  if (!audio || audio.crowd.loading || !prefs.sound || !prefs.people || !prefs.conversation) return;
  audio.crowd.loading = audio.crowd.load().catch(error => {
    console.warn('Continuing the walk without recorded conversation', error);
    document.getElementById('conversation-toggle').checked = false;
    document.getElementById('conversation-toggle').disabled = true;
  });
}

function setSound(on) {
  prefs.sound = on;
  remember('penn.sound', on);
  if (on) startSound();
  audio?.setEnabled(on);
  document.getElementById('sound-toggle').checked = on;
}

function setPeople(on) {
  prefs.people = on;
  remember('penn.people', on);
  audio?.setPeople(on);
  loadVoices();
  people?.setEnabled(on);
  document.getElementById('people-toggle').checked = on;
}

function setMusic(on) {
  prefs.music = on;
  remember('penn.music', on);
  audio?.setMusic(on);
  document.getElementById('music-toggle').checked = on;
}

function setConversation(on) {
  prefs.conversation = on;
  remember('penn.conversation', on);
  audio?.setConversation(on);
  loadVoices();
}

function remember(key, on) {
  if (!TEST) safeStorage()?.setItem(key, on ? 'on' : 'off');
}

function safeStorage() {
  try {
    localStorage.getItem('penn.placards');
    return localStorage;
  } catch {
    return null;   // storage blocked: the preference lasts for this visit only
  }
}

function resize() {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

let last = performance.now();
let running = false;
let links;
let eyeHeight = WALKER.eyeHeight;

function step(dt, render = true) {
  const now = hud.tickClock();
  const intent = controls.update(dt);
  if (placardPanel.focus && (intent.forward || intent.strafe)) placardPanel.leaveClock(true);
  const speed = intent.brisk ? WALKER.briskSpeed : WALKER.walkSpeed;
  const target = intentToWorld(intent.forward, intent.strafe, controls.yaw, speed);
  // Smooth acceleration: people ease into and out of a stride.
  const k = 1 - Math.exp(-dt / 0.2);
  player.vx += (target.dx - player.vx) * k;
  player.vz += (target.dz - player.vz) * k;
  if (Math.hypot(player.vx, player.vz) > 1e-4) {
    const next = station.walk.move({ x: player.x, y: player.y, z: player.z }, player.vx * dt, player.vz * dt);
    const moved = Math.hypot(next.x - player.x, next.z - player.z);
    player.x = next.x; player.y = next.y; player.z = next.z;
    if (!reducedMotion && !api.reducedMotion) player.bob += moved * 2.1;
    if (audio) for (let n = footsteps.advance(moved, intent.brisk); n > 0; n--) audio.step(footsteps.foot, intent.brisk);
  } else {
    footsteps.rest();
  }
  if (!hud.paused && !reducedMotion && !api.reducedMotion && entered && !hud.menuOpen && !planMap.open && dt > 0) {
    ride(station,player,dt);
  }
  station.lifts(player,entered && !hud.menuOpen && !planMap.open && !hud.paused ? dt : 0);
  const f = station.walk.floorAt(player.x, player.z, player.y, 0.05, 0.05);
  if (f) player.floorName = f.floor.name;
  // The eye follows stairs smoothly rather than step by step.
  player.eyeY += (player.y - player.eyeY) * (1 - Math.exp(-dt / 0.12));
  const bob = reducedMotion ? 0 : Math.sin(player.bob) * 0.012;
  camera.position.set(player.x, player.eyeY + eyeHeight + bob, player.z);
  camera.rotation.set(controls.pitch, controls.yaw, 0);

  const zone = zoneForFloor(player.floorName) ?? 'street';
  const showTracks = visibleLevels(station,camera);
  const stationTime = stationClock(now);
  people.update(dt, player, stationTime.secondsOfDay / 3600, showTracks, camera,
    reducedMotion || !prefs.music ? 0 : audio?.organ.angle() ?? 0);
  const passing = traffic.update(stationTime.secondsOfDay, player, prefs.people && !reducedMotion, camera);
  updateAttendants(station,player,stationTime.secondsOfDay,prefs.people,reducedMotion);
  const sky = atmosphere.update(now, camera.position, zone, dt, station.materials, jumped);
  jumped = false;
  station.clocks.update(stationTime);
  api.bulbs = station.updateBulbs?.(stationTime.secondsOfDay);
  station.indicators.update(stationTime.secondsOfDay, sky.lampsOn, player, !hud.paused && prefs.sound && audio);
  api.trains = station.trains.update(stationTime.secondsOfDay, showTracks, prefs.people,camera);
  calls.update(api.trains,player,zone,hud,prefs,entered && audio);
  api.boards = station.indicators.shown;
  if (audio) audio.update({ zone, x: camera.position.x, y: camera.position.y, z: camera.position.z, yaw: controls.yaw, pitch: controls.pitch, hour: stationTime.secondsOfDay / 3600, passing: hud.paused ? [] : passing, trains: api.trains, paused: hud.paused });
  weather.update(now.getTime() / 1000 % 3600, camera.position);
  station.clocks.setLit(sky.lampsOn ? 0.6 : 0);
  hud.setWhere(player.floorName ? player.floorName.charAt(0).toUpperCase() + player.floorName.slice(1) : '');
  planMap.draw(player.x, player.y, player.z, controls.yaw);
  const visible = entered && !hud.hidden && !hud.menuOpen && !planMap.open;
  const finding = finder.update(placards, player, controls.yaw, controls.held.has('find') ||
    controls.held.has('findButton'), placardPanel.enabled, visible);
  // On desktop the left card and right menu can be read side by side.
  const reading = hud.menuOpen && entered && !hud.hidden && !planMap.open && matchMedia('(min-width: 52rem)').matches;
  const near = visible || reading ? nearestPlacard(placards, player.x, player.y, player.z) : null;
  placardPanel.show(near);
  placardPanel.root.hidden = finding || !placardPanel.current;
  const focus = placardPanel.focus;
  if (focus && (!placardPanel.enabled ||
      Math.hypot(player.x - focus.x, player.z - focus.z) > 0.1)) placardPanel.leaveClock();
  api.placard = near ? near.id : null;
  if (render) {
    optics.draw();
    api.frames++;
  }
}

function loop(now) {
  if (!running) return;
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  step(dt);
  links.follow(now);
  requestAnimationFrame(loop);
}

async function start() {
  const buildInfo = await fetch('./build-info.json').then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const placardData = await fetch('./data/placards.json').then((r) => (r.ok ? r.json() : { placards: [] })).catch(() => ({ placards: [] }));
  loading.textContent = 'Building the station…';
  await new Promise((r) => setTimeout(r, 30));
  const t0 = performance.now(), assets = await loadCompany(late);
  if (TEST) api.costumeAtlas = assets.map.image;
  station = buildStation({ assets, late, quality: QUALITY, onProgress: (l) => { loading.textContent = `Building: ${l}…`; } });
  scene.add(station.group);
  atmosphere = new Atmosphere(scene, renderer, { quality: QUALITY });
  atmosphere.setLamps(station.lamps);
  weather = new Weather(scene, station.materials, { quality: QUALITY });
  placards = resolvePlacards(placardData, LEVEL, (x, z, guess) => station.walk.highestFloorAt(x, z, guess + 0.5));
  placardPanel = new PlacardPanel(document.getElementById('placard'), { storage: TEST ? null : safeStorage() });
  const toggle = document.getElementById('placards-toggle');
  toggle.checked = placardPanel.enabled;
  toggle.addEventListener('change', () => placardPanel.setEnabled(toggle.checked));
  planMap = new PlanMap(document.getElementById('map'), document.getElementById('map-canvas'), station.walk, {
    onGo: (x, z, level) => { if (links.map(x, z, level)) planMap.toggle(false); },
    placards: () => (placardPanel.enabled ? placards : []),
  });
  document.getElementById('map-close').addEventListener('click', () => planMap.toggle(false));
  if (!TEST) {
    const st = safeStorage();
    prefs.sound = st?.getItem('penn.sound') !== 'off';
    prefs.people = st?.getItem('penn.people') !== 'off';
    prefs.music = st?.getItem('penn.music') !== 'off';
    prefs.conversation = st?.getItem('penn.conversation') !== 'off';
  }
  const soundToggle = document.getElementById('sound-toggle');
  const peopleToggle = document.getElementById('people-toggle');
  soundToggle.checked = prefs.sound;
  peopleToggle.checked = prefs.people;
  soundToggle.addEventListener('change', () => setSound(soundToggle.checked));
  peopleToggle.addEventListener('change', () => setPeople(peopleToggle.checked));
  const musicToggle = document.getElementById('music-toggle');
  musicToggle.checked = prefs.music;
  musicToggle.addEventListener('change', () => setMusic(musicToggle.checked));
  const conversation = document.getElementById('conversation-toggle');
  conversation.checked = prefs.conversation;
  conversation.addEventListener('change', () => setConversation(conversation.checked));
  people = new People(station.walk, LEVEL, { ...assets, count: QUALITY === 'low' ? 60 : QUALITY === 'high' ? 160 : 110 });
  people.setEnabled(prefs.people);
  scene.add(people.group);
  traffic = new Traffic(late, assets);
  scene.add(traffic.group);
  atmosphere.prepareMaterials();
  document.getElementById('open-map').addEventListener('click', () => {
    hud.toggleMenu(false);
    planMap.toggle(true);
    step(0);
  });
  controls = new Controls(renderer.domElement, {
    onToggleMenu: () => { saveView(); if (planMap.open) planMap.toggle(false); else hud.toggleMenu(); },
    onToggleMap: () => planMap.toggle(),
    onToggleHud: () => { planMap.toggle(false); hud.toggleHidden(); },
    onTogglePlacards: () => {
      placardPanel.setEnabled(!placardPanel.enabled);
      document.getElementById('placards-toggle').checked = placardPanel.enabled;
    },
  });
  links = navigation({
    walk: station.walk, camera, controls, player, clock, placeAt, standAt, panel: placardPanel,
    restoreSettings(before, after) {
      hud.toggleMenu(false);
      planMap.toggle(false);
      if (before.get('t') !== after.get('t')) {
        const ms = Date.parse(after.get('t'));
        if (Number.isFinite(ms)) holdTime(ms);
        else clock.resetToNow();
        hud.setPaused(hud.paused);
      }
      const kind = after.get('weather');
      setWeather(WEATHER_KINDS.includes(kind) ? kind : 'clear');
    },
  });
  bindPeriod(clock, late);
  const saveView = () => { if (running) links.follow(performance.now(), true); };
  window.addEventListener("blur", saveView);
  document.addEventListener("pointerlockchange", saveView);
  hud = new Hud({
    clock,
    quality: QUALITY,
    destinations: (late ? [...DESTINATIONS,'souvenirs'] : DESTINATIONS).map((name) => ({ name, label: VIEWPOINTS[name].label })),
    buildInfo: buildInfo ? `Build ${buildInfo.revision}` : '',
    aboutHtml: ABOUT_HTML,
    onTeleport: links.jump,
    onTime: time => links.setting('t', time?.toISOString() ?? null),
    onWeather(kind) {
      setWeather(kind);
      links.setting('weather', kind);
    },
    onQuality: (q) => {
      try { localStorage.setItem('penn.quality', q); } catch { /* private mode */ }
      const u = new URL(location.href);
      u.searchParams.set('quality', q);
      location.href = u.toString();
    },
  });
  placardPanel.bindClock(camera, controls, station.clocks.seventh);
  if (TEST) hud.setPaused(true);
  setWeather(WEATHER_KINDS.includes(params.get('weather')) ? params.get('weather') : 'clear');
  links.restore();
  // Resolve the starting light and visible instances first. Compile the
  // other rooms' materials here too, before turning a corner can stall
  // the walk on a new shader program.
  step(0, false);
  await optics.prepare();
  optics.draw();
  api.frames++;
  api.buildMs = performance.now() - t0;
  api.stats = { ...station.stats, triangles: renderer.info.render.triangles, calls: renderer.info.render.calls };
  loading.textContent = '';
  enterButton.disabled = false;
  api.ready = true;
  if (params.has('enter')) enter();
}

function enter() {
  document.getElementById('intro').hidden = true;
  entered = true;
  if (!TEST && Number.isFinite(startTime)) clock.setPaused(false);
  controls.enabled = true;
  hud.show();
  renderer.domElement.focus();
  if (!TEST) {
    running = true;
    last = performance.now();
    requestAnimationFrame(loop);
  }
}
enterButton.addEventListener('click', () => {
  enter();
  startSound();
  if (matchMedia('(pointer: fine)').matches) renderer.domElement.requestPointerLock?.()?.catch?.(() => {});
});

// Test and screenshot hooks: advance simulated time deterministically.
Object.assign(api, {
  enter,
  advance(seconds, steps = Math.max(1, Math.round(seconds * 60)), render = true) {
    for (let i = 0; i < steps; i++) step(seconds / steps, render && i === steps - 1);
    return api.state();
  },
  state() {
    return {
      x: player.x, y: player.y, z: player.z, yaw: controls.yaw, pitch: controls.pitch,
      floor: player.floorName, zone: zoneForFloor(player.floorName),
    };
  },
  view(name) { placeAt(name); step(0); return api.state(); },
  // Stand at a spot given in feet on a named level (for placard checks).
  visit(xFt, zFt, level, render = false) {
    const x = xFt * 0.3048, z = zFt * 0.3048;
    const f = station.walk.highestFloorAt(x, z, LEVEL[level] + 0.5);
    if (!f) throw new Error(`no floor at ${xFt}, ${zFt} on ${level}`);
    standAt(x, z, f);
    step(0, render);
    return api.state();
  },
  peopleCheck: () => people.checkRoutes(),
  floorUnder: (x, y, z) => { const f = station.walk.highestFloorAt(x, z, y + 0.5); return f ? f.y : null; },
  peopleState: () => people.agents.map((a) => ({ x: a.x, y: a.y, z: a.z, hidden: a.hidden, kind: a.kind, child: !!a.child, heading: a.heading, woman: a.woman, visible: people.group.visible })),
  // Triangles per mesh, largest first, and whether each casts shadows.
  meshStats() {
    const out = [];
    scene.traverse((o) => {
      if (!o.isMesh) return;
      const g = o.geometry, n = (g.index ? g.index.count : g.attributes.position.count) / 3;
      out.push({ name: o.name || o.material?.name || o.type, triangles: Math.round(n * (o.isInstancedMesh ? o.count : 1)), shadow: o.castShadow, instanced: !!o.isInstancedMesh });
    });
    return out.sort((a, b) => b.triangles - a.triangles).slice(0, 25);
  },
  // What the last frame drew: deterministic measures of rendering cost.
  frameStats: () => ({
    triangles: renderer.info.render.triangles,
    calls: renderer.info.render.calls,
    programs: renderer.info.programs.length,
    memory: { ...renderer.info.memory },
  }),
  // The lighting blend now, and the target for each zone.
  lighting: () => ({ ...atmosphere.zoneBlend, zones: ZONES, skyMix: atmosphere.skyMix,
    points: atmosphere.lampLights.map(l => [...l.position.toArray(), l.intensity]) }),
  audio: () => (audio ? { state: audio.ctx.state, zone: audio.zone, ...prefs, recorded: !!audio.crowd.buffer } : null),
  setSound, setPeople, setMusic,
  trimExposure: (f) => { atmosphere.trim = f; },
  setPlacards: (on) => { placardPanel.setEnabled(on); step(0); },
  // Render the whole soundscape offline in a zone and measure it, so tests
  // can hear it without an audio device.
  async soundCheck({ zone = 'waitingRoom', seconds = 2, people = true, music = true, conversation = true, weather = 'clear', enabled = true, steps = 0, hour = 10, trains = [], paused = false } = {}) {
    const rate = 24000;
    const ctx = new OfflineAudioContext(2, Math.round(seconds * rate), rate);
    const s = new Soundscape(ctx, { voices: 6 });
    s.setEnabled(enabled);
    s.setPeople(people);
    s.setMusic(music);
    s.setConversation(conversation);
    if (people && conversation && enabled) await s.crowd.load();
    s.setWeather(weather);
    s.update({ zone, trains, paused, x: trains[0]?.x ?? 0, y: trains.length ? -12 : 1.6, z: 0, yaw: 0, pitch: 0, hour, horizon: seconds });
    for (let i = 0; i < steps; i++) s.step(i % 2, false, 0.2 + i * 0.5);
    const b = await ctx.startRendering();
    let sum = 0, peak = 0, bad = 0;
    for (let c = 0; c < b.numberOfChannels; c++) {
      for (const v of b.getChannelData(c)) {
        if (!Number.isFinite(v)) { bad++; continue; }
        sum += v * v;
        peak = Math.max(peak, Math.abs(v));
      }
    }
    return { rms: Math.sqrt(sum / (b.length * b.numberOfChannels)), peak, bad };
  },
  // Canvas pixel of a plan point given in feet (for map checks).
  mapPoint(xFt, zFt) {
    const c = document.getElementById('map-canvas');
    return planTransform(c.width, c.height).toScreen(xFt * 0.3048, zFt * 0.3048);
  },
  // Every distinct floor name with the zone it lights and sounds as.
  floorZones: () => Object.fromEntries([...new Set(station.walk.floors.map((f) => f.name))].map((n) => [n, zoneForFloor(n)])),
  placards: () => placards.map(({ id, level, at, y }) => ({ id, level, at, y })),
  look(yaw, pitch, render = true) { controls.setLook(yaw, pitch); if (render) step(0); },
  setTime(iso) {
    holdTime(Date.parse(iso));
    hud.setPaused(true);
    step(0);
  },
  viewpoints: () => Object.keys(VIEWPOINTS),
  setWeather(kind) { setWeather(kind); step(0); },
  render() { step(0); },
  // Matched-camera comparisons: place the eye exactly (feet, degrees) with
  // the photograph's field of view, without walking physics.
  matched(spec) {
    const ft = 0.3048;
    jumped = true;
    player.x = spec.x * ft; player.z = spec.z * ft;
    const f = station.walk.highestFloorAt(player.x, player.z, (spec.floorBelow ?? 1e9) * ft);
    player.y = f ? f.y : 0; player.eyeY = player.y; player.vx = player.vz = 0;
    player.floorName = f ? f.floor.name : '';
    camera.fov = spec.fov ?? 70;
    // A view camera's rising front: keep the lens level (verticals stay
    // vertical) and shift the frame so the horizon sits at spec.horizon (a
    // fraction of the height from the top). fov is then the vertical angle of
    // the full, unshifted frame centered on the horizon.
    if (spec.horizon) {
      const w = renderer.domElement.clientWidth, h = renderer.domElement.clientHeight;
      camera.aspect = w / (2 * spec.horizon * h);
      camera.setViewOffset(w, 2 * spec.horizon * h, 0, 0, w, h);
    }
    camera.updateProjectionMatrix();
    eyeHeight = (spec.eye ?? 5.3) * ft;
    const h = (spec.heading * Math.PI) / 180;
    controls.setLook(Math.atan2(-Math.cos(h), -Math.sin(h)), (spec.pitch * Math.PI) / 180);
    step(0);
    eyeHeight = WALKER.eyeHeight;
    if (spec.horizon) {
      camera.clearViewOffset();
      resize();
    }
    return api.state();
  },
});

start().catch((e) => {
  api.errors.push(String(e && e.stack || e));
  loading.textContent = 'Sorry: the station could not be built in this browser.';
  console.error(e);
});
