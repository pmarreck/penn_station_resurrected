// Sky, sun, daylight and lamplight. The sun follows the real instant over
// Seventh Avenue; interiors are lit by sky light scaled for how enclosed each
// space is, sunlight through openings and glass (shadowed by walls, vaults
// and the roof steel), and lamps that come on at dusk (E08).
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { solarPosition, directionToModel } from '../core/sun.js';
import { LEVEL } from './plan.js';
import { cloudBanks } from './clouds.js';

// Fade to zero at the distance of the first fixture outside the light
// budget. At a swap both contenders are dark, even on a direct URL load.
export function lampField(lamps, viewer, count) {
  const above = THREE.MathUtils.smoothstep(viewer.y, LEVEL.concourse - 3, LEVEL.concourse + 1);
  const ranked = lamps.map(l => ({
    l, d: Math.hypot(l.x - viewer.x, l.y - viewer.y, l.z - viewer.z) - (l.radius ?? 0)
      + 24 * (l.platform ? above : 1 - above),
  })).sort((a,b) => a.d - b.d);
  const edge = ranked[count]?.d ?? Infinity;
  return ranked.slice(0, count).map(({l,d}) => ({
    l, weight: THREE.MathUtils.smoothstep(edge - d, 0, 4),
  }));
}

// How much open sky each kind of space sees, and the eye's adaptation there.
// Estimates tuned against the archival photographs (E24).
// Per zone: sky = share of skylight reaching the visitor; exposure = how far
// the eye opens, calibrated so the matched views of F2, F3 and F1 reach
// about 48 to 52 percent mean brightness, a little under the prints (51 and
// 72); sun = share of direct sun (the concourse's wire glass scatters most
// of it, and F2 and F3 show few hard shadows); fill = the diffuse light
// that scattering adds; night = the exposure when only lamps light the place,
// set so lamplit interiors read at about 30 to 35 percent (E24, E29). lamps =
// lamps burning by day: the platforms, under the concourse, were lamplit
// at all hours.
export const ZONES = {
  street: { sky: 1.0, exposure: 1.0, night: 2.2, sun: 1, fill: 1 },
  colonnade: { sky: 0.7, exposure: 1.3, night: 2.4, sun: 1, fill: 1 },
  arcade: { sky: 0.32, exposure: 3.8, night: 3.4, sun: 1, fill: 1 },
  loggia: { sky: 0.36, exposure: 3.8, night: 3.4, sun: 1, fill: 1 },
  waitingRoom: { sky: 0.42, exposure: 6.2, night: 3.4, sun: 1, fill: 1.15 },
  subRoom: { sky: 0.3, exposure: 4.0, night: 3.4, sun: 1, fill: 1 },
  concourse: { sky: 0.75, exposure: 3.2, night: 4.3, sun: 0.32, fill: 1.65 },
  stairs: { sky: 0.3, exposure: 4.0, night: 4.3, sun: 1, fill: 1, lamps: 0.6 },
  platform: { sky: 0.14, exposure: 5.0, night: 9.5, sun: 1, fill: 1, lamps: 1 },
};

export function twilightFactor(elevation) {
  // 0 at night (sun 8 degrees below the horizon), 1 in full day (sun 12
  // degrees up), smooth in between.
  const t = Math.min(1, Math.max(0, (elevation + 8) / 20));
  return t * t * (3 - 2 * t);
}

// Keep the shader program stable as a lamp fades out. Three still evaluates
// the full physical lighting model for a black light unless we guard it.
// The first check is uniform across the draw (all lamps are off by day in
// the public rooms). The second skips fragments beyond a lamp's range.
function localLightChunk() {
  const source = THREE.ShaderChunk.lights_fragment_begin;
  const start = source.indexOf('getPointLightInfo(');
  const direct = source.indexOf('RE_Direct(',start);
  const end = source.indexOf(';',direct);
  if (start < 0 || direct < 0 || end < 0 || end > source.indexOf('#pragma unroll_loop_end',start)) {
    throw Error('Unexpected Three.js point light loop');
  }
  return source.slice(0,start) + 'if (pointLight.color != vec3(0.)) {\n' +
    source.slice(start,direct) + 'if (directLight.visible) ' +
    source.slice(direct,end+1) + '\n}' + source.slice(end+1);
}
const localLights = localLightChunk();

