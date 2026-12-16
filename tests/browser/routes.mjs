import assert from 'node:assert/strict';

const ft = (x,z) => ({ x: x * 0.3048, z: z * 0.3048 });

export async function serviceBays(page, walkRoute) {
  for (const side of [-1,1]) {
    await page.eval(`window.__penn.visit(428, ${side * 90}, 'waitingRoom')`);
    const { s } = await walkRoute(page, [ft(473, side * 90)]);
    assert.equal(s.floor, side > 0 ? "men's waiting room" : "women's waiting room");
    const back = await walkRoute(page, [ft(450, side * 90), ft(370, side * 90)]);
    assert.equal(back.s.floor, 'general waiting room');
    // Walk straight at the service window. The person should be stopped
    // by the counter and never enter the space occupied by the clerk.
    await page.eval('window.__penn.look(Math.PI/2, 0, false)');
    await page.key('keyDown','w','KeyW',87);
    const end = await page.eval('window.__penn.advance(7, 140, false)');
    await page.key('keyUp','w','KeyW',87);
    assert.ok(end.x > ft(351,0).x && end.x < ft(353,0).x, JSON.stringify(end));
  }
}

export async function streetStairs(page, walkRoute) {
  for (const side of [-1,1]) {
    const point = (x,z) => ft(x,side*z);
    await page.eval(`window.__penn.visit(597, ${side * 132}, 'concourse')`);
    const climb = await walkRoute(page, [point(597,158),point(605,158),point(605,226)]);
    assert.ok(climb.floors.has('upper street stair'));
    assert.equal(climb.s.floor, 'West ' + (side > 0 ? '33rd' : '31st') + ' Street sidewalk');
    assert.equal(climb.s.y,0);
    const back = await walkRoute(page, [point(605,158),point(597,158),point(597,132)]);
    assert.equal(back.s.floor, 'concourse');
  }
}

export async function movingStair(page, walkRoute) {
  await page.eval("window.__penn.visit(588, 30, 'exitConcourse')");
  const trip = await walkRoute(page,[ft(588,263),ft(407.3,263),ft(407.3,305)]);
  assert.ok(trip.floors.has('exit concourse, 34th Street'));
  assert.match(trip.s.floor,/moving stair/);
  const advance = t => page.eval(`window.__penn.advance(${t}, ${t*12}, false)`);
  const start = await advance(3); // coast to rest
  const stopped = await advance(2);
  assert.ok(Math.abs(stopped.z-start.z)<0.001, 'paused stair carries nobody');
  const toggle = () => page.eval("document.getElementById('time-pause').click()");
  await toggle();
  try {
    const riding = await advance(5);
    assert.ok(Math.abs(riding.z-stopped.z-2.1)<0.005 && riding.y > stopped.y+1.1, JSON.stringify(riding));
    const top = await advance(35);
    assert.equal(top.floor, 'private street sidewalk');
    assert.equal(top.y, 0);
  } finally {
    await toggle();
  }
  const outside = await walkRoute(page, [ft(407.3,362),ft(420,362),ft(420,287)]);
  assert.equal(outside.s.floor, 'West 33rd Street sidewalk');
}

// Step through both rows of gates, beyond the landing and onto the
// platform. Return up the same flight to detect one-way obstructions.
export async function departures(page, walkRoute) {
  for (const [gate,dir] of [[558,-1],[655,1]]) for (const [number,z] of [[6,0],[5,-56],[7,56]]) {
    const point = distance => ft(gate + dir*distance,z);
    if (number === 6 && dir === -1) {
      const start = await page.eval("__penn.view('gate')");
      assert.equal(start.floor,'concourse');
      assert.ok(Math.abs(start.z) < 0.1 && Math.cos(start.yaw) < 0.01 && Math.sin(start.yaw)>0.99);
    } else {
      await page.eval(`__penn.visit(${gate-dir*12},${z},'concourse')`);
    }
    const trip = await walkRoute(page,[point(51)]);
    assert.ok(trip.floors.has('stair to platform '+number) && trip.floors.has('stair landing'));
    assert.equal(trip.s.floor,'platform '+number);
    const back = await walkRoute(page,[point(-9)]);
    assert.equal(back.s.floor,'concourse');
  }
}
