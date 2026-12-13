// server.js — Zero-Dependency Local & LAN Server for Argon Miners
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.glb': 'model/gltf-binary',
  '.wasm': 'application/wasm'
};

const ALLOWED_ROOT_FILES = new Set(['index.html', 'manifest.json', 'sw.js']);
const ALLOWED_PREFIXES = ['css/', 'js/', 'assets/', 'data/', 'vendor/', 'v1/'];

function isAllowedRelPath(relPosix) {
  if (ALLOWED_ROOT_FILES.has(relPosix)) return true;
  return ALLOWED_PREFIXES.some(prefix => relPosix.startsWith(prefix));
}

const server = http.createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' });
    res.end('Method Not Allowed');
    return;
  }

  let safeUrl;
  try {
    safeUrl = decodeURIComponent((req.url || '/').split('?')[0]);
  } catch (err) {
    res.writeHead(400);
    res.end('Bad Request');
    return;
  }

  const relPath = safeUrl === '/' ? '/index.html' : (safeUrl === '/v1' || safeUrl === '/v1/' ? '/v1/index.html' : safeUrl);
  const filePath = path.resolve(ROOT, '.' + relPath);
  const relFromRoot = path.relative(ROOT, filePath);
  const relPosix = relFromRoot.split(path.sep).join('/');

  // Prevent path traversal, dotfiles, and anything outside game web assets
  const hasDotSegment = relPosix.split('/').some(seg => seg.startsWith('.'));
  if (
    relFromRoot.startsWith('..') ||
    path.isAbsolute(relFromRoot) ||
    hasDotSegment ||
    !isAllowedRelPath(relPosix)
  ) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.stat(filePath, (statErr, stats) => {
    if (statErr || !stats.isFile()) {
      res.writeHead(404);
      res.end('Not Found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const headers = {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': (ext === '.png' || ext === '.jpg' || ext === '.webp' || ext === '.glb' || ext === '.wasm') ? 'public, max-age=86400' : 'no-cache'
    };

    if (req.method === 'HEAD') {
      res.writeHead(200, headers);
      res.end();
      return;
    }

    fs.readFile(filePath, (readErr, content) => {
      if (readErr) {
        res.writeHead(500);
        res.end('Internal Server Error');
        return;
      }
      res.writeHead(200, headers);
      res.end(content);
    });
  });
});

if (require.main === module) {
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`\n💎 ARGON MINERS is live!`);
    console.log(`   Desktop: http://localhost:${PORT}`);
    const nets = os.networkInterfaces();
    for (const name of Object.keys(nets)) {
      for (const net of nets[name]) {
        if (net.family === 'IPv4' && !net.internal) {
          console.log(`   Phone (same Wi-Fi): http://${net.address}:${PORT}`);
        }
      }
    }
  });
}

module.exports = { server, isAllowedRelPath };
