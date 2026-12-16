// Working clocks. Every dial in the station shares one set of instanced
// hands that turn with station standard time (see core/nytime.js). Train
// indicators use the same dials, but their hands show a departure time, as
// the gateman set them; those times are illustrative, not from a timetable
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
  g.fillStyle = '#1d1a16';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `${Math.round(size * (roman ? 0.085 : 0.1))}px "Times New Roman", Georgia, serif`;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const rr = r * 0.66;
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
    this.dials = [];       // { matrix, radius, kind, gate }
    this.group = new THREE.Group();
    this.group.name = 'clocks';
  }

  // Add a dial centered at `position`, facing along `normal` (unit vector,
  // horizontal), with the given radius in meters.
  add(position, normal, radius, { kind = 'time', gate = null } = {}) {
    const n = new THREE.Vector3(normal.x, 0, normal.z).normalize();
    const up = new THREE.Vector3(0, 1, 0);
    const right = new THREE.Vector3().crossVectors(up, n).normalize();
    const m = new THREE.Matrix4().makeBasis(right, up, n);
    m.setPosition(position.x, position.y, position.z);
    this.dials.push({ matrix: m, radius, kind, gate });
  }

  build() {
    const romanTex = dialTexture(512, { roman: true });
    const plainTex = dialTexture(256, { roman: false });
    const faceGeo = new THREE.CircleGeometry(1, 48);
    const rimGeo = new THREE.TorusGeometry(1.02, 0.05, 8, 48);
    const faceRoman = new THREE.MeshStandardMaterial({ map: romanTex, roughness: 0.55, emissive: 0xfff1d6, emissiveIntensity: 0, emissiveMap: romanTex });
    const facePlain = new THREE.MeshStandardMaterial({ map: plainTex, roughness: 0.55, emissive: 0xfff1d6, emissiveIntensity: 0, emissiveMap: plainTex });
    const bronze = new THREE.MeshStandardMaterial({ color: 0x4d3b26, metalness: 0.85, roughness: 0.4 });
    this.faceMaterials = [faceRoman, facePlain];
    // One instanced mesh per kind of face and one for all the rims, so the
    // dials cost three draw calls however many there are.
    const s = new THREE.Matrix4(), f = new THREE.Matrix4();
    const kinds = { time: [], indicator: [] };
    for (const d of this.dials) (kinds[d.kind] ??= []).push(d);
    const instanced = (geo, mat, list) => {
      const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
      mesh.count = list.length;
      list.forEach((d, i) => mesh.setMatrixAt(i, f.copy(d.matrix).multiply(s.makeScale(d.radius, d.radius, d.radius))));
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      this.group.add(mesh);
    };
    instanced(faceGeo, faceRoman, kinds.time);
    instanced(faceGeo, facePlain, kinds.indicator);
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
    for (const m of this.faceMaterials || []) m.emissiveIntensity = level;
  }

  update(clock) {
    if (!this.hours) return;
    const tmp = new THREE.Matrix4(), rot = new THREE.Matrix4(), sc = new THREE.Matrix4(), off = new THREE.Matrix4();
    this.dials.forEach((d, i) => {
      const secs = clock.secondsOfDay + (d.gate === null ? 0 : departureOffset(d.gate, clock.secondsOfDay) * 60);
      const a = handAngles({ secondsOfDay: secs });
      const r = d.radius;
      // Hour hand: short and broad; minute hand: long and slender. The
      // dial faces +z in its own frame; clockwise from 12 is -z rotation.
      off.makeTranslation(0, 0, 0.02 * r + 0.01);
      tmp.copy(d.matrix).multiply(off).multiply(rot.makeRotationZ(-a.hour)).multiply(sc.makeScale(r * 0.07, r * 0.52, 0.01 * r + 0.01));
      this.hours.setMatrixAt(i, tmp);
      off.makeTranslation(0, 0, 0.03 * r + 0.015);
      tmp.copy(d.matrix).multiply(off).multiply(rot.makeRotationZ(-a.minute)).multiply(sc.makeScale(r * 0.045, r * 0.78, 0.01 * r + 0.01));
      this.minutes.setMatrixAt(i, tmp);
    });
    this.hours.instanceMatrix.needsUpdate = true;
    this.minutes.instanceMatrix.needsUpdate = true;
  }
}

// Illustrative departure offsets for the gate indicators: each gate shows a
// departure some minutes after the current station time, rounded to five
// minutes, so the dials read like a working station without claiming a
// historical timetable (E28).
export function departureOffset(gateIndex, secondsOfDay) {
  const minutes = secondsOfDay / 60;
  const lead = 8 + ((gateIndex * 17) % 41);
  const target = Math.ceil((minutes + lead) / 5) * 5;
  return target - minutes;
}
