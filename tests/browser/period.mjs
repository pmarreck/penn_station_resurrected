import assert from 'node:assert/strict';
import path from 'node:path';

const foot = (x,z) => ({x:x*0.3048,z:z*0.3048});
export async function incoming(page,walkRoute) {
  await page.eval("__penn.view('incoming')");
  await page.eval("__penn.visit(605,137,'concourse')");
  const north = await walkRoute(page,[foot(605,109)]);
  assert.ok(north.floors.has('stair to incoming trains'));
  assert.equal(north.s.floor,'exit concourse');
  const up = await walkRoute(page,[foot(605,137)]);
  assert.equal(up.s.floor,'concourse');
  await page.eval("__penn.view('incoming')");
  const down = await walkRoute(page,[foot(605,-109)]);
  assert.ok(down.floors.has('stair to incoming trains'));
  assert.equal(down.s.floor,'exit concourse');
  const back = await walkRoute(page,[foot(605,-137)]);
  assert.ok(back.floors.has('stair to incoming trains'));
  assert.equal(back.s.floor,'concourse');
}

export async function photographed(chrome,url,out,walkRoute,limits) {
  const p=await chrome.newPage();
  await p.init();
  await p.goto(url+'?test&view=clockHall&quality=medium&era=1962&enter&t=2026-04-24T16:43:00Z');
  await p.waitFor('window.__penn?.ready || window.__penn?.errors.length',{timeoutMs:240000,intervalMs:250});
  const read = expr => p.eval('window.__penn.'+expr);
  assert.deepEqual(await read('errors'),[]);
  assert.equal(await read('bulbs'),'11:43');
  const times = () => p.eval('[document.getElementById("ny-time").innerText,document.getElementById("station-time").hidden,document.getElementById("station-time").innerText]');
  assert.deepEqual(await times(), ['Ⅱ 12:43 PM EDT',false,'Station 11:43 AM EST']);
  assert.equal(await read('stats.clocks'),10);
  assert.equal(await p.eval('document.getElementById("era").value'),'1962');
  for(const v of ['clockHall','counter','souvenirs','stairRide','incoming','capitals','descent','stairView','crossRail']) {
    await read("view('"+v+"')");
    await p.screenshot(path.join(out,v+'-1962.png'));
    const {triangles,calls}=await read('frameStats()');
    assert.ok(triangles<=limits.triangles && calls<=limits.calls,v+' '+triangles+' triangles and '+calls+' calls');
  }
  await read('setTime("2026-04-24T17:00:00Z")');
  assert.equal(await read('bulbs'),'12:00');
  await read('setTime("2026-06-21T19:00:00Z")');
  assert.equal(await read('bulbs'),' 2:00');
  assert.deepEqual(await times(), ['Ⅱ 3:00 PM EDT',false,'Station 2:00 PM EST']);
  await read('setTime("2026-12-16T20:00:00Z")');
  assert.deepEqual(await times(), ['Ⅱ 3:00 PM EST',true,'']);
  await read('setTime("2026-04-24T17:00:00Z")');
  await incoming(p,walkRoute);
  const advance = t=>read('advance('+t+','+(t*16)+',false)');
  const pause = ()=>p.eval('document.getElementById("time-pause").click()');
  for (const [z,from,to,way,landing] of [[2.3,327,334,'down','general waiting room'],[-2.3,380,372,'up','loggia']]) {
    await read('visit('+from+','+z+',"'+(z>0?'arcade':'waitingRoom')+'")');
    const trip=await walkRoute(p,[foot(to,z)]);
    assert.equal(trip.s.floor,'grand stair escalator '+way);
    const still=await advance(3);
    assert.ok(Math.abs((await advance(1)).x-still.x)<0.001);
    await pause();
    const rider=await advance(4);
    assert.ok(Math.abs(rider.x-still.x-1.68*Math.sign(z))<0.005);
    assert.ok((still.y-rider.y)*Math.sign(z)>0.7);
    assert.equal((await advance(37)).floor,landing);
    await pause();
  }
  assert.deepEqual(await read('errors'),[]);
}
