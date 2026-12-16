// The four-sided illuminated sign over the souvenir counter in HABS
// NY-5471-8. Each character is a bank of lamps, drawn once per minute.
import * as THREE from 'three';
import { m, LEVEL } from './plan.js';
import { notice } from './notices.js';
import { axis } from './public-clocks.js';

const digits = [
  [31,17,17,17,17,17,31],[4,12,4,4,4,4,14],[31,1,1,31,16,16,31],
  [31,1,1,15,1,1,31],[17,17,17,31,1,1,1],[31,16,16,31,1,1,31],
  [31,16,16,31,17,17,31],[31,1,1,2,4,8,8],[31,17,17,31,17,17,31],
  [31,17,17,31,1,1,31],[0,0,4,0,4,0,0],
];

export function bulbTime(seconds) {
  const min = Math.floor(seconds/60);
  return String(Math.floor(min/60)%12 || 12).padStart(2,' ')+':'+String(min%60).padStart(2,'0');
}

function display(kit, x,y,z) {
  const c = document.createElement('canvas');
  c.width = 768; c.height = 536;
  const ctx = c.getContext('2d');
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(m(8),m(5.6),m(8)),new THREE.MeshBasicMaterial({map}));
  mesh.position.set(x,y,z);
  mesh.name = 'Time in lights';
  kit.object(mesh);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8e8c0'; ctx.fillRect(0,0,768,536);
  ctx.fillStyle = '#aa2b22'; ctx.fillRect(40,323,688,187);
  ctx.fillStyle = '#fff1d5'; ctx.font = 'italic bold 134px Georgia, serif';
  ctx.fillText('Coca-Cola',384,459,620);
  ctx.fillStyle = '#2f4244'; ctx.fillRect(9,6,750,296);
  ctx.fillStyle = '#fff1d5'; ctx.font = 'bold 66px sans-serif';
  ctx.fillText('T   I   M   E',384,284);
  let last;
  kit.updateBulbs = seconds => {
    const text = bulbTime(seconds);
    if (last === text) return last;
    last = text;
    for (let i=0; i<5; i++) {
      const glyph = digits[text[i] === ':' ? 10 : parseInt(text[i],10)];
      for (let row=0; row<7; row++) for (let col=0; col<5; col++) {
        const lit = glyph && (glyph[row] & (16>>col));
        ctx.fillStyle = lit ? '#fff7be' : '#152323';
        ctx.beginPath();
        ctx.arc([48,205,326,445,602][i]+col*28,28+row*28,11,0,2*Math.PI);
        ctx.fill();
      }
    }
    map.needsUpdate = true;
    return text;
  };
  kit.updateBulbs(0);
}

export function souvenirs(kit) {
  const x = m(axis), z = m(65), y = LEVEL.concourse;
  // A visible lip and angled supports under the lantern.
  const h = n => y+m(n);
  const box = (key,a,b,c,w,t,d) => kit.box(key,x+m(a-w/2),h(b),z+m(c-d/2),x+m(a+w/2),h(b+t),z+m(c+d/2),{collide:false});
  kit.walk.addBox(x-m(10),z-m(6),x+m(10),z+m(6),y,h(10),'souvenir counter');
  box('darkWood',0,0,0,20,3.2,12);
  box('brass',0,3.2,0,20.3,0.15,12.3);
  box('travertine',0,8,0,21,1.7,13);
  box('bronze',0,9.7,0,21.3,0.16,13.3);
  for (const s of [-1,1]) {
    for (const t of [-1,1]) box('brass',s*9.6,3,t*5.6,0.26,5,0.26);
    for (const [i,label] of ['SOUVENIRS','NOVELTIES'].entries()) {
      notice(kit,label,axis+s*(i?5:-5),h(8.85),65+s*6.55,9.9,1.45,s>0?0:Math.PI,'ivory');
    }
    notice(kit,'POST CARDS',axis+s*10.56,h(8.85),65,11,1.45,s*Math.PI/2,'ivory');
    for (let j=0;j<3;j++) {
      box('darkWood',0,3.4+j*1.32,1.9*s,18,0.12,1.2);
      for(let k=0;k<19;k++) box(['brass','stoneFloor','darkWood','ironLight'][k%4],k*0.9-8,3.52+j*1.32,1.9*s,0.72,0.65+(k%3)*0.14,0.46);
    }
    box('shopGlass',0,3.35,s*5.75,18.8,2.1,0.07);
  }
  kit.cylinder('bronze',x,z,h(9.8),h(16),m(0.54),m(2.35),{segments:12,collide:false});
  box("brass",0,15.65,0,8.35,0.21,8.35);
  box("brass",0,21.39,0,8.35,0.2,8.35);
  display(kit,x,h(18.6),z);
  const crown = new THREE.ConeGeometry(m(5.8),m(2.65),4).rotateY(Math.PI/4);
  kit.add('travertine',crown.translate(x,h(22.72),z));
}
