// A small Chrome DevTools Protocol client: launches headless Chromium and
// talks to one page over the built-in WebSocket. No browser automation
// package is needed.
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

async function waitFor(fn, { timeoutMs = 30000, intervalMs = 50, what = 'condition' } = {}) {
  const until = Date.now() + timeoutMs;
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() > until) throw new Error(`timed out waiting for ${what}`);
    await new Promise((r) => setTimeout(r, intervalMs));
  }
}

// Kill every process in a process group; a group already gone is fine.
export function killGroup(pgid, signal = 'SIGKILL') {
  try { process.kill(-pgid, signal); } catch (e) { if (e.code !== 'ESRCH') throw e; }
}

// Whether any live process remains in a process group. On Linux, read each
// process's state and group from /proc and ignore zombies, which can no
// longer do anything; elsewhere, ask the kernel whether the group exists.
export function groupAlive(pgid) {
  if (existsSync('/proc/self/stat')) {
    for (const name of readdirSync('/proc')) {
      if (!/^\d+$/.test(name)) continue;
      let stat;
      try { stat = readFileSync(`/proc/${name}/stat`, 'utf8'); } catch { continue; }   // exited meanwhile
      // Fields after the parenthesized command: state, ppid, pgrp, ...
      const [state, , pgrp] = stat.slice(stat.lastIndexOf(')') + 2).split(' ');
      if (Number(pgrp) === pgid && state !== 'Z' && state !== 'X') return true;
    }
    return false;
  }
  try { process.kill(-pgid, 0); return true; } catch (e) { if (e.code === 'ESRCH') return false; throw e; }
}

export async function launchChromium({ width = 1280, height = 800, gpu = process.env.PENN_GPU || 'swiftshader' } = {}) {
  const userDataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'penn-chromium-'));
  // Inside the Nix build sandbox Chromium cannot create its own sandbox.
  const sandboxArgs = process.env.PENN_NO_SANDBOX ? ['--no-sandbox', '--disable-dev-shm-usage'] : [];
  const gpuArgs = gpu === 'swiftshader'
    ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
    : ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=' + gpu];
  const args = [
    // An ephemeral profile has no reason to unlock the desktop keyring.
    // A locked Secret Service can stall the very first loopback request.
    '--password-store=basic',
    '--headless=new',
    `--user-data-dir=${userDataDir}`,
    '--remote-debugging-port=0',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-background-networking',
    '--disable-component-update',
    '--disable-extensions',
    '--disable-sync',
    '--mute-audio',
    '--autoplay-policy=no-user-gesture-required',
    `--window-size=${width},${height}`,
    ...gpuArgs,
    ...sandboxArgs,
    'about:blank',
  ];
  // Chromium leads its own process group, so close() can stop and wait for
  // every helper process with it. Should this script exit any other way,
  // the group is killed so no Chromium outlives it.
  const proc = spawn('chromium', args, { stdio: ['ignore', 'ignore', 'pipe'], detached: true });
  const killOnExit = () => killGroup(proc.pid);
  process.on('exit', killOnExit);
  let stderr = '';
  proc.stderr.on('data', (d) => { stderr += d; if (stderr.length > 20000) stderr = stderr.slice(-20000); });
  const portFile = path.join(userDataDir, 'DevToolsActivePort');
  const text = await waitFor(async () => (existsSync(portFile) ? (await fs.readFile(portFile, 'utf8')) : null), {
    what: 'Chromium DevTools port', timeoutMs: 180000,   // a backstop for a hung start, not a speed check
  }).catch((e) => { killGroup(proc.pid); throw new Error(`${e.message}\n${stderr}`); });
  const [port, wsPath] = text.trim().split('\n');
  const browser = new CDP(`ws://127.0.0.1:${port}${wsPath}`);
  await browser.open();
  return {
    browser,
    pid: proc.pid,
    userDataDir,
    stderr: () => stderr,
    async newPage() {
      const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' });
      const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
      return new Page(browser, sessionId, { width, height });
    },
    // Shut Chromium down and remove its profile. The profile can go only once
    // nothing is left that could write into it: the browser and every helper
    // process it started (GPU, network, renderers), all of which share its
    // process group. Ask the browser to close, and if it has not exited within
    // `graceMs` (a backstop for a hang, not a speed check), kill the group;
    // then kill any helper still shutting down and wait until none remains.
    // An earlier version gave up after 5 s, killed only the browser and
    // removed the profile at once, while the browser and its helpers could
    // still be writing to it (ENOTEMPTY in a loaded build sandbox).
    async close({ graceMs = 60000 } = {}) {
      const exited = new Promise((r) => { if (proc.exitCode !== null || proc.signalCode !== null) r(); else proc.once('exit', r); });
      browser.send('Browser.close').catch(() => { /* the browser may be gone or hung; its exit is what counts */ });
      let timer;
      const inTime = await Promise.race([exited.then(() => true), new Promise((r) => { timer = setTimeout(() => r(false), graceMs); })]);
      clearTimeout(timer);
      if (!inTime) { killGroup(proc.pid); await exited; }
      browser.close();
      killGroup(proc.pid);
      await waitFor(() => !groupAlive(proc.pid), { what: 'Chromium helper processes to exit', timeoutMs: 60000 });
      process.off('exit', killOnExit);
      await fs.rm(userDataDir, { recursive: true, force: true });
    },
  };
}

