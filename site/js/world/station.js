import { indirect } from './indirect.js';
import { roofscape } from './roofscape.js';
import { publicClocks } from './public-clocks.js';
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
import { m, LEVEL, TRACKS, WEST_OPENING, BUILDING, STREET_STAIRS, CONCOURSE } from './plan.js';

// Viewpoints in plan feet; heading is the direction looked toward (degrees,
// 0 = toward Eighth Avenue/west, 90 = uptown/north), pitch in degrees.
export const VIEWPOINTS = {
  street: { label: 'Seventh Avenue', x: -108, z: -250, eye: 5.3, heading: 49, pitch: 5, level: 'sidewalk' },
  organ: { label: 'Organ grinder · 9 AM to 9 PM', x:-32.5,z:94,eye:5.1,heading:23,pitch:-13,fov:49,level:'sidewalk' },
  entrance: { label: 'Main entrance', x: 6, z: 0, eye: 5.3, heading: 0, pitch: 4, level: 'arcade' },
  traveler: { label: 'Arcade traveler', x: 148, z: -11, eye: 5.3, heading: -26.565, pitch: -13.6, fov: 43, level: 'arcade' },
  arcade: { label: 'Arcade', x: 75, z: 0, eye: 5.3, heading: 0, pitch: 6, level: 'arcade' },
  shoeshine: { label: "Shoe shine", x: 87, z: -8, eye: 5.3, heading: 270, pitch: -8, level: "arcade" },
  clockHall: { label:'Under the concourse clocks', fov:80, x:605.16, z:-158.6, eye:5.3, heading:90, pitch:15, level:'arcade' },
  counter: { label:'Concourse from the southeast', fov:54, x:568, z:-135, eye:5.3, heading:70, pitch:15, level:'concourse' },
  souvenirs: { label:'Souvenirs and novelties', x:595, z:33, eye:5.3, heading:72, pitch:12, level:'concourse' },
  stairRide: { label:'Foot of the grand stair', x:388, z:-2.3, eye:5.3, heading:180, pitch:19, level:'waitingRoom' },
  incoming: { label:'Incoming trains', x:605.16, z:-137, eye:5.3, heading:90, pitch:-16, level:'concourse' },
  capitals: { label:'Corinthian columns', fov:56, x:415, z:146, eye:5.3, heading:249, pitch:13, level:'sidewalk' },
  descent: { label:'Beside Cassatt', fov:65, x:324, z:-5, eye:5.3, heading:337, pitch:2, level:'arcade' },
  crossRail: { label:'West bay ironwork', x:707, z:134.9, eye:5.3, heading:230, pitch:-10, level:'concourse' },
  loggia: { label: 'Head of the grand stairway', x: 320, z: 0, eye: 5.3, heading: 0, pitch: -6, level: 'arcade' },
  cassatt: {
    label: 'Alexander Johnston Cassatt', x: 333, z: -9, eye: 5.3, heading: 282, pitch: 14, level: 'arcade',
    // Step back across the flight to fit both ends of the tablet on a phone.
    narrow: { x: 335.5, z: -5.65, heading: 270, pitch: 9 },
  },
  waitingRoom: { label: 'General waiting room', x: 432, z: -96, eye: 5.3, heading: 92, pitch: 14, level: 'waitingRoom' },
  tickets: { label: 'Ticket windows', x: 388, z: -95, eye: 5.3, heading: 171, pitch: 8, level: 'waitingRoom' },
  parcels: { label: 'Parcel room', x: 375, z: 84, eye: 5.3, heading: 167, pitch: 5, level: 'waitingRoom' },
  telephones: { label: 'Telephones', x: 433, z: 89, eye: 5.3, heading: 8, pitch: 6, level: 'waitingRoom' },
  stairView: { label: 'Waiting room, toward the stair', fov:51, x: 455, z: 0, eye: 5.3, heading: 180, pitch: 10, level: 'waitingRoom' },
  concourse: { label: 'Concourse', x: 646, z: -107.4, eye: 5.3, heading: 124, pitch: 17, level: 'concourse' },
  concourseNorth: { label: 'Concourse, toward 33rd Street', x: 600, z: -110, eye: 5.3, heading: 95, pitch: 16, level: 'concourse' },
  gate: { label: 'Gate to the trains', x: 561, z: 0, eye: 5.3, heading: 180, pitch: -29, level: 'concourse' },
  jamaica: { label: 'Jamaica gate', x: 570, z: 56, eye: 5.3, heading: 180, pitch: -18, level: 'concourse' },
  westBay: { label: 'Above the tracks', x: 649, z: 77, eye: 5.3, heading: 0, pitch: -38, level: 'concourse' },
  platform: { label: 'Platform 6 · East tunnel', x: 342, z: 12.25, eye: 5.3, heading: 164, pitch: -2, fov:54, level: 'platform' },
  elevator: { label:'Elevator to platform 6', x:604.75, z:-15, eye:5.3, heading:90, pitch:-6, level:'exitConcourse' },
  movingStair: { label: 'Moving stair to the private street', x: 407.3, z: 278, eye: 5.3, heading: 90, pitch: 6, level: 'exitConcourse' },
  streetStairs: { label: 'Stairs to 33rd Street', x: 605, z: 166, eye: 5.3, heading: 90, pitch: 16, level: 'sidewalk' },
  locomotive: { label: "Electric locomotive", fov:50, x: 823, z: 8, eye: 5.3, heading: 155, pitch: 4, level: "platform" },
};

