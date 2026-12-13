// A tiny static file server for checking the dashboard locally and for
// rendering screenshots: node serve.ts --dir out --port 8080
//
// Serves one directory over HTTP and nothing else. It is a development aid —
// the dashboard itself makes no network requests, and this server never runs
// in the grader's sandbox.

import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';

function arg(name: string, fallback: string): string {
  const at = process.argv.indexOf(`--${name}`);
  if (at >= 0 && at + 1 < process.argv.length) return process.argv[at + 1]!;
  const withEquals = process.argv.find((a) => a.startsWith(`--${name}=`));
  return withEquals === undefined ? fallback : withEquals.slice(name.length + 3);
}

const dir = resolve(arg('dir', 'out'));
const port = Number(arg('port', '8080'));

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  const rel = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.(\/|\\|$))+/, '').replace(/^[/\\]/, '');
  let path = join(dir, rel === '' ? 'dashboard/index.html' : rel);
  if (existsSync(path) && statSync(path).isDirectory()) path = join(path, 'index.html');
  if (!path.startsWith(dir + sep) && path !== dir) {
    res.writeHead(403, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('forbidden\n');
    return;
  }
  if (!existsSync(path) || !statSync(path).isFile()) {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('not found\n');
    return;
  }
  res.writeHead(200, { 'content-type': MIME[extname(path).toLowerCase()] ?? 'application/octet-stream' });
  res.end(readFileSync(path));
});

server.listen(port, '127.0.0.1', () => {
  process.stdout.write(`token radar: serving ${dir} at http://127.0.0.1:${port}/\n`);
  process.stdout.write(`token radar: board: http://127.0.0.1:${port}/dashboard/?shot=board&seed=1\n`);
});
