import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { siteModule } from '../support/site.mjs';

const { WalkWorld, WALKER, pointInPolygon } = await siteModule('js/core/walk.js');

function room() {
  // 20 m square room with a 1.2 m high stair rising eastward (toward -x) and
  // an upper landing, walled on the north side.
  const w = new WalkWorld();
  w.addRectFloor(0, 0, 20, 20, 0, 'ground');
  w.addRectFloor(-6, 0, 0, 20, { x: 0, z: 0, y: 0, gx: -0.2 }, 'stair'); // rises 0.2 m per m toward -x
  w.addRectFloor(-16, 0, -6, 20, 1.2, 'landing');
  w.addWall(-16, 20, 20, 20, -1, 10, 'north wall');
  return w;
}

test('point in polygon handles convex and concave shapes', () => {
  const sq = [[0, 0], [1, 0], [1, 1], [0, 1]];
  assert.equal(pointInPolygon(0.5, 0.5, sq), true);
  assert.equal(pointInPolygon(1.5, 0.5, sq), false);
  const ell = [[0, 0], [2, 0], [2, 1], [1, 1], [1, 2], [0, 2]];
  assert.equal(pointInPolygon(1.5, 1.5, ell), false);
  assert.equal(pointInPolygon(0.5, 1.5, ell), true);
});

test('walking on a level floor moves the full distance', () => {
  const w = room();
  const p = w.move({ x: 10, y: 0, z: 10 }, 3, 0);
  assert.ok(Math.abs(p.x - 13) < 1e-9);
  assert.equal(p.y, 0);
});

test('a wall stops the walker at its radius and lets it slide along', () => {
  const w = room();
  const p = w.move({ x: 10, y: 0, z: 18 }, 0, 5);
  assert.ok(p.z <= 20 - WALKER.radius + 1e-6, `z=${p.z}`);
  assert.ok(p.z > 19.5);
  const q = w.move({ x: 10, y: 0, z: 19.6 }, 3, 3);
  assert.ok(q.x > 12.9, 'slides along the wall');
  assert.ok(q.z <= 20 - WALKER.radius + 1e-6);
});

test('stairs lift the walker smoothly to the landing and back down', () => {
  const w = room();
  let p = { x: 2, y: 0, z: 10 };
  const heights = [];
  for (let i = 0; i < 40; i++) {
    p = w.move(p, -0.25, 0);
    heights.push(p.y);
  }
  assert.ok(Math.abs(p.y - 1.2) < 1e-9, `arrived at ${p.y}`);
  for (let i = 1; i < heights.length; i++) assert.ok(heights[i] >= heights[i - 1] - 1e-12, 'monotonic rise');
  for (let i = 0; i < 40; i++) p = w.move(p, 0.25, 0);
  assert.equal(p.y, 0);
});

test('the walker cannot step off the edge of the model or a drop', () => {
  const w = new WalkWorld();
  w.addRectFloor(0, 0, 10, 10, 0, 'platform');
  w.addRectFloor(10, 0, 14, 10, -1.2, 'track bed');
  const p = w.move({ x: 8, y: 0, z: 5 }, 5, 0);
  assert.ok(p.x <= 10 + 1e-9, `stopped at the platform edge, x=${p.x}`);
  assert.equal(p.y, 0);
  const q = w.move({ x: 8, y: 0, z: 5 }, 0, 20);
  assert.ok(q.z <= 10 + 1e-9);
});

test('columns are round obstacles', () => {
  const w = new WalkWorld();
  w.addRectFloor(-10, -10, 10, 10, 0);
  w.addCircle(0, 0, 0.5, 0, 10);
  const p = w.move({ x: -3, y: 0, z: 0 }, 3, 0);
  assert.ok(Math.hypot(p.x, p.z) >= 0.5 + WALKER.radius - 1e-6);
});

test('a low curb does not block but a balustrade does', () => {
  const w = new WalkWorld();
  w.addRectFloor(-10, -10, 10, 10, 0);
  w.addWall(0, -10, 0, 10, 0, 0.15, 'curb');
  w.addWall(5, -10, 5, 10, 0, 1.0, 'balustrade');
  const p = w.move({ x: -2, y: 0, z: 0 }, 10, 0);
  assert.ok(p.x > 4 && p.x <= 5 - WALKER.radius + 1e-6, `x=${p.x}`);
});