export const DESTINATIONS = ['street', 'organ', 'arcade', 'traveler', 'shoeshine', 'loggia', 'cassatt', 'waitingRoom', 'concourse', 'clockHall', 'incoming', 'counter', 'crossRail', 'gate', 'platform', 'locomotive', 'elevator', 'movingStair', 'capitals', 'descent', 'stairRide'];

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

export function buildStation({ assets = {}, late = false, quality = 'medium', onProgress = () => {} } = {}) {
  const walk = new WalkWorld(4);
  const materials = makeMaterials(quality,assets.carving);
  const kit = new Kit(walk, materials);
  kit.costumes = assets.map;
  kit.quality = quality;
  kit.late = late;
  kit.clocks = new Clocks();
  kit.indicators = new Indicators(TRACKS.count);
  const steps = [
    ['Seventh Avenue', () => { kit.section='street'; buildStreet(kit); roofscape(kit); }],
    ['The arcade', () => buildArcade(kit)],
    ['The waiting room', () => buildWaitingRoom(kit)],
    ['The concourse', () => { kit.section='halls'; buildConcourse(kit, quality); }],
    ['The tracks', () => {
      kit.section=null;
      publicClocks(kit);
      kit.section='tracks';
      buildTracks(kit, quality);
      kit.section=null;
    }],
  ];
  for (const [label, fn] of steps) {
    onProgress(label);
    fn();
  }
  hangNotices(kit);
  const group = kit.build();
  indirect(group,materials,quality);
  group.add(kit.clocks.build());
  group.add(kit.indicators.build());
  const ranges=group.children.filter(o=>o.geometry?.userData.range);
  const trackLevel = [];
  // Exterior column orders and shop-window stock cannot be seen from
  // under the platforms or the interior of the glass train shed.
  const approach = group.children.filter(o => ["graniteColumn","arcade goods","1962 curb"].includes(o.name));
  const highSteel = group.children.filter(o => ["concourse steel","roof grid"].includes(o.name));
  group.traverse((o) => { if (o.userData.level === 'tracks') trackLevel.push(o); });
  return { lifts:kit.lifts, staff:kit.staff, showFronts:kit.showFronts, ranges, readers: kit.readers, group, walk, materials, trackLevel, approach, highSteel, escalators:kit.escalators, updateBulbs: kit.updateBulbs, movingStair: kit.movingStair, trains: kit.trains, shine: kit.shine, clocks: kit.clocks, indicators: kit.indicators, lamps: kit.lamps || [], stats: { ...kit.stats, clocks: kit.clocks.dials.length } };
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
    fov: aspect < 0.7 ? 70 : v.fov ?? 70,
    label: v.label,
    x: m(v.x),
    z: m(v.z),
    floorY: LEVEL[v.level],
    eye: m(v.eye),
    yaw: Math.atan2(-dx, -dz),
    pitch: (v.pitch * Math.PI) / 180,
  };
}

