// Dependency-free local preview. The QA route is only provided by this dev server.
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
const port = Number(process.argv[2] || 4173);
http.createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const qa = pathname === '/__qa';
    const file = path.resolve(root, '.' + (pathname === '/' || qa ? '/index.html' : pathname));
    if (!file.startsWith(root + path.sep) || path.relative(root, file).split(path.sep).some(part => part.startsWith('.'))) {
      response.writeHead(403).end();
      return;
    }
    let data = await fs.readFile(file);
    if (qa) data = data.toString().replace('<head>', '<head><script>' + await fs.readFile(path.join(root, 'tests/intro-clock.js'), 'utf8') + '</script>');
    response.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    response.end(data);
  } catch {
    response.writeHead(404).end();
  }
}).listen(port, '127.0.0.1', () => console.log(`Preview: http://127.0.0.1:${port}`));