test('overlapping levels resolve to the floor nearest the walker', () => {
  const w = new WalkWorld();
  w.addRectFloor(0, 0, 10, 10, 0, 'concourse');
  w.addRectFloor(0, 0, 10, 10, -5.5, 'exit concourse');
  assert.equal(w.floorAt(5, 5, 0).floor.name, 'concourse');
  assert.equal(w.floorAt(5, 5, -5.5).floor.name, 'exit concourse');
  assert.equal(w.highestFloorAt(5, 5).floor.name, 'concourse');
});

test('a fast move cannot tunnel through a thin wall', () => {
  const w = new WalkWorld();
  w.addRectFloor(-50, -5, 50, 5, 0);
  w.addWall(0, -5, 0, 5, 0, 3);
  const p = w.move({ x: -1, y: 0, z: 0 }, 40, 0);
  assert.ok(p.x < 0, `x=${p.x}`);
});

const { People, hipHeight, legPose } = await siteModule('js/world/people.js');

test('walking and running knees bend forward, meet the ankle and plant each sole', () => {
  for (const run of [0, 0.25, 0.5, 0.75, 1]) {
    const contact = 0.5 - 0.15*run;
    let lift = 0, flex = 0;
    for (let i = 0; i <= 200; i++) {
      const phase = i/200, hip = hipHeight(phase,run);
      const p = legPose(phase,run,hip,false);
      const gap = Math.hypot(p.kneeZ-0.42*Math.sin(p.shin)-p.z, p.kneeY-0.42*Math.cos(p.shin)-p.y);
      assert.ok(gap < 1e-6, JSON.stringify({phase,run,gap}));
      assert.ok(p.shin >= p.thigh && p.y >= 0.075);
      if (phase <= contact) {
        assert.equal(p.y, 0.075);
        assert.ok(Math.abs(p.z + phase*0.68/contact - 0.34) < 1e-6);
      }
      lift = Math.max(lift,p.y-0.075);
      flex = Math.max(flex,p.shin-p.thigh);
    }
    assert.ok(lift > 0.12 + 0.14*run && flex > 0.8);
  }
});

test('the dress follows the head throughout a stride and its hem stays above the floor', async () => {
  const { LEVEL } = await siteModule('js/world/plan.js');
  const people = new People(new WalkWorld(), LEVEL, { count:60 });
  const a = people.agents.find(p => p.kind === 'walk' && p.woman);
  for (const p of people.agents) p.hidden = p !== a;
  Object.assign(a,{x:0, y:0, z:-3, heading:1.3});
  const {dress,skin,shoe} = people.mesh;
  dress.geometry.computeBoundingBox();
  const hem = dress.geometry.boundingBox.min.y;
  const body = new THREE.Matrix4(), head = new THREE.Matrix4(), boot = new THREE.Matrix4();
  let lo = Infinity, hi = -Infinity;
  for (let i=0; i<48; i++) {
    a.cycle = i/48;
    people._draw(true);
    assert.equal(dress.count,1);
    dress.getMatrixAt(0,body);
    skin.getMatrixAt(0,head);
    shoe.getMatrixAt(0,boot);
    const y = body.elements[13];
    lo = Math.min(lo,y);
    hi = Math.max(hi,y);
    assert.ok(Math.abs(head.elements[13] - y - 1.47*a.height) < 1e-6);
    assert.ok(y + hem*a.height > 0);
    assert.ok(Math.abs(body.elements[8] - a.height*Math.sin(a.heading)) < 1e-6);
    assert.ok(Math.abs(boot.elements[13] - head.elements[13]) > a.height);
  }
  assert.ok(hi-lo > 0.05);
  assert.equal(dress.instanceColor.version,1,'unchanged fabric needs only the initial color upload');
});

test('a level step resolves its floor once and still checks walls on a rise', () => {
  const w = room();
  const floor = w.floorAt.bind(w);
  let queries = 0;
  w.floorAt = (...args) => { queries++; return floor(...args); };
  w.move({x:1,y:0,z:1},0.05,0);
  assert.equal(queries,1);
  queries = 0;
  w.move({x:-1,y:0.2,z:1},-0.05,0);
  assert.equal(queries,2);
});
