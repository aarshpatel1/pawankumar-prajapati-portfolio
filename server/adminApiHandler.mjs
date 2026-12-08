import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';

const SESSION_COOKIE_NAME = 'pawan_admin_session';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const MAX_JSON_BYTES = 2 * 1024 * 1024;
const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

export const MIME_BY_EXT = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
};

const EXT_BY_MIME = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/svg+xml': '.svg',
};

const VALID_CONTACT_STATUSES = new Set(['New', 'In Review', 'Replied', 'Archived']);

function parseEnvValue(rawValue) {
  const trimmed = rawValue.trim();
  if (!trimmed) return '';
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'") && trimmed.length >= 2)
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

export function getConfiguredPassword(rootDir) {
  const envPassword = process.env.ADMIN_PASSWORD;
  if (typeof envPassword === 'string' && envPassword.length > 0) {
    return envPassword;
  }

  for (const envFile of ['.env.local', '.env']) {
    const fullPath = path.join(rootDir, envFile);
    if (!fs.existsSync(fullPath)) continue;
    try {
      const content = fs.readFileSync(fullPath, 'utf8');
      for (const rawLine of content.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith('#')) continue;
        const match = /^(?:export\s+)?ADMIN_PASSWORD\s*=\s*(.+)$/.exec(line);
        if (match?.[1]) {
          const parsed = parseEnvValue(match[1]);
          if (parsed) return parsed;
        }
      }
    } catch {
      // Ignore unreadable env files
    }
  }

  return null;
}

function getSessionSecret(rootDir) {
  const explicit = process.env.SESSION_SECRET;
  if (typeof explicit === 'string' && explicit.length > 0) {
    return explicit;
  }
  return getConfiguredPassword(rootDir);
}

function timingSafeMatch(a, b) {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function signToken(expMs, secret) {
  const payload = String(expMs);
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('hex');
  return `${payload}.${sig}`;
}

function verifyToken(token, secret) {
  if (!token || !secret) return false;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return false;

  const payload = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!/^\d+$/.test(payload) || !sig) return false;

  const expMs = Number(payload);
  if (!Number.isFinite(expMs) || Date.now() > expMs) return false;

  const expectedSig = crypto.createHmac('sha256', secret).update(payload).digest('hex');
  return timingSafeMatch(sig, expectedSig);
}

function parseCookies(req) {
  const header = req.headers?.cookie;
  if (!header) return {};
  const result = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

function isAuthenticated(req, rootDir) {
  const secret = getSessionSecret(rootDir);
  if (!secret) return false;
  const cookies = parseCookies(req);
  return verifyToken(cookies[SESSION_COOKIE_NAME], secret);
}

function isSecureRequest(req) {
  const proto = req.headers?.['x-forwarded-proto'];
  if (typeof proto === 'string' && proto.split(',')[0].trim() === 'https') {
    return true;
  }
  return Boolean(process.env.VERCEL);
}

function createSessionCookie(req, res, rootDir) {
  const secret = getSessionSecret(rootDir);
  if (!secret) {
    throw new Error('SESSION_SECRET_UNAVAILABLE');
  }
  const token = signToken(Date.now() + SESSION_TTL_MS, secret);
  const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
  const secureFlag = isSecureRequest(req) ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAgeSec}${secureFlag}`
  );
}

function clearSessionCookie(req, res) {
  const secureFlag = isSecureRequest(req) ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secureFlag}`
  );
}

function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

function readJsonBody(req, maxBytes = MAX_JSON_BYTES) {
  if (req.body !== undefined) {
    if (typeof req.body === 'object' && req.body !== null && !Buffer.isBuffer(req.body)) {
      return Promise.resolve(req.body);
    }
    try {
      const text = Buffer.isBuffer(req.body)
        ? req.body.toString('utf8')
        : String(req.body);
      return Promise.resolve(text.trim() ? JSON.parse(text) : {});
    } catch {
      return Promise.reject(new Error('INVALID_JSON'));
    }
  }

  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;

    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        const parsed = text.trim() ? JSON.parse(text) : {};
        resolve(parsed);
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });

    req.on('error', (err) => reject(err));
  });
}

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function readJsonFile(readPaths, writePath, fallback, canPersist) {
  for (const filePath of readPaths) {
    if (!fs.existsSync(filePath)) continue;
    try {
      return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    } catch {
      // Try next fallback file
    }
  }

  if (canPersist && writePath) {
    try {
      ensureDir(path.dirname(writePath));
      fs.writeFileSync(writePath, JSON.stringify(fallback, null, 2), 'utf8');
    } catch {
      // Ignore write failures on read-only filesystems
    }
  }
  return fallback;
}

