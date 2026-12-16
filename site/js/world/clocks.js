// Working clocks. Every dial in the station shares one set of instanced
// hands that turn with station standard time (see core/nytime.js). The
// gates' train indicators show departures as numerals instead (see
// indicators.js); their illustrative departure times are computed here
// (E28).
import * as THREE from 'three';
import { handAngles } from '../core/nytime.js';

const ROMAN = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];

export function dialTexture(size = 512, { roman = true } = {}) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const r = size / 2;
  g.fillStyle = '#f1ece0';
  g.beginPath(); g.arc(r, r, r, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#1d1a16';
  g.lineWidth = size * 0.012;
  g.beginPath(); g.arc(r, r, r * 0.97, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.arc(r, r, r * 0.78, 0, Math.PI * 2); g.lineWidth = size * 0.004; g.stroke();
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const long = i % 5 === 0;
    const r0 = r * (long ? 0.8 : 0.84), r1 = r * 0.9;
    g.lineWidth = size * (long ? 0.012 : 0.005);
    g.beginPath();
    g.moveTo(r + Math.sin(a) * r0, r - Math.cos(a) * r0);
    g.lineTo(r + Math.sin(a) * r1, r - Math.cos(a) * r1);
    g.stroke();
  }
  if (roman) {
    g.lineWidth = size*0.012;
    g.beginPath(); g.arc(r,r,r*0.5,0,Math.PI*2); g.stroke();
    for(let i=0;i<12;i++) {
      const a = Math.PI*(i+0.5)/6;
      g.beginPath();
      for(const k of [0.5,0.78]) g.lineTo(r+Math.sin(a)*r*k,r-Math.cos(a)*r*k);
      g.stroke();
    }
    g.beginPath(); g.arc(r,r,r*0.056,0,Math.PI*2); g.fillStyle="#1d1a16"; g.fill();
  }
  g.fillStyle = '#1d1a16';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `bold ${Math.round(size * (roman ? 0.108 : 0.1))}px "Times New Roman", Georgia, serif`;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const rr = r * 0.65;
    g.save();
    g.translate(r + Math.sin(a) * rr, r - Math.cos(a) * rr);
    if (roman) g.rotate(a);
    g.fillText(roman ? ROMAN[i] : String(i === 0 ? 12 : i), 0, 0);
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export class Clocks {
  constructor() {
    this.dials = [];       // { matrix, radius }
    this.pose = new THREE.Matrix4();
    this.scale = new THREE.Matrix4();
    this.offset = new THREE.Matrix4();
    this.hourRotation = new THREE.Matrix4();
    this.minuteRotation = new THREE.Matrix4();
    this.group = new THREE.Group();
    this.group.name = 'clocks';
  }

  // Add a dial centered at `position`, facing along `normal` (unit vector,
  // horizontal), with the given radius in meters.
  add(position, normal, radius) {
    const n = new THREE.Vector3(normal.x, 0, normal.z).normalize();
    const up = new THREE.Vector3(0, 1, 0);
    const right = new THREE.Vector3().crossVectors(up, n).normalize();
    const m = new THREE.Matrix4().makeBasis(right, up, n);
    m.setPosition(position.x, position.y, position.z);
    this.dials.push({ matrix: m, radius });
  }

  build() {
    const romanTex = dialTexture(512, { roman: true });
    const faceGeo = new THREE.CircleGeometry(1, 48);
    const rimGeo = new THREE.TorusGeometry(1.02, 0.05, 5, 48);
    const faceRoman = new THREE.MeshStandardMaterial({ map: romanTex, roughness: 0.55, emissive: 0xfff1d6, emissiveIntensity: 0, emissiveMap: romanTex });
    const bronze = new THREE.MeshStandardMaterial({ color: 0x4d3b26, metalness: 0.85, roughness: 0.4 });
    this.faceMaterials = [faceRoman];
    // One instanced mesh for the faces and one for the rims, so the dials
    // cost two draw calls however many there are.
    const s = new THREE.Matrix4(), f = new THREE.Matrix4();
    const instanced = (geo, mat, list) => {
      const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
      mesh.count = list.length;
      list.forEach((d, i) => mesh.setMatrixAt(i, f.copy(d.matrix).multiply(s.makeScale(d.radius, d.radius, d.radius))));
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      this.group.add(mesh);
    };
    instanced(faceGeo, faceRoman, this.dials);
    instanced(rimGeo, bronze, this.dials);
    // Hands: a unit bar from the center outward along +y, scaled per dial.
    const hand = new THREE.BoxGeometry(1, 1, 1);
    hand.translate(0, 0.5, 0);
    const handMat = new THREE.MeshStandardMaterial({ color: 0x14110e, metalness: 0.4, roughness: 0.5 });
    this.hours = new THREE.InstancedMesh(hand, handMat, this.dials.length);
    this.minutes = new THREE.InstancedMesh(hand, handMat, this.dials.length);
    this.hours.frustumCulled = this.minutes.frustumCulled = false;
    this.group.add(this.hours, this.minutes);
    this.update({ secondsOfDay: 0 });
    return this.group;
  }

  setLit(level) {
    for (const m of this.faceMaterials || []) m.emissiveIntensity = 0.34 + level;
  }

  update(clock) {
    if (!this.hours) return;
    const {pose:tmp, scale:sc, offset:off, hourRotation, minuteRotation} = this;
    const a = handAngles(clock);
    hourRotation.makeRotationZ(-a.hour);
    minuteRotation.makeRotationZ(-a.minute);
    this.dials.forEach((d, i) => {
      const r = d.radius;
      // Hour hand: short and broad; minute hand: long and slender. The
      // dial faces +z in its own frame; clockwise from 12 is -z rotation.
      off.makeTranslation(0, 0, 0.02 * r + 0.01);
      tmp.copy(d.matrix).multiply(off).multiply(hourRotation).multiply(sc.makeScale(r * 0.105, r * 0.52, 0.01 * r + 0.01));
      this.hours.setMatrixAt(i, tmp);
      off.makeTranslation(0, 0, 0.03 * r + 0.015);
      tmp.copy(d.matrix).multiply(off).multiply(minuteRotation).multiply(sc.makeScale(r * 0.052, r * 0.88, 0.01 * r + 0.01));
      this.minutes.setMatrixAt(i, tmp);
    });
    this.hours.instanceMatrix.needsUpdate = true;
    this.minutes.instanceMatrix.needsUpdate = true;
  }
}

// Initial offsets for assigning the clockface of the hourly services. The
// dispatcher plans eight to fifty minutes ahead, on five-minute marks. The
// displayed times stay fixed between trains (see services.js).
export function departureOffset(gateIndex, secondsOfDay) {
  const minutes = secondsOfDay / 60;
  const lead = 8 + ((gateIndex * 17) % 41);
  const target = Math.ceil((minutes + lead) / 5) * 5;
  return target - minutes;
}
