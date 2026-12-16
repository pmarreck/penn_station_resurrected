import { hangNotices } from './notices.js';
// Assembles the whole station and its walking model, and names the places a
// visitor can go: destinations for the menu and the matched-photograph
// viewpoints used to compare the model with the archive.
import { WalkWorld } from '../core/walk.js';
import { Kit } from './kit.js';
import { Clocks } from './clocks.js';
import { Indicators } from './indicators.js';
import { makeMaterials } from './materials.js';
import { buildStreet } from './street.js';
import { buildArcade } from './arcade.js';
import { buildWaitingRoom } from './waitingroom.js';
import { buildConcourse } from './concourse.js';
import { buildTracks } from './tracks.js';
import { m, LEVEL, TRACKS } from './plan.js';

// Viewpoints in plan feet; heading is the direction looked toward (degrees,
// 0 = toward Eighth Avenue/west, 90 = uptown/north), pitch in degrees.
export const VIEWPOINTS = {
  street: { label: 'Seventh Avenue', x: -108, z: -250, eye: 5.3, heading: 49, pitch: 5, level: 'sidewalk' },
  entrance: { label: 'Main entrance', x: 6, z: 0, eye: 5.3, heading: 0, pitch: 4, level: 'arcade' },
  arcade: { label: 'Arcade', x: 75, z: 0, eye: 5.3, heading: 0, pitch: 6, level: 'arcade' },
  shoeshine: { label: "Shoe shine", x: 87, z: -8, eye: 5.3, heading: 270, pitch: -8, level: "arcade" },
  loggia: { label: 'Head of the grand stairway', x: 312, z: 0, eye: 5.3, heading: 0, pitch: -6, level: 'arcade' },
  cassatt: {
    label: 'Alexander Johnston Cassatt', x: 325, z: -9, eye: 5.3, heading: 282, pitch: 14, level: 'arcade',
    // Step back across the flight to fit both ends of the tablet on a phone.
    narrow: { x: 327.5, z: -3, heading: 270, pitch: 13 },
  },
  waitingRoom: { label: 'General waiting room', x: 432, z: -96, eye: 5.3, heading: 92, pitch: 14, level: 'waitingRoom' },
  tickets: { label: 'Ticket windows', x: 388, z: -95, eye: 5.3, heading: 171, pitch: 8, level: 'waitingRoom' },
  parcels: { label: 'Parcel room', x: 375, z: 84, eye: 5.3, heading: 167, pitch: 5, level: 'waitingRoom' },
  telephones: { label: 'Telephones', x: 433, z: 89, eye: 5.3, heading: 8, pitch: 6, level: 'waitingRoom' },
  stairView: { label: 'Waiting room, toward the stair', x: 455, z: 0, eye: 5.3, heading: 180, pitch: 10, level: 'waitingRoom' },
  concourse: { label: 'Concourse', x: 646, z: -107.4, eye: 5.3, heading: 124, pitch: 17, level: 'concourse' },
  concourseNorth: { label: 'Concourse, toward 33rd Street', x: 600, z: -110, eye: 5.3, heading: 95, pitch: 16, level: 'concourse' },
  gate: { label: 'Gate to the trains', x: 561, z: 0, eye: 5.3, heading: 180, pitch: -29, level: 'concourse' },
  jamaica: { label: 'Jamaica gate', x: 570, z: 56, eye: 5.3, heading: 180, pitch: -18, level: 'concourse' },
  westBay: { label: 'Above the tracks', x: 649, z: 77, eye: 5.3, heading: 0, pitch: -38, level: 'concourse' },
  platform: { label: 'Platform', x: 470, z: 2, eye: 5.3, heading: 0, pitch: 2, level: 'platform' },
  movingStair: { label: 'Moving stair to the private street', x: 407.3, z: 278, eye: 5.3, heading: 90, pitch: 6, level: 'exitConcourse' },
  streetStairs: { label: 'Stairs to 33rd Street', x: 605, z: 166, eye: 5.3, heading: 90, pitch: 16, level: 'sidewalk' },
  locomotive: { label: "Electric locomotive", x: 817, z: -3, eye: 5.3, heading: 134, pitch: 0, level: "platform" },
};

