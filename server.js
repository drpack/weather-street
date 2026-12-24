const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = __dirname;
const PORT = Number(process.env.PORT || 4173);
const staticFiles = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/index.html', ['index.html', 'text/html; charset=utf-8']],
  ['/preview.html', ['preview.html', 'text/html; charset=utf-8']],
  ['/styles.css', ['styles.css', 'text/css; charset=utf-8']],
  ['/avatar3d.js', ['avatar3d.js', 'text/javascript; charset=utf-8']],
  ['/vendor/three/three.min.js', ['vendor/three/three.min.js', 'text/javascript; charset=utf-8']],
  ['/vendor/three/GLTFLoader.js', ['vendor/three/GLTFLoader.js', 'text/javascript; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
  ['/manifest.webmanifest', ['manifest.webmanifest', 'application/manifest+json; charset=utf-8']],
  ['/service-worker.js', ['service-worker.js', 'text/javascript; charset=utf-8']],
  ['/odezhda_po_pogode.csv', ['odezhda_po_pogode.csv', 'text/csv; charset=utf-8']],
  ['/assets/icon.svg', ['assets/icon.svg', 'image/svg+xml']],
  ['/assets/icon-192.png', ['assets/icon-192.png', 'image/png']],
  ['/assets/icon-512.png', ['assets/icon-512.png', 'image/png']],
  ['/assets/avatar-front.png', ['assets/avatar-front.png', 'image/png']],
  ['/assets/avatar-back.png', ['assets/avatar-back.png', 'image/png']],
  ['/assets/avatar-meshy-modular.glb', ['assets/avatar-meshy-modular.glb', 'model/gltf-binary']],
  ['/assets/avatar-meshy-best-version.glb', ['assets/avatar-meshy-best-version.glb', 'model/gltf-binary']],
  ['/assets/wardrobe-v4/tops-v4.glb', ['dist/assets/wardrobe-v4/tops-v4.glb', 'model/gltf-binary']],
  ['/assets/wardrobe-v4/outerwear-v4.glb', ['dist/assets/wardrobe-v4/outerwear-v4.glb', 'model/gltf-binary']],
  ['/assets/wardrobe-v4/bottoms-v4.glb', ['dist/assets/wardrobe-v4/bottoms-v4.glb', 'model/gltf-binary']],
  ['/assets/wardrobe-v4/accessories-v4.glb', ['dist/assets/wardrobe-v4/accessories-v4.glb', 'model/gltf-binary']],
]);

const server = http.createServer((request, response) => {
  const url = new URL(request.url, 'http://localhost');
  const file = staticFiles.get(url.pathname);
  let filename;
  let contentType;
  if (file) {
    [filename, contentType] = file;
  } else if (url.pathname.startsWith('/assets/wardrobe-v6/') || url.pathname.startsWith('/assets/wardrobe-v7/')) {
    const relative = url.pathname.slice(1);
    const segments = relative.split('/');
    if (segments.some((part) => part === '..' || part === '.')) {
      response.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('Invalid path');
      return;
    }
    filename = path.join('dist', relative);
    contentType = relative.endsWith('.json') ? 'application/json; charset=utf-8' : 'model/gltf-binary';
  }
  if (request.method !== 'GET' || !filename) {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('Not found');
    return;
  }
  fs.readFile(path.join(ROOT, filename), (error, body) => {
    if (error) {
      response.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('Application file unavailable');
      return;
    }
    response.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': filename === 'service-worker.js' ? 'no-cache' : 'public, max-age=300',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Permissions-Policy': 'geolocation=(self)',
    });
    response.end(body);
  });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Weather Street is listening on http://localhost:${PORT}`);
  console.log('Weather requests go directly from the browser to Open-Meteo.');
});
