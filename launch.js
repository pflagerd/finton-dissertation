#!/usr/bin/env node
// Serve this folder on a free port on this computer and open it in the default browser.
//
//   node launch.js        (or: npm start)
//
// Uses only Node's built-in modules, so there is nothing to install. The operating
// system picks the port (listen on port 0), the server answers only on 127.0.0.1, and
// Ctrl+C stops it. The browser is opened with xdg-open on Linux, open on macOS and
// start on Windows; if that fails, open the printed address yourself. Adding ?pull to
// a page's address runs git pull (see "?pull" below).
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn, execFile } = require('child_process');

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

// ---- ?pull: bring this folder up to date with git pull ----
// Adding ?pull to any page's address (http://127.0.0.1:PORT/pages/p100.html?pull) opens
// that page as usual; js/reader.js then asks this server to pull (POST /_pull) and shows
// what git printed in a pop-up in front of the page. The server runs
// `git pull --ff-only` in this folder and answers with JSON: { ok, changed, title,
// output }. --ff-only means it only ever moves forward to what's on GitHub; if your
// copy has commits of its own that GitHub doesn't, git refuses and says so, and nothing
// changes. It runs git directly (execFile, no shell), one pull at a time, and only for
// these pages: the request must be a POST from this site (Sec-Fetch-Site: same-origin,
// or an Origin of this server) carrying the header X-Finton-Pull, which another web
// site can't send without asking first, and must name this server as its Host. git
// uses the same SSH keys and credentials as the terminal that ran ./launch; a
// passphrase prompt, if any, appears in that terminal. On GitHub Pages there is no
// server of ours, so ?pull there does nothing.
const PULL_TIMEOUT = 120000;   // ms: give up on a pull that hangs (for example on a prompt)
let pulling = false;

function sameSite(req) {
  const port = server.address().port;
  const ours = [`${HOST}:${port}`, `localhost:${port}`];
  if (!ours.includes(req.headers.host)) return false;            // DNS rebinding and the like
  const site = req.headers['sec-fetch-site'];
  if (site && site !== 'same-origin') return false;              // another site, or typed
  const from = req.headers.origin || req.headers.referer;
  if (from) { try { if (!ours.includes(new URL(from).host)) return false; } catch { return false; } }
  return true;
}

function sendJson(res, status, obj) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}

function pull(req, res) {
  if (req.method !== 'POST' || req.headers['x-finton-pull'] !== '1' || !sameSite(req)) {
    return sendJson(res, 403, { ok: false, title: "Refused: only this site's own pages can ask for a pull.", output: '' });
  }
  if (pulling) return sendJson(res, 409, { ok: false, title: 'A pull is already running. Try again in a moment.', output: '' });
  pulling = true;
  const before = gitRev().sha;
  console.log('git pull --ff-only …');
  execFile('git', ['pull', '--ff-only'], {
    cwd: ROOT, timeout: PULL_TIMEOUT, maxBuffer: 1024 * 1024,
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },          // never wait on an HTTPS password prompt
  }, (err, stdout, stderr) => {
    pulling = false;
    const output = (stdout + stderr).trim();
    console.log(output || '(git printed nothing)');
    const changed = !err && gitRev().sha !== before;
    let title = changed ? 'Pulled from GitHub: this copy is up to date now.' : 'Already up to date with GitHub.';
    if (err) {
      title = err.code === 'ENOENT' ? "Couldn't run git: it isn't installed or isn't on the PATH."
        : err.killed ? `git pull didn't finish in ${PULL_TIMEOUT / 1000} seconds and was stopped.`
        : /not possible to fast-forward|diverg/i.test(output) ? "Not pulled: your copy and GitHub have both changed, so git won't fast-forward. Nothing was changed."
        : `git pull failed (exit code ${err.code}). Nothing was changed.`;
    }
    sendJson(res, err ? 500 : 200, { ok: !err, changed, title, output });
  });
}

const server = http.createServer((req, res) => {
  let url, urlPath;
  try {
    url = new URL(req.url, `http://${HOST}`);
    urlPath = decodeURIComponent(url.pathname);
  } catch {
    return send(res, 400, 'Bad request\n');
  }
  if (urlPath.includes('\0')) return send(res, 400, 'Bad request\n');
  if (urlPath === '/_pull') return pull(req, res);
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method not allowed\n');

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
