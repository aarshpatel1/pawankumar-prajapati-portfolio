import fs from 'node:fs';
import path from 'node:path';
import { handleAdminApiRequest, MIME_BY_EXT } from './adminApiHandler.mjs';

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function attachMiddleware(middlewares, rootDir) {
  const dataDir = path.join(rootDir, 'data');
  const publicWorksDir = path.join(rootDir, 'public', 'works');

  ensureDir(dataDir);
  ensureDir(publicWorksDir);

  middlewares.use(async (req, res, next) => {
    const rawUrl = req.url || '/';
    const url = new URL(rawUrl, 'http://localhost');
    const pathname = url.pathname;

    // Serve uploaded images from public/works/* directly so dev & preview both see new uploads immediately
    if (pathname.startsWith('/works/') && req.method === 'GET') {
      const relPath = decodeURIComponent(pathname.slice('/works/'.length));
      if (!relPath || relPath.includes('\0')) {
        res.statusCode = 400;
        res.end('Bad path');
        return;
      }
      const resolved = path.resolve(publicWorksDir, relPath);
      if (!resolved.startsWith(publicWorksDir + path.sep)) {
        res.statusCode = 403;
        res.end('Forbidden');
        return;
      }
      if (fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
        const ext = path.extname(resolved).toLowerCase();
        const contentType = MIME_BY_EXT[ext] || 'application/octet-stream';
        res.statusCode = 200;
        res.setHeader('Content-Type', contentType);
        res.setHeader('Cache-Control', 'no-cache');
        fs.createReadStream(resolved).pipe(res);
        return;
      }
    }

    if (!pathname.startsWith('/api/')) {
      next();
      return;
    }

    await handleAdminApiRequest(req, res, rootDir);
  });
}

export function localAdminPlugin() {
  let rootDir = process.cwd();

  return {
    name: 'local-admin-storage-plugin',
    configResolved(config) {
      rootDir = config.root;
    },
    configureServer(server) {
      attachMiddleware(server.middlewares, rootDir);
    },
    configurePreviewServer(server) {
      attachMiddleware(server.middlewares, rootDir);
    },
  };
}
