// Sky, sun, daylight and lamplight. The sun follows the real instant over
// Seventh Avenue; interiors are lit by sky light scaled for how enclosed each
// space is, sunlight through openings and glass (shadowed by walls, vaults
// and the roof steel), and lamps that come on at dusk (E08).
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { solarPosition, directionToModel } from '../core/sun.js';

// How much open sky each kind of space sees, and the eye's adaptation there.
// Estimates tuned against the archival photographs (E24).
export const ZONES = {
  street: { sky: 1.0, exposure: 1.0 },
  colonnade: { sky: 0.7, exposure: 1.1 },
  arcade: { sky: 0.32, exposure: 1.9 },
  loggia: { sky: 0.36, exposure: 1.8 },
  waitingRoom: { sky: 0.42, exposure: 1.75 },
  subRoom: { sky: 0.3, exposure: 2.0 },
  concourse: { sky: 0.75, exposure: 1.25 },
  stairs: { sky: 0.3, exposure: 2.0 },
  platform: { sky: 0.14, exposure: 2.6 },
};

export function twilightFactor(elevation) {
  // 0 at night (sun 8 degrees below the horizon), 1 in full day (sun 12
  // degrees up), smooth in between.
  const t = Math.min(1, Math.max(0, (elevation + 8) / 20));
  return t * t * (3 - 2 * t);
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
    this.sun.castShadow = true;
    const size = quality === 'high' ? 4096 : quality === 'low' ? 1024 : 2048;
    this.sun.shadow.mapSize.set(size, size);
    this.shadowHalf = quality === 'low' ? 45 : 70;
    const cam = this.sun.shadow.camera;
    cam.left = -this.shadowHalf; cam.right = this.shadowHalf;
    cam.top = this.shadowHalf; cam.bottom = -this.shadowHalf;
    cam.near = 1; cam.far = 600;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.04;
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
    this.zoneBlend = { sky: 1, exposure: 1 };
    this.dayFactor = 1;
    this.sunDir = new THREE.Vector3(0, 1, 0);
    this.fog = new THREE.FogExp2(0xb8b2a6, 0.0016);
    scene.fog = this.fog;
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.envScene = new THREE.Scene();
    this.envSky = new Sky();
    this.envSky.scale.setScalar(100);
    this.envScene.add(this.envSky);
    this.lastEnvKey = '';
    // Interiors reflect a neutral, warm room rather than the blue sky.
    const room = new RoomEnvironment();
    this.roomEnv = this.pmrem.fromScene(room, 0.04).texture;
    this.weather = 'clear';
  }

  setLamps(lamps) {
    this.lamps = lamps;
  }

  setWeather(kind) {
    this.weather = kind;
  }

  update(instant, viewer, zoneName, dt, materials) {
    const sp = solarPosition(instant);
    const d = directionToModel(sp.azimuth, sp.elevation);
    this.sunDir.set(d.x, d.y, d.z).normalize();
    const day = twilightFactor(sp.elevation);
    this.dayFactor = day;
    const overcast = this.weather === 'clear' ? 0 : this.weather === 'overcast' ? 0.75 : 0.85;

    for (const s of [this.sky, this.envSky]) {
      const u = s.material.uniforms;
      u.sunPosition.value.copy(this.sunDir).multiplyScalar(100);
      u.turbidity.value = 4.5 + overcast * 12;
      u.rayleigh.value = 1.4 + overcast * 1.5;
      if (u.cloudCoverage) {
        u.cloudCoverage.value = 0.18 + overcast * 0.8;
        u.cloudDensity.value = 0.35 + overcast * 0.6;
        u.time.value = instant.getTime() / 1000 % 100000;
      }
    }
    // Sunlight: warm and weak near the horizon, cut by cloud.
    const sunUp = Math.max(0, Math.min(1, (sp.elevation + 1) / 8));
    const warm = Math.max(0, Math.min(1, sp.elevation / 25));
    this.sun.color.setRGB(1, 0.72 + 0.26 * warm, 0.5 + 0.42 * warm);
    this.sun.intensity = 3.2 * sunUp * (1 - overcast * 0.92);
    this.sun.visible = this.sun.intensity > 0.01;
    // Follow the visitor so shadows stay sharp nearby.
    this.sun.target.position.copy(viewer);
    this.sun.position.copy(viewer).addScaledVector(this.sunDir, 300);

    // Adapt between spaces over a second or so, as eyes do.
    const z = ZONES[zoneName] || ZONES.street;
    const k = 1 - Math.exp(-dt / 0.9);
    this.zoneBlend.sky += (z.sky - this.zoneBlend.sky) * k;
    this.zoneBlend.exposure += (z.exposure - this.zoneBlend.exposure) * k;

    const skyLight = 0.02 + 1.05 * day * (1 - overcast * 0.35);
    this.hemi.intensity = skyLight * this.zoneBlend.sky * 1.15;
    // Outdoors the fill is blue sky; indoors it is light bounced off warm
    // travertine and granite.
    const w = Math.max(0, Math.min(1, (this.zoneBlend.sky - 0.3) / 0.7));
    this.hemi.color.setRGB(1.0 - 0.28 * w + 0.1 * overcast * w, 0.9 - 0.1 * w, 0.74 + 0.18 * w);
    this.hemi.groundColor.setRGB(0.55, 0.47, 0.37);
    const night = 1 - day;
    const lampsOn = night > 0.35 || overcast > 0.8 && day < 0.6;
    const lampLevel = Math.max(0, Math.min(1, (night - 0.2) / 0.5));
    this.lampFill.intensity = lampLevel * (0.5 + 0.6 * (1 - this.zoneBlend.sky));

    // Exposure: interior adaptation, brighter at night so lamplit rooms read.
    const nightBoost = 1 + night * 1.2;
    // Eyes open up under cloud, as they do at night.
    const cloudBoost = 1 + overcast * 0.9 * day;
    this.renderer.toneMappingExposure = 0.22 * this.zoneBlend.exposure * nightBoost * cloudBoost;

    // Glass glows with the sky behind it; lamps glow when lit.
    if (materials) {
      const glow = 0.12 + 3.2 * day * (1 - overcast * 0.35);
      materials.roofGlass.emissive.setRGB(0.92 * glow, 0.95 * glow, 0.93 * glow);
      materials.windowGlass.emissive.setRGB(0.85 * glow, 0.88 * glow, 0.9 * glow);
      materials.lampGlobe.emissiveIntensity = lampsOn ? 2.5 * lampLevel + 0.3 : 0.05;
      materials.shopInterior.emissiveIntensity = 0.4 + lampLevel * 1.8;
    }
    // Nearest lamps get real lights.
    if (lampsOn && this.lamps.length) {
      const sorted = this.lamps
        .map((l) => ({ l, d: (l.x - viewer.x) ** 2 + (l.y - viewer.y) ** 2 + (l.z - viewer.z) ** 2 }))
        .sort((a, b) => a.d - b.d);
      this.lampLights.forEach((light, i) => {
        const s = sorted[i];
        if (!s) { light.intensity = 0; return; }
        light.position.set(s.l.x, s.l.y, s.l.z);
        light.intensity = (s.l.dim ? 25 : s.l.street ? 90 : 60) * lampLevel;
        light.distance = s.l.dim ? 18 : s.l.street ? 40 : 32;
      });
    } else {
      for (const l of this.lampLights) l.intensity = 0;
    }

    // Haze: a little in the big rooms, more outside in bad weather.
    const fogColor = new THREE.Color().setRGB(0.55 + 0.25 * day, 0.53 + 0.24 * day, 0.5 + 0.22 * day);
    if (night > 0.6) fogColor.setRGB(0.05, 0.05, 0.07);
    this.fog.color.copy(fogColor);
    this.fog.density = 0.0012 + overcast * 0.0025 + (this.weather === 'snow' || this.weather === 'rain' ? 0.003 : 0);

    // Re-render the environment map when the sky changes appreciably.
    const key = `${Math.round(sp.elevation)}|${Math.round(sp.azimuth / 5)}|${this.weather}`;
    if (key !== this.lastEnvKey) {
      this.lastEnvKey = key;
      if (this.envRT) this.envRT.dispose();
      this.envRT = this.pmrem.fromScene(this.envScene, 0, 0.1, 200);
    }
    this.scene.environment = this.zoneBlend.sky > 0.8 ? this.envRT.texture : this.roomEnv;
    this.scene.environmentIntensity = (0.06 + 0.35 * day * (1 - overcast * 0.4)) * (0.3 + 0.7 * this.zoneBlend.sky) + lampLevel * 0.08;
    return { sun: sp, day, lampsOn };
  }
}
