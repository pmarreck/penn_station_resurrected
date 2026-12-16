import { test } from 'node:test';
import assert from 'node:assert/strict';
import { siteModule } from '../support/site.mjs';
const { furnishShops, SHOPS } = await siteModule('js/world/shops.js');
const { shoeStand } = await siteModule('js/world/shoeshine.js');
const { m, ARCADE, LEVEL } = await siteModule('js/world/plan.js');
const centers = Array.from({length:9}, (_,i) => ARCADE.x0 + (i+0.5)*ARCADE.bay);

test('every street-level arcade bay has a signed display behind the glass on both sides', () => {
  const labels = [], objects = {};
  const old = globalThis.document;
  const ctx = { fillRect() {}, strokeRect() {}, fillText(name) { labels.push(name); } };
  try {
    globalThis.document = {createElement: () => ({getContext: () => ctx})};
    furnishShops({object: o => { objects[o.name] = o; }}, centers);
  } finally {
    if (old) globalThis.document = old;
    else delete globalThis.document;
  }
  assert.deepEqual(labels, SHOPS.map(([name]) => name));
  assert.equal(new Set(labels).size, 18);
  const pos = objects['arcade goods'].geometry.attributes.position;
  for (const s of [-1,1]) for (const x of centers) for (const side of [-1,1]) {
    let stock = 0;
    for (let j = 0; j < pos.count; j++) {
      const dz = s*pos.getZ(j) - m(ARCADE.halfWidth) - 0.15;
      const dx = side*(pos.getX(j)-m(x));
      const dy = pos.getY(j) - LEVEL.arcade;
      if (dx > 1.12 && dx < 3.1 && dy > 0.91 && dy < 2.3 && dz > 0.1 && dz < 1) stock++;
    }
    assert.ok(stock > 50, 'missing stock at ' + [x,s,side]);
  }
});

test('the shoe stand clears the center door and has a brush resting on the shoe', () => {
  let bounds;
  const { station, brush, occupants } = shoeStand({addBox(...v) { bounds = v; }});
  assert.ok(bounds[2] < m(centers[1])-1);
  assert.ok(bounds[1] > -m(ARCADE.halfWidth));
  assert.equal(station.position.y, LEVEL.arcade);
  assert.equal(brush.parent, occupants);
  brush.geometry.computeBoundingBox();
  const bottom = brush.geometry.boundingBox.min.y + brush.position.y;
  assert.ok(Math.abs(bottom-0.729) < 0.01);
});
