// Cassatt at the head of the grand stair. The inscription follows R1 p. 13.
// The stone setting follows the proportions in LOC 2004670836 (E51).
import * as THREE from 'three';
import { GRAND_STAIR, LEVEL, LOGGIA, WAITING_ROOM, m } from './plan.js';
import { wallWithOpenings } from './shapes.js';
import { cassattFigure } from './cassatt-figure.js';

const lines = [
  'Alexander Johnston Cassatt',
  'President Pennsylvania Railroad Company',
  '1899     1906',
  'Whose Foresight, Courage and Ability',
  'Achieved the Extension of the',
  'Pennsylvania Railroad System into',
  'New York City',
];

function inscription() {
  const c = document.createElement('canvas');
  c.width = 1536;
  c.height = 448;
  const ctx = c.getContext('2d');
  const wash = ctx.createLinearGradient(0,0,0,c.height);
  wash.addColorStop(0,"#b09e80");
  wash.addColorStop(0.12,"#f3e4cb");
  wash.addColorStop(1,"#e4d2b5");
  ctx.fillStyle = wash;
  ctx.fillRect(0,0,c.width,c.height);
  ctx.strokeStyle = "#ae997c";
  ctx.lineWidth = 4;
  ctx.strokeRect(6,6,c.width-12,c.height-12);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const [i,line] of lines.entries()) {
    ctx.font = 'bold ' + (i === 0 ? 78 : 56) + 'px Georgia, serif';
    const y = [56,119,173,237,290,343,396][i];
    ctx.fillStyle = '#fff0ce';
    ctx.fillText(line.toUpperCase(),769,y+3,1450);
    ctx.fillStyle = '#3e3025';
    ctx.fillText(line.toUpperCase(),768,y,1450);
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(m(8.6),m(2.5)),
    new THREE.MeshStandardMaterial({ map }));
  plane.name = 'Cassatt inscription';
  return plane;
}

// Soft occlusion of the stone behind the figure and under the hood.
function nicheShade(radius) {
  const g = new THREE.PlaneGeometry(2*radius, m(12), 24, 36);
  const colors = [];
  for (let i = 0; i < g.attributes.position.count; i++) {
    const x = g.attributes.position.getX(i) / m(1);
    const h = 6 + g.attributes.position.getY(i) / m(1);
    const hood = Math.min(1, Math.hypot(x, Math.max(0,h-8.35)) / 3.65);
    const body = Math.exp(-(((x+0.5)/2.2)**2 + ((h-4)/5.3)**4));
    const light = Math.max(0.08, 0.72 - 0.36 * hood**4 - 0.6 * body);
    colors.push(light,light,light);
  }
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  return new THREE.Mesh(g,new THREE.MeshStandardMaterial({ vertexColors: true, color: 0xd7c5a2 }));
}

export function cassattWall(kit) {
  const cx = m(GRAND_STAIR.x0 + 5.5);
  const floor = LEVEL.arcade + m(3.55);
  const face = -m(GRAND_STAIR.halfWidth + 0.5);
  const back = face - m(4);
  const r = m(3.65), spring = floor + m(8.35);
  wallWithOpenings(kit,'travertine',{
    axis: 'z', at: back, thickness: face - back,
    u0: m(LOGGIA.x1), u1: m(WAITING_ROOM.centerX - WAITING_ROOM.halfWidth),
    y0: LEVEL.waitingRoom, y1: LEVEL.arcade + m(LOGGIA.height),
    openings: [{ u0: cx-r, u1: cx+r, y0: floor, y1: spring+r, arch: true }],
    name: 'Cassatt stair hall wall',
  });
  kit.box('travertineDark', cx-r, floor, back-m(0.3), cx+r, spring+r, back, { collide: false });
  const trim = m(0.32);
  const arch = new THREE.RingGeometry(r,r+trim,48,1,0,Math.PI);
  kit.add('travertineDark',arch.translate(cx,spring,face+0.012));
  for (const s of [-1,1]) {
    kit.box('travertineDark',cx+s*r,floor,face,cx+s*(r+trim),spring,face+0.012,{collide:false});
  }

  // The lower courses return into the sloping parapet. Keep the lettering
  // above it. The projecting moldings also bound the walking surface.
  const front = -m(GRAND_STAIR.halfWidth - 0.32);
  function ledge(halfWidth, bottom, top, inset) {
    kit.box('travertine',cx-m(halfWidth),floor+m(bottom),face,cx+m(halfWidth),floor+m(top),front-m(inset),{ name: 'Cassatt pedestal' });
  }
  ledge(4.9,-7,-3,0.18);
  ledge(4.8,-3,-2.79,0);
  ledge(4.5,-2.79,-0.21,0.11);
  ledge(4.8,-0.21,0,0);

  const display = new THREE.LOD();
  display.position.set(cx,floor,face);
  const close = new THREE.Group();
  const statue = cassattFigure(kit.quality === 'low');
  statue.position.z = -m(1.95);
  const text = inscription();
  text.position.set(0,-m(1.5),m(0.73));
  const shade = nicheShade(r);
  shade.position.set(0,m(6),back-face+0.002);
  close.add(statue,text,shade);
  display.addLevel(close,0);
  // Beyond the surrounding halls the statue is hidden behind masonry.
  display.addLevel(new THREE.Group(),m(160));
  kit.object(display);
}