// Skip heavy batches only behind masonry. Both rows of gates and the
// cross-rail views need tracks visible from the floor above.
export function visibleLevels(station,camera) {
  const eye=camera.position;
  const below = eye.y < LEVEL.concourse - 1;
  const tracks = below || (eye.x > 155 && eye.x < 178) ||
    (eye.x > m(WEST_OPENING.x0-55) && eye.x < m(WEST_OPENING.x1+10));
  // The enclosed stair passes through the end block. The cross-street
  // shops are visible through its mouth, the Seventh Avenue portico
  // and arcade merchandise remain behind solid walls.
  const vestibule=Math.abs(eye.x-m(STREET_STAIRS.axis))<m(STREET_STAIRS.half) &&
    Math.abs(eye.z)>=m(CONCOURSE.endZ) && Math.abs(eye.z)<m(BUILDING.halfWidth) && eye.y<m(14);
  const indoors = below || vestibule || (eye.x > m(340) && eye.x < m(725) && Math.abs(eye.z) < m(161));
  const hideStreet = below || (indoors && eye.x>m(490) && eye.y<m(34));
  const hideTracks = !below && eye.x<m(490);
  // Keep the city and the exterior roofs. Only the sunken train shed
  // behind the arcade and waiting room drops out from Seventh Avenue.
  const hideShed = hideTracks && eye.x<m(120) && eye.y<m(14) && Math.abs(eye.z)<m(330);
  // The high Corinthian order is behind the passage lintel from
  // platform level and from the outer bays of the train shed.
  const hideColumns = below || (hideStreet && eye.x>m(580) && Math.abs(eye.z)>m(100));
  const mask = Number(hideStreet)+2*Number(hideTracks)+4*Number(hideShed)+8*Number(hideColumns);
  if(station.mask!==mask) {
    for(const mesh of station.ranges) {
      const g=mesh.geometry;
      const {streetEnd,shedStart,columnsEnd,tracksStart}=g.userData.range;
      const start=hideColumns ? columnsEnd : hideStreet ? streetEnd : 0;
      const count=(hideShed ? shedStart : hideTracks ? tracksStart : g.index.count)-start;
      g.setDrawRange(start,count);
      mesh.visible=count>0;
    }
    station.mask=mask;
  }
  for (const o of station.trackLevel) o.visible = tracks;
  for (const o of station.approach) o.visible = !indoors;
  station.showFronts(camera,below);
  for (const o of station.highSteel) o.visible = eye.x > m(340) || eye.y > m(55);
  return tracks;
}

export function updateAttendants(station,player,seconds,people,still) {
  station.staff(player,seconds,people);
  station.shine.occupants.visible=people;
  if(station.readers) station.readers.visible=people;
  station.shine.brush.rotation.y=still?0:.24*Math.sin(seconds*21);
}

export function ride(station,player,dt) {
  const rise = station.movingStair.advance(dt);
  const belt = station.escalators?.advance(dt);
  const dx = belt && player.floorName.startsWith('grand stair escalator')
    ? (player.floorName.endsWith('up') ? -belt : belt) : 0;
  const dz = player.floorName.startsWith('moving stair') ? rise : 0;
  if (dx || dz) {
    const next = station.walk.move(player,dx,dz);
    player.x=next.x; player.y=next.y; player.z=next.z;
  }
}
