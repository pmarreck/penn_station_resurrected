import { concourseLight } from './concourse-light.js';
// Physically based materials for the station. Colors, roughness and
// translucency are estimates grounded in the sources noted per entry; see
// docs/evidence.md E18 for the finishes.
import * as THREE from 'three';
import * as T from './textures.js';

function std(params, repeatMeters) {
  const m = new THREE.MeshStandardMaterial(params);
  m.userData.repeat = repeatMeters;
  return m;
}

export function makeMaterials(quality = 'medium', carving=null) {
  const size = quality === 'low' ? 256 : quality === 'high' ? 1024 : 512;
  const trav = T.travertine(size);
  const gran = T.granite(size);
  const floor = T.stoneFloor(size);
  const walk = T.sidewalk(size);
  const asph = T.asphalt(size);
  const vault = T.vaultLightFloor(size);
  const coff = T.coffers(size);
  const conc = T.concrete(Math.max(256, size / 2));
  const ball = T.ballast(Math.max(256, size / 2));
  const gDrum = T.graniteDrums(size);
  const tDrum = T.travertineDrums(size);
  const flute = T.flutes(size);
  const herring = T.herringbone(size);
  const under = T.vaultUnderside(256);
  const sash = T.sashGlass(Math.max(128, size / 2));

  const mats = {
    relief: std({ map:carving, bumpMap:carving, bumpScale:0.052, roughness:0.79 },1),
    // Roman travertine walls of the arcade and waiting room (R1 p. 13-14).
    travertine: std({ map: trav.map, normalMap: trav.normalMap, roughness: 0.82, color: 0xffffff }, 1.22),
    travertineDark: std({ map: trav.map, normalMap: trav.normalMap, roughness: 0.85, color: 0xd8cdb8 }, 1.22),
    // Floors: travertine/marble slabs, slightly polished by feet (R1 p. 14).
    stoneFloor: std({ map: floor.map, normalMap: floor.normalMap, roughness: 0.44, color: 0xffffff }, 2.44),
    // Milford pink granite exterior and concourse walls (R1 p. 19).
    granite: std({ map: gran.map, normalMap: gran.normalMap, roughness: 0.7, color: 0xffffff }, 1.52),
    // The same granite deep inside a porch, where the ceiling hides most of
    // the sky: a stand-in for the occlusion the renderer does not compute
    // (2016814960 shows the colonnade's back wall in deep shade).
    graniteShade: std({ map: gran.map, normalMap: gran.normalMap, roughness: 0.7, color: 0x736f69 }, 1.52),
    graniteColumn: std({ map: gDrum.map, normalMap: gDrum.normalMap, roughness: 0.7, color: 0xffffff }, 1.22),
    travertineColumn: std({ map: tDrum.map, normalMap: tDrum.normalMap, roughness: 0.8, color: 0xffffff }, 1.02),
    // Fluted shafts use the lathe's own wrap-around UVs (see shapes.lathe).
    travertineFluted: std({ map: flute.map, normalMap: flute.normalMap, roughness: 0.8, color: 0xffffff }, 1),
    // Waiting-room vault: plaster coffers in travertine color (Gibbs p. 255).
    coffers: std({ map: coff.map, normalMap: coff.normalMap, roughness: 0.9, color: 0xffffff }, 3.05),
    plaster: std({ color: 0xe4d6b8, roughness: 0.92 }, 2),
    guastavino: std({ side: THREE.DoubleSide, map: herring.map, normalMap: herring.normalMap, roughness: 0.85, color: 0xffffff }, 1.2),
    vaultUnderside: std({ map: under.map, emissiveMap: under.emissiveMap, emissive: 0xffffff, emissiveIntensity: 1, roughness: 0.7, color: 0xffffff }, 1.6),
    // Concourse floor of vault lights in concrete (F2, F3; F&O'B p. 199).
    vaultFloor: std({ map: vault.map, normalMap: vault.normalMap, roughness: 0.6, color: 0xffffff }, 1.6),
    concrete: std({ map: conc.map, normalMap: conc.normalMap, roughness: 0.9, color: 0xffffff }, 2),
    platform: std({ map: conc.map, normalMap: conc.normalMap, roughness: 0.8, color: 0xb4b4b0 }, 2),
    ballast: std({ map: ball.map, normalMap: ball.normalMap, roughness: 1, color: 0xffffff }, 0.8),
    railSteel: std({ color: 0x8a8580, metalness: 0.85, roughness: 0.35 }, 1),
    sleeper: std({ color: 0x3b3128, roughness: 0.95 }, 1),
    sidewalk: std({ map: walk.map, normalMap: walk.normalMap, roughness: 0.85, color: 0xffffff }, 3.0),
    asphalt: std({ map: asph.map, normalMap: asph.normalMap, roughness: 0.92, color: 0xffffff }, 4),
    // Structural steel, painted. Photographs show a dark finish; the color
    // is an estimate (E07).
    iron: std({ color: 0x465055, metalness: 0.32, roughness: 0.34 }, 1),
    ironLight: std({ color: 0x69716f, metalness: 0.36, roughness: 0.31 }, 1),
    // Wire glass skylights: diffusing, faintly green (F&O'B "skylight"; wire
    // glass per the contractors' list in HABS).
    roofGlass: new THREE.MeshStandardMaterial({
      map: sash.map, emissiveMap: sash.emissiveMap, alphaMap: sash.alphaMap,
      color: 0x879eac, roughness: 0.48, metalness: 0, transparent: true, opacity: 0.99,
      side: THREE.DoubleSide, depthWrite: false, emissive: 0x000000,
    }),
    windowGlass: new THREE.MeshStandardMaterial({
      color: 0xe8ece8, roughness: 0.4, metalness: 0, transparent: true, opacity: 0.82,
      side: THREE.DoubleSide, depthWrite: false,
    }),
    // Clear plate glass between lit rooms: mostly reflection from the brighter
    // side, so the room beyond shows dimmed, as the concourse windows do in F3.
    interiorGlass: new THREE.MeshStandardMaterial({
      color: 0x73868a, roughness: 0.19, metalness: 0.25, transparent: true, opacity: 0.43,
      side: THREE.DoubleSide, depthWrite: false,
    }),
    bronze: std({ color: 0x5a4630, metalness: 0.9, roughness: 0.4 }, 1),
    brass: std({ color: 0xb08d4a, metalness: 0.9, roughness: 0.3 }, 1),
    wood: std({ color: 0x4a3020, roughness: 0.6 }, 1),
    darkWood: std({ color: 0x2a1c14, roughness: 0.65 }, 1),
    // Painted steel sheathing in the roof valleys and along the groins (F2).
    sheathing: std({ color: 0xa0a9ab, roughness: 0.75, metalness: 0.15, side: THREE.DoubleSide }, 3),
    // Pennsylvania Railroad Tuscan red for cars and locomotives (E23).
    tuscan: std({ color: 0x5b2419, roughness: 0.55, metalness: 0.1 }, 1),
    carRoof: std({ color: 0x2c2826, roughness: 0.8 }, 1),
    // Exterior windows with a dim interior behind: dark, faintly reflective.
    facadeGlass: std({ color: 0x1c1f22, roughness: 0.12, metalness: 0.6 }, 1),
    shopGlass: new THREE.MeshStandardMaterial({ color: 0x9fb0b0, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.17, depthWrite: false }),
    // Lit rooms seen through glass: shops, restaurants, offices (2016815387
    // shows the arcade shops bright behind their windows).
    shopInterior: std({ color: 0xcbb894, roughness: 0.9, emissive: 0x6a4a28, emissiveIntensity: 0.3 }, 1),
    brick: std({ color: 0x7a4a3a, roughness: 0.95 }, 1),
    // The fronts around the station: one tile is a story (13 ft) and two window
    // bays, laid in world units (city.js).
    cityBrick: std({ map: T.cityFront(256, [122, 74, 58]), roughness: 0.95 }, 3.96),
    cityStone: std({ map: T.cityFront(256, [196, 184, 160]), roughness: 0.9 }, 3.96),
    tunnelDark: std({ color: 0x0b0a09, roughness: 1 }, 1),
    lampGlobe: new THREE.MeshStandardMaterial({ color: 0xfff2d8, emissive: 0xffd9a0, emissiveIntensity: 0, roughness: 0.4 }),
    clockFace: std({ color: 0xf2ecdd, roughness: 0.6 }, 1),
    signBoard: std({ color: 0x1d1b18, roughness: 0.7 }, 1),
    sky: new THREE.MeshBasicMaterial({ color: 0x000000 }),
  };
  // Thin sheets have only one surface. Draw both windings in one pass.
  for (const sheet of [mats.roofGlass, mats.windowGlass, mats.interiorGlass]) sheet.forceSinglePass = true;
  mats.roofGlass.userData.repeat = 0.6;
  mats.windowGlass.userData.repeat = 1;
  mats.interiorGlass.userData.repeat = 1;
  mats.shopGlass.userData.repeat = 1;
  mats.lampGlobe.userData.repeat = 1;
  mats.sky.userData.repeat = 1;
  concourseLight(mats, new THREE.Vector3());
  return mats;
}