// Three's physical materials sample the filtered environment for both
// diffuse and specular light. Mix the two cubes at the same direction and
// roughness while crossing a threshold. Preserve custom glass and floor code.
function blendReflections(material, room, weight) {
  const chunk = THREE.ShaderChunk.envmap_physical_pars_fragment;
  const mixed = chunk.replaceAll('textureLod( envMap,', 'stationLight(');
  if (mixed === chunk) throw new Error('No physical environment samplers found');
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + '-station-light';
  material.onBeforeCompile = function(shader, renderer) {
    before.call(this, shader, renderer);
    shader.uniforms.stationRoom = room;
    shader.uniforms.skyShare = weight;
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_begin>', localLights);
    shader.fragmentShader = shader.fragmentShader.replace('#include <envmap_physical_pars_fragment>', [
      '#ifdef ENVMAP_TYPE_PMREM',
      'uniform samplerCube stationRoom;',
      'uniform float skyShare;',
      'vec4 stationLight(vec3 direction, float lod) {',
      '  if (skyShare == 1.) return textureLod(envMap, direction, lod);',
      '  vec4 bounce = textureLod(stationRoom, direction, lod);',
      '  if (skyShare == 0.) return bounce;',
      '  return mix(bounce, textureLod(envMap, direction, lod), skyShare);',
      '}',
      '#endif', mixed,
    ].join('\n'));
  };
}

export class Atmosphere {
  constructor(scene, renderer, { quality = 'medium' } = {}) {
    this.scene = scene;
    this.renderer = renderer;
    this.quality = quality;
    this.sky = new Sky();
    this.sky.scale.setScalar(4000);
    this.sky.material.uniforms.turbidity.value = 4.5;
    this.sky.material.uniforms.rayleigh.value = 1.4;
    this.sky.material.uniforms.mieCoefficient.value = 0.006;
    this.sky.material.uniforms.mieDirectionalG.value = 0.85;
    scene.add(this.sky);

    this.sun = new THREE.DirectionalLight(0xfff1e0, 3);
    // The low quality, for phones and touch screens, casts no sun shadows: the
    // shadow pass draws every shadow-casting mesh again, nearly doubling the
    // triangles drawn in daylight.
    this.sun.castShadow = quality !== 'low';
    const size = quality === 'high' ? 4096 : quality === 'low' ? 1024 : 2048;
    this.sun.shadow.mapSize.set(size, size);
    this.shadowHalf = quality === 'low' ? 45 : 70;
    const cam = this.sun.shadow.camera;
    cam.left = -this.shadowHalf; cam.right = this.shadowHalf;
    cam.top = this.shadowHalf; cam.bottom = -this.shadowHalf;
    cam.near = 1; cam.far = 600;
    this.sun.shadow.bias = -0.00009;
    this.sun.shadow.normalBias = 0.028;
    scene.add(this.sun);
    scene.add(this.sun.target);

    this.hemi = new THREE.HemisphereLight(0xbfd4ee, 0x7a6a55, 1.0);
    scene.add(this.hemi);
    this.lampFill = new THREE.HemisphereLight(0xffd7a0, 0x3a2c1c, 0);
    scene.add(this.lampFill);

    this.lampLights = [];
    const pool = quality === 'low' ? 4 : 8;
    for (let i = 0; i < pool; i++) {
      const l = new THREE.PointLight(0xffd29a, 0, 30, 1.6);
      scene.add(l);
      this.lampLights.push(l);
    }
    this.lamps = [];
    this.zone = ZONES.street;
    this.zoneBlend = { sky: 1, exposure: 1, night: 2.2, sun: 1, fill: 1, lamps: 0 };
    this.trim = 1;   // exposure trim for calibration against photographs
    this.dayFactor = 1;
    this.sunDir = new THREE.Vector3(0, 1, 0);
    this.fog = new THREE.FogExp2(0xb8b2a6, 0.0016);
    scene.fog = this.fog;
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.envScene = new THREE.Scene();
    this.envSky = new Sky();
    cloudBanks(this.sky, this.envSky, quality);
    this.envSky.scale.setScalar(100);
    this.envScene.add(this.envSky);
    this.lastEnvKey = '';
    // Interiors reflect a neutral, warm room rather than the blue sky.
    const room = new RoomEnvironment();
    this.room = { value: this.pmrem.fromScene(room, 0.04).texture };
    this.skyShare = { value: 1 };
    this.skyMix = 1;
    room.dispose();
    this.weather = 'clear';
  }

