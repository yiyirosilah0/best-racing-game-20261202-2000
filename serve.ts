// Ember Circuit — a tiny static server for playtesting the game.
// Serves the repository root (game/ and screenshots/) on port 8080 so
// the game can be played in a desktop browser at
// http://localhost:8080/game/ . Node 22, standard library only.
//
//   node serve.ts

import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';

const ROOT = process.cwd();
const PORT = 8080;

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

const server = createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url ?? '/').split('?')[0]);
  const safe = normalize(join(ROOT, urlPath)).replace(/\\/g, '/');
  if (!safe.startsWith(ROOT.replace(/\\/g, '/'))) {
    res.writeHead(403);
    res.end('forbidden');
    return;
  }
  let file = safe;
  if (existsSync(file) && statSync(file).isDirectory()) {
    file = join(file, 'index.html');
  }
  if (!existsSync(file)) {
    res.writeHead(404);
    res.end('not found');
    return;
  }
  res.writeHead(200, {
    'Content-Type': TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream',
  });
  res.end(readFileSync(file));
});

server.listen(PORT, () => {
  console.log(`ember-circuit: serving ${ROOT} at http://localhost:${PORT}/game/`);
});
