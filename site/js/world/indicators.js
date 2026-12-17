// Train indicators at the gates, as Gibbs describes them (ASCE Trans. 69,
// p. 266): cast-iron columns 16 ft high, two at each gate, each topped by
// a four-sided head whose openings show steel tapes enameled with numerals,
// set by a crank key to the departure time, and carrying a four-sided card
// box for the destination sign. The signs are illuminated.
//
// All heads and card boxes share one texture, an atlas with a row per gate
// (numerals on the left, destination on the right), redrawn when a shown
// time changes; so every indicator costs one draw call together. The
// departures and destinations are illustrative (E28).
import * as THREE from 'three';
import { departureOffset } from './clocks.js';
import { SERVICES, nextBoardTime } from '../core/services.js';

// Destinations served from Penn Station in its first years, Pennsylvania
// Railroad on the lower-numbered tracks and Long Island Rail Road on the
// higher, assigned here to gates for illustration only.
export const DESTINATIONS = [
  'WASHINGTON', 'PHILADELPHIA', 'PITTSBURGH', 'CHICAGO', 'ST. LOUIS', 'ATLANTIC CITY',
  'JAMAICA', 'FAR ROCKAWAY', 'PORT WASHINGTON', 'BABYLON', 'LONG BEACH',
];

// The time shown for a departure at `minutes` past midnight: hours on a
// twelve-hour dial and minutes, as numerals, e.g. "4 35".
export function shownTime(minutes) {
  const t = ((Math.round(minutes) % 1440) + 1440) % 1440;
  const h = Math.floor(t / 60) % 12 || 12;
  const mm = String(t % 60).padStart(2, '0');
  return `${h} ${mm}`;
}

const ROW = 128, W = 512;

// The time setting uses hand-cranked numeral tapes (Gibbs, p. 266).
// Motion is reconstructed from station time so pausing or rewinding
// also stops or rewinds each numeral at the same fraction of a turn.
export function tapeAt(gate, seconds) {
  const target=nextBoardTime(gate,seconds,departureOffset(gate,0));
  const interval=SERVICES.some(s=>s.platform===gate+1)?15:60;
  const age=((seconds-(target-interval)*60)%86400+86400)%86400;
  const text=shownTime(target);
  return {text,previous:shownTime(target-interval),step:Math.min(60,Math.floor(age*24))};
}

function roll(g,y,{text,previous,step}) {
  const digits=s=>s.padStart(5,' ').replace(/^(..) /,'$1');
  const old=digits(previous);
  [...digits(text)].forEach((digit,i)=>{
    const x=48+i*39+(i>1?10:0), cy=y+78;
    g.fillStyle='#64543e';g.fillRect(x-19,cy-29,38,58);
    g.fillStyle='#08080a';g.fillRect(x-17,cy-27,34,54);
    g.save();
    g.beginPath();g.rect(x-17,cy-26,34,52);g.clip();
    const f=old[i]===digit?1:Math.min(1,Math.max(0,(step-i*6)/42));
    const offset=54*f*f*(3-2*f);
    g.fillStyle='#fff2cb';
    if(f<1) g.fillText(old[i],x,cy-offset+2);
    if(f>0) g.fillText(digit,x,cy+56-offset);
    g.restore();
  });
}

export class Indicators {
  constructor(gates) {
    this.gates = gates;
    this.posts = [];        // { x, y, z, gate }
    this.canvas = document.createElement('canvas');
    this.canvas.width = W;
    this.canvas.height = ROW * gates;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 8;
    this.material = new THREE.MeshStandardMaterial({
      map: this.texture, emissiveMap: this.texture, emissive: 0xffffff, emissiveIntensity: 0.15, roughness: 0.6,
    });
    this.steps=[];
    this.shown = new Array(gates).fill(null);
  }

  add(x, y, z, gate) { this.posts.push({ x, y, z, gate }); }

