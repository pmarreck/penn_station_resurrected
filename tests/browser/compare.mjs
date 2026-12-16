// Matched-camera comparison: render each view in matched-views.json at the
// photograph's aspect and field of view, and place it beside a local copy
// of the archival photograph when one exists. A tool for refining the model,
// not a pass/fail test.
//   SITE_DIR=... node tests/browser/compare.mjs [name ...]
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { startServer } from '../support/serve.mjs';
import { launchChromium } from '../support/cdp.mjs';

const SITE = process.env.SITE_DIR;
const OUT = path.resolve(process.env.COMPARE_DIR || 'artifacts/compare');
const PHOTOS = path.resolve(process.env.PHOTO_DIR || '.local/references/hires');
const spec = JSON.parse(await fs.readFile(new URL('./matched-views.json', import.meta.url), 'utf8'));
const only = process.argv.slice(2);
const H = 900;

await fs.mkdir(OUT, { recursive: true });
const server = await startServer(SITE, 0);
const chrome = await launchChromium({ width: 1400, height: H });
try {
  const page = await chrome.newPage();
  await page.init();
  await page.goto(server.url + '?test&quality=high&t=' + (process.env.PENN_TIME || '2026-06-21T19:00:00Z') + '&view=street');
  await page.waitFor('window.__penn && window.__penn.ready', { timeoutMs: 240000, intervalMs: 250 });
  await page.eval('window.__penn.setPlacards(false)');
  await page.eval('window.__penn.setPeople(false)');
  await page.eval('window.__penn.enter()');
  for (const v of spec.views) {
    if (only.length && !only.includes(v.name)) continue;
    const width = Math.round(H * v.aspect);
    await page.send('Emulation.setDeviceMetricsOverride', { width, height: H, deviceScaleFactor: 1, mobile: false });
    await page.eval('window.dispatchEvent(new Event("resize"))');
    await page.eval(`window.__penn.matched(${JSON.stringify(v.camera)})`);
    const model = await page.screenshot(path.join(OUT, `${v.name}-model.png`));
    const photo = path.join(PHOTOS, `${v.item}-2400.jpg`);
    const alt = path.resolve('.local/references/more', `${v.item}.jpg`);
    const src = existsSync(photo) ? photo : existsSync(alt) ? alt : null;
    if (src) {
      execFileSync('magick', [src, '-resize', `x${H}`, model, '+append', path.join(OUT, `${v.name}.png`)]);
      console.log(`${v.name}: ${path.relative(process.cwd(), path.join(OUT, v.name + '.png'))}`);
    } else {
      console.log(`${v.name}: model only (no local photograph ${v.item})`);
    }
  }
} finally {
  await chrome.close();
  server.server.close();
}
