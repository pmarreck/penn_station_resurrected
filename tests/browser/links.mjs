import assert from 'node:assert/strict';

const ready = p => p.waitFor('window.__penn?.ready',{ timeoutMs:240000, intervalMs:250 });
const state = p => p.eval('__penn.state()');
const address = async p => new URL(await p.eval('location.href'));

export async function navigation(chrome, url) {
  const p = await chrome.newPage();
  await p.init();
  await p.goto(url+'?test&enter&quality=low&era=1962&weather=rain&view=clockHall&t=2026-04-24T17:00:00Z#visit');
  await ready(p);
  const first = await state(p);
  const click = async name => p.eval(`(() => {
    document.querySelector('#menu-button').click();
    const link = document.querySelector('#destinations a[data-view="${name}"]');
    link.click();
    return link.href;
  })()`);
  const saved = await click('cassatt');
  const second = await state(p);
  assert.notDeepEqual(second, first);
  assert.equal((await address(p)).href, saved);
  const params = new URL(saved).searchParams;
  assert.equal(params.get('view'), 'cassatt');
  assert.equal(params.get('t'), '2026-04-24T17:00:00Z');
  assert.equal(params.get('era'), '1962');
  assert.equal(params.get('weather'), 'rain');
  assert.equal(new URL(saved).hash, '#visit');
  const length = await p.eval('history.length');
  await click('cassatt');
  assert.equal(await p.eval('history.length'), length);
  await p.eval('history.back()');
  await p.waitFor('document.title.startsWith("Under the concourse clocks")');
  assert.deepEqual(await state(p), first);
  await p.eval('history.forward()');
  await p.waitFor('document.title.startsWith("Alexander Johnston Cassatt")');
  assert.deepEqual(await state(p), second);
  const fresh = await chrome.newPage();
  await fresh.init();
  await fresh.goto(saved);
  await ready(fresh);
  assert.deepEqual(await state(fresh), second);
  assert.equal(await fresh.eval('__penn.weather'), 'rain');
  await click('souvenirs');
  assert.equal((await address(p)).searchParams.get('view'),'souvenirs');
  await p.eval("document.getElementById('watch-arrival').click()");
  const arrival = await address(p);
  assert.equal(arrival.searchParams.get('view'),'platform');
  assert.notEqual(arrival.searchParams.get('t'),params.get('t'));
  for (const page of [p,fresh]) assert.deepEqual(await page.eval('__penn.errors'), []);
}

export async function mapBookmark(page, chrome) {
  const url = await address(page);
  assert.equal(url.searchParams.get('view'), 'map');
  const fresh = await chrome.newPage();
  await fresh.init();
  await fresh.goto(url.href);
  await ready(fresh);
  assert.deepEqual(await state(fresh), await state(page));
  await fresh.eval("document.querySelector('#destinations a[data-view=gate]').click()");
  assert.equal((await address(fresh)).searchParams.has('point'), false);
}

export async function card(page) {
  // Parse the initial response as a crawler would, without executing the app.
  const result = await page.eval(`(async () => {
    const response = await fetch(location.href, {credentials:'omit'});
    const d = new DOMParser().parseFromString(await response.text(), 'text/html');
    const meta = name => [...d.querySelectorAll('meta')].filter(m => (m.name || m.getAttribute('property')) === name).map(m => m.content);
    const icons = [...d.querySelectorAll('link[rel*=icon]')].map(l => l.getAttribute('href'));
    const manifestURL = new URL(d.querySelector('link[rel=manifest]').getAttribute('href'), location.href);
    const manifestResponse = await fetch(manifestURL);
    const manifest = await manifestResponse.json();
    const app = {
      title:meta('apple-mobile-web-app-title')[0],
      type:manifestResponse.headers.get('content-type').split(';')[0], manifest,
      roots:['id','scope','start_url'].map(k=>new URL(manifest[k],manifestURL).href),
      root:new URL('./',location.href).href
    };
    const images = meta('og:image');
    const files = [];
    for (const ref of [...icons,...images,...manifest.icons.map(i=>new URL(i.src,manifestURL))]) {
      const url = new URL(ref,location.href);
      const r = await fetch(url.pathname + url.search, {credentials:'omit'});
      if(!r.ok) throw Error('Missing asset '+ref);
      const mime = r.headers.get('Content-Type').split(';')[0];
      const img = new Image();
      img.src = url.pathname + url.search;
      await img.decode();
      files.push([mime,img.naturalWidth,img.naturalHeight]);
    }
    return {app,files,images, title:d.title, description:meta('description')[0],
      tags:Object.fromEntries(['og:url','og:title','og:description','og:type','og:image:alt','og:image:width','og:image:height','twitter:card','twitter:title','twitter:description','twitter:image','twitter:image:alt'].map(k=>[k,meta(k)[0]]))};
  })()`);
  const { tags, files, images, app } = result;
  assert.equal(app.title,'Old Penn Station Live');
  assert.equal(app.type,'application/manifest+json');
  assert.equal(app.manifest.name,app.title);
  assert.equal(app.manifest.display,'standalone');
  assert.deepEqual(app.roots,[app.root,app.root,app.root]);
  for(const {url} of app.manifest.shortcuts) {
    const dest=new URL(url,app.root);
    assert.equal(dest.origin+dest.pathname,app.root);
    assert.ok((await page.eval('window.__penn.viewpoints()')).includes(dest.searchParams.get('view')));
  }
  assert.deepEqual(app.manifest.icons.map(i=>i.purpose),['any','any','maskable']);
  assert.deepEqual(files.slice(5),[['image/png',192,192],['image/png',512,512],['image/png',512,512]]);
  const base = 'https://pmarreck.github.io/penn_station_resurrected/';
  assert.equal(tags['og:url'],base);
  assert.equal(tags['og:type'],'website');
  assert.equal(tags['twitter:card'],'summary_large_image');
  for (const prefix of ['og','twitter']) {
    assert.equal(tags[prefix+':title'],result.title);
    assert.equal(tags[prefix+':description'],result.description);
    assert.ok(tags[prefix+':image:alt']?.length);
  }
  assert.deepEqual(images,[base+'concourse.jxl',base+'concourse.webp']);
  assert.equal(tags['twitter:image'],images[1]);
  assert.deepEqual(files.slice(0,3),[['image/png',32,32],['image/svg+xml',64,64],['image/png',180,180]]);
  assert.deepEqual(files[3],['image/jxl',1200,630]);
  assert.deepEqual(files[4],['image/webp',Number(tags['og:image:width']),Number(tags['og:image:height'])]);
}