  prepareMaterials() {
    const materials = new Set();
    this.scene.traverse(o => {
      for (const m of [o.material].flat()) if (m?.isMeshStandardMaterial && !m.envMap) materials.add(m);
    });
    for (const m of materials) blendReflections(m, this.room, this.skyShare);
  }

  setLamps(lamps) {
    this.lamps = lamps;
  }

  setWeather(kind) {
    this.weather = kind;
  }

  // `snap` skips the eye's adaptation, after a jump to another place.
  update(instant, viewer, zoneName, dt, materials, snap = false) {
    const sp = solarPosition(instant);
    const d = directionToModel(sp.azimuth, sp.elevation);
    this.sunDir.set(d.x, d.y, d.z).normalize();
    const day = twilightFactor(sp.elevation);
    this.dayFactor = day;
    const overcast = this.weather === 'clear' ? 0 : this.weather === 'overcast' ? 0.75 : 0.85;

    for (const s of [this.sky, this.envSky]) {
      const u = s.material.uniforms;
      u.sunPosition.value.copy(this.sunDir).multiplyScalar(100);
      u.showSunDisc.value = Number(this.weather === "clear");
      u.turbidity.value = 4.5 + overcast * 12;
      u.rayleigh.value = 1.4 + overcast * 1.5;
      if (u.cloudCoverage) {
        u.cloudCoverage.value = 0.18 + overcast * 0.8;
        u.cloudDensity.value = 0.35 + overcast * 0.6;
        u.time.value = (instant.getTime() / 1000 % 1800) / 1800;
      }
    }
    // Sunlight: warm and weak near the horizon, cut by cloud.
    const sunUp = Math.max(0, Math.min(1, (sp.elevation + 1) / 8));
    const warm = Math.max(0, Math.min(1, sp.elevation / 25));
    this.sun.color.setRGB(1, 0.72 + 0.26 * warm, 0.5 + 0.42 * warm);
    this.sunBase = 3.2 * sunUp * (1 - overcast * 0.92);
    // Follow the visitor so shadows stay sharp nearby.
    this.sun.target.position.copy(viewer);
    this.sun.position.copy(viewer).addScaledVector(this.sunDir, 300);

    // Adapt between spaces over a second or so, as eyes do.
    const z = ZONES[zoneName] || ZONES.street;
    const k = snap ? 1 : 1 - Math.exp(-dt / 0.9);
    this.zoneBlend.sky += (z.sky - this.zoneBlend.sky) * k;
    this.zoneBlend.exposure += (z.exposure - this.zoneBlend.exposure) * k;
    this.zoneBlend.sun += (z.sun - this.zoneBlend.sun) * k;
    this.zoneBlend.fill += (z.fill - this.zoneBlend.fill) * k;
    this.zoneBlend.night += (z.night - this.zoneBlend.night) * k;
    this.zoneBlend.lamps += ((z.lamps ?? 0) - this.zoneBlend.lamps) * k;
    this.sun.intensity = this.sunBase * this.zoneBlend.sun;
    this.sun.visible = this.sun.intensity > 0.01;

    const skyLight = 0.02 + 1.05 * day * (1 - overcast * 0.35);
    this.hemi.intensity = skyLight * this.zoneBlend.sky * 1.15 * this.zoneBlend.fill;
    // Outdoors the fill is blue sky; indoors it is light bounced off warm
    // travertine and granite.
    const w = Math.max(0, Math.min(1, (this.zoneBlend.sky - 0.3) / 0.7));
    this.hemi.color.setRGB(0.98 - 0.26 * w + 0.1 * overcast * w, 0.93 - 0.13 * w, 0.84 + 0.08 * w);
    this.hemi.groundColor.setRGB(0.55, 0.47, 0.37);
    const night = 1 - day;
    const lampsOn = night > 0.35 || overcast > 0.8 && day < 0.6 || this.zoneBlend.lamps > 0.3;
    const lampLevel = Math.max(this.zoneBlend.lamps, Math.min(1, Math.max(0, (night - 0.2) / 0.5)));
    this.lampFill.intensity = lampLevel * (0.34 + 0.58 * (1 - this.zoneBlend.sky));

    // Exposure: the eye adapts to daylight in each place by day and to its
    // lamps by night.
    const adapt = this.zoneBlend.exposure + (this.zoneBlend.night - this.zoneBlend.exposure) * night;
    // Eyes open up under cloud, as they do at night.
    const cloudBoost = 1 + overcast * 0.9 * day;
    this.renderer.toneMappingExposure = 0.22 * adapt * cloudBoost * this.trim;

    // Glass glows with the sky behind it; lamps glow when lit.
    if (materials) {
      const glow = 0.12 + 3.2 * day * (1 - overcast * 0.35);
      const light = materials.roofGlass.userData.light;
      light.daylight.value = day;
      light.directSky.value = 1 - overcast;
      light.lightDirection.value.copy(this.sunDir);
      light.rain.value = Number(this.weather === 'rain');
      light.snow.value = Number(this.weather === 'snow');
      light.runoff.value = instant.getTime() / 1000 % 3600;
      const blue = 4 * day * night;
      const skyGlow = 0.02 + (1.55 * day + 0.16 * blue) * (1 - 0.55 * overcast);
      materials.roofGlass.emissive.setRGB(
        skyGlow * (1.03 - 0.58 * blue), skyGlow * (1.06 - 0.26 * blue), skyGlow * (1.1 + 0.32 * blue));
      materials.windowGlass.emissive.setRGB(0.85 * glow, 0.88 * glow, 0.9 * glow);
      // Daylight through the concourse floor's lenses, seen from below.
      materials.vaultUnderside.emissiveIntensity = 0.04 + 0.25 * glow;
      materials.lampGlobe.emissiveIntensity = 0.05 + 6.0 * lampLevel;
      materials.shopInterior.emissiveIntensity = 0.4 + lampLevel * 1.8;
    }
    // Nearest lamps get real lights.
    if (lampLevel > 0 && this.lamps.length) {
      const sorted = lampField(this.lamps, viewer, this.lampLights.length);
      this.lampLights.forEach((light, i) => {
        const s = sorted[i];
        if (!s) { light.intensity = 0; return; }
        light.position.set(s.l.x, s.l.y, s.l.z);
        light.intensity = (s.l.dim ? 25 : s.l.street ? 90 : 60) * lampLevel * s.weight;
        light.distance = s.l.dim ? 18 : s.l.street ? 40 : 32;
      });
    } else {
      for (const l of this.lampLights) l.intensity = 0;
    }

    // Haze: a little in the big rooms, more outside in bad weather.
    const fogColor = new THREE.Color().setRGB(0.55 + 0.25 * day, 0.53 + 0.24 * day, 0.5 + 0.22 * day);
    fogColor.lerp(new THREE.Color(0.025, 0.05, 0.105), night);
    this.fog.color.copy(fogColor);
    this.fog.density = 0.0017 + 0.0027*w*w*w*day + 0.009 * this.zoneBlend.sky * (this.zoneBlend.fill - 1) * day + overcast * 0.0025 + (this.weather === 'snow' || this.weather === 'rain' ? 0.003 : 0);

    // Re-render the environment map when the sky changes appreciably.
    const key = `${Math.round(sp.elevation)}|${Math.round(sp.azimuth / 5)}|${this.weather}`;
    if (key !== this.lastEnvKey) {
      this.lastEnvKey = key;
      if (this.envRT) this.envRT.dispose();
      this.envRT = this.pmrem.fromScene(this.envScene, 0, 0.1, 200);
    }
    const outside = zoneName === 'street' ? 1 : zoneName === 'colonnade' ? 0.09 : 0;
    this.skyMix += (outside - this.skyMix) * k;
    if (Math.abs(this.skyMix - outside) < 0.0001) this.skyMix = outside;
    this.skyShare.value = this.skyMix;
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = (0.06 + 0.35 * day * (1 - overcast * 0.4)) * (0.3 + 0.7 * this.zoneBlend.sky) + lampLevel * 0.08;
    return { sun: sp, day, lampsOn };
  }
}
