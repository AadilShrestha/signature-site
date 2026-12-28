// node serve.mjs <folder> [port]   local only, gzip, no directory listing
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
const ROOT = path.resolve(process.argv[2] || '.'),
  PORT = +(process.argv[3] || 4800);
const T = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml',
  '.glb': 'model/gltf-binary',
};
if (!fs.existsSync(ROOT)) {
  console.log(`There is no folder at ${ROOT}`);
  process.exit(1);
}
http
  .createServer((q, r) => {
    let p;
    try {
      p = decodeURIComponent(q.url.split('?')[0]);
    } catch {
      r.writeHead(400).end();
      return;
    }
    if (p.endsWith('/')) p += 'index.html';
    const f = path.join(ROOT, p),
      type = T[path.extname(f).toLowerCase()];
    if (!f.startsWith(ROOT + path.sep) || !type || !fs.existsSync(f)) {
      r.writeHead(404).end('Not found');
      return;
    }
    const h = { 'Content-Type': type, 'Cache-Control': 'no-cache' };
    if (/html|css|javascript|json|svg/.test(type) && /gzip/.test(q.headers['accept-encoding'] || '')) {
      r.writeHead(200, { ...h, 'Content-Encoding': 'gzip' });
      r.end(zlib.gzipSync(fs.readFileSync(f)));
    } else {
      r.writeHead(200, { ...h, 'Content-Length': fs.statSync(f).size });
      fs.createReadStream(f).pipe(r);
    }
  })
  .on('error', (e) => {
    console.log(
      e.code === 'EADDRINUSE'
        ? `Port ${PORT} is already in use. Add another number: node serve.mjs <folder> ${PORT + 1}`
        : e.message,
    );
    process.exit(1);
  })
  .listen(PORT, '127.0.0.1', () => console.log(`http://127.0.0.1:${PORT}/  ->  ${ROOT}`));