// Exercise the production render loop. Walk a fixed number of simulation
// steps before yielding, so a busy renderer cannot change the destination.
export async function walkingLink(chrome, url) {
  const page = await chrome.newPage();
  await page.init();
  await page.goto(url+'?enter&view=loggia&quality=low&t=2026-06-21T19:00:00Z');
  await ready(page);
  const count = await page.eval('history.length');
  await page.eval(`(() => {
    document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW',bubbles:true}));
    __penn.advance(4.5,90,false);
    document.activeElement.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW',bubbles:true}));
    __penn.advance(3,60,false);
  })()`);
  await page.waitFor('new URL(location.href).searchParams.get("view")==="walk"');
  const walked = await address(page);
  assert.deepEqual(await page.eval('__penn.errors'),[]);
  assert.match((await state(page)).floor,/grand stair/);
  await page.eval('__penn.look(-1.29,-0.32)');
  await page.waitFor('new URL(location.href).searchParams.get("point")?.split(",")[3]==="-1.29"');
  await page.eval(`__penn.look(-1.29, -0.42); document.activeElement.dispatchEvent(new KeyboardEvent("keydown", {code:"Escape", bubbles:true}))`);
  const turned = await address(page);
  assert.equal(turned.searchParams.get("point").split(",")[4],"-0.42");
  assert.notEqual(turned.href, walked.href);
  assert.equal(await page.eval('history.length'),count);
  const from = await state(page);
  await page.send('Page.close');
  const fresh = await chrome.newPage();
  await fresh.init();
  await fresh.goto(turned.href);
  await ready(fresh);
  const to = await state(fresh);
  assert.equal(to.floor,from.floor);
  for(const k of ['x','y','z','yaw','pitch']) assert.ok(Math.abs(to[k]-from[k])<0.00002,k);
  assert.deepEqual(await fresh.eval('__penn.errors'),[]);
  await fresh.send('Page.close');
}

export async function placardLinks(page) {
  await page.eval(`__penn.view('cassatt'); document.querySelector('#placard details').open=true`);
  const escape = async () => {
    await page.key('keyDown','Escape','Escape',27);
    await page.key('keyUp','Escape','Escape',27);
    await page.eval('__penn.advance(0.01,1,false)');
  };
  await escape();
  const card = await page.eval(`(() => {
    const links=[...document.querySelectorAll('.placard-sources a')];
    const link=links.find(a=>a.textContent.includes('p. 13'));
    if(!link) return {};
    link.scrollIntoView({block:'nearest'});
    const r=link.getBoundingClientRect();
    const hit=document.elementFromPoint(r.left+8,r.top+8);
    return {url:link.href,clickable:hit===link,external:links.every(a=>
      a.protocol==='https:' && a.target==='_blank' && a.relList.contains('noopener'))};
  })()`);
  assert.ok(card.clickable && card.external,JSON.stringify(card));
  assert.match(card.url,/\.pdf#page=31$/);
  if(await page.eval('!document.getElementById("menu").hidden')) await escape();
}
