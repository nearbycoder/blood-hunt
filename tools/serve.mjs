import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../docs/', import.meta.url));
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png',
  '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.woff2': 'font/woff2', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };

export function serve(port = 0) {
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      let path = decodeURIComponent(url.pathname).replace(/^\/blood-hunt\//, '/');
      if (path.endsWith('/')) path += 'index.html';
      const file = resolve(root, '.' + path);
      if (!file.startsWith(root) || path.includes('..' + sep)) throw Error();
      const metadata = await stat(file);
      if (!metadata.isFile()) throw Error();
      const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? '');
      if (range) {
        const start = Number(range[1]), end = Math.min(range[2] ? Number(range[2]) : Infinity, metadata.size - 1);
        if (start > end) { res.writeHead(416, { 'Content-Range': 'bytes */' + metadata.size }); return res.end(); }
        res.writeHead(206, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache',
          'Content-Length': end - start + 1, 'Content-Range': `bytes ${start}-${end}/${metadata.size}`, 'Accept-Ranges': 'bytes' });
        return req.method === 'HEAD' ? res.end() : createReadStream(file, { start, end }).pipe(res);
      }
      res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream',
        'Content-Length': metadata.size, 'Cache-Control': 'no-cache' });
      if (req.method === 'HEAD') res.end();
      else createReadStream(file).pipe(res);
    } catch {
      res.writeHead(404); res.end('Not found');
    }
  });
  return new Promise((done, reject) => server.once('error', reject).listen(port, '127.0.0.1', () => done(server)));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const server = await serve(Number(process.env.PORT || process.argv[2] || 4173));
  console.log('Blood Hunt is running at http://127.0.0.1:' + server.address().port + '/');
}