  // A four-sided box whose side faces show atlas cell (u0..u1, row).
  _box(x, y0, y1, z, half, gate, u0, u1) {
    const g = new THREE.BoxGeometry(2 * half, y1 - y0, 2 * half);
    const uv = g.attributes.uv;
    const v0 = 1 - (gate + 1) / this.gates, v1 = 1 - gate / this.gates;
    // BoxGeometry faces: +x, -x, +y, -y, +z, -z, four vertices each.
    for (let f = 0; f < 6; f++) {
      for (let k = 0; k < 4; k++) {
        const i = f * 4 + k;
        const side = f !== 2 && f !== 3;
        const u = uv.getX(i), v = uv.getY(i);
        // Top and bottom take a dark corner of the atlas.
        uv.setXY(i, side ? u0 + (u1 - u0) * u : 0.002, side ? v0 + (v1 - v0) * (0.12 + 0.76 * v) : v0 + 0.002);
      }
    }
    g.translate(x, (y0 + y1) / 2, z);
    return g;
  }

  build() {
    const parts = [];
    for (const p of this.posts) {
      // The numeral head at the top, the card box below it.
      parts.push(this._box(p.x, p.y + 4.3, p.y + 4.85, p.z, 0.36, p.gate, 0.02, 0.42));
      parts.push(this._box(p.x, p.y + 3.35, p.y + 3.95, p.z, 0.46, p.gate, 0.46, 0.98));
    }
    const geo = mergeBoxes(parts);
    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.name = 'train indicators';
    return this.mesh;
  }

  // Redraw any gate whose shown departure changed; `secondsOfDay` is
  // station time.
  update(secondsOfDay, lit, player, audio) {
    let dirty = false;
    const g = this.canvas.getContext('2d');
    for (let gate = 0; gate < this.gates; gate++) {
      const tape=tapeAt(gate,secondsOfDay);
      const {text,step}=tape;
      if(text===this.shown[gate] && step===this.steps[gate]) continue;
      const last=this.steps[gate];
      if(audio && last!==undefined && last<step && step-last<8 && Math.floor(last/6)<Math.floor(step/6)) {
        const nearby=this.posts.some(p=>p.gate===gate && Math.abs(p.y-player.y)<1 &&
          (p.x-player.x)**2+(p.z-player.z)**2<30);
        if(nearby) audio.ratchet(step===60);
      }
      this.steps[gate]=step;
      this.shown[gate] = text;
      dirty = true;
      const y = gate * ROW;
      g.fillStyle = '#141210';
      g.fillRect(0, y, W, ROW);
      // Numerals on enameled tapes: white on dark, in windows.
      g.fillStyle = '#f3efe4';
      g.font = `bold ${Math.round(ROW * 0.36)}px Georgia, "Times New Roman", serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      roll(g,y,tape);
      g.fillStyle='#f3efe4';
      g.font = 'bold 25px Georgia, serif';
      g.fillText('DEPARTS', W * 0.22, y + ROW * 0.265);
      // The destination card: dark lettering on a light card.
      g.fillStyle = '#e9e1cc';
      g.fillRect(W * 0.47, y + ROW * 0.14, W * 0.5, ROW * 0.72);
      g.fillStyle = '#1d1a16';
      const name = SERVICES.find(s => s.platform === gate+1)?.destination ?? DESTINATIONS[gate];
      g.font = `${Math.round(ROW * (name.length > 11 ? 0.34 : 0.42))}px Georgia, "Times New Roman", serif`;
      g.fillText(name, W * 0.72, y + ROW * 0.52, W*0.48);
    }
    if (dirty) this.texture.needsUpdate = true;
    this.material.emissiveIntensity = lit ? 0.9 : 0.15;
  }
}

function mergeBoxes(list) {
  const geos = list.map((g) => g.toNonIndexed());
  let n = 0;
  for (const g of geos) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  let o = 0;
  for (const g of geos) {
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    uv.set(g.attributes.uv.array, o * 2);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return out;
}