export const DESTINATIONS = ['street', 'arcade', 'shoeshine', 'loggia', 'cassatt', 'waitingRoom', 'concourse', 'gate', 'platform', 'movingStair'];

// Zone (lighting) for a floor name.
export function zoneForFloor(name = '') {
  const n = name.toLowerCase();
  if (n.includes('avenue') || n.includes('sidewalk')) return 'street';
  // The cross streets of the city grid (city.js).
  if (n.startsWith('west ') && n.endsWith(' street')) return 'street';
  // The bridges cross the carriage drives under the attic floor, lit from the
  // street through the colonnades.
  if (n.includes('bridge')) return 'colonnade';
  // The carriage drives, under the attic floor, likewise.
  if (n.includes('carriage drive')) return 'colonnade';
  if (n.includes('colonnade') || n.includes('entrance')) return 'colonnade';
  if (n.includes('vestibule') || n.includes('arcade')) return 'arcade';
  if (n.includes('loggia') || n.includes('grand stair')) return 'loggia';
  if (n.includes('general waiting') || n.includes('passage')) return 'waitingRoom';
  if (n.includes("women's") || n.includes("men's")) return 'subRoom';
  if (n.includes('platform') && !n.includes('stair')) return 'platform';
  if (n.includes('stair')) return 'stairs';
  // The exit concourse lies under the main concourse's floor, lit like
  // the platforms.
  if (n.includes('exit concourse')) return 'platform';
  if (n.includes('concourse')) return 'concourse';
  // Standing on no floor at all (between steps) reads as the street; any
  // other unrecognized name is an omission and has no zone (a browser
  // check fails on it).
  return n === '' ? 'street' : null;
}

export function buildStation({ quality = 'medium', onProgress = () => {} } = {}) {
  const walk = new WalkWorld(4);
  const materials = makeMaterials(quality);
  const kit = new Kit(walk, materials);
  kit.quality = quality;
  kit.clocks = new Clocks();
  kit.indicators = new Indicators(TRACKS.count);
  const steps = [
    ['Seventh Avenue', () => buildStreet(kit)],
    ['The arcade', () => buildArcade(kit)],
    ['The waiting room', () => buildWaitingRoom(kit)],
    ['The concourse', () => buildConcourse(kit, quality)],
    ['The tracks', () => buildTracks(kit, quality)],
  ];
  for (const [label, fn] of steps) {
    onProgress(label);
    fn();
  }
  hangNotices(kit);
  const group = kit.build();
  group.add(kit.clocks.build());
  group.add(kit.indicators.build());
  const trackLevel = [];
  group.traverse((o) => { if (o.userData.level === 'tracks') trackLevel.push(o); });
  return { group, walk, materials, trackLevel, movingStair: kit.movingStair, trains: kit.trains, shine: kit.shine, clocks: kit.clocks, indicators: kit.indicators, lamps: kit.lamps || [], stats: { ...kit.stats, clocks: kit.clocks.dials.length } };
}

// Convert a viewpoint to model meters and camera angles.
export function viewpoint(name, aspect = 1) {
  const base = VIEWPOINTS[name];
  const v = aspect < 0.7 && base?.narrow ? { ...base, ...base.narrow } : base;
  if (!v) throw new Error(`unknown viewpoint ${name}`);
  const heading = (v.heading * Math.PI) / 180;
  // Heading 0 looks toward +x; the camera yaw convention looks toward -z at 0.
  const dx = Math.cos(heading), dz = Math.sin(heading);
  return {
    name,
    label: v.label,
    x: m(v.x),
    z: m(v.z),
    floorY: LEVEL[v.level],
    eye: m(v.eye),
    yaw: Math.atan2(-dx, -dz),
    pitch: (v.pitch * Math.PI) / 180,
  };
}