function writeJsonFile(filePath, data) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

function serveImageFile(res, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_BY_EXT[ext] || 'application/octet-stream';
  res.statusCode = 200;
  res.setHeader('Content-Type', contentType);
  res.setHeader('Cache-Control', 'no-cache');
  fs.createReadStream(filePath).pipe(res);
}

export function resolveRequestPathname(req) {
  const url = new URL(req.url || '/', 'http://localhost');
  const forwardedPath = url.searchParams.get('__path');
  if (forwardedPath) {
    return `/api/${forwardedPath.replace(/^\/+/, '')}`;
  }
  return url.pathname;
}

export async function handleAdminApiRequest(req, res, rootDir) {
  const pathname = resolveRequestPathname(req);
  const isReadOnlyRuntime = Boolean(process.env.VERCEL);

  const bundledDataDir = path.join(rootDir, 'data');
  const bundledWorksPath = path.join(bundledDataDir, 'works.json');
  const bundledContactsPath = path.join(bundledDataDir, 'contacts.json');
  const defaultWorksSeedPath = path.join(rootDir, 'src', 'data', 'defaultWorks.json');
  const publicWorksDir = path.join(rootDir, 'public', 'works');

  const runtimeDataDir = isReadOnlyRuntime
    ? path.join(os.tmpdir(), 'pawan-portfolio-data')
    : bundledDataDir;
  const runtimeWorksPath = path.join(runtimeDataDir, 'works.json');
  const runtimeContactsPath = path.join(runtimeDataDir, 'contacts.json');
  const runtimeUploadsDir = isReadOnlyRuntime
    ? path.join(os.tmpdir(), 'pawan-portfolio-uploads')
    : publicWorksDir;

  const worksReadPaths = isReadOnlyRuntime
    ? [runtimeWorksPath, bundledWorksPath]
    : [bundledWorksPath];
  const contactsReadPaths = isReadOnlyRuntime
    ? [runtimeContactsPath, bundledContactsPath]
    : [bundledContactsPath];

  const getDefaultWorks = () =>
    readJsonFile([defaultWorksSeedPath], null, [], false);

  try {
    // 1. Admin Auth Endpoints
    if (pathname === '/api/admin/session' && req.method === 'GET') {
      sendJson(res, 200, { authenticated: isAuthenticated(req, rootDir) });
      return;
    }

    if (pathname === '/api/admin/login' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const password = typeof body.password === 'string' ? body.password : '';
      if (!password.trim()) {
        sendJson(res, 400, { error: 'Please enter the admin password.' });
        return;
      }
      const expected = getConfiguredPassword(rootDir);
      if (!expected) {
        sendJson(res, 503, {
          error: 'Admin password is not configured. Set ADMIN_PASSWORD in .env.',
        });
        return;
      }
      if (!timingSafeMatch(password, expected)) {
        sendJson(res, 401, { error: 'Incorrect password. Please try again.' });
        return;
      }
      createSessionCookie(req, res, rootDir);
      sendJson(res, 200, { ok: true, authenticated: true });
      return;
    }

    if (pathname === '/api/admin/logout' && req.method === 'POST') {
      clearSessionCookie(req, res);
      sendJson(res, 200, { ok: true, authenticated: false });
      return;
    }

    // 2. Works Endpoints
    if (pathname === '/api/works' && req.method === 'GET') {
      const works = readJsonFile(
        worksReadPaths,
        runtimeWorksPath,
        getDefaultWorks(),
        !isReadOnlyRuntime
      );
      sendJson(res, 200, { works });
      return;
    }

    if (pathname === '/api/works' && req.method === 'PUT') {
      if (!isAuthenticated(req, rootDir)) {
        sendJson(res, 401, { error: 'Unauthorized. Please unlock /admin-pawan first.' });
        return;
      }
      const body = await readJsonBody(req, 5 * 1024 * 1024);
      if (!Array.isArray(body.works)) {
        sendJson(res, 400, { error: 'Invalid works payload.' });
        return;
      }
      writeJsonFile(runtimeWorksPath, body.works);
      sendJson(res, 200, { ok: true, works: body.works });
      return;
    }

    if (pathname === '/api/works/reset' && req.method === 'POST') {
      if (!isAuthenticated(req, rootDir)) {
        sendJson(res, 401, { error: 'Unauthorized. Please unlock /admin-pawan first.' });
        return;
      }
      const defaults = getDefaultWorks();
      writeJsonFile(runtimeWorksPath, defaults);
      sendJson(res, 200, { ok: true, works: defaults });
      return;
    }

    if (pathname === '/api/works/images' && req.method === 'GET') {
      if (!isAuthenticated(req, rootDir)) {
        sendJson(res, 401, { error: 'Unauthorized' });
        return;
      }
      const seen = new Map();
      if (fs.existsSync(publicWorksDir)) {
        for (const entry of fs.readdirSync(publicWorksDir, { withFileTypes: true })) {
          if (entry.isFile() && !entry.name.startsWith('.')) {
            seen.set(entry.name, {
              filename: entry.name,
              imageUrl: `/works/${entry.name}`,
            });
          }
        }
      }
      if (isReadOnlyRuntime && fs.existsSync(runtimeUploadsDir)) {
        for (const entry of fs.readdirSync(runtimeUploadsDir, { withFileTypes: true })) {
          if (entry.isFile() && !entry.name.startsWith('.')) {
            seen.set(entry.name, {
              filename: entry.name,
              imageUrl: `/api/works/file/${encodeURIComponent(entry.name)}`,
            });
          }
        }
      }
      sendJson(res, 200, { images: Array.from(seen.values()) });
      return;
    }

    if (pathname.startsWith('/api/works/file/') && req.method === 'GET') {
      const relPath = decodeURIComponent(pathname.slice('/api/works/file/'.length));
      if (!relPath || relPath.includes('\0') || relPath.includes('/') || relPath.includes('\\')) {
        res.statusCode = 400;
        res.end('Bad path');
        return;
      }
      for (const dir of [runtimeUploadsDir, publicWorksDir]) {
        const resolved = path.resolve(dir, relPath);
        if (
          resolved.startsWith(path.resolve(dir) + path.sep) &&
          fs.existsSync(resolved) &&
          fs.statSync(resolved).isFile()
        ) {
          serveImageFile(res, resolved);
          return;
        }
      }
      res.statusCode = 404;
      res.end('Not found');
      return;
    }

    if (pathname === '/api/works/upload' && req.method === 'POST') {
      if (!isAuthenticated(req, rootDir)) {
        sendJson(res, 401, { error: 'Unauthorized. Please unlock /admin-pawan first.' });
        return;
      }
      const body = await readJsonBody(req, MAX_UPLOAD_BYTES);
      const rawFilename = typeof body.filename === 'string' ? body.filename : 'artwork';
      const dataUrl = typeof body.dataUrl === 'string' ? body.dataUrl : '';

      const match = /^data:(image\/(?:png|jpeg|jpg|webp|gif|svg\+xml));base64,([A-Za-z0-9+/=]+)$/i.exec(
        dataUrl
      );
      if (!match) {
        sendJson(res, 400, {
          error: 'Unsupported image format. Please upload PNG, JPG, WebP, GIF, or SVG.',
        });
        return;
      }

      const mime = match[1].toLowerCase();
      const ext = EXT_BY_MIME[mime] || '.png';
      const baseName = path
        .basename(rawFilename, path.extname(rawFilename))
        .toLowerCase()
        .replace(/[^a-z0-9-_]+/g, '-')
        .replace(/(^-|-$)/g, '')
        .slice(0, 48);

      const safeName = `${baseName || 'work'}-${Date.now()}${ext}`;
      const destPath = path.join(runtimeUploadsDir, safeName);
      const buffer = Buffer.from(match[2], 'base64');

      ensureDir(runtimeUploadsDir);
      fs.writeFileSync(destPath, buffer);

      const imageUrl = isReadOnlyRuntime
        ? `/api/works/file/${encodeURIComponent(safeName)}`
        : `/works/${safeName}`;

      sendJson(res, 201, {
        ok: true,
        filename: safeName,
        imageUrl,
        size: buffer.length,
      });
      return;
    }

    // 3. Contact Submissions CRUD Endpoints
    if (pathname === '/api/contacts' && req.method === 'GET') {
      if (!isAuthenticated(req, rootDir)) {
        sendJson(res, 401, { error: 'Unauthorized. Please unlock /admin-pawan first.' });
        return;
      }
      const contacts = readJsonFile(
        contactsReadPaths,
        runtimeContactsPath,
        [],
        !isReadOnlyRuntime
      );
      contacts.sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));
      sendJson(res, 200, { contacts });
      return;
    }

    if (pathname === '/api/contacts' && req.method === 'POST') {
      const body = await readJsonBody(req);

      const name = typeof body.name === 'string' ? body.name.trim() : '';
      const email = typeof body.email === 'string' ? body.email.trim() : '';
      const scope = typeof body.scope === 'string' ? body.scope.trim() : 'Brand Identity';
      const message = typeof body.message === 'string' ? body.message.trim() : '';

      if (!name || !email || !message) {
        sendJson(res, 400, { error: 'Name, email, and message are required.' });
        return;
      }

      const adminAuthed = isAuthenticated(req, rootDir);
      const requestedStatus = typeof body.status === 'string' ? body.status.trim() : 'New';
      const status =
        adminAuthed && VALID_CONTACT_STATUSES.has(requestedStatus) ? requestedStatus : 'New';
      const notes = adminAuthed && typeof body.notes === 'string' ? body.notes.trim() : '';

      const now = Date.now();
      const newContact = {
        id: crypto.randomUUID(),
        name,
        email,
        scope: scope || 'Brand Identity',
        message,
        status,
        notes,
        createdAt: now,
        updatedAt: now,
      };

      const contacts = readJsonFile(
        contactsReadPaths,
        runtimeContactsPath,
        [],
        !isReadOnlyRuntime
      );
      contacts.unshift(newContact);
      writeJsonFile(runtimeContactsPath, contacts);

      sendJson(res, 201, { ok: true, contact: newContact });
      return;
    }

    if (pathname.startsWith('/api/contacts/')) {
      if (!isAuthenticated(req, rootDir)) {
        sendJson(res, 401, { error: 'Unauthorized. Please unlock /admin-pawan first.' });
        return;
      }

      const id = decodeURIComponent(pathname.slice('/api/contacts/'.length));
      if (!id) {
        sendJson(res, 400, { error: 'Contact ID is required.' });
        return;
      }

      const contacts = readJsonFile(
        contactsReadPaths,
        runtimeContactsPath,
        [],
        !isReadOnlyRuntime
      );
      const idx = contacts.findIndex((item) => item.id === id);

      if (idx === -1) {
        sendJson(res, 404, { error: 'Contact entry not found.' });
        return;
      }

      if (req.method === 'PUT') {
        const body = await readJsonBody(req);
        const current = contacts[idx];
        const nextName =
          typeof body.name === 'string' ? body.name.trim() : String(current.name || '');
        const nextEmail =
          typeof body.email === 'string' ? body.email.trim() : String(current.email || '');
        const nextScope =
          typeof body.scope === 'string' ? body.scope.trim() : String(current.scope || '');
        const nextMessage =
          typeof body.message === 'string' ? body.message.trim() : String(current.message || '');

        if (!nextName || !nextEmail || !nextMessage) {
          sendJson(res, 400, { error: 'Name, email, and message cannot be empty.' });
          return;
        }

        const nextStatus =
          typeof body.status === 'string' && VALID_CONTACT_STATUSES.has(body.status.trim())
            ? body.status.trim()
            : current.status || 'New';
        const nextNotes =
          typeof body.notes === 'string' ? body.notes.trim() : String(current.notes || '');

        const updated = {
          ...current,
          name: nextName,
          email: nextEmail,
          scope: nextScope || 'Brand Identity',
          message: nextMessage,
          status: nextStatus,
          notes: nextNotes,
          updatedAt: Date.now(),
        };

        contacts[idx] = updated;
        writeJsonFile(runtimeContactsPath, contacts);
        sendJson(res, 200, { ok: true, contact: updated });
        return;
      }

      if (req.method === 'DELETE') {
        const [removed] = contacts.splice(idx, 1);
        writeJsonFile(runtimeContactsPath, contacts);
        sendJson(res, 200, { ok: true, removed });
        return;
      }
    }

    sendJson(res, 404, { error: 'API route not found.' });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Server error';
    if (msg === 'PAYLOAD_TOO_LARGE') {
      sendJson(res, 413, { error: 'Uploaded file or request payload is too large.' });
      return;
    }
    if (msg === 'INVALID_JSON') {
      sendJson(res, 400, { error: 'Invalid JSON request body.' });
      return;
    }
    sendJson(res, 500, { error: msg });
  }
}
