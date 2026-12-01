#!/usr/bin/env node
// Serve this folder on a free port on this computer and open it in the default browser.
//
//   node launch.js        (or: npm start)
//
// Uses only Node's built-in modules, so there is nothing to install. The operating
// system picks the port (listen on port 0), the server answers only on 127.0.0.1, and
// Ctrl+C stops it. The browser is opened with xdg-open on Linux, open on macOS and
// start on Windows; if that fails, open the printed address yourself.
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname);
const HOST = '127.0.0.1';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.pdf': 'application/pdf',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
};

// ---- the current Git revision, read straight from .git on every request ----
// Answers /_rev.json with {"branch": "master", "sha": "d88375c..."} for whatever is
// checked out right now, so the line under each page stays current after a
// commit, a switch or a checkout, with no restart. Reads the files Git keeps
// (HEAD, refs/heads/..., packed-refs); git itself isn't needed. A detached HEAD
// gives branch null. Anything unreadable gives {} and the page shows js/branch.js.
function readText(p) { try { return fs.readFileSync(p, 'utf8'); } catch { return null; } }

function gitDirs() {
  let dir = path.join(ROOT, '.git');
  const asFile = readText(dir);                     // a worktree's .git is a file: "gitdir: <path>"
  if (asFile !== null && asFile.startsWith('gitdir:')) dir = path.resolve(ROOT, asFile.slice(7).trim());
  const common = readText(path.join(dir, 'commondir'));
  return { dir, common: common ? path.resolve(dir, common.trim()) : dir };
}

function resolveRef(ref, { dir, common }) {
  for (let hops = 0; hops < 10; hops++) {           // a ref can point at another ref
    const loose = readText(path.join(dir, ref)) ?? readText(path.join(common, ref));
    let value = loose && loose.trim();
    if (!value) {
      const packed = readText(path.join(common, 'packed-refs')) || '';
      const line = packed.split('\n').find((l) => l.endsWith(' ' + ref) && /^[0-9a-f]{40,64} /.test(l));
      value = line && line.split(' ')[0];
    }
    if (!value) return null;
    if (!value.startsWith('ref:')) return /^[0-9a-f]{40,64}$/.test(value) ? value : null;
    ref = value.slice(4).trim();
  }
  return null;
}

function gitRev() {
  const dirs = gitDirs();
  const head = (readText(path.join(dirs.dir, 'HEAD')) || '').trim();
  if (/^[0-9a-f]{40,64}$/.test(head)) return { branch: null, sha: head };   // detached HEAD
  if (!head.startsWith('ref:')) return {};
  const ref = head.slice(4).trim();
  const sha = resolveRef(ref, dirs);                // null on a new branch with no commits yet
  return { branch: ref.replace(/^refs\/heads\//, ''), sha };
}

function send(res, status, text) {
  res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(text);
}

const server = http.createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method not allowed\n');

  let urlPath;
  try {
    urlPath = decodeURIComponent(new URL(req.url, `http://${HOST}`).pathname);
  } catch {
    return send(res, 400, 'Bad request\n');
  }
  if (urlPath.includes('\0')) return send(res, 400, 'Bad request\n');

  if (urlPath === '/_rev.json') {
    const body = JSON.stringify(gitRev());
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(req.method === 'HEAD' ? undefined : body);
  }

  // Resolve inside ROOT only; anything that climbs out (../) is refused.
  let file = path.resolve(ROOT, '.' + urlPath);
  if (file !== ROOT && !file.startsWith(ROOT + path.sep)) return send(res, 403, 'Forbidden\n');

  fs.stat(file, (err, st) => {
    if (!err && st.isDirectory()) {
      if (!urlPath.endsWith('/')) {          // /pages -> /pages/ so relative links work
        res.writeHead(301, { Location: urlPath + '/' });
        return res.end();
      }
      file = path.join(file, 'index.html');
    }
    fs.stat(file, (err2, st2) => {
      if (err2 || !st2.isFile()) return send(res, 404, 'Not found\n');
      res.writeHead(200, {
        'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream',
        'Content-Length': st2.size,
        'Cache-Control': 'no-cache',         // edits show up on a plain reload
      });
      if (req.method === 'HEAD') return res.end();
      fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
    });
  });
});

function openBrowser(url) {
  const [cmd, args] =
    process.platform === 'darwin' ? ['open', [url]] :
    process.platform === 'win32' ? ['cmd', ['/c', 'start', '""', url]] :
    ['xdg-open', [url]];
  try {
    const child = spawn(cmd, args, { detached: true, stdio: 'ignore' });
    child.on('error', () => console.log(`Couldn't run ${cmd}; open ${url} in your browser.`));
    child.unref();
  } catch {
    console.log(`Couldn't run ${cmd}; open ${url} in your browser.`);
  }
}

server.listen(0, HOST, () => {
  const url = `http://${HOST}:${server.address().port}/`;
  console.log(`Serving ${ROOT}`);
  console.log(`at ${url}  (Ctrl+C stops it)`);
  if (!process.argv.includes('--no-open')) openBrowser(url);
});

function stop() {
  console.log('\nStopping.');
  server.close(() => process.exit(0));
  server.closeAllConnections();               // don't wait for the browser's idle keep-alive
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
