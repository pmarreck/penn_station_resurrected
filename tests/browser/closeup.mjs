// Render ad hoc close-ups through the matched-camera hook, for inspecting
// details against photographs. Usage:
//   node tests/browser/closeup.mjs NAME '{"x":600,"z":-20,"eye":6,"heading":212,"pitch":30,"fov":60}' [WxH]
// Writes artifacts/closeups/NAME.png. Needs SITE_DIR (the built site).
import path from 'node:path';
import { mkdir } from 'node:fs/promises';
import { startServer } from '../support/serve.mjs';
import { launchChromium } from '../support/cdp.mjs';

const [name, specJson, size = '1200x900'] = process.argv.slice(2);
if (!name || !specJson) {
  console.error('usage: closeup.mjs NAME SPEC_JSON [WxH]');
  process.exit(2);
}
const [width, height] = size.split('x').map(Number);
const out = path.resolve('artifacts/closeups');
await mkdir(out, { recursive: true });
const server = await startServer(process.env.SITE_DIR, 0);
const chrome = await launchChromium({ width, height });
try {
  const page = await chrome.newPage();
  await page.init();
  await page.goto(server.url + '?test&quality=high&t=' + (process.env.PENN_TIME || '2026-06-21T18:00:00Z') + '&view=street&enter');
  await page.waitFor('window.__penn && (window.__penn.ready || window.__penn.errors.length)', { timeoutMs: 240000, intervalMs: 250 });
  await page.eval('window.__penn.setPlacards(false)');
  await page.eval('window.__penn.setPeople(false)');
  await page.eval(`window.__penn.matched(${specJson})`);
  const file = path.join(out, `${name}.png`);
  await page.screenshot(file);
  console.log(file);
} finally {
  await chrome.close();
  server.server.close();
}
