// Gilt lettering on enamel. Combine the station's smaller signs in a
// single texture so extra directions do not add a draw call apiece.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { m } from './plan.js';

export function notice(kit, text, x, y, z, width, height, angle, style) {
  (kit.notices ??= []).push({ text, x, y, z, width, height, angle, style });
}

export function hangNotices(kit) {
  const rows = kit.notices;
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = rows.length * 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#21312f';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = ctx.fillStyle = '#ffda86';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3;
  const planes = rows.map(({ text, x, y, z, width, height, angle, style }, i) => {
    const top = 96 * i;
    const ivory = style === "benrus" || style === "ivory";
    ctx.fillStyle = ivory ? "#f2e9d0" : style === "black" ? "#151919" : "#21312f";
    ctx.fillRect(0,top,1024,96);
    ctx.strokeStyle = ctx.fillStyle = ivory ? "#241b14" : style ? "#fff8db" : "#ffda86";
    ctx.strokeRect(6, top + 6, 1012, 84);
    ctx.save();
    ctx.translate(512, top + 52);
    ctx.scale(1024 * height / (96 * width), 1);
    ctx.font = style ? 'bold 75px sans-serif' : 'bold 61px Georgia, serif';
    ctx.fillText(text, 0, 0, 87 * width / height);
    ctx.restore();
    const plane = new THREE.PlaneGeometry(m(width), m(height));
    const uv = plane.attributes.uv;
    for (let j = 0; j < uv.count; j++) uv.setY(j, 1 - (top + 94 - 92 * uv.getY(j)) / c.height);
    return plane.rotateY(angle).translate(m(x), y, m(z));
  });
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  kit.object(new THREE.Mesh(mergeGeometries(planes), new THREE.MeshBasicMaterial({ map })));
}
