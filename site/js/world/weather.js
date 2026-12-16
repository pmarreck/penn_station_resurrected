// Weather the visitor chooses: clear, overcast, rain or snow. Precipitation
// is a volume of particles that follows the eye and animates on the GPU; it
// never falls inside the station, only on the street and over the roofs,
// where it shows through the glass. Wet or snowy pavement changes the street
// materials. Simulated locally; no location or network is needed.
import * as THREE from 'three';

export const WEATHER_KINDS = ['clear', 'overcast', 'rain', 'snow'];

const VOL = { x: 70, y: 46, z: 70 };   // meters around the eye

const vertexShader = /* glsl */`
  uniform float uTime;
  uniform float uSpeed;
  uniform float uDrift;
  uniform vec3 uEye;
  uniform float uSize;
  attribute vec3 seed;
  varying float vAlpha;
  void main() {
    vec3 vol = vec3(${VOL.x.toFixed(1)}, ${VOL.y.toFixed(1)}, ${VOL.z.toFixed(1)});
    // Each particle loops through the volume, which is centered on the eye.
    vec3 p = seed * vol;
    p.y = mod(p.y - uTime * uSpeed * (0.85 + 0.3 * fract(seed.x * 13.7)), vol.y);
    p.x += sin(uTime * 0.7 + seed.z * 40.0) * uDrift;
    p.z += cos(uTime * 0.5 + seed.x * 30.0) * uDrift;
    // Periodic lattice: take the copy of each particle nearest the eye.
    vec3 w = uEye + mod(p - uEye + vol * 0.5, vol) - vol * 0.5;
    // No precipitation inside the station: below its roofs over its footprint.
    float roof = 22.0;
    if (w.x > 160.0 && w.x < 226.0 && abs(w.z) < 49.0) roof = 24.5;   // concourse glass
    if (w.x > 105.0 && w.x < 145.0 && abs(w.z) < 50.0) roof = 45.0;   // waiting room lantern
    float inside = step(0.0, w.x) * step(w.x, 240.4) * step(abs(w.z), 65.6) * step(w.y, roof);
    vAlpha = 1.0 - inside;
    vec4 mv = modelViewMatrix * vec4(w, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize / max(1.0, -mv.z) * (1.0 - inside);
  }
`;

const fragmentShader = /* glsl */`
  uniform vec3 uColor;
  uniform float uStreak;
  uniform float uOpacity;
  varying float vAlpha;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    // Rain: a thin vertical streak; snow: a soft round flake.
    float d = uStreak > 0.5 ? max(abs(c.x) * 4.5, abs(c.y) * 1.05) : length(c) * 2.0;
    float a = smoothstep(1.0, 0.3, d) * vAlpha * uOpacity;
    if (a < 0.02) discard;
    gl_FragColor = vec4(uColor, a);
  }
`;

export class Weather {
  constructor(scene, materials, { quality = 'medium' } = {}) {
    this.materials = materials;
    this.kind = 'clear';
    const count = quality === 'low' ? 5000 : quality === 'high' ? 24000 : 12000;
    const seeds = new Float32Array(count * 3);
    let s = 12345;
    const rnd = () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296);
    for (let i = 0; i < seeds.length; i++) seeds[i] = rnd();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    g.setAttribute('seed', new THREE.BufferAttribute(seeds, 3));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    this.uniforms = {
      uTime: { value: 0 }, uSpeed: { value: 9 }, uDrift: { value: 0.1 }, uEye: { value: new THREE.Vector3() },
      uSize: { value: 60 }, uColor: { value: new THREE.Color(0xc8ccd2) }, uStreak: { value: 1 }, uOpacity: { value: 0.5 },
    };
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: this.uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false,
    }));
    this.points.frustumCulled = false;
    this.points.visible = false;
    scene.add(this.points);
    // Remember dry street finishes so the weather can be undone exactly.
    this.dry = {};
    for (const k of ['sidewalk', 'asphalt', 'granite']) {
      const m = materials[k];
      this.dry[k] = { color: m.color.clone(), roughness: m.roughness, map: m.map };
    }
  }

  set(kind) {
    if (!WEATHER_KINDS.includes(kind)) throw new Error(`unknown weather ${kind}`);
    this.kind = kind;
    const u = this.uniforms;
    this.points.visible = kind === 'rain' || kind === 'snow';
    if (kind === 'rain') {
      u.uSpeed.value = 9; u.uDrift.value = 0.15; u.uSize.value = 130; u.uStreak.value = 1;
      u.uColor.value.set(0xc4cad2); u.uOpacity.value = 0.55;
    } else if (kind === 'snow') {
      u.uSpeed.value = 1.1; u.uDrift.value = 0.9; u.uSize.value = 48; u.uStreak.value = 0;
      u.uColor.value.set(0xffffff); u.uOpacity.value = 0.85;
    }
    for (const [k, d] of Object.entries(this.dry)) {
      const m = this.materials[k];
      m.color.copy(d.color);
      m.roughness = d.roughness;
      if (m.map !== d.map) { m.map = d.map; m.needsUpdate = true; }
      if (kind === 'rain') {
        // Wet stone and asphalt: darker and glossy.
        m.color.multiplyScalar(0.62);
        m.roughness = Math.max(0.08, d.roughness * 0.25);
      } else if (kind === 'snow' && k !== 'granite') {
        // Settled snow hides the paving pattern.
        m.map = null;
        m.needsUpdate = true;
        m.color.setRGB(0.86, 0.88, 0.91);
        m.roughness = 0.95;
      }
    }
  }

  update(time, eye) {
    if (!this.points.visible) return;
    this.uniforms.uTime.value = time;
    this.uniforms.uEye.value.copy(eye);
  }
}
