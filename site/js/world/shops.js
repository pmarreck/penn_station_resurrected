// Two banks of nine shops. The three lights and central doors follow
// 2016815387. Tenancies, goods, lettering and fittings are imagined (E45).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { shopTrim } from './shop-trim.js';
import { Painted } from './painted.js';
import { ARCADE, LEVEL, m } from './plan.js';

export const SHOPS = [
  ['BOOKS & PAPERS', 'books'], ['SHOE SHINE', 'cases'], ['HATTER', 'hats'],
  ['TRUNKS & BAGS', 'cases'], ['DRUGGIST', 'bottles'], ['STATIONERY', 'books'],
  ['MILLINERY', 'hats'], ['PARCELS', 'cases'], ['SWEETMEATS', 'jars'],
  ['SODA FOUNTAIN', 'bottles'], ['CHOCOLATES', 'jars'], ['TRAVEL GOODS', 'cases'],
  ['GUIDES & MAPS', 'books'], ['HATS & CAPS', 'hats'], ['CONFECTIONERY', 'jars'],
  ['LEATHER GOODS', 'cases'], ['MAGAZINES', 'books'], ['REFRESHMENTS', 'bottles'],
];
const oak = 0x66371c, walnut = 0x361e18, gold = 0xe5ac55, cream = 0xffe4b0;
const colors = [0xab4734,0x446768,0xd79a53,0x633742,0x406043,0x413847,0xe8cb96];

function stock(p, type, x, index, fine) {
  const color = i => colors[(index + i) % colors.length];
  p.box(oak, [x,0.81,-0.55], [1.98,0.18,0.95]);
  p.box(gold, [x,0.86,-0.073], [1.98,0.024,0.01]);
  switch (type) {
    case 'books':
      for (let k = 0; k < 3; k++) {
        const y = 0.94 + 0.38*k;
        p.box(walnut,[x,y,-0.52],[1.92,0.055,0.48]);
        for (let i=0; i<14; i++) {
          const u=x-0.845+i*0.13, h=0.2+(i*37+k*13)%11*0.014;
          p.box(color(i+k),[u,y+0.03+h/2,-0.51],[0.124,h,0.32]);
          if (fine) p.box(cream,[u,y+0.6*h,-0.344],[0.105,0.06,0.014]);
        }
      }
      break;
    case 'hats':
      for (let i=-1; i<=1; i++) {
        const u=x+i*0.61, y=1.65-Math.abs(i)*0.39;
        p.round(oak,[u,(y+0.9)/2,-0.43],0.028,y-0.9);
        p.round(gold,[u,0.93,-0.43],0.13,0.06);
        p.round(color(i+4),[u,y,-0.43],0.26,0.027);
        p.round(color(i+4),[u,y+0.095,-0.43],0.15,0.19);
        p.round(walnut,[u,y+0.05,-0.43],0.155,0.055);
      }
      break;
    case 'cases':
      for (const [u,y,w] of [[x,1.1,1.65],[x-0.24,1.5,1],[x-0.32,1.9,0.78]]) {
        p.box(color(Math.round(10*y)),[u,y,-0.54],[w,0.39,0.64]);
        for (const side of [-1,1]) {
          const a=u+side*w*0.33;
          p.box(walnut,[a,y,-0.54],[0.052,0.4,0.65]);
          p.box(gold,[a,y+0.03,-0.2],[0.084,0.08,0.04]);
        }
        p.box(oak,[u,y+0.02,-0.17],[0.24,0.06,0.1]);
      }
      break;
    case 'bottles':
    case 'jars':
      for (let k=0; k<2; k++) {
        const y=0.93+k*0.58;
        p.box(oak,[x,y,-0.56],[1.9,0.06,0.51]);
        const jars=type==='jars';
        for (let i=0; i<6; i++) {
          const u=x-0.75+i*0.3, r=jars ? 0.13 : 0.081;
          p.round(color(i+k),[u,y+0.18,-0.5],r,0.3);
          p.round(cream,[u,y+0.18,-0.5],r+0.005,0.12);
          p.round(jars ? gold : 0x2f513d,[u,y+(jars ? 0.36 : 0.4),-0.5],jars ? r : 0.044,jars ? 0.06 : 0.15);
        }
      }
      break;
    default: throw new Error('Unknown window display ' + type);
  }
}

