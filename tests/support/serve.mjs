// Minimal static server that mounts the built site at the same subpath GitHub
// Pages uses for a project site, so relative-path mistakes show up locally.
//   node tests/support/serve.mjs SITE_DIR [port]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

export const SUBPATH = '/penn_station_resurrected/';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jxl': 'image/jxl',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ogg': 'audio/ogg',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.txt': 'text/plain; charset=utf-8',
  '': 'application/octet-stream',
};

export function startServer(siteDir, port = 0) {
  const root = path.resolve(siteDir);
  const requests = [];
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    let p = decodeURIComponent(url.pathname);
    requests.push(p);
    if (p === '/' || p === SUBPATH.slice(0, -1)) {
      res.writeHead(302, { Location: SUBPATH });
      res.end();
      return;
    }
    if (!p.startsWith(SUBPATH)) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('outside the project subpath\n');
      return;
    }
    p = p.slice(SUBPATH.length);
    if (p === '' || p.endsWith('/')) p += 'index.html';
    const file = path.resolve(root, p);
    if (!file.startsWith(root + path.sep)) {
      res.writeHead(403);
      res.end();
      return;
    }
    fs.readFile(file, (err, data) => {
      if (err) {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('not found\n');
        return;
      }
      res.writeHead(200, {
        'Content-Type': TYPES[path.extname(file).toLowerCase()] || TYPES[''],
        'Cache-Control': 'no-store',
      });
      res.end(data);
    });
  });
  return new Promise((resolve) => {
    server.listen(port, '127.0.0.1', () => {
      const { port: actual } = server.address();
      resolve({ server, port: actual, url: `http://127.0.0.1:${actual}${SUBPATH}`, requests });
    });
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [, , siteDir, port] = process.argv;
  if (!siteDir) {
    console.error('usage: serve.mjs SITE_DIR [port]');
    process.exit(2);
  }
  const { url } = await startServer(siteDir, Number(port || 8410));
  console.log(`Serving ${siteDir}\nOpen ${url}`);
}
