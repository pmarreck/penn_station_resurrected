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