class CDP {
  constructor(url) {
    this.url = url;
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Set();
  }
  open() {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(this.url);
      this.ws.onopen = () => resolve();
      this.ws.onerror = (e) => reject(new Error(`CDP socket error: ${e.message || e}`));
      // A closed socket answers nothing more: fail what is still waiting
      // instead of leaving it to hang.
      this.ws.onclose = () => {
        for (const { reject: bad, method } of this.pending.values()) bad(new Error(`${method}: the DevTools connection closed`));
        this.pending.clear();
      };
      this.ws.onmessage = (ev) => {
        const msg = JSON.parse(ev.data);
        if (msg.id && this.pending.has(msg.id)) {
          const { resolve: ok, reject: bad, method } = this.pending.get(msg.id);
          this.pending.delete(msg.id);
          if (msg.error) bad(new Error(`${method}: ${msg.error.message}`));
          else ok(msg.result);
        } else if (msg.method) {
          for (const l of this.listeners) l(msg);
        }
      };
    });
  }
  send(method, params = {}, sessionId) {
    const id = this.nextId++;
    const payload = { id, method, params };
    if (sessionId) payload.sessionId = sessionId;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject, method });
      this.ws.send(JSON.stringify(payload));
    });
  }
  close() {
    try { this.ws.close(); } catch { /* ignore */ }
  }
}

export class Page {
  constructor(cdp, sessionId, size) {
    this.cdp = cdp;
    this.sessionId = sessionId;
    this.size = size;
    this.console = [];
    this.exceptions = [];
    this.failedRequests = [];
    cdp.listeners.add((msg) => {
      if (msg.sessionId !== sessionId) return;
      if (msg.method === 'Runtime.consoleAPICalled') {
        const text = msg.params.args.map((a) => a.value ?? a.description ?? '').join(' ');
        this.console.push({ type: msg.params.type, text });
      } else if (msg.method === 'Runtime.exceptionThrown') {
        const d = msg.params.exceptionDetails;
        this.exceptions.push(`${d.text} ${d.exception?.description ?? ''}`.trim());
      } else if (msg.method === 'Network.loadingFailed') {
        this.failedRequests.push(msg.params);
      } else if (msg.method === 'Network.responseReceived') {
        const r = msg.params.response;
        if (r.status >= 400) this.failedRequests.push({ url: r.url, status: r.status });
      }
    });
  }
  send(method, params) {
    return this.cdp.send(method, params, this.sessionId);
  }
  async init() {
    await this.send('Runtime.enable');
    await this.send('Network.enable');
    await this.send('Page.enable');
    await this.send('Emulation.setDeviceMetricsOverride', {
      width: this.size.width, height: this.size.height, deviceScaleFactor: 1, mobile: false,
    });
  }
  async goto(url) {
    await this.send('Page.navigate', { url });
  }
  async eval(expression, { awaitPromise = true, timeoutMs } = {}) {
    const res = await this.send('Runtime.evaluate', { expression, awaitPromise, returnByValue: true, timeout: timeoutMs });
    if (res.exceptionDetails) {
      throw new Error(`page eval failed: ${res.exceptionDetails.exception?.description ?? res.exceptionDetails.text}`);
    }
    return res.result.value;
  }
  async waitFor(expression, opts) {
    return waitFor(() => this.eval(expression).catch(() => false), { what: expression, ...opts });
  }
  async screenshot(file) {
    const { data } = await this.send('Page.captureScreenshot', { format: 'png' });
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, Buffer.from(data, 'base64'));
    return file;
  }
  async key(type, key, code, keyCode) {
    await this.send('Input.dispatchKeyEvent', { type, key, code, windowsVirtualKeyCode: keyCode, nativeVirtualKeyCode: keyCode });
  }
  async touch(type, points) {
    await this.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map((p, i) => ({ x: p.x, y: p.y, id: p.id ?? i, radiusX: 8, radiusY: 8, force: 1 })),
    });
  }
  async mouse(type, x, y, extra = {}) {
    await this.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, ...extra });
  }
}
