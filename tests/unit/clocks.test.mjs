import { test } from 'node:test';
import assert from 'node:assert/strict';
import { siteModule } from '../support/site.mjs';

const { departureOffset } = await siteModule('js/world/clocks.js');

test('indicator departures fall on five-minute marks, eight to fifty minutes ahead', () => {
  for (let gate = 0; gate < 11; gate++) {
    for (let s = 0; s < 86400; s += 97) {
      const off = departureOffset(gate, s);
      const target = s / 60 + off;
      assert.ok(Math.abs(target / 5 - Math.round(target / 5)) < 1e-9, `gate ${gate} at ${s}s shows ${target} min`);
      assert.ok(off >= 8 && off < 54, `gate ${gate} lead ${off}`);
    }
  }
});

test('different gates show different departures', () => {
  const s = 10 * 3600;
  const shown = new Set(Array.from({ length: 11 }, (_, g) => departureOffset(g, s)));
  assert.ok(shown.size >= 6, `only ${shown.size} distinct departures`);
});

test('indicators show departures as twelve-hour numerals', async () => {
  const { shownTime } = await siteModule('js/world/indicators.js');
  assert.equal(shownTime(0), '12 00');
  assert.equal(shownTime(9 * 60 + 5), '9 05');
  assert.equal(shownTime(16 * 60 + 35), '4 35');
  assert.equal(shownTime(24 * 60 + 10), '12 10');
});

const { SERVICES, nextBoardTime, serviceAt, watchIn } = await siteModule('js/core/services.js');

test('each open platform has a fixed card until departure, including the midnight service', () => {
  for (const service of SERVICES) {
    const gate=service.platform-1;
    const time=service.minute*60;
    const board=s => nextBoardTime(gate,s,departureOffset(gate,0));
    for (let dt=-899; dt<0; dt++) {
      assert.equal(board(86400+time+dt),service.minute);
    }
    assert.equal(board(time),service.minute+15);
    assert.equal(serviceAt(service,time-470).state,'arriving');
    assert.equal(serviceAt(service,time-420).state,'boarding');
    assert.equal(serviceAt(service,time-20).call.startsWith('All aboard'),true);
    assert.equal(serviceAt(service,time-12).call,null);
    assert.equal(serviceAt(service,time).state,'departing');
    assert.equal(serviceAt(service,time+50).state,'away');
    for (let dt=-469;dt<50;dt++) {
      const run=serviceAt(service,time+dt);
      const previous=serviceAt(service,time+dt-1);
      assert.ok(run.shift>=previous.shift);
      assert.ok(Math.abs(run.speed-previous.speed)<0.13);
      assert.deepEqual(run,serviceAt(service,time+dt+86400));
    }
  }
});

test('arrival and call shortcuts select the next demonstration from any station minute', () => {
  const service = SERVICES.find(s=>s.platform===6);
  for (let seconds=0;seconds<86400;seconds+=60) {
    assert.equal(serviceAt(service,seconds+watchIn(seconds,true)).state,'arriving');
    assert.equal(serviceAt(service,seconds+watchIn(seconds,false)).until,25);
  }
});

test('platform calls use local voices only, once per call, and stop on pause', async () => {
  const { TrainCalls } = await siteModule('js/ui/train-calls.js');
  const local = { lang:'en-US', localService:true };
  const remote = { lang:'en-US', localService:false };
  const spoken = [];
  const view = Object.create(TrainCalls.prototype);
  view.caption = {};
  view.toggle = {checked:true};
  view.speech = {
    getVoices: () => [remote],
    speak: call => spoken.push([call.text,call.voice]),
    cancel: () => spoken.push('canceled'),
  };
  const hud = {paused:false, hidden:false, menuOpen:false};
  const say = () => view.update([{...serviceAt(SERVICES[1],-18),z:4}],{z:1},'platform',hud,{sound:true,people:true},true);
  try {
    globalThis.document={hidden:false};
    globalThis.SpeechSynthesisUtterance=class { constructor(text) { this.text=text; } };
    say();
    assert.equal(view.caption.hidden,false);
    assert.deepEqual(spoken,[]);
    view.speech.getVoices = () => [remote,local];
    say(); say();
    hud.paused=true;
    say();
    assert.deepEqual(spoken,[['All aboard for Atlantic City!',local],'canceled']);
    view.toggle.checked=false;
    say();
    assert.equal(view.caption.hidden,true);
  } finally {
    delete globalThis.document;
    delete globalThis.SpeechSynthesisUtterance;
  }
});

test('a completed call is neither canceled nor repeated by fractional clock drift', async () => {
  const { TrainCalls } = await siteModule('js/ui/train-calls.js');
  const { useClips } = await siteModule('js/audio/platform-call.js');
  assert.ok(useClips('Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15) Gecko Firefox/159.0'));
  assert.ok(!useClips('Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15) Version/26 Safari/605.1'));
  const spoken = [];
  const view = Object.create(TrainCalls.prototype);
  view.caption = {};
  view.toggle = {checked:true};
  view.speech = {
    getVoices: () => [{lang:'en-US',localService:true}],
    speak: call => spoken.push(call),
    cancel: () => assert.fail('already finished'),
  };
  const say = seconds => view.update([{...serviceAt(SERVICES[1],seconds),z:4}],{z:1},'platform',{},{sound:true,people:true},true);
  try {
    globalThis.document={hidden:false};
    globalThis.SpeechSynthesisUtterance=class { constructor(text) { this.text=text; } };
    say(881);
    spoken[0].onend();
    for(let i=882000;i<888000;i++) say(i/1000);
    say(889);
    assert.equal(spoken.length,1);
    assert.equal(view.caption.hidden,true);
  } finally {
    delete globalThis.document;
    delete globalThis.SpeechSynthesisUtterance;
  }
});