export function furnishShops(kit, centers) {
  if (centers.length*2 !== SHOPS.length) throw new Error('Arcade shop count');
  const p = new Painted(), signs = [];
  const atlas = document.createElement('canvas');
  atlas.width = 1024;
  atlas.height = 2048;
  const g = atlas.getContext('2d');
  const trim=kit.costumes?shopTrim(kit):null;
  const fine = kit.quality !== 'low';
  SHOPS.forEach(([name, type], i) => {
    const x = m(centers[i%centers.length]);
    const s = i < centers.length ? -1 : 1;
    const z = s*(m(ARCADE.halfWidth)+0.15);
    p.origin.makeRotationY(s < 0 ? 0 : Math.PI).setPosition(x,LEVEL.arcade,z);
    trim?.furnish(p.origin,type,i);
    for (const side of [-1,1]) {
      stock(p,type,side*2.11,i+(side+1)*2,fine);
      p.box(walnut,[side*0.96,1.43,0.08],[0.14,2.86,0.19]);
      p.box(oak,[side*0.46,0.33,0.02],[0.92,0.66,0.1]);
      p.box(oak,[side*0.046,1.43,0.04],[0.09,2.86,0.12]);
      p.box(gold,[side*0.15,1.1,0.14],[0.04,0.35,0.06]);
      // Counters, ceiling pendants and stock against the rear wall.
      p.box(oak,[side*1.65,0.58,-3.5],[2.7,1.16,0.86]);
      p.box(cream,[side*1.65,1.19,-3.5],[2.78,0.08,0.94]);
      p.round(walnut,[side*1.63,5.63,-2.1],0.03,4.7);
      p.round(gold,[side*1.63,3.52,-2.1],0.12,0.19);
      p.round(oak,[side*1.63,3.42,-2.1],0.3,0.065);
      p.oval(0xffe9b2,[side*1.63,3.25,-2.1],[0.24,0.23,0.24]);
    }
    p.box(gold,[0,0.025,0.055],[1.96,0.05,0.24]);
    p.box(walnut,[0,1.55,-7.16],[6.35,3.1,0.24]);
    for(const h of [3.2, 3.35, 6.86]) p.box(oak,[0,h,-7.12],[6.36,0.1,0.31]);
    for(const u of [-3,-1.5,0,1.5,3]) p.box(oak,[u,1.57,-6.72],[0.1,3.1,0.6]);
    p.box(oak,[0,2.78,0.08],[2,0.18,0.22]);
    for (let k=0;k<4;k++) {
      p.box(walnut,[0,0.6+k*0.61,-6.8],[6.2,0.07,0.66]);
      for (let j=0;j<10;j++) {
        p.box(colors[(i+k+j)%7],[-2.72+j*0.6,0.89+k*0.61,-6.8],[0.55,0.46,0.56]);
      }
    }
    // Store name in gilt on enamel. One atlas for both rows.
    const top=i*112;
    g.fillStyle=['#273833','#532822','#222630'][i%3];
    g.fillRect(0,top,1024,112);
    g.strokeStyle='#c69e57';
    g.lineWidth=3;
    g.strokeRect(8,top+7,1008,98);
    g.fillStyle='#ffdb90';
    g.font='bold 73px Georgia, serif';
    g.textAlign='center';
    g.fillText(name,512,top+81,950);
    const sign = new THREE.PlaneGeometry(6.34,0.67);
    const uv=sign.attributes.uv;
    for(let j=0;j<4;j++) uv.setY(j,1-(top+1+(1-uv.getY(j))*110)/2048);
    sign.translate(0,m(14),0.135).applyMatrix4(p.origin);
    signs.push(sign);
  });
  trim?.finish();
  const map=new THREE.CanvasTexture(atlas);
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=8;
  const signMesh = new THREE.Mesh(mergeGeometries(signs),new THREE.MeshBasicMaterial({map}));
  signMesh.name='arcade signs';
  kit.object(signMesh);
  kit.object(p.mesh('arcade goods',0.72));
}
